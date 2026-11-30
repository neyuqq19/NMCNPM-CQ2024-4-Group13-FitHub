import { expect, test, type Page } from "@playwright/test";
import { checkInFixture } from "../../backend/test/check-in-fixture";

async function login(page: Page, email: string, password: string) {
  await page.goto("/");
  await page.getByLabel("Email hoặc số điện thoại", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByText("GÓI TẬP HIỆN TẠI")).toBeVisible();
}

test("UC19 chat keeps a safety block mandatory and renders server advice without saving locally", async ({ page }) => {
  const f = await checkInFixture(true);
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/ai/exercise-assistant/chat", async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    bodies.push(body);
    if (bodies.length === 1) { await route.abort("failed"); return; }
    if (bodies.length === 3) {
      await route.fulfill({ status: 422, contentType: "application/json", body: JSON.stringify({ code: "SAFETY_REVIEW_REQUIRED", message: "Cần hỗ trợ an toàn." }) });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ conversationId: "conv-1", answer: "Giữ thân người ổn định và bắt đầu với mức tạ nhẹ.", safetyNotice: "Dừng tập nếu xuất hiện đau.", generatedAt: "2026-11-30T02:00:00.000Z" }) });
  });
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Hỏi Trợ lý tập luyện AI" }).click();
  await page.getByLabel("Câu hỏi cho trợ lý").fill("Làm sao giữ lưng ổn định khi squat?");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText(/Mất kết nối mạng/)).toBeVisible();
  await page.getByRole("button", { name: "Thử lại câu hỏi cũ" }).click();
  await expect(page.getByText("Giữ thân người ổn định và bắt đầu với mức tạ nhẹ.")).toBeVisible();
  await expect(page.getByText("Dừng tập nếu xuất hiện đau.")).toBeVisible();
  expect(bodies[0]?.requestId).toBeTruthy();
  expect(bodies[0]).toEqual(bodies[1]);
  expect(bodies[0]?.message).toBe("Làm sao giữ lưng ổn định khi squat?");
  await page.getByLabel("Câu hỏi cho trợ lý").fill("Tôi bị đau ngực và khó thở khi tập.");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByTestId("assistant-safety-block")).toBeVisible();
  await expect(page.getByText(/hãy dừng tập và liên hệ huấn luyện viên/)).toBeVisible();
  await expect(page.getByLabel("Câu hỏi cho trợ lý")).toHaveCount(0);
  await expect(page.getByRole("button")).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => /chat|prompt|assistant/i.test(key)))).toEqual([]);
});

test("UC19 chat reports AI_UNAVAILABLE and keeps the failed question retryable", async ({ page }) => {
  const f = await checkInFixture(true);
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/ai/exercise-assistant/chat", async (route) => {
    bodies.push(route.request().postDataJSON() as Record<string, unknown>);
    await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ code: "AI_UNAVAILABLE", message: "AI unavailable" }) });
  });
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Hỏi Trợ lý tập luyện AI" }).click();
  await page.getByLabel("Câu hỏi cho trợ lý").fill("Cách khởi động trước khi chạy?");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText(/Trợ lý AI hiện tạm thời không khả dụng/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Thử lại câu hỏi cũ" })).toBeVisible();
  expect(bodies[0]?.requestId).toBeTruthy();
  expect(bodies[0]?.message).toBe("Cách khởi động trước khi chạy?");
});
