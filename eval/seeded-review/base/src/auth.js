import { findUser } from "./store.js";

/** 요청 헤더의 사용자 ID로 현재 사용자를 찾는다. 없으면 null. */
export async function currentUser(req) {
  const id = Number(req.headers["x-user-id"]);
  if (!Number.isInteger(id)) return null;
  return findUser(id);
}
