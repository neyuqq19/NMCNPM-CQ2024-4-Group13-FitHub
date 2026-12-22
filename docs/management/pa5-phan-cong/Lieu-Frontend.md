# PA5 — Đặc tả công việc Frontend của Võ Nhật Liệu

**Phiên bản:** 0.3 · **Ngày cập nhật:** 27/11/2026  
**Phụ trách:** Liệu · **Backend phối hợp:** Hợp (UC09, UC11), Quang (UC18) · **Kiểm thử:** Trí

## 1. Mục tiêu và phạm vi sở hữu

Liệu chịu trách nhiệm hoàn thiện giao diện cho ba luồng:

| Use case | Client Liệu phụ trách | Kết quả người dùng phải đạt được |
|---|---|---|
| UC09 — Xác nhận hoàn thành buổi PT | Mobile hội viên | Hội viên xác thực QR cho lịch PT của mình; chỉ hiện hoàn tất sau khi API xác nhận lịch thành `COMPLETED`. |
| UC11 — Báo cáo sự cố thiết bị | Mobile hội viên và Web Admin | Hội viên tạo/theo dõi phiếu sự cố; Admin tìm và xem phiếu được gửi lên. Đây không phải giao diện xử lý sửa chữa thiết bị của UC10. |
| UC18 — Kế hoạch tập bằng AI | Mobile hội viên | Hội viên nhập mục tiêu và giới hạn tập, xem bản nháp đã được kiểm định, rồi chủ động xác nhận áp dụng. |

Phạm vi này là frontend. Liệu không tự sửa schema, quyền truy cập hay thuật toán ở backend; không thay đổi hành vi các UC khác ngoài phần cần thiết để gắn điều hướng. Mọi endpoint/DTO ghi “đề xuất” trong API contracts là **chưa có cam kết đã triển khai**; chỉ tích hợp sau khi backend owner xác nhận contract và cập nhật `@fithub/contracts`.

## 2. Hiện trạng mã nguồn cần biết trước khi sửa

Repository được tham chiếu là `D:\DoAnNMCNPM\Group13-FitHub\src`.

| Hiện trạng đã rà trong source | Hệ quả đối với task |
|---|---|
| Mobile dùng React Native/Expo; route được quản lý qua `mobile-client/App.tsx`, `src/types.ts`, `src/navigation/index.ts`. Các màn nghiệp vụ hiện là panel như `CheckInPanel.tsx`, `PtBookingPanel.tsx`. | Bổ sung panel và route theo cách hiện có; không dựng navigation stack mới nếu chưa cần. Giữ nguyên các route và đăng nhập hiện tại. |
| `loginMobile` và khôi phục session chỉ chấp nhận role `MEMBER`. `PtBookingPanel` là luồng hội viên đặt PT, không phải màn hình cho PT phát hành QR. | Không giả định PT có thể đăng nhập ứng dụng mobile để tạo QR. Phải chốt nơi PT hiển thị QR ở mục 8 trước khi coi luồng UC09 hoàn chỉnh. |
| Mobile có `react-native-qrcode-svg` để **vẽ** QR; `mobile-client/package.json` chưa có thư viện quét QR/camera. | Trước khi làm camera scanner, kiểm tra tương thích Expo SDK hiện dùng và thống nhất dependency. Nếu chưa thể thêm scanner, cần UI nhập payload/mã thủ công theo contract và ghi đây là phương án dự phòng, không tuyên bố đã quét QR bằng camera. |
| API mobile đi qua `src/api.ts` (`mobileRequest`, token, timeout, lỗi); Web Admin dùng `src/services/api.service.ts`. Shared DTO nằm trong `src/shared/src/index.ts`. | Thêm hàm API tại lớp service tương ứng và dùng kiểu từ `@fithub/contracts`; tránh `fetch` trực tiếp trong component hoặc định nghĩa DTO trùng ở từng client. |
| Web có đăng nhập cho `ADMIN` và `TRAINER`, route thiết bị trong `web-client/src/App.tsx`, màn thiết bị trong `pages/Equipments.tsx`. | UC11 Admin nên gắn vào điều hướng/nhóm thiết bị hiện có. Màn tiếp nhận sự cố chỉ đọc danh sách/chi tiết; không thay luồng bảo trì UC10. |
| Shared hiện có `AppointmentDto` và kiểu thiết bị/sự cố cũ; contract UC09/11/18 có các field/endpoint mới đang ở dạng đề xuất. | Liệu cần rà từng khác biệt với backend owner trước tích hợp. Không ép kiểu `as` để che mismatch và không đưa fixture/mock lên môi trường như dữ liệu thật. |

