# Danh Sách 12 Jira Tasks Giai Đoạn PA4 — Nhóm 13 (FitHub)
*(Quy ước: **Mỗi Use Case là 1 Task trên Jira**, đi kèm file `.md` mô tả đầy đủ 8 mục theo chuẩn [QUYEN_WAREHOUSE_TASKS.md](file:///d:/LTWin/guidelines/QUYEN_WAREHOUSE_TASKS.md) & bám sát 100% `rup_sad.docx v1.5` + `rup_ucspec-v2_final.docx v1.5`)*

---

## 📊 Tổng quan phân bổ 12 Use Cases trong PA4 (`12/19 UCs ~ 63.2%`)

| Thành viên | MSSV | Các Use Case phụ trách trong PA4 (Mỗi UC = 1 Jira Task) | Số Task | Tổng Ước lượng |
| :--- | :---: | :--- | :---: | :---: |
| **1. Nguyễn Hữu Quyền** *(Leader)* | `24120424` | `UC01`, `UC02` (`SAD 4.1`), `UC03` (`SAD 4.6`), `UC04` (`SAD 4.3`) — **[ĐÃ XONG 100% 🟢]** | **4 Tasks** | `17 SP (~34 giờ)` |
| **2. Trịnh Văn Hợp** | `24120320` | `UC05` (`SAD 4.3 Quản lý gói tập`), `UC10` (`SAD 4.7 Quản lý thiết bị`) | **2 Tasks** | `13 SP (~26 giờ)` |
| **3. Trương Minh Quang** | `24120415` | `UC15` (`SAD 4.4 Thanh toán gói tập`), `UC08` (`SAD 4.5 Đặt lịch hẹn PT 1-1`) | **2 Tasks** | `13 SP (~26 giờ)` |
| **4. Võ Nhật Liệu** | `24120366` | `UC06` (`SAD 4.5 Hồ sơ chuyên môn PT`), `UC07` (`SAD 4.5 Lịch làm việc PT`) | **2 Tasks** | `11 SP (~22 giờ)` |
| **5. Nguyễn Trần Minh Trí** | `24120461` | `UC13` (`SAD 4.9 Ghi nhật ký tập luyện`), `UC16` (`SAD 4.11 Thông báo nhắc lịch / hạn gói`) | **2 Tasks** | `11 SP (~22 giờ)` |
| **Tổng cộng PA4** | — | **12 / 19 Use Cases** *(7 UCs còn lại để sang PA5: `UC09`, `UC11`, `UC12`, `UC14`, `UC17`, `UC18`, `UC19`)* | **12 Tasks** | **65 SP (~130 giờ)** |

---

## 👤 1. Nguyễn Hữu Quyền (`24120424` — 4 Tasks = 4 UCs `DONE` 🟢)
- **File tổng hợp cá nhân**: [QUYEN_PLATFORM_AUTH_TASKS.md](file:///d:/DoAnNMCNPM/PA4/QUYEN_PLATFORM_AUTH_TASKS.md)

### Task 1 (`UC01` — `DONE` 🟢)
- **Tên task**: `[UC01 - SAD 4.1] Đăng ký tài khoản Hội viên & Xác thực OTP 6 chữ số (Hiệu lực 5p, Cooldown 60s & Khóa 15p)`
- **Description**: Hiện thực chức năng đăng ký tài khoản hội viên và xác thực OTP theo `SAD Mục 4.1` và `UCSpec 3.1.1 (UC01)`. Kiểm tra SĐT/Email duy nhất (`BR01`), mật khẩu tối thiểu 8 ký tự gồm chữ và số (`BR02`), sinh mã OTP 6 chữ số có hiệu lực **5 phút** (`BR03`), cooldown gửi lại **60 giây**, khóa tạm **15 phút** nếu nhập sai OTP **5 lần liên tiếp** (`E2`), kích hoạt tài khoản từ `PENDING_VERIFY` sang `ACTIVE`.
- **File md đi kèm**: [UC01_QUYEN_DANG_KY_XAC_THUC_OTP.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC01_QUYEN_DANG_KY_XAC_THUC_OTP.md)
- **Ước lượng**: `4 SP (~8 giờ)`

### Task 2 (`UC02` — `DONE` 🟢)
- **Tên task**: `[UC02 - SAD 4.1] Đăng nhập đa vai trò (ADMIN/TRAINER/MEMBER), Khóa tạm 15 phút & Single Active Session`
- **Description**: Hiện thực chức năng đăng nhập và kiểm soát phiên theo `SAD Mục 4.1` và `UCSpec 3.1.2 (UC02)`. Nhập sai mật khẩu **5 lần liên tiếp** khóa tạm đăng nhập **15 phút** (`loginLockedUntil` — `BR01`), chặn tài khoản `LOCKED`/`DEACTIVATED` (`BR02`), thu hồi toàn bộ phiên cũ trên thiết bị khác khi `MEMBER` đăng nhập thiết bị mới (`Single Active Session — BR03`), bảo vệ phân quyền RBAC trên các endpoint.
- **File md đi kèm**: [UC02_QUYEN_DANG_NHAP_PHAN_QUYEN.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC02_QUYEN_DANG_NHAP_PHAN_QUYEN.md)
- **Ước lượng**: `4 SP (~8 giờ)`

### Task 3 (`UC03` — `DONE` 🟢)
- **Tên task**: `[UC03 - SAD 4.6] Check-in phòng tập bằng mã QR động TOTP 20 giây, Anti-passback 10 phút & Khung giờ Off-peak`
- **Description**: Hiện thực phân hệ phát hành và quét mã QR động vào phòng tập theo `SAD Mục 4.6` và `UCSpec 3.3.1 (UC03)`. Sinh mã QR động TOTP xoay vòng mỗi **20 giây** kèm chữ ký HMAC (`BR01`), chống quét lặp liên tiếp **Anti-passback 10 phút** (`BR02`), kiểm tra gói tập `ACTIVE` (`BR03`) và giới hạn khung giờ gói `OFF_PEAK` chỉ hợp lệ khi `09:00 <= scanTime < 16:00` (`BR04`), ghi nhận `CheckInTransaction` và `CheckInRecord`.
- **File md đi kèm**: [UC03_QUYEN_CHECKIN_QR_DONG.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC03_QUYEN_CHECKIN_QR_DONG.md)
- **Ước lượng**: `5 SP (~10 giờ)`

### Task 4 (`UC04` — `DONE` 🟢)
- **Tên task**: `[UC04 - SAD 4.3] Quản lý hồ sơ Hội viên (Tra cứu bỏ dấu, Tạo mới HVxxxxxx, Khóa lạc quan version & Soft-Delete DEACTIVATED)`
- **Description**: Hiện thực chức năng quản lý hồ sơ hội viên trên Web Admin và Backend theo `SAD Mục 4.3` và `UCSpec 3.2.1 (UC04)`. Tìm kiếm hội viên không phân biệt dấu tiếng Việt, tạo mới hồ sơ tại quầy tự sinh mã `HVxxxxxx`, phân biệt trường chấn thương `injuryHistory` (`"Chưa cung cấp"` vs `"Không có"`), kiểm soát `version` (Optimistic Locking) chống ghi đè đồng thời (`E2`), và ngừng sử dụng mềm (`deactivateMember` chuyển `User.status = DEACTIVATED`, bảo toàn lịch sử gói tập/hóa đơn/check-in — `BR02, BR03`).
- **File md đi kèm**: [UC04_QUYEN_QUAN_LY_HO_SO_HOI_VIEN.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC04_QUYEN_QUAN_LY_HO_SO_HOI_VIEN.md)
- **Ước lượng**: `4 SP (~8 giờ)`

---

## 👤 2. Trịnh Văn Hợp (`24120320` — 2 Tasks = 2 UCs: `UC05`, `UC10`)
- **File tổng hợp cá nhân**: [HOP_PACKAGES_EXERCISE_TASKS.md](file:///d:/DoAnNMCNPM/PA4/HOP_PACKAGES_EXERCISE_TASKS.md)

### Task 5 (`UC05` — `TO DO`)
- **Tên task**: `[UC05 - SAD 4.3] Quản lý gói tập của hội viên (Danh mục gói, Đăng ký mới, Gia hạn SCHEDULED & Bảo lưu FreezePeriod)`
- **Description**: Hiện thực phân hệ quản lý gói tập của hội viên theo `SAD Mục 4.3` và `UCSpec 3.2.2 (UC05)`. Quản lý danh mục gói tập (`PackageDefinition`: Thời gian `1/3/6/12 tháng`, Lượt PT `10/20 buổi`, Khung giờ `REGULAR`/`OFF_PEAK`); đăng ký gói mới và gia hạn nối tiếp tối đa `01` gói `SCHEDULED` theo quy tắc tháng lịch (`BR04`) kèm lưu `Snapshot` quyền lợi (`BR06`); bảo lưu gói tập (`FreezePeriod` chỉ áp dụng cho gói `>= 6 tháng` đang `ACTIVE`, mỗi đợt `>= 7 ngày`, tổng tích lũy `<= 30 ngày`, tự động cộng bù ngày kết thúc và dịch lùi gói `SCHEDULED` kế tiếp — `BR02, BR03`); cung cấp các hàm nội bộ `grantPaidOrder`, `checkGymAccess`, `holdPTSession`, `consumePTSession`, `refundPTSession` cho các module Thanh toán (`4.4`), Đặt lịch PT (`4.5`) và Check-in (`4.6`).
- **File md đi kèm**: [UC05_HOP_QUAN_LY_GOI_TAP.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC05_HOP_QUAN_LY_GOI_TAP.md)
- **Ước lượng**: `8 SP (~16 giờ)`

### Task 6 (`UC10` — `TO DO`)
- **Tên task**: `[UC10 - SAD 4.7] Quản lý thiết bị phòng tập (Mã bất biến EQ-<NHÓM>-<STT>, QR tĩnh, Báo hỏng & Nghiệm thu bảo trì)`
- **Description**: Hiện thực phân hệ quản lý thiết bị phòng tập theo `SAD Mục 4.7` và `UCSpec 3.4.1 (UC10)`. Tự động sinh mã định danh thiết bị duy nhất và bất biến `EQ-<NHÓM>-<STT>` (ví dụ `EQ-CARDIO-001`) kèm `qrCodePayload` tĩnh ở trạng thái `OPERATIONAL` (`BR01`); ghi nhận sự cố hỏng hóc chuyển máy sang `OUT_OF_ORDER` (tối đa `01` sự cố `OPEN` mỗi máy); nghiệm thu bảo trì có ghi chú xử lý bắt buộc (`RESOLVED` ➔ `OPERATIONAL` hoặc thanh lý `RETIRED` không thể khôi phục — `BR02, BR04`); lưu đầy đủ sổ lịch sử vòng đời thiết bị (`EquipmentHistory` — `BR03`).
- **File md đi kèm**: [UC10_HOP_QUAN_LY_THIET_BI.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC10_HOP_QUAN_LY_THIET_BI.md)
- **Ước lượng**: `5 SP (~10 giờ)`

---

## 👤 3. Trương Minh Quang (`24120415` — 2 Tasks = 2 UCs: `UC15`, `UC08`)
- **File tổng hợp cá nhân**: [QUANG_PAYMENTS_REPORTS_TASKS.md](file:///d:/DoAnNMCNPM/PA4/QUANG_PAYMENTS_REPORTS_TASKS.md)

### Task 7 (`UC15` — `TO DO`)
- **Tên task**: `[UC15 - SAD 4.4] Thanh toán gói tập (Thu tại quầy, VNPayAdapter HMAC-SHA512, Kích hoạt gói ACID & Hóa đơn SIMULATED)`
- **Description**: Hiện thực phân hệ thanh toán gói tập theo `SAD Mục 4.4` và `UCSpec 3.5.1 (UC15)`. Xử lý đơn thanh toán `PENDING` theo đúng bảng giá niêm yết (`BR02`); thu tiền mặt/chuyển khoản tại quầy có lưu `confirmedById` (`SR03`); tích hợp cổng thanh toán trực tuyến `VNPayAdapter` (`vnp_Amount = amountVND * 100`, kiểm tra chữ ký `HMAC-SHA512` — `SR01, SR02`); đảm bảo tính lũy đẳng khi nhận Callback/IPN hoặc bấm đúp (`Idempotency — BR04`); gọi `grantPaidOrder` trong cùng giao dịch DB (`BR01`), gắn cờ `NEEDS_REVIEW` nếu lỗi cấp quyền lợi (`E3`); phát hành hóa đơn điện tử qua `InvoiceAdapter (mode = SIMULATED)` và hỗ trợ phát hành lại khi `FAILED` (`BR03, E2`).
- **File md đi kèm**: [UC15_QUANG_THANH_TOAN_GOI_TAP.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC15_QUANG_THANH_TOAN_GOI_TAP.md)
- **Ước lượng**: `6 SP (~12 giờ)`

### Task 8 (`UC08` — `TO DO`)
- **Tên task**: `[UC08 - SAD 4.5] Đặt lịch hẹn PT 1-1 (Ca chuẩn 60p + 15p đệm, Tạm giữ buổi PT, Hủy lịch mốc 12h/6h đền bù +1 buổi & NO_SHOW)`
- **Description**: Hiện thực phân hệ đặt và quản lý lịch hẹn PT 1-1 theo `SAD Mục 4.5` và `UCSpec 3.3.4 (UC08)`. Kiểm tra ca làm việc chuẩn **60 phút** kèm **15 phút đệm nghỉ** (`BR02`), khóa dòng `WorkingSlot` chống đặt trùng đồng thời (`SR02`), kiểm tra không trùng lịch hội viên và gọi `holdPTSession` tạm giữ 1 buổi PT trong cùng transaction (`BR01`); sau khi commit đăng ký 2 mốc nhắc lịch **24h & 2h** (`SAD 4.11`). Thực thi chính sách hủy lịch (`BR04`): Hội viên hủy `>= 12h` hoàn 1 buổi, `< 12h` hoặc `NO_SHOW` trừ 1 buổi; PT hủy `>= 6h` hoàn 1 buổi, `< 6h` hoàn 1 buổi **và cộng đền bù thêm +1 buổi PT (`compensationGranted = true`)**; Admin xác minh `NO_SHOW` sau khi ca kết thúc (`A3`).
- **File md đi kèm**: [UC08_QUANG_DAT_LICH_HEN_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC08_QUANG_DAT_LICH_HEN_PT.md)
- **Ước lượng**: `7 SP (~14 giờ)`

---

## 👤 4. Võ Nhật Liệu (`24120366` — 2 Tasks = 2 UCs: `UC06`, `UC07`)
- **File tổng hợp cá nhân**: [LIEU_MEMBER_MANAGEMENT_TASKS.md](file:///d:/DoAnNMCNPM/PA4/LIEU_MEMBER_MANAGEMENT_TASKS.md)

### Task 9 (`UC06` — `TO DO`)
- **Tên task**: `[UC06 - SAD 4.5] Quản lý hồ sơ chuyên môn PT (TrainerProfile, Chứng chỉ hành nghề, Quyền sở hữu PT & Khóa version)`
- **Description**: Hiện thực chức năng quản lý hồ sơ chuyên môn Huấn luyện viên cá nhân theo `SAD Mục 4.5` và `UCSpec 3.3.2 (UC06)`. Quản lý `TrainerProfile` (`bio` và `specialties` là bắt buộc — `BR01`; `experienceYears >= 0` và ngày cấp chứng chỉ `issuedAt <= today` — `BR02`); đảm bảo **chỉ chính PT sở hữu hồ sơ mới có quyền chỉnh sửa** thông tin chuyên môn và chứng chỉ của mình (`UCSpec 6.3.1`), kiểm soát `version` (Optimistic Locking) chống ghi đè đồng thời; khi tìm kiếm danh sách PT để đặt lịch chỉ trả về các PT có tài khoản đang `ACTIVE` (`BR03`).
- **File md đi kèm**: [UC06_LIEU_HO_SO_CHUYEN_MON_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC06_LIEU_HO_SO_CHUYEN_MON_PT.md)
- **Ước lượng**: `5 SP (~10 giờ)`

### Task 10 (`UC07` — `TO DO`)
- **Tên task**: `[UC07 - SAD 4.5] Quản lý lịch làm việc của PT (Tự động chia WorkingSlot 60 phút + 15 phút đệm nghỉ & Báo bận trước 24h)`
- **Description**: Hiện thực chức năng đăng ký và quản lý lịch làm việc của PT theo `SAD Mục 4.5` và `UCSpec 3.3.3 (UC07)`. Hệ thống tự động chia khung giờ rảnh đăng ký của PT thành các ca làm việc chuẩn **60 phút** kèm **15 phút đệm nghỉ (buffer)** bắt buộc giữa 2 ca liên tiếp (`BR01` — ví dụ `08:00–12:00` tự sinh 3 ca `08:00–09:00`, `09:15–10:15`, `10:30–11:30`, bỏ qua phần dư `< 60 phút`); chặn trùng lắp ca (`BR02`); xử lý báo bận đột xuất (`setUnavailableSlot`) yêu cầu thực hiện **trước tối thiểu 24 giờ** và chỉ khóa các ca chưa có lịch hẹn `CONFIRMED` (`BR03, BR04`).
- **File md đi kèm**: [UC07_LIEU_LICH_LAM_VIEC_PT.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC07_LIEU_LICH_LAM_VIEC_PT.md)
- **Ước lượng**: `6 SP (~12 giờ)`

---

## 👤 5. Nguyễn Trần Minh Trí (`24120461` — 2 Tasks = 2 UCs: `UC13`, `UC16`)
- **File tổng hợp cá nhân**: [TRI_MOBILE_TESTING_TASKS.md](file:///d:/DoAnNMCNPM/PA4/TRI_MOBILE_TESTING_TASKS.md)

### Task 11 (`UC13` — `TO DO`)
- **Tên task**: `[UC13 - SAD 4.9] Ghi nhật ký tập luyện (Hiệp W/R/D/F, Tổng Volume, Công thức Epley 1RM, Kỷ lục PR & Rest Timer 60-120s)`
- **Description**: Hiện thực chức năng ghi nhật ký tập luyện cá nhân trên Mobile App và Backend theo `SAD Mục 4.9` và `UCSpec 3.4.4 (UC13)`. Hỗ trợ ghi nhận buổi tập (`WorkoutSession`), bài tập (`WorkoutExercise`) và từng hiệp tập (`WorkoutSet`) theo 4 ký hiệu chuẩn `W` (Warm-up), `R` (Working set), `D` (Drop set), `F` (Failure); tự động tính tổng khối lượng `totalVolume = sum(reps * weightKg)` (`BR01`); áp dụng công thức **Epley 1RM** (`weightKg * (1 + reps / 30)` khi `reps > 1`, giữ nguyên `weightKg` khi `reps == 1`) **chỉ trên hiệp chính `R` có sử dụng tạ ngoài** (`BR02, BR03`); lần đầu tập bài đó lưu làm mốc cơ sở (`isPR = false`), các lần sau vượt kỷ lục cũ mới gắn cờ `isPR = true` (`BR04`); tích hợp **Đồng hồ đếm ngược nghỉ giữa hiệp (Rest Timer 60–120 giây)** trên Mobile.
- **File md đi kèm**: [UC13_TRI_NHAT_KY_TAP_LUYEN.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC13_TRI_NHAT_KY_TAP_LUYEN.md)
- **Ước lượng**: `6 SP (~12 giờ)`

### Task 12 (`UC16` — `TO DO`)
- **Tên task**: `[UC16 - SAD 4.11] Nhận thông báo nhắc lịch PT (24h/2h), Nhắc hạn gói tập (7d/3d), Hộp thư In-App & PushAdapter`
- **Description**: Hiện thực phân hệ lập lịch nhắc nhở tự động và hộp thư thông báo theo `SAD Mục 4.11` và `UCSpec 3.5.2 (UC16)`. Quản lý nhắc lịch hẹn PT trước **24 giờ và 2 giờ** (`BR01`), nhắc sắp hết hạn gói tập trước **7 ngày và 3 ngày** và tự động tạm dừng khi gói đang bảo lưu `FROZEN` (`BR02, A2`); kiểm tra lại hiệu lực của lịch hẹn/gói tập gốc trước khi phát thông báo (`BR03`); lưu thông báo vào **Hộp thư ứng dụng (In-App Inbox)** độc lập với kết quả gửi thông báo đẩy qua `PushAdapter` (`BR04, E1`); hiển thị badge chưa đọc và điều hướng ngữ cảnh khi người dùng mở thông báo.
- **File md đi kèm**: [UC16_TRI_THONG_BAO_NHAC_LICH.md](file:///d:/DoAnNMCNPM/PA4/jira-tasks/UC16_TRI_THONG_BAO_NHAC_LICH.md)
- **Ước lượng**: `5 SP (~10 giờ)`
