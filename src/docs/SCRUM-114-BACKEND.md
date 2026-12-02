# SCRUM-114 — Backend UC09 / UC11 / UC17

Nhánh làm việc `codex/scrum-114-backend`, nền `15a183f`. Quyết định triển khai theo phê duyệt “chốt theo đề xuất” ngày 02/12/2026. Đây là backend dùng chung, chưa tích hợp UI UC09/11/17. Không chỉnh Drive/Jira hoặc tài liệu/minh chứng UC03/UC08 trong thay đổi này.

## Chạy và migration

Tại `src/`:

```powershell
npm ci
# Cấu hình backend/.env; chạy PostgreSQL local ở terminal riêng nếu dùng local.
npm run db:local
```

Terminal khác tại `src/`:

```powershell
npm run db:generate
npm run db:migrate
npm run dev:api
```

Biến mới xem `backend/.env.example`: PT_COMPLETION_SECRET (32+ ký tự, production bắt buộc), PT_COMMISSION_PER_SESSION_VND=50000 (integer VND không âm), INCIDENT_OUTBOX_ENABLED=false (bật true để tự dispatch push mô phỏng mỗi 30s). Không đưa secret vào VITE_/EXPO_PUBLIC_, log hay Git.

Chỉ chạy migration sau khi kiểm tra đúng DATABASE_URL/DIRECT_URL. Đợt thực thi này **chỉ áp dụng vào local fithub_test**, chưa áp dụng Supabase hoặc DB dev đang dùng.

Hai migration bổ sung:

- `202612020001_scrum114_backend`: challenge, accrual, persistent replay, image/supplement/notice; incidentType/completedAt nullable; unique/FK/check constraints. Không backfill dữ liệu PA4 theo suy đoán.
- `202612020002_pa5_report_indexes`: hai index range report.

Rollback ứng dụng: dừng worker rồi quay lại bản PA4; giữ các bảng/cột mới để bảo toàn ledger và uploads. Không có down script phá lịch sử. Nếu migration chưa áp dụng thì hủy release; nếu đã áp dụng thì sửa roll-forward theo quy trình Prisma.

## Demo fixture cho frontend/QA

Chỉ dùng database local fithub/fithub_test (seed từ chối Supabase). Không seed DB dùng chung:

```powershell
npm run db:seed
npm run db:seed:pa5 -w @fithub/api
```

Demo seed cần SEED_PASSWORD 12+ ký tự, tạo `pa5.member@example.com`, `pa5.trainer@example.com`; không đặt lại mật khẩu hoặc trạng thái các tài khoản có sẵn. In appointmentId/equipmentId/code để dùng contract, không in token/QR. Lịch demo ngày hôm trước đủ điều kiện xác nhận; đã COMPLETED thì seed lại không đổi về CONFIRMED. Máy đã report/retire cũng không reset. Muốn kịch bản mới, dùng fixture riêng từ tests hoặc database test mới, không xóa ledger.

Đăng nhập theo `/api/auth/login`: Member dùng platform MOBILE, Admin dùng WEB, PT dùng WEB/MOBILE; deviceId/requestId UUID như PA4. Dùng token riêng của PT/Member/Admin. Các request/response/error chi tiết nằm trong [contract](api-contracts/README.md).

## Kiểm thử

```powershell
npm run test:pa5
npm run test:acceptance:pa5
npm run db:test
npm run typecheck
npm run build
```

Runner chỉ chấp nhận database local fithub_test, tự migrate trước test. Có thể chọn test thuộc danh sách cho phép, ví dụ `npm run db:test -- test/equipments.test.ts test/pa5-backend.test.ts`. Fixture không reset/xóa DB dùng chung; các record test giữ trong DB riêng để đối chiếu. Test report query lấy baseline trước fixture để chạy lặp được.

QA chính: role/ownership và validation, QR đúng/sai/hết hạn/thu hồi, đúng mốc endTime, retry/race/NO_SHOW, rollback khi ledger lỗi, commission snapshot/config invalid; ảnh thật/MIME/quyền/TTL/3 ảnh, duplicate/rate limit, UC10 resolve và legacy; ngày/giờ VN, first-purchase toàn lịch sử, loại dữ liệu test, null khác 0, dashboard cũ.

## Phạm vi và giới hạn rõ ràng

- UC09 xác nhận ca dự kiến đã hết, không chứng minh người tập thực sự tập đủ 60 phút.
- Upload ảnh là storage PostgreSQL thật, riêng tư; chưa có image transcoding, quét malware hoặc retention tự động. Signature check không thay thế bộ giải mã/antivirus. Cần thêm storage/retention nếu dùng quy mô lớn.
- UC11 có durable admin inbox riêng, push adapter mô phỏng. Provider gửi ít nhất một lần; eventId dùng dedupe. Chưa có FCM thật hoặc read tracking từng Admin.
- UC17 chưa có nguồn refund/status history, nên các metric tương ứng trả null có lý do như contract, không phải 0. Không đưa metric đó vào nghiệm thu như đã tính được đầy đủ.
- Seed chỉ phục vụ local; không cung cấp dữ liệu sản xuất. Chưa chạy UI/native E2E của PA5 hoặc triển khai production.

## Phối hợp tiếp theo

Liệu tích hợp PT phát QR/Member xác nhận và lookup/upload/report thiết bị theo DTO mới. Quyền tích hợp report, hiển thị null/reason/provisional thay vì số 0. Trí dùng test/fixture/contract để kiểm thử chéo. Quang tiếp tục UC12/14/18/19; schema mới không đổi Exercise/Workout fields. Không tự gửi thông báo hoặc đổi workflow Jira thay các thành viên.