### Các tệp dự kiến cần đọc hoặc sửa

- Mobile: `mobile-client/App.tsx`, `src/types.ts`, `src/navigation/index.ts`, `src/api.ts`, `src/CheckInPanel.tsx`, `src/PtBookingPanel.tsx`, `src/HomePanel.tsx`, `src/theme.ts`.
- Web UC11: `web-client/src/App.tsx`, `src/pages/Equipments.tsx`, `src/services/api.service.ts`, `src/styles.css`.
- DTO dùng chung: `shared/src/index.ts` — chỉ cập nhật qua phối hợp với backend owner; không tự phát hành contract riêng.
- Hợp đồng tham chiếu: [UC09](./api-contracts/UC09-completion-qr.md), [UC11](./api-contracts/UC11-equipment-incident.md), [UC18](./api-contracts/UC18-ai-training-plan.md), [quyết định PA5](./api-contracts/00-CAC-QUYET-DINH-PA5.md).

## 3. Cách làm chung cho cả ba UC

1. **Rà UI trước:** chạy ứng dụng, tìm entry point, component, kiểu dữ liệu và request đang dùng; ghi ngắn phần tái sử dụng và phần mới trong PR.
2. **Chốt giao kèo trước tích hợp:** xác nhận route, role, DTO, mã lỗi, dữ liệu rỗng, phân trang, cách upload và idempotency với backend owner. Không tự đổi API khi backend đang làm.
3. **Tách UI khỏi truy cập mạng:** component giữ state trình bày; hàm service tạo request, parse lỗi theo `code`, gắn token và dùng đúng kiểu shared.
4. **Mỗi màn phải có đủ trạng thái:** loading, dữ liệu, empty, lỗi có thể thử lại, lỗi không thể thử lại, submit đang chạy, thành công. Không để spinner vô hạn hoặc giữ dữ liệu cũ như thể vừa được xác nhận.
5. **Chống gửi lặp:** tạo `requestId` cho một hành động nghiệp vụ; retry do mất mạng dùng lại cùng ID và payload. Chỉ tạo ID mới khi người dùng bắt đầu một hành động mới.
6. **Bảo vệ dữ liệu:** không log access token, QR payload, câu trả lời sức khỏe hoặc thông tin cá nhân; không lưu payload QR hay câu trả lời sức khỏe lâu dài ở client nếu chưa có quyết định.
7. **Tương thích giao diện hiện tại:** dùng theme, component, formatter, safe-area và điều hướng đang có; kiểm tra màn hình hẹp, bàn phím che form, chữ dài, quyền truy cập camera và nút có thể thao tác bằng screen reader.

## 4. UC09 — Hoàn tất buổi PT bằng QR

### 4.1 Mục tiêu và luồng người dùng

Luồng nghiệp vụ là hai phía: PT lấy QR cho đúng lịch; hội viên quét/xác nhận. API hiện có lịch hẹn nhưng API phát hành QR, xác nhận và trả commission là phần mới theo contract.

