import assert from "node:assert/strict";
import test from "node:test";
import { errorText, markReadLocally, revertRead } from "../src/notificationState";

const base = {
  items: [
    { id: "a", isRead: false },
    { id: "b", isRead: true },
  ],
  unread: 1,
};

test("đánh dấu đã đọc trên máy giảm số chưa đọc", () => {
  assert.deepEqual(markReadLocally(base, "a"), {
    items: [
      { id: "a", isRead: true },
      { id: "b", isRead: true },
    ],
    unread: 0,
  });
  assert.equal(markReadLocally(base, "b"), null);
  assert.equal(markReadLocally(base, "x"), null);
});

test("API lỗi → hoàn tác đúng thông báo đó, badge trở lại như cũ", () => {
  const optimistic = markReadLocally(base, "a")!;
  assert.deepEqual(revertRead(optimistic, "a"), base);
  assert.equal(revertRead(base, "a"), base);
});

test("errorText không trả chuỗi rỗng", () => {
  assert.equal(errorText(new Error("Mất kết nối"), "x"), "Mất kết nối");
  assert.equal(errorText(new Error(""), "Mặc định"), "Mặc định");
  assert.equal(errorText("lạ", "Mặc định"), "Mặc định");
});
