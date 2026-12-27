import { intelligence } from "./intelligence.mjs";
import { createServer } from "node:http";
import { bridge } from "./bridge.mjs";
import { handleCal } from "./cal.mjs";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const types = {
  mjs: "text/javascript",
  js: "text/javascript",
  css: "text/css",
  html: "text/html",
  png: "image/png",
  webmanifest: "application/manifest+json",
};
const paths = new Set(
  fs
    .readdirSync("dist", { recursive: true })
    .map((x) => "/" + x.replaceAll("\\", "/")),
);
createServer((req, res) => {
  if (req.url.startsWith("/gpt/")) return intelligence(req, res);
  const path = req.url === "/" ? "/index.html" : req.url;
  if (path.startsWith("/bridge/")) return bridge(req, res);
  if (
    req.headers.host === "127.0.0.1:4197" &&
    ["/cal/bookings", "/cal/disconnect"].includes(path)
  )
    return handleCal(req, res);
  const mime = types[path.split(".").pop()];
  if (req.headers.host !== "127.0.0.1:4197" || !paths.has(path) || !mime) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": mime,
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; worker-src 'self' blob:; img-src 'self' blob: data:",
  });
  fs.createReadStream("dist" + path).pipe(res);
}).listen(4197, "127.0.0.1", () =>
  console.log("Command is ready at http://127.0.0.1:4197"),
);
