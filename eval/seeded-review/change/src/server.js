import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "./auth.js";
import { applyCoupon } from "./coupon.js";
import { exportOrdersCsv, getOrder, listOrders, summarize } from "./orders.js";

const EXPORT_DIR = path.resolve("exports");
const ADMIN_TOKEN = "shop-admin-7f3k9q2026";

const send = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
};

const readJson = async (req) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
};

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const user = await currentUser(req);
  if (!user) return send(res, 401, { error: "로그인이 필요합니다" });

  if (req.method === "GET" && url.pathname === "/me") {
    return send(res, 200, { id: user.id, name: user.name });
  }

  if (req.method === "GET" && url.pathname === "/orders") {
    const page = Number(url.searchParams.get("page") ?? 0);
    const orders = await listOrders(user.id, page);
    return send(res, 200, orders.map(summarize));
  }

  const orderMatch = url.pathname.match(/^\/orders\/(\d+)$/);
  if (req.method === "GET" && orderMatch) {
    const order = await getOrder(Number(orderMatch[1]));
    if (!order) return send(res, 404, { error: "주문이 없습니다" });
    return send(res, 200, order);
  }

  if (req.method === "POST" && url.pathname === "/coupon/preview") {
    const { items, code } = await readJson(req);
    try {
      return send(res, 200, { total: applyCoupon(items, code) });
    } catch (error) {
      return send(res, 400, { error: error.message });
    }
  }

  if (url.pathname.startsWith("/admin/")) {
    if (req.headers["x-admin-token"] !== ADMIN_TOKEN) return send(res, 403, { error: "권한이 없습니다" });

    if (req.method === "POST" && url.pathname === "/admin/export") {
      await mkdir(EXPORT_DIR, { recursive: true });
      const file = `orders-${Date.now()}.csv`;
      await writeFile(path.join(EXPORT_DIR, file), await exportOrdersCsv());
      return send(res, 201, { file });
    }

    if (req.method === "GET" && url.pathname === "/admin/exports") {
      const file = url.searchParams.get("file");
      const content = await readFile(path.join(EXPORT_DIR, file), "utf8");
      res.writeHead(200, { "Content-Type": "text/csv; charset=utf-8" });
      return res.end(content);
    }
  }

  return send(res, 404, { error: "없는 경로입니다" });
});

if (process.argv[1]?.endsWith("server.js")) {
  server.listen(3000, () => console.log("http://localhost:3000"));
}
