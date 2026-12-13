# SCRUM-134 — Kiểm tra APK trên Pixel 8

Ngày chạy: 11/12/2026, Asia/Saigon. Thiết bị **giả lập** Pixel_8, ADB `emulator-5554`. APK build `2429dc89-2ef8-4a2f-ac27-1dd554007190`, package `vn.fithub.mobile`, version 1.0.0 (1). Bản APK gọi API Railway hiện có; chưa xác định được commit build/deploy. Không gán kết quả APK cho source Local.

Source Local: nhánh `fix/hop-scrum134-demo-env`, base `5d28947d3a92561a75dfeaee12c4a97648983b6c`, working tree chưa commit. Không thay ngày/commit của minh chứng 10/12/2026.

## Kiểm tra trên APK

| Ca | Kết quả | Quan sát |
| --- | --- | --- |
| Cài APK và mở ứng dụng | PASS | Cài bằng ADB thành công, mở MainActivity |
| Đăng nhập hội viên demo | PASS trạng thái cuối | Đã vào Home và hồ sơ HV001028. Ban đầu trường email bị dán lặp hai lần; không coi là lỗi xác thực backend. Thao tác sửa/đăng nhập có người dùng tham gia, không tuyên bố tự động hóa toàn bộ |
| Thư viện bài tập | PASS tải danh sách | Hiển thị 20/38 bài, Back Squat, Barbell Bent-Over Row, các bộ lọc |
| QR khi chưa có gói | PASS ca âm | Hiển thị “Bạn chưa có gói tập đủ điều kiện. Vui lòng liên hệ quầy lễ tân.”; chưa kiểm tra check-in thành công |
| Danh sách và hồ sơ PT | PASS tải dữ liệu | Mở được Huấn luyện viên mẫu, thông tin chuyên môn và chứng chỉ |
| Xác nhận đặt lịch PT | BLOCKED dữ liệu | PT được chọn không có ca trống ngày 11/12/2026. Không tạo lịch, không kết luận toàn bộ UC08 đạt |
| Khảo sát kế hoạch AI | PASS validation/review | Chặn khảo sát trống; nhập FITNESS, 2 buổi MON/WED, 45 phút, BODYWEIGHT/DUMBBELL/BENCH, khai báo không có hạn chế cho nhân vật demo; màn hình rà soát đúng lựa chọn |
| Tạo bản nháp AI | FAIL | Một lần gửi trên APK, kết quả “Dịch vụ AI đang quá tải hoặc tạm thời gián đoạn”. Dừng ca, chưa áp dụng kế hoạch |
| Hỏi Trợ lý tập luyện AI | FAIL | Gửi câu mẫu về thời gian nghỉ một lần, nhận thông báo tạm thời không khả dụng. Không bấm thử lại |

## Kiểm tra Gemini ở Local

Key do người dùng cung cấp được lưu trong `src/backend/.env` đã được git ignore. Không đưa key, mật khẩu hoặc token vào báo cáo/minh chứng.

- Google trả 200 khi liệt kê model. Với key này, `gemini-2.5-flash` trả 404 do không còn khả dụng cho người dùng mới. `gemini-3.5-flash-lite` trả 200 ở phép thử sinh nội dung tối thiểu.
- Đổi **Local** sang `GEMINI_MODEL=gemini-3.5-flash-lite` và khởi động lại API/Web. Startup xác nhận GEMINI, configured=true; không dùng provider giả.
- Login Member Local thành công; `/api/ai/exercise-assistant/chat` trả **201**, có `answer`, `conversationId`, `generatedAt`. Provider log trả 200. Đây là kiểm tra Local, không phải kết quả AI của APK.
- Ban đầu danh mục bài tập Local bằng 0, preview trả 422 `SAFETY_REVIEW_REQUIRED` vì không tìm thấy bài phù hợp. Đã thêm 44 bài mẫu từ catalog có sẵn bằng createMany/skipDuplicates vào **Local**; không sửa dữ liệu deploy hoặc ghi đè bài cũ.
- Sau khi có catalog, preview trả 422 `AI_OUTPUT_REJECTED`. Chẩn đoán riêng qua adapter thật và cùng bộ kiểm định tái hiện lỗi: model sinh `reps: "30 seconds"`, regex chỉ nhận số/khoảng số cùng hậu tố `s`, `giây`, `phút`, `m`. Chưa sửa prompt/bộ kiểm định nghiệp vụ trong lần kiểm tra này; chưa có kế hoạch được áp dụng.

## Việc còn lại

1. Kết nối Railway để kiểm tra Variables/logs của đúng service `fithub-api-production-ade31245`; đặt key/model đã kiểm chứng và kiểm tra lại APK. Chưa đủ bằng chứng kết luận lỗi live có đúng cùng nguyên nhân với Local.
2. Sửa riêng hợp đồng đầu ra `reps` trong prompt/schema và kiểm tra lại với bộ kiểm định hiện có; giữ kiểm tra an toàn.
3. Có fixture hội viên đủ gói và ca PT trống để kiểm tra check-in/đặt lịch thành công. Chưa nghiệm thu thanh toán, FCM thiết bị thật hay camera bằng kết quả giả lập này.

Minh chứng mới nằm ở `evidence/SCRUM-134/2026-12-11/`. Ca AI thất bại được dừng riêng; các ca danh mục/QR/PT chạy độc lập sau đó. Không thay trạng thái Jira, không push và không triển khai Railway trong lần kiểm tra này.
