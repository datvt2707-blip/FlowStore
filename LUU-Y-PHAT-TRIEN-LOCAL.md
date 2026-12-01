# Hương Ly · Tiệm Hoa Phố Cổ — Hướng dẫn chạy & phát triển Local (VS Code)

> **Lưu ý cho mọi AI Agent trong VS Code:** Đọc bắt buộc [`AGENT-GUARDRAILS.md`](./AGENT-GUARDRAILS.md) và [`AGENTS.md`](./AGENTS.md) trước khi chỉnh sửa bất kỳ file nào.

## 1. Kiến trúc công nghệ hiện tại
- **Framework:** Next.js 16 (App Router, Turbopack dev / `--webpack` build) + React 19 + TypeScript.
- **Giao diện & chuyển động:** Tailwind CSS v4 + Radix UI + `lucide-react` + `motion/react`.
- **Cơ sở dữ liệu:** Supabase PostgreSQL (Transaction Pooler cổng `6543`) + Drizzle ORM với driver **`pg` (`node-postgres` `Pool`)**.
- **Dịch vụ mở rộng:** Tách gọn trong `src/lib/services/` (`auth-otp.service.ts`, `payment.service.ts`, `contact-notify.service.ts`, `chat-assistant.service.ts`, `zalo-bot.service.ts`, `audit-log.service.ts`).

## 2. Chạy dự án trên máy Local (Windows / VS Code)
1. Sao chép `.env.example` thành `.env` và điền thông tin Supabase (`DATABASE_URL` cổng `6543`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`).
2. Cài thư viện bằng npm (Node 20/22 LTS):
   ```powershell
   npm install
   ```
   *(Nếu từng lỗi `edgesOut` từ bộ nhớ đệm cũ: xóa thư mục `node_modules` và file `package-lock.json` rồi chạy lại `npm install`.)*
3. Đẩy schema & dữ liệu mẫu lần đầu (nếu DB trống):
   ```powershell
   npm run db:push
   npm run db:seed
   ```
4. Khởi chạy server phát triển:
   ```powershell
   npm run dev
   ```
   Mở `http://localhost:3000`.

## 3. Lệnh kiểm tra chất lượng trước khi commit / kết thúc task
```powershell
npm run lint
npm test
npm run build
```

## 4. Quy chuẩn Media
Toàn bộ ảnh và video nằm trong `src/assets/` (và `public/`), luôn chuẩn hóa đường dẫn qua `normalizeMediaUrl()` / `assetUrl()` trong `src/lib/media.ts`, không dùng link CDN cũ và không lưu đường dẫn ổ cứng (`C:\...`, `D:\...`) vào cơ sở dữ liệu.
