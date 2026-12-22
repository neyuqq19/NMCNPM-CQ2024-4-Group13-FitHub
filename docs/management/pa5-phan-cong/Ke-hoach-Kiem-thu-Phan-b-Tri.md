# Kế Hoạch & Hướng Dẫn Chi Tiết Kiểm Thử PA5 — Phần b (Giao cho Nguyễn Trần Minh Trí)

**Dự án:** FitHub — Hệ thống quản lý phòng tập (Nhóm 13, Nhập môn Công nghệ phần mềm)  
**Người phụ trách toàn bộ Phần b:** Nguyễn Trần Minh Trí  
**Phạm vi tài liệu:** Hướng dẫn lập kế hoạch, thiết kế ca kiểm thử, thực thi kiểm thử và lập báo cáo kiểm thử cho **toàn bộ 19/19 Use Cases** theo yêu cầu **Phần b (30 điểm)** của [PA5.pdf](../PA5.pdf).  
**Mốc thời gian cứng:**
- **Thuyết trình dự án:** `19/12/2026` (phần kiểm thử cũng được trình bày trong slide thuyết trình).
- **Hạn nộp gói bài `PA5-Group13.zip`:** `22/12/2026`.

> **Tài liệu liên quan cần đọc kèm:**
> - [Bảng phân công chung PA5](./00-Phan-cong-PA5.md)
> - [Đặc tả kỹ thuật QA cho 7 UC mới của PA5](./Tri-Kiem-thu.md)
> - [Các quyết định kỹ thuật cần chốt PA5 (D01–D08)](./api-contracts/00-CAC-QUYET-DINH-PA5.md)
> - [Bộ hợp đồng API PA5](./api-contracts/README.md)
> - [Tiến độ 19 chức năng FitHub](../../Group13-FitHub/src/docs/TIEN_DO_CHUC_NANG.md)
> - [Hướng dẫn chạy source code & tài khoản mẫu](../../Group13-FitHub/src/README.md)
> - Mẫu Excel chuẩn của môn học (nằm trong thư mục `PA4/`):
>   - [test-cases template-v1.1.xlsx](../../PA4/test-cases%20template-v1.1.xlsx)
>   - [test-report template-v1.1.xlsx](../../PA4/test-report%20template-v1.1.xlsx)
> - Bộ kết quả kiểm thử PA4 để tái sử dụng (build `6305e35`): [Nộp bài/PA4-Group13/Kiem_thu/ket-qua/6305e35](../../N%E1%BB%99p%20b%C3%A0i/PA4-Group13/Kiem_thu/ket-qua/6305e35)

---

## 1. Yêu cầu chấm điểm Phần b (30 điểm) & Quy tắc bắt buộc

Theo đề bài [PA5.pdf](../PA5.pdf), Phần b gồm **3 tiểu mục bắt buộc** và là phần dễ ăn điểm tối đa nếu làm đủ và khớp số liệu:

| Tiểu mục | Yêu cầu bắt buộc của đề bài | Tiêu chí tránh mất điểm |
|---|---|---|
| **1. Thiết kế ca kiểm thử** | Bao phủ **tất cả các use-case đã được hiện thực** (được tái sử dụng ca từ PA4). **Mỗi use-case phải có ít nhất 3 ca kiểm thử.** | Không được bỏ sót **9 UC đã làm ở PA4** nhưng chưa có trong bộ Excel PA4 (`UC01, 02, 04, 06, 07, 10, 13, 15, 16`). Tổng số ca tối thiểu với 19 UC là `19 × 3 = 57 ca` (mục tiêu khuyến nghị của nhóm: **~95–105 ca**). |
| **2. Thực thi kiểm thử** | Chạy **tất cả** các ca kiểm thử đã viết. Điền đầy đủ theo mẫu `test-cases`: `Actual Result`, `Status` (`Passed`/`Failed`), `Tester`, `Tested Date`. | Bản nộp cuối **không còn ô trống** và **không để `Not Run`**. `Actual Result` phải ghi kết quả quan sát thật (HTTP/UI/DB), không ghi chung chung `"OK"` hay `"Như mong đợi"` cho mọi ca. |
| **3. Báo cáo kiểm thử** | Lập báo cáo theo mẫu `test-report` gồm 2 sheet: `Test summary report` và `Bug report`. **Mỗi ca `Failed` phải có ít nhất 1 lỗi được ghi nhận.** | Sheet `Test summary report` **bắt buộc** ghi rõ 4 chỉ số: **(1) Số UC đã kiểm thử, (2) Tổng số ca kiểm thử, (3) Số ca Đạt (`Passed`), (4) Số ca Không đạt (`Failed`)**. Số liệu phải khớp 100% với file Test Cases. |

> **Lưu ý phân tách trách nhiệm:**
> - **Trí phụ trách toàn bộ 3 đầu việc Phần b (30 điểm):** `PA5-FitHub-Test-Cases.xlsx`, thực thi kiểm thử + `evidence/`, và `PA5-FitHub-Test-Report.xlsx`.
> - **File Kế hoạch kiểm thử (`FitHub-Group13-TestPlan-PA5.docx`):** do **Quyền** trực tiếp cập nhật từ bản PA4; Trí chỉ cần chốt danh sách số lượng ca/mốc chạy để đồng bộ số liệu với Test Plan.
> - **Phần c — Kiểm thử tự động bằng Katalon Studio (10 điểm):** là hạng mục tách riêng (tối thiểu 2 UC × 2 kịch bản/UC); nếu cần phối hợp chọn 2 UC để quay Katalon Studio thì dùng chung fixture/tài khoản trong mục 5 bên dưới.

---

## 2. Bản đồ độ phủ toàn bộ 19 Use Cases

Toàn bộ 19 UC của FitHub được chia làm **3 nhóm xử lý** để Trí chủ động làm song song ngay từ đầu, không phải chờ dev làm xong PA5 mới bắt đầu viết test case:

