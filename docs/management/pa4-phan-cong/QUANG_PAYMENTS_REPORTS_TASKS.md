# Phân công cho Trương Minh Quang (`24120415`): Thanh toán gói tập (`UC15`) & Đặt lịch hẹn PT 1-1 (`UC08`)

Bạn phụ trách mọi việc liên quan tới **xử lý đơn thanh toán gói tập, thu tiền tại quầy Lễ tân, tích hợp cổng VNPay, xuất hóa đơn điện tử `SIMULATED` (`UC15 - SAD 4.4`)** và **đặt lịch hẹn PT 1-1 ca chuẩn 60 phút + 15 phút đệm nghỉ, chính sách hủy lịch mốc 12h/6h đền bù +1 buổi, xác minh `NO_SHOW` (`UC08 - SAD 4.5`)**.

- **Tài khoản thử:**
  - **Web Admin (`http://localhost:5173`):** `admin@fithub.vn` (`ADMIN`), `trainer@fithub.vn` (`TRAINER`).
  - **Mobile App (Expo):** `minhanh@example.com` (`HV001`), `hoangnam@example.com` (`HV002` — đang `ACTIVE`), `expired@example.com` (`HV004`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Ba màn hình `PaymentPage`, `SuccessPage` và `HistoryPage` trong `src/web-client/src/pages/Payments.tsx` (dòng 205–533) **đã có sẵn giao diện hoàn chỉnh**. Việc của bạn là viết đầy đủ API Backend cho `UC15` & `UC08`, nối dữ liệu thật vào `Payments.tsx`, đồng thời tạo màn **Quản lý lịch hẹn PT (`pages/PtBookings.tsx`)** trên Web và **Đặt lịch PT (`src/PtBookingPanel.tsx`)** trên Mobile.

---

## Danh sách 2 Task trên Jira của Trương Minh Quang (Mỗi UC là 1 Task)

### Task 1: `UC15` — Thanh toán gói tập
- **Tên task**: `[UC15 - SAD 4.4] Thanh toán gói tập (Thu tại quầy, VNPayAdapter HMAC-SHA512, Kích hoạt gói ACID & Hóa đơn SIMULATED)`
- **Description**: Hiện thực phân hệ thanh toán gói tập theo `SAD Mục 4.4` và `UCSpec 3.5.1 (UC15)`. Xử lý đơn thanh toán `PENDING` theo đúng bảng giá niêm yết (`BR02`); thu tiền mặt/chuyển khoản tại quầy có lưu `confirmedById` (`SR03`); tích hợp cổng thanh toán trực tuyến `VNPayAdapter` (`vnp_Amount = amountVND * 100`, kiểm tra chữ ký `HMAC-SHA512` - `SR01, SR02`); đảm bảo tính lũy đẳng khi nhận Callback/IPN hoặc bấm đúp (`Idempotency - BR04`); gọi `grantPaidOrder` trong cùng giao dịch DB (`BR01`), gắn cờ `NEEDS_REVIEW` nếu lỗi cấp quyền lợi (`E3`); phát hành hóa đơn điện tử qua `InvoiceAdapter (mode = SIMULATED)` và hỗ trợ phát hành lại khi `FAILED` (`BR03, E2`).
- **File md đi kèm**: [UC15_QUANG_THANH_TOAN_GOI_TAP.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC15_QUANG_THANH_TOAN_GOI_TAP.md)
- **Ước lượng**: `6 SP (~12 giờ)`

---

### Task 2: `UC08` — Đặt lịch hẹn PT 1-1
- **Tên task**: `[UC08 - SAD 4.5] Đặt lịch hẹn PT 1-1 (Ca chuẩn 60p + 15p đệm, Tạm giữ buổi PT, Hủy lịch mốc 12h/6h đền bù +1 buổi & NO_SHOW)`
- **Description**: Hiện thực phân hệ đặt và quản lý lịch hẹn PT 1-1 theo `SAD Mục 4.5` và `UCSpec 3.3.4 (UC08)`. Kiểm tra ca làm việc chuẩn **60 phút** kèm **15 phút đệm nghỉ** (`BR02`), khóa dòng `WorkingSlot` chống đặt trùng đồng thời (`SR02`), kiểm tra không trùng lịch hội viên và gọi `holdPTSession` tạm giữ 1 buổi PT trong cùng transaction (`BR01`); sau khi commit đăng ký 2 mốc nhắc lịch **24h & 2h** (`SAD 4.11`). Thực thi chính sách hủy lịch (`BR04`): Hội viên hủy `>= 12h` hoàn 1 buổi, `< 12h` hoặc `NO_SHOW` trừ 1 buổi; PT hủy `>= 6h` hoàn 1 buổi, `< 6h` hoàn 1 buổi **và cộng đền bù thêm +1 buổi PT (`compensationGranted = true`)**; Admin xác minh `NO_SHOW` sau khi ca kết thúc (`A3`).
- **File md đi kèm**: [UC08_QUANG_DAT_LICH_HEN_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC08_QUANG_DAT_LICH_HEN_PT.md)
- **Ước lượng**: `7 SP (~14 giờ)`

---

## 1. Nghiệp vụ chi tiết (`UC15` & `UC08`)

**a. Thanh toán gói tập tại quầy & qua cổng VNPay (`UC15 — SAD 4.4`).**

```text
1. Thu trực tiếp tại quầy Lễ tân (CASH / BANK_TRANSFER):
   Đơn PENDING ──(Admin kiểm tra số tiền, bấm Xác nhận thu tiền)──► CONFIRMED / PAID
               ──(Trong cùng 1 transaction: gọi 4.3 grantPaidOrder kích hoạt Membership sang ACTIVE / SCHEDULED)
               ──(Gọi InvoiceAdapter [SIMULATED] phát hành hóa đơn điện tử PDF)
               ──(Hủy trước khi thu tiền)──► CANCELLED (Membership cũng chuyển sang CANCELLED)

2. Thanh toán trực tuyến qua cổng VNPay trên Mobile (VNPAY):
   Đơn PENDING ──(Sinh URL VNPay có vnp_Amount = amountVND * 100 & chữ ký HMAC-SHA512)
               ──(Nhận Webhook/IPN từ VNPay: kiểm tra chữ ký + số tiền + idempotent)
               ──► Thành công (00): chuyển PAID + gọi grantPaidOrder + xuất Invoice
               ──► Lỗi cấp quyền lợi sau khi đã thu tiền: gắn cờ benefitStatus = NEEDS_REVIEW (E3)
```

**b. Đặt lịch hẹn PT 1-1 & Chính sách Hủy / Vắng mặt (`UC08 — SAD 4.5`).**

```text
Đặt lịch thành công ──► CONFIRMED (WorkingSlot = BOOKED, PTSessionAllocation = HELD, đăng ký nhắc lịch 24h & 2h)
                          │
                          ├── 1. Hội viên hủy trước >= 12 giờ ──► CANCELLED_BY_MEMBER + Mở lại ca + Hoàn 1 buổi PT (REFUNDED)
                          ├── 2. Hội viên hủy muộn < 12 giờ  ──► CANCELLED_BY_MEMBER + Mở lại ca + Trừ 1 buổi PT (CONSUMED)
                          ├── 3. PT hủy trước >= 6 giờ       ──► CANCELLED_BY_PT + Hoàn 1 buổi PT (REFUNDED)
                          ├── 4. PT hủy sát giờ < 6 giờ      ──► CANCELLED_BY_PT + Hoàn 1 buổi + ĐỀN BÙ THÊM +1 BUỔI PT
                          └── 5. Sau giờ kết thúc ca, Admin xác minh vắng mặt ──► NO_SHOW + Trừ 1 buổi PT (CONSUMED)
```

---

## 2. Thẻ chức năng (10 thẻ)

| Mã | Chức năng | Màn hình (Web / Mobile) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PAY-01** | Chi tiết đơn thanh toán & Lịch sử giao dịch | Web: `PaymentPage`, `SuccessPage`, `HistoryPage` (`pages/Payments.tsx`) | Gọi `GET /api/payments/:id`, `GET /api/payments` | Viết `GET /api/payments` (lọc/tìm kiếm/phân trang) và `GET /api/payments/:id` trả đúng `PaymentDetailDto` | `ADMIN` |
| **PAY-02** | Xác nhận thu tiền tại quầy & Hủy đơn chờ | Web: `PaymentPage` (`pages/Payments.tsx`) | Gọi `POST /api/payments/:id/confirm` & `/cancel` | Viết `POST /api/payments/:id/confirm` (`idempotencyKey`, lưu `confirmedById`, gọi `grantPaidOrder` trong `prisma.$transaction`) và `/cancel` | `ADMIN` |
| **PAY-03** | Tích hợp VNPay (`VNPayAdapter`) & Webhook IPN | Mobile: `02_MY_PACKAGE`<br>Backend: `PaymentWebhookController` | Chưa có | Viết `POST /api/payments/:id/vnpay-url` (`vnp_Amount = amount * 100`, `HMAC-SHA512`) và `GET /api/webhooks/vnpay` (Idempotent `BR04`) | `MEMBER` / Webhook |
| **PAY-04** | Hóa đơn điện tử (`InvoiceAdapter SIMULATED`) | Web: `SuccessPage` (`pages/Payments.tsx`) | Chưa có | Tự động phát hành hóa đơn khi thu tiền xong; viết `POST /api/payments/:id/retry-invoice` khi `FAILED` (`E2`) | `ADMIN` / `MEMBER` |
| **PAY-05** | Đối soát đơn lỗi cấp quyền lợi (`NEEDS_REVIEW`) | Web: `PaymentPage` & `HistoryPage` | Chưa có | Viết `POST /api/payments/:id/reconcile` để Admin kích hoạt lại gói tập cho đơn `NEEDS_REVIEW` (`E3`) | `ADMIN` |
| **APT-01** | Xem ca trống 60 phút & Đặt lịch hẹn PT 1-1 | Mobile: `PtBookingPanel.tsx` *(mới)*<br>Web: `pages/PtBookings.tsx` *(mới)* | Chưa có | `POST /api/appointments`: khóa dòng `WorkingSlot`, kiểm tra ca 60p + 15p đệm, gọi `holdPTSession` trong `prisma.$transaction`, đăng ký nhắc lịch 24h/2h | `MEMBER` / `ADMIN` |
| **APT-02** | Danh sách lịch hẹn PT của tôi / Quản trị lịch hẹn | Mobile: `PtBookingPanel.tsx`<br>Web: `pages/PtBookings.tsx` | Chưa có | `GET /api/appointments` (Admin/PT) và `GET /api/appointments/my` (Hội viên) | `MEMBER` / `TRAINER` / `ADMIN` |
| **APT-03** | Hội viên hủy lịch hẹn (Quy tắc mốc 12 giờ) | Mobile: `PtBookingPanel.tsx` | Chưa có | `POST /api/appointments/:id/cancel-by-member`: `>= 12h` hoàn 1 buổi, `< 12h` trừ 1 buổi, mở lại `WorkingSlot` | `MEMBER` |
| **APT-04** | PT hủy lịch hẹn (Quy tắc mốc 6 giờ & Đền bù +1 buổi) | Web: `pages/PtBookings.tsx` | Chưa có | `POST /api/appointments/:id/cancel-by-pt`: `>= 6h` hoàn 1 buổi, `< 6h` hoàn 1 buổi + cộng đền bù `+1 buổi PT` | `TRAINER` / `ADMIN` |
| **APT-05** | Admin xác minh vắng mặt (`verifyNoShow`) | Web: `pages/PtBookings.tsx` | Chưa có | `POST /api/appointments/:id/verify-no-show` sau khi ca kết thúc, chuyển sang `NO_SHOW` và trừ 1 buổi PT | `ADMIN` |

---

## 3. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên giao diện với dữ liệu thật trong PostgreSQL** (xem chi tiết từng bước bấm thử, quy định bắt buộc và vị trí file code trong [UC15_QUANG_THANH_TOAN_GOI_TAP.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC15_QUANG_THANH_TOAN_GOI_TAP.md) và [UC08_QUANG_DAT_LICH_HEN_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC08_QUANG_DAT_LICH_HEN_PT.md)).
