import { execFile } from "node:child_process";

import { readFile, mkdir, writeFile, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const dir = fileURLToPath(new URL("./.command-private/", import.meta.url));
const file = join(dir, "cal.dpapi");
export function powershell(code, input = "") {
  return new Promise((resolve, reject) => {
    const ps = execFile(
      join(
        process.env.SystemRoot,
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      ),
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "$ErrorActionPreference='Stop';" + code,
      ],
      {
        windowsHide: true,
        timeout: 100000,
        env: {
          ...process.env,
          PSModulePath: join(
            process.env.SystemRoot,
            "System32",
            "WindowsPowerShell",
            "v1.0",
            "Modules",
          ),
        },
      },
      (error, out) =>
        error
          ? reject(Error("Windows credential operation failed"))
          : resolve(out.trim()),
    );
    ps.stdin.on("error", () => {});
    ps.stdin.end(input);
  });
}
export async function provision(token) {
  if (!/^cal_live_[a-zA-Z0-9_-]{20,128}$/.test(token))
    throw Error("Invalid Cal.com key format");
  const results = await bookings(token);
  const encrypted = await powershell(
    "$s=ConvertTo-SecureString ([Console]::In.ReadToEnd()) -AsPlainText -Force;ConvertFrom-SecureString $s",
    token,
  );
  if (!encrypted.startsWith("01000000")) throw Error("Could not protect key");
  await mkdir(dir, { recursive: true });
  await writeFile(file + ".tmp", encrypted, { mode: 0o600 });
  await rename(file + ".tmp", file);
  return results.length;
}
export async function bookings(token, request = fetch) {
  let cursor = "",
    rows = new Map();
  for (let n = 0; n < 20; n++) {
    const url = new URL("https://api.cal.com/v2/bookings");
    url.searchParams.set("status", "upcoming");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await request(url, {
      headers: {
        Authorization: "Bearer " + token,
        "cal-api-version": "2026-05-01",
      },
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) throw Error("Cal.com returned HTTP " + res.status);
    const body = await res.json();
    if (
      body.status !== "success" ||
      !Array.isArray(body.data) ||
      typeof body.pagination?.hasMore !== "boolean"
    )
      throw Error("Unexpected booking response");
    for (const b of body.data) {
      if (b.status !== "accepted") continue;
      if (
        !b.uid ||
        !Number.isFinite(Date.parse(b.start)) ||
        !(Date.parse(b.end) > Date.parse(b.start))
      )
        throw Error("Invalid booking");
      const id =
        "cal-" + createHash("sha256").update(String(b.uid)).digest("hex");
      const link =
        [b.meetingUrl, b.location].find(
          (x) => typeof x === "string" && /^https:\/\//i.test(x),
        ) || "";
      rows.set(id, {
        id,
        title: String(b.title || "Cal.com booking").slice(0, 250),
        start: new Date(b.start).toISOString(),
        end: new Date(b.end).toISOString(),
        url: link,
      });
    }
    if (!body.pagination.hasMore) return [...rows.values()];
    if (!body.pagination.nextCursor) throw Error("Missing booking cursor");
    cursor = body.pagination.nextCursor;
  }
  throw Error("Too many pages to sync safely");
}
let running = false,
  last = 0;
export async function handleCal(req, res) {
  const send = (status, body) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    res.end(JSON.stringify(body));
  };
  if (
    req.method !== "POST" ||
    req.headers.origin !== "http://127.0.0.1:4197" ||
    req.headers["x-command"] !== "cal-v1" ||
    req.headers["sec-fetch-site"] !== "same-origin"
  )
    return send(403, {});
  if (running || Date.now() - last < 5000) return send(429, {});
  running = true;
  last = Date.now();
  try {
    const encrypted = await readFile(file, "utf8");
    const disconnect = req.url === "/cal/disconnect";
    const message = disconnect
      ? "Remove the saved Cal.com key from this computer?"
      : "Allow Command to read upcoming Cal.com bookings into the open vault? Only approve if you clicked Refresh.";
    const approved = await powershell(
      "(New-Object -ComObject WScript.Shell).Popup('" +
        message +
        "',55,'Command - Cal.com',292)",
    );
    if (approved !== "6") return send(403, {});
    if (disconnect) {
      await unlink(file);
      return send(200, { removed: true });
    }
    const token = await powershell(
      "$s=ConvertTo-SecureString ([Console]::In.ReadToEnd());[System.Net.NetworkCredential]::new('', $s).Password",
      encrypted,
    );
    send(200, { bookings: await bookings(token) });
  } catch (err) {
    send(err.code === "ENOENT" ? 404 : 502, {});
  } finally {
    running = false;
  }
}
