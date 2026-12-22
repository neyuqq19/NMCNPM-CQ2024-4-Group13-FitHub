# Phân công cho Nguyễn Hữu Quyền (`24120424`): UC01 — Đăng ký tài khoản & Xác thực OTP (`SAD 4.1` & `UCSpec 3.1.1`) — `[ĐÃ HOÀN THÀNH 100%]`

Bạn phụ trách toàn bộ luồng **đăng ký tài khoản hội viên mới (`UserAccount`)**, **kiểm tra email/SĐT duy nhất & độ mạnh mật khẩu**, **sinh và gửi mã OTP 6 chữ số hiệu lực 5 phút (`EmailVerification` / `OTPVerification`)**, **cooldown gửi lại 60 giây**, **khóa tạm 15 phút khi nhập sai OTP 5 lần (`E2`)** và **kích hoạt tài khoản từ `PENDING_VERIFY` sang `ACTIVE`**.

- **Tài khoản thử:**
  - **Mobile App (Expo):** Mở màn hình Đăng nhập (`00_LOGIN`), chọn tab **Đăng ký** hoặc xác minh cho tài khoản đang chờ `thuha@example.com` (`HV003` — `PENDING_VERIFY`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện & API:** Đã hoàn thành 100% và đang chạy thật tại `src/backend/src/modules/auth/` và `src/mobile-client/src/AuthPanel.tsx`.

---

## 1. Nghiệp vụ

```text
1. Hội viên tự đăng ký trên Mobile App:
   Nhập Email + Mật khẩu (>= 8 ký tự, chữ & số) ──► Tạo User (status = PENDING_VERIFY, role = MEMBER) + MemberProfile (HVxxxxxx)
                                                ──► Sinh mã OTP 6 chữ số (băm SHA-256), hiệu lực 5 phút, gửi qua Email

2. Hội viên đã tạo hồ sơ tại quầy Lễ tân (chưa có mật khẩu):
   Nhập Email đã đăng ký tại quầy ──► Gửi mã OTP 6 chữ số xác minh + Đặt mật khẩu mới khi nhập OTP

3. Xác thực mã OTP (verifyOtp):
   ├── Nhập đúng OTP còn hạn (<= 5 phút) ──► Chuyển User.status = ACTIVE, gán verifiedAt = now(), mở khóa đăng nhập
   ├── Bấm gửi lại OTP                  ──► Kiểm tra cooldown >= 60 giây, hủy hiệu lực mã OTP cũ, phát mã mới
   └── Nhập sai OTP 5 lần liên tiếp (E2) ──► Khóa xác thực tạm thời 15 phút (lockedUntil = now + 15 phút)
```

---

## 2. Thẻ chức năng (3 thẻ — Đã xong 🟢)

| Mã | Chức năng | Màn hình (Mobile App) | Backend Endpoint | Quyền API | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **AUT-01** | Đăng ký tài khoản hội viên mới & Khởi tạo OTP | `mobile-client/src/AuthPanel.tsx` | `POST /api/auth/register` (`registration.service.ts`) | Public | 🟢 |
| **AUT-02** | Xác thực mã OTP 6 chữ số & Kích hoạt `ACTIVE` | `mobile-client/src/AuthPanel.tsx` | `POST /api/auth/verify-email` (`registration.service.ts`) | Public | 🟢 |
| **AUT-03** | Gửi lại mã OTP (Cooldown 60s) & Khóa 15p khi sai 5 lần | `mobile-client/src/AuthPanel.tsx` | `POST /api/auth/resend-verification` (`registration.service.ts`) | Public | 🟢 |

---

## 3. Quy định đã hiện thực (`SAD 4.1` & `UCSpec 3.1.1`)

- **Định danh duy nhất (`BR01`):** Kiểm tra không trùng `email` / `phone` đang `ACTIVE`.
- **Độ mạnh mật khẩu (`BR02`, `SR01`):** Tối thiểu 8 ký tự, có cả chữ cái và chữ số; băm mật khẩu bằng `scrypt` (`password.ts`).
- **Chuẩn OTP (`BR03`, `E2`):** Mã 6 chữ số, hết hạn sau **5 phút** (`300 giây`), khoảng chờ gửi lại **60 giây**, nhập sai **5 lần** khóa tạm **15 phút**.

---

## 4. Code ở đâu

| Chỗ | Thư mục / File |
| :--- | :--- |
| **Prisma Schema** | `src/backend/prisma/schema.prisma` (`User`, `EmailVerification`, `MemberProfile`) |
| **Shared Contracts** | `src/shared/src/index.ts` (`RegisterRequest`, `EmailVerificationDto`, `VerifyEmailRequest`) |
| **Backend** | `src/backend/src/modules/auth/registration.controller.ts`, `registration.service.ts`, `email-sender.service.ts` |
| **Mobile Client** | `src/mobile-client/src/AuthPanel.tsx`, `src/mobile-client/src/api.ts` |
