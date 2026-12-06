# Liệu — xử lý bug và edge cases

Phạm vi theo `lieu.md`, nhánh PR `fix/lieu-bugs-edge-cases`. Đã tích hợp `main` tại `bdd6f6f` và xử lý xung đột ở điều hướng Mobile, nhật ký tập và bộ lọc lịch hẹn.

## Kết quả theo đầu việc

| Mục | Đã thực hiện | Phụ thuộc / giới hạn |
| --- | --- | --- |
| UC11 | Cache chi tiết thiết bị theo ID trong phiên inbox; gộp yêu cầu đồng thời, dùng lại qua phân trang/bộ lọc, xóa cache khi tải lại. Lỗi một thiết bị không làm mất danh sách phiếu. Thêm liên kết xử lý bảo trì, xem/phân trang thông báo và dispatch thủ công. | API list hiện chưa có thông tin thiết bị nên lần đầu vẫn cần đọc từng ID chưa cache. Từ chối `REJECTED` chờ API Hợp; chủ nhiệm vụ xác nhận chưa bàn giao. |
| UC09 | Web và Mobile hiển thị thời điểm/lý do đủ điều kiện QR, cập nhật theo thời gian, chặn ca ngắn hơn 60 phút và buổi không còn được giữ. | Màn hoa hồng chờ `GET /api/commissions/my` và `GET /api/commissions` của Hợp. |
| UC06 | Giữ bản nháp hồ sơ và chứng chỉ khi `VERSION_CONFLICT`; tải phiên bản mới vào vùng đối chiếu, người dùng chọn giữ bản nháp rồi thử lưu lại. Preview avatar/chứng chỉ có fallback. Admin tạo tài khoản PT có kiểm tra dữ liệu, quyền, trùng email/điện thoại và audit. | Không tự động ghi đè khi xung đột; chứng chỉ bị xóa trên máy chủ cần sao chép bản nháp để tạo lại. |
| UC07 | Cảnh báo `ON_LEAVE`; Admin tạo, đóng/mở lại, xóa ca của PT được chọn. Chặn đăng ký ca đã bắt đầu tại backend. | Giữ nguyên quy tắc không đổi ca `BOOKED` và báo trước 24 giờ; không bổ sung quyền bỏ qua thời hạn cho tình huống nghỉ đột xuất. |
| UC08 | Modal Admin chọn hội viên → PT → ngày/ca trống → `POST /api/appointments`; giữ dữ liệu khi lỗi, tải lại ca bị tranh chấp, ngăn gửi trùng; hỗ trợ bàn phím/Escape và thử lại các danh sách. | Phân trang gửi `page/pageSize` và chỉ hiện khi response có metadata từ backend PR #31. Backend local cũ chưa phân trang; không mô phỏng tổng số sai. |
| UC18 → UC13 | Nút “Tập theo ngày này” chỉ ở kế hoạch đã áp dụng; điền bài/hiệp/gợi ý reps, không tự đánh dấu hoàn thành hay tự lưu. Giữ bản nháp khi chuyển màn; hỏi thay/giữ khi nhập ngày khác. | Bản nháp giữ trong phiên ứng dụng, không tồn tại qua khởi động lại. Khi tích hợp PR #32 cần đối chiếu phần UC13 mới của Trí. |

Bản sửa dấu đóng `@media print` trong CSS đã có trên `main`; PR này không lặp lại thay đổi đó.

## API mới trong phạm vi Liệu

- `POST /api/trainers`: chỉ Admin, body `{ displayName, email, phone?, password }`, trả `TrainerProfileDto`. Role luôn do máy chủ đặt là `TRAINER`; profile được tạo bằng trigger hiện hữu trong cùng transaction; tài khoản được Admin xác minh khi tạo. Không ghi mật khẩu vào audit.
- `POST /api/trainers/:target/availability`, `PATCH /api/trainers/:target/slots/:slotId/availability`, `DELETE /api/trainers/:target/slots/:slotId`: PT dùng `me`/ID của mình; Admin dùng ID PT đích. Vẫn kiểm tra ca thuộc PT, trạng thái và thời hạn; audit lưu Admin thực hiện.

## Bàn giao liên nhóm

- Hợp: cần hợp đồng hoa hồng (fields, tổng hợp, bộ lọc, phân trang) và từ chối phiếu (method/path/body, mã lỗi, quy tắc trạng thái thiết bị). Chưa gọi endpoint phỏng đoán.
- Quang: giao diện dùng trường `page?`, `pageSize?` tương thích [PR #31](https://github.com/neyuqq19/NMCNPM-CQ2024-4-Group13-FitHub/pull/31). Cần chạy lại tích hợp sau khi merge backend này.
- Trí: dùng tên `onStartDay`, `PlanStart`, `planDayToWorkout`, `startFromPlan` theo [PR #32](https://github.com/neyuqq19/NMCNPM-CQ2024-4-Group13-FitHub/pull/32). Đã giữ luồng nhật ký `IN_PROGRESS`, đổi bài, tiến độ và trợ lý có trên `main`; vẫn cần đối chiếu các thay đổi còn lại của PR #32 khi tích hợp. Không merge toàn bộ PR trong lần sửa này.
- Thông báo sự cố hiện có `pushMode: SIMULATED`; UI ghi rõ chưa gửi đến thiết bị thật. Dispatch có thể xử lý nhiều thông báo nhưng từng thông báo vẫn có thể `FAILED`.

## Kiểm chứng

Kiểm thử dùng PostgreSQL `fithub_test` trên localhost; không chạy migration/seed vào dữ liệu production. AI trong browser tests dùng `FAKE`.

- Unit: Mobile 8/8, cache sự cố 2/2.
- Backend: toàn bộ 175/175 đạt qua `npm test` sau khi tích hợp `main`.
- Typecheck toàn workspace và build đạt. Build còn cảnh báo bundle lớn/import QR tĩnh và động; không còn lỗi cú pháp CSS.
- Mobile browser sau khi ghép `main`: 8/8 đạt (`training-plan`, `pt-completion`, `workout-log`, `workout-swap`), gồm lưu `exerciseId` từ kế hoạch xuống database. Fixture QR dùng ca ban ngày đã kết thúc để chạy được cả ban đêm.
- Web sau khi ghép `main`: 13 ca đạt trong lượt đầu; ca `incident-actions` timeout tại `page.goto` khi tải trang, chạy lại riêng đạt (1/1). Tổng 14 ca có kết quả đạt; ghi nhận lần timeout đầu, không thay mã để bỏ qua lỗi.
- Chưa QA camera, ảnh và push trên thiết bị thật; chưa tích hợp các PR chưa merge nêu trên.

Lệnh chạy lại từ `src` với database thử nghiệm đã khởi động:

```powershell
npm run typecheck
npm run build
npm test
npm run test:e2e -- trainers.spec.ts trainer-schedule.spec.ts trainer-admin-ui.spec.ts pt-booking-admin.spec.ts pt-bookings-ui.spec.ts pa5-trainer-qr.spec.ts incident-inbox.spec.ts incident-actions.spec.ts
$env:AI_PROVIDER_MODE='FAKE'
npm run test:mobile -- training-plan.spec.ts pt-completion.spec.ts workout-log.spec.ts workout-swap.spec.ts
npm run test:unit -w @fithub/mobile
node --import tsx --test web-client/test-unit/incident-equipment.test.ts
```
