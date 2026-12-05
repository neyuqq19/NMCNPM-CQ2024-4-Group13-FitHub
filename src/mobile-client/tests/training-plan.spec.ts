import { expect, test, type Page } from "@playwright/test";
import type { TrainingPlanDraftDto } from "@fithub/contracts";
import { randomUUID } from "node:crypto";
import { checkInFixture } from "../../backend/test/check-in-fixture";

const path = "/api/ai/training-plans";
const api = "http://127.0.0.1:3102" + path;
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function openSurvey(page: Page) {
  const member = await checkInFixture(false);
  await page.goto("/");
  await page
    .getByLabel("Email hoặc số điện thoại", { exact: true })
    .fill(member.email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(member.password);
  const authenticated = page.waitForResponse((r) =>
    r.url().endsWith("/api/auth/login"),
  );
  await button(page, "Đăng nhập").click();
  const { accessToken } = await (await authenticated).json();
  await page.getByRole("button", { name: /Kế hoạch tập bằng AI/ }).click();
  await button(page, "Tạo kế hoạch mới").click();
  for (const selection of [
    "Tăng thể lực",
    "2 buổi",
    "Thứ 2",
    "Thứ 4",
    "45 phút",
    "Trọng lượng cơ thể",
  ]) {
    await button(page, selection).click();
  }
  return { Authorization: "Bearer " + accessToken };
}

async function generate(page: Page) {
  const response = page.waitForResponse((r) =>
    r.url().endsWith(path + "/preview"),
  );
  await button(page, "Tạo bản nháp").click();
  return await response;
}

test("UC18 validates the survey, keeps a preview inactive, recovers from a stale version and applies the reviewed plan", async ({
  page,
}) => {
  test.skip(
    process.env.AI_PROVIDER_MODE !== "FAKE",
    "Use the isolated FAKE provider with the seeded exercise catalog.",
  );
  const headers = await openSurvey(page);
  await button(page, "Thứ 4").click();
  await button(page, "Rà soát câu trả lời").click();
  await expect(
    page.getByText("Số ngày đã chọn phải bằng số buổi mỗi tuần."),
  ).toBeVisible();
  await expect(button(page, "Tạo bản nháp")).toHaveCount(0);
  await button(page, "Thứ 4").click();
  await button(page, "Không có hạn chế đã biết").click();
  await button(page, "Rà soát câu trả lời").click();

  // The server commits the preview, then the first response is lost in transit.
  let originalRequestId = "";
  let originalDraftId = "";
  await page.route(
    "**" + path + "/preview",
    async (route) => {
      originalRequestId = route.request().postDataJSON().requestId;
      const committed = await route.fetch();
      expect(committed.status()).toBe(201);
      originalDraftId = (await committed.json()).draftId;
      await route.abort();
    },
    { times: 1 },
  );
  await button(page, "Tạo bản nháp").click();
  await expect(page.getByText(/Không kết nối được máy chủ/)).toBeVisible();
  const response = await generate(page);
  expect(response.status()).toBe(201);
  expect(response.request().postDataJSON().requestId).toBe(originalRequestId);
  const draft: TrainingPlanDraftDto = await response.json();
  expect(draft).toMatchObject({
    draftId: originalDraftId,
    version: 1,
    goal: "FITNESS",
    daysPerWeek: 2,
    availableDays: ["MON", "WED"],
    sessionMinutes: 45,
    equipmentCodes: ["BODYWEIGHT"],
    healthDisclosure: { status: "ANSWERED_NONE" },
  });
  await expect(
    page
      .getByText(draft.days[0].exercises[0].exerciseName, { exact: false })
      .first(),
  ).toBeVisible();
  const current = async () => {
    const result = await page.request.get(api + "/my/current", { headers });
    expect(result.status()).toBe(200);
    return (await result.json()).plan;
  };
  expect(await current()).toBeNull();

  await expect(button(page, "Tập theo ngày này")).toHaveCount(0);

  // A second device creates a new draft while the member is reading the old one.
  const superseding = await page.request.post(api + "/preview", {
    headers,
    data: { ...response.request().postDataJSON(), requestId: randomUUID() },
  });
  expect(superseding.status()).toBe(201);
  await button(page, "Áp dụng kế hoạch").click();
  const conflict = page.waitForResponse((r) =>
    r.url().endsWith("/" + draft.draftId + "/apply"),
  );
  await button(page, "Xác nhận áp dụng").click();
  const stale = await conflict;
  expect(stale.status()).toBe(409);
  expect(await stale.json()).toMatchObject({ code: "DRAFT_VERSION_CONFLICT" });
  expect(await current()).toBeNull();

  const regenerated = await generate(page);
  expect(regenerated.status()).toBe(201);
  const latest: TrainingPlanDraftDto = await regenerated.json();
  expect(latest.version).toBeGreaterThan(draft.version);
  await button(page, "Áp dụng kế hoạch").click();
  expect(await current()).toBeNull();
  const apply = page.waitForResponse((r) =>
    r.url().endsWith("/" + latest.draftId + "/apply"),
  );
  await button(page, "Xác nhận áp dụng").click();
  const applied = await apply;
  expect(applied.status()).toBe(201);
  expect(applied.request().postDataJSON()).toMatchObject({
    expectedVersion: latest.version,
  });
  const plan = await applied.json();
  expect(await current()).toMatchObject({
    id: plan.id,
    draftId: latest.draftId,
  });
  await page.reload();
  await page.getByRole("button", { name: /Kế hoạch tập bằng AI/ }).click();
  await expect(
    page
      .getByText(latest.days[0].exercises[0].exerciseName, { exact: false })
      .first(),
  ).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("uc18-current.png") });
  await button(page, "Tập theo ngày này").first().click();
  await expect(page.getByLabel("Tiêu đề buổi tập", { exact: true })).toHaveValue(/Thứ 2/);
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await button(page, "Lưu buổi tập").click();
  await expect(page.getByText("Cần ít nhất 1 hiệp đã tích hoàn thành (✓) để lưu buổi tập.")).toBeVisible();
  await page.getByLabel("Tiêu đề buổi tập", { exact: true }).fill("Bản nháp giữ lại");
  await button(page, "Về trang chủ").click();
  await page.getByRole("button", { name: /Kế hoạch tập bằng AI/ }).click();
  await button(page, "Tập theo ngày này").first().click();
  await button(page, "Giữ bản nháp hiện tại").click();
  await expect(page.getByLabel("Tiêu đề buổi tập", { exact: true })).toHaveValue("Bản nháp giữ lại");
  await button(page, "Về trang chủ").click();
  await page.getByRole("button", { name: /Kế hoạch tập bằng AI/ }).click();
  await button(page, "Tập theo ngày này").first().click();
  await button(page, "Thay bản nháp bằng ngày đã chọn").click();
  await expect(page.getByLabel("Tiêu đề buổi tập", { exact: true })).toHaveValue(/Thứ 2/);
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  const exercise = latest.days[0].exercises[0];
  await page.getByLabel(`${exercise.exerciseName} hiệp 1 mức tạ kg`, { exact: true }).fill("10");
  await page.getByLabel(`${exercise.exerciseName} hiệp 1 số lần`, { exact: true }).fill("8");
  await page.getByRole("checkbox", { name: `Hoàn thành hiệp 1 ${exercise.exerciseName}`, exact: true }).click();
  const saving = page.waitForResponse(r => r.url().endsWith("/api/workouts") && r.request().method() === "POST");
  await button(page, "Lưu buổi tập").click();
  const savedWorkout = await saving;
  expect(savedWorkout.status()).toBe(201);
  expect(savedWorkout.request().postDataJSON().exercises[0].exerciseId).toBe(exercise.exerciseId);
  expect((await savedWorkout.json()).exercises[0].exerciseId).toBe(exercise.exerciseId);
});

test("UC18 safety gate explains a post-surgery referral and leaves the current plan empty", async ({
  page,
}) => {
  const headers = await openSurvey(page);
  await button(page, "Có hạn chế").click();
  await button(page, "Sau phẫu thuật").click();
  await button(page, "Rà soát câu trả lời").click();
  const response = await generate(page);
  expect(response.status()).toBe(422);
  expect(await response.json()).toMatchObject({
    code: "SAFETY_REVIEW_REQUIRED",
  });
  await expect(page.getByText(/bác sĩ|chuyên gia/i).first()).toBeVisible();
  await expect(button(page, "Áp dụng kế hoạch")).toHaveCount(0);
  const current = await page.request.get(api + "/my/current", { headers });
  expect(current.status()).toBe(200);
  expect(await current.json()).toEqual({ plan: null });
});
