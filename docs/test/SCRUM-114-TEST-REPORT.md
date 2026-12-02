# SCRUM-114 — Kết quả kiểm thử backend

Ngày thực thi: **02/12/2026**. Nhánh `codex/scrum-114-backend`, nền `15a183f` kèm thay đổi chưa commit. Không gán kết quả này cho các commit QR/UC08 cũ. Manifest hash các file được bàn giao nằm trong `evidence/SCRUM-114/2026-12-02/manifest.json`.

## Kết quả

| Kiểm tra | Kết quả thực tế |
|---|---|
| `npm run typecheck` | Đạt contracts/backend/web/mobile |
| `npm run build` | Đạt contracts/backend/web |
| `npm run db:test` | **147/147 test đạt**, 0 fail, 0 skip; PostgreSQL local fithub_test cổng 55432 |
| Migration DB đang có dữ liệu PA4 | Hai migration SCRUM-114 áp dụng thành công, không reset DB; hồi quy UC01/02/03/04/05/06/07/08/10/13/15/16 nằm trong bộ test chung |
| Database sạch trên cluster riêng cổng 55439 | Toàn bộ **22 migration** áp dụng thành công; **12/12 test PA5 đạt**; cluster được dừng sau kiểm tra, không đụng DB cổng 55432 |
| Seed PA5 chạy lặp | Hai lần trên fithub_test trả cùng appointmentId/equipmentId; không reset trạng thái/mật khẩu |
| `git diff --check` | Đạt |

Build có cảnh báo CSS `@media print` thiếu dấu đóng và bundle/import QR đã tồn tại ở baseline. Không sửa phần giao diện/CSS trong task backend này.

## Phạm vi 12 test mới

1. UC09 role/ownership, endTime boundary, HMAC signature, transition/commission và replay đồng thời cùng requestId.
2. QR mới thu hồi QR cũ; đúng expiry boundary bị từ chối; payload không dùng qua lịch khác.
3. Hai requestId khác nhau cạnh tranh và confirm đua NO_SHOW chỉ có một trạng thái cuối/ledger phù hợp.
4. Lỗi unique ledger cưỡng bức sau bước update gây rollback appointment/challenge; retry sau khắc phục thành công.
5. UC11 lookup an toàn; binary upload thật; MIME/signature, quá 5 MiB trả 413, quyền đọc và expiry.
6. Worker lease hết hạn phục hồi; hai dispatcher tranh cùng event chỉ claim một lần trong test; hết 5 lần retry giữ FAILED/inbox.
7. Phiếu/history/attachment/notice atomic, idempotency; chỉ owner bổ sung; tương thích Admin resolve UC10 và ảnh đã gắn không hết hạn theo upload TTL.
8. Hai reporter tranh thiết bị chỉ một phiếu; dùng ảnh người khác rollback toàn bộ.
9. Rate limit tồn tại trong DB; push lỗi không làm mất phiếu; queue Admin-only.
10. UC17 biên 00:00 Việt Nam, first purchase toàn lịch sử, loại GD-TESTQR-, check-in theo event; thiếu nguồn null khác 0, khoảng/ngày sai bị từ chối và dashboard cũ vẫn chạy.
11. Tổng 3 ảnh/phiếu, tái dùng file đã gắn bị chặn; incident Admin cũ đọc được với incidentType=null.
12. Config commission mới chỉ ảnh hưởng ledger mới; QR hết hạn/replay qua service khởi tạo lại; config tiền âm/thập phân/NaN/quá Int bị từ chối.

Các lần chạy thử đầu đã phát hiện fixture PT đụng trigger tự tạo profile, và upload quá dung lượng làm client ECONNRESET. Fixture chuyển sang upsert đúng convention PA4; upload drain body với bộ nhớ giới hạn rồi trả 413. Kết quả ở bảng là lần thực thi cuối sau sửa, không phải các lần lỗi trước đó.

## Giới hạn của bằng chứng

- Kiểm thử backend/API bằng Supertest + PostgreSQL thật. Chưa tích hợp/chạy UI/native PA5 hoặc thử thiết bị camera thật.
- Service khởi tạo lại dùng DB bền vững để kiểm tra replay/QR; chưa phải thử kill toàn bộ hệ điều hành giữa transaction.
- Test outbox có adapter test riêng để kiểm tra race/lease; push vận hành hiện vẫn SIMULATED, không chứng minh FCM thật.
- QR xác nhận điều kiện lịch dự kiến, không đo thời gian thực tập. Report refund/utilization/churn/retention giữ null theo contract vì thiếu nguồn, chưa coi các phép tính đó là đã triển khai đầy đủ.
- Chưa áp dụng migration lên Supabase/DB dev, chưa commit/push hoặc sửa trạng thái Jira.

Raw logs của lần cuối: `evidence/SCRUM-114/2026-12-02/backend-tests.log` và `clean-database-tests.log`. Không chứa raw token/QR; dữ liệu fixture và thời gian nghiệp vụ tương lai trong test không phải ngày chạy kiểm thử.

## Đợt nghiệm thu bổ sung

Sau báo cáo triển khai 147 test ở trên, người dùng yêu cầu kiểm tra/nghiệm thu riêng. Đợt bổ sung thêm 5 ca HTTP/worker, sửa lease theo từng event và kiểm tra lại: **152/152 test toàn backend**, **17/17 test PA5/acceptance trên cluster sạch**, typecheck/build đạt. Xem `SCRUM-114-ACCEPTANCE.md`. Log và manifest mới lưu riêng trong thư mục `acceptance/`, không thay thế bằng chứng của lần chạy trước.
