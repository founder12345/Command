import {
  randomBytes,
  randomUUID,
  privateDecrypt,
  createDecipheriv,
  createHash,
} from "node:crypto";
import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { powershell } from "./cal.mjs";
import push from "web-push";
const dir = new URL("./.command-private/", import.meta.url);
const path = (n) => new URL(n, dir);
export async function protect(value) {
  const encrypted = await powershell(
    "ConvertTo-SecureString ([Console]::In.ReadToEnd()) -AsPlainText -Force | ConvertFrom-SecureString",
    JSON.stringify(value),
  );
  if (!encrypted.startsWith("01000000")) throw Error();
  return encrypted;
}
export async function unseal(name) {
  const enc = await readFile(path(name), "utf8");
  return JSON.parse(
    await powershell(
      "[System.Net.NetworkCredential]::new([string]::Empty,(ConvertTo-SecureString ([Console]::In.ReadToEnd()))).Password",
      enc,
    ),
  );
}
async function save(name, s) {
  await mkdir(dir, { recursive: true });
  const tmp = path(randomUUID() + ".tmp");
  await writeFile(tmp, s, { mode: 0o600 });
  await rename(tmp, path(name));
}
let agent,
  job,
  starting = false,
  serial = Promise.resolve(),
  pushState,
  keys;
