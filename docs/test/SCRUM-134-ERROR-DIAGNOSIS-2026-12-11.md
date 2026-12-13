# SCRUM-134 — Chẩn đoán lỗi ngày 11/12/2026

Kiểm tra mới khoảng 10:27–10:34, Asia/Saigon, trên API Railway và APK Pixel_8 giả lập. Đây là lần kiểm tra riêng, không thay kết quả/minh chứng của lần chạy trước. Base source Local `5d28947d3a92561a75dfeaee12c4a97648983b6c`, working tree chưa commit; commit deploy/APK chưa xác định. Không sửa source nghiệp vụ, Variables hay deploy trong lần chẩn đoán này.

## 1. Hỏi đáp AI trên deploy: đã hoạt động ở lần kiểm tra mới

- Login Member demo trả 200. POST `/api/ai/exercise-assistant/chat` trả **201** sau khoảng 2,8 giây, có nội dung `answer`.
- Đã mở lại APK và thấy câu hỏi cùng câu trả lời mới lúc **10:27 11/12/2026** hiển thị trên màn hình Trợ lý. Đây là đọc lại hội thoại vừa tạo khi kiểm tra API; không tuyên bố đã gửi câu hỏi mới từ UI.
- Không còn căn cứ nói API live hiện thiếu key hoặc model hiện tại không chạy được. Chưa có quyền đọc log/Variables Railway nên chưa xác định nguyên nhân chính xác của lỗi gián đoạn lần trước, cũng chưa xác định model/key nào đang được dùng trên deploy.
- Trong source Local, thông báo “Dịch vụ AI đang quá tải hoặc tạm thời gián đoạn” được phát ra sau khi provider trả 429 hoặc 5xx và hết lượt thử. Các lỗi key/model 4xx khác đi sang nhánh 422. Vì vậy, không thể dùng phép thử model 404 ở Local để kết luận nguyên nhân 503 cũ trên deploy.

## 2. Tạo kế hoạch AI: lỗi hợp đồng định dạng, tái hiện trên deploy

POST `/api/ai/training-plans/preview` với FITNESS, MON/WED, 45 phút, BODYWEIGHT/DUMBBELL/BENCH, nhân vật demo không có hạn chế vận động trả **422 AI_OUTPUT_REJECTED**:

> Kế hoạch do AI đề xuất không vượt qua kiểm định an toàn/danh mục: Định dạng reps không hợp lệ.

Đối chiếu source:

- `gemini-ai.adapter.ts` phần `generateTrainingPlan` chỉ yêu cầu cấu trúc JSON có `reps`, chưa quy định định dạng giá trị, hậu tố thời gian hoặc response schema tương ứng validator.
- `training-plans.validation.ts` dùng `REPS_RE`, nhận số/khoảng số 1–2 chữ số và các hậu tố `s`, `giây`, `phút`, `m`. Chuỗi `30 seconds` không khớp.
- Phản hồi Gemini thật ở lần chạy Local trước có Plank với `reps: "30 seconds"`. Dùng đúng phản hồi đó chạy lại bộ kiểm định thật: bị từ chối. Chỉ đổi duy nhất giá trị này thành `30s` trên bản sao trong bộ nhớ: bộ kiểm định chấp nhận đủ **2 ngày**. Không thay minh chứng gốc hay dữ liệu kế hoạch.

Kết luận: prompt và validator chưa thống nhất hợp đồng định dạng. Hướng sửa là ràng buộc định dạng trong prompt/response schema, giữ bộ kiểm định; sau đó kiểm tra lại cả adapter thật và HTTP. Chưa thực hiện sửa trong yêu cầu chẩn đoán này.

## 3. QR: bị chặn đúng do chưa có gói

- Đọc chi tiết hội viên **HV001028** bằng API Admin: `memberships.length = 0`.
- POST `/api/check-ins/qr` trả **409 NO_MEMBERSHIP**, thông báo chưa có gói đủ điều kiện.
- `CheckInsService.issue` kiểm tra `eligibleMembership` trước khi cấp QR. Kết quả phù hợp dữ liệu. Cần gói đã thanh toán và đủ điều kiện để kiểm tra luồng thành công; không cần sửa kiểm tra điều kiện này.

## 4. PT: chưa đăng ký lịch làm việc trong tuần được kiểm tra

Đọc lịch đầy đủ bằng quyền Admin, không chỉ đọc danh sách ca trống của Member:

| PT | Khoảng ngày | Tổng ca đăng ký |
| --- | --- | --- |
| Huấn luyện viên mẫu | 11–17/12/2026 | 0 |
| Trần Minh Khôi | 11–17/12/2026 | 0 |
| Lê Thảo My | 11–17/12/2026 | 0 |

Endpoint available-slots chỉ trả ca OPEN, chưa qua giờ bắt đầu, của PT đang hoạt động. Trong khoảng kiểm tra, nguyên nhân là **không có bản ghi ca làm việc**, chưa có bằng chứng lỗi lọc ca hoặc đặt lịch. Cần đăng ký ca và có gói/quyền PT phù hợp cho Member trước khi nghiệm thu đặt lịch.

## Ghi chú kiểm tra

- Endpoint health đúng là `/api/health`, đã trả 200, `status: ok`. Phép dò ban đầu `/health` trả 404 do dùng sai đường dẫn, không phải API bị sập.
- Endpoint check-ins/my/summary chỉ trả thống kê check-in, không có trường membership; kết luận gói tập dựa trên chi tiết hội viên và NO_MEMBERSHIP, không dựa trên trường không tồn tại.
- Quy tắc Member chỉ có một phiên: lần đăng nhập kiểm tra API thu hồi phiên APK trước đó theo `AuthService`. Đã đăng nhập lại trên APK, khôi phục Home và màn hình Trợ lý. Đây là hệ quả của phép kiểm tra, không phải lỗi đăng nhập tự phát. Phiên Admin kiểm tra đã logout.
- Không mua gói, tạo lịch PT, áp dụng kế hoạch, sửa dữ liệu live hoặc push code. Chỉ tạo phiên đăng nhập và hội thoại AI demo theo yêu cầu kiểm tra.
- Minh chứng mới: `evidence/SCRUM-134/2026-12-11/diagnosis/`. Key/mật khẩu/token không nằm trong báo cáo.
