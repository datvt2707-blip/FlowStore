# AGENT-GUARDRAILS.md — Hiến Chương Phát Triển & Chống Phá Code
# Dự án: Hương Ly · Tiệm Hoa Phố Cổ (Next.js 16 + Supabase PostgreSQL + Drizzle ORM)

> **BẮT BUỘC ĐỐI VỚI MỌI AI CODING AGENT TRONG VS CODE (Copilot / Cursor / Windsurf / Antigravity / Blackbox / Cline / Claude):**
> Trước khi sửa, tạo mới hoặc xóa BẤT KỲ dòng code nào trong dự án này, bạn **PHẢI đọc hết file này từ đầu đến cuối**.
> Tuyệt đối không đoán cấu trúc file, không tự ý sáng tạo kiến trúc ngoài khuôn khổ dưới đây, và không làm hỏng những tính năng đã hoàn thiện.

---

## 1. Quy Trình Bắt Buộc Trước & Sau Khi Sửa Code (Pre-Flight & Post-Flight)

1. **Đọc nguyên vẹn file trước khi sửa:** Trước khi chỉnh sửa bất kỳ file nào, phải đọc đầy đủ ngữ cảnh xung quanh (hoặc toàn bộ file) để không bao giờ làm thiếu dấu ngoặc `)`, `}`, `]`, thiếu thẻ JSX đóng, hay làm gãy `import`.
2. **Khoanh vùng tối đa (Surgical Edits):**
   - Chỉ sửa đúng file và đúng chức năng được người dùng yêu cầu trong chat.
   - **TUYỆT ĐỐI KHÔNG** tự ý "dọn dẹp", refactor, đổi tên biến/route, hoặc viết lại các module đang hoạt động tốt nếu không được yêu cầu.
   - Không tạo code giả lập (placeholder/TODO) hoặc comment bỏ dở logic giữa chừng.
3. **Kiểm chứng bắt buộc trước khi trả lời xong:**
   Sau khi sửa code xong, **BẮT BUỘC** chạy tuần tự (không được bỏ qua bước nào):
   ```bash
   npm run lint    # ESLint + Prettier: bắt 0 lỗi cú pháp, thiếu ngoặc, unused imports
   npm test        # Vitest: toàn bộ unit tests (hiện 61/61 tests) phải PASS
   npm run build   # next build --webpack: biên dịch Next.js production phải PASS 100%
   ```
   Nếu có chỉnh sửa API route hoặc DB (`src/db/`, `src/app/api/`), phải kiểm tra gọi thử endpoint thực tế hoặc script `tsx` xem có trả `200 OK` và **0 dòng log lỗi `[Drizzle/Supabase fallback]`** hay không.

---

## 2. Tech Stack Thực Tế — Tuyệt Đối Không Đổi Hay Nhầm Framework

- **Framework:** **Next.js 16 App Router** (`next dev -p 3000`, `next build --webpack`) + **React 19** + **TypeScript**.
  - **CẤM** chuyển sang TanStack Start, Vite SPA, PHP, hay MySQL.
- **Styling & Animation:** **Tailwind CSS v4** (`src/styles.css`), **lucide-react** (cho toàn bộ icon UI), **motion/react** (cho animation).
- **Database & ORM:** **Supabase PostgreSQL** + **Drizzle ORM** (`drizzle/schema.ts`, `src/db/index.ts`, `src/db/store.ts`).
  - **Driver BẮT BUỘC:** **`pg` (`node-postgres` `Pool`) + `drizzle-orm/node-postgres`**.
  - **TUYỆT ĐỐI KHÔNG ĐỔI LẠI `postgres` (`postgres.js`)!** Gói `postgres@4.x` bị lỗi query pipelining khi đi qua **Supabase PgBouncer Transaction Pooler (cổng `6543`)**, gây trộn cột dữ liệu (`toISOString is not a function`, `Invalid time value`, `(r.media ?? []).map is not a function`) và treo kết nối `/admin` vô thời hạn.
  - Mọi truy vấn DB phải dùng chung `getDb()` từ `src/db/index.ts` (đã cấu hình `max: 5`, SSL cho Supabase, `pool.on("error")`). Không tự ý `new Pool(...)` rải rác trong route/component.
- **Testing & Tooling:** `vitest` (`^5.1.1`) + `@vitejs/plugin-react` (`^5.2.0`) + ESLint 9 + Prettier 3. Không hạ cấp phiên bản Vitest/Vite gây xung đột `npm install` (`edgesOut`).

---

## 3. Những Vùng Cấm & Quy Tắc Chống Hồi Quy (TUYỆT ĐỐI KHÔNG VI PHẠM)

### A. Bảo mật & Hiển thị Đăng nhập / Quản trị (`/dangnhap`, `/admin`, Header, Footer)
1. **KHÔNG BAO GIỜ** hiển thị lại tài khoản mẫu, mật khẩu mẫu (`HuongLy@2026`, `HoaPhoCo@2026`), hay nút `"Điền nhanh"` / `"Chọn nhanh tài khoản phân quyền RBAC"` lên giao diện `/dangnhap` hoặc `/admin`.
2. **KHÔNG BAO GIỜ** đặt link `"Quản trị"` hay `"Cổng quản trị"` lên thanh điều hướng công khai (`SiteHeader.tsx`) hoặc chân trang (`SiteFooter.tsx`).
   - Khách chưa đăng nhập trên header chỉ thấy nút **Đăng nhập** và **Giỏ hoa**.
   - Nhân sự/Admin sau khi đăng nhập mới thấy mục **`Trang Quản Trị (Admin Dashboard)`** bên trong menu thả xuống dưới Avatar (`{userIsStaff && ...}`).
