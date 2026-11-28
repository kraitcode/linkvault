// Мини-сервер статики для проверки интерфейса: node scripts/serve-dist.mjs 1431 dist
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";

const port = Number(process.argv[2] ?? 1431);
const root = resolve(process.argv[3] ?? "dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

createServer((request, response) => {
  const path = join(root, decodeURIComponent(request.url.split("?")[0]));
  const file = existsSync(path) && statSync(path).isFile() ? path : join(root, "index.html");
  response.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
}).listen(port, () => console.log(`http://127.0.0.1:${port}`));