1. Hiển thị danh sách lịch của hội viên từ `GET /api/appointments/my`; chỉ cho chọn lịch `CONFIRMED` phù hợp quy tắc hoàn tất mà backend chốt.
2. PT chọn lịch của chính PT và yêu cầu phát hành QR. QR phải gắn với `appointmentId`/PT do server xác thực; giao diện không tự tạo payload hợp lệ.
3. Hiển thị QR đang hiệu lực cùng mã lịch, tên hai bên, ngày/giờ buổi tập và đồng hồ hết hạn.
4. Hội viên mở chức năng xác nhận, quét QR hoặc nhập payload dự phòng, kiểm tra tóm tắt lịch rồi xác nhận.
5. Gửi xác nhận lên API. Thành công chỉ khi response trả appointment có `status: COMPLETED`; sau đó hiện biên nhận trạng thái hoàn tất.

### 4.2 Giao diện và trạng thái

| Màn/khối | Nội dung và thao tác | Trạng thái bắt buộc |
|---|---|---|
| Chọn lịch hội viên | Lịch, PT, ngày/giờ, trạng thái; nút “Quét mã xác nhận” chỉ ở lịch phù hợp. | Đang tải; chưa có lịch; lỗi tải/thử lại; lịch không hợp lệ/đã hoàn tất. |
| PT phát hành QR | Tóm tắt lịch đã chọn, nút tạo QR, QR, giờ hết hạn theo `serverNow` và `expiresAt`. | Đang tạo; QR hiện tại; hết hạn với nút tạo mới; lịch không còn xác nhận được; lỗi mạng/thử lại. |
| Quét/xác nhận | Camera/khung quét, hướng dẫn quyền camera; sau khi nhận mã hiện chi tiết lịch và nút xác nhận rõ ràng. | Chờ quét; permission denied; payload không hợp lệ; QR hết hạn; QR không khớp lịch; đang gửi; lỗi; thành công. |
| Biên nhận | Mã lịch, PT, giờ tập, `COMPLETED`. | Không hiển thị thành công trước API; không hiển thị số tiền hoa hồng cho hội viên. |

### 4.3 API và quy tắc giao diện

- Đọc [contract UC09](./api-contracts/UC09-completion-qr.md). Endpoint đề xuất: `POST /api/appointments/:appointmentId/completion-qr` và `POST /api/appointments/:appointmentId/confirm-completion`.
- Phát hành request gồm `requestId`; xác nhận gồm `requestId` và `qrPayload`. Không gửi `memberId`/`trainerId` để quyết định quyền; server lấy chủ thể từ token.
- Tính countdown theo chênh lệch `expiresAt - serverNow`, không hardcode TTL. Khi hết hạn, vô hiệu hóa nút xác nhận và yêu cầu lấy mã mới.
- Lỗi cần ánh xạ riêng: `INVALID_SESSION`, `FORBIDDEN`, `APPOINTMENT_NOT_FOUND`, `APPOINTMENT_NOT_CONFIRMABLE`, `QR_INVALID`, `QR_EXPIRED`, `NETWORK_ERROR`. Message hiển thị thân thiện nhưng rẽ nhánh theo `code`.
- PT không có nút “đánh dấu đã hoàn tất”. Hội viên chỉ xác nhận QR; backend chịu trách nhiệm chuyển trạng thái, chống dùng lại và ghi đúng một khoản tích lũy hoa hồng. UI không tính lại 50.000 VND và không xử lý thanh toán.
- Nếu response xác nhận mất do timeout, retry cùng `requestId`; sau lỗi không xác định có thể tải lại lịch trước khi cho thao tác tiếp để tránh báo sai.

### 4.4 Điều kiện nghiệm thu UC09

- [ ] Lịch không phải `CONFIRMED` không thể gửi yêu cầu hoàn tất.
- [ ] QR hết hạn theo thời điểm server trả về; đổi phút/đóng mở màn không làm sống lại QR cũ.
- [ ] Payload sai, QR của lịch khác, QR hết hạn hoặc đã dùng không hiện thành công.
- [ ] Hội viên không sở hữu lịch không thể hoàn tất lịch đó; frontend hiển thị lỗi API rõ ràng.
- [ ] Double tap và retry không tạo hai kết quả/hoa hồng; nút bị khóa trong lúc gửi.
- [ ] Chỉ response `COMPLETED` mới mở biên nhận thành công.
- [ ] Màn hình/flow PT phát QR có client và owner rõ ràng trước khi QA nghiệm thu cả UC.