| Nhóm | Danh sách UC | Số UC | Hiện trạng | Công việc của Trí trong PA5 | Số ca mục tiêu |
|---|---|---:|---|---|---:|
| **Nhóm 1: Tái sử dụng từ PA4** | `UC03, UC05, UC08` | 3 | Đã có 24 ca trong bộ Excel PA4 (`6305e35`), 24/24 Pass, có 1 bug Low `BUG-UC05-002` | Giữ nguyên 24 ca, chạy lại **regression** trên build tích hợp PA5, kiểm tra lại `BUG-UC05-002`, cập nhật `Actual Result`, `Tested Date`, build SHA & evidence mới | **24 ca** (giữ nguyên) |
| **Nhóm 2: Bổ sung 9 UC của PA4** | `UC01, UC02, UC04, UC06, UC07, UC10, UC13, UC15, UC16` | 9 | Code đã hiện thực xong ở PA4 nhưng **chưa có trong bộ Excel Test Cases PA4** | **Làm ngay tuần 1:** Thiết kế mới mỗi UC **4 ca** (đảm bảo vượt mức tối thiểu 3 ca/UC), chạy thực tế trên build PA4/PA5 và lưu minh chứng | **36 ca** (9 × 4 ca) |
| **Nhóm 3: 7 UC mới của PA5** | `UC09, UC11, UC12, UC14, UC17, UC18, UC19` | 7 | Đang hoàn thiện BE/FE PA5 (chi tiết QA đã có trong [Tri-Kiem-thu.md](./Tri-Kiem-thu.md)) | Thiết kế ca ngay theo UCSpec + `api-contracts`, chốt readiness gate (`D01–D08`), thực thi cuốn chiếu theo từng UC khi FE+BE tích hợp xong | **35–42 ca** (5–6 ca/UC) |
| **TỔNG CỘNG** | **UC01 → UC19** | **19** | Bao phủ **100% UC đã hiện thực** | Toàn bộ đều có kết quả chạy thật, evidence và báo cáo tổng hợp | **~95–102 ca** |

---

## 3. Kế hoạch thiết kế ca kiểm thử chi tiết theo từng nhóm UC

### 3.1. Nhóm 1 — Tái sử dụng & Regression 3 UC đã có ở PA4 (`UC03, UC05, UC08`)

Trí lấy trực tiếp 24 ca từ 3 workbook PA4 tại `Nộp bài/PA4-Group13/Kiem_thu/ket-qua/6305e35/`:

1. **`UC03` — Check-in phòng tập bằng QR động (7 ca):** `TC-UC03-001` đến `TC-UC03-007` (quét QR hợp lệ, quá `expiresAt`, chưa có gói, anti-passback 10 phút, retry idempotency sau 5s, QR giả/sai chữ ký, phiên bị thu hồi).
2. **`UC05` — Quản lý gói tập của hội viên (8 ca):** `TC-UC05-001` đến `TC-UC05-008` (đăng ký GYM03 chờ thu tiền, xác nhận thu tiền mặt, gia hạn nối tiếp `SCHEDULED`, bảo lưu 7 ngày hợp lệ, từ chối bảo lưu gói 3 tháng, vượt tổng 30 ngày, kích hoạt lại sau 3 ngày, đúng biên 30 ngày).
   - **Kiểm tra đặc biệt:** Retest lỗi cũ **`BUG-UC05-002`** (`POST /api/payments/:id/confirm` thiếu trường trả mã `INTERNAL_ERROR` thay vì `VALIDATION_ERROR`). Nếu đã sửa thì chuyển trạng thái sang `Closed` và ghi commit fix; nếu chưa sửa vẫn giữ `Open` trong `Bug report` PA5.
3. **`UC08` — Đặt lịch hẹn PT 1-1 (9 ca):** `TC-UC08-001` đến `TC-UC08-009` (đặt hợp lệ, còn 0 buổi, 2 hội viên đặt đồng thời, các mốc hủy của Hội viên/PT quanh ngưỡng 12h và 6h).

> **Lưu ý:** Phải **chạy lại toàn bộ 24 ca này trên build tích hợp PA5 cuối cùng** (không copy nguyên ngày cũ `22/11/2026` của PA4) để đảm bảo các thay đổi mới ở PA5 (như `UC09`, `UC14`, `UC17`) không làm hỏng chức năng cũ.

---

### 3.2. Nhóm 2 — Bổ sung ca kiểm thử cho 9 UC PA4 (tối thiểu 3 ca/UC — gợi ý chuẩn 4 ca/UC = 36 ca)

Vì code của 9 UC này **đã có sẵn trong repository** `Group13-FitHub`, Trí có thể viết test case và chạy thử ngay lập tức mà không cần đợi dev PA5. Dưới đây là bộ khung **4 ca tiêu chuẩn cho mỗi UC** (gồm luồng chính, biên/nghiệp vụ, lỗi đầu vào, phân quyền/trạng thái):

#### `UC01` — Đăng ký tài khoản & Xác thực OTP 6 chữ số (Mobile / API)
*Tham chiếu quy tắc:* OTP 6 số hiệu lực 5 phút, cooldown gửi lại 60 giây, kiểm tra trùng email/SĐT, lưu ý môi trường local không cấu hình Resend thật có thể cần kiểm tra log/DB test hoặc cấu hình mock/test OTP.
- **`TC-UC01-001` (Happy path):** Đăng ký tài khoản hội viên mới với email/SĐT/mật khẩu hợp lệ → tạo bản ghi `PENDING_VERIFY`, sinh OTP → nhập đúng OTP 6 số còn hạn → tài khoản chuyển `ACTIVE` và đăng nhập được.
- **`TC-UC01-002` (Validation / Trùng lặp):** Đăng ký với email hoặc số điện thoại đã tồn tại (`hoangnam@example.com` / `0902345678`) hoặc mật khẩu yếu → bị từ chối với mã lỗi hợp lệ, không tạo bản ghi trùng trong DB.
- **`TC-UC01-003` (Boundary / OTP sai hoặc hết hạn):** Nhập sai mã OTP hoặc nhập OTP đã quá hạn 5 phút (dùng `/__qa/clock`) → từ chối xác thực, tài khoản giữ nguyên `PENDING_VERIFY`.
- **`TC-UC01-004` (Cooldown gửi lại OTP):** Bấm gửi lại OTP khi chưa đủ 60 giây → bị chặn theo quy tắc cooldown; sau ≥ 60 giây gửi lại thành công và mã OTP mới thay thế hiệu lực mã cũ.