export function unpack(code, secret) {
  const [version, wrapped, iv, body] = code.trim().split(".");
  if (version !== "CMD1") throw Error();
  const key = privateDecrypt(
    {
      key: Buffer.from(secret, "base64"),
      format: "der",
      type: "pkcs8",
      oaepHash: "sha256",
    },
    Buffer.from(wrapped, "base64"),
  );
  const aes = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64")),
    box = Buffer.from(body, "base64");
  aes.setAuthTag(box.subarray(-16));
  const sub = JSON.parse(
    Buffer.concat([aes.update(box.subarray(0, -16)), aes.final()]).toString(),
  );
  const u = new URL(sub.endpoint);
  if (
    u.protocol !== "https:" ||
    u.port ||
    u.username ||
    u.password ||
    ![
      "web.push.apple.com",
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
    ].includes(u.hostname) ||
    !sub.keys?.p256dh ||
    !sub.keys?.auth
  )
    throw Error();
  return {
    endpoint: u.href,
    keys: { auth: sub.keys.auth, p256dh: sub.keys.p256dh },
  };
}
async function state() {
  if (!pushState)
    try {
      pushState = JSON.parse(await readFile(path("alerts.json"), "utf8"));
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
      pushState = { queue: [], sent: [] };
    }
  return pushState;
}
const persist = () => save("alerts.json", JSON.stringify(pushState));
async function deliver(text) {
  keys ??= await unseal("notify.dpapi");
  const s = await state();
  const sub = unpack(s.code, keys.privateKey);
  await push.sendNotification(sub, JSON.stringify({ text }), {
    TTL: 300,
    timeout: 12000,
    vapidDetails: {
      subject: "https://github.com/founder12345/Command",
      ...keys.vapid,
    },
  });
}
export async function drain(s, now, send) {
  const remaining = [];
  for (const v of s.queue) {
    if (s.sent.includes(v.id) || v.at < now - 300000) continue;
    if (v.at > now || v.retry > now) {
      remaining.push(v);
      continue;
    }
    try {
      await send(
        "An event starts at " +
          new Date(v.at + v.minutes * 60000).toLocaleTimeString("en-GB", {
            timeZone: "Europe/Paris",
            hour: "2-digit",
            minute: "2-digit",
          }) +
          " Paris time.",
      );
      s.sent.push(v.id);
      s.error = false;
    } catch (e) {
      s.error = true;
      if ([404, 410].includes(e.statusCode)) {
        s.code = null;
        s.queue = [];
        return;
      }
      v.attempt = (v.attempt || 0) + 1;
      v.retry = now + 15000 * 2 ** v.attempt;
      if (v.attempt < 4) remaining.push(v);
    }
  }
  s.queue = remaining;
  s.sent = s.sent.slice(-2500);
}
function ordered(fn) {
  const run = serial.then(fn);
  serial = run.catch(() => {});
  return run;
}
setInterval(
  () =>
    ordered(async () => {
      const s = await state();
      if (!s.code || !s.queue.some((x) => x.at <= Date.now())) return;
      await drain(s, Date.now(), deliver);
      await persist();
    }).catch(() => {}),
  15000,
).unref();
let limits = new Map();
export async function bridge(req, res) {
  const send = (n, x = {}) => {
    res.writeHead(n, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    res.end(JSON.stringify(x));
  };
  if (req.method !== "POST" || req.headers.host !== "127.0.0.1:4197")
    return send(403);
  const op = req.url.slice(8);
  if (op === "tool") {
    if (
      req.headers.origin ||
      !agent ||
      req.headers.authorization !== "Bearer " + agent.secret ||
      agent.expires < Date.now() ||
      Date.now() - agent.heartbeat > 10000
    )
      return send(403);
  } else if (
    req.headers.origin !== "http://127.0.0.1:4197" ||
    req.headers["x-command"] !== "desktop-v1" ||
    req.headers["sec-fetch-site"] !== "same-origin"
  )
    return send(403);
  if (
    !/^(enable|poll|reply|disable|tool|pair|status|test|schedule|unpair)$/.test(
      op,
    )
  )
    return send(404);
  const now = Date.now(),
    recent = (limits.get(op) || []).filter((t) => t > now - 60000);
  if (
    recent.length >=
    (op === "poll" ? 120 : op === "pair" || op === "test" ? 5 : 30)
  )
    return send(429);
  limits.set(op, [...recent, now]);
  try {
    let str = "";
    for await (const chunk of req) {
      str += chunk;
      if (str.length > 180000) return send(413);
    }
    const b = JSON.parse(str);
    if (op === "enable") {
      if (
        starting ||
        (agent && agent.expires > now && now - agent.heartbeat < 10000)
      )
        return send(409);
      starting = true;
      try {
        const secret = randomBytes(32).toString("hex"),
          session = randomUUID();
        await save("agent.dpapi", await protect(secret));
        agent = {
          session,
          secret,
          expires: Date.now() + 3600000,
          write: b.write === true,
          heartbeat: Date.now(),
        };
        return send(200, { session });
      } finally {
        starting = false;
      }
    }
    if (op === "tool") {
      if (
        !agent ||
        agent.expires < Date.now() ||
        req.headers.authorization !== "Bearer " + agent.secret
      )
        return send(403);
      if (
        !["get_schedule", "create_event", "update_event"].includes(b.name) ||
        (!agent.write && b.name !== "get_schedule")
      )
        return send(403);
      if (job) return send(409);
      const id = randomUUID();
      const result = await new Promise((resolve) => {
        const timer = setTimeout(() => {
          if (job?.id === id)
            job.finish({ error: "Timed out. Recheck before retrying." });
        }, 18000);
        job = {
          id,
          payload: b,
          finish: (r) => {
            clearTimeout(timer);
            job = undefined;
            resolve(r);
          },
        };
      });
      return send(200, result);
    }
    if (["poll", "reply", "disable"].includes(op)) {
      if (!agent || b.session !== agent.session || agent.expires < now)
        return send(403);
      if (op === "disable") {
        if (job) job.finish({ error: "Session ended" });
        agent = undefined;
        return send(200);
      }
      agent.heartbeat = now;
      if (op === "reply") {
        if (job && job.id === b.id) job.finish(b.result);
        return send(200);
      }
      return send(200, job ? { id: job.id, payload: job.payload } : {});
    }
    await ordered(async () => {
      const s = await state();
      if (op === "pair") {
        keys ??= await unseal("notify.dpapi");
        unpack(b.code, keys.privateKey);
        s.code = b.code;
        s.queue = [];
        s.error = false;
        await persist();
      }
      if (op === "unpair") {
        s.code = null;
        s.queue = [];
        s.sent = [];
        s.error = false;
        await persist();
      }
      if (op === "test") {
        if (!s.code) return send(409);
        await deliver("Test received. Command reminders are ready.");
      }
      if (op === "schedule") {
        if (!s.code) return send(409);
        if (!Array.isArray(b.list) || b.list.length > 1200) return send(400);
        s.queue = b.list
          .filter(
            (v) =>
              Number.isSafeInteger(v.at) &&
              v.at > now &&
              v.at < now + 32 * 86400000 &&
              [5, 10, 15, 30, 60].includes(v.minutes) &&
              typeof v.id === "string",
          )
          .map((v) => ({
            at: v.at,
            minutes: v.minutes,
            id: createHash("sha256").update(v.id).digest("hex"),
          }))
          .filter((v) => !s.sent.includes(v.id));
        await persist();
      }
      send(200, { paired: !!s.code, count: s.queue.length, error: !!s.error });
    });
  } catch {
    send(400, {
      error: "Action failed. Check pairing or unlock the Windows account.",
    });
  }
}