## 5. UC11 — Báo cáo sự cố thiết bị

### 5.1 Mobile hội viên: tra thiết bị và gửi phiếu

Entry point là một hành động rõ trong khu vực dịch vụ/thiết bị của Mobile; không thêm mục bottom navigation nếu chỉ phục vụ một form. Luồng:

1. Hội viên mở “Báo sự cố thiết bị”.
2. Chọn quét QR thiết bị hoặc nhập mã thiết bị thủ công.
3. Sau lookup, xác nhận đúng tên, mã, khu vực và trạng thái thiết bị trước khi tạo phiếu. Thiết bị `RETIRED` không được nhận phiếu mới.
4. Chọn loại sự cố; nếu chọn `OTHER`, bắt buộc mô tả. Có thể đính kèm tối đa 3 ảnh theo UCSpec.
5. Xem lại thông tin, gửi một lần; sau phản hồi hiển thị mã phiếu, thời điểm, trạng thái và thông tin thiết bị.
6. Nếu đã có phiếu `OPEN`, mở phiếu đang tồn tại và cho phép bổ sung theo contract đã chốt; không tạo mới âm thầm.

**Loại sự cố theo contract đề xuất:** `CABLE_DAMAGED`, `WEIGHT_STACK_JAMMED`, `PAD_TORN`, `SAFETY_PIN_BROKEN_OR_LOOSE`, `OTHER`. Nhãn tiếng Việt do Liệu hiển thị; enum truyền qua API giữ nguyên mã. Không cho client chọn severity nếu backend tự suy ra.

### 5.2 Upload và phản hồi

- Contract đề xuất `POST /api/equipment-incidents/lookup`, `POST /api/equipment-incidents`, endpoint bổ sung phiếu và endpoint upload ảnh. Chỉ kết nối sau khi Hợp chốt upload (multipart hay URL ký sẵn), MIME/size limit, cách lấy URL xem ảnh và mã lỗi.
- Request tạo phiếu dùng `requestId`, `equipmentId`, `incidentType`, `description`, `imageIds`. Không gửi base64 trong JSON.
- Kết quả bình thường có phiếu `OPEN` và thiết bị `OUT_OF_ORDER`: hiển thị “Đã ghi nhận, thiết bị đang ngừng sử dụng”.
- Kết quả `needsVerification: true`: phiếu đã nhận nhưng cần xác minh; không khẳng định thiết bị đã đổi trạng thái hoặc đã được sửa.
- Các lỗi tối thiểu: `EQUIPMENT_NOT_FOUND`, `EQUIPMENT_RETIRED`, `INCIDENT_ALREADY_OPEN`, `VALIDATION_ERROR`, `IDEMPOTENCY_KEY_REUSED`, `FORBIDDEN`, `NETWORK_ERROR`.
- Với ảnh: hiện tiến độ từng ảnh, thumbnail/xóa trước gửi, lỗi upload theo từng file; không làm mất mô tả/loại sự cố khi retry. Giới hạn chọn 3 ảnh ở giao diện nhưng backend vẫn là nơi kiểm tra cuối.

### 5.3 Web Admin: tiếp nhận và xem phiếu

