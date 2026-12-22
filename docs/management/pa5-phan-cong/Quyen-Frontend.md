# PA5 — Đặc tả công việc Frontend của Nguyễn Hữu Quyền

**Phiên bản:** 0.3 · **Ngày cập nhật:** 27/11/2026  
**Phụ trách:** Quyền · **Backend phối hợp:** Quang (UC12/14/19), Hợp (UC17) · **Kiểm thử:** Trí

## 1. Mục tiêu và quyền sở hữu

Quyền phụ trách bốn luồng frontend PA5:

| UC | Client | Kết quả cần đạt |
|---|---|---|
| UC12 — Thư viện bài tập chuẩn hóa | Mobile hội viên | Tìm/lọc danh mục, xem hướng dẫn và chọn bài có ID chuẩn; nhìn được trạng thái dụng cụ/lịch sử cá nhân khi backend có dữ liệu. |
| UC14 — Tiến độ và phục hồi | Mobile hội viên | Xem tiến bộ 1RM/PR và recovery heatmap từ API; thể hiện rõ dữ liệu cũ, thiếu hoặc không đủ căn cứ. |
| UC17 — Báo cáo vận hành | Web Admin | Lọc kỳ báo cáo và xem các chỉ số tài chính/vận hành do server tính; phân biệt số 0 thật với dữ liệu chưa có. |
| UC19 — Trợ lý tập luyện và đổi bài bằng AI | Mobile hội viên | Hỏi đáp an toàn; nhận tối đa ba lựa chọn thay bài; chỉ cập nhật workout khi hội viên chọn và xác nhận. |

Đây là ownership giao diện. Quang sở hữu backend UC12/14/19; Hợp sở hữu API UC17. Endpoint mới trong hợp đồng hiện là đề xuất cho tới khi backend xác nhận và triển khai. Quyền không tự tính lại metric, công thức recovery/1RM, nội dung AI hay trạng thái thiết bị trong client.

## 2. Hiện trạng mã nguồn và các điểm tái sử dụng

Repository tham chiếu: `D:\DoAnNMCNPM\Group13-FitHub\src`.

| Hiện trạng source đã rà | Cách áp dụng trong task |
|---|---|
| Mobile là React Native/Expo, màn hình điều phối bằng `mobile-client/App.tsx` và `ScreenId` trong `mobile-client/src/types.ts`; danh sách route tại `src/navigation/index.ts`. | Thêm screen ID/panel mới theo cấu trúc đang dùng, giữ back header và bottom navigation hiện tại. Không thay toàn bộ navigation. |
| `WorkoutLogPanel.tsx` hiện có tab Buổi tập mới/Lịch sử/Kỷ lục PR; tên bài vẫn là text/preset, API ghi workout dùng `exerciseName`. | UC12 cần gắn catalog vào luồng chọn bài; phối hợp Quang để cập nhật `exerciseId` mà không làm hỏng log cũ và chức năng sửa/xóa log. Không tạo một danh sách workout thứ hai tách khỏi nhật ký. |
| `api.ts` có `mobileRequest`, bearer token, timeout và `MobileApiError`; các hàm `getMyWorkouts`, `getMyPersonalRecords`, `saveWorkout` đang ở đây. | Đặt hàm UC12/14/19 trong service/API layer, dùng `MobileSession` hiện có và `@fithub/contracts`. Component không gọi `fetch` trực tiếp. |
| Mobile chỉ nhận role MEMBER. Các panel dùng `theme.ts`, `MobileBackHeader`, React Native `ScrollView`/`Pressable`. | Đây là luồng hội viên, không đưa thao tác Admin/PT vào Mobile của Quyền. Dùng style/theme hiện có và hỗ trợ safe-area, bàn phím, màn nhỏ. |
| Web dùng React/Vite/React Router; `pages/Dashboard.tsx` gọi `/api/dashboard?date&range`, tự render thẻ thống kê, biểu đồ CSS và bảng số liệu; `fetchFromApi` đã thêm token, `no-store`, timeout và `ApiError`. | Bổ sung UC17 trên nền dashboard hoặc page báo cáo riêng, tùy Quyền/Hợp thống nhất. Giữ dashboard PA4 hoạt động; thêm route/nav chỉ cho đúng quyền. Có thể tái sử dụng cách vẽ CSS hiện có trước khi thêm thư viện chart. |
| Web router và auth nằm trong `web-client/src/App.tsx`; route Admin/Trainer có phân nhánh. | UC17 chỉ render cho capability/role được backend chốt; ẩn link chỉ là UX, backend vẫn kiểm tra quyền. |
| DTO hiện có trong `shared/src/index.ts` gồm `WorkoutHistoryResponse`, `PersonalRecordDto`, `DashboardDto`; UC12/14/17/19 contracts mới chưa có đủ DTO. | Không tạo các interface trùng ở component. Hợp/Quang cập nhật `@fithub/contracts`, Quyền cập nhật import theo contract đã chốt. |

