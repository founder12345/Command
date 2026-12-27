import { fileURLToPath } from "node:url";
import { powershell } from "./cal.mjs";
let client,
  busy = false,
  last = 0;
async function get() {
  if (client) return client;
  const { createChatGPT } =
    await import("./.command-private/siwc/packages/local/dist/index.js");
  client = createChatGPT({
    appName: "Command",
    appId: "command.local",
    sendHostId: true,
    redirectPort: 0,
    storageDir: fileURLToPath(
      new URL("./.command-private/chatgpt/", import.meta.url),
    ),
    credentialEncryption: {
      id: "windows-dpapi-v1",
      isAvailable: () => process.platform === "win32",
      async encrypt(value) {
        const x = await powershell(
          "ConvertTo-SecureString ([Console]::In.ReadToEnd()) -AsPlainText -Force | ConvertFrom-SecureString",
          Buffer.from(value).toString("base64"),
        );
        if (!x.startsWith("01000000")) throw Error();
        return Buffer.from(x);
      },
      async decrypt(value) {
        return Buffer.from(
          await powershell(
            "[System.Net.NetworkCredential]::new([string]::Empty,(ConvertTo-SecureString ([Console]::In.ReadToEnd()))).Password",
            Buffer.from(value).toString(),
          ),
          "base64",
        ).toString();
      },
    },
  });
  return client;
}
export function exact(models) {
  return models.find((m) =>
    [m.slug, m.displayName].some(
      (n) =>
        String(n)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "") === "gpt62solinstant",
    ),
  );
}
export async function intelligence(req, res) {
  const send = (n, data) => {
    res.writeHead(n, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  if (
    req.method !== "POST" ||
    req.headers.host !== "127.0.0.1:4197" ||
    req.headers.origin !== "http://127.0.0.1:4197" ||
    req.headers["sec-fetch-site"] !== "same-origin" ||
    req.headers["x-command"] !== "desktop-v1"
  )
    return send(403, {});
  if (busy) return send(409, { message: "Finish the current request first." });
  busy = true;
  try {
    let input = "";
    for await (const chunk of req) {
      input += chunk;
      if (input.length > 12000) return send(413, {});
    }
    const c = await get(),
      op = req.url.slice(5);
    if (op === "disconnect") {
      await c.disconnect();
      return send(200, { message: "Disconnected" });
    }
    const s =
      op === "login"
        ? await c.signIn({ reconsent: true })
        : await c.getSession();
    if (!s.sharing)
      return send(200, {
        message: "Sign in and approve ChatGPT plan usage to continue.",
      });
    const models = await c.listModels(),
      m = exact(models);
    if (!m)
      return send(200, {
        message:
          "Plan sharing approved. GPT-6.2 Sol Instant is unavailable. No request sent. Available models: " +
          models.map((v) => v.displayName).join(", "),
      });
    if (op !== "ask")
      return send(200, {
        message: "Plan sharing approved · " + m.displayName + " available.",
      });
    const { prompt } = JSON.parse(input);
    if (
      typeof prompt !== "string" ||
      !prompt.trim() ||
      Date.now() - last < 3000
    )
      return send(400, { message: "Enter a request and wait a moment." });
    last = Date.now();
    const result = await c.streamResponse({
      model: m.slug,
      input: prompt,
      instructions:
        "You are a planning assistant in Command. Give concise advice. You cannot directly change calendar data. Never claim to have saved changes.",
    });
    send(200, { message: result.text, model: m.displayName });
  } catch (e) {
    send(400, {
      message:
        e.code === "ERR_MODULE_NOT_FOUND"
          ? "Install the local ChatGPT DevKit first."
          : "ChatGPT request failed. Check sign-in and plan limits. " +
            String(e.code || "")
              .replace(/[^a-z_]/gi, "")
              .slice(0, 40),
    });
  } finally {
    busy = false;
  }
}
