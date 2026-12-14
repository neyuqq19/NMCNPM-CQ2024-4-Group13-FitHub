# UC04 — Cập nhật hồ sơ và số điện thoại (14/12/2026)

`PATCH /api/members/:id`, ADMIN, nhận các trường hồ sơ đã có và `phone?: string | null`, kèm `version`.

- Không gửi phone: giữ số hiện tại. Gửi số mới: chuẩn hóa khoảng trắng/dấu chấm/gạch nối, +84 thành 0; yêu cầu số Việt Nam 10 chữ số hợp lệ.
- Trùng số của bất kỳ tài khoản khác: 409 CONTACT_CONFLICT, fieldErrors.phone; không lưu một phần hồ sơ hoặc tăng version.
- Cho phép xóa số bằng null khi còn email đăng nhập. Chặn xóa thông tin đăng nhập duy nhất bằng 400 VALIDATION_ERROR.
- Giữ optimistic concurrency: version cũ trả 409 VERSION_CONFLICT. Số điện thoại cập nhật trong cùng transaction với hồ sơ/version/audit; audit ghi trường phone khi thay đổi.
- Email đăng nhập không thuộc API cập nhật này. `PATCH /api/members/me` vẫn không cho Member tự sửa phone/email.
- Không đổi mật khẩu, vai trò hoặc trạng thái xác minh qua thay đổi phone. Số mới dùng cùng mật khẩu hiện tại; phiên Member hiện tại đọc được contact mới qua GET /api/members/me.

Mobile tải lại GET /api/auth/membership và GET /api/members/me khi mở Cá nhân, tải lại/kéo xuống hoặc trở lại ứng dụng. Dữ liệu Trang chủ được đồng bộ vào session trong bộ nhớ. Lỗi tải gói được hiển thị riêng, không diễn giải thành NONE/Chưa đăng ký; dữ liệu đang tải không dùng snapshot đăng nhập để kết luận trạng thái gói. Bỏ phản hồi cũ sau khi rời màn hình hoặc có lượt tải mới; không ghi đè bản nháp cá nhân đang chỉnh sửa.
