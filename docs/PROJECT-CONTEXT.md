# Hương Ly · Tiệm Hoa Phố Cổ — Tài Liệu Ngữ Cảnh Dự Án

Tài liệu tóm tắt kiến trúc thực tế và các quy tắc vận hành đang áp dụng trên Production (`https://www.shophuongly.id.vn`).

## 1. Ngăn xếp công nghệ (Stack)

- **Framework:** Next.js 16 (App Router), React 19, TypeScript.
- **Database:** PostgreSQL (Supabase) + Drizzle ORM qua `pg` (`node-postgres` Pool).
- **UI & Style:** Tailwind CSS v4 + Motion (`motion/react`), thiết kế Phố Cổ Hà Nội (`#ede4d0` / `#24402f` / `#a9873f`), **bắt buộc `rounded-none`** cho mọi nút, thẻ, input (chỉ giữ `rounded-full` cho avatar và biểu đồ).
- **Hosting & CI/CD:** GitHub (`main`) tự động build và deploy lên Vercel Production (`www.shophuongly.id.vn` và `flow-store-coral.vercel.app`). Mọi thay đổi `.env` trên Vercel đều cần **Redeploy** để nhận giá trị mới.

## 2. Phân luồng Xác thực & Bảo mật Nhân sự (Kịch bản C2)

1. **Tab `OTP Nhanh` (dành riêng cho Khách hàng):**
   - Hỗ trợ **OTP SMS** (Firebase Phone Auth `RecaptchaVerifier` + `signInWithPhoneNumber`, xác minh `idToken` ở server qua `accounts:lookup`; có Sandbox `170603` khi chưa cấu hình `NEXT_PUBLIC_FIREBASE_*`).
   - Hỗ trợ **OTP qua Email** qua luồng riêng `ACTIVE_EMAIL_PROVIDER_OTP_EMAIL`.
   - **Chặn tuyệt đối tài khoản nhân sự/quản trị (`role !== "customer"`):** Khi nhập tên đăng nhập/email/SĐT của `super_admin`, `admin`, `manager`, `sales`, `warehouse`, `shipper`, server trả về HTTP `403` (không trừ quota OTP, không lộ thông tin nội bộ khác ngoài chuỗi người dùng vừa nhập) và hướng dẫn chuyển sang tab **`Mật khẩu`**.
   - **Giới hạn OTP theo ngày (lưu DB `email_daily_usage`):**
     - `FIREBASE_SMS_DAILY_LIMIT` (mặc định `10`/ngày) — hiển thị trực tiếp số lượt còn lại (`X/10`) trên màn hình `/dangnhap`.
     - `OTP_EMAIL_DAILY_LIMIT` (mặc định `100`/ngày) — hiển thị số lượt còn lại (`X/100`) trên tab Email OTP.
2. **Tab `Mật khẩu`:**
   - Nhân viên (`manager`, `sales`, `warehouse`, `shipper`, `admin`) và khách hàng có mật khẩu đăng nhập trực tiếp 1 bước.
   - **Chủ Sáng Lập (`super_admin`) bắt buộc Xác thực 2 lớp (2FA):** Bước 1 nhập đúng mật khẩu -> Server tạo `challengeToken` ký JWT (10 phút) & gửi OTP 6 số về email quản trị qua luồng OTP -> Bước 2 xác thực tại `/api/auth/login/verify-2fa` mới cấp cookie phiên `hl_session`.

## 3. Phân luồng Email 2 Kênh Độc Lập (`email.service.ts`)

- **Luồng 1 (`ACTIVE_EMAIL_PROVIDER_ORDER_STATUS`):** Dành cho xác nhận đơn hàng, hóa đơn, báo giá và nhắc dịp (`resend,mailjet,smtp2go,postmark`).
- **Luồng 2 (`ACTIVE_EMAIL_PROVIDER_OTP_EMAIL`):** Dành riêng cho mã OTP đăng nhập (`mailgun` hoặc `resend,brevo`) nhằm bảo vệ hạn mức gửi thông báo đơn hàng.
- Hỗ trợ 6 HTTP API Providers (`resend`, `brevo`, `mailjet`, `smtp2go`, `postmark`, `mailgun`) kèm Failover 2 lớp (vượt ngưỡng ngày DB hoặc lỗi HTTP tự chuyển sang nhà kế tiếp). `smtp` (Gmail) chỉ chạy khi được ghi tường minh.

## 4. Chatbot AI & Thẻ Sản Phẩm (`chat-assistant.service.ts`)

- Mặc định sử dụng `@google/genai` (`GEMINI_MODEL`, khuyên dùng `gemini-3.5-flash-lite`) cùng 4 Function Calling Tools (`search_products`, `check_order_status`, `calculate_shipping`, `escalate_to_human`), kèm `history` 6 lượt gần nhất.
- Kết quả tìm hoa từ tool `search_products` hoặc fallback catalog sẽ đính kèm mảng `products[]` để `FloatingChatWidget` hiển thị trực tiếp **Thẻ sản phẩm** (Ảnh + Tên + Giá + nút **Thêm vào giỏ** + link **Xem chi tiết**).

## 5. Thanh toán VietQR (`payment.service.ts`)

- Hỗ trợ nhận diện đầy đủ mã chữ viết tắt ngân hàng (`TCB` -> `970407` Techcombank, `VCB` -> `970436` Vietcombank, `MB` -> `970422`, `BIDV`, `CTG`, `ACB`, `TPB`, `VPB`, v.v.) hoặc mã BIN 6 số trực tiếp qua `VIETQR_BANK_ID`.
