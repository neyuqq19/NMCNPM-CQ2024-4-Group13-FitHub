// Chạy lại đúng các bước + selector của 4 kịch bản Katalon bằng Playwright (Edge) để kiểm tra trước khi có Katalon.
// Chạy trong src/web-client:  QA_PASSWORD=... node ../../docs/test/SCRUM-124/tools/replay_check.mjs
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("@playwright/test");

const BASE = "http://127.0.0.1:5173";
const PW = process.env.QA_PASSWORD;
if (!PW) throw new Error("Cần QA_PASSWORD");
const OUT = fileURLToPath(new URL("../replay-evidence", import.meta.url));
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "msedge" });
const results = [];
const expect = (cond, msg) => { if (!cond) throw new Error(msg); };

async function run(name, fn) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  try {
    await fn(page);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    results.push([name, "PASSED"]);
  } catch (e) {
    await page.screenshot({ path: `${OUT}/${name}-FAILED.png` }).catch(() => {});
    results.push([name, "FAILED: " + e.message]);
  } finally { await page.context().close(); }
}
async function loginAdmin(page) {
  await page.goto(BASE + "/#/login");
  await page.locator("#admin-identifier").fill("admin@fithub.vn");
  await page.locator("#admin-password").fill(PW);
  await page.locator('button[type="submit"]').click();
  await page.locator("button.logout").waitFor({ timeout: 15000 });
}
async function setDate(page, sel, v) {
  await page.locator(sel).evaluate((el, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  }, v);
}
async function openReport(page) {
  await page.locator('a[href="#/reports/operations"]').click();
  await page.locator("xpath=//h1[normalize-space()='Báo cáo vận hành']").waitFor({ timeout: 15000 });
}
const apply = "xpath=//section[contains(@class,'report-filters')]//button[normalize-space()='Áp dụng']";
const FROM = '.report-filters label:nth-of-type(1) input[type="date"]', TO = '.report-filters label:nth-of-type(2) input[type="date"]';

await run("TC_AUTO_UC02_01", async (p) => {
  await loginAdmin(p);
  expect(await p.getByText("Nguyễn Hữu Quyền").first().isVisible(), "thiếu tên Admin");
  expect(await p.locator('a[href="#/reports/operations"]').count() === 1, "thiếu menu báo cáo");
  expect(!p.url().includes("#/login"), "vẫn ở login");
});
await run("TC_AUTO_UC02_02", async (p) => {
  await p.goto(BASE + "/#/login");
  await p.locator("#admin-identifier").fill("khongtontai.qa@example.com");
  await p.locator("#admin-password").fill("SaiMatKhau!123");
  await p.locator('button[type="submit"]').click();
  await p.locator("#login-error").waitFor({ timeout: 15000 });
  expect((await p.locator("#login-error").innerText()).trim() === "Thông tin đăng nhập hoặc mật khẩu không chính xác.", "sai thông báo");
  expect(p.url().includes("#/login"), "rời trang login");
  expect(await p.locator("button.logout").count() === 0, "vào được khu quản trị");
});
await run("TC_AUTO_UC17_01", async (p) => {
  await loginAdmin(p); await openReport(p);
  await setDate(p, FROM, "2026-12-01"); await setDate(p, TO, "2026-12-10");
  await p.locator(".report-filters select").selectOption("DAY");
  await p.locator(apply).click();
  await p.locator("xpath=//h2[normalize-space()='Thu tiền và hoạt động theo kỳ']").waitFor({ timeout: 15000 });
  expect(await p.getByText("Giờ cao điểm check-in").count() > 0, "thiếu biểu đồ giờ cao điểm");
  expect(await p.locator(".report-filters .report-error").count() === 0, "có lỗi khoảng ngày");
});
await run("TC_AUTO_UC17_02", async (p) => {
  await loginAdmin(p); await openReport(p);
  await setDate(p, FROM, "2026-12-10"); await setDate(p, TO, "2026-12-01");
  await p.locator(apply).click();
  await p.locator(".report-filters .report-error").waitFor({ timeout: 10000 });
  expect((await p.locator(".report-filters .report-error").innerText()).trim() === "Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.", "sai thông báo");
  expect(await p.getByText("Thu tiền và hoạt động theo kỳ").count() > 0, "trang mất số liệu");
});
await browser.close();
for (const [n, r] of results) console.log(n.padEnd(18), r);
process.exit(results.every(([, r]) => r === "PASSED") ? 0 : 1);