- Đặt entry point trong vùng “Thiết bị” hiện có. Trang đầu mặc định lọc phiếu `OPEN`, có trạng thái tổng tải, empty, lỗi/thử lại và phân trang theo `page/pageSize`.
- Bảng danh sách hiển thị tối thiểu mã phiếu, mã/tên thiết bị, khu vực, loại sự cố, người báo, thời điểm, trạng thái và cờ cần xác minh nếu backend trả field đó.
- Trang/khung chi tiết hiển thị đầy đủ mô tả, ảnh, thiết bị, người gửi, thời gian và trạng thái; điều hướng quay lại danh sách giữ bộ lọc/trang hiện tại.
- Tải mới sau khi quay lại hoặc có thao tác refresh; không tuyên bố push notification thật. Nếu API danh sách không có polling/push thì chỉ làm refresh chủ động.
- Admin chỉ tiếp nhận/xem trong UC11. Không thêm nút sửa chữa, đóng bảo trì, đổi trạng thái thiết bị hoặc xóa phiếu; các hành động đó thuộc UC10 và cần contract riêng.

### 5.4 Điều kiện nghiệm thu UC11

- [ ] Quét QR hoặc nhập mã trả về đúng thiết bị; lỗi mã không làm form giữ lại thông tin thiết bị trước đó như thể đã tra thành công.
- [ ] `OTHER` không gửi được khi thiếu mô tả; giới hạn chọn ảnh không quá 3.
- [ ] Gửi lại cùng request sau timeout không tạo phiếu trùng.
- [ ] Trạng thái `needsVerification` được diễn đạt khác với thiết bị đã bị đưa `OUT_OF_ORDER`.
- [ ] Mobile có empty/error/success và phục hồi dữ liệu form khi upload thất bại.
- [ ] Web Admin xem được danh sách nhiều trang, empty, lỗi API và chi tiết phiếu; không có thao tác bảo trì UC10.
- [ ] Quyền Member, Trainer và Admin được hiển thị/cho phép đúng theo contract; backend vẫn là nơi quyết định quyền.

## 6. UC18 — Tạo và áp dụng kế hoạch tập bằng AI

### 6.1 Luồng Mobile

1. Từ khu vực kế hoạch/tiến độ, mở khảo sát tạo kế hoạch.
2. Nhập mục tiêu (`MUSCLE_GAIN`, `FAT_LOSS`, `FITNESS`), số ngày 2–6, đúng số ngày tập trong tuần, thời lượng 45 hoặc 60 phút, dụng cụ có sẵn và khai báo giới hạn sức khỏe.
3. Hiển thị màn rà soát câu trả lời trước khi gửi; giải thích rõ “chưa trả lời” khác “không có hạn chế”.
4. Gửi preview. Trong khi chờ AI, khóa gửi lặp nhưng cho hủy quay lại nếu request còn có thể hủy an toàn.
5. Hiển thị bản nháp theo từng ngày/buổi: bài tập, nhóm cơ, số hiệp, số lần, thời gian nghỉ, tổng thời lượng và cảnh báo kiểm định.
6. Hội viên chọn chỉnh đầu vào/tạo lại hoặc xác nhận áp dụng. Không tự áp dụng ngay sau preview.
7. Trước khi apply, hiện hộp xác nhận có mục tiêu/số buổi và nhắc kế hoạch mới sẽ trở thành kế hoạch hiện tại. Sau API thành công mới hiện trạng thái `APPLIED`.

### 6.2 Ràng buộc dữ liệu và an toàn