#### `UC02` — Đăng nhập đa vai trò, Khóa tạm 15 phút & Single Active Session (Web + Mobile)
*Tham chiếu tài khoản mẫu:* `admin@fithub.vn`, `trainer@fithub.vn`, `hoangnam@example.com`, `locked@example.com`, `thuha@example.com`.
- **`TC-UC02-001` (Happy path đa vai trò):** Đăng nhập hợp lệ lần lượt bằng tài khoản `ADMIN` (Web `:5173`), `TRAINER` (Web `:5173`), `MEMBER` (Mobile `:8081`) → điều hướng đúng phân hệ, trả về đúng quyền.
- **`TC-UC02-002` (Trạng thái tài khoản không hợp lệ):** Đăng nhập bằng tài khoản bị khóa (`locked@example.com`) hoặc chưa xác thực (`thuha@example.com`) hoặc sai mật khẩu → bị từ chối với thông báo lỗi rõ ràng, không cấp token.
- **`TC-UC02-003` (Khóa tạm 15 phút):** Nhập sai mật khẩu liên tiếp chạm ngưỡng khóa của hệ thống → tài khoản bị khóa tạm 15 phút; nhập đúng mật khẩu trong thời gian khóa vẫn bị từ chối; sau khi hết 15 phút đăng nhập lại bình thường.
- **`TC-UC02-004` (Single Active Session / Phân quyền):** Đăng nhập cùng tài khoản `MEMBER` trên phiên/thiết bị thứ 2 → phiên cũ bị thu hồi (gọi API bằng token cũ trả `401`); đồng thời xác minh `MEMBER` không gọi được endpoint quản trị của `ADMIN` (`403`).

#### `UC04` — Quản lý hồ sơ hội viên (Web Admin)
*Tham chiếu quy tắc:* Tìm kiếm/lọc, tạo/cập nhật hồ sơ, khóa lạc quan `version` chống ghi đè, Soft-Delete (ngừng sử dụng).
- **`TC-UC04-001` (Happy path — Tạo & Tra cứu):** Admin tạo mới hồ sơ hội viên đầy đủ thông tin hợp lệ → tìm kiếm theo tên/mã/SĐT hiển thị đúng trên danh sách và DB.
- **`TC-UC04-002` (Validation):** Admin tạo/sửa hội viên với SĐT/email sai định dạng hoặc trùng hội viên khác, hoặc bỏ trống trường bắt buộc → giao diện chặn/báo lỗi rõ, DB không đổi.
- **`TC-UC04-003` (Concurrency — Optimistic Lock `version`):** Mở cùng một hồ sơ hội viên (version `v`) ở 2 tab/request; tab 1 cập nhật thành công lên `v+1`; tab 2 gửi cập nhật với `version = v` cũ → hệ thống từ chối (`409` conflict), không ghi đè mất dữ liệu của tab 1.
- **`TC-UC04-004` (Soft-Delete):** Admin thực hiện ngừng sử dụng (soft-delete) một hội viên hợp lệ → bản ghi vẫn tồn tại trong DB với trạng thái/cờ ngừng hoạt động (không xóa cứng mất lịch sử), tài khoản tương ứng không thể đăng nhập.

#### `UC06` — Quản lý hồ sơ chuyên môn PT (Web Admin & Web PT)
*Tham chiếu quy tắc:* `TrainerProfile`, chứng chỉ, nguyên tắc chính chủ PT (PT chỉ sửa hồ sơ của mình, không sửa PT khác).
- **`TC-UC06-001` (Happy path — Chính chủ PT cập nhật):** Đăng nhập `trainer@fithub.vn` (`PT001`), cập nhật mô tả chuyên môn / chứng chỉ / ảnh đại diện hợp lệ → lưu thành công, hiển thị khớp sau khi tải lại trang và phía Mobile thấy đúng thông tin mới.
- **`TC-UC06-002` (Validation):** PT/Admin nhập năm kinh nghiệm âm, chứng chỉ trống trường bắt buộc hoặc định dạng không hợp lệ → bị từ chối, giữ nguyên dữ liệu cũ.
- **`TC-UC06-003` (Ownership / Phân quyền):** PT `A` gọi API/giao diện sửa hồ sơ của PT `B`, hoặc `MEMBER` gọi API sửa hồ sơ PT → hệ thống trả `403 Forbidden`, dữ liệu PT `B` không đổi.
- **`TC-UC06-004` (Admin quản lý danh sách PT):** Admin xem danh sách PT, lọc theo chuyên môn/trạng thái và cập nhật trạng thái hoạt động của PT → đồng bộ giữa Web Admin và danh sách PT hiển thị cho Hội viên.

#### `UC07` — Quản lý lịch làm việc của PT (Web PT / Admin)
*Tham chiếu quy tắc:* Chia ca `60 phút + 15 phút đệm`, không cho trùng giờ, báo bận trước tối thiểu 24 giờ.
- **`TC-UC07-001` (Happy path — Mở ca chuẩn 60p + 15p đệm):** PT tạo lịch làm việc hợp lệ cho ngày tương lai → hệ thống sinh đúng các slot 60 phút cách nhau 15 phút đệm và hiển thị cho Hội viên đặt ở `UC08`.
- **`TC-UC07-002` (Chống trùng ca / Giờ không hợp lệ):** PT tạo khung giờ chồng lấn với ca đã mở hoặc đặt giờ kết thúc ≤ giờ bắt đầu / tạo lịch cho quá khứ → bị từ chối, không sinh slot lỗi.
- **`TC-UC07-003` (Báo bận hợp lệ ≥ 24h):** PT báo bận cho một slot trống cách hiện tại ≥ 24 giờ → slot chuyển sang trạng thái bận/đóng, biến mất khỏi danh sách ca có thể đặt của Hội viên.
- **`TC-UC07-004` (Boundary báo bận < 24h / Ca đã có khách đặt):** PT báo bận cho slot còn < 24 giờ hoặc slot đã có lịch hẹn `CONFIRMED` → bị chặn theo quy tắc nghiệp vụ, không tự ý xóa mất lịch hẹn của hội viên.

