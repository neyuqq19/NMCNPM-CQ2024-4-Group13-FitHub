# Hướng dẫn Deploy FitHub lên Production / Demo (Supabase + Railway + Vercel + Expo EAS)

> SCRUM-134: URL Demo hiện có và các lệnh kiểm tra/chạy lại Local nằm trong [Runbook Demo](src/docs/SCRUM-134-DEMO.md). Web dùng HashRouter: trang đăng nhập là `/#/login`. Số migration trong repo không chứng minh database deploy đã áp dụng đủ; cần đối chiếu trạng thái thực tế.

## 1. Kiến trúc triển khai & File cấu hình

| Thành phần | Nền tảng | File cấu hình đã chuẩn bị |
| :--- | :--- | :--- |
| **PostgreSQL Database** | **Supabase** (`ap-southeast-1`) | [schema.prisma](src/backend/prisma/schema.prisma), [migrations/](src/backend/prisma/migrations) |
| **Backend API (`@fithub/api`)** | **Railway** (Docker) | [Dockerfile](Dockerfile), [.dockerignore](.dockerignore), [railway.json](railway.json) |
| **Web Portal (`@fithub/web`)** | **Vercel** (Vite SPA) | [vercel.json](src/web-client/vercel.json) |
| **Mobile App (`@fithub/mobile`)** | **Expo EAS** (Android APK) | [eas.json](src/mobile-client/eas.json), [app.json](src/mobile-client/app.json) |

---

## 2. Database (Supabase)

Toàn bộ **33 Prisma migrations** (bao gồm `202612080001_drop_email_verification`, `202612080002_postgres_query_index_optimizations`, `202612080003_security_hardening_functions`) đã sẵn sàng chạy bằng:

```bash
cd src
npm run db:migrate
npm run db:status
```

- **`DATABASE_URL`**: Dùng chuỗi **Transaction Pooler** port `6543` kèm `?pgbouncer=true&connection_limit=10` cho runtime NestJS (`PrismaService` đã ưu tiên `DATABASE_URL`).
- **`DIRECT_URL`**: Dùng chuỗi port `5432` cho Prisma CLI (`migrate deploy`).

---

## 3. Backend API (Railway)

- **Root Directory**: `/` (gốc repo, nơi chứa `Dockerfile` và `railway.json`).
- **Healthcheck**: `GET /api/health` (đã cấu hình trong `railway.json`).
- **Biến môi trường cần cấu hình trên Railway Variables**:

| Biến | Giá trị khuyến nghị | Ghi chú từ source code |
| :--- | :--- | :--- |
| `DATABASE_URL` | `postgresql://postgres.nejatinhcuaancvxktkm:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=10` | Bắt buộc. Runtime đi qua PgBouncer. |
| `DIRECT_URL` | `postgresql://postgres.nejatinhcuaancvxktkm:<PASSWORD>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres` | Dùng khi chạy migration. |
| `PORT` | `3000` | Railway có thể tự inject `PORT`; `main.ts` bind `0.0.0.0:$PORT`. |
| `NODE_ENV` | `production` hoặc `staging` | **Quan trọng**: Nếu demo `POST /api/payments/:id/vnpay-simulate` (UC15) chưa có tài khoản VNPay Sandbox thật, hãy đặt `NODE_ENV=staging` vì `vnpay-simulate` bị khóa khi `NODE_ENV=production` (`payments.service.ts`). |
| `SESSION_SECRET` | Chuỗi random >= 32 ký tự | Bắt buộc để token đăng nhập ổn định qua các lần restart. |
| `CHECKIN_SIGNING_SECRET` | Chuỗi random >= 32 ký tự | Bắt buộc khi `NODE_ENV=production` (`check-ins.service.ts:51-54`). |
| `PT_COMPLETION_SECRET` | Chuỗi random >= 32 ký tự | Bắt buộc khi `NODE_ENV=production` (`completion.service.ts:67-73`). |
| `PT_COMMISSION_PER_SESSION_VND` | `50000` | Hoa hồng mỗi buổi PT hoàn thành (VND). |
| `GEMINI_API_KEY` | Key Google AI Studio | Bắt buộc để chạy UC18/UC19 bằng AI thật (`AI_PROVIDER_MODE=FAKE` bị cấm khi `NODE_ENV=production`). |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Mặc định trong `configuration.ts`. |
| `AI_TIMEOUT_MS` / `AI_MAX_RETRIES` | `15000` / `2` | Cấu hình retry gọi Gemini. |
| `INCIDENT_OUTBOX_ENABLED` | `true` hoặc `false` | Bật worker gửi thông báo sự cố UC11 (30s/lần). |
| `REMINDER_DISPATCH_ENABLED` | `true` hoặc `false` | Bật scheduler nhắc lịch PT & hạn gói UC16. |
| `REMINDER_DISPATCH_INTERVAL_MS` | `60000` | Tối thiểu `10000` ms. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Nội dung JSON service account (1 dòng) | Dùng nếu bật Push FCM thật; không dùng `FIREBASE_SERVICE_ACCOUNT_PATH` trỏ file local trên container. |
| `VNPAY_RETURN_URL` | `https://<vercel-domain>/` | URL trả về sau khi thanh toán VNPay từ Web Admin. |
| `VNPAY_MOBILE_RETURN_URL` | `https://<railway-domain>/api/webhooks/vnpay/mobile-return` | Tùy chọn; mặc định tự trỏ `/api/webhooks/vnpay/mobile-return` trên backend để mở lại app qua `fithub://payment-result` thay vì trả về Web Admin. |

---

## 4. Web Portal Admin / PT (Vercel)

- **Root Directory**: `src/web-client` (cần trỏ tới đây trong cấu hình Project Vercel vì `vercel.json` chạy `cd .. && npm ci --ignore-scripts`).
- **Biến môi trường trên Vercel**:
  - `VITE_API_BASE_URL=https://<railway-backend-domain>` *(không có dấu `/` ở cuối)*.
- **Lưu ý**: `vercel.json` đã cấu hình rewrite `/(.*) -> /index.html` để hỗ trợ React Router reload trực tiếp ở mọi đường dẫn con.

---

## 5. Mobile App (Expo EAS)

1. Đặt biến môi trường trước khi build hoặc trong EAS Environment (`preview` / `production`):
   ```bash
   EXPO_PUBLIC_API_URL=https://<railway-backend-domain>
   ```
2. Build file `.apk` Android cài trực tiếp:
   ```bash
   cd src
   npm run apk:eas -w @fithub/mobile
   ```
   *(Hoặc chạy web demo nhanh: `npx expo export -p web` từ `src/mobile-client`.)*

---

## 6. Checklist Smoke-Test sau khi Deploy

1. `GET https://<railway-domain>/api/health` trả `200 OK`.
2. Mở `https://<vercel-domain>/login`, đăng nhập tài khoản `ADMIN` / `TRAINER`, kiểm tra reload trang `/members` hoặc `/pt-bookings` không bị `404`.
3. Kiểm tra chức năng quét QR trên Web `/check-in` qua HTTPS (trình duyệt cấp quyền Camera).
4. Mở Mobile App (hoặc APK) đã trỏ `EXPO_PUBLIC_API_URL`, đăng nhập `MEMBER`, kiểm tra tạo QR Check-in (UC03) và AI Assistant / Training Plan (UC18/UC19).
