import { createServer } from "node:http";
import { currentUser } from "./auth.js";

const send = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
};

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const user = await currentUser(req);
  if (!user) return send(res, 401, { error: "로그인이 필요합니다" });

  if (req.method === "GET" && url.pathname === "/me") {
    return send(res, 200, { id: user.id, name: user.name });
  }

  return send(res, 404, { error: "없는 경로입니다" });
});

if (process.argv[1]?.endsWith("server.js")) {
  server.listen(3000, () => console.log("http://localhost:3000"));
}