- Theo [contract UC18](./api-contracts/UC18-ai-training-plan.md), preview body gồm `requestId`, `goal`, `daysPerWeek`, `availableDays`, `sessionMinutes`, `equipmentCodes`, `healthDisclosure`.
- UI kiểm tra sớm: `daysPerWeek` từ 2 đến 6; khớp số ngày đã chọn; thời lượng chỉ 45/60; không gửi giới hạn sức khỏe chưa được người dùng xác nhận như thể câu trả lời là “không”. Backend kiểm tra lại.
- Không gửi tên, email, điện thoại hoặc toàn bộ profile sang AI. Không nhúng Gemini key/prompt trong app. Client chỉ gọi API FitHub.
- Kết quả chỉ hiển thị sau validation server. Nếu `SAFETY_REVIEW_REQUIRED` hoặc `AI_OUTPUT_REJECTED`, giải thích cần đánh giá thêm và không có nút bỏ qua để apply.
- Draft có `version`. Khi tạo lại, response cũ không được ghi đè draft mới. Apply gửi `expectedVersion`; `DRAFT_VERSION_CONFLICT` yêu cầu tải lại hoặc tạo preview mới.
- Contract hiện chưa định nghĩa endpoint sửa trực tiếp từng bài trong draft. Mặc định giao diện “Chỉnh kế hoạch” quay lại form đầu vào và tạo preview mới; không cho sửa các set/reps trong draft cục bộ rồi giả vờ server đã lưu. Muốn sửa từng bài phải để Quang bổ sung contract trước.
- Nếu người dùng đã có kế hoạch, tải kế hoạch hiện tại qua endpoint đã chốt; phân biệt `null` (chưa có) với lỗi tải và danh sách rỗng.

### 6.3 Trạng thái/lỗi cần trình bày

| Mã/trạng thái | Hành vi UI |
|---|---|
| `VALIDATION_ERROR` | Đánh dấu field tương ứng; giữ câu trả lời để sửa. |
| `SAFETY_REVIEW_REQUIRED` | Hiện cảnh báo an toàn; dừng luồng apply. |
| `AI_OUTPUT_REJECTED`, `AI_UNAVAILABLE` | Giữ form, cho thử lại/tạo lại theo request mới khi server cho phép; không dựng kế hoạch giả. |
| `DRAFT_NOT_FOUND` | Thông báo bản nháp hết hiệu lực/không còn; quay về form tạo mới. |
| `DRAFT_VERSION_CONFLICT` | Không apply bản cũ; tải bản hiện hành hoặc tạo preview lại. |
| `NETWORK_ERROR` khi preview/apply | Giữ nội dung nhập; preview retry cùng requestId; kiểm tra trạng thái hiện tại trước khi khởi tạo hành động mới sau timeout apply. |

### 6.4 Điều kiện nghiệm thu UC18

- [ ] Không gửi preview khi số ngày không khớp hoặc ngoài giới hạn.
- [ ] Trạng thái sức khỏe `NOT_ANSWERED`, `ANSWERED_NONE`, `HAS_LIMITATIONS` không bị gộp thành một.
- [ ] Bản nháp hiển thị đúng dữ liệu API; cảnh báo an toàn nổi bật và không thể bypass.
- [ ] Người dùng phải xác nhận rõ ràng trước apply; double tap/retry không tạo hai kế hoạch.
- [ ] Request apply có đúng `draftId`, `requestId`, `expectedVersion`; chỉ response `APPLIED` mới hiện thành công.
- [ ] Tạo preview mới không cho response cũ thay thế kết quả mới.
- [ ] UI không lộ thông tin cá nhân, prompt hay khóa Gemini.

## 7. Tích hợp, kiểm tra và bàn giao cho Trí

### 7.1 Gói thay đổi dự kiến

Mỗi UC bàn giao tối thiểu:

1. Các panel/page và route/entry point cần thiết, dùng component style hiện có.
2. Hàm gọi API trong service layer, DTO từ `@fithub/contracts`, ánh xạ lỗi theo mã.
3. Trạng thái loading/empty/error/success và thông báo người dùng.
4. Kiểm tra frontend phù hợp với dự án (typecheck/build và test UI nếu repo đã có harness); không sửa test để bỏ qua lỗi.
5. Ghi chú API đã tích hợp, API còn mock/chưa có, cấu hình/quyền camera, fixture cần thiết và cách mở từng luồng.

### 7.2 Kịch bản trình diễn giao cho QA

