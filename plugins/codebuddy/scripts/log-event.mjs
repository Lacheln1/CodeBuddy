#!/usr/bin/env node
// Claude Code 훅(PreToolUse / PostToolUse on Agent·Task, SubagentStop)에서 호출된다.
// 진행 중인 codebuddy run이 있을 때만 <run>/events.jsonl에 서브에이전트 시작·종료를 한 줄씩 남긴다.
// LLM이 적는 시간·토큰은 믿을 수 없으므로 타임라인은 이 기록으로만 만든다.
//
// - run이 없으면 아무것도 하지 않고 종료한다 (다른 작업에 영향 없음).
// - 프롬프트·응답 본문은 기록하지 않는다 (크기와 민감 정보 때문).
// - 어떤 오류가 나도 exit 0: 로깅 실패가 사용자의 작업을 막으면 안 된다.
// - CODEBUDDY_HOOK_DEBUG=1 이면 payload의 키 구조를 <run>/hook-debug.jsonl에 남긴다 (스파이크용).

import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const readStdin = () => {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
};

/** cwd에서 위로 올라가며 .codebuddy/current-run을 찾는다. */
const findRunDir = (startDir) => {
  let dir = resolve(startDir);
  for (;;) {
    const marker = join(dir, ".codebuddy", "current-run");
    if (existsSync(marker)) {
      const runId = readFileSync(marker, "utf8").trim();
      const runDir = join(dir, ".codebuddy", "runs", runId);
      return runId && existsSync(runDir) ? runDir : null;
    }
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
};

const stripPrefix = (name) => (typeof name === "string" ? name.replace(/^codebuddy:/, "") : undefined);

const pickNumber = (...candidates) => candidates.find((value) => typeof value === "number" && Number.isFinite(value));

/** tool_response의 형태가 버전마다 달라서, 알려진 필드 이름을 모두 시도한다. */
const extractUsage = (response) => {
  if (!response || typeof response !== "object") return {};
  const usage = response.usage ?? {};
  const usageTotal =
    typeof usage === "object"
      ? ["input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"]
          .map((key) => usage[key])
          .filter((value) => typeof value === "number")
          .reduce((sum, value) => sum + value, 0) || undefined
      : undefined;
  return {
    durationMs: pickNumber(response.totalDurationMs, response.duration_ms, response.durationMs),
    tokens: pickNumber(response.totalTokens, response.total_tokens, usageTotal),
    toolUses: pickNumber(response.totalToolUseCount, response.tool_use_count),
  };
};

/**
 * 서브에이전트 transcript(JSONL)를 읽어 실제 응답 모델, 토큰, 도구 사용 횟수를 구한다.
 * - actualModel: 요청한 모델이 정말 적용됐는지 확인하는 근거
 * - tokens: 마지막 응답의 usage 합계 (입력+캐시+출력). 동기 호출의 totalTokens와 같은 기준
 * - toolUses: tool_use 블록 수
 * 백그라운드로 띄운 서브에이전트는 PostToolUse가 띄운 직후에 와서 이 값들이 없으므로 여기서 채운다.
 */
const readTranscript = (transcriptPath) => {
  if (typeof transcriptPath !== "string" || !existsSync(transcriptPath)) return {};
  let actualModel;
  let lastUsage;
  const toolUseIds = new Set();
  for (const line of readFileSync(transcriptPath, "utf8").split("\n")) {
    if (!line.includes('"assistant"')) continue;
    try {
      const entry = JSON.parse(line);
      if (entry?.type !== "assistant") continue;
      const message = entry.message ?? {};
      if (!actualModel && typeof message.model === "string" && !message.model.startsWith("<")) actualModel = message.model;
      if (message.usage) lastUsage = message.usage;
      for (const block of Array.isArray(message.content) ? message.content : []) {
        if (block?.type === "tool_use" && block.id) toolUseIds.add(block.id);
      }
    } catch {
      // 깨진 줄은 건너뛴다.
    }
  }
  const tokens = lastUsage
    ? ["input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"]
        .map((key) => lastUsage[key])
        .filter((value) => typeof value === "number")
        .reduce((sum, value) => sum + value, 0)
    : undefined;
  return { actualModel, tokens, toolUses: toolUseIds.size };
};

/** 디버그용: 값 대신 키와 타입만 남긴다. */
const shape = (value, depth = 0) => {
  if (value === null || typeof value !== "object") return typeof value;
  if (depth > 2) return Array.isArray(value) ? "array" : "object";
  if (Array.isArray(value)) return value.length ? [shape(value[0], depth + 1)] : [];
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner, depth + 1)]));
};

const main = () => {
  const raw = readStdin();
  if (!raw.trim()) return;
  const payload = JSON.parse(raw);
  const runDir = findRunDir(payload.cwd || process.cwd());
  if (!runDir) return;

  const ts = new Date().toISOString();
  const eventName = payload.hook_event_name;

  if (process.env.CODEBUDDY_HOOK_DEBUG === "1") {
    appendFileSync(join(runDir, "hook-debug.jsonl"), JSON.stringify({ ts, eventName, shape: shape(payload) }) + "\n");
  }

  const input = payload.tool_input ?? {};
  let event;
  if (eventName === "PreToolUse") {
    event = {
      event: "start",
      ts,
      toolUseId: payload.tool_use_id,
      agent: stripPrefix(input.subagent_type) ?? "general-purpose",
      label: input.description,
      model: input.model ?? "inherit",
    };
  } else if (eventName === "PostToolUse") {
    event = {
      event: "end",
      ts,
      toolUseId: payload.tool_use_id,
      agent: stripPrefix(input.subagent_type) ?? "general-purpose",
      label: input.description,
      model: input.model ?? "inherit",
      agentId: payload.tool_response?.agentId,
      ...extractUsage(payload.tool_response),
    };
  } else if (eventName === "SubagentStop") {
    event = {
      event: "subagent_stop",
      ts,
      agentId: payload.agent_id,
      agentType: stripPrefix(payload.agent_type),
      ...readTranscript(payload.agent_transcript_path),
    };
  } else {
    return;
  }

  appendFileSync(join(runDir, "events.jsonl"), JSON.stringify(event) + "\n");
};

try {
  main();
} catch {
  // 로깅 실패는 조용히 무시한다.
}
process.exit(0);