#### `UC10` — Quản lý thiết bị phòng tập (Web Admin)
*Tham chiếu quy tắc:* Mã bất biến `EQ-<NHÓM>-<STT>`, mã QR tĩnh gắn với thiết bị, chuyển trạng thái hoạt động/bảo trì/ngưng sử dụng (`AVAILABLE` / `OUT_OF_ORDER` / `RETIRED`).
- **`TC-UC10-001` (Happy path — Thêm thiết bị & sinh mã/QR):** Admin thêm thiết bị mới thuộc nhóm hợp lệ → hệ thống tự sinh/lưu mã đúng định dạng `EQ-<NHÓM>-<STT>`, sinh mã QR tĩnh và hiển thị trong danh sách.
- **`TC-UC10-002` (Tính bất biến mã thiết bị & Validation):** Sửa thông tin thiết bị cố tình đổi mã `EQ-...` hoặc bỏ trống tên/nhóm thiết bị → hệ thống giữ nguyên mã bất biến / báo lỗi validation.
- **`TC-UC10-003` (Chuyển trạng thái bảo trì & lịch sử):** Admin chuyển thiết bị từ `AVAILABLE` sang `OUT_OF_ORDER` (bảo trì) kèm lý do, sau đó hoàn tất bảo trì về `AVAILABLE` → trạng thái cập nhật đúng và ghi nhận lịch sử bảo trì.
- **`TC-UC10-004` (Ngưng sử dụng `RETIRED` & Phân quyền):** Admin chuyển thiết bị sang `RETIRED` (kiểm tra ràng buộc chuyển trạng thái hợp lệ) và xác minh `MEMBER`/`TRAINER` không có quyền thêm/sửa/xóa thiết bị (`403`).

#### `UC13` — Ghi nhật ký tập luyện (Mobile Member)
*Tham chiếu quy tắc:* Ghi buổi tập gồm các hiệp `W` (Warm-up), `R` (Regular/Working), `D` (Drop), `F` (Failure); tính Epley 1RM = `kg × (1 + reps/30)`; tự nhận diện kỷ lục PR; đồng hồ nghỉ (Rest Timer).
- **`TC-UC13-001` (Happy path — Ghi buổi tập & tính Epley 1RM):** Hội viên `HV001`/`HV002` tạo buổi tập mới, thêm bài tập với các hiệp `W` và `R` (ví dụ 80 kg × 10 reps → 1RM = `80 × (1 + 10/30) = 106.67 kg`) → lưu thành công, tải lại vẫn giữ nguyên lịch sử và giá trị 1RM khớp công thức.
- **`TC-UC13-002` (Nhận diện PR & loại trừ hiệp `W`):** Ghi buổi tập tiếp theo có mức 1RM hiệp `R` cao hơn kỷ lục cũ → hệ thống gắn cờ/cập nhật PR mới; thử ghi mức tạ cao ở hiệp `W` → không tính làm PR theo quy tắc.
- **`TC-UC13-003` (Validation dữ liệu hiệp tập):** Nhập số tạ âm, `reps ≤ 0`, hoặc lưu buổi tập không có bài/hiệp hợp lệ → UI/API chặn và báo lỗi, không ghi dữ liệu rác vào DB.
- **`TC-UC13-004` (Rest Timer & Cô lập dữ liệu hội viên):** Kích hoạt Rest Timer sau khi hoàn thành hiệp thấy đếm ngược hoạt động đúng; đăng nhập tài khoản hội viên khác xác nhận không xem/sửa được nhật ký của hội viên ban đầu.

#### `UC15` — Thanh toán gói tập (Web Admin + Mobile Member)
*Tham chiếu quy tắc:* Thu tại quầy (tiền mặt), thanh toán trực tuyến VNPay (ký chữ ký HMAC-SHA512), phát sinh hóa đơn `SIMULATED`, chống xác nhận thanh toán lặp.
- **`TC-UC15-001` (Happy path — Thu tiền mặt & xuất hóa đơn):** Hội viên có khoản chờ thanh toán (`PENDING`), Admin xác nhận thu tiền mặt đúng số tiền → giao dịch chuyển `CONFIRMED`, gói tập kích hoạt `ACTIVE`, sinh đúng 1 hóa đơn `SIMULATED`.
- **`TC-UC15-002` (Happy path — Thanh toán VNPay mô phỏng hợp lệ):** Tạo yêu cầu thanh toán VNPay và gửi callback/return hợp lệ đúng chữ ký HMAC-SHA512 → giao dịch chuyển `CONFIRMED`, gói tập kích hoạt, chỉ sinh 1 hóa đơn.
- **`TC-UC15-003` (Bảo mật VNPay — Sai chữ ký / Sai số tiền):** Gửi callback VNPay bị sửa `vnp_SecureHash` hoặc lệch số tiền → hệ thống từ chối, giao dịch không chuyển `CONFIRMED`, gói tập không được kích hoạt.
- **`TC-UC15-004` (Idempotency / Chống thu tiền 2 lần):** Gọi xác nhận lại một giao dịch đã `CONFIRMED` với `idempotencyKey` cũ (trả kết quả gốc, không tạo hóa đơn thứ 2) và với `idempotencyKey` mới (trả `409`/lỗi từ chối).

