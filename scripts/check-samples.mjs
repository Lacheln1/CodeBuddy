#!/usr/bin/env node
// viewer/public/samples/의 샘플 report.json이 플러그인 스키마를 통과하는지 확인한다.
// 플러그인 스키마(JSON Schema)와 뷰어 스키마(zod)가 어긋나는 것을 잡기 위한 안전장치.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { validateReport } from "../plugins/codebuddy/scripts/validate-report.mjs";

const dir = join(import.meta.dirname, "..", "viewer", "public", "samples");
const index = JSON.parse(readFileSync(join(dir, "index.json"), "utf8"));
let failed = 0;
for (const file of readdirSync(dir).filter((name) => name.endsWith(".json") && name !== "index.json")) {
  const errors = validateReport(JSON.parse(readFileSync(join(dir, file), "utf8")));
  const listed = index.some((entry) => entry.file === file);
  if (errors.length || !listed) failed++;
  console.log(`${errors.length ? "✗" : "✓"} ${file}${listed ? "" : " (index.json에 없음)"}`);
  for (const message of errors) console.log(`    ${message}`);
}
process.exit(failed ? 1 : 0);
