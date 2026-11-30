#!/usr/bin/env node
// report.json을 answer-key.json과 대조해 리뷰 단계의 재현율과 정답표 밖 지적 수를 계산한다.
// 매칭 규칙 (실행 전에 고정):
//  - 지적의 파일이 정답 버그 파일과 같고(경로 끝부분 일치), 라인이 ranges 안이면 후보.
//  - requireCategory가 있는 버그는 그 category의 지적만 후보. 단 keywords가 있으면
//    다른 파일이라도 category가 맞고 메시지에 키워드가 있으면 후보 (예: 테스트 파일에서 "쿠폰 테스트 없음").
//  - 후보가 여럿이면 requireCategory가 맞는 버그 → 라인 범위가 좁은 버그 순으로 하나만 고른다.
//  - 지적 하나는 버그 하나에만, 버그 하나는 여러 지적에 매칭될 수 있다 (재현율은 버그 기준으로 셈).
// 사용: node score.mjs <report.json> [--json]
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const key = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "answer-key.json"), "utf8")).bugs;
const report = JSON.parse(readFileSync(process.argv[2], "utf8"));

const norm = (file) => file.replaceAll("\\", "/").replace(/^\.?\//, "");
const sameFile = (a, b) => norm(a).endsWith(norm(b)) || norm(b).endsWith(norm(a));
const width = (bug) => Math.min(...bug.ranges.map(([a, b]) => b - a));

export const matchBug = (finding) => {
  const candidates = key.filter((bug) => {
    if (bug.requireCategory && finding.category !== bug.requireCategory) return false;
    const inRange = sameFile(finding.file, bug.file) && finding.line !== undefined &&
      bug.ranges.some(([a, b]) => finding.line >= a && finding.line <= b);
    const byKeyword = bug.keywords?.some((word) => `${finding.message} ${finding.suggestion ?? ""}`.includes(word)) &&
      finding.category === bug.requireCategory;
    return inRange || byKeyword;
  });
  candidates.sort((x, y) => Number(Boolean(y.requireCategory)) - Number(Boolean(x.requireCategory)) || width(x) - width(y));
  return candidates[0]?.id ?? null;
};

const raw = report.reviews.flatMap((review) => review.issues.map((issue) => ({ ...issue, agent: review.agent })));
const confirmed = report.findings.filter((finding) => finding.verdict === "confirmed");
const rawHits = new Set(raw.map(matchBug).filter(Boolean));
const confirmedHits = new Set(confirmed.map(matchBug).filter(Boolean));
const rawOutside = raw.filter((issue) => !matchBug(issue));
const confirmedOutside = confirmed.filter((finding) => !matchBug(finding));

const result = {
  reviewers: report.reviews.map((review) => review.agent),
  rawIssues: raw.length,
  rawRecall: rawHits.size,
  rawOutside: rawOutside.length,
  confirmed: confirmed.length,
  confirmedRecall: confirmedHits.size,
  confirmedOutside: confirmedOutside.length,
  missed: key.filter((bug) => !confirmedHits.has(bug.id)).map((bug) => bug.id),
  rejectedButSeeded: [...rawHits].filter((id) => !confirmedHits.has(id)),
  confirmedOutsideList: confirmedOutside.map((f) => `${f.id} ${f.file}:${f.line ?? "-"} [${f.category}] ${f.message}`),
};

if (process.argv.includes("--json")) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`리뷰어: ${result.reviewers.join(", ")}`);
  console.log(`원본 지적 ${result.rawIssues}건 → 정답 ${result.rawRecall}/10 적중, 정답표 밖 ${result.rawOutside}건`);
  console.log(`judge 후 confirmed ${result.confirmed}건 → 정답 ${result.confirmedRecall}/10, 정답표 밖 ${result.confirmedOutside}건`);
  console.log(`놓친 버그: ${result.missed.join(", ") || "없음"} · 리뷰어는 찾았지만 judge가 기각: ${result.rejectedButSeeded.join(", ") || "없음"}`);
  for (const line of result.confirmedOutsideList) console.log(`  정답표 밖 confirmed: ${line}`);
}