3. **Điều hướng sau khi đăng nhập trên `/dangnhap`:** Mọi tài khoản (cả khách hàng lẫn admin/nhân sự) sau khi đăng nhập thành công phải được đưa về **Trang chủ `/`** (trừ khi URL có tham số `?next=/...` hợp lệ).
4. **Biến môi trường & Bí mật:** Không bao giờ đưa `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `JWT_SECRET`, key PayOS/SMTP/Resend/Zalo ra phía client (`NEXT_PUBLIC_*`) hoặc hardcode vào code UI.

### B. Kết nối DB & Xử lý Dữ liệu (`src/db/store.ts`, `/api/admin/overview`)
1. Mọi mapper đọc dữ liệu từ PostgreSQL trong `src/db/store.ts` phải giữ nguyên các hàm phòng vệ **`safeIso()`**, **`safeNullableIso()`**, **`safeArray()`** để không bao giờ văng lỗi `.toISOString()` hoặc `.map is not a function`.
2. Khi mở rộng API `/api/admin/overview`, **không gọi trùng lặp** cùng một bảng nhiều lần trong `Promise.all` — hãy truyền dữ liệu đã tải vào `listCustomers(ordersAll)` và `getAdminDashboardMetrics({ ... })`.
3. Ở phía client `/src/app/admin/page.tsx`, luôn giữ cơ chế chống gọi trùng khi mount (`loadedUserRef` / `inFlightRef`), timeout `AbortController`, và giao diện báo lỗi + nút `"Thử tải lại dữ liệu"` để `/admin` không bao giờ treo vô tận.

### C. Đường dẫn Ảnh/Video & Dịch vụ Ngoài (`src/lib/media.ts`, `src/lib/services/`)
1. **Media:** Mọi ảnh/video tĩnh phải đặt trong `src/assets/` hoặc `public/`, và luôn đi qua **`normalizeMediaUrl()` / `assetUrl()`** (`src/lib/media.ts`). Tuyệt đối không lưu đường dẫn ổ cứng (`C:\...`, `D:\...`, `file:///...`) hay link CDN ngoài vào PostgreSQL.
2. **Clean Service Architecture:** Mọi tích hợp bên thứ ba phải đặt cô lập trong `src/lib/services/`:
   - `auth-otp.service.ts` (Firebase SMS / Email OTP / WebOTP)
   - `payment.service.ts` (PayOS / VietQR / VNPAY / MoMo / COD)
   - `contact-notify.service.ts`
   - `chat-assistant.service.ts`
   - `zalo-bot.service.ts`
   - `audit-log.service.ts`
   Không nhúng thẳng SDK thanh toán/mail/LLM vào component React client.

---

## 4. Hệ Thống Thiết Kế "Hương Ly · Tiệm Hoa Phố Cổ"

1. **Khung vuông sắc nét (`rounded-none`):**
   - Áp dụng `rounded-none` trên **TOÀN BỘ** nút bấm, thẻ sản phẩm, ô nhập liệu (`input`, `textarea`, `select`), modal, bảng dữ liệu, tab, thẻ KPI và sidebar Admin.
   - **NGOẠI LỆ DUY NHẤT được phép bo tròn (`rounded-full`):** Avatar người dùng và Biểu đồ tròn (Donut Chart) trong Admin.
2. **Bảng màu chuẩn:**
   - Xanh rêu Phố Cổ đậm: `#24402f` / `#182c20`
   - Giấy dó / parchment ấm: `#ede4d0` / `#e3d8c1` / `#f6f1e4`
   - Vàng đồng / Nắng mai: `#a9873f` / `#f6d38b` / `#ffdf9e`
3. **Các phần không được làm sai lệch:**
   - Giữ nguyên bố cục và logic của **Trang chủ (`SỐ 01` – `SỐ 09`)**, `/cauchuyen`, `/cuahang` (dropdown tự đóng khi đổi route, debounce 150ms), `/ynghiahoa` (hiệu ứng nhấc thẻ + viền vàng `#a9873f` + zoom ảnh mượt), `/dangnhap` (chia đôi 50/50 sáng rõ với ảnh Phố Cổ + vệt nắng mai + chấm sáng vàng), và 18 phân hệ `/admin`.
   - Không tự ý xóa `data-scroll-behavior="smooth"` trên thẻ `<html>` ở `src/app/layout.tsx`.

---

## 5. Bản Đồ Thư Mục Cốt Lõi (Để Tra Cứu Đúng Chỗ, Không Sửa Nhầm File)

- `src/app/` — App Router pages (`page.tsx`, `layout.tsx`, `dangnhap/`, `admin/`, `cuahang/`, `ynghiahoa/`, `taikhoan/`, `thanhtoan/`, `api/`).
- `src/components/shop/` — Header, Footer, Cart, Chat Widget, các section Trang chủ & Cửa hàng.
- `src/components/admin/` — Giao diện 18 phân hệ quản trị (`AdminDashboardOverview`, `AdminCommerceViews`, `AdminSupplyFinanceViews`, `AdminCommunitySystemViews`).
- `src/db/` — `index.ts` (Pool `pg`), `store.ts` (Data access + memory fallback + metrics).
- `src/lib/` — `auth.ts`, `auth-context.tsx`, `rbac.ts`, `media.ts`, `data.ts`, `shop-catalog.ts`, `services/*`.
- `drizzle/` — `schema.ts`, `seed.ts`.
- `src/test/` — 6 file Vitest bảo vệ toàn bộ nghiệp vụ cốt lõi.

---

> **Ghi nhớ:** Nếu người dùng chỉ yêu cầu sửa **một phần nhỏ**, hãy giữ thái độ **kỷ luật — sửa đúng chỗ, đọc kỹ toàn file, chạy đủ `npm run lint && npm test && npm run build`**, tuyệt đối không "tiện tay" sửa sang file không liên quan.
