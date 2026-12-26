import fs from "node:fs";
import { createHash } from "node:crypto";
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((x) => fs.statSync("dist/" + x).isFile() && !x.endsWith("sw.js"))
  .map((x) => "/" + x.replaceAll("\\", "/"));
const hash = createHash("sha256");
for (const file of files) hash.update(fs.readFileSync("dist" + file));
fs.writeFileSync(
  "dist/sw.js",
  `const cache='command-${hash.digest("hex").slice(0, 12)}',files=${JSON.stringify(files)}
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('command-')&&k!==cache).map(k=>caches.delete(k))))))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(u.origin!==location.origin||e.request.method!=='GET')return
 const path=u.pathname==='/'?'/index.html':u.pathname
 if(files.includes(path))e.respondWith(caches.open(cache).then(c=>c.match(path)).then(hit=>hit||fetch(e.request)))
})`,
);