### Tệp dự kiến đọc/sửa

- Mobile điều hướng: `mobile-client/App.tsx`, `src/types.ts`, `src/navigation/index.ts`, `src/HomePanel.tsx`, `src/WorkoutLogPanel.tsx`, `src/MobileBackHeader.tsx`, `src/theme.ts`, `src/api.ts`.
- Web UC17: `web-client/src/App.tsx`, `src/pages/Dashboard.tsx`, `src/pages/Dashboard.css`, `src/services/api.service.ts`, `src/components.tsx`, `src/data.ts`.
- Shared types do backend owner cập nhật: `shared/src/index.ts`.
- Contracts: [UC12](./api-contracts/UC12-exercise-library.md), [UC14](./api-contracts/UC14-progress-recovery.md), [UC17](./api-contracts/UC17-operations-report.md), [UC19](./api-contracts/UC19-ai-assistant.md), [quyết định kỹ thuật](./api-contracts/00-CAC-QUYET-DINH-PA5.md).

## 3. Quy tắc tích hợp dùng chung

1. Đọc contract hiện hành trước khi dựng form. Ghi nhận version/commit backend dùng để tích hợp; không ghép theo JSON tưởng tượng.
2. Tách UI, state và service: UI nhận typed DTO; service phụ trách base URL, token, request, `AbortSignal`, parse lỗi. Dùng cùng error code do backend công bố.
3. Với dữ liệu truy vấn, phân biệt: chưa tải, đang tải, lỗi, `null` (không có giá trị), mảng rỗng, dữ liệu stale và dữ liệu hiện hành. Không thay thiếu bằng 0.
4. Khi thay đổi bộ lọc trang, bỏ response cũ; không để request trước ghi đè lựa chọn mới. Tránh cập nhật state sau khi screen đã unmount.
5. Với mutation có `requestId`, tạo một ID cho một hành động; giữ ID + payload khi retry timeout, ID mới cho hành động mới. Khóa submit trong thời gian đang gửi nhưng không xem khóa UI là chống trùng ở server.
6. Không ghi token, prompt, tin nhắn sức khỏe, thông tin member hoặc payload cá nhân vào console/analytics/local storage. Không gửi khóa AI từ client.
7. Số liệu biểu đồ phải có nhãn/bảng thay thế, format ngày/tiền nhất quán `vi-VN`, timezone theo response (`Asia/Ho_Chi_Minh`). Màu không phải cách duy nhất biểu thị trạng thái; dùng nhãn/icon/accessible label.
8. Không dùng mock để báo API đã tích hợp. Nếu backend chưa có endpoint, feature phải mang trạng thái phát triển rõ; fixture demo không được trộn vào response thật.

## 4. UC12 — Thư viện bài tập trên Mobile

### 4.1 Luồng và màn hình

**Entry points:** mục “Thư viện bài tập” từ Home/tiến độ và thao tác chọn bài trong `WorkoutLogPanel`. Giữ một nguồn catalog, không hardcode danh sách preset thành danh mục chính.

| Màn/khối | Thành phần hiển thị và hành vi |
|---|---|
| Danh sách bài tập | Ô tìm kiếm; lọc nhóm cơ, dụng cụ, kiểu vận động lấy từ API filters; card tên/thumbnail/nhóm cơ/dụng cụ/trạng thái; phân trang hoặc tải tiếp theo contract. Reset trang về 1 khi đổi filter. |
| Bộ lọc | Option dùng code + label từ `GET /api/exercises/filters`; chip/selector có “Tất cả”; có nút xóa bộ lọc và giữ query khi người dùng mở/đóng chi tiết nếu UX hiện tại hỗ trợ. |
| Chi tiết bài | Summary, nhóm cơ chính/phụ, dụng cụ, kiểu vận động, từng bước hướng dẫn, lưu ý an toàn, lỗi thường gặp, media; trạng thái và số dụng cụ khả dụng `asOf`; lịch sử cá nhân nếu API trả. |
| Chọn bài vào log | Trả `exerciseId` + snapshot tên/code cho panel nhật ký; không tự lưu workout session và không thêm set/reps mặc định ngoài contract. Chống thêm trùng theo exerciseId trong một session draft. |

