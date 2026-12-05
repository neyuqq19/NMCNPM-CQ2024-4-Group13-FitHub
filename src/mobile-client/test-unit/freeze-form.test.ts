import assert from "node:assert/strict";
import test from "node:test";
import { checkFreeze, freezeDaysLeft, freezeEndsBefore } from "../src/freezeForm";

const limits = { today: "2026-12-05", endsBefore: "2027-06-01", frozenDaysUsed: 0 };
const ok = { days: "14", startsOn: "2026-12-10", reason: "Đi công tác" };

test("hợp lệ → body gửi API đã cắt khoảng trắng", () => {
  assert.deepEqual(checkFreeze({ ...ok, reason: "  Đi công tác " }, limits), {
    ok: true,
    body: { days: 14, startsOn: "2026-12-10", reason: "Đi công tác" },
  });
});

test("số ngày: ngoài 7–30, không phải số nguyên, vượt số ngày còn lại", () => {
  for (const days of ["6", "31", "7.5", "", "abc"])
    assert.equal(checkFreeze({ ...ok, days }, limits).ok, false, days);
  assert.equal(checkFreeze({ ...ok, days: "7" }, limits).ok, true);
  assert.equal(checkFreeze({ ...ok, days: "30" }, limits).ok, true);
  const r = checkFreeze({ ...ok, days: "14" }, { ...limits, frozenDaysUsed: 20 });
  assert.deepEqual(r, { ok: false, field: "days", error: "Gói chỉ còn 10 ngày bảo lưu." });
});

test("ngày bắt đầu: sai định dạng, quá khứ, từ ngày hết hạn trở đi", () => {
  assert.equal(checkFreeze({ ...ok, startsOn: "10/12/2026" }, limits).ok, false);
  assert.equal(checkFreeze({ ...ok, startsOn: "2026-12-04" }, limits).ok, false);
  assert.equal(checkFreeze({ ...ok, startsOn: "2027-06-01" }, limits).ok, false);
  assert.equal(checkFreeze({ ...ok, startsOn: "2026-12-05" }, limits).ok, true);
});

test("lý do bắt buộc, tối đa 1000 ký tự", () => {
  assert.equal(checkFreeze({ ...ok, reason: "   " }, limits).ok, false);
  assert.equal(checkFreeze({ ...ok, reason: "x".repeat(1001) }, limits).ok, false);
});

test("tiện ích ngày", () => {
  assert.equal(freezeDaysLeft(35), 0);
  assert.equal(freezeEndsBefore("2026-12-25", 14), "2027-01-08");
});
