# Hướng dẫn chạy và triển khai FitHub (PA5 — Nhóm 13)

## 1. Thông tin mã nguồn

- **Repository GitHub:** https://github.com/neyuqq19/NMCNPM-CQ2024-4-Group13-FitHub
- **Commit đóng gói:** `613c139` (`chore(mobile): support EAS GOOGLE_SERVICES_JSON file env var for FCM builds`)
- **Phạm vi hoàn thiện:** `19/19` Use Cases (`UC01–UC19`) trên Web Portal (Admin/PT), Mobile App (Member/PT) và Backend API.
- **Tệp nén mã nguồn:** `Group13-FitHub-PA5-src.zip` (xuất sạch từ `git archive`, **không** chứa `.env` thật, khóa dịch vụ Firebase/Google, `node_modules`, `dist`, `.local`, `.expo` hay tệp tạm; giữ đầy đủ `*.env.example` và cấu hình triển khai).

---

## 2. Môi trường Demo trực tuyến

- **Web Portal (Admin / PT):** https://fithubgroup13.vercel.app/#/login *(Web dùng `HashRouter`, đường dẫn đăng nhập là `/#/login`)*
- **Backend API:** https://fithub-api-production-ade31245.up.railway.app *(Healthcheck: `GET /api/health`)*
- **Tài khoản mẫu:**
  - Admin: `admin@fithub.vn`
  - PT: `trainer@fithub.vn`
  - *(Mật khẩu demo bàn giao riêng, không lưu trong repository hay gói nộp)*

---

## 3. Hướng dẫn chạy nhanh cục bộ (Windows / Local dự phòng)

1. Giải nén `Group13-FitHub-PA5-src.zip` vào một thư mục ngắn (không dấu càng tốt).
2. Mở PowerShell tại thư mục `src/` và cài đặt dependencies:
   ```powershell
   cd src
   npm ci
   ```
3. **Cách nhanh (tự động chuẩn bị môi trường Local & khởi động):**
   ```powershell
   npm run demo:prepare -- --seed
   npm run demo:local
   ```
   - `demo:prepare` tạo `.env` từ `.env.example` nếu thiếu, cấu hình DB local (`fithub`), chạy Prisma generate/migrate và build API + Web. Cờ `--seed` nạp dữ liệu mẫu.
   - `demo:local` khởi động Backend API (`http://127.0.0.1:3000`) và Web preview (`http://127.0.0.1:5173/#/login`).
   - Dừng DB local khi không dùng: `npm run demo:stop-db`.

4. **Cách thủ công từng thành phần:**
   ```powershell
   # Chỉ tạo .env khi chưa có
   Copy-Item backend/.env.example backend/.env
   Copy-Item web-client/.env.example web-client/.env
   Copy-Item mobile-client/.env.example mobile-client/.env

   # Terminal 1: Khởi động PostgreSQL local
   npm run db:local

   # Terminal 2: Generate, migrate, seed và chạy Backend API
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   npm run dev:api

   # Terminal 3: Chạy Web Portal (Admin/PT)
   npm run dev:web

   # Terminal 4 (tùy chọn): Chạy Mobile App (Expo)
   npm run dev:mobile
   ```
   - Tài khoản seed cục bộ dùng mật khẩu theo biến `SEED_PASSWORD` trong `backend/.env` (mẫu trong `.env.example`: `FitHubDemo!2026`).
   - Lưu ý khi chạy Mobile trên điện thoại thật: đặt `EXPO_PUBLIC_API_URL=http://<IPv4-LAN-máy-chạy-API>:3000` (không dùng `localhost`).

---

## 4. Kiến trúc triển khai

| Thành phần | Nền tảng | Tệp cấu hình trong gói zip |
| :--- | :--- | :--- |
| **PostgreSQL Database** | **Supabase** (`ap-southeast-1`, `33` Prisma migrations) | `src/backend/prisma/schema.prisma`, `src/backend/prisma/migrations/` |
| **Backend API (`@fithub/api`)** | **Railway** (Docker container) | `Dockerfile`, `.dockerignore`, `railway.json` |
| **Web Portal (`@fithub/web`)** | **Vercel** (Vite + React SPA) | `src/web-client/vercel.json` |
| **Mobile App (`@fithub/mobile`)** | **Expo EAS** (Android APK / Expo Web) | `src/mobile-client/eas.json`, `src/mobile-client/app.json`, `src/mobile-client/app.config.js` |

### Biến môi trường cần lưu ý khi tự triển khai

- `backend/.env`: xem đầy đủ chú thích trong `src/backend/.env.example` (gồm `DATABASE_URL`, `DIRECT_URL`, `PORT`, `NODE_ENV`, `SESSION_SECRET`, `CHECKIN_SIGNING_SECRET`, `PT_COMPLETION_SECRET`, `GEMINI_API_KEY`, cấu hình `VNPAY_*`, `FIREBASE_*`, `RESEND_API_KEY`).
- `web-client/.env`: `VITE_API_BASE_URL` (không có dấu `/` ở cuối).
- `mobile-client/.env`: `EXPO_PUBLIC_API_URL`.

> **Chi tiết hơn:** sau khi giải nén `Group13-FitHub-PA5-src.zip`, xem thêm:
> - `DEPLOY.md` — hướng dẫn triển khai Supabase + Railway + Vercel + Expo EAS và checklist smoke-test.
> - `src/docs/SCRUM-134-DEMO.md` — runbook môi trường Demo trực tuyến, kiểm tra cấu hình (`npm run demo:check`, `npm run demo:smoke`) và Local dự phòng.
> - `src/README.md` — tổng quan chạy ứng dụng, kiểm thử và danh mục tài liệu kỹ thuật trong `src/docs/`.
