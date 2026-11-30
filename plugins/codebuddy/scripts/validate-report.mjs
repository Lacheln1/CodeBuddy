#!/usr/bin/env node
// report.json을 schemas/report.schema.json으로 검증한다. 외부 의존성 없이 동작하도록
// 스키마가 실제로 쓰는 키워드(type, enum, required, properties, items, minimum, maximum, $ref)만 구현했다.
//
// 사용: node validate-report.mjs <report.json>
// 종료 코드: 0 = 통과, 1 = 스키마 위반, 2 = 파일을 읽거나 파싱할 수 없음

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SCHEMA_PATH = join(dirname(fileURLToPath(import.meta.url)), "..", "schemas", "report.schema.json");

const typeOf = (value) => {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (Number.isInteger(value)) return "integer";
  return typeof value;
};

const matchesType = (value, expected) => {
  const actual = typeOf(value);
  if (expected === "number") return actual === "number" || actual === "integer";
  return actual === expected;
};

const resolveRef = (root, ref) => {
  if (!ref.startsWith("#/")) throw new Error(`지원하지 않는 $ref: ${ref}`);
  return ref
    .slice(2)
    .split("/")
    .reduce((node, key) => node?.[key], root);
};

const check = (root, schema, value, path, errors) => {
  if (schema.$ref) {
    check(root, resolveRef(root, schema.$ref), value, path, errors);
    return;
  }
  if (schema.type && !matchesType(value, schema.type)) {
    errors.push(`${path}: ${schema.type} 이어야 하는데 ${typeOf(value)} 입니다`);
    return;
  }
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${path}: ${JSON.stringify(value)} 는 허용값 [${schema.enum.join(", ")}] 이 아닙니다`);
    return;
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path}: ${schema.minimum} 이상이어야 합니다`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${path}: ${schema.maximum} 이하여야 합니다`);
  }
  if (typeOf(value) === "object") {
    for (const key of schema.required ?? []) {
      if (!(key in value)) errors.push(`${path}.${key}: 필수 필드가 없습니다`);
    }
    for (const [key, subSchema] of Object.entries(schema.properties ?? {})) {
      if (key in value) check(root, subSchema, value[key], `${path}.${key}`, errors);
    }
  }
  if (Array.isArray(value) && schema.items) {
    value.forEach((item, index) => check(root, schema.items, item, `${path}[${index}]`, errors));
  }
};

/** report 객체를 검증하고 오류 메시지 배열을 돌려준다. 빈 배열이면 통과. */
export const validateReport = (report) => {
  const schema = JSON.parse(readFileSync(SCHEMA_PATH, "utf8"));
  const errors = [];
  check(schema, schema, report, "$", errors);
  return errors;
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const file = process.argv[2];
  if (!file) {
    console.error("사용법: node validate-report.mjs <report.json>");
    process.exit(2);
  }
  let report;
  try {
    report = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    console.error(`읽기/파싱 실패: ${error.message}`);
    process.exit(2);
  }
  const errors = validateReport(report);
  if (errors.length > 0) {
    console.error(`스키마 위반 ${errors.length}건:`);
    for (const message of errors) console.error(`  - ${message}`);
    process.exit(1);
  }
  console.log("report.json 스키마 검증 통과");
}