Contract endpoint: `GET /api/exercises`, `GET /api/exercises/filters`, `GET /api/exercises/:id`. Danh sách dùng `query`, `muscleGroup`, `equipmentCode`, `movementType`, `page`, `pageSize`. Detail có thể trả `media[]`, `equipmentStatus`, `memberHistory`.

### 4.2 Các trạng thái phải thể hiện

- Initial loading và tải thêm; lỗi tải list/filter/detail có nút retry độc lập.
- Catalog rỗng (chưa có bài) khác với không có kết quả phù hợp filter/search.
- `thumbnailUrl`/video/GIF lỗi: dùng placeholder và vẫn hiển thị phần text/hướng dẫn.
- `equipmentState` phải hiển thị nhãn do contract chốt; không suy `OPERATIONAL` thành “đang rảnh”. Nếu dữ liệu có `asOf`, hiển thị thời điểm cập nhật.
- `memberHistory: null` là chưa có lịch sử, không hiển thị 0 kg như record thật. Trainer/public DTO (nếu có) không hiện lịch sử riêng của member.
- ID bài bị archive/not found: thông báo, quay về list hoặc tải lại; không thêm log bằng tên đoán.

### 4.3 Nối vào nhật ký UC13 và phụ thuộc UC14/18/19

- Khi thêm bài chuẩn vào buổi tập, state draft phải giữ `exerciseId` song song với tên snapshot. Khi gọi `saveWorkout`, gửi theo DTO backend đã chốt; không tự đổi payload `CreateWorkoutSessionRequest` hiện tại trước khi Quang cập nhật shared contract.
- Log PA4 đang dùng `exerciseName` tự do. Giữ khả năng mở/sửa log cũ không có exerciseId; không tự map khi nhiều bài cùng tên gần giống.
- Catalog, tiến độ và AI phải dùng chung Exercise ID/code do Quang phụ trách cho UC12/14/18/19; chốt enum nhóm cơ/dụng cụ/kiểu vận động và DTO trước khi tích hợp.
- Không xử lý xóa/đổi bài trong workout đã lưu của UC19 ở UC12; UC12 chỉ cung cấp catalog và luồng chọn bài mới.

### 4.4 Acceptance UC12

- [ ] Search/filter phối hợp đúng; reset page khi đổi filter; không hiện kết quả của request cũ.
- [ ] Tất cả filter options lấy từ backend, không có enum tĩnh lệch contract.
- [ ] List/detail hiển thị đầy đủ nội dung; lỗi ảnh/video không làm mất trang.
- [ ] Empty catalog và no-match khác nhau; member history null khác dữ liệu 0.
- [ ] Thêm bài vào draft nhật ký mang đúng `exerciseId`; bài trùng không bị thêm hai lần.
- [ ] Log cũ và chức năng save/edit/delete UC13 vẫn làm việc với contract backward-compatible.
- [ ] Nêu rõ trạng thái thiết bị theo response, không suy diễn availability thời gian thực.

## 5. UC14 — Tiến độ 1RM/PR và phục hồi

### 5.1 Khung màn hình

Gắn từ khu vực tiến độ của Mobile. Dùng một khoảng ngày xác định và API `GET /api/progress/my?from&to`; ngày là `YYYY-MM-DD`, timezone theo DTO. Mặc định khoảng hiển thị cần Quyền/Quang chốt; đề xuất mặc định 30 ngày gần nhất, có bộ lọc khoảng khác nếu endpoint hỗ trợ.

