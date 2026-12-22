# Phân công cho Nguyễn Hữu Quyền (`24120424`): UC03 — Check-in phòng tập bằng mã QR động (`SAD 4.6` & `UCSpec 3.3.1`) — `[ĐÃ HOÀN THÀNH 100%]`

Bạn phụ trách toàn bộ luồng **sinh mã QR động TOTP xoay vòng mỗi `20 giây` trên Mobile App (`CheckInQr` / `DynamicQRService`)**, **quét và xác thực mã QR tại quầy Lễ tân (`CheckInScanner` / `CheckInService`)**, **kiểm tra gói tập `ACTIVE` và khung giờ `OFF_PEAK` (`09:00 <= scanTime < 16:00`)**, **chống quét lặp liên tiếp (`Anti-passback 10 phút`)** và **lưu nhật ký lượt vào cổng (`CheckInTransaction`, `CheckInRecord`)**.

- **Tài khoản thử:**
  - **Web Lễ tân (`http://localhost:5173/check-in`):** `admin@fithub.vn` (`ADMIN`).
  - **Mobile App (Expo — màn `03_QR_CODE`):** `hoangnam@example.com` (`HV002` — có gói `DK0000` đang `ACTIVE`), `expired@example.com` (`HV004` — gói hết hạn).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện & API:** Đã hoàn thành 100% và đang chạy thật tại `src/backend/src/modules/check-ins/`, `src/web-client/src/pages/CheckIn.tsx` và `src/mobile-client/src/CheckInPanel.tsx`.

---

## 1. Nghiệp vụ

```text
Hội viên mở màn QR (03_QR_CODE) trên Mobile App
  ──► Hệ thống sinh mã QR động TOTP có chữ ký HMAC, tự động xoay vòng làm mới mỗi 20 giây (BR01)
  ──► Lễ tân quét mã QR tại màn hình Check-in Web (/check-in):
        ├── 1. Kiểm tra chữ ký HMAC & hạn 20 giây của mã QR ──► Hết hạn / Giả mạo: Từ chối QR_EXPIRED / INVALID_QR
        ├── 2. Kiểm tra tài khoản Hội viên đang ACTIVE       ──► Khóa / Ngừng sử dụng: Từ chối
        ├── 3. Kiểm tra gói tập hợp lệ (BR03, BR04):
        │      ├── Không có gói ACTIVE hoặc đang FROZEN / EXPIRED ──► Từ chối MEMBERSHIP_EXPIRED
        │      └── Gói OFF_PEAK nhưng quét ngoài khung 09:00 <= scanTime < 16:00 ──► Từ chối OFF_PEAK_RESTRICTED
        ├── 4. Kiểm tra chống quét lặp Anti-passback 10 phút (BR02):
        │      └── Đã check-in thành công trong vòng 10 phút gần nhất ──► Từ chối COOLDOWN_ACTIVE
        └── 5. Hợp lệ ──► Ghi nhận CheckInTransaction (ACCEPTED) + CheckInRecord + Báo thành công tức thì trên cả Web & Mobile
```

---

## 2. Thẻ chức năng (3 thẻ — Đã xong 🟢)

| Mã | Chức năng | Màn hình (Web / Mobile) | Backend Endpoint | Quyền API | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **CHK-01** | Phát hành mã QR động TOTP 20 giây & Đồng bộ kết quả quét trên Mobile | Mobile: `src/CheckInPanel.tsx` | `POST /api/check-ins/qr`, `GET /api/check-ins/qr/:id` | `MEMBER` | 🟢 |
| **CHK-02** | Đăng ký thiết bị quét tại quầy Lễ tân (`CheckInScanner`) | Web: `pages/CheckIn.tsx` | `POST /api/check-ins/scanners` | `ADMIN` | 🟢 |
| **CHK-03** | Quét mã QR, Kiểm tra gói tập / Off-peak (`09:00-16:00`) / Anti-passback 10 phút | Web: `pages/CheckIn.tsx` | `POST /api/check-ins/scans` (`check-ins.service.ts`) | `ADMIN` | 🟢 |

---

## 3. Code ở đâu

| Chỗ | Thư mục / File |
| :--- | :--- |
| **Prisma Schema** | `src/backend/prisma/schema.prisma` (`CheckInScanner`, `CheckInQr`, `CheckInTransaction`, `CheckInRecord`) |
| **Shared Contracts** | `src/shared/src/index.ts` (`CheckInQrDto`, `CheckInResult`, `ScanCheckInRequest`) |
| **Backend** | `src/backend/src/modules/check-ins/check-ins.controller.ts`, `check-ins.service.ts` |
| **Web & Mobile** | `src/web-client/src/pages/CheckIn.tsx`, `src/mobile-client/src/CheckInPanel.tsx` |
