import { cartTotal } from "./cart.js";

const COUPONS = {
  WELCOME10: { type: "percent", value: 10, expiresAt: "2027-12-31" },
  SAVE3000: { type: "fixed", value: 3000, expiresAt: "2026-06-30" },
};

/**
 * 쿠폰을 적용한 결제 금액을 계산한다.
 * @param {{price: number, quantity: number}[]} items 장바구니 항목
 * @param {string} code 쿠폰 코드
 * @param {Date} [now] 기준 시각 (테스트용)
 * @returns {number} 할인 후 금액(원), 0 미만이면 0
 */
export function applyCoupon(items, code, now = new Date()) {
  const coupon = COUPONS[code];
  if (!coupon) throw new Error("존재하지 않는 쿠폰입니다");
  if (new Date(coupon.expiresAt) > now) throw new Error("만료된 쿠폰입니다");

  const subtotal = cartTotal(items);
  const discount = coupon.type === "percent" ? coupon.value : coupon.value;
  return Math.max(subtotal - discount, 0);
}
