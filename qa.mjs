import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import { preview } from "vite";
const server = await preview({
  preview: { port: 4188, host: "127.0.0.1", strictPort: true },
});
const browser = await chromium.launch({
  channel: process.env.BROWSER || "msedge",
  headless: true,
});
try {
  const page = await browser.newPage();
  const dir = "test-results/";
  fs.mkdirSync(dir, { recursive: true });
  page.setDefaultTimeout(45000);
  page.on("pageerror", (err) => console.log("error", err.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await page.goto("http://127.0.0.1:4188/");
  await page.waitForSelector("nav button", { state: "attached" });
  for (const size of [
    [1366, 900],
    [390, 844],
    [820, 1024],
  ]) {
    const [width, height] = size;
    await page.setViewportSize({ width, height });
    for (let i = 0; i < 8; i++) {
      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press(String(i + 1));
      await page.screenshot({ path: dir + width + "-" + i + ".png" });
      if (await page.evaluate(() => document.body.scrollWidth > innerWidth))
        console.log("overflow", size, i);
    }
  }
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("1");
  const click = (a) =>
    page
      .locator('[data-a="' + a + '"]:visible')
      .first()
      .click();
  const save = () => page.locator("dialog form button.primary").click();
  const fill = (name, v) => page.locator("dialog [name=" + name + "]").fill(v);
  await click("add:Event");
  const pass = crypto.randomUUID();
  await fill("pass", pass);
  await fill("again", pass);
  await save();
  await fill("title", "QA calendar");
  await fill("start", "10:00");
  await fill("end", "11:00");
  await save();
  await page.locator(".agenda").getByText("QA calendar", { exact: true }).waitFor();
  await click("add:Task");
  await fill("title", "QA task");
  await save();
  await page.locator(".check").click();
  await page.waitForSelector(".finished");
  assert(
    !(await page.evaluate(() => localStorage.command.includes("QA task"))),
  );
  await page.reload();
  await fill("pass", pass);
  await save();
  await page.waitForSelector(".finished");
  await page.locator(".agenda .entry").first().click();
  await fill("title", "Edited");
  await save();
  await page.locator(".agenda").getByText("Edited", { exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.locator("dialog .danger").click();
  await page
    .locator(".agenda").getByText("Edited", { exact: true })
    .waitFor({ state: "detached" });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await fill("pass", pass);
  await save();
  await page.waitForSelector(".finished");
  await page.keyboard.press("5");
  await click("workNew");
  await click("add:Objective");
  await fill("title", "QA goal");
  await fill("progress", "1");
  await save();
  await page.waitForSelector('progress[value="1"]');
  await page.keyboard.press("8");
  await click("theme:light");
  await page.waitForSelector('[data-theme="light"]');
  await page.keyboard.press("1");
  await page.screenshot({ path: dir + "light.png" });
  console.log("CRUD, vault, objectives, offline and theme passed");
} finally {
  await browser.close();
  await server.close();
}