- **UC09:** một PT và hội viên có lịch `CONFIRMED`; phát QR; xác nhận hợp lệ; QR hết hạn; QR sai lịch; thử retry/double tap; kiểm tra trạng thái cuối từ API.
- **UC11:** thiết bị hoạt động, thiết bị nghỉ hỏng/đã nghỉ hưu; loại sự cố chuẩn và `OTHER`; không mô tả; 0–3 ảnh; phiếu đã mở; bị giới hạn tần suất/cần xác minh; Admin mở danh sách và xem chi tiết.
- **UC18:** form hợp lệ; ngày tập lệch số ngày; chưa trả lời sức khỏe; có giới hạn cần review; AI timeout; bản nháp hợp lệ; apply; draft version cũ.

Liệu bàn giao cho Trí danh sách tài khoản/role, fixture ID đã được backend cấp, bước tạo dữ liệu, dữ liệu có thể tái sử dụng, expected result và cách dọn dữ liệu. Không dùng tài khoản thật hoặc tự ghi ID đoán vào tài liệu.

### 7.3 Định nghĩa hoàn tất

- Ba luồng được nối API thật đã được backend owner triển khai; phần còn mock ghi rõ và không tính là tích hợp.
- Contract khớp spec và `@fithub/contracts`; thay đổi contract có cập nhật tài liệu/shared types cùng PR.
- Các điều kiện nghiệm thu tương ứng được kiểm tra trên môi trường đã thống nhất; vấn đề còn mở có mã/ghi chú và người nhận xử lý.
- PR/commit nêu UC, màn hình, endpoint, cách chạy/kiểm tra và ảnh minh chứng; không commit `.env`, access token, QR còn hạn hoặc dữ liệu sức khỏe.

## 8. Điểm phải chốt trước khi bắt đầu tích hợp

| Điểm chặn | Hiện trạng | Hướng đề xuất để nhóm chốt |
|---|---|---|
| Ai/đâu phát hành QR UC09? | Mobile chỉ đăng nhập MEMBER; PT dùng Web. Task phân công ghi Liệu—Mobile nhưng backend contract yêu cầu role TRAINER phát hành. | Phát QR từ màn PT trên Web đang có (`PtBookings.tsx`) và chốt ai sở hữu phần UI đó; hoặc đổi phạm vi/role có quyết định rõ. Không bắt đầu tích hợp end-to-end khi chưa có màn phát QR thuộc một owner. |
| Quét QR ở Mobile | Có thư viện dựng QR, chưa có scanner. | Chốt thêm dependency quét tương thích Expo SDK hay nhập mã/payload thủ công làm fallback; QA phải biết cấu hình nào đang kiểm thử. |
| UC11 ảnh | UCSpec cho tối đa 3 ảnh; contract chưa chốt transport, MIME, kích thước, URL đọc. | Hợp chốt upload contract/response và quyền truy cập ảnh trước khi Liệu làm upload. |
| UC11 incident đang mở | Contract nói có thể trả phiếu mở hiện hữu và bổ sung, nhưng UI cần biết response phân biệt phiếu vừa tạo với phiếu cũ ra sao. | Backend chốt response flag/status và quyền bổ sung; Liệu không suy đoán dựa trên HTTP status. |
| UC18 chỉnh draft | Chưa có endpoint cập nhật một bài trong draft. | Dùng quay lại form + preview mới; nếu UCSpec yêu cầu sửa từng bài thì Quang bổ sung route/DTO trước. |
| UC18 danh mục dụng cụ | Request dùng `equipmentCodes`; chưa ghi endpoint lấy danh sách code/nhãn trong contract. | Quang chỉ rõ nguồn dữ liệu/danh sách ổn định và cách dịch label; không tự tạo mã tùy ý ở frontend. |
| UC18 lưu dữ liệu sức khỏe/draft | TTL draft và thời gian lưu câu trả lời chưa chốt. | UI không lưu lâu dài; backend chốt retention và response trước khi release. |

Khi backend cập nhật hợp đồng, Liệu ghi lại quyết định ở spec này hoặc API contract trước khi merge; không để thay đổi qua chat miệng thành interface ngầm.
