# Phân công cho Nguyễn Hữu Quyền (`24120424` — Team Leader): Nền tảng Monorepo & 4 Use Cases Cốt lõi (`UC01`, `UC02`, `UC03`, `UC04`) — `[ĐÃ HOÀN THÀNH 100%]`

Bạn phụ trách thiết lập kiến trúc **Clean Monorepo (`shared`, `backend`, `web-client`, `mobile-client`) + Supabase PostgreSQL** và đã hoàn thành 100% **4 Use Cases nền tảng**:
1. **`UC01` (`SAD 4.1`):** Đăng ký tài khoản & Xác thực OTP 6 chữ số (hiệu lực 5 phút, cooldown gửi lại 60 giây, khóa 15 phút khi sai 5 lần).
2. **`UC02` (`SAD 4.1`):** Đăng nhập đa vai trò (`ADMIN`, `TRAINER`, `MEMBER`), khóa tạm 15 phút khi sai mật khẩu 5 lần, ràng buộc Single Active Session trên Mobile.
3. **`UC03` (`SAD 4.6`):** Check-in phòng tập bằng mã QR động TOTP xoay vòng mỗi **20 giây**, kiểm tra gói `ACTIVE`, khung giờ `OFF_PEAK` (`09:00 <= scanTime < 16:00`) và chống quét lặp **Anti-passback 10 phút**.
4. **`UC04` (`SAD 4.3`):** Quản lý hồ sơ hội viên (tra cứu bỏ dấu tiếng Việt, tạo mới tại quầy sinh mã `HVxxxxxx`, cập nhật có khóa lạc quan `version`, ngừng sử dụng mềm `DEACTIVATED` bảo toàn lịch sử).

---

## Danh sách 4 Task trên Jira của Nguyễn Hữu Quyền (Mỗi UC là 1 Task — Đã hoàn thành 🟢)

### Task 1: `UC01` — Đăng ký tài khoản & Xác thực OTP
- **Tên task**: `[UC01 - SAD 4.1] Đăng ký tài khoản Hội viên & Xác thực OTP 6 chữ số (Hiệu lực 5p, Cooldown 60s & Khóa 15p)`
- **Description**: Hiện thực chức năng đăng ký tài khoản hội viên và xác thực OTP theo `SAD Mục 4.1` và `UCSpec 3.1.1 (UC01)`. Kiểm tra SĐT/Email duy nhất (`BR01`), mật khẩu tối thiểu 8 ký tự gồm chữ và số (`BR02`), sinh mã OTP 6 chữ số có hiệu lực **5 phút** (`BR03`), cooldown gửi lại **60 giây**, khóa tạm **15 phút** nếu nhập sai OTP **5 lần liên tiếp** (`E2`), kích hoạt tài khoản từ `PENDING_VERIFY` sang `ACTIVE`.
- **File md đi kèm**: [UC01_QUYEN_DANG_KY_XAC_THUC_OTP.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC01_QUYEN_DANG_KY_XAC_THUC_OTP.md)
- **Ước lượng**: `4 SP (~8 giờ)` — **Trạng thái: `DONE` 🟢**

---

### Task 2: `UC02` — Đăng nhập & Phân quyền đa vai trò
- **Tên task**: `[UC02 - SAD 4.1] Đăng nhập đa vai trò (ADMIN/TRAINER/MEMBER), Khóa tạm 15 phút & Single Active Session`
- **Description**: Hiện thực chức năng đăng nhập và kiểm soát phiên theo `SAD Mục 4.1` và `UCSpec 3.1.2 (UC02)`. Nhập sai mật khẩu **5 lần liên tiếp** khóa tạm đăng nhập **15 phút** (`loginLockedUntil` — `BR01`), chặn tài khoản `LOCKED`/`DEACTIVATED` (`BR02`), thu hồi toàn bộ phiên cũ trên thiết bị khác khi `MEMBER` đăng nhập thiết bị mới (`Single Active Session — BR03`), bảo vệ phân quyền RBAC trên các endpoint.
- **File md đi kèm**: [UC02_QUYEN_DANG_NHAP_PHAN_QUYEN.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC02_QUYEN_DANG_NHAP_PHAN_QUYEN.md)
- **Ước lượng**: `4 SP (~8 giờ)` — **Trạng thái: `DONE` 🟢**

---

### Task 3: `UC03` — Check-in phòng tập bằng mã QR động
- **Tên task**: `[UC03 - SAD 4.6] Check-in phòng tập bằng mã QR động TOTP 20 giây, Anti-passback 10 phút & Khung giờ Off-peak`
- **Description**: Hiện thực phân hệ phát hành và quét mã QR động vào phòng tập theo `SAD Mục 4.6` và `UCSpec 3.3.1 (UC03)`. Sinh mã QR động TOTP xoay vòng mỗi **20 giây** kèm chữ ký HMAC (`BR01`), chống quét lặp liên tiếp **Anti-passback 10 phút** (`BR02`), kiểm tra gói tập `ACTIVE` (`BR03`) và giới hạn khung giờ gói `OFF_PEAK` chỉ hợp lệ khi `09:00 <= scanTime < 16:00` (`BR04`), ghi nhận `CheckInTransaction` và `CheckInRecord`.
- **File md đi kèm**: [UC03_QUYEN_CHECKIN_QR_DONG.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC03_QUYEN_CHECKIN_QR_DONG.md)
- **Ước lượng**: `5 SP (~10 giờ)` — **Trạng thái: `DONE` 🟢**

---

### Task 4: `UC04` — Quản lý hồ sơ hội viên
- **Tên task**: `[UC04 - SAD 4.3] Quản lý hồ sơ Hội viên (Tra cứu bỏ dấu, Tạo mới HVxxxxxx, Khóa lạc quan version & Soft-Delete DEACTIVATED)`
- **Description**: Hiện thực chức năng quản lý hồ sơ hội viên trên Web Admin và Backend theo `SAD Mục 4.3` và `UCSpec 3.2.1 (UC04)`. Tìm kiếm hội viên không phân biệt dấu tiếng Việt, tạo mới hồ sơ tại quầy tự sinh mã `HVxxxxxx`, phân biệt trường chấn thương `injuryHistory` (`"Chưa cung cấp"` vs `"Không có"`), kiểm soát `version` (Optimistic Locking) chống ghi đè đồng thời (`E2`), và ngừng sử dụng mềm (`deactivateMember` chuyển `User.status = DEACTIVATED`, bảo toàn lịch sử gói tập/hóa đơn/check-in — `BR02, BR03`).
- **File md đi kèm**: [UC04_QUYEN_QUAN_LY_HO_SO_HOI_VIEN.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC04_QUYEN_QUAN_LY_HO_SO_HOI_VIEN.md)
- **Ước lượng**: `4 SP (~8 giờ)` — **Trạng thái: `DONE` 🟢**