| Khu vực | Hiển thị |
|---|---|
| Header kỳ dữ liệu | Từ ngày/đến ngày, `asOf`, trạng thái `CURRENT/STALE`, thao tác refresh/chọn kỳ. |
| Tiến độ bài | Chọn Exercise từ danh sách trả về, biểu đồ điểm `estimated1RMKg` theo `performedOn`, dấu PR/baseline và `currentPRKg`; có bảng accessible cùng dữ liệu. |
| Phục hồi nhóm cơ | Heatmap/card cho từng nhóm cơ, nhãn màu + text RED/YELLOW/GREEN/NO_DATA, số hard set 72h và thời điểm set cuối nếu có. |
| Chỉ số cơ thể BMI/TDEE | Thẻ `bodyMetrics` (BMI, phân loại BMI, TDEE, chiều cao, cân nặng, `measuredAt`) tính từ server; liệt kê `missingInputs` nếu thiếu dữ liệu; form cập nhật qua `PUT /api/progress/my/body-metrics`. |
| Giải thích | Nói rõ đây là ước tính theo log tập, không phải chẩn đoán; hiển thị rule/thời điểm nguồn để hội viên hiểu vì sao nhóm cơ ở trạng thái đó. |

Hội viên dùng `PUT /api/progress/my/body-metrics` để cập nhật chiều cao, cân nặng và mức độ vận động; backend tính BMI và TDEE (Mifflin-St Jeor), Mobile không tự tính công thức.

### 5.2 Cách hiển thị dữ liệu và lỗi

- `exerciseProgress=[]` là chưa có chuỗi tiến độ trong kỳ; không thay bằng đường biểu đồ 0. `currentPRKg=null`/field thiếu phải khác PR bằng 0.
- `recoveryState=NO_DATA` dùng màu/nhãn trung tính và giải thích thiếu log/mapping; tuyệt đối không tô xanh như đã hồi phục.
- `freshness=STALE`: hiện banner ngày giờ `asOf` và cho refresh; không gọi stale là hiện tại. Nếu lỗi mạng nhưng có dữ liệu đang giữ, giữ dữ liệu kèm nhãn stale/lỗi tải mới thay vì gỡ nhãn lỗi.
- `lastHardSetAt` UTC được format theo giờ Việt Nam; so ngưỡng recovery ở server, client chỉ render.
- `INVALID_RANGE`: đánh dấu ngày; `401/403`: hết session/không có quyền; `NETWORK_ERROR`: retry; endpoint 500: message chung và giữ kỳ đã chọn.
- Biểu đồ phải có scale/tooltip/label ngày; nếu có ít điểm thì không kéo đường về 0. Có bảng chi tiết cho screen reader và người không phân biệt màu.

### 5.3 Acceptance UC14

- [ ] API được gọi đúng khoảng ngày; đổi kỳ hủy/loại response cũ.
- [ ] Chart/PR dùng đúng Exercise ID; baseline và PR hiển thị theo response server.
- [ ] Các trạng thái `RED`, `YELLOW`, `GREEN`, `NO_DATA`, `STALE` có nhãn và cách hiểu rõ.
- [ ] Thiếu dữ liệu không bị chuyển thành 0 hoặc xanh; không tự chạy công thức recovery trong client.
- [ ] 1RM chỉ render giá trị server trả; không tính lại từ Workout DTO khác.
- [ ] BMI/TDEE chỉ render giá trị `bodyMetrics` từ server và gửi số đo qua `PUT /api/progress/my/body-metrics`; liệt kê `missingInputs` khi thiếu dữ liệu.

## 6. UC17 — Báo cáo vận hành trên Web Admin

### 6.1 Scope trang và filter

Giữ `GET /api/dashboard?date&range` và dashboard PA4 hiện tại. UC17 dùng endpoint riêng `GET /api/reports/operations?from&to&bucket`; đề xuất đặt route/section “Báo cáo vận hành” và vẫn để đường tới dashboard tổng quan. Không đổi dashboard cũ để tiêu thụ DTO mới lẫn nhau.

Filter tối thiểu:

- Ngày bắt đầu, ngày kết thúc, loại nhóm thời gian `DAY/MONTH/YEAR` theo API.
- Nút áp dụng, reset về kỳ mặc định, trạng thái filter đang tải; giữ filter khi người dùng mở tab xem chi tiết nếu route có sub-page.
- Validate `from <= to` ở UI để phản hồi sớm; giới hạn kỳ/cho chọn ngày tương lai phải theo backend contract, không tự đặt luật khác.
- Request có query string đã encode; mọi card/chart/table xuất phát từ đúng một response/kỳ đang chọn, tránh trộn số liệu cũ/mới.

### 6.2 Bố cục số liệu

