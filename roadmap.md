# Lộ Trình Phát Triển · Hương Ly — Tiệm Hoa Phố Cổ

## Đã Hoàn Thành (Phase 1 & Storefront Editorial)
- [x] Giao diện trang chủ 4 mùa, chọn hoa theo Tầng Hương, xưởng gói hoa thủ công & thiệp viết tay giấy dó.
- [x] Lịch nhắc nhở dịp quan trọng không cần đăng nhập (`/api/reminders`), trang chính sách & chăm sóc hoa chi tiết.
- [x] Hệ thống sản phẩm & từ điển hoa (`FlowerFrame`, phân loại màu, liên kết 2 chiều với `/cuahang`).
- [x] Khoảnh khắc giao hoa (ảnh & video thật từ `src/assets`, lightbox, tự tạm dừng khi ẩn).

## Đã Hoàn Thành (Phase 2 — Full-Stack, AI, Thanh Toán & Bảo Mật C2)
- [x] Kiến trúc Full-Stack Next.js 16 (App Router) + React 19 + Drizzle ORM + Supabase PostgreSQL (`pg`).
- [x] Đăng nhập Kịch bản C2: Firebase Phone Auth SMS thật (`firebase/auth` + `accounts:lookup`), Email OTP độc lập, chặn tài khoản nhân sự/admin trên luồng `OTP Nhanh`, và xác thực 2 lớp (Mật khẩu + Email OTP) cho `super_admin`.
- [x] Bộ đếm hạn mức OTP theo ngày lưu DB (`10` SMS/ngày & `100` Email OTP/ngày) hiển thị trực tiếp trên `/dangnhap`.
- [x] Hệ thống Email 2 luồng độc lập (`ACTIVE_EMAIL_PROVIDER_ORDER_STATUS` vs `ACTIVE_EMAIL_PROVIDER_OTP_EMAIL`) hỗ trợ `resend`, `brevo`, `mailjet`, `smtp2go`, `postmark`, `mailgun` với Failover 2 lớp.
- [x] Trợ lý AI Gemini Function Calling trả về thẻ sản phẩm thật có nút **Thêm vào giỏ** và **Xem chi tiết** ngay trong hộp chat.
- [x] Thanh toán VietQR hỗ trợ đầy đủ mã ngân hàng (`TCB`, `VCB`, `MB`, `BIDV`, `CTG`, `ACB`...) kèm PayOS, VNPAY, MoMo, SePay & bản đồ giao hoa Leaflet/Google Maps.
- [x] Tối ưu hiển thị Responsive trên thiết bị di động (`360px–430px`) toàn trang.

## Đang Triển Khai / Cấu Hình Môi Trường Thực Tế
- [ ] Hoàn tất verify domain gửi email (`shophuongly.id.vn`) trên Resend / Mailjet / Mailgun và bật schedule gửi mail nhắc dịp.
- [ ] Cập nhật đầy đủ bộ biến môi trường mới trên Vercel Dashboard và Redeploy Production.
