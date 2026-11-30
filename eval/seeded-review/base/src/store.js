// 데이터 접근 계층. 지금은 메모리 배열이지만 실제 서비스에서는 DB 조회로 바뀐다.
const users = [
  { id: 1, name: "kim", role: "admin" },
  { id: 2, name: "lee", role: "member" },
  { id: 3, name: "park", role: "member" },
];

const orders = [
  { id: 101, userId: 2, items: [{ sku: "A1", price: 12000, quantity: 2 }], createdAt: "2026-11-01" },
  { id: 102, userId: 2, items: [{ sku: "B7", price: 4500, quantity: 1 }], createdAt: "2026-11-03" },
  { id: 103, userId: 3, items: [{ sku: "A1", price: 12000, quantity: 1 }], createdAt: "2026-11-04" },
  { id: 104, userId: 2, items: [{ sku: "C2", price: 8000, quantity: 3 }], createdAt: "2026-11-10" },
];

export async function findUser(id) {
  return users.find((user) => user.id === id) ?? null;
}

export async function findOrder(id) {
  return orders.find((order) => order.id === id) ?? null;
}

export async function listAllOrders() {
  return [...orders];
}