#### `UC16` — Thông báo nhắc lịch PT, nhắc hạn gói & In-App Inbox (Mobile / Backend Scheduler)
*Tham chiếu quy tắc:* Nhắc lịch PT mốc `24h` và `2h`, nhắc hạn gói mốc `7 ngày` và `3 ngày`, xem hộp thư In-App, đánh dấu đã đọc, chống gửi trùng thông báo.
- **`TC-UC16-001` (Happy path — Hộp thư & Đánh dấu đã đọc):** Hội viên mở In-App Inbox thấy danh sách thông báo xếp mới nhất trước và số lượng chưa đọc (`unreadCount`); bấm đọc 1 thông báo → chuyển trạng thái đã đọc và `unreadCount` giảm đúng 1 (giữ nguyên sau khi reload).
- **`TC-UC16-002` (Sinh thông báo nhắc lịch PT 24h/2h):** Tạo lịch PT `CONFIRMED` rơi đúng cửa sổ 24h và 2h (dùng `/__qa/clock` hoặc chạy job nhắc lịch) → hệ thống sinh đúng thông báo cho hội viên/PT liên quan.
- **`TC-UC16-003` (Sinh thông báo nhắc hạn gói 7d/3d & Chống trùng):** Tạo gói tập `ACTIVE` sắp hết hạn còn 7 ngày / 3 ngày và kích hoạt job chạy 2 lần liên tiếp → sinh đúng thông báo ở lần 1, không tạo bản ghi thông báo trùng lặp ở lần 2.
- **`TC-UC16-004` (Phân tách dữ liệu giữa các người dùng):** Hội viên A không nhìn thấy và không thể đánh dấu đã đọc thông báo thuộc về Hội viên B (`403`/`404`).

---

### 3.3. Nhóm 3 — 7 UC mới của PA5 (`UC09, UC11, UC12, UC14, UC17, UC18, UC19`)

Chi tiết đầy đủ kịch bản và điều kiện biên cho 7 UC này **đã được đặc tả rất kỹ trong [Tri-Kiem-thu.md](./Tri-Kiem-thu.md) (Mục 4.1 → 4.7)**. Bảng dưới đây tóm tắt **số ca khuyến nghị tối thiểu đưa vào Excel PA5** và **điểm cần chốt (Readiness Gate)** trước khi chạy:

| UC | Owner FE / BE | Số ca tối thiểu đề xuất | Các nhóm ca cốt lõi bắt buộc có trong Excel | Readiness Gate cần xác nhận trước khi chốt Pass |
|---|---|---:|---|---|
| **UC09** — QR hoàn thành buổi PT | Liệu (Mobile) / Hợp (BE) | **6 ca** | 1. Quét QR hợp lệ → `COMPLETED` + 1 `CommissionAccrual`; 2. Chưa đủ thời điểm (`< slot.endTime`); 3. QR hết hạn / dùng lại; 4. QR giả / sai chữ ký; 5. Sai role/ownership; 6. Retry cùng `requestId` không nhân đôi hoa hồng. | Chốt `D01` (TTL QR 60s, mốc giờ `slot.endTime`) & mức hoa hồng config (`50.000 VND`). |
| **UC11** — Báo cáo sự cố thiết bị | Liệu (Mobile + Web) / Hợp (BE) | **6 ca** | 1. Tra QR/mã + gửi phiếu kèm ảnh hợp lệ → đồng bộ Web Admin; 2. Mã/QR không tồn tại hoặc thiết bị `RETIRED`; 3. Loại `OTHER` thiếu mô tả / vượt số ảnh tối đa (3 ảnh); 4. Đã có phiếu `OPEN` không tạo trùng; 5. Retry cùng `requestId` / bổ sung phiếu sai chủ sở hữu; 6. Web Admin lọc `OPEN` & xem ảnh sau refresh. | Chốt `D02` (MIME/size ảnh 5 MiB), rate limit, xác nhận push FCM mô phỏng hay thật. |
| **UC12** — Thư viện bài tập | Quyền (Mobile) / Quang (BE) | **5 ca** | 1. Danh sách mặc định + tìm kiếm & lọc (`muscleGroup`, `equipmentCode`, `movementType`) + phân trang ổn định; 2. Không có kết quả trả rỗng (không báo lỗi giả); 3. Xem chi tiết + trạng thái thiết bị (`AVAILABLE`/`OUT_OF_ORDER`/`RETIRED`) + media lỗi có fallback; 4. ID không tồn tại (`EXERCISE_NOT_FOUND`); 5. Lịch sử cá nhân theo `exerciseId` không lộ sang tài khoản khác. | Quang bàn giao migration + seed Exercise catalog + `D03` (`exerciseId`). |
| **UC14** — Thể trạng & phục hồi | Quyền (Mobile) / Quang (BE) | **5–6 ca** | 1. Tiến độ 1RM/PR khớp công thức Epley (loại trừ set `W`, baseline không gắn PR); 2. Ranh giới recovery heatmap `<48h` (RED), `48h–72h` (YELLOW), `>72h` (GREEN) & `NO_DATA`; 3. Bộ lọc ngày (`from > to` bị chặn, đúng giờ VN); 4. Freshness (`CURRENT`/`STALE`) & refresh sau thêm log; 5. Cô lập dữ liệu giữa 2 Member; *(6. BMI/TDEE nếu D04 được chốt triển khai)*. | Chốt `D04` (có làm BMI/TDEE hay không) + nguồn timestamp `performedAt`. |
| **UC17** — Thống kê vận hành/doanh thu | Quyền (Web Admin) / Hợp (BE) | **5 ca** | 1. Phân quyền `REPORTS_VIEW` (Admin đủ quyền được xem; Admin thiếu quyền/PT/Member bị chặn); 2. Bộ lọc `from/to` & `bucket=DAY\|MONTH\|YEAR` + lỗi `from > to`; 3. Doanh thu (`CONFIRMED` trừ `refund`, bỏ `PENDING`) khớp bảng tính tay; 4. PT utilization (mẫu số 0 trả `null` thay vì chia 0) + Check-in theo giờ VN; 5. Kỳ rỗng / nguồn trễ hiện `dataStatus` đúng. | Chốt `D05` (quyền `REPORTS_VIEW`) và `D06` (`WorkingSlotHistory` / nullability). |
| **UC18** — Kế hoạch tập bằng AI | Liệu (Mobile) / Quang (BE) | **5 ca** | 1. Khảo sát hợp lệ → Preview `READY` (mọi bài thuộc UC12) → Confirm Apply thành công; 2. Validation thiếu trường / `daysPerWeek` không khớp `availableDays`; 3. An toàn sức khỏe: phân biệt `NOT_ANSWERED` vs `ANSWERED_NONE`, đau cấp tính dừng ở `SAFETY_REVIEW_REQUIRED`; 4. AI lỗi/timeout/output sai → `AI_UNAVAILABLE`/`AI_OUTPUT_REJECTED`, không tạo draft giả; 5. Idempotency `requestId` & conflict version khi apply 2 lần. | Chốt `D07` (TTL draft 24h), danh sách safety trigger, ghi rõ dùng Gemini thật hay mock adapter. |
| **UC19** — Tư vấn & đổi bài bằng AI | Quyền (Mobile) / Quang (BE) | **5 ca** | 1. Chat thường trả lời an toàn, không làm thay đổi buổi tập/plan; 2. Gợi ý đổi bài trả tối đa 3 bài hợp lệ thuộc UC12 đúng nhóm cơ/dụng cụ/thiết bị; 3. Hủy/đóng gợi ý không gây mutation; xác nhận đổi bài cập nhật đúng 1 lần, bảo toàn các hiệp đã tập; 4. Báo đau (`discomfortReported=true`) hoặc không có bài thay an toàn → cảnh báo, không tự đổi; 5. Conflict khi buổi tập đã đổi version / đã tập xong / sai chủ sở hữu. | Chốt trạng thái session cho phép đổi bài + liên kết `exerciseId` + `expectedSessionUpdatedAt`. |