| Khu vực | Cách trình bày |
|---|---|
| Tóm tắt kỳ | Kỳ báo cáo, `asOf`, timezone, badge `CURRENT/DELAYED/INSUFFICIENT_HISTORY` theo từng nguồn. |
| Thu tiền | `collected`, `refunded`, `netCollected`; dùng VND không có phần lẻ; ghi nhãn phạm vi và đơn vị. Refund/null chưa có nguồn phải hiện “Chưa đủ dữ liệu”, không hiện 0 đồng. |
| Thu theo thời gian | Series theo `bucket`, tổng/hoàn trả trên cùng định nghĩa backend; có tooltip/axis và bảng dữ liệu. |
| Hiệu suất PT | `openedSlots`, `bookedSlots`, `ratePercent`, `completedWithMemberConfirmation`; ghi rõ mẫu số/định nghĩa, render null khi API thiếu history. |
| Hội viên | `newAccounts`, `firstTimePurchasers`, churn numerator/denominator/rate, retention, `provisional`; phân biệt account mới với người mua gói lần đầu. |
| Check-in giờ cao điểm | Đồ thị/heatmap theo giờ local VN và số lượt được chấp nhận; loại từ chối/gửi trùng theo API. Có bảng thay thế. |

Số thập phân phần trăm làm theo response; nếu phải format thì chỉ format số, không tự chia lại count hoặc thay denominator. Dùng `dataStatus` per source và `provisional` để gắn chú thích đúng metric.

### 6.3 Quyền, dữ liệu thiếu và lỗi

- UC17 nhạy cảm về doanh thu. Hiện Web có `ADMIN` và `TRAINER`; role Admin hiện được định nghĩa ở frontend/backend, còn `REPORTS_VIEW` là đề xuất chưa chốt. Liên kết menu có thể ẩn theo capability nhưng backend `403 REPORT_FORBIDDEN` phải được xử lý.
- Nếu API trả `null`/`INSUFFICIENT_HISTORY`, hiện thông báo ngay cạnh metric; metric khác có dữ liệu vẫn render. Không biến missing field thành `0` bằng `|| 0`.
- `DELAYED`/stale: hiện thời điểm `asOf`/nguồn tương ứng và nhắc người dùng số liệu chậm cập nhật. Không dùng timestamp máy làm thời điểm cập nhật server.
- `INVALID_RANGE`/`INVALID_BUCKET`: giữ lựa chọn, đánh dấu filter; `401` xử lý session hết hạn qua `fetchFromApi`; `403` trang không quyền; `NETWORK_ERROR`/5xx cho retry.
- Chart không được là cách truy cập duy nhất: tooltip keyboard-accessible, `aria-label`, table/details summary hoặc export nếu contract/đề yêu cầu. Chưa có yêu cầu export trong contract, không tự thêm export file.
- Không thêm thư viện chart mới nếu chưa thống nhất kích thước bundle/format; trước hết đánh giá chart CSS hiện có trong `Dashboard.css` và khả năng biểu diễn đủ series.

### 6.4 Acceptance UC17

- [ ] `GET /api/dashboard` cũ vẫn hoạt động và dashboard hiện tại không mất dữ liệu/controls.
- [ ] Áp dụng kỳ mới thay toàn bộ page bằng response cùng kỳ; không trộn data khi đổi filter liên tục.
- [ ] Thu/hoàn/net, utilization, churn/retention và peak hours có label/đơn vị/ngữ nghĩa đúng contract.
- [ ] Null/insufficient history/delayed/provisional được thể hiện tách khỏi zero/current.
- [ ] `403 REPORT_FORBIDDEN` không hiện số báo cáo đã cache; route/menu không là hàng rào bảo mật duy nhất.
- [ ] Chart có bảng/nhãn trợ năng và hiển thị đúng trên độ rộng laptop phổ biến.
- [ ] Trường dữ liệu hoặc enum chưa có trong API không được giả lập trên frontend.

## 7. UC19 — AI assistant và thay bài trên Mobile

### 7.1 Tách hai luồng nghiệp vụ

**A. Hỏi đáp (không làm thay đổi dữ liệu tập):**

1. Mở “Trợ lý tập luyện”; nhập tin nhắn, gửi với `requestId` và `conversationId` hiện tại hoặc null.
2. Hiện user bubble, loading bubble; sau response hiện `answer`, `generatedAt`, `safetyNotice`.
3. Lịch sử hội thoại chỉ tồn tại theo chính sách backend đã chốt; không lưu lâu dài ở device trước khi có retention decision.
4. Chat chỉ tư vấn, không sửa plan/workout và không chẩn đoán bệnh.

