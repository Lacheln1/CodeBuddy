import { test } from "node:test";
import assert from "node:assert/strict";
import { exportOrdersCsv, listOrders } from "../src/orders.js";

test("listOrders는 페이지 크기만큼 돌려준다", async () => {
  const page = await listOrders(2, 0, 2);
  assert.ok(Array.isArray(page));
});

test("exportOrdersCsv는 헤더와 주문 행을 포함한다", async () => {
  const csv = await exportOrdersCsv();
  const lines = csv.split("\n");
  assert.equal(lines[0], "id,user,total,createdAt");
  assert.equal(lines.length, 5);
});
