/** 장바구니 항목의 합계 금액(원)을 계산한다. */
export function cartTotal(items) {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}
