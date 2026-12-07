import assert from "node:assert/strict";
import test from "node:test";
import { clockVN, dayVN, resolvePerformedAt, todayVN } from "../src/workoutTime";

// 2026-12-05 21:00 giờ VN = 14:00Z
const NOW = Date.parse("2026-12-05T14:00:00Z");

test("dayVN/todayVN theo múi giờ +07:00 (qua nửa đêm UTC vẫn đúng ngày VN)", () => {
  assert.equal(todayVN(NOW), "2026-12-05");
  assert.equal(dayVN(1, NOW), "2026-12-04");
  assert.equal(todayVN(Date.parse("2026-12-05T18:30:00Z")), "2026-12-06");
});

test("hôm nay, không nhập giờ → thời điểm hiện tại", () => {
  assert.deepEqual(resolvePerformedAt("2026-12-05", "", NOW), { ok: true, performedAt: "2026-12-05T14:00:00.000Z" });
});

test("ghi bù ngày trước, không nhập giờ → không còn null, lấy giờ hiện tại của ngày đó", () => {
  assert.equal(clockVN(null, NOW), "21:00");
  assert.deepEqual(resolvePerformedAt("2026-12-03", "", NOW), { ok: true, performedAt: "2026-12-03T14:00:00.000Z" });
});

test("ghi bù có giờ → đổi đúng từ +07:00 sang UTC", () => {
  assert.deepEqual(resolvePerformedAt("2026-12-04", "06:15", NOW), { ok: true, performedAt: "2026-12-03T23:15:00.000Z" });
});

test("từ chối giờ/ngày ở tương lai và định dạng sai", () => {
  assert.equal(resolvePerformedAt("2026-12-05", "22:00", NOW).ok, false);
  assert.equal(resolvePerformedAt("2026-12-06", "", NOW).ok, false);
  assert.equal(resolvePerformedAt("2026-12-04", "25:00", NOW).ok, false);
  assert.equal(resolvePerformedAt("2026-02-30", "", NOW).ok, false);
});

test("clockVN đọc lại giờ VN từ performedAt đã lưu", () => {
  assert.equal(clockVN("2026-12-03T23:15:00.000Z", NOW), "06:15");
});
