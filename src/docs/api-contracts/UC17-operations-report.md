# UC17 — Báo cáo vận hành

`GET /api/reports/operations?from=YYYY-MM-DD&to=YYYY-MM-DD&bucket=DAY|MONTH|YEAR`.

ADMIN-only (quyết định v1); Member/PT trả 403 REPORT_FORBIDDEN. Chưa thêm capability REPORTS_VIEW. Dashboard cũ `/api/dashboard` và DashboardDto không đổi. Response no-store.

from/to bắt buộc, ngày thật trong 2000–2100; from<=to; tối đa 366 ngày inclusive. bucket optional mặc định DAY. Ngày inclusive theo Asia/Ho_Chi_Minh được chuyển thành `[00:00 from, 00:00 ngày sau to)` rồi query UTC. `asOf` server ISO timestamp, `provisional=true` khi cuối kỳ chưa qua. Bucket đầu/cuối chỉ chứa phần giao với khoảng yêu cầu.

Response `OperationsReportDto` trong shared:

- `period: {from,to,bucket,timeZone:"Asia/Ho_Chi_Minh"}`, `asOf`, `provisional`.
- `metrics`: mỗi metric `{value,dataStatus:"CURRENT"|"INSUFFICIENT_HISTORY",reason:string|null}`.
- `series`: `{bucket,collectedVnd,newMembers,firstTimePurchasers,checkIns}[]`, sort bucket tăng dần, điền 0 cho bucket không có event ở nguồn đã có.
- `checkInsByHour`: 24 phần tử `{hour:0..23,count}`, giờ Việt Nam.

| Metric | Định nghĩa v1 |
|---|---|
| collectedVnd | Tổng amount của Payment CONFIRMED theo confirmedAt trong kỳ, loại code bắt đầu GD-TESTQR-. VND serialize **chuỗi integer** để không mất precision. |
| newMembers | Số MemberProfile được tạo trong kỳ theo createdAt; gồm cả chưa xác minh. Không gọi metric này là hội viên đã kích hoạt. |
| firstTimePurchasers | Số member có payment CONFIRMED đầu tiên trong kỳ; tìm MIN(confirmedAt) toàn lịch sử trước khi lọc kỳ, loại GD-TESTQR-. |
| checkIns | Số CheckInRecord theo checkedInAt trong kỳ; không đếm request/QR bị từ chối hay retry trùng. |
| refundedVnd / netCollectedVnd | null, INSUFFICIENT_HISTORY, reason NO_REFUND_LEDGER. CANCELLED không phải refund. |
| ptUtilization | null, INSUFFICIENT_HISTORY, reason NO_SLOT_STATUS_HISTORY. Không lấy status ca hiện tại làm mẫu số quá khứ. |
| churn / retention | null, INSUFFICIENT_HISTORY, reason NO_MEMBERSHIP_STATUS_HISTORY. Không suy ngược cohort từ status hiện tại. |

Các metric có nguồn trả CURRENT với reason=null. CURRENT nghĩa tổng hợp trực tiếp từ snapshot DB, không phải xác nhận dữ liệu sản xuất đầy đủ hoặc chưa có backdated edits. Các query trong cùng transaction RepeatableRead tránh phần report thấy các trạng thái DB khác nhau. Query lỗi trả lỗi server, không đổi thành report toàn số 0. count là JSON number; tiền dùng Decimal/string. Không thêm nguồn refund/history giả để lấp phần thiếu.

Range/bucket/date sai trả 400 VALIDATION_ERROR. Timestamp filter có index Payment(status,confirmedAt), MemberProfile(createdAt), CheckInRecord(checkedInAt). Khi triển khai refund/history thật cần version contract và thêm tests, không đổi null thành số chưa có bằng chứng.
