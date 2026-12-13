# SCRUM-134 — Môi trường Demo và Local dự phòng

## Môi trường chính

- Web: https://fithubgroup13.vercel.app/#/login
- API: https://fithub-api-production-ade31245.up.railway.app
- Admin: admin@fithub.vn; PT: trainer@fithub.vn. Mật khẩu bàn giao riêng, không lưu trong báo cáo/commit.
- Môi trường đang chạy được kiểm tra riêng với source nhánh fix/hop-scrum134-demo-env. Không suy ra commit đang deploy từ domain hoặc health.

HTTP readiness kiểm tra HTML/asset/API target, health có truy vấn DB, CORS, chặn truy cập ẩn danh, login/session/read/logout và quyền Admin/PT. Không thay thế nghiệm thu camera, thanh toán Sandbox, AI hay thông báo trên điện thoại.

## Kiểm tra cấu hình

Từ thư mục src sau khi cài dependency bằng npm ci:

```powershell
npm run demo:check
npm run demo:check -- --require-ai
npm run demo:check -- --deploy --env-file=backend/.env.demo --require-ai
```

File .env.demo bị Git ignore. Profile deploy cần DATABASE_URL/DIRECT_URL thật, NODE_ENV, ba secret riêng ổn định tối thiểu 32 ký tự (SESSION_SECRET, CHECKIN_SIGNING_SECRET, PT_COMPLETION_SECRET), GEMINI_API_KEY, VITE_API_BASE_URL, EXPO_PUBLIC_API_URL và VNPAY_RETURN_URL. Lệnh chỉ kiểm tra cấu hình được cung cấp, không đọc Variables Railway/Vercel hay chứng minh remote đã migrate.

Nếu dùng mô phỏng VNPay: NODE_ENV=staging, VNPAY_MODE=SIMULATED. Muốn test cổng Sandbox thực tế phải có VNPAY_MODE=SANDBOX và merchant TMN/hash secret Sandbox riêng. Production khóa endpoint mô phỏng. Thông tin thẻ/OTP thử do nhóm bàn giao riêng; không lưu trong repository. Chỉ nhập thông tin test vào cổng Sandbox đã xác nhận, không coi endpoint mô phỏng là minh chứng thanh toán qua Sandbox.

FIREBASE_SERVICE_ACCOUNT_JSON được ưu tiên trên container; FIREBASE_SERVICE_ACCOUNT_PATH dành cho file Local. Cấu hình sai làm khởi tạo thất bại với thông báo che credential, không tự rơi về mô phỏng. Để trống cả hai thì dùng SIMULATED. Chỉ bật worker INCIDENT_OUTBOX_ENABLED/REMINDER_DISPATCH_ENABLED khi chủ động kiểm tra thông báo.

## Local dự phòng trên Windows

```powershell
cd src
npm ci
npm run demo:prepare
# Chỉ thêm dữ liệu mẫu Local nếu cần:
npm run demo:prepare -- --seed
npm run demo:local
```

- Prepare chỉ chấp nhận Local fithub/fithub_test và kiểm tra runtime/migration cùng database/account/port. Nó tạo .env nếu thiếu, thay secret trống/placeholder bằng giá trị ổn định trong file bị ignore, generate Prisma, migrate Local, build contracts/API/Web. Lần đầu thay secret cũ sẽ vô hiệu QR đã phát trước đó; lần chạy sau giữ nguyên secret.
- Không seed mặc định. --seed dùng seed hiện có; dữ liệu/kịch bản đầy đủ thuộc SCRUM-135.
- Với đường dẫn Windows có dấu, công cụ tạo/reuse alias ASCII R:–Z: cho đúng thư mục src. Dữ liệu không bị xóa. Alias và cấu hình trong src/.local được giữ cho lần restart; không dùng lại ký tự ổ đó khi DB còn chạy.
- Cổng lấy từ DATABASE_URL và DIRECT_URL. Mặc định .env.example dùng 55432. Docker/Hyper-V có thể giữ cổng này: xem `netsh interface ipv4 show excludedportrange protocol=tcp`, rồi đổi port trong cả hai URL sang cổng trống, ví dụ 54329. Không sửa/xóa dải cổng hệ thống.
- Backend: 3000; Web preview bản build: 5173. Start chỉ kiểm tra migration, không tự migrate/seed. Cổng API/Web bị chiếm thì dừng, không kill tiến trình có sẵn. Công cụ kiểm tra data_directory trước khi chạm hoặc dừng database; từ chối cluster khác.
- Ctrl+C dừng các tiến trình API/Web do công cụ tạo. Database giữ chạy và giữ dữ liệu. Dừng DB workspace bằng `npm run demo:stop-db`; `npm run demo:local` khởi động lại được.
- macOS/Linux: chạy npm run db:local trong terminal riêng trước. Đường tự khởi động DB/alias mới được kiểm chứng trên Windows.

## Smoke và nghiệm thu restart

```powershell
npm run demo:smoke -- --authenticated
npm run demo:smoke -- --api=https://fithub-api-production-ade31245.up.railway.app --web=https://fithubgroup13.vercel.app --authenticated
```

Local dùng SEED_PASSWORD. Remote cần DEMO_ADMIN_PASSWORD/DEMO_TRAINER_PASSWORD từ env riêng; chỉ thêm --use-local-password khi đã xác nhận demo remote dùng cùng mật khẩu Local. Lệnh login/logout phiên kiểm tra, các thao tác còn lại chỉ GET/OPTIONS; không tạo thanh toán, hoàn thành PT, xử lý sự cố, gọi AI hoặc push. --report=<file> lưu JSON không chứa password/token/response body; thư mục đích phải tồn tại. URL Web/API là origin sạch, không kèm query/hash.

Kiểm tra restart: smoke → Ctrl+C → start lại → smoke lại. Dùng demo:stop-db giữa hai lần start để kiểm tra cả DB. Chỉ ghi PASS sau khi có log thực tế.

## Mobile, AI và bàn giao

- Deploy: EXPO_PUBLIC_API_URL trỏ API HTTPS ở trên, build/restart Expo đúng cấu hình.
- Local điện thoại thật: dùng http://<IPv4-LAN-máy-demo>:3000 cùng mạng, không dùng localhost trên điện thoại; backend bind 0.0.0.0. Kiểm tra firewall/camera bằng thiết bị thật.
- Phối hợp Quang kiểm tra Member, UC09 QR/mã đúng giờ và AI UC18/19 bằng key thật. HTTP smoke không chứng minh các phần này.
- Trước 11/12/2026 22:00 bàn giao URL/tài khoản và báo cáo trạng thái. Nếu deploy còn lỗi chặn demo lúc 18:00 ngày 11/12 thì chốt Local làm chính theo kế hoạch. Local luôn sẵn sàng dự phòng.

## Docker và release

Từ gốc repo: `docker build -t fithub-demo:scrum134 .`. Image chỉ cài/prune workspace backend/contracts và giữ Prisma Client đã generate; .env, Firebase credential, minh chứng, .review và dữ liệu Local nằm ngoài context.

Runtime dùng node dist/src/main.js và PORT. Prisma CLI là devDependency đã prune, nên migration phải chạy ở bước release với dependency đầy đủ trước khi start bản mới. Không migrate/seed trong bước build image, không dùng lệnh Local demo để migrate remote.
