# SCRUM-134 — Sửa và kiểm tra tạo kế hoạch AI

Ngày kiểm tra: **11/12/2026**, Asia/Saigon. Nhánh `fix/hop-scrum134-demo-env`, base `5d28947d3a92561a75dfeaee12c4a97648983b6c`; source đang ở working tree, chưa có commit của bản sửa. Minh chứng mới nằm riêng ở `evidence/SCRUM-134/2026-12-11/plan-fix/`; không sửa ngày, commit hay nội dung minh chứng trước đó.

## Thay đổi

Lỗi gốc: provider sinh `reps: "30 seconds"`, nhưng bộ kiểm định chỉ nhận hậu tố thời gian dạng `s`/`m` hoặc tiếng Việt. Prompt trước đây chỉ chỉ định tên trường JSON.

- Bổ sung chỉ dẫn rõ về kiểu chuỗi và định dạng reps trong prompt tạo kế hoạch.
- Gửi `generationConfig.responseJsonSchema` riêng cho tạo kế hoạch: ràng buộc số ngày, ngày được chọn, ID bài tập thuộc danh mục, kiểu dữ liệu, giới hạn hiệp/thời gian nghỉ. Dùng các trường thuộc subset JSON Schema của [Gemini structured outputs](https://aistudio.google.com/docs/structured-output).
- Chuẩn hóa alias đơn vị tại adapter, trước bộ kiểm định: `30 seconds` → `30s`, `1-2 minutes` → `1-2m`; giữ nguyên số lượng, khoảng số và ý nghĩa đơn vị. Không cắt bỏ nội dung tùy ý, không ép số, không giới hạn lại liều tập bằng cách làm tròn/clamp.
- Giữ nguyên bộ kiểm định hiện có: vẫn từ chối ID ngoài danh mục, chống chỉ định, ngày không hợp lệ/trùng, số hiệp/thời gian vượt giới hạn, reps có HTML/URL/nội dung phụ hoặc định dạng không hỗ trợ. Hỏi đáp và đổi bài không nhận schema tạo kế hoạch.
- Thêm `npm run test:ai`; đăng ký test adapter vào danh sách test mặc định.

## Kiểm tra đơn vị và quy tắc

**26/26 PASS**, chạy `npm run test:ai`:

- Ca tái hiện lỗi seconds qua adapter thật với fetch được mô phỏng, sau đó qua validator thật.
- Alias đơn vị, giữ nguyên khoảng số và các giá trị canonical đã hợp lệ.
- Từ chối reps sai kiểu, quá dài, số âm/thập phân, giờ, HTML/URL, “per side”; không đoán hoặc xóa phần không hiểu.
- Không vượt qua kiểm tra danh mục, số hiệp, thời gian nghỉ, thời lượng, ngày trùng và chống chỉ định.
- Không thay đầu ra hỏi đáp UC19; các test quy tắc UC12/14/18/19 hiện có vẫn đạt.

Build API: **PASS**, `npm run build -w @fithub/api`. `git diff --check`: **PASS**.

## Kiểm tra HTTP hồi quy trên database test

**13/13 PASS**, `test/uc12-uc14-uc18-uc19.test.ts`, database riêng `fithub_test` trên loopback port 54329, 33 migration không có thay đổi mới. Bộ test này dùng provider FAKE có kiểm soát để kiểm tra idempotency, bản nháp hết hạn/version, apply nguyên tử, sở hữu dữ liệu và các luồng UC12/14/19; không tính là bằng chứng Gemini thật.

## Kiểm tra Gemini thật qua HTTP Local

API build mới chạy `http://127.0.0.1:3000`, provider GEMINI, model Local `gemini-3.5-flash-lite`. Dùng tài khoản hội viên seed Local, danh mục 44 bài đã được bổ sung trong lần chuẩn bị trước. Không sử dụng token/key của deploy.

| Ca | Kết quả |
| --- | --- |
| FITNESS, MON/WED, 45 phút, BODYWEIGHT/DUMBBELL/BENCH, ANSWERED_NONE | 201, draft READY, đủ 2 ngày, reps hợp lệ, khoảng 4,7 giây |
| Cùng thông số, chọn NOT_ANSWERED | 201, draft READY, đủ 2 ngày, reps hợp lệ, khoảng 2,3 giây |
| Gửi lại cùng requestId/nội dung ở từng ca | 201, trả đúng draftId ban đầu |
| Kế hoạch đang áp dụng trước/sau kiểm tra | Giữ nguyên; chỉ tạo bản nháp, không apply |

Kết quả đầy đủ và bản nháp đã kiểm định nằm trong `real-gemini-http.json`. Có thể chạy lại riêng script kiểm tra Local trong `.local` nhưng không ghi đè bộ minh chứng gốc.

Provider log: ca đầu nhận 503 ở lần gọi thứ nhất, retry hiện có nhận 200 ở lần thứ hai; ca thứ hai nhận 200 ngay. Cả hai HTTP request kết thúc thành công. Bản sửa định dạng không loại bỏ khả năng gián đoạn/quá tải từ nhà cung cấp.

## Giới hạn triển khai

Bản sửa đã kiểm tra ở **Local**, chưa push/deploy Railway. APK hiện có tiếp tục gọi API deploy cũ; kết quả Gemini thật ở trên không được gán cho APK hoặc một commit deploy chưa xác định. Cần phát hành backend đã sửa lên Railway rồi chạy lại ca tạo kế hoạch trên APK để nghiệm thu live.
