import { provision } from "./cal.mjs";
if (!process.stdin.isTTY || process.platform !== "win32")
  throw Error("Open in a Windows terminal");
process.stdin.setRawMode(true);
process.stdin.setEncoding("utf8");
console.log(
  "Cal.com key (hidden). Press Enter to verify and save with Windows encryption.",
);
let value = "";
for await (const chunk of process.stdin) {
  if (chunk.includes("\x03")) process.exit(1);
  for (const c of chunk) {
    if (c === "\r" || c === "\n") {
      process.stdin.setRawMode(false);
      try {
        const count = await provision(value.replace(/\x1b\[[IO]/g, "").trim());
        console.log(
          "Verified and encrypted. Upcoming confirmed bookings:",
          count,
        );
      } catch (err) {
        console.log(
          "Setup error",
          err.name,
          err.code,
          err.cause?.code,
          /^(Invalid Cal.com|Cal.com returned|Windows credential|Could not protect|Unexpected booking|Missing booking|Too many pages)/.test(
            err.message,
          )
            ? err.message
            : "See connection settings",
        );
        process.exitCode = 1;
      }
      process.exit(process.exitCode || 0);
    }
    if (c === "\b" || c === "\x7f") value = value.slice(0, -1);
    else value += c;
  }
}
