# Phân công cho Nguyễn Hữu Quyền (`24120424`): UC02 — Đăng nhập & Phân quyền đa vai trò (`SAD 4.1` & `UCSpec 3.1.2`) — `[ĐÃ HOÀN THÀNH 100%]`

Bạn phụ trách toàn bộ luồng **đăng nhập đa vai trò (`ADMIN`, `TRAINER`, `MEMBER`)**, **khóa tạm 15 phút khi nhập sai mật khẩu 5 lần liên tiếp (`BR01`)**, **chặn tài khoản `LOCKED` / `DEACTIVATED` / `PENDING_VERIFY` (`BR02`)**, **ràng buộc 01 phiên hoạt động duy nhất cho Hội viên trên Mobile (`Single Active Session - BR03`)** và **bảo vệ phân quyền RBAC trên các API**.

- **Tài khoản thử:**
  - **Web Admin (`http://localhost:5173`):** `admin@fithub.vn` (`ADMIN`), `trainer@fithub.vn` (`TRAINER`).
  - **Mobile App (Expo):** `minhanh@example.com` (`HV001`), `hoangnam@example.com` (`HV002`), `locked@example.com` (`HV005` — `LOCKED`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện & API:** Đã hoàn thành 100% và đang chạy thật tại `src/backend/src/modules/auth/`, `src/web-client/src/App.tsx` và `src/mobile-client/src/AuthPanel.tsx`.

---

## 1. Nghiệp vụ

```text
Người dùng nhập Email/SĐT + Mật khẩu
  ├── 1. Kiểm tra khóa tạm đăng nhập (loginLockedUntil > now) ──► Chặn 423 / 403 ACCOUNT_TEMP_LOCKED (còn lại X phút)
  ├── 2. Kiểm tra trạng thái tài khoản (BR02):
  │      ├── LOCKED / DEACTIVATED ──► Chặn đăng nhập
  │      └── PENDING_VERIFY       ──► Chuyển sang màn hình nhập OTP kích hoạt (UC01)
  ├── 3. Kiểm tra mật khẩu:
  │      ├── Sai mật khẩu ──► Tăng failedLoginAttempts; nếu chạm mốc 5 lần ──► Khóa tạm 15 phút (BR01)
  │      └── Đúng mật khẩu ──► Reset failedLoginAttempts = 0, loginLockedUntil = null
  └── 4. Khởi tạo phiên đăng nhập (Session):
         ├── Nếu role === "MEMBER" (Mobile): thu hồi toàn bộ phiên cũ trên thiết bị khác (revokedAt = now - BR03)
         └── Cấp token phiên mới + Ghi nhận AuthEvent
```

---

## 2. Thẻ chức năng (3 thẻ — Đã xong 🟢)

| Mã | Chức năng | Màn hình (Web / Mobile) | Backend Endpoint | Quyền API | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **AUT-04** | Đăng nhập đa vai trò & Khóa tạm 15 phút khi sai 5 lần | Web: `App.tsx` (`Login`)<br>Mobile: `AuthPanel.tsx` | `POST /api/auth/login` (`auth.service.ts`) | Public | 🟢 |
| **AUT-05** | Kiểm tra phiên hiện tại & Ràng buộc Single Active Session (`BR03`) | Web: `App.tsx`<br>Mobile: `App.tsx` (`restore`) | `GET /api/auth/me` (`auth.service.ts`) | Authenticated | 🟢 |
| **AUT-06** | Đăng xuất & Thu hồi phiên (`logout`) | Web: `App.tsx`<br>Mobile: `App.tsx` | `POST /api/auth/logout` (`auth.service.ts`) | Authenticated | 🟢 |

---

## 3. Code ở đâu

| Chỗ | Thư mục / File |
| :--- | :--- |
| **Prisma Schema** | `src/backend/prisma/schema.prisma` (`User`, `Session`, `AuthEvent`) |
| **Shared Contracts** | `src/shared/src/index.ts` (`LoginRequest`, `LoginResponse`, `CurrentUser`) |
| **Backend** | `src/backend/src/modules/auth/auth.controller.ts`, `auth.service.ts`, `password.ts` |
| **Web & Mobile** | `src/web-client/src/App.tsx`, `src/mobile-client/src/AuthPanel.tsx` |