**B. Đổi bài trong workout đang ghi:**

1. Từ một bài trong session chưa chốt, hội viên chọn “Không thể/không phù hợp tập bài này”.
2. Chọn lý do `EQUIPMENT_OCCUPIED`, `EQUIPMENT_SUSPECTED_FAULT`, hoặc `EXERCISE_UNSUITABLE`; chọn thiết bị cụ thể nếu liên quan. Câu hỏi đau/khó chịu phải được ghi riêng, không suy từ lý do.
3. Gọi `POST /api/ai/exercise-assistant/swap-suggestions`; hiện tối đa 3 options trả về, kèm dụng cụ, lý do, hướng dẫn, sets/reps gợi ý và member history nếu có.
4. Hội viên mở chi tiết một lựa chọn, xem cảnh báo, rồi bấm xác nhận thay. Hiện confirm dialog nói rõ bài cũ được thay thế.
5. Chỉ sau `POST /api/workouts/:sessionId/exercises/:workoutExerciseId/replace` thành công mới cập nhật buổi tập trên UI; request gửi `suggestionId`, `replacementExerciseId`, `expectedSessionUpdatedAt`.

Tham chiếu [contract UC19](./api-contracts/UC19-ai-assistant.md). Gợi ý phải dùng catalog Exercise UC12 và workout IDs/updatedAt UC13. Trạng thái thiết bị `OPERATIONAL` chỉ nói thiết bị không bị đánh dấu hỏng, không chứng minh thiết bị đang trống.

### 7.2 Ràng buộc an toàn và concurrency

- Chat response `SAFETY_REVIEW_REQUIRED`: dừng câu trả lời tạo workout advice khi có dấu hiệu đau cấp tính/hạn chế cần đánh giá; hiện thông báo phù hợp, không có nút “bỏ qua”.
- Suggestion response chỉ là đề xuất. Không tự áp dụng phương án đầu tiên, không gộp gợi ý chat thành replace mutation.
- Nếu không có phương án an toàn `NO_SAFE_ALTERNATIVE`, yêu cầu dừng/nhờ PT; không đưa bài tự chế.
- Khi API từ chối vì `SESSION_CHANGED`, reload session và yêu cầu tạo suggestion mới; không tự ghi đè log vừa thay đổi.
- Với timeout mutation, retry cùng `requestId`/payload hoặc tải lại session trước hành động mới; không hiển thị thay thế thành công trước response.
- `AI_OUTPUT_REJECTED`/`AI_UNAVAILABLE`: giữ log nguyên, cho retry theo contract và giải thích không có thay đổi.
- Không gửi PII vào prompt; không lưu key Gemini; không gửi ảnh/medical diagnosis nếu contract chưa cho phép.

### 7.3 Acceptance UC19

- [ ] Chat có loading/error/retry và không ghi/đổi workout.
- [ ] Prompt/body đúng role Member, requestId, conversationId; nội dung nguy hiểm hiện `safetyNotice`/block theo contract.
- [ ] Swap gửi đúng workout/session IDs, lý do, dụng cụ đã chọn, `discomfortReported`.
- [ ] Không hiển thị hơn 3 options; option chỉ lấy từ API, có thông tin dụng cụ/lý do/hướng dẫn.
- [ ] Chọn option chưa thay log; cần confirm; mutation chỉ cập nhật UI sau response thành công.
- [ ] Session version conflict không overwrite set đã hoàn thành; retry không thay bài hai lần.
- [ ] `NO_SAFE_ALTERNATIVE`, `SAFETY_REVIEW_REQUIRED`, `AI_OUTPUT_REJECTED`, `AI_UNAVAILABLE` có đường xử lý an toàn.

## 8. Các điểm cần chốt trước khi ghép API

