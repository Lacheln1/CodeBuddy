import { test } from "node:test";
import assert from "node:assert/strict";
import { cartTotal } from "../src/cart.js";

test("cartTotal은 가격 × 수량의 합을 돌려준다", () => {
  assert.equal(cartTotal([{ price: 1000, quantity: 2 }, { price: 500, quantity: 1 }]), 2500);
});

test("cartTotal은 빈 장바구니에 0을 돌려준다", () => {
  assert.equal(cartTotal([]), 0);
});
