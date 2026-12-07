# Liệu — xử lý bug và edge cases

Phạm vi theo `lieu.md`, nhánh PR `fix/lieu-bugs-edge-cases`. Đã tích hợp `main` tại `bdd6f6f` và backend Hợp PR #34 tại `7127548` (merge local `8337bec`). PR #34 cần merge trước #33 để diff chỉ còn phần Liệu.

## Kết quả theo đầu việc

| Mục | Đã thực hiện | Phụ thuộc / giới hạn |
| --- | --- | --- |
| UC11 | Dùng `equipmentCode/equipmentName` trực tiếp từ API list, bỏ toàn bộ fetch detail theo từng hàng và cache tạm. Chi tiết phiếu có nút bảo trì, từ chối kèm lý do; giữ requestId/body khi thử lại sau lỗi mạng, xử lý 409 bằng tải lại trạng thái. Inbox thông báo phân biệt SIMULATED/FCM. | Khu vực lấy từ danh mục thiết bị dùng chung; người báo chỉ tải khi mở chi tiết. Push thật chưa QA trên thiết bị. |
| UC09 | Web/Mobile giải thích điều kiện QR. Web thêm mục hoa hồng trong lịch hẹn: PT dùng `/api/commissions/my`, Admin dùng `/api/commissions`, lọc tháng/PT, phân trang, tổng toàn kỳ bằng BigInt để không làm tròn sai tiền. | Hoa hồng ghi nhận không đồng nghĩa đã thanh toán. Bộ lọc UI dùng tháng; API vẫn hỗ trợ khoảng ngày. |
| UC06 | Giữ bản nháp hồ sơ và chứng chỉ khi `VERSION_CONFLICT`; tải phiên bản mới vào vùng đối chiếu, người dùng chọn giữ bản nháp rồi thử lưu lại. Preview avatar/chứng chỉ có fallback. Admin tạo tài khoản PT có kiểm tra dữ liệu, quyền, trùng email/điện thoại và audit. | Không tự động ghi đè khi xung đột; chứng chỉ bị xóa trên máy chủ cần sao chép bản nháp để tạo lại. |
| UC07 | Cảnh báo `ON_LEAVE`; Admin tạo, đóng/mở lại, xóa ca của PT được chọn. Chặn đăng ký ca đã bắt đầu tại backend. | Giữ nguyên quy tắc không đổi ca `BOOKED` và báo trước 24 giờ; không bổ sung quyền bỏ qua thời hạn cho tình huống nghỉ đột xuất. |
| UC08 | Modal Admin chọn hội viên → PT → ngày/ca trống → `POST /api/appointments`; giữ dữ liệu khi lỗi, tải lại ca bị tranh chấp, ngăn gửi trùng; hỗ trợ bàn phím/Escape và thử lại các danh sách. | Phân trang gửi `page/pageSize` và chỉ hiện khi response có metadata từ backend PR #31. Backend local cũ chưa phân trang; không mô phỏng tổng số sai. |
| UC18 → UC13 | Nút “Tập theo ngày này” chỉ ở kế hoạch đã áp dụng; điền bài/hiệp/gợi ý reps, không tự đánh dấu hoàn thành hay tự lưu. Giữ bản nháp khi chuyển màn; hỏi thay/giữ khi nhập ngày khác. | Bản nháp giữ trong phiên ứng dụng, không tồn tại qua khởi động lại. Khi tích hợp PR #32 cần đối chiếu phần UC13 mới của Trí. |

Bản sửa dấu đóng `@media print` trong CSS đã có trên `main`; PR này không lặp lại thay đổi đó.

## API mới trong phạm vi Liệu

- `POST /api/trainers`: chỉ Admin, body `{ displayName, email, phone?, password }`, trả `TrainerProfileDto`. Role luôn do máy chủ đặt là `TRAINER`; profile được tạo bằng trigger hiện hữu trong cùng transaction; tài khoản được Admin xác minh khi tạo. Không ghi mật khẩu vào audit.
- `POST /api/trainers/:target/availability`, `PATCH /api/trainers/:target/slots/:slotId/availability`, `DELETE /api/trainers/:target/slots/:slotId`: PT dùng `me`/ID của mình; Admin dùng ID PT đích. Vẫn kiểm tra ca thuộc PT, trạng thái và thời hạn; audit lưu Admin thực hiện.

## Bàn giao liên nhóm

- Hợp: đã tích hợp và kiểm thử API trong [PR #34](https://github.com/neyuqq19/NMCNPM-CQ2024-4-Group13-FitHub/pull/34), commit `7127548`. Từ chối dùng `POST /api/incidents/:id/reject` với `{ requestId, reason }`; thông tin thiết bị dùng fields mới từ list/detail.
- Quang: giao diện dùng trường `page?`, `pageSize?` tương thích [PR #31](https://github.com/neyuqq19/NMCNPM-CQ2024-4-Group13-FitHub/pull/31). Cần chạy lại tích hợp sau khi merge backend này.
- Trí: dùng tên `onStartDay`, `PlanStart`, `planDayToWorkout`, `startFromPlan` theo [PR #32](https://github.com/neyuqq19/NMCNPM-CQ2024-4-Group13-FitHub/pull/32). Đã giữ luồng nhật ký `IN_PROGRESS`, đổi bài, tiến độ và trợ lý có trên `main`; vẫn cần đối chiếu các thay đổi còn lại của PR #32 khi tích hợp. Không merge toàn bộ PR trong lần sửa này.
- Thông báo sự cố dùng `pushMode` từ backend (SIMULATED hoặc FCM). UI giải thích SENT chỉ là provider chấp nhận; dispatch vẫn có thể để lại FAILED. Không bật worker/push thật trong test.

## Kiểm chứng trước khi tích hợp Hợp (lịch sử)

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
```

## Kiểm chứng tích hợp Hợp ngày 06/12/2026

- Typecheck và build toàn workspace đạt; chỉ còn cảnh báo bundle/import QR hiện hữu.
- Toàn bộ backend sau tích hợp Hợp: 184/184 đạt với `npm test`.
- Đã xem ảnh giao diện desktop/mobile; kiểm tra lại sau khi animation đổi viewport kết thúc, nội dung không bị sidebar che.
- Web: 15/15 đạt, gồm kiểm thử mất phản hồi giữ requestId, xung đột 409, lý do trắng, PT không gửi trainerId, bộ lọc/phân trang/empty/error, tổng tiền lớn, inbox không gọi detail thiết bị.
- Kịch bản UI + API + PostgreSQL thật: Admin từ chối phiếu, equipment trở lại OPERATIONAL, đúng một audit; tải lại vẫn thấy lý do; Admin và PT thấy khoản hoa hồng đã lưu. Hai vai trò dùng endpoint riêng.
- Đã bỏ helper cache và 2 unit test cache vì không còn đường gọi N+1; regression thay thế nằm trong `incident-actions.spec.ts`.
- Ảnh kiểm thử lưu tại `web-client/test-results/hop-integration-real-Hop-b-6c979--read-persisted-commissions/` (artifact local, không commit).
- Chưa chạy push FCM trên thiết bị thật. PR #31/#32 vẫn là các tích hợp độc lập chưa merge.

Lệnh kiểm thử mới (từ `src`, với PostgreSQL fithub_test local):

```powershell
npm run typecheck
npm run build
npm test
npm run test:e2e -- hop-integration.spec.ts incident-actions.spec.ts incident-inbox.spec.ts pt-booking-admin.spec.ts pt-bookings-ui.spec.ts pa5-trainer-qr.spec.ts
```
