#!/usr/bin/env node
// 오케스트레이터가 쓴 <run>/report.json에 훅 기록(events.jsonl)으로 만든 타임라인을 붙이고 스키마로 검증한다.
// 타임라인은 매번 events.jsonl에서 새로 만들기 때문에 여러 번 실행해도 결과가 같다.
//
// 사용: node finalize-report.mjs <run 디렉터리> [--close]
//   --close  검증을 통과하면 .codebuddy/current-run 표시를 지워 run을 끝낸다 (훅 기록 중지).
// 종료 코드: 0 = 통과, 1 = 스키마 위반 (report.json은 타임라인을 붙여 저장됨), 2 = 파일 문제

import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { validateReport } from "./validate-report.mjs";

const readEvents = (file) => {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
};

/** start/end 이벤트를 짝지어 타임라인 항목을 만든다. toolUseId가 없으면 같은 agent+label의 가장 오래된 start와 짝짓는다. */
export const buildTimeline = (events, sessionModel) => {
  // SubagentStop 기록 (agentId 기준). 서브에이전트가 실제로 끝난 시각, 실제 모델, 토큰이 들어 있다.
  // 백그라운드로 띄운 서브에이전트는 PostToolUse(end)가 띄운 직후에 오므로 종료 시각은 이 기록을 써야 한다.
  const stops = new Map(
    events.filter((event) => event.event === "subagent_stop" && event.agentId).map((event) => [event.agentId, event]),
  );
  const open = [];
  const timeline = [];
  for (const event of events) {
    if (event.event === "start") {
      open.push(event);
      continue;
    }
    if (event.event !== "end") continue;
    let index = event.toolUseId ? open.findIndex((start) => start.toolUseId === event.toolUseId) : -1;
    if (index === -1) index = open.findIndex((start) => start.agent === event.agent && start.label === event.label);
    const start = index === -1 ? undefined : open.splice(index, 1)[0];
    const startedAt = start?.ts ?? event.ts;
    const stop = event.agentId ? stops.get(event.agentId) : undefined;
    // 둘 중 늦은 쪽이 실제 종료다 (동기 호출은 거의 같고, 백그라운드 호출은 stop이 훨씬 늦다).
    const endedAt = stop && Date.parse(stop.ts) > Date.parse(event.ts) ? stop.ts : event.ts;
    const measured = Date.parse(endedAt) - Date.parse(startedAt);
    const isBackground = endedAt !== event.ts;
    const requested = event.model ?? start?.model ?? "inherit";
    const actual = stop?.actualModel;
    timeline.push(
      Object.fromEntries(
        Object.entries({
          agent: event.agent,
          label: event.label ?? start?.label,
          model: actual ?? (requested === "inherit" && sessionModel ? sessionModel : requested),
          requestedModel: requested,
          startedAt,
          endedAt,
          durationMs: isBackground ? measured : (event.durationMs ?? (Number.isFinite(measured) ? measured : undefined)),
          tokens: event.tokens ?? stop?.tokens,
          toolUses: event.toolUses ?? stop?.toolUses,
        }).filter(([, value]) => value !== undefined),
      ),
    );
  }
  // 끝나지 않은 호출(중단·오류)도 시작 시각은 남긴다.
  for (const start of open) {
    timeline.push({ agent: start.agent, label: start.label, model: start.model, startedAt: start.ts });
  }
  return timeline.sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
};

/** 리뷰 결과에 모델·소요 시간이 비어 있으면 같은 리뷰어의 마지막 타임라인 항목으로 채운다. */
const fillReviewMetrics = (reviews, timeline) =>
  reviews.map((review) => {
    const entry = timeline.filter((item) => item.agent === review.agent).at(-1);
    if (!entry) return review;
    return {
      ...review,
      model: review.model ?? entry.model,
      durationMs: review.durationMs ?? entry.durationMs,
    };
  });

const main = () => {
  const args = process.argv.slice(2);
  const runDir = args.find((arg) => !arg.startsWith("--"));
  const close = args.includes("--close");
  if (!runDir) {
    console.error("사용법: node finalize-report.mjs <run 디렉터리> [--close]");
    process.exit(2);
  }
  const reportPath = join(runDir, "report.json");
  let report;
  try {
    report = JSON.parse(readFileSync(reportPath, "utf8"));
  } catch (error) {
    console.error(`report.json 읽기/파싱 실패: ${error.message}`);
    process.exit(2);
  }

  const timeline = buildTimeline(readEvents(join(runDir, "events.jsonl")), report.models?.session);
  report.timeline = timeline;
  if (Array.isArray(report.reviews)) report.reviews = fillReviewMetrics(report.reviews, timeline);
  report.completedAt ??= new Date().toISOString();

  writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");

  const errors = validateReport(report);
  if (errors.length > 0) {
    console.error(`스키마 위반 ${errors.length}건 — report.json을 고친 뒤 다시 실행하세요:`);
    for (const message of errors) console.error(`  - ${message}`);
    process.exit(1);
  }

  if (close) {
    const marker = join(resolve(runDir), "..", "..", "current-run");
    if (existsSync(marker) && readFileSync(marker, "utf8").trim() === basename(resolve(runDir))) rmSync(marker);
  }

  const withTokens = timeline.filter((item) => item.tokens !== undefined).length;
  console.log(
    `report.json 검증 통과 · 타임라인 ${timeline.length}건 (토큰 기록 ${withTokens}건)` +
      (timeline.length === 0 ? " · 훅 기록이 없어 타임라인이 비었습니다" : ""),
  );
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
