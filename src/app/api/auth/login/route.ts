import { NextResponse } from "next/server";
import { authenticateUser } from "@/db/store";
import { sessionCookieOptions, signAdmin2faToken, signSessionToken } from "@/lib/auth";
import { sendOtpChallenge } from "@/lib/services/auth-otp.service";

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const identifier = String(body?.identifier ?? "");
    const password = String(body?.password ?? "");

    if (!identifier.trim() || !password) {
      return NextResponse.json(
        { message: "Vui lòng nhập đầy đủ thông tin đăng nhập." },
        { status: 400 },
      );
    }

    const user = await authenticateUser(identifier, password);
    if (!user) {
      return NextResponse.json(
        { message: "Tài khoản hoặc mật khẩu chưa chính xác." },
        { status: 401 },
      );
    }
    if (user.isLocked) {
      return NextResponse.json(
        { message: "Tài khoản này đang tạm khóa. Vui lòng liên hệ hotline 0964 851 720." },
        { status: 403 },
      );
    }

    // Bảo vệ 2 lớp cho Chủ Sáng Lập (super_admin): mật khẩu đúng -> gửi Email OTP -> xác thực Bước 2 mới cấp JWT cookie
    if (user.role === "super_admin") {
      const challengeToken = await signAdmin2faToken({
        userId: user.id,
        email: user.email,
        username: user.username,
      });
      const otpResult = await sendOtpChallenge({
        channel: "email",
        target: user.email,
        bypassStaffCheck: true,
        bypassDailyQuota: true,
      });
      if (!otpResult.ok) {
        return NextResponse.json(
          {
            message:
              otpResult.message ||
              "Không thể gửi mã OTP xác thực 2 lớp tới email quản trị lúc này.",
          },
          { status: otpResult.statusCode ?? 502 },
        );
      }
      const maskedEmail = maskEmailAddress(user.email);
      return NextResponse.json({
        requiresEmailOtp: true,
        challengeToken,
        maskedEmail,
        ...(otpResult.sandboxCodeHint ? { sandboxCodeHint: otpResult.sandboxCodeHint } : {}),
        message: `Đã kiểm tra mật khẩu. Vui lòng nhập mã OTP 6 chữ số đã gửi về ${maskedEmail} để hoàn tất đăng nhập.`,
      });
    }

    const token = await signSessionToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      avatarUrl: user.avatarUrl,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        role: user.role,
        username: user.username,
        email: user.email,
        phone: user.phone,
        fullName: user.fullName,
        avatarUrl: user.avatarUrl,
        city: user.city,
        address: user.address,
        authProvider: user.authProvider,
      },
    });
    res.cookies.set({ ...sessionCookieOptions(req), value: token });
    return res;
  } catch {
    return NextResponse.json({ message: "Không thể xử lý yêu cầu đăng nhập." }, { status: 500 });
  }
}
