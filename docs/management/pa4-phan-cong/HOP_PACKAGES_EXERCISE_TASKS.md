# Phân công cho Trịnh Văn Hợp (`24120320`): Gói tập hội viên (`UC05`) & Thiết bị phòng tập (`UC10`)

Bạn phụ trách mọi việc liên quan tới **danh mục gói tập, đăng ký mới, gia hạn nối tiếp (`SCHEDULED`), bảo lưu gói tập (`FreezePeriod`), quản lý quỹ buổi PT (`UC05 - SAD 4.3`)** và **quản lý vòng đời thiết bị phòng tập, tem QR tĩnh, nghiệm thu bảo trì (`UC10 - SAD 4.7`)**.

- **Tài khoản thử:**
  - **Web Admin (`http://localhost:5173`):** `admin@fithub.vn` (vai trò `ADMIN`).
  - **Mobile App (Expo):** `minhanh@example.com` (`HV001`), `hoangnam@example.com` (`HV002` — đang có gói `DK0000` `ACTIVE`), `expired@example.com` (`HV004` — gói `DK_EXPIRED`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Màn đăng ký gói `PackagePage` (`web-client/src/pages/Payments.tsx`) và màn xem gói `02_MY_PACKAGE` (`mobile-client/App.tsx`) đã có sẵn khung giao diện. Việc của bạn là viết đầy đủ API Backend cho `UC05` & `UC10`, nối dữ liệu thật vào các màn hình đã có, đồng thời tạo thêm màn **Quản lý thiết bị (`pages/Equipments.tsx`)** và **Bảo lưu gói tập**.

---

## Danh sách 2 Task trên Jira của Trịnh Văn Hợp (Mỗi UC là 1 Task)

### Task 1: `UC05` — Quản lý gói tập của hội viên
- **Tên task**: `[UC05 - SAD 4.3] Quản lý gói tập của hội viên (Danh mục gói, Đăng ký mới, Gia hạn SCHEDULED & Bảo lưu FreezePeriod)`
- **Description**: Hiện thực phân hệ quản lý gói tập của hội viên theo `SAD Mục 4.3` và `UCSpec 3.2.2 (UC05)`. Quản lý danh mục gói tập (`PackageDefinition`: Thời gian `1/3/6/12 tháng`, Lượt PT `10/20 buổi`, Khung giờ `REGULAR`/`OFF_PEAK`); đăng ký gói mới và gia hạn nối tiếp tối đa 01 gói `SCHEDULED` theo quy tắc tháng lịch (`BR04`) kèm lưu `Snapshot` quyền lợi (`BR06`); bảo lưu gói tập (`FreezePeriod` chỉ áp dụng cho gói `>= 6 tháng`, mỗi đợt `>= 7 ngày`, tổng tích lũy `<= 30 ngày`, tự động cộng bù ngày kết thúc và dịch lùi gói `SCHEDULED` kế tiếp - `BR02, BR03`); cung cấp các hàm nội bộ `grantPaidOrder`, `checkGymAccess`, `holdPTSession`, `consumePTSession`, `refundPTSession` cho các module Thanh toán (`4.4`), Đặt lịch PT (`4.5`) và Check-in (`4.6`).
- **File md đi kèm**: [UC05_HOP_QUAN_LY_GOI_TAP.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC05_HOP_QUAN_LY_GOI_TAP.md)
- **Ước lượng**: `8 SP (~16 giờ)`

---

### Task 2: `UC10` — Quản lý thiết bị phòng tập
- **Tên task**: `[UC10 - SAD 4.7] Quản lý thiết bị phòng tập (Mã bất biến EQ-<NHÓM>-<STT>, QR tĩnh, Báo hỏng & Nghiệm thu bảo trì)`
- **Description**: Hiện thực phân hệ quản lý thiết bị phòng tập theo `SAD Mục 4.7` và `UCSpec 3.4.1 (UC10)`. Tự động sinh mã định danh thiết bị duy nhất và bất biến `EQ-<NHÓM>-<STT>` (ví dụ `EQ-CARDIO-001`) kèm `qrCodePayload` tĩnh ở trạng thái `OPERATIONAL` (`BR01`); ghi nhận sự cố hỏng hóc chuyển máy sang `OUT_OF_ORDER` (tối đa 01 sự cố `OPEN` mỗi máy); nghiệm thu bảo trì có ghi chú xử lý bắt buộc (`RESOLVED` -> `OPERATIONAL` hoặc thanh lý `RETIRED` không thể khôi phục - `BR02, BR04`); lưu đầy đủ sổ lịch sử vòng đời thiết bị (`EquipmentHistory` - `BR03`).
- **File md đi kèm**: [UC10_HOP_QUAN_LY_THIET_BI.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC10_HOP_QUAN_LY_THIET_BI.md)
- **Ước lượng**: `5 SP (~10 giờ)`

---

## 1. Nghiệp vụ chi tiết (`UC05` & `UC10`)

**a. Danh mục gói tập (`PackageDefinition` — Admin làm).**
- Quản lý 3 nhóm gói tập (`BR05`):
  - **Gói Thời gian:** `1 tháng`, `3 tháng`, `6 tháng`, `12 tháng`.
  - **Gói Lượt PT 1-1:** `10 buổi`, `20 buổi` (`ptSessionsIncluded`).
  - **Gói Khung giờ:** Toàn thời gian (`REGULAR` / `FULL_TIME`) và Off-peak (`OFF_PEAK`: chỉ check-in trong khung `09:00 <= scanTime < 16:00`).
- Thêm mới, sửa giá/quyền lợi, hoặc đánh dấu ngừng kinh doanh (`isActive = false`). Gói đã ngừng kinh doanh không chọn được khi đăng ký mới, nhưng các gói hội viên đã mua trước đó vẫn giữ nguyên quyền lợi theo `Snapshot` (`BR06`).

**b. Đăng ký mới & Gia hạn nối tiếp (`MemberPackage` / `Membership`).**

```text
Đăng ký mới (chưa có gói ACTIVE):
  Lập đơn đăng ký ──► PENDING_PAYMENT ──(Thanh toán UC15 thành công)──► ACTIVE
                      (startsOn = ngày chọn >= hôm nay)

Gia hạn sớm (khi đang có gói ACTIVE còn hạn):
  Lập đơn gia hạn ──► PENDING_PAYMENT ──(Thanh toán UC15 thành công)──► SCHEDULED
                      (startsOn = currentEndDate + 1 ngày)             ──(Đến ngày startsOn)──► ACTIVE
```

1. **Điều kiện hội viên (`BR01`):** Chỉ tài khoản `ACTIVE` (đã xác minh OTP) mới được đăng ký/gia hạn gói tập.
2. **Quy tắc tháng lịch (`BR04`):**
   - `01/11/2026 + 1 tháng` ➔ kết thúc hết ngày `30/11/2026` (cột `endsBefore` lưu exclusive `2026-12-01`).
   - Nếu ngày bắt đầu rơi vào cuối tháng không có ngày tương ứng (vd `31/01/2027 + 1 tháng`) ➔ lấy ngày cuối tháng đích (`27/02/2027`).
3. **Giới hạn gói `SCHEDULED`:** Mỗi hội viên tại một thời điểm chỉ có tối đa **01 gói gia hạn `SCHEDULED`** chờ kích hoạt nối tiếp.

**c. Bảo lưu gói tập (`FreezePeriod`).**

```text
Gói ACTIVE (>= 6 tháng) ──(Duyệt bảo lưu từ freezeStart đến freezeEnd)──► FROZEN
                        ──(Cộng bù freezeDays vào endsBefore của gói hiện tại)
                        ──(Nếu có gói SCHEDULED kế tiếp: dịch lùi startsOn & endsBefore thêm freezeDays)
                        ──(Hết hạn bảo lưu hoặc kích hoạt lại)──► ACTIVE
```

- Chỉ gói thời gian **từ 6 tháng trở lên** đang `ACTIVE` mới được bảo lưu; mỗi đợt tối thiểu **7 ngày**, tổng tích lũy tối đa **30 ngày** (`BR02`).
- Khi đang `FROZEN`: chặn check-in phòng tập (`UC03`) và tạm dừng gửi thông báo nhắc hạn gói (`UC16`).

**d. Quản lý quỹ buổi PT (`PTSessionAllocation`) & Hàm nội bộ.**
- Cung cấp các hàm trong `MembershipsService` để các module khác gọi trong cùng transaction:
  - `grantPaidOrder(membershipId, tx)` cho `UC15` (Quang).
  - `checkGymAccess(memberId, scanTime)` cho `UC03` (Quyền).
  - `holdPTSession`, `consumePTSession`, `refundPTSession(..., grantCompensation)` cho `UC08` (Quang).

**e. Quản lý thiết bị phòng tập (`UC10 — SAD 4.7`).**

```text
Nhập máy mới ──► OPERATIONAL (Mã bất biến EQ-<NHÓM>-<STT> + Tem QR tĩnh)
                    │
                    ├──(Báo hỏng / Tạo sự cố OPEN)──► OUT_OF_ORDER (Đang hỏng / Bảo trì)
                    │                                     │
                    │   ◄──(Nghiệm thu: RESOLVED)─────────┤
                    │                                     └──(Không thể sửa: Thanh lý)──► RETIRED
                    │
                    └──(Thanh lý trực tiếp)─────────────────────────────────────────────► RETIRED (Khóa vĩnh viễn)
```

- Tự động sinh mã định danh bất biến **`EQ-<NHÓM>-<STT>`** (`EQ-CARDIO-001`, `EQ-STRENGTH-001`...) kèm `qrCodePayload` tĩnh (`BR01`).
- Mỗi thiết bị tại một thời điểm chỉ có tối đa **01 sự cố `OPEN`**.
- Nghiệm thu bảo trì bắt buộc nhập ghi chú xử lý (`resolutionNote`) trước khi chuyển máy về `OPERATIONAL` hoặc `RETIRED` (`BR02`).
- Máy đã chuyển sang **`RETIRED`** là trạng thái cuối, không thể khôi phục (`BR04`). Mọi thay đổi đều ghi vào `EquipmentHistory` (`BR03`).

---

## 2. Thẻ chức năng (11 thẻ)

| Mã | Chức năng | Màn hình (Web / Mobile) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **PKG-01** | Danh mục gói tập (`PackageDefinition`) | Web: `pages/Packages.tsx` *(mới)* | Bảng `Package` (4 gói seed) | `GET /api/packages`, `POST /api/packages`, `PATCH /api/packages/:id` | `ADMIN` |
| **PKG-02** | Tùy chọn mua & Gợi ý ngày nối tiếp | Web: `PackagePage` (`pages/Payments.tsx`) | Gọi `GET /api/members/:id/purchase-options` | Viết `GET /api/members/:id/purchase-options` trả về gói đang mở bán + `suggestedStartsOn` + `pendingPayments` | `ADMIN` |
| **PKG-03** | Đăng ký mới & Gia hạn nối tiếp (`SCHEDULED`) | Web: `PackagePage` (`pages/Payments.tsx`)<br>Mobile: `02_MY_PACKAGE` | Gọi `POST /api/members/:id/memberships` | Viết `POST /api/members/:id/memberships` & `POST /api/memberships/register`: áp dụng quy tắc tháng lịch, tạo `Membership (PENDING_PAYMENT)` + `Payment (PENDING)` | `ADMIN` / `MEMBER` |
| **PKG-04** | Bảo lưu gói tập (`FreezePeriod`) & Mở lại gói | Web: `pages/Members.tsx` (`MemberDetail`)<br>Mobile: `02_MY_PACKAGE` | Chưa có | `POST /api/memberships/:id/freeze` & `unfreeze`: kiểm tra gói `>= 6m`, `7–30 ngày`, cộng bù `endsBefore` và dịch lùi gói `SCHEDULED` kế tiếp | `ADMIN` / `MEMBER` |
| **PKG-05** | Xem gói tập & Quỹ buổi PT trên Mobile | Mobile: `02_MY_PACKAGE` (`App.tsx`) | `GET /api/memberships/my` | Mở rộng `GET /api/memberships/my` trả về gói `ACTIVE`/`FROZEN`, gói `SCHEDULED`, `ptAvailable`, `frozenDaysUsed` | `MEMBER` |
| **PKG-06** | Hàm nội bộ cấp quyền lợi & Quỹ buổi PT | Backend `MembershipsService` | Chưa có | Viết `grantPaidOrder`, `checkGymAccess`, `holdPTSession`, `consumePTSession`, `refundPTSession` | Internal |
| **EQP-01** | Danh sách, Bộ lọc & Thống kê thiết bị | Web: `pages/Equipments.tsx` *(mới)* | Chưa có | `GET /api/equipments` (tìm theo mã/tên, lọc theo nhóm, khu vực, trạng thái + đếm tổng quan) | `ADMIN` |
| **EQP-02** | Thêm thiết bị mới & Sinh mã `EQ-<NHÓM>-<STT>` + Tem QR | Web: `pages/Equipments.tsx` *(mới)* | Chưa có | `POST /api/equipments`: sinh mã `EQ-...` bất biến + `qrCodePayload`, khởi tạo `OPERATIONAL`, ghi `EquipmentHistory` | `ADMIN` |
| **EQP-03** | Sửa thông tin & Báo hỏng thiết bị (`OUT_OF_ORDER`) | Web: `pages/Equipments.tsx` *(mới)* | Chưa có | `PATCH /api/equipments/:id` và `POST /api/equipments/:id/incidents` (tạo sự cố `OPEN` + chuyển `OUT_OF_ORDER`) | `ADMIN` |
| **EQP-04** | Nghiệm thu bảo trì (`RESOLVED` ➔ `OPERATIONAL` / `RETIRED`) | Web: `pages/Equipments.tsx` *(mới)* | Chưa có | `POST /api/equipments/:id/resolve-maintenance` (bắt buộc `resolutionNote`, đóng sự cố `OPEN`, ghi lịch sử) | `ADMIN` |
| **EQP-05** | Xem sổ lịch sử (`EquipmentHistory`) & Thanh lý (`RETIRED`) | Web: `pages/Equipments.tsx` *(mới)* | Chưa có | `GET /api/equipments/:id` và `POST /api/equipments/:id/retire` (khóa vĩnh viễn máy đã thanh lý) | `ADMIN` |

---

## 3. Quy định phải làm đúng

- **Không kích hoạt gói tập khi chưa thanh toán (`BR01 - UC05`):** Tạo đơn đăng ký luôn ở trạng thái `PENDING_PAYMENT`. Chỉ chuyển sang `ACTIVE` / `SCHEDULED` thông qua hàm `grantPaidOrder`.
- **Bảo lưu gói tập (`BR02, BR03 - UC05`):** Chỉ gói `>= 6 tháng` đang `ACTIVE`; mỗi đợt `>= 7 ngày`, tổng tích lũy `<= 30 ngày`. Khi bảo lưu phải dịch lùi cả gói `SCHEDULED` nối tiếp phía sau trong cùng 1 transaction.
- **Mã thiết bị bất biến (`BR01 - UC10`):** Định dạng `EQ-<NHÓM>-<STT>`, không cho phép sửa sau khi tạo.
- **Vòng đời thiết bị (`BR02, BR03, BR04 - UC10`):** Tối đa 01 sự cố `OPEN` mỗi máy; nghiệm thu bảo trì bắt buộc có `resolutionNote`; thiết bị đã `RETIRED` không thể chuyển ngược về trạng thái khác; mọi thay đổi đều ghi `EquipmentHistory` và `AuditLog`.
- **Mã lỗi HTTP chuẩn:** `400` dữ liệu sai, `403` không đủ quyền, `404` không tìm thấy, `409` xung đột trạng thái / lệch giá / máy đã thanh lý.

---

## 4. Chỗ giao diện phải sửa khi nối API

1. **`web-client/src/pages/Payments.tsx` (`PackagePage`):** Đã gọi sẵn `/api/members/:id/purchase-options` và `POST /api/members/:id/memberships`, cần nối với Backend vừa viết và hiển thị thêm khung giờ (`REGULAR` / `OFF_PEAK`) + số buổi PT.
2. **`web-client/src/pages/Members.tsx` (`MemberDetail`):** Thêm nút & modal **Bảo lưu gói tập** / **Kích hoạt lại gói** cho các gói đang `ACTIVE` (`>= 6 tháng`) hoặc `FROZEN`.
3. **`web-client/src/pages/Packages.tsx` *(mới)* & `web-client/src/pages/Equipments.tsx` *(mới)*:** Tạo mới và gắn vào menu điều hướng trong `web-client/src/App.tsx`.
4. **`mobile-client/App.tsx` (`02_MY_PACKAGE`):** Nối dữ liệu thật từ `GET /api/memberships/my`, hiển thị hạn gói, quỹ buổi PT, số ngày bảo lưu đã dùng và nút gửi yêu cầu Gia hạn / Bảo lưu.

---

## 5. Cách làm

1. Làm trên nhánh `hop`. Trước mỗi chức năng chạy `git pull origin main`.
2. Cập nhật `backend/prisma/schema.prisma` (thêm `FreezePeriod`, `PTSessionAllocation`, `Equipment`, `EquipmentIncident`, `EquipmentHistory`) và `backend/prisma/seed.ts`, sau đó chạy `npm run db:generate`.
3. Viết các module Backend tại `backend/src/modules/packages/`, `backend/src/modules/memberships/` và `backend/src/modules/equipments/`, đăng ký vào `backend/src/app.module.ts`.
4. Nối giao diện Web (`web-client`) và Mobile (`mobile-client`), kiểm tra bằng `npm run typecheck`, `npm run build` và `npm test`.

---

## 6. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên giao diện với dữ liệu thật trong PostgreSQL** (xem chi tiết từng bước bấm thử trong [UC05_HOP_QUAN_LY_GOI_TAP.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC05_HOP_QUAN_LY_GOI_TAP.md) và [UC10_HOP_QUAN_LY_THIET_BI.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC10_HOP_QUAN_LY_THIET_BI.md)).