---

## 4. Chuẩn mẫu biểu Excel & Quy tắc đối chiếu số liệu (Bắt buộc)

### 4.1. File 1: Bộ ca kiểm thử — `PA5-FitHub-Test-Cases.xlsx`
Dùng đúng cấu trúc của [test-cases template-v1.1.xlsx](../../PA4/test-cases%20template-v1.1.xlsx) gồm **2 sheet** (khuyến nghị gộp đủ 19 UC vào **1 workbook chính** để giảng viên chấm nhanh và dễ kéo công thức sang Test Report; nếu cần vẫn có thể để các sheet/file phụ nhưng file chính phải chứa đủ 19 UC):

1. **Sheet `Features`:**
   - Dòng 1: `Project: FitHub (NMCNPM-CQ2024-4)`
   - Dòng 2: `Team: 13`
   - Bảng tiêu đề (dòng 5): `ID | Feature Name | Description | Remark`
   - Điền đủ **19 dòng** từ `UC01` đến `UC19` (cột `Remark` ghi rõ nguồn: `Tái sử dụng PA4 + Regression PA5`, `Bổ sung UC PA4`, hoặc `Mới PA5`, kèm số ca và commit chạy).
2. **Sheet `Test cases`:**
   - Giữ đúng **10 cột chuẩn của mẫu**:
     1. `Function/Feature ID` (ví dụ `UC01`, `UC02`, ..., `UC19`)
     2. `Case ID` (quy ước thống nhất `TC-UCxx-001`, `TC-UCxx-002`, ...)
     3. `Test case name` (ngắn gọn, rõ tình huống)
     4. `Test step` (đánh số `1.`, `2.`, `3.`, ghi rõ tài khoản/dữ liệu đầu vào)
     5. `Expected Result (ER)` (rõ kết quả UI + HTTP code + trạng thái DB)
     6. `Actual Result` (**bắt buộc điền sau khi chạy**, ghi rõ kết quả quan sát thực tế)
     7. `Status` (**chỉ dùng đúng 2 giá trị cuối cùng:** `Passed` hoặc `Failed` — thống nhất 1 kiểu chữ trong toàn file)
     8. `Tester` (`Nguyễn Trần Minh Trí`)
     9. `Tested Date` (ngày thực tế chạy trên build PA5, định dạng thống nhất `dd/mm/yyyy`)
     10. `Remark` (ghi `Build SHA`, `Công cụ`, `Link evidence`, `Defect ID` nếu `Failed`, và ghi chú retest nếu từng lỗi rồi sửa đạt)
   - Giữa các UC có dòng phân nhóm giống mẫu: `Function 01: Đăng ký tài khoản & Xác thực OTP`, ..., `Function 19: Tư vấn & đổi bài bằng AI`.

### 4.2. File 2: Báo cáo kiểm thử — `PA5-FitHub-Test-Report.xlsx`
Dùng đúng cấu trúc của [test-report template-v1.1.xlsx](../../PA4/test-report%20template-v1.1.xlsx) gồm **2 sheet**:

1. **Sheet `Test summary report`:**
   - **Phần đầu (giữ đúng vị trí mẫu):** `Tester: Nguyễn Trần Minh Trí`, `Date: <ngày lập báo cáo>`.
   - **Mục 1 — Thông tin đợt kiểm thử:** Dự án, Nhóm 13, Build/Commit SHA chính thức, Phạm vi (`19/19 Use Cases`), Thời gian thực thi, Đường dẫn thư mục Evidence.
   - **Mục 2 — Môi trường thực thi:** OS, Node.js, PostgreSQL (`fithub_test`), Browser/Playwright, Web URL (`:5173`), Mobile Expo Web (`:8081`), API (`:3000`), chế độ AI/Storage/FCM (ghi rõ thật hay mô phỏng).
   - **Mục 3 — Bảng tổng kết kiểm thử (TRỌNG TÂM CHẤM ĐIỂM):**
     - Đặt 4 ô tổng hợp nổi bật ngay đầu mục (dùng công thức tham chiếu từ bảng chi tiết bên dưới):
       - **Tổng số Use Case đã kiểm thử:** `19`
       - **Tổng số ca kiểm thử (Total Test Cases):** `=SUM(...)`
       - **Số ca kiểm thử đạt (Passed):** `=SUM(...)` (kèm `% Pass`)
       - **Số ca kiểm thử không đạt (Failed):** `=SUM(...)` (kèm `% Fail`)
     - Kèm bảng phân rã chi tiết **19 dòng (`UC01` → `UC19`)** với các cột: `UC ID | Tên Use Case | Tổng số ca | Passed | Failed | Tỷ lệ đạt (%) | Số Bug phát hiện | Ghi chú`.
   - **Mục 4 — Đánh giá & Kết luận nghiệm thu:** Tổng hợp số bug theo mức độ (`Critical / High / Medium / Low`), trạng thái (`Open / Closed`), nhận xét chất lượng sản phẩm trước buổi demo `19/12/2026`.
