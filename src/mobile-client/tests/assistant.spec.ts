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

test("UC19 CONVERSATION_EXPIRED clears conversationId on retry and reports AI_RATE_LIMITED", async ({ page }) => {
  const f = await checkInFixture(true);
  const bodies: Record<string, unknown>[] = [];
  await page.route("**/api/ai/exercise-assistant/chat", async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    bodies.push(body);
    if (bodies.length === 1) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ conversationId: "conv-old", answer: "Trả lời đầu.", safetyNotice: null, referencedExerciseIds: [], generatedAt: "2026-12-03T02:00:00.000Z" }) });
      return;
    }
    if (bodies.length === 2) {
      await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ code: "CONVERSATION_EXPIRED", message: "Phiên hết hạn" }) });
      return;
    }
    if (bodies.length === 3) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ conversationId: "conv-new", answer: "Mở phiên mới thành công.", safetyNotice: null, referencedExerciseIds: [], generatedAt: "2026-12-03T02:01:00.000Z" }) });
      return;
    }
    await route.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ code: "AI_RATE_LIMITED", message: "Quá giới hạn" }) });
  });
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Hỏi Trợ lý tập luyện AI" }).click();

  await page.getByLabel("Câu hỏi cho trợ lý").fill("Câu 1");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText("Trả lời đầu.")).toBeVisible();

  await page.getByLabel("Câu hỏi cho trợ lý").fill("Câu 2");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText(/Phiên trò chuyện cũ đã hết hạn/)).toBeVisible();
  await page.getByRole("button", { name: "Thử lại câu hỏi cũ" }).click();
  await expect(page.getByText("Mở phiên mới thành công.")).toBeVisible();
  expect(bodies[1]?.conversationId).toBe("conv-old");
  expect(bodies[2]?.conversationId).toBeNull();
  expect(bodies[2]?.requestId).toBe(bodies[1]?.requestId);

  await page.getByLabel("Câu hỏi cho trợ lý").fill("Câu 3");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText(/gửi quá nhiều câu hỏi liên tiếp/)).toBeVisible();
});

test("UC19 live integration: AI assistant responds from local backend (FAKE mode)", async ({ page }) => {
  const f = await checkInFixture(true);
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Hỏi Trợ lý tập luyện AI" }).click();
  await page.getByLabel("Câu hỏi cho trợ lý").fill("Cách giữ nhịp thở khi tập bench press?");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText(/giờ Việt Nam/)).toBeVisible();
});

test("UC19 reloads recent conversation history and keeps conversationId on next turn", async ({ page }) => {
  const f = await checkInFixture(true);
  const chatBodies: Record<string, unknown>[] = [];
  await page.route("**/api/ai/exercise-assistant/conversations/my", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        conversation: {
          conversationId: "conv-saved-1",
          expiresAt: "2026-12-30T00:00:00.000Z",
          createdAt: "2026-12-06T00:00:00.000Z",
          messages: [
            {
              id: "msg-u1",
              role: "USER",
              content: "Câu hỏi cũ từ phiên trước",
              safetyNotice: null,
              referencedExerciseIds: [],
              createdAt: "2026-12-06T01:00:00.000Z",
            },
            {
              id: "msg-a1",
              role: "ASSISTANT",
              content: "Câu trả lời cũ đã lưu trong DB",
              safetyNotice: null,
              referencedExerciseIds: [],
              createdAt: "2026-12-06T01:00:05.000Z",
            },
          ],
        },
      }),
    });
  });
  await page.route("**/api/ai/exercise-assistant/chat", async (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    chatBodies.push(body);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        conversationId: "conv-saved-1",
        answer: "Câu trả lời tiếp theo.",
        safetyNotice: null,
        referencedExerciseIds: [],
        generatedAt: "2026-12-06T02:00:00.000Z",
      }),
    });
  });
  await login(page, f.email, f.password);
  await page.getByRole("button", { name: "Hỏi Trợ lý tập luyện AI" }).click();
  await expect(page.getByText("Câu hỏi cũ từ phiên trước")).toBeVisible();
  await expect(page.getByText("Câu trả lời cũ đã lưu trong DB")).toBeVisible();

  await page.getByLabel("Câu hỏi cho trợ lý").fill("Hỏi tiếp trong cùng hội thoại");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  await expect(page.getByText("Câu trả lời tiếp theo.")).toBeVisible();
  expect(chatBodies[0]?.conversationId).toBe("conv-saved-1");
});
