# Phân công cho Nguyễn Hữu Quyền (`24120424`): UC04 — Quản lý hồ sơ hội viên (`SAD 4.3` & `UCSpec 3.2.1`) — `[ĐÃ HOÀN THÀNH 100%]`

Bạn phụ trách toàn bộ luồng **tra cứu & lọc danh sách hội viên không phân biệt dấu tiếng Việt (`listMembers`)**, **tạo mới hồ sơ hội viên tại quầy Lễ tân (`createMember` sinh mã `HVxxxxxx`)**, **cập nhật thông tin cá nhân & tiền sử chấn thương (`injuryHistory`) có khóa lạc quan `version` (`updateMember`)**, và **ngừng sử dụng mềm hồ sơ hội viên (`deactivateMember` chuyển sang `DEACTIVATED` bảo toàn lịch sử giao dịch — `BR02, BR03`)**.

- **Tài khoản thử:**
  - **Web Admin (`http://localhost:5173/members`):** `admin@fithub.vn` (`ADMIN`).
  - **Mật khẩu chung:** `FitHubDemo!2026`.
- **Giao diện & API:** Đã hoàn thành 100% và đang chạy thật tại `src/backend/src/modules/members/` và `src/web-client/src/pages/Members.tsx`.

---

## 1. Nghiệp vụ

```text
1. Tra cứu & Lọc danh sách hội viên (/members):
   Tìm theo Mã HV (HV001), Họ tên (bỏ dấu tiếng Việt), SĐT, Email + Lọc theo trạng thái (ACTIVE, PENDING_VERIFY, LOCKED, DEACTIVATED)

2. Tạo mới hồ sơ hội viên tại quầy (/members/new):
   ├── Kiểm tra SĐT/Email không trùng với tài khoản khác (BR01)
   ├── Sinh mã hội viên tự động HVxxxxxx (qua sequence fithub_member_code_seq)
   └── Khởi tạo User (PENDING_VERIFY) + MemberProfile + Ghi AuditLog (MEMBER_CREATE)

3. Cập nhật hồ sơ hội viên (/members/:id/edit):
   ├── Phân biệt rõ trường chấn thương (injuryHistory): "Chưa cung cấp" vs "Không có" vs nội dung cụ thể
   ├── Kiểm tra khóa lạc quan version (nếu lệch version ──► trả 409 VERSION_CONFLICT - E2)
   └── Tăng version + Ghi AuditLog (MEMBER_UPDATE)

4. Ngừng sử dụng mềm hồ sơ (deactivateMember - BR02, BR03):
   ├── Bắt buộc nhập lý do ngừng sử dụng (reason) + khớp version
   ├── Chuyển User.status = DEACTIVATED + Thu hồi toàn bộ phiên đăng nhập đang mở
   └── Bảo toàn 100% lịch sử gói tập, hóa đơn thanh toán và lượt check-in (không xóa cứng)
```

---

## 2. Thẻ chức năng (4 thẻ — Đã xong 🟢)

| Mã | Chức năng | Màn hình (Web Admin) | Backend Endpoint | Quyền API | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **MEM-01** | Danh sách hội viên, Thống kê tổng quan & Tìm kiếm bỏ dấu tiếng Việt | `pages/Members.tsx` (`MemberList`) | `GET /api/members`, `GET /api/members/overview` | `ADMIN` | 🟢 |
| **MEM-02** | Xem chi tiết hồ sơ hội viên, Gói tập & Lịch sử mua gói | `pages/Members.tsx` (`MemberDetail`) | `GET /api/members/:id` | `ADMIN` | 🟢 |
| **MEM-03** | Thêm mới & Cập nhật hồ sơ hội viên (Khóa lạc quan `version`) | `pages/Members.tsx` (`MemberForm`) | `POST /api/members`, `PATCH /api/members/:id` | `ADMIN` | 🟢 |
| **MEM-04** | Ngừng sử dụng mềm (`deactivateMember` ➔ `DEACTIVATED`) | `pages/Members.tsx` (`MemberDetail`) | `POST /api/members/:id/deactivate` | `ADMIN` | 🟢 |

---

## 3. Code ở đâu

| Chỗ | Thư mục / File |
| :--- | :--- |
| **Prisma Schema** | `src/backend/prisma/schema.prisma` (`User`, `MemberProfile`, `AuditLog`) |
| **Shared Contracts** | `src/shared/src/index.ts` (`MemberDto`, `MemberDetailDto`, `CreateMemberRequest`, `UpdateMemberRequest`, `DeactivateMemberRequest`) |
| **Backend** | `src/backend/src/modules/members/members.controller.ts`, `members.service.ts`, `members.validation.ts` |
| **Web Client** | `src/web-client/src/pages/Members.tsx` |
