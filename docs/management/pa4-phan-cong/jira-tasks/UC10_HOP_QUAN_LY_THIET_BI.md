# Phân công cho Trịnh Văn Hợp (`24120320`): UC10 — Quản lý thiết bị phòng tập (`SAD 4.7` & `UCSpec 3.4.1`)

Bạn phụ trách mọi việc liên quan tới **danh mục thiết bị phòng tập (`Equipment`)**, **sinh mã định danh bất biến `EQ-<NHÓM>-<STT>` kèm tem QR tĩnh**, **ghi nhận sự cố hỏng hóc (`EquipmentIncident`)**, **nghiệm thu bảo trì** và **lịch sử vòng đời thiết bị (`EquipmentHistory`)**.

- **Tài khoản thử:**
  - **Web Admin (`http://localhost:5173`):** `admin@fithub.vn` (vai trò `ADMIN`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện:** Tạo trang quản lý thiết bị mới `src/web-client/src/pages/Equipments.tsx` theo đúng bộ component chuẩn của dự án (`PageHeading`, `Notice`, `Empty`, `InfoRows`, `panel`, `table-scroll` trong `web-client/src/components.tsx`) và thêm mục **"Thiết bị"** vào thanh điều hướng bên trái trong `src/web-client/src/App.tsx`.

---

## 1. Nghiệp vụ

**a. Thêm mới thiết bị & Sinh mã định danh bất biến (`BR01`).**
1. Khi Admin nhập thiết bị mới vào phòng tập (gồm: Tên máy, Nhóm thiết bị, Khu vực đặt máy, Ngày mua, Hạn bảo hành, Ghi chú):
   - Hệ thống tự động sinh **mã định danh duy nhất và bất biến** theo định dạng: **`EQ-<NHÓM>-<STT>`** (3 chữ số tự tăng theo từng nhóm):
     - Nhóm Cardio (`CARDIO`) ➔ `EQ-CARDIO-001`, `EQ-CARDIO-002`...
     - Nhóm Máy khối / Sức mạnh (`STRENGTH`) ➔ `EQ-STRENGTH-001`, `EQ-STRENGTH-002`...
     - Nhóm Tạ rời (`FREE_WEIGHT`) ➔ `EQ-FREE_WEIGHT-001`...
     - Nhóm Phụ kiện / Đa năng (`FUNCTIONAL`) ➔ `EQ-FUNCTIONAL-001`...
   - Tự động sinh chuỗi **`qrCodePayload` tĩnh** gắn liền với `equipmentCode` (ví dụ `FITHUB://EQUIPMENT/EQ-CARDIO-001`) để in tem dán lên thân máy.
   - Thiết bị mới luôn khởi tạo ở trạng thái **`OPERATIONAL`** (Đang hoạt động tốt) và tự động ghi dòng đầu tiên vào sổ lịch sử `EquipmentHistory` (`action = CREATED`).
2. **Mã thiết bị (`equipmentCode`) là bất biến:** Sau khi đã tạo, Admin chỉ được sửa tên hiển thị, khu vực đặt máy, hạn bảo hành hoặc ghi chú; **không được phép sửa `equipmentCode` hoặc `qrCodePayload`**.

**b. Vòng đời trạng thái thiết bị (`OPERATIONAL` ➔ `OUT_OF_ORDER` ➔ `RETIRED`).**

```text
Nhập máy mới ──► OPERATIONAL (Hoạt động tốt)
                    │
                    ├──(Báo hỏng / Ghi nhận sự cố OPEN)──► OUT_OF_ORDER (Đang hỏng / Bảo trì)
                    │                                          │
                    │   ◄──(Nghiệm thu bảo trì: RESOLVED)──────┤
                    │                                          └──(Không thể sửa chữa: Thanh lý)──► RETIRED
                    │
                    └──(Thanh lý / Ngưng sử dụng vĩnh viễn)───────────────────────────────────────► RETIRED (Khóa vĩnh viễn)
```

**c. Ghi nhận sự cố thiết bị (`EquipmentIncident`).**
- Khi phát hiện máy hỏng, Admin (hoặc hệ thống từ báo cáo sự cố) tạo phiếu sự cố cho thiết bị đang `OPERATIONAL`:
  - Nhập mô tả lỗi (`description`) và mức độ nghiêm trọng (`severity`: `LOW` / `MEDIUM` / `HIGH`).
  - Trong **1 transaction**: tạo bản ghi `EquipmentIncident` ở trạng thái **`OPEN`**, đồng thời chuyển trạng thái thiết bị sang **`OUT_OF_ORDER`** và ghi `EquipmentHistory`.
  - **Ràng buộc duy nhất:** Mỗi thiết bị tại một thời điểm **chỉ được có tối đa 01 sự cố đang mở (`OPEN`)**. Nếu máy đang `OUT_OF_ORDER` (đã có sự cố `OPEN`), không tạo chồng phiếu sự cố mới mà gộp/cập nhật vào phiếu đang mở.

**d. Nghiệm thu bảo trì & Thanh lý thiết bị (`BR02`, `BR03`, `BR04`).**
1. **Nghiệm thu sau sửa chữa (`resolveMaintenance`):**
   - Chỉ thực hiện trên thiết bị đang ở trạng thái **`OUT_OF_ORDER`**.
   - Bắt buộc nhập **Ghi chú nghiệm thu / Kết quả xử lý (`resolutionNote`)** và chọn trạng thái đích:
     - **Đã sửa xong (`OPERATIONAL`):** Đóng phiếu sự cố `OPEN` hiện tại sang **`RESOLVED`** (lưu `resolvedAt`, `resolvedBy`, `resolutionNote`), chuyển thiết bị về **`OPERATIONAL`** và ghi `EquipmentHistory`.
     - **Hỏng nặng không thể phục hồi (`RETIRED`):** Đóng phiếu sự cố sang `RESOLVED`, chuyển thiết bị sang **`RETIRED`** (Ngưng sử dụng vĩnh viễn) và ghi `EquipmentHistory`.
2. **Thanh lý trực tiếp (`retireEquipment`):**
   - Thiết bị đã chuyển sang trạng thái **`RETIRED`** là trạng thái kết thúc vòng đời (**Terminal State**): chỉ được xem lịch sử, **tuyệt đối không thể chuyển ngược lại** sang `OPERATIONAL` hay `OUT_OF_ORDER` (`BR04`).

**e. Tổng quan thiết bị phòng tập.**
Hiển thị nhanh 4 thẻ thống kê ở đầu trang Thiết bị:
- Tổng số thiết bị trong phòng tập;
- Số máy đang hoạt động tốt (`OPERATIONAL`);
- Số máy đang hỏng / chờ bảo trì (`OUT_OF_ORDER`);
- Số máy đã thanh lý / ngưng sử dụng (`RETIRED`).

---

## 2. Thẻ chức năng (5 thẻ)

Giao diện nằm ở `src/web-client/src/pages/Equipments.tsx`.

| Mã | Chức năng | Màn hình (Web Admin) | Hiện lấy từ | Việc cần làm | Quyền API |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **EQP-01** | Danh sách & Bộ lọc thiết bị + Thống kê tổng quan | `pages/Equipments.tsx` (Bảng danh sách + 4 ô thống kê) | Chưa có | API `GET /api/equipments` hỗ trợ tìm theo tên/mã `EQ-...`, lọc theo nhóm máy (`category`), khu vực (`zone`), trạng thái (`OPERATIONAL` / `OUT_OF_ORDER` / `RETIRED`) và trả kèm số lượng tổng quan | `ADMIN` |
| **EQP-02** | Thêm thiết bị mới & Sinh mã `EQ-<NHÓM>-<STT>` + Tem QR tĩnh | `pages/Equipments.tsx` (Form / Modal Thêm thiết bị + Xem tem QR) | Chưa có | API `POST /api/equipments`: tự động sinh `equipmentCode` (`EQ-CARDIO-001`...) và `qrCodePayload`, khởi tạo `OPERATIONAL`, ghi `EquipmentHistory` và `AuditLog` | `ADMIN` |
| **EQP-03** | Cập nhật thông tin & Báo hỏng thiết bị (`OUT_OF_ORDER`) | `pages/Equipments.tsx` (Chi tiết thiết bị / Modal Báo hỏng) | Chưa có | API `PATCH /api/equipments/:id` (sửa tên, khu vực, bảo hành) và `POST /api/equipments/:id/incidents` (tạo sự cố `OPEN` + chuyển máy sang `OUT_OF_ORDER` trong 1 transaction) | `ADMIN` |
| **EQP-04** | Nghiệm thu bảo trì (`RESOLVED` ➔ `OPERATIONAL` / `RETIRED`) | `pages/Equipments.tsx` (Modal Nghiệm thu bảo trì) | Chưa có | API `POST /api/equipments/:id/resolve-maintenance`: bắt buộc nhập `resolutionNote`, đóng sự cố `OPEN` sang `RESOLVED`, cập nhật trạng thái máy và ghi `EquipmentHistory` | `ADMIN` |
| **EQP-05** | Xem sổ lịch sử thiết bị (`EquipmentHistory`) & Thanh lý (`RETIRED`) | `pages/Equipments.tsx` (Bảng lịch sử trạng thái & sự cố của máy) | Chưa có | API `GET /api/equipments/:id` trả về chi tiết máy + sự cố đang `OPEN` + danh sách `EquipmentHistory` sắp xếp mới nhất trước | `ADMIN` |

---

## 3. Quy định phải làm đúng

**Mã định danh và Trạng thái thiết bị**
- **Mã `equipmentCode` đúng chuẩn `EQ-<NHÓM>-<STT>` và không trùng (`BR01`):** Nhóm máy chỉ nhận một trong các giá trị chuẩn (`CARDIO`, `STRENGTH`, `FREE_WEIGHT`, `FUNCTIONAL`). Số thứ tự `STT` được đệm 3 chữ số (`001`, `002`...).
- **Không sửa thẳng cột `status` qua API cập nhật thông tin chung (`PATCH /api/equipments/:id`).** Mọi thay đổi trạng thái thiết bị bắt buộc phải đi qua các hành động nghiệp vụ rõ ràng:
  - Báo hỏng (`POST /api/equipments/:id/incidents`) ➔ chuyển `OPERATIONAL` sang `OUT_OF_ORDER`.
  - Nghiệm thu bảo trì (`POST /api/equipments/:id/resolve-maintenance`) ➔ chuyển `OUT_OF_ORDER` sang `OPERATIONAL` hoặc `RETIRED`.
  - Thanh lý (`POST /api/equipments/:id/retire`) ➔ chuyển sang `RETIRED`.
- **Chặn thao tác trên thiết bị đã `RETIRED` (`BR04`):** Nếu thiết bị đang ở trạng thái `RETIRED`, mọi yêu cầu sửa thông tin, báo hỏng hoặc nghiệm thu bảo trì đều phải bị từ chối với mã lỗi `409 EQUIPMENT_RETIRED` (`"Thiết bị đã ngưng sử dụng vĩnh viễn, không thể thay đổi trạng thái."`).
- **Tối đa 01 sự cố `OPEN` trên mỗi thiết bị:** Nếu máy đang `OUT_OF_ORDER` và đã có sự cố `OPEN`, gọi báo hỏng thêm lần nữa sẽ trả lỗi `409 INCIDENT_ALREADY_OPEN`.

**Nghiệm thu bảo trì và Lịch sử (`BR02`, `BR03`)**
- **Bắt buộc có ghi chú nghiệm thu (`resolutionNote`):** Không cho phép chuyển máy từ `OUT_OF_ORDER` về `OPERATIONAL` nếu để trống `resolutionNote` (trả lỗi `400 RESOLUTION_NOTE_REQUIRED`).
- **Ghi sổ lịch sử (`EquipmentHistory`) trong cùng transaction:** Mỗi lần thêm máy, báo hỏng, nghiệm thu bảo trì hoặc thanh lý đều phải tự động tạo 1 bản ghi trong bảng `EquipmentHistory` (lưu `equipmentId`, `fromStatus`, `toStatus`, `note`, `actorId`, `createdAt`) và `AuditLog`.

**Chung**
- Lỗi trả đúng mã HTTP: `400` thiếu/sai dữ liệu đầu vào, `403` không phải Admin, `404` không tìm thấy thiết bị, `409` vi phạm vòng đời trạng thái (`EQUIPMENT_RETIRED`, `INCIDENT_ALREADY_OPEN`, `INVALID_STATUS_TRANSITION`).

---

## 4. Chỗ giao diện phải sửa khi nối API

- **Thanh điều hướng `web-client/src/App.tsx` (dòng 208–226):**
  - Thêm `<NavLink to="/equipments">` (dùng icon `Dumbbell` hoặc `Wrench` từ `lucide-react`) vào nhóm **"ĐIỀU HƯỚNG QUẢN TRỊ"**.
  - Đăng ký `<Route path="equipments" element={<EquipmentsPage />} />` và `<Route path="equipments/:id" element={<EquipmentDetailPage />} />` trong `<Routes>`.
- **Trang Thiết bị `web-client/src/pages/Equipments.tsx` *(tạo mới)*:**
  - Dùng lại các component có sẵn trong `web-client/src/components.tsx` (`PageHeading`, `Notice`, `Empty`, `FieldError`) để đồng nhất 100% giao diện với trang `Members.tsx` và `Payments.tsx`.
  - Hiển thị nhãn màu trạng thái rõ ràng: `OPERATIONAL` (Đang hoạt động), `OUT_OF_ORDER` (Đang bảo trì), `RETIRED` (Ngưng sử dụng).
  - Trong trang chi tiết thiết bị, hiển thị khung **Tem QR tĩnh** (gồm mã `EQ-...`, tên máy, khu vực và mã QR/chuỗi payload) kèm nút **"In tem QR"** (`window.print()`).

---

## 5. Cách làm

1. Làm trên nhánh `hop` (cùng nhánh với `UC05` hoặc tách PR riêng cho `UC10`).
2. **Database (`backend/prisma/schema.prisma`):**
   - Thêm các enum: `EquipmentCategory` (`CARDIO`, `STRENGTH`, `FREE_WEIGHT`, `FUNCTIONAL`), `EquipmentStatus` (`OPERATIONAL`, `OUT_OF_ORDER`, `RETIRED`), `IncidentSeverity` (`LOW`, `MEDIUM`, `HIGH`), `IncidentStatus` (`OPEN`, `RESOLVED`, `REJECTED`).
   - Thêm 3 model: `Equipment`, `EquipmentIncident`, `EquipmentHistory` đúng theo biểu đồ lớp `SAD Mục 4.7`.
   - Bổ sung 5–6 thiết bị mẫu vào `backend/prisma/seed.ts` (đủ cả 3 trạng thái `OPERATIONAL`, `OUT_OF_ORDER`, `RETIRED`) để cả nhóm có dữ liệu bấm thử ngay.
3. **Backend (`backend/src/modules/equipments/`):**
   - Tạo `EquipmentsModule` (`equipments.module.ts`, `equipments.controller.ts`, `equipments.service.ts`) và đăng ký vào `backend/src/app.module.ts`.
4. **Web Client (`web-client/src/pages/Equipments.tsx`):**
   - Gọi API qua `fetchFromApi` (`web-client/src/services/api.service.ts`) và `useResource` (`web-client/src/hooks/useResource.ts`) giống hệt mẫu trong `web-client/src/pages/Members.tsx`.

---

## 6. Khi nào tính là xong

Một thẻ chỉ được ghi 🟢 khi **bấm thử được trên giao diện Web Admin với dữ liệu thật**:

1. Mở `http://localhost:5173`, đăng nhập `admin@fithub.vn` (mật khẩu `FitHubDemo!2026`), vào mục **Thiết bị** trên thanh menu.
2. Bấm thử toàn bộ các thao tác trên màn hình:
   - Tìm kiếm máy theo mã `EQ-CARDIO-001` hoặc tên máy; lọc theo khu vực và trạng thái.
   - Bấm **Thêm thiết bị mới** (chọn nhóm `CARDIO`) ➔ hệ thống tự sinh mã `EQ-CARDIO-...` tiếp theo và hiển thị tem QR tĩnh.
   - Bấm **Báo hỏng** trên một máy đang `OPERATIONAL` ➔ máy chuyển ngay sang `OUT_OF_ORDER`, hiển thị phiếu sự cố `OPEN`.
   - Thử bấm **Nghiệm thu bảo trì** nhưng bỏ trống ghi chú xử lý ➔ hệ thống báo lỗi `400` trên màn hình, không cho lưu.
   - Nhập đầy đủ ghi chú nghiệm thu và chọn hoàn tất sửa chữa ➔ máy chuyển về `OPERATIONAL`, phiếu sự cố đóng (`RESOLVED`), dòng lịch sử mới xuất hiện trong bảng `Lịch sử thiết bị`.
   - Chuyển một máy sang **Ngưng sử dụng (`RETIRED`)** ➔ các nút Báo hỏng / Sửa đổi trên máy đó bị khóa hoàn toàn.
3. Tải lại trang (F5) vẫn thấy đầy đủ thiết bị vừa tạo và lịch sử bảo trì đã ghi vào PostgreSQL.
4. Chạy `npm run typecheck`, `npm run build` và `npm test` tại thư mục `src/` đều pass 100%.

---

## 7. Phụ thuộc và dữ liệu để thử

**Bạn hoàn toàn độc lập ở `UC10` (không phải chờ bất kỳ ai).**
- Việc hoàn thành bảng `Equipment` và `EquipmentIncident` ở `UC10` cũng tạo sẵn nền tảng dữ liệu cho chức năng `UC11` (Hội viên quét QR thiết bị báo hỏng ở PA5).

**Dữ liệu mẫu cần thêm vào `backend/prisma/seed.ts` để thử:**

| Mã thiết bị | Tên thiết bị | Nhóm (`category`) | Khu vực (`zone`) | Trạng thái mẫu |
| :--- | :--- | :--- | :--- | :--- |
| `EQ-CARDIO-001` | Máy chạy bộ Technogym Excite | `CARDIO` | Tầng 1 - Khu Cardio | `OPERATIONAL` |
| `EQ-CARDIO-002` | Xe đạp tập trượt tuyết Elliptical | `CARDIO` | Tầng 1 - Khu Cardio | `OUT_OF_ORDER` *(kèm 1 sự cố `OPEN`: Đứt dây curoa)* |
| `EQ-STRENGTH-001` | Giàn tạ đa năng Smith Machine | `STRENGTH` | Tầng 2 - Khu Máy khối | `OPERATIONAL` |
| `EQ-STRENGTH-002` | Máy ép ngực Chest Press | `STRENGTH` | Tầng 2 - Khu Máy khối | `OPERATIONAL` |
| `EQ-FREE_WEIGHT-001` | Ghế đẩy tạ đòn Olympic Bench | `FREE_WEIGHT` | Tầng 2 - Khu Tạ rời | `RETIRED` *(dùng để thử chặn thao tác trên máy đã thanh lý)* |

---

## 8. Code ở đâu

Mỗi chức năng đi qua 4 chỗ, làm theo thứ tự từ trái sang phải trong bảng dưới:

| Chỗ | Thư mục / File | Ghi chú |
| :--- | :--- | :--- |
| **Prisma Schema & Seed** | `src/backend/prisma/schema.prisma`<br>`src/backend/prisma/seed.ts` | Thêm model `Equipment`, `EquipmentIncident`, `EquipmentHistory` và seed 5 thiết bị mẫu |
| **Shared Contracts** | `src/shared/src/index.ts` | Khai báo `EquipmentDto`, `EquipmentDetailDto`, `CreateEquipmentRequest`, `ReportIncidentRequest`, `ResolveMaintenanceRequest` |
| **Backend** | `src/backend/src/modules/equipments/` *(mới)* | Gồm `equipments.module.ts`, `equipments.controller.ts`, `equipments.service.ts`. Đăng ký vào `app.module.ts` |
| **Web Client** | `src/web-client/src/pages/Equipments.tsx` *(mới)*<br>`src/web-client/src/App.tsx` | Tạo trang danh sách + chi tiết thiết bị + modal thêm mới / báo hỏng / nghiệm thu; gắn route vào `App.tsx` |

| Thẻ | Shared (`shared/src/index.ts`) | Backend (`backend/src/modules/equipments/`) | Web (`web-client/src/`) |
| :--- | :--- | :--- | :--- |
| **EQP-01** | `EquipmentDto`, `EquipmentPageDto`, `EquipmentOverviewDto` | `GET /api/equipments` (`listEquipments`) | `pages/Equipments.tsx` (`EquipmentList`) |
| **EQP-02** | `CreateEquipmentRequest` | `POST /api/equipments` (`createEquipment` + sinh mã `EQ-<NHÓM>-<STT>`) | `pages/Equipments.tsx` (`EquipmentCreateModal` + Tem QR) |
| **EQP-03** | `UpdateEquipmentRequest`, `CreateIncidentRequest` | `PATCH /api/equipments/:id`, `POST /api/equipments/:id/incidents` | `pages/Equipments.tsx` (`EquipmentDetail` + Modal Báo hỏng) |
| **EQP-04** | `ResolveMaintenanceRequest` | `POST /api/equipments/:id/resolve-maintenance` | `pages/Equipments.tsx` (Modal Nghiệm thu bảo trì) |
| **EQP-05** | `EquipmentDetailDto`, `EquipmentHistoryDto` | `GET /api/equipments/:id`, `POST /api/equipments/:id/retire` | `pages/Equipments.tsx` (Bảng lịch sử & Nút Thanh lý) |
