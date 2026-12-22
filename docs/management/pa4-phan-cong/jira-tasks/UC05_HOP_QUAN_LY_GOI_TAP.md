# Phân công cho Trịnh Văn Hợp (`24120320`): UC05 — Quản lý gói tập của hội viên (`SAD 4.3` & `UCSpec 3.2.2`)

Bạn phụ trách toàn bộ nghiệp vụ **danh mục gói tập (`PackageDefinition`)**, **đăng ký gói mới**, **gia hạn nối tiếp (`SCHEDULED`)**, **bảo lưu gói tập (`FreezePeriod`)** và **quản lý quỹ buổi PT (`PTSessionAllocation`)**.

- **Tài khoản thử:**
  - **Web Admin (`http://localhost:5173`):** `admin@fithub.vn` (vai trò `ADMIN`).
  - **Mobile App (Expo):** `minhanh@example.com` (`HV001`), `hoangnam@example.com` (`HV002` — đang có gói `DK0000` `ACTIVE`), `expired@example.com` (`HV004` — gói `DK_EXPIRED`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Màn đăng ký gói tại quầy `PackagePage` (`web-client/src/pages/Payments.tsx`) và màn xem gói tập `02_MY_PACKAGE` (`mobile-client/App.tsx`) đã có khung giao diện. Việc của bạn là viết đầy đủ API Backend theo `SAD Mục 4.3` rồi nối các màn hình vào dữ liệu thật, đồng thời bổ sung thao tác **Quản lý danh mục gói** và **Bảo lưu gói tập (`FreezePeriod`)**.

---

## 1. Nghiệp vụ

**a. Danh mục gói tập (`PackageDefinition` — Admin cấu hình).**
Hệ thống quản lý 3 nhóm gói tập chuẩn (`BR05`):
- **Gói Thời gian:** `1 tháng`, `3 tháng`, `6 tháng`, `12 tháng` (hiện có sẵn `GYM01`, `GYM03`, `GYM06`, `GYM12` trong database).
- **Gói Lượt PT 1-1:** `10 buổi`, `20 buổi` (`ptSessionsIncluded`).
- **Gói Khung giờ:** Toàn thời gian (`REGULAR` / `FULL_TIME`: mở toàn bộ giờ phòng tập) và Off-peak (`OFF_PEAK`: chỉ cho phép check-in khi `09:00 <= scanTime < 16:00`).
- Admin có thể thêm gói mới, sửa giá/quyền lợi hoặc ngừng kinh doanh (`isActive = false`). Gói đã ngừng kinh doanh thì ẩn khỏi danh sách đăng ký mới nhưng các hợp đồng hội viên đã mua trước đó vẫn giữ nguyên quyền lợi theo `Snapshot` (`BR06`).

**b. Đăng ký mới và Gia hạn nối tiếp (`MemberPackage` / `Membership`).**

```text
Đăng ký mới (chưa có gói ACTIVE):
  Lập đơn đăng ký ──► PENDING_PAYMENT ──(Thanh toán UC15 thành công)──► ACTIVE
                      (startsOn = ngày chọn >= hôm nay)

Gia hạn sớm (khi đang có gói ACTIVE còn hạn):
  Lập đơn gia hạn ──► PENDING_PAYMENT ──(Thanh toán UC15 thành công)──► SCHEDULED
                      (startsOn = currentEndDate + 1 ngày)             ──(Đến ngày startsOn)──► ACTIVE
```

1. **Điều kiện hội viên (`BR01`):** Chỉ hội viên có tài khoản `ACTIVE` (đã xác minh OTP) mới được đăng ký hoặc gia hạn gói tập. Tài khoản `PENDING_VERIFY`, `LOCKED` hoặc `DEACTIVATED` bị chặn hoàn toàn.
2. **Quy tắc tháng lịch (`BR04`):**
   - Thời hạn gói tính theo **tháng lịch**, bao gồm cả ngày bắt đầu và ngày kết thúc.
   - Ví dụ: bắt đầu `01/11/2026` + gói `1 tháng` ➔ kết thúc hết ngày `30/11/2026` (trong DB cột `endsBefore` lưu mốc exclusive `2026-12-01`).
   - Nếu ngày bắt đầu rơi vào cuối tháng không có ngày tương ứng ở tháng đích (ví dụ `31/01/2027` + `1 tháng` vào năm không nhuận) ➔ ngày kết thúc lấy ngày cuối cùng của tháng đích (`27/02/2027`).
3. **Gia hạn nối tiếp (`SCHEDULED`):**
   - Khi hội viên đang có gói `ACTIVE` còn hạn và mua tiếp gói cùng nhóm thời gian, gói mới sau khi thanh toán sẽ mang trạng thái `SCHEDULED` với ngày bắt đầu nối tiếp ngay sau ngày kết thúc của gói hiện tại.
   - Mỗi hội viên tại một thời điểm chỉ được có **tối đa 01 gói gia hạn `SCHEDULED`** đang chờ kích hoạt cho cùng loại gói thời gian.
4. **Snapshot quyền lợi (`BR06`):**
   - Khi tạo `Membership`, bắt buộc chụp lại `packageNameSnapshot`, `durationMonthsSnapshot`, `priceSnapshot`, `accessWindowSnapshot`, `grantsGymAccessSnapshot` (và `ptSessionsSnapshot` nếu có) để việc Admin đổi giá/quyền lợi sau này không làm ảnh hưởng gói đã mua.

**c. Bảo lưu gói tập (`FreezePeriod`).**

```text
Gói ACTIVE (>= 6 tháng) ──(Duyệt bảo lưu từ freezeStart đến freezeEnd)──► FROZEN
                        ──(Cộng bù freezeDays vào endDate của gói hiện tại)
                        ──(Nếu có gói SCHEDULED kế tiếp: dịch lùi startDate & endDate của gói SCHEDULED thêm freezeDays)
                        ──(Hết ngày freezeEnd hoặc mở lại)──► ACTIVE
```

- **Điều kiện được bảo lưu (`BR02`):**
  1. Chỉ áp dụng cho gói tập theo thời gian có thời hạn gốc **từ 6 tháng trở lên** (`durationMonthsSnapshot >= 6`) đang ở trạng thái `ACTIVE`. Gói `1 tháng`, `3 tháng` hoặc gói chỉ mua lẻ buổi PT không được bảo lưu.
  2. Thời gian mỗi đợt bảo lưu tối thiểu **7 ngày** (`freezeDays >= 7`).
  3. Tổng số ngày bảo lưu tích lũy trong suốt vòng đời của gói đó không vượt quá **30 ngày** (`totalFrozenDays + freezeDays <= 30`).
- **Tác động khi bảo lưu (`BR03`):**
  1. Trạng thái gói chuyển sang `FROZEN` trong khoảng `[freezeStart, freezeEnd]`. Trong thời gian `FROZEN`, hội viên **không được phép Check-in** (`UC03` từ chối) và **tạm dừng nhắc hạn gói tập** (`UC16`).
  2. Ngày kết thúc của gói hiện tại được **cộng bù đúng số ngày bảo lưu** (`endsBefore += freezeDays`).
  3. Nếu hội viên đang có gói gia hạn ở trạng thái `SCHEDULED` nối tiếp phía sau, hệ thống **tự động dịch lùi cả `startsOn` và `endsBefore` của gói `SCHEDULED` đó** đúng bằng số ngày bảo lưu để không bị chồng lấn thời gian.

**d. Quản lý quỹ buổi PT (`PTSessionAllocation`) & Hàm nội bộ cho các module khác.**
Module `4.3` của bạn đóng vai trò nguồn dữ liệu gốc (Single Source of Truth) về quyền lợi hội viên cho toàn hệ thống:
- `grantPaidOrder(orderId / membershipId, tx)`: Được module Thanh toán (`UC15` - Quang) gọi trong cùng transaction khi thu tiền thành công để chuyển gói từ `PENDING_PAYMENT` sang `ACTIVE` hoặc `SCHEDULED`, đồng thời cộng số buổi PT (`ptAvailable`) nếu gói có kèm PT.
- `checkGymAccess(memberId, scanTime)`: Cung cấp cho module Check-in (`UC03` - Quyền) kiểm tra gói `ACTIVE` và khung giờ `OFF_PEAK` (`09:00 <= scanTime < 16:00`).
- `holdPTSession(memberId, appointmentId, tx)` / `consumePTSession(...)` / `refundPTSession(..., grantCompensation)`: Cung cấp cho module Đặt lịch PT (`UC08` - Quang) tạm giữ 1 buổi khi đặt lịch (`HELD`), trừ hẳn khi hoàn tất/hủy muộn (`CONSUMED`), hoặc hoàn lại buổi (`REFUNDED`) kèm cộng bù `+1 buổi` (`compensationGranted = true`) nếu PT hủy sát giờ `< 6h`.

---

## 2. Thẻ chức năng (6 thẻ)

Giao diện Web nằm ở `src/web-client/src/pages/`. Giao diện Mobile nằm ở `src/mobile-client/`.

| Mã | Chức năng | Màn hình (Web / Mobile) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PKG-01** | Danh mục gói tập (`PackageDefinition`) | Web: `pages/Packages.tsx` *(mới)* hoặc tab trong `Payments.tsx` | Bảng `Package` (chỉ mới seed 4 gói) | API `GET /api/packages`, `POST /api/packages`, `PATCH /api/packages/:id` (thêm/sửa/ẩn gói Thời gian `1/3/6/12m`, gói PT `10/20 buổi`, khung giờ `REGULAR`/`OFF_PEAK`) | `ADMIN` (xem danh mục mở cho cả `MEMBER`) |
| **PKG-02** | Tùy chọn mua & Gợi ý ngày nối tiếp | Web: `PackagePage` (`pages/Payments.tsx`) | Gọi `GET /api/members/:id/purchase-options` *(chưa có ở Backend)* | Viết endpoint `GET /api/members/:id/purchase-options`: trả về thông tin hội viên, danh sách gói `isActive = true`, `suggestedStartsOn` (hôm nay hoặc nối tiếp gói `ACTIVE` hiện có) và danh sách `pendingPayments` | `ADMIN` |
| **PKG-03** | Đăng ký mới & Gia hạn gói tập (`SCHEDULED`) | Web: `PackagePage` (`pages/Payments.tsx`)<br>Mobile: `02_MY_PACKAGE` (`App.tsx`) | Web gọi `POST /api/members/:id/memberships` *(chưa có ở Backend)* | Viết `POST /api/members/:id/memberships` (Admin tạo tại quầy) và `POST /api/memberships/register` (Hội viên tự đăng ký trên Mobile). Kiểm tra quy tắc tháng lịch, chặn nếu đã có 1 gói `SCHEDULED`, tạo `Membership (PENDING_PAYMENT)` + `Payment (PENDING)` trong 1 transaction | `ADMIN` / `MEMBER` |
| **PKG-04** | Bảo lưu gói tập (`FreezePeriod`) & Mở lại gói | Web: Nút/Modal Bảo lưu trong `pages/Members.tsx` (`MemberDetail`)<br>Mobile: `02_MY_PACKAGE` | Chưa có | Thêm bảng `FreezePeriod` vào `schema.prisma`. Viết `POST /api/memberships/:id/freeze` và `POST /api/memberships/:id/unfreeze`. Kiểm tra gói `>= 6 tháng`, mỗi đợt `>= 7 ngày`, tổng `<= 30 ngày`, cộng bù `endsBefore` và dịch lùi gói `SCHEDULED` kế tiếp | `ADMIN` / `MEMBER` |
| **PKG-05** | Xem gói tập hiện tại & Lịch sử gói trên Mobile | Mobile: `02_MY_PACKAGE` (`mobile-client/App.tsx`) | `GET /api/memberships/my` (mới trả 1 gói cơ bản) | Mở rộng `GET /api/memberships/my` trả về gói `ACTIVE`/`FROZEN`, gói `SCHEDULED` nối tiếp, số buổi PT còn lại (`ptAvailable`), số ngày đã bảo lưu (`frozenDaysUsed / 30`) và lịch sử các đợt bảo lưu | `MEMBER` |
| **PKG-06** | Hàm nội bộ cấp quyền lợi & Quản lý quỹ buổi PT | Nội bộ Backend (`MembershipsService`) | Chưa có | Viết các hàm service dùng chung: `grantPaidOrder`, `checkGymAccess`, `holdPTSession`, `consumePTSession`, `refundPTSession` để Quang (`UC15`, `UC08`) và Quyền (`UC03`) gọi trực tiếp trong transaction | Internal Service |

---

## 3. Quy định phải làm đúng

**Danh mục gói và Đăng ký / Gia hạn**
- **Không tự sửa thẳng trạng thái `ACTIVE` khi tạo đơn đăng ký.** Mọi đơn đăng ký mới hoặc gia hạn tạo ra đều phải ở trạng thái `PENDING_PAYMENT` kèm bản ghi `Payment` ở trạng thái `PENDING`. Chỉ khi hàm `grantPaidOrder` được gọi sau khi thanh toán thành công thì gói mới chuyển sang `ACTIVE` (nếu `startsOn <= today`) hoặc `SCHEDULED` (nếu `startsOn > today`) (`BR01`).
- **Kiểm tra giá niêm yết (`expectedPrice`):** Nếu `expectedPrice` gửi từ client khác với `pack.price` hiện tại trong DB thì trả lỗi `409 PRICE_CHANGED` để giao diện tải lại bảng giá mới.
- **Chống tạo trùng theo `requestId`:** Bảng `Membership` đã có cột `requestId @unique`. Nếu client gửi lại cùng `requestId`, trả về bản ghi đã tạo thay vì tạo dòng thứ hai.
- **Tối đa 01 gói `SCHEDULED`:** Nếu hội viên đã có một gói đang `SCHEDULED`, từ chối tạo thêm gói gia hạn mới với mã lỗi `409 SCHEDULED_LIMIT_REACHED`.
- **Quy tắc tháng lịch (`BR04`):** Dùng hàm tính ngày kết thúc thống nhất với hàm `packageEnd(start, months)` trong `web-client/src/data.ts` (lưu ý trong DB cột `endsBefore` là ngày exclusive, tức là `endDate + 1 ngày`).

**Bảo lưu gói tập (`FreezePeriod`)**
- **Chỉ gói `>= 6 tháng` đang `ACTIVE`:** Nếu gọi bảo lưu cho gói `1 tháng`, `3 tháng`, hoặc gói đang ở trạng thái `PENDING_PAYMENT` / `EXPIRED` / `CANCELLED` ➔ trả lỗi `400 FREEZE_NOT_ELIGIBLE`.
- **Giới hạn số ngày (`7 – 30 ngày`):**
  - `freezeDays < 7` ➔ trả lỗi `400 FREEZE_MIN_7_DAYS` (`"Mỗi đợt bảo lưu tối thiểu 7 ngày."`).
  - `usedFrozenDays + freezeDays > 30` ➔ trả lỗi `400 FREEZE_MAX_30_DAYS` (`"Tổng thời gian bảo lưu tối đa là 30 ngày cho mỗi gói."`).
- **Dịch lùi gói `SCHEDULED` trong cùng 1 transaction:** Khi bảo lưu thành công, bắt buộc dùng `prisma.$transaction` để vừa tạo `FreezePeriod`, vừa cập nhật `status = FROZEN` & `endsBefore` của gói hiện tại, vừa cộng thêm `freezeDays` vào `startsOn` và `endsBefore` của gói `SCHEDULED` kế tiếp (nếu có) và ghi `AuditLog`.

**Chung**
- Lỗi trả đúng mã HTTP chuẩn của dự án: `400` dữ liệu đầu vào không hợp lệ, `403` không đủ quyền, `404` không tìm thấy hội viên/gói tập, `409` xung đột trạng thái hoặc lệch `version` / `expectedPrice`.
- Mọi thao tác làm thay đổi dữ liệu của Admin (`PACKAGE_CREATE`, `PACKAGE_UPDATE`, `MEMBERSHIP_REGISTER`, `MEMBERSHIP_FREEZE`, `MEMBERSHIP_UNFREEZE`) đều phải ghi vào bảng `AuditLog`.

---

## 4. Chỗ giao diện phải sửa khi nối API

- **Web Admin — Màn `PackagePage` (`web-client/src/pages/Payments.tsx`, dòng 54–203):**
  - Giao diện này đã viết sẵn lệnh gọi `GET /api/members/${id}/purchase-options` và `POST /api/members/${id}/memberships`. Bạn chỉ cần đảm bảo DTO trả về từ Backend khớp 100% với `PurchaseOptionsDto` và `PaymentDetailDto` trong `shared/src/index.ts`.
  - Hiển thị thêm nhãn khung giờ (`Toàn thời gian` hoặc `Off-peak 09:00–16:00`) và số buổi PT đi kèm trong bảng thông tin gói.
- **Web Admin — Màn Chi tiết hội viên `MemberDetail` (`web-client/src/pages/Members.tsx`):**
  - Ở khu vực danh sách gói tập của hội viên, thêm nút **"Bảo lưu gói"** (chỉ bật khi gói đang `ACTIVE` và `durationMonths >= 6`) mở hộp thoại nhập `Từ ngày`, `Đến ngày`, `Lý do bảo lưu` (hiển thị số ngày bảo lưu dự kiến và số ngày bảo lưu còn lại trong quỹ 30 ngày).
  - Nếu gói đang `FROZEN`, hiện nút **"Kích hoạt lại gói"**.
- **Web Admin — Quản lý danh mục gói tập (`web-client/src/pages/Packages.tsx`):**
  - Thêm mục điều hướng **"Gói tập"** trên thanh sidebar trong `web-client/src/App.tsx` để Admin xem danh sách gói, thêm gói mới hoặc bật/tắt trạng thái kinh doanh (`isActive`).
- **Mobile App — Màn `02_MY_PACKAGE` (`mobile-client/App.tsx`):**
  - Thay dữ liệu tĩnh bằng dữ liệu thật từ `GET /api/memberships/my`: hiển thị tên gói, mã gói, ngày bắt đầu – ngày kết thúc, khung giờ, số buổi PT còn lại (`ptAvailable`), trạng thái (`ACTIVE` / `FROZEN` / `SCHEDULED` / `EXPIRED`) và nút gửi yêu cầu **Gia hạn** / **Bảo lưu**.

---

## 5. Cách làm

1. Làm trên nhánh `hop` (hoặc `feature/uc05-packages`). Trước khi bắt đầu chạy `git checkout main && git pull origin main`.
2. **Database (`backend/prisma/schema.prisma`):**
   - Bổ sung cột `ptSessionsIncluded Int @default(0)` vào bảng `Package`, cột `ptSessionsSnapshot Int @default(0)` và `ptSessionsRemaining Int @default(0)` vào bảng `Membership`.
   - Thêm bảng `FreezePeriod` (lưu `membershipId`, `startsOn`, `endsBefore`, `days`, `reason`, `status`, `createdById`) và bảng `PTSessionAllocation` (theo `SAD Mục 4.3`).
   - Chạy `npm run db:generate` để cập nhật Prisma Client.
3. **Backend (`backend/src/modules/memberships/` và `packages/`):**
   - Tạo `PackagesModule` (`packages.controller.ts`, `packages.service.ts`) và `MembershipsModule` (`memberships.controller.ts`, `memberships.service.ts`).
   - Đăng ký module vào `backend/src/app.module.ts`. Tham khảo cách viết transaction và trả lỗi chuẩn ở `backend/src/modules/members/members.service.ts`.
4. **Shared (`shared/src/index.ts`):**
   - Bổ sung các interface DTO cho Bảo lưu (`FreezeMembershipRequest`, `FreezePeriodDto`) và Quản lý danh mục gói (`CreatePackageRequest`, `UpdatePackageRequest`).

---

## 6. Khi nào tính là xong

Một chức năng chỉ được ghi 🟢 khi **bấm thử được trên cả Web Admin và Mobile App với dữ liệu thật trên PostgreSQL**:

1. Không còn màn hình nào của `UC05` dùng dữ liệu giả cố định. Mọi thao tác xem danh mục, đăng ký gói, gia hạn nối tiếp, bảo lưu đều đi qua API thật.
2. Chạy Backend (`npm run dev:api`), Web (`npm run dev:web`) và Mobile (`npm run dev:mobile`). Đăng nhập `admin@fithub.vn` trên Web và `hoangnam@example.com` (`HV002`) trên Mobile.
3. Bấm thử đầy đủ cả luồng đúng lẫn luồng vi phạm quy định ở mục 3:
   - Đăng ký gói mới cho `HV001` (`minhanh@example.com`) ➔ tạo ra đơn `PENDING_PAYMENT`.
   - Gia hạn thêm gói `GYM06` cho `HV002` (đang có gói `DK0000` `ACTIVE` đến `01/02/2027`) ➔ hệ thống tự gợi ý ngày bắt đầu nối tiếp `01/02/2027`.
   - Thử bảo lưu gói 3 tháng (`GYM03`) ➔ hệ thống báo lỗi không đủ điều kiện (`< 6 tháng`).
   - Bảo lưu gói 6 tháng (`GYM06`) với 5 ngày ➔ báo lỗi tối thiểu 7 ngày; bảo lưu 10 ngày ➔ thành công, gói chuyển sang `FROZEN`, hạn gói tự động cộng thêm 10 ngày, gói `SCHEDULED` phía sau (nếu có) tự dịch lùi 10 ngày.
4. Tắt trình duyệt / tải lại trang (F5) và mở lại Mobile App vẫn thấy đúng trạng thái và thời hạn mới trong database.
5. Chạy `npm run typecheck`, `npm run build` và `npm test` tại thư mục `src/` đều pass 100% không lỗi.

---

## 7. Phụ thuộc và dữ liệu để thử

**Bạn không phải chờ ai.** Ngược lại, **Quang (`UC15`, `UC08`) và Trí (`UC16`) đang chờ bạn**:
- Quang cần endpoint `POST /api/members/:id/memberships` tạo sẵn đơn `Payment (PENDING)` và hàm `grantPaidOrder` để hoàn tất luồng thu tiền `UC15`.
- Quang cần hàm `holdPTSession` / `consumePTSession` / `refundPTSession` để làm luồng đặt/hủy lịch PT `UC08`.
- Nên hoàn thành **PKG-02, PKG-03 và PKG-06** trước tiên để Quang ghép code thanh toán.

**Dữ liệu có sẵn trong database (`backend/prisma/seed.ts`):**

| Đối tượng | Dữ liệu mẫu sẵn có | Ghi chú dùng để thử |
| :--- | :--- | :--- |
| **Gói tập (`Package`)** | `GYM01` (1 tháng - 500k), `GYM03` (3 tháng - 1.35M), `GYM06` (6 tháng - 2.4M), `GYM12` (12 tháng - 4.5M) | Dùng ngay cho PKG-01, PKG-02, PKG-03 |
| **Hội viên chưa có gói** | `HV001` — Nguyễn Minh Anh (`minhanh@example.com`, trạng thái `ACTIVE`) | Dùng để thử **Đăng ký gói mới** |
| **Hội viên đang có gói `ACTIVE`** | `HV002` — Trần Hoàng Nam (`hoangnam@example.com`), đang có gói `DK0000` (`GYM03`, `2026-11-01` -> `2027-02-01`) | Dùng để thử **Gia hạn nối tiếp (`SCHEDULED`)** |
| **Hội viên gói hết hạn** | `HV004` (`expired@example.com`), gói `DK_EXPIRED` (`EXPIRED`) | Dùng để thử **Đăng ký lại sau khi hết hạn** |
| **Hội viên chưa xác minh / bị khóa** | `HV003` (`PENDING_VERIFY`), `HV005` (`LOCKED`) | Dùng để thử **Chặn đăng ký gói khi tài khoản không hợp lệ (`BR01`)** |

---

## 8. Code ở đâu

Mỗi chức năng đi qua 4 chỗ, làm theo thứ tự từ trái sang phải trong bảng dưới:

| Chỗ | Thư mục / File | Ghi chú |
| :--- | :--- | :--- |
| **Shared Contracts** | `src/shared/src/index.ts` | Đã có sẵn `PackageDto`, `PurchaseOptionsDto`, `RegisterMembershipRequest`. Thêm DTO cho Bảo lưu & Quản lý gói |
| **Backend** | `src/backend/src/modules/memberships/` *(mới)*<br>`src/backend/src/modules/packages/` *(mới)* | Gồm `.module.ts`, `.controller.ts`, `.service.ts`. Đăng ký vào `src/backend/src/app.module.ts` |
| **Web Client** | `src/web-client/src/pages/Payments.tsx` (`PackagePage`)<br>`src/web-client/src/pages/Members.tsx` (`MemberDetail`)<br>`src/web-client/src/pages/Packages.tsx` *(mới)* | `PackagePage` đã có sẵn form, chỉ cần nối API thật; thêm modal Bảo lưu vào `MemberDetail` |
| **Mobile Client** | `src/mobile-client/App.tsx` (`02_MY_PACKAGE`)<br>`src/mobile-client/src/api.ts` | Mở rộng hàm `refreshMyMembership` trong `src/api.ts` và hiển thị chi tiết gói + bảo lưu trên `02_MY_PACKAGE` |

| Thẻ | Shared (`shared/src/index.ts`) | Backend (`backend/src/modules/`) | Web (`web-client/src/`) | Mobile (`mobile-client/`) |
| :--- | :--- | :--- | :--- | :--- |
| **PKG-01** | `PackageDto`, `CreatePackageRequest` *(mới)* | `packages/packages.controller.ts`, `packages.service.ts` *(mới)* | `pages/Packages.tsx` *(mới)*, `App.tsx` | — |
| **PKG-02** | `PurchaseOptionsDto` (đã có) | `memberships/memberships.controller.ts` (`GET members/:id/purchase-options`) | `pages/Payments.tsx` (`PackagePage` - đã có) | — |
| **PKG-03** | `RegisterMembershipRequest` (đã có) | `memberships/memberships.service.ts` (`registerMembership`) | `pages/Payments.tsx` (`PackagePage` - đã có) | `App.tsx` (`02_MY_PACKAGE`) |
| **PKG-04** | `FreezeMembershipRequest`, `FreezePeriodDto` *(mới)* | `memberships/memberships.service.ts` (`freezePackage`, `unfreezePackage`) | `pages/Members.tsx` (`MemberDetail` - thêm modal Bảo lưu) | `App.tsx` (`02_MY_PACKAGE`) |
| **PKG-05** | Mở rộng `MyMembershipDto` | `members/members.controller.ts` hoặc `memberships.controller.ts` (`GET memberships/my`) | — | `src/api.ts`, `App.tsx` (`02_MY_PACKAGE`) |
| **PKG-06** | — | `memberships/memberships.service.ts` (`grantPaidOrder`, `checkGymAccess`, `holdPTSession`, `consumePTSession`, `refundPTSession`) | — | — |
