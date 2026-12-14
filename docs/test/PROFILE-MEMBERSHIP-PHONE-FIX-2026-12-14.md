# Sửa gói trên Cá nhân và cập nhật số điện thoại — 14/12/2026

Nhánh `fix/hop-demo-concurrency`, tiếp tục bản sửa trước. Working tree chưa commit, base `33a498fabceb597c2cb263f5f719d8c3f7cf07b4`, testedCommit=null. Minh chứng mới ở `evidence/PROFILE-FIX/2026-12-14/`; các báo cáo/log trước đó giữ nguyên ngày và commit/source hash gốc.

## Nguyên nhân

- Trang chủ Mobile tải membership mới vào state riêng của HomePanel nhưng không đồng bộ state App. Cá nhân đọc session.membership từ lúc đăng nhập, nên tài khoản đăng nhập khi chưa có gói vẫn thấy CHƯA ĐĂNG KÝ dù Admin đã thu tiền và gói đã dùng để đặt PT.
- Cá nhân lấy email/phone từ session cũ trong khi GET /api/members/me đã có thông tin mới. Một số fallback tên/mã hội viên cố định còn có thể hiển thị thông tin không thuộc tài khoản hiện tại.
- Form chỉnh hồ sơ Web đặt readOnly cho cả phone/email; request update không gửi phone, contract và validator cũng không cho sửa phone. Chỉ bỏ readOnly sẽ chưa giải quyết được việc lưu dữ liệu.

## Thay đổi

- HomePanel đồng bộ membership mới vào App theo đúng accessToken. Cá nhân tải lại cả hồ sơ và membership khi mở, tải lại/kéo xuống hoặc trở lại app; có nút **Tải lại hồ sơ**.
- Phân biệt đang tải/lỗi mạng với NONE; không hiện CHƯA ĐĂNG KÝ từ snapshot đăng nhập khi chưa có phản hồi mới. Nếu tải lại lỗi, giữ dữ liệu tốt gần nhất kèm cảnh báo; không bịa tên gói, khung giờ hoặc số buổi khi thiếu dữ liệu.
- Hiển thị tên/mã/phone/email từ hồ sơ mới, bỏ fallback tên/mã hội viên mẫu. Bỏ phản hồi thuộc lượt tải/màn hình cũ; không ghi đè bản nháp đang chỉnh. Khi lưu gặp VERSION_CONFLICT, tải lại bản mới và yêu cầu kiểm tra trước khi sửa tiếp.
- Admin có thể nhập/lưu phone khi chỉnh hồ sơ. API chuẩn hóa +84/khoảng trắng/dấu phân cách, kiểm tra số Việt Nam, bảo vệ số trùng bằng unique constraint và trả lỗi theo trường.
- Phone, profile version và audit lưu nguyên tử; cạnh tranh cùng số không tạo dữ liệu nửa chừng. Không xóa thông tin đăng nhập duy nhất, không đổi email/role/password/trạng thái xác minh; Member không được tự sửa contact qua API self-profile.

Hợp đồng cập nhật: `src/docs/api-contracts/UC04-profile-contact.md`.

## Kiểm tra

| Nhóm | Kết quả | Log |
| --- | --- | --- |
| API hồ sơ, đăng ký/đăng nhập, gói/thanh toán, QR và retry | **61/61 PASS** | backend.log/json |
| Web nhập/lưu phone và hồi quy mua gói | **3/3 PASS** | web.log/json |
| Mobile Cá nhân, đăng nhập, Trang chủ và mua/gia hạn/trạng thái gói | **19/19 PASS** | mobile.log/json |
| Typecheck API/Web/Mobile | **PASS** | typecheck-final.log |

Các log trong bảng thuộc `evidence/PROFILE-FIX/2026-12-14/`. Đây là kiểm tra phạm vi thay đổi mới, không gán lại kết quả 224/224 của bản concurrency trước cho source mới.

Ca UI chính đăng nhập Member chưa có gói, mở Cá nhân thấy NONE, rồi dùng Admin API cập nhật phone/ngày sinh/giới tính/địa chỉ và tạo đơn gói. Cá nhân tải lại thấy CHỜ THANH TOÁN; Admin xác nhận tiền, Member qua Trang chủ rồi trở lại Cá nhân thấy gói ĐANG HIỆU LỰC và contact mới, không đăng nhập lại. Mô phỏng lỗi tải membership giữ gói tốt gần nhất kèm cảnh báo; lỗi ngay lần đầu không bị diễn giải thành chưa có gói; tải lại phục hồi đúng trạng thái.

Ca API kiểm tra đăng nhập bằng số mới, Member hiện tại đọc được số mới, số sai, hai hồ sơ tranh cùng số (200/409, rollback đầy đủ), chặn xóa số duy nhất và chặn self-update contact. Ca Web nhập vào ô trước đây bị khóa, lưu và mở lại đúng số; số không hợp lệ hiển thị aria-invalid.

## Giới hạn phát hành

Đã kiểm tra Local trên fithub_test, Edge headless và Mobile client trên Web, dùng tài khoản riêng. Không sửa tài khoản HV001028/dữ liệu deploy trong ảnh của người dùng. Chưa commit/push/deploy hoặc build/cài APK mới. Để bản đang demo nhận đủ sửa cần phát hành Web/API và cập nhật bản Mobile chứa App.tsx mới; triển khai backend riêng không thay phần giao diện đã đóng gói trong APK cũ.
