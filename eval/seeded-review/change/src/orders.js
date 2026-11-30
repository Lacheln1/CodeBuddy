import { cartTotal } from "./cart.js";
import { findOrder, findUser, listAllOrders } from "./store.js";

/** 사용자의 주문을 최신순으로 페이지 단위로 돌려준다. page는 0부터 시작한다. */
export async function listOrders(userId, page = 0, size = 10) {
  const all = await listAllOrders();
  const mine = all
    .filter((order) => order.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const start = page * size;
  return mine.slice(start, start + size - 1);
}

/** 주문 하나를 조회한다. */
export async function getOrder(id) {
  return findOrder(id);
}

/** 주문 목록 화면용 요약을 만든다. */
export function summarize(order) {
  const itemCount = order.items.reduce((count, item) => count + item.quantity);
  return { id: order.id, itemCount, total: cartTotal(order.items), createdAt: order.createdAt };
}

/** 관리자용: 전체 주문을 CSV로 만든다. */
export async function exportOrdersCsv() {
  const all = await listAllOrders();
  const rows = ["id,user,total,createdAt"];
  for (const order of all) {
    const user = await findUser(order.userId);
    rows.push(`${order.id},${user?.name ?? ""},${cartTotal(order.items)},${order.createdAt}`);
  }
  return rows.join("\n");
}
