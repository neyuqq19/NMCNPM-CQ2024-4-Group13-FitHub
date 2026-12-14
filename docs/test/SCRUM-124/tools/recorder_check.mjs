// Đọc file KatalonRecorder-FitHub-PA5.html và chạy từng lệnh Selenese bằng Playwright (Edge) để kiểm tra trước.
// Chạy trong src/web-client:  QA_PASSWORD=... node ../../docs/test/SCRUM-124/tools/recorder_check.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("@playwright/test");

const html = readFileSync(new URL("../KatalonRecorder-FitHub-PA5.html", import.meta.url), "utf8");
const dec = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const cases = [...html.matchAll(/<table[\s\S]*?colspan="3">([^<]+)<\/td>[\s\S]*?<tbody>([\s\S]*?)<\/tbody><\/table>/g)].map((m) => ({
  name: m[1],
  steps: [...m[2].matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((r) => [r[1], dec(r[2]), dec(r[3])]),
}));
const loc = (page, t) => page.locator(t.replace(/^css=/, "").replace(/^xpath=/, "xpath="));
const browser = await chromium.launch({ channel: "msedge" });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
const vars = {};
const sub = (s) => s.replace(/\$\{(\w+)\}/g, (_, k) => vars[k]);
let allOk = true;
for (const c of cases) {
  let status = "PASSED";
  for (const [cmd, target, value] of c.steps) {
    try {
      switch (cmd) {
        case "store": vars[value] = target === "NHAP_MAT_KHAU_DEMO" ? process.env.QA_PASSWORD : target; break;
        case "open": await page.goto(target); break;
        case "waitForElementVisible": await loc(page, target).first().waitFor({ state: "visible", timeout: 15000 }); break;
        case "type": await loc(page, target).fill(sub(value)); break;
        case "click": await loc(page, target).click(); break;
        case "select": await loc(page, target).selectOption(value.replace(/^value=/, "")); break;
        case "runScript": await page.evaluate(target); break;
        case "assertElementPresent": if ((await loc(page, target).count()) === 0) throw new Error("không thấy"); break;
        case "assertElementNotPresent": await page.waitForTimeout(500); if ((await loc(page, target).count()) > 0) throw new Error("vẫn còn"); break;
        case "assertText": { const t = (await loc(page, target).innerText()).trim(); if (t !== value) throw new Error(`"${t}"`); break; }
        case "captureEntirePageScreenshot": break;
        default: throw new Error("lệnh chưa hỗ trợ");
      }
    } catch (e) { status = `FAILED ở ${cmd} ${target.slice(0, 60)}: ${e.message.split("\n")[0]}`; break; }
  }
  if (status !== "PASSED") allOk = false;
  console.log(c.name.padEnd(18), `${c.steps.length} bước`, status);
}
await browser.close();
process.exit(allOk ? 0 : 1);
