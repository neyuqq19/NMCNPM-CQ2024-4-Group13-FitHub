# Phân công cho Trương Minh Quang (`24120415`): UC15 — Thanh toán gói tập (`SAD 4.4` & `UCSpec 3.5.1`)

Bạn phụ trách mọi việc liên quan tới **xử lý đơn thanh toán gói tập (`PaymentOrder` / `Payment`)**, **thu tiền mặt / chuyển khoản tại quầy Lễ tân**, **tích hợp cổng thanh toán trực tuyến VNPay (`VNPayAdapter`)**, **kích hoạt quyền lợi gói tập trong cùng transaction (`grantPaidOrder`)**, **xử lý đối soát (`NEEDS_REVIEW`)** và **phát hành hóa đơn điện tử (`InvoiceAdapter mode = SIMULATED`)**.

- **Tài khoản thử:**
  - **Web Admin (`http://localhost:5173`):** `admin@fithub.vn` (vai trò `ADMIN`).
  - **Mobile App (Expo):** `minhanh@example.com` (`HV001`), `hoangnam@example.com` (`HV002`), `expired@example.com` (`HV004`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Ba màn hình `PaymentPage`, `SuccessPage` và `HistoryPage` trong `src/web-client/src/pages/Payments.tsx` (dòng 205–533) **đã có sẵn giao diện hoàn chỉnh** và đang gọi `/api/payments/:id`, `/api/payments/:id/confirm`, `/api/payments/:id/cancel`, `/api/payments`. Việc của bạn là viết đầy đủ API Backend theo `SAD Mục 4.4`, bổ sung luồng VNPay + Hóa đơn điện tử `SIMULATED` + Đối soát, và nối thêm nút thanh toán trên Mobile App.

---

## 1. Nghiệp vụ

**a. Hai hình thức thanh toán gói tập (`UCSpec 3.5.1`).**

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
               ──► Thất bại / Hủy: chuyển FAILED (cho phép tạo lượt thanh toán lại)
```

**b. Thu tiền tại quầy Lễ tân (`recordCounterPayment` — Admin làm).**
1. Sau khi tạo đơn đăng ký gói tập ở `UC05`, một bản ghi `Payment` ở trạng thái `PENDING` được sinh ra (mã `GDxxxx`).
2. Admin mở trang `/payments/:paymentId` (`PaymentPage`), kiểm tra đúng họ tên hội viên, tên gói, thời hạn và tổng tiền theo bảng giá niêm yết (`BR02` — không cho phép tự ý sửa giá trên đơn).
3. Khi bấm **"Đã nhận ... · Xác nhận"**:
   - Kiểm tra tài khoản hội viên đang `ACTIVE`.
   - Kiểm tra `idempotencyKey` để nếu Admin bấm đúp 2 lần liên tiếp thì chỉ thu tiền 1 lần duy nhất (`BR04`).
   - Lưu `confirmedById = admin.id` (người thu ngân tại quầy - `SR03`) và `confirmedAt = now()`.
   - Trong **cùng 1 database transaction (`prisma.$transaction`)**: cập nhật `Payment` sang `CONFIRMED` (`PAID`), gọi hàm `grantPaidOrder` của `UC05` để chuyển `Membership` từ `PENDING_PAYMENT` sang `ACTIVE` (nếu `startsOn <= today`) hoặc `SCHEDULED` (nếu `startsOn > today`), cộng số buổi PT nếu có (`BR01`), và ghi `AuditLog`.

**c. Thanh toán trực tuyến qua cổng VNPay (`VNPayAdapter` — `SAD 4.4`).**
1. **Tạo URL thanh toán (`buildRedirectUrl`):**
   - Quy đổi số tiền theo đúng chuẩn VNPay: **`vnp_Amount = amountVND * 100`** (`SAD 4.4`).
   - Sắp xếp các tham số `vnp_*` theo thứ tự bảng chữ cái và ký **`HMAC-SHA512`** bằng `VNPAY_HASH_SECRET`.
2. **Xử lý Callback / IPN (`verifySignature` & `handleVNPayCallback`):**
   - **Bắt buộc xác thực chữ ký `HMAC-SHA512` (`SR01`)** và đối chiếu khớp số tiền `vnp_Amount / 100 == payment.amount` trước khi xử lý (`SR02`). Chữ ký sai hoặc lệch tiền ➔ từ chối ngay (`400 INVALID_SIGNATURE` / `AMOUNT_MISMATCH`) và ghi log bảo mật.
   - **Đảm bảo tính lũy đẳng (`Idempotency - BR04`):** Nếu callback của cùng một giao dịch được gửi lặp lại nhiều lần khi đơn đã `CONFIRMED`/`PAID`, hệ thống trả về kết quả thành công ngay mà **không kích hoạt gói tập lần thứ hai** và không tạo bản ghi trùng.

**d. Xử lý ngoại lệ lệch trạng thái & Đối soát (`NEEDS_REVIEW` — `UCSpec E3`).**
- Nếu giao dịch thanh toán trực tuyến đã xác nhận thu tiền thành công (`PAID`), nhưng bước kích hoạt quyền lợi gói tập (`grantPaidOrder`) gặp sự cố kỹ thuật:
  - Hệ thống **vẫn giữ nguyên trạng thái đã thu tiền** (không làm mất tiền của hội viên), đồng thời gắn cờ **`benefitStatus = NEEDS_REVIEW`** và **`reconciliationStatus = PENDING`**.
  - Hiển thị cảnh báo trên màn hình Giao dịch để Admin bấm **"Đối soát & Cấp quyền lợi bổ sung"** (`resolveReconciliation`).

**e. Hóa đơn điện tử mô phỏng (`InvoiceAdapter [mode = SIMULATED]` — `BR03`).**
- Ngay sau khi đơn chuyển sang `CONFIRMED`/`PAID`, gọi `InvoiceAdapter` (chạy ở chế độ `SIMULATED` nội bộ dự án) để sinh mã hóa đơn `INV-YYYYMMDD-NNNN` ở trạng thái `ISSUED` kèm nội dung biên lai điện tử.
- Nếu dịch vụ hóa đơn tạm thời lỗi (`E2`), giữ nguyên kết quả thanh toán và gói tập đã kích hoạt, đánh dấu hóa đơn `FAILED` và cho phép Admin bấm **"Phát hành lại hóa đơn"** (`retryIssueInvoice`).

---

## 2. Thẻ chức năng (5 thẻ)

Giao diện Web nằm ở `src/web-client/src/pages/Payments.tsx`. Giao diện Mobile nằm ở `src/mobile-client/App.tsx`.

| Mã | Chức năng | Màn hình (Web / Mobile) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PAY-01** | Chi tiết đơn thanh toán & Lịch sử giao dịch | Web: `PaymentPage`, `SuccessPage`, `HistoryPage` (`pages/Payments.tsx`) | Đang gọi `GET /api/payments/:id` và `GET /api/payments` *(chưa có ở Backend)* | Viết `GET /api/payments` (tìm theo mã GD, mã/tên hội viên, lọc `PENDING`/`CONFIRMED`/`CANCELLED`, phân trang) và `GET /api/payments/:id` trả đúng `PaymentDetailDto` | `ADMIN` |
| **PAY-02** | Xác nhận thu tiền tại quầy (Tiền mặt / Chuyển khoản) & Hủy đơn chờ | Web: `PaymentPage` (`pages/Payments.tsx`, dòng 234–349) | Đang gọi `POST /api/payments/:id/confirm` và `/cancel` *(chưa có ở Backend)* | Viết `POST /api/payments/:id/confirm` (kiểm tra `idempotencyKey`, lưu `confirmedById`, gọi `grantPaidOrder` trong `prisma.$transaction`, ghi `AuditLog`) và `POST /api/payments/:id/cancel` | `ADMIN` |
| **PAY-03** | Tích hợp VNPay (`VNPayAdapter`) & Webhook IPN Idempotent | Mobile: `02_MY_PACKAGE` / `05_EXPIRED`<br>Backend: `PaymentWebhookController` | Chưa có | Viết `POST /api/payments/:id/vnpay-url` (sinh URL `vnp_Amount = amount * 100`, ký `HMAC-SHA512`) và `GET/POST /api/webhooks/vnpay` (xác thực chữ ký, xử lý lũy đẳng `BR04`) | `MEMBER` / Public Webhook |
| **PAY-04** | Hóa đơn điện tử (`InvoiceAdapter SIMULATED`) & Phát hành lại | Web: `SuccessPage` (`pages/Payments.tsx`)<br>Mobile: `02_MY_PACKAGE` | Chưa có | Thêm model `Invoice` vào `schema.prisma`. Tự động phát hành hóa đơn khi thu tiền xong; viết `POST /api/payments/:id/retry-invoice` khi hóa đơn `FAILED` (`E2`) | `ADMIN` / `MEMBER` |
| **PAY-05** | Đối soát đơn lỗi cấp quyền lợi (`NEEDS_REVIEW`) | Web: `HistoryPage` & `PaymentPage` (`pages/Payments.tsx`) | Chưa có | Hiển thị cảnh báo cho đơn có `benefitStatus = NEEDS_REVIEW` và nút `POST /api/payments/:id/reconcile` để Admin kích hoạt lại gói tập (`E3`) | `ADMIN` |

---

## 3. Quy định phải làm đúng

**Thanh toán và Kích hoạt gói tập**
- **Không tách rời việc thu tiền tại quầy và kích hoạt gói tập.** Khi xác nhận thu tiền tại quầy (`POST /api/payments/:id/confirm`), việc đổi trạng thái `Payment` sang `CONFIRMED` và đổi trạng thái `Membership` sang `ACTIVE` / `SCHEDULED` (qua hàm `grantPaidOrder` của Hợp) bắt buộc nằm trong **cùng một `prisma.$transaction`** (`BR01`).
- **Không tin dữ liệu từ phía Client (`SR02`):** Số tiền thu phải đối chiếu khớp với `payment.amount` đã lưu trong DB theo bảng giá niêm yết (`BR02`). Nếu `body.amount !== Number(payment.amount)` ➔ trả lỗi `409 AMOUNT_MISMATCH`.
- **Chống bấm đúp (`Idempotency - BR04`):**
  - Nếu đơn đã `CONFIRMED` và client gửi lại đúng `idempotencyKey` cũ ➔ trả về `200 OK` kèm thông tin đơn đã xác nhận (không báo lỗi, không trừ/cộng quyền lợi lần 2).
  - Nếu đơn đã `CONFIRMED` nhưng gửi `idempotencyKey` khác hoặc đơn đã `CANCELLED` ➔ trả lỗi `409 PAYMENT_ALREADY_PROCESSED`.
- **Bắt buộc lưu người thu ngân (`SR03`):** Mọi giao dịch thu tại quầy phải lưu `confirmedById = user.id` (tài khoản Admin đang đăng nhập) và ghi vào `AuditLog` (`action = PAYMENT_CONFIRM` hoặc `PAYMENT_CANCEL`).

**VNPay và Hóa đơn điện tử**
- **Quy tắc nhân 100 của VNPay (`SAD 4.4`):** Tham số `vnp_Amount` gửi sang VNPay bắt buộc bằng `amountVND * 100` (ví dụ gói `500,000đ` thì `vnp_Amount = 50000000`).
- **Xác thực chữ ký `HMAC-SHA512` (`SR01`):** Mọi request tới `/api/webhooks/vnpay` phải kiểm tra `vnp_SecureHash` trước tiên. Sai chữ ký trả `400 INVALID_SIGNATURE`.
- **Lỗi hóa đơn không làm hỏng giao dịch thanh toán (`BR03, E2`):** Việc gọi `InvoiceAdapter` đặt sau khi transaction thu tiền đã thành công (hoặc bọc `try/catch` riêng) để nếu lỗi xuất hóa đơn thì đơn vẫn `CONFIRMED` và gói tập vẫn `ACTIVE`, chỉ đánh dấu `invoiceStatus = FAILED` để phát hành lại.

**Chung**
- Lỗi trả đúng mã HTTP: `400` dữ liệu/chữ ký sai, `403` không phải Admin, `404` không tìm thấy giao dịch, `409` xung đột trạng thái (`PAYMENT_ALREADY_PROCESSED`, `ACCOUNT_NOT_ACTIVE`, `AMOUNT_MISMATCH`).

---

## 4. Chỗ giao diện phải sửa khi nối API

- **Web Admin — Màn `PaymentPage`, `SuccessPage`, `HistoryPage` (`web-client/src/pages/Payments.tsx`, dòng 205–533):**
  - Giao diện 3 màn này **đã viết sẵn** lệnh gọi `GET /api/payments/:id`, `POST /api/payments/:id/confirm`, `POST /api/payments/:id/cancel` và `GET /api/payments?...`.
  - Bạn chỉ cần bổ sung thêm trên `PaymentPage`: chọn phương thức thu tại quầy (`Tiền mặt - CASH` hoặc `Chuyển khoản - BANK_TRANSFER`), nút **"Đối soát cấp quyền lợi"** nếu `benefitStatus === "NEEDS_REVIEW"`.
  - Trên `SuccessPage`: hiển thị thêm **Mã hóa đơn điện tử (`INV-...`)** và nút **"Xem / In biên lai hóa đơn"** (hoặc nút **"Phát hành lại hóa đơn"** nếu `invoiceStatus === "FAILED"`).
- **Mobile App — Màn `02_MY_PACKAGE` & `05_EXPIRED` (`mobile-client/App.tsx`):**
  - Thêm nút **"Thanh toán qua VNPay"** cho đơn đăng ký/gia hạn đang chờ thanh toán (`PENDING_PAYMENT`) để hội viên bấm thanh toán và tự động làm mới trạng thái gói (`refreshMyMembership`).

---

## 5. Cách làm

1. Làm trên nhánh `quang` (hoặc `feature/uc15-payments`). Trước khi bắt đầu chạy `git checkout main && git pull origin main`.
2. **Database (`backend/prisma/schema.prisma`):**
   - Mở rộng enum `PaymentMethod` thêm `BANK_TRANSFER`, `VNPAY`.
   - Thêm các cột tùy chọn vào bảng `Payment`: `benefitStatus String @default("GRANTED")`, `reconciliationStatus String @default("NONE")`, `vnpTxnRef String?`, `vnpTransactionNo String?`.
   - Thêm bảng `Invoice` (`id`, `code`, `paymentId`, `status`, `issuedAt`, `pdfUrl`, `errorMessage`).
   - Chạy `npm run db:generate`.
3. **Backend (`backend/src/modules/payments/`):**
   - Tạo `PaymentsModule` (`payments.module.ts`, `payments.controller.ts`, `payments.webhook.controller.ts`, `payments.service.ts`, `vnpay.adapter.ts`, `invoice.adapter.ts`).
   - Đăng ký `PaymentsModule` vào `backend/src/app.module.ts`.

---

## 6. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên giao diện Web Admin và Mobile với dữ liệu thật**:

1. Đăng nhập Web Admin (`admin@fithub.vn`), vào hồ sơ hội viên `HV001` (`Nguyễn Minh Anh`), chọn **Đăng ký gói tập** (`GYM01 - 500.000đ`) ➔ chuyển sang màn **Xác nhận thu tiền (`/payments/:paymentId`)**.
2. Bấm **"Đã nhận 500.000 ₫ · Xác nhận"**:
   - Màn hình chuyển sang **Thu tiền thành công (`/payments/:paymentId/success`)**, hiện rõ người xác nhận `Nguyễn Hữu Quyền`, ngày xác nhận và mã hóa đơn điện tử `INV-...`.
   - Quay lại hồ sơ `HV001` thấy gói tập đã chuyển sang **`ACTIVE`**.
   - Mở Mobile App đăng nhập `minhanh@example.com` ➔ quét mã QR Check-in tại quầy Lễ tân được chấp nhận (`ALLOWED`).
3. Tạo thêm 1 đơn đăng ký rồi bấm **"Hủy đăng ký"** ➔ đơn chuyển sang `Đã hủy (CANCELLED)`, lưu trong danh sách `/history` nhưng không cấp quyền vào tập.
4. Thử luồng thanh toán VNPay giả lập callback thành công (`00`) và callback sai chữ ký ➔ callback đúng kích hoạt gói ngay, callback lặp lại lần 2 không tạo trùng, callback sai chữ ký bị chặn `400`.
5. Chạy `npm run typecheck`, `npm run build` và `npm test` tại thư mục `src/` đều pass 100%.

---

## 7. Phụ thuộc và dữ liệu để thử

- **Phối hợp với Hợp (`UC05`):**
  - Màn `PackagePage` (do Hợp phụ trách ở `UC05`) tạo ra bản ghi `Membership (PENDING_PAYMENT)` và `Payment (PENDING)`.
  - Trong khi chờ Hợp hoàn thiện hàm `grantPaidOrder`, bạn có thể viết sẵn logic kích hoạt `Membership` trong transaction của `PaymentsService` rồi tách ra gọi hàm của Hợp khi hai bên ghép code.
- **Quyền (`UC17` - Báo cáo doanh thu) chờ bạn:** Báo cáo doanh thu của Quyền sẽ tổng hợp trực tiếp từ các bản ghi `Payment` có `status = CONFIRMED` theo `confirmedAt`.

**Dữ liệu có sẵn trong database (`backend/prisma/seed.ts`):**

| Mã giao dịch | Hội viên | Gói tập | Số tiền | Trạng thái sẵn có |
| :--- | :--- | :--- | :--- | :--- |
| `GD0000` | `HV002` — Trần Hoàng Nam | `GYM03` (Gym 3 tháng) | `1.350.000 ₫` | `CONFIRMED` (hiện ngay trong `/history`) |
| `GD_EXPIRED` | `HV004` — Hội viên gói hết hạn | `GYM01` (Gym 1 tháng) | `500.000 ₫` | `CONFIRMED` (gói đã hết hạn) |

---

## 8. Code ở đâu

Mỗi chức năng đi qua 4 chỗ, làm theo thứ tự từ trái sang phải trong bảng dưới:

| Chỗ | Thư mục / File | Ghi chú |
| :--- | :--- | :--- |
| **Prisma Schema** | `src/backend/prisma/schema.prisma` | Đã có sẵn bảng `Payment` và `Membership`. Mở rộng thêm `PaymentMethod` (`BANK_TRANSFER`, `VNPAY`) và bảng `Invoice` |
| **Shared Contracts** | `src/shared/src/index.ts` | Đã có sẵn `PaymentDetailDto`, `PaymentPageDto`, `ConfirmPaymentRequest`. Thêm DTO cho VNPay & Invoice |
| **Backend** | `src/backend/src/modules/payments/` *(mới)* | Gồm `payments.controller.ts`, `payments.webhook.controller.ts`, `payments.service.ts`, `vnpay.adapter.ts`, `invoice.adapter.ts` |
| **Web & Mobile** | `src/web-client/src/pages/Payments.tsx` (dòng 205–533)<br>`src/mobile-client/App.tsx` | Giao diện Web đã có sẵn `PaymentPage`, `SuccessPage`, `HistoryPage`; chỉ cần nối API thật và thêm hiển thị Hóa đơn / VNPay |

| Thẻ | Shared (`shared/src/index.ts`) | Backend (`backend/src/modules/payments/`) | Web (`web-client/src/pages/Payments.tsx`) | Mobile (`mobile-client/`) |
| :--- | :--- | :--- | :--- | :--- |
| **PAY-01** | `PaymentDetailDto`, `PaymentPageDto` (đã có) | `GET /api/payments`, `GET /api/payments/:id` | `HistoryPage`, `PaymentPage`, `SuccessPage` (đã có) | — |
| **PAY-02** | `ConfirmPaymentRequest` (đã có) | `POST /api/payments/:id/confirm`, `POST /api/payments/:id/cancel` | `PaymentPage` (dòng 234–349 - đã có) | — |
| **PAY-03** | `CreateVNPayUrlResponse` *(mới)* | `POST /api/payments/:id/vnpay-url`, `GET /api/webhooks/vnpay` (`vnpay.adapter.ts`) | — | `App.tsx` (`02_MY_PACKAGE`) |
| **PAY-04** | `InvoiceDto` *(mới)* | `invoice.adapter.ts` (`SIMULATED`), `POST /api/payments/:id/retry-invoice` | `SuccessPage` (hiển thị mã hóa đơn & in biên lai) | `App.tsx` (`02_MY_PACKAGE`) |
| **PAY-05** | Mở rộng `PaymentDetailDto` | `POST /api/payments/:id/reconcile` (`resolveReconciliation`) | `PaymentPage` & `HistoryPage` (nút Đối soát) | — |