| Điểm chặn | Hiện trạng | Cần thống nhất |
|---|---|---|
| Exercise contract/schema (UC12) | Catalog chưa có; WorkoutExercise hiện chỉ có tên/key; Quang sở hữu catalog và migration. | Quang chốt ID/code, filters, DTO, `equipmentState`, media URL và trạng thái archive; Quang xác nhận cùng schema/code dùng cho AI. |
| Bài mới trong WorkoutLog | UC13 hiện gửi `exerciseName`; `exerciseId` là extension. | Quang xác nhận giai đoạn tương thích, field bắt buộc/optional và cách xử lý log cũ trước khi Quyền nối picker vào `saveWorkout`. |
| UC14 48/72 giờ | WorkoutSession lưu `performedOn` kiểu DATE, chưa có `performedAt`. | Quang/nhóm chốt thêm thời gian thực tập hoặc đổi luật sang ngày; không tính client dựa vào `createdAt`. |
| BMI/TDEE | Bảng tiến độ dự án có BMI/TDEE; UCSpec/API contract hiện chưa có schema/công thức và đề xuất đang hoãn. | Nhóm cập nhật UCSpec/decision trước khi thêm màn hình hoặc field. |
| UC17 quyền báo cáo | Role hiện có ADMIN/TRAINER; `REPORTS_VIEW` chưa được chốt. | Hợp xác nhận capability/role, user seed demo, và response `403`; Quyền không tự mở cho mọi Admin/Trainer. |
| UC17 dữ liệu lịch sử | Refund, WorkingSlotHistory, membership status history chưa có nguồn chuẩn trong schema hiện được rà. | Hợp quyết định metric trả null/partial hay bổ sung history; UI cần exact nullable/dataStatus contract. |
| UC19 contract & safety | API mới; draft conversation retention, limits và exact safety schema chưa hoàn toàn chốt. | Quang cung cấp route/DTO/version/error codes cuối; xác nhận thiết bị availability semantics với Hợp và workout ownership với module UC13. |
| Bộ biểu đồ | Dashboard hiện có chart CSS/bar, chưa chốt thư viện mới. | Dùng component hiện có nếu biểu diễn đủ; nếu thêm dependency thì review cùng team trước. |

Nếu contract đổi, cập nhật spec này và `api-contracts/*.md` cùng lúc với shared types; không để frontend và backend tự phát triển theo hai payload khác nhau.

## 9. Gói bàn giao cho Trí và tiêu chí hoàn tất

### 9.1 Gói bàn giao cho từng UC

- Route/entry point và tài khoản/role cần đăng nhập.
- Endpoint + request/response fixture mẫu đã được backend xác nhận; fixture ghi rõ có phải dữ liệu giả hay không.
- Các bước kiểm tra happy path, empty, invalid input, forbidden, stale/timeout, retry và thao tác hủy.
- Expected result cho mỗi bước; ID bài/session/report chỉ lấy từ seed QA, không ghi ID production.
- Ảnh minh chứng màn hình theo kích thước thiết bị/web, commit frontend và backend tương thích, hướng dẫn chạy client/API.

### 9.2 Definition of Done của Quyền

- [ ] UC12, UC14, UC17, UC19 có đủ state loading/empty/error/success và nội dung bám API.
- [ ] DTO dùng shared contract; không có casts để che mismatch hoặc dữ liệu hardcode giả API.
- [ ] UC12 được nối đúng với nhật ký hiện tại; UC14 dùng đúng Exercise IDs; UC19 dùng cùng catalog ID; UC17 giữ dashboard cũ.
- [ ] Vai trò/ownership được enforce bởi backend; UI không làm lộ report hoặc workout người khác.
- [ ] Giao diện có accessibility labels, trạng thái không dựa riêng màu, date/money format và responsive phù hợp.
- [ ] Hướng dẫn QA/fixtures và minh chứng bàn giao cho Trí; phần còn blocked có lý do/owner, không ghi “done” khi API chỉ là mock.
- [ ] PR/commit liệt kê UC, màn hình, contract version, các quyết định đã dùng và cách kiểm tra.

## 10. Thứ tự làm đề xuất

1. **Chốt với Quang** shared Exercise ID, enums, workout request migration và các blocker UC14; chỉ rà với Hợp nếu thay đổi shared schema chạm UC09/11/17.
2. **UC12 catalog Mobile** do Quang phụ trách cả backend catalog; catalog này là nguồn chuẩn cho UC14/18/19.
3. **UC14 progress/recovery** khi Quang xác nhận timestamp/freshness/nullability; BMI/TDEE chỉ làm sau quyết định nhóm.
4. **UC19 assistant/swap** khi Quang chốt API, safety outcomes, session version và UC12 data dependency.
5. **UC17 report Web** song song được sau khi Hợp chốt permission, date/bucket, nullable fields và nguồn dữ liệu lịch sử.
6. Handoff từng feature cho Trí ngay khi API + UI tích hợp được; không đợi cả bốn feature mới bắt đầu QA.