2. **Sheet `Bug report`:**
   - Giữ đúng **9 cột chuẩn của mẫu**:
     `Defect ID | Defect Title | Defect Description | Function ID | Severity | Reported By | Date Reported | Status | Comment`
   - Quy ước mã lỗi: `BUG-PA5-UCxx-001` (riêng bug cũ từ PA4 giữ mã gốc `BUG-UC05-002` để dễ truy vết).
   - **Quy tắc ràng buộc bắt buộc (kiểm tra 2 chiều trước khi nộp):**
     1. **Mọi ca `Failed` trong `PA5-FitHub-Test-Cases.xlsx` bắt buộc phải có ít nhất 1 bug tương ứng (thường là `Status = Open`) trong `Bug report`**, và 2 file phải ghi chéo `Defect ID` ↔ `Case ID`.
     2. Các bug phát hiện trong quá trình test PA5 đã được dev sửa và Trí retest thành công: giữ lại dòng bug đó trong `Bug report` với `Status = Closed` (ghi rõ commit fix + ngày retest ở cột `Comment`), còn ca kiểm thử tương ứng cập nhật thành `Passed` (ghi rõ trong `Remark`: *Lần 1 Fail theo BUG-..., đã retest Pass trên build `<sha>`*). Điều này chứng minh quá trình test thật sự tìm và sửa được lỗi!

---

## 5. Hướng dẫn dựng môi trường & Quy trình thực thi

### 5.1. Khởi chạy hệ thống kiểm thử cô lập (trên `fithub_test`)
Thực hiện tại `D:\DoAnNMCNPM\Group13-FitHub\src` (tham khảo chi tiết trong [src/README.md](../../Group13-FitHub/src/README.md)):

```powershell
# 1. Cài dependencies & build shared contracts
npm ci

# 2. Terminal 1 — Khởi động PostgreSQL cục bộ (cổng 55432, giữ mở suốt quá trình test)
npm run db:local

# 3. Terminal 2 — Nạp schema + seed và chạy API (đảm bảo trỏ DB fithub_test khi test QA)
npm run db:prepare
npm run dev:api

# 4. Terminal 3 — Khởi chạy Web Admin / PT (http://127.0.0.1:5173)
npm run dev:web

# 5. Terminal 4 — Khởi chạy Mobile trên Expo Web (http://localhost:8081)
npm run dev:mobile   # sau đó nhấn phím w
```

- **Kiểm tra bộ test có sẵn trong repo trước khi chạy tay/script QA:**
  ```powershell
  npm run typecheck
  npm run db:test
  npm run test:e2e
  npm run test:mobile
  ```
- **Lưu ý bảo vệ dữ liệu:** Luôn xác minh `DATABASE_URL` trỏ vào `127.0.0.1:55432/fithub_test` (tuyệt đối không chạy test phá dữ liệu lên Supabase/production). Che toàn bộ token, mật khẩu thật, API key (Gemini/Resend/Storage) trước khi chụp ảnh màn hình hoặc lưu JSON evidence.

### 5.2. Tài khoản seed mặc định có thể dùng ngay
*(Mật khẩu chung: `FitHubDemo!2026`)*
- **Admin:** `admin@fithub.vn` (`0900000001`)
- **Trainer (`PT001`):** `trainer@fithub.vn` (`0900000002`)
- **Member có gói `ACTIVE` (`HV002`):** `hoangnam@example.com` (`0902345678`)
- **Member chưa có gói (`HV001`):** `minhanh@example.com` (`0901234567`)
- **Member hết hạn (`HV004`):** `expired@example.com` (`0904567890`)
- **Member bị khóa (`HV005`):** `locked@example.com` (`0905678901`)
- **Member chờ xác thực (`HV003`):** `thuha@example.com` (`0903456789`)

*(Với các ca phá dữ liệu, concurrency hoặc rate limit, tạo fixture riêng có tiền tố `QA-PA5-<UC>-...` giống cách Trí đã làm rất tốt ở PA4).*

### 5.3. Quy trình thực thi 4 bước cho mỗi đợt chạy
1. **Bước 1 — Chốt build & Smoke test:** Ghi lại `git rev-parse HEAD`, trạng thái `git status`, kiểm `GET /api/health`, đăng nhập thử cả 3 vai trò (Admin Web, PT Web, Member Mobile) và lưu ảnh vào `evidence/<commit-sha>/smoke/`.
2. **Bước 2 — Thực thi cuốn chiếu Nhóm 1 & Nhóm 2 (12 UC PA4):** Chạy 9 UC bổ sung + regression 3 UC cũ; ghi ngay `Actual Result`, `Status`, `Tester`, `Tested Date` và lưu evidence (`PNG` giao diện + `JSON` response/DB).
3. **Bước 3 — Thực thi Nhóm 3 (7 UC PA5):** Chỉ đưa vào chạy khi UC đạt readiness gate (FE + BE đã ghép API thật). Nếu còn tính năng chưa chốt/lỗi chặn, báo ngay owner (`Hợp / Quang / Liệu / Quyền`) và log bug sớm để kịp fix trước ngày đóng băng build.
4. **Bước 4 — Triage, Retest & Chốt báo cáo:** Họp ngắn với dev phân loại bug `Critical/High` cần sửa ngay trước demo `19/12`. Chạy **đợt nghiệm thu cuối trên 1 commit thống nhất** sau khi merge hết bản vá, cập nhật lại `PA5-FitHub-Test-Cases.xlsx` và `PA5-FitHub-Test-Report.xlsx`.

