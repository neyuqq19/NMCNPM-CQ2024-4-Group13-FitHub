# Nghiệm thu kỹ thuật backend SCRUM-114

Ngày: **02/12/2026**. Thực thi: Codex automation theo yêu cầu người dùng. Nhánh `codex/scrum-114-backend`, baseline `15a183f108cd44c4cefa60464ff501e0b9148ea1` kèm thay đổi chưa commit. Manifest hash file của bản nghiệm thu được lưu cùng log mới.

**Kết luận: ĐẠT phạm vi backend local theo contract v1, đủ điều kiện bàn giao tích hợp frontend và QA chéo.** Chưa phải nghiệm thu UI/native, production hay FCM thật. Không tự chuyển trạng thái Jira.

## Kết quả thực thi

| Kiểm tra | Kết quả |
|---|---|
| `npm run test:acceptance:pa5` | **5/5 đạt**: HTTP thật, đăng nhập, quyền, nghiệp vụ và worker xử lý chậm |
| `npm run db:test` | **152/152 đạt**, 0 fail, 0 skip; local fithub_test cổng 55432 |
| Cluster sạch cổng 55439 | **22 migration áp dụng**, **17/17 test PA5/acceptance đạt**; cluster đã dừng sau kiểm tra |
| `npm run typecheck` | Đạt contracts/backend/web/mobile |
| `npm run build` | Đạt contracts/backend/web; có cảnh báo CSS/import/bundle hiện hữu ở baseline |
| `git diff --check` | Đạt |
| Tài liệu/minh chứng UC03/UC08 | Giữ nguyên |

## Ma trận nghiệp vụ

| Phạm vi | Kết quả |
|---|---|
| UC09 role/ownership/session | Đạt. HTTP loopback đăng nhập thật; Member dùng MOBILE, Admin/PT dùng WEB; sai chủ sở hữu và phiên bị thu hồi bị chặn. |
| UC09 QR và thời gian | Đạt. Signature, TTL 60s, endTime boundary, expiry, cấp lại và QR sai lịch. Chỉ kiểm tra ca dự kiến, không đo thời gian thực tập. |
| UC09 transaction/commission/idempotency | Đạt. Một ledger duy nhất, snapshot 50.000đ, không trừ buổi lần hai; rollback lỗi; retry ổn định; confirm cạnh tranh NO_SHOW có một trạng thái cuối. |
| UC11 lookup/report/ảnh/quyền | Đạt. Reporter từ session, lookup an toàn; binary lưu thật và tải về đúng bytes; owner/Admin mới đọc; không tin identity/severity của client. |
| UC11 lifecycle/giới hạn/UC10 | Đạt. 3 ảnh tổng/phiếu, 5 MiB/ảnh, TTL, rate limit, duplicate/race; rollback khi ảnh sai; resolve Admin cũ và legacy incident vẫn chạy. |
| UC11 inbox/outbox | Đạt trong chế độ SIMULATED. Event bền vững; retry/lease/max attempts; lỗi push không mất phiếu. Ca thời gian worker dùng test adapter/clock có kiểm soát. |
| UC17 quyền/nguồn/biên kỳ | Đạt. Admin-only, tiền Decimal/string, first purchase toàn lịch sử, check-in event; biên ngày/tháng/năm VN và dashboard cũ. |
| UC17 thiếu nguồn | Đạt theo quyết định v1: refund/net/utilization/churn/retention trả null + INSUFFICIENT_HISTORY + lý do; chưa coi các phép tính đó là đã triển khai đầy đủ. |
| PA4/migration | Đạt. Schema thêm mới, không reset DB; hồi quy toàn backend và cluster sạch đều đạt. |

## Chỉnh lý khi nghiệm thu

1. **Worker lease:** trước đây deadline 60s tính từ đầu batch; thông báo sau có thể nhận lease đã hết nếu thông báo trước xử lý lâu. Đổi sang thời điểm claim riêng cho từng event và so khớp attempts bản đọc. Test giả lập chậm 65s đạt.
2. **Queue consistency:** list/count Admin queue dùng cùng snapshot RepeatableRead.
3. **Input filter:** yêu cầu status là string hợp lệ trước khi đưa vào Prisma, không chỉ String coercion.

Lần test HTTP đầu dùng fixture Member đăng nhập WEB nên bị 403 PLATFORM_FORBIDDEN đúng chính sách PA4. Fixture đã đổi sang MOBILE; không sửa quy tắc phân quyền để làm test đạt. Kết quả trong bảng là lần chạy cuối sau chỉnh lý. Năm ca bổ sung nằm ở `src/backend/test/pa5-acceptance.test.ts` và runner chung.

## Giới hạn và bàn giao

- Backend/contract là phạm vi nghiệm thu; frontend UC09/11/17 chưa tích hợp, chưa thử UI/native/camera thật.
- Push mô phỏng; inbox riêng chưa có read tracking từng Admin. Delivery at-least-once dùng eventId dedupe, không hứa exactly-once với provider.
- Ảnh lưu PostgreSQL riêng tư; chưa transcoding/antivirus/retention tự động. Signature check không chứng minh đã qua codec hoặc malware scan.
- Các metric thiếu nguồn vẫn null như đã chốt. Muốn tính đủ cần refund ledger và lịch sử trạng thái đáng tin.
- Migration chỉ áp dụng DB test; chưa áp dụng Supabase/DB dev, chưa commit/push.
- Không sửa Drive/Jira hay minh chứng UC03/UC08. Log 147 test trước nghiệm thu ở thư mục cha vẫn được giữ nguyên; log mới tách riêng.

Log/manifest mới: `evidence/SCRUM-114/2026-12-02/acceptance/`. Contract và cách chạy: `src/docs/SCRUM-114-BACKEND.md`. Bước bàn giao tiếp theo: review/commit/PR và QA chéo frontend theo yêu cầu người dùng.