---

## 6. Lộ trình đề xuất theo mốc thời gian (01/12/2026 → 22/12/2026)

| Giai đoạn | Thời gian | Đầu việc cụ thể của Trí | Đầu ra cần hoàn tất |
|---|---|---|---|
| **Đợt 1: Chuẩn hóa & Làm sớm PA4** | `01/12 – 05/12` | Dựng khung file `PA5-FitHub-Test-Cases.xlsx` (sheet `Features` 19 UC + copy 24 ca Nhóm 1). Viết mới 36 ca cho **9 UC Nhóm 2** (`UC01, 02, 04, 06, 07, 10, 13, 15, 16`) và chạy thử trước trên build hiện tại. | 60 ca PA4 đã viết xong & chạy thử đợt 1; mở sớm các bug PA4 (nếu có). |
| **Đợt 2: Thiết kế 7 UC PA5** | `06/12 – 09/12` | Cùng nhóm chốt `D01–D08`. Hoàn thiện ~35–42 ca cho **7 UC Nhóm 3** (`UC09, 11, 12, 14, 17, 18, 19`) vào workbook. Chuẩn bị script seed fixture & `/__qa/clock`. | Bộ Test Cases dự thảo đủ **19/19 UC (~95–102 ca)** được FE/BE owner review xong. |
| **Đợt 3: Test tích hợp PA5 & Báo lỗi** | `10/12 – 14/12` | Khi dev bàn giao từng UC PA5, thực thi ngay và ghi nhận lỗi vào `Bug report` để dev kịp sửa cuốn chiếu. | Toàn bộ lỗi `Critical/High` của 7 UC PA5 được phát hiện và chuyển dev xử lý. |
| **Đợt 4: Đóng băng build & Nghiệm thu cuối** | `15/12 – 17/12` | Dev đóng băng build PA5. Trí chạy lại **toàn bộ 19 UC (Regression + Retest)** trên cùng 1 commit SHA, thu thập đủ evidence. Tổng hợp số liệu sang `PA5-FitHub-Test-Report.xlsx`. | Hoàn thiện bản chạy chính thức (0 `Not Run`), gửi số liệu kiểm thử cho nhóm làm slide thuyết trình. |
| **Đợt 5: Hỗ trợ thuyết trình & Đóng gói nộp bài** | `18/12 – 22/12` | `18/12`: Chốt slide phần Kiểm thử cho buổi thuyết trình `19/12/2026`. `20–21/12`: Rà soát chéo 100% file Excel, chính tả, định dạng, link evidence, ghép vào thư mục `PA5-Group13/Kiem_thu/`. | Nộp gói hoàn chỉnh trước hạn `22/12/2026`. |

---

## 7. Cấu trúc thư mục bàn giao & Checklist tự rà trước khi nộp

### 7.1. Cấu trúc thư mục bàn giao cho gói `PA5-Group13.zip`
```text
PA5-Group13/
└─ Kiem_thu/
   ├─ PA5-FitHub-Test-Cases.xlsx        # Đủ 19 UC (sheet Features + sheet Test cases)
   ├─ PA5-FitHub-Test-Report.xlsx       # Sheet Test summary report + sheet Bug report
   ├─ FitHub-Group13-TestPlan-PA5.docx  # (Do Quyền phụ trách cập nhật từ bản PA4 v1.6)
   └─ evidence/
      └─ <commit-sha>/
         ├─ smoke/                      # Health, git rev-parse, DB config, login 3 role
         ├─ UC01/ ... UC19/             # Thư mục minh chứng theo từng Case ID
```

### 7.2. Checklist 12 điểm tự kiểm tra trước khi bàn giao (đảm bảo trọn 30/30 điểm Phần b)
- [ ] **Đủ 19/19 Use Cases** đã hiện thực có mặt trong cả sheet `Features` và sheet `Test cases`.
- [ ] **Mỗi UC có tối thiểu ≥ 3 ca kiểm thử** (không có UC nào chỉ có 1–2 ca).
- [ ] **24 ca PA4** (`UC03, UC05, UC08`) đã được chạy lại regression trên build PA5 mới nhất.
- [ ] **100% ca kiểm thử đã được thực thi:** không có dòng nào trống `Actual Result`, `Status`, `Tester`, `Tested Date`, và không còn trạng thái `Not Run`.
- [ ] Giá trị cột `Status` thống nhất chuẩn (`Passed` / `Failed`), không lẫn chữ viết tắt hoặc sai chính tả làm sai công thức đếm.
- [ ] Sheet `Test summary report` hiển thị rõ đủ **4 chỉ số bắt buộc**: Số UC đã kiểm thử, Tổng số ca, Số ca `Passed`, Số ca `Failed`.
- [ ] Các con số tổng trên `Test summary report` **khớp tuyệt đối 100%** với dữ liệu đếm trực tiếp từ `PA5-FitHub-Test-Cases.xlsx`.
- [ ] **Mỗi ca có `Status = Failed` đều có ít nhất 1 `Defect ID` tương ứng** trong sheet `Bug report` và được dẫn chiếu chéo rõ ràng.
- [ ] Mỗi lỗi trong `Bug report` có đủ 9 cột mẫu, có bước tái hiện rõ ràng, `Severity` hợp lý và `Status` cập nhật đúng thực tế sau retest (`Open` / `Closed`).
- [ ] `BUG-UC05-002` từ PA4 đã được kiểm tra lại và cập nhật trạng thái rõ ràng trong `Bug report`.
- [ ] Toàn bộ screenshot/JSON minh chứng không chứa mật khẩu thật, JWT token, API key hay dữ liệu nhạy cảm.
- [ ] Số liệu trong `PA5-FitHub-Test-Report.xlsx` đồng bộ 100% với slide phần **Kiểm thử phần mềm** sẽ dùng cho buổi thuyết trình `19/12/2026`.
