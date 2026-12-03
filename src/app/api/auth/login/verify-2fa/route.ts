import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserById } from "@/db/store";
import { sessionCookieOptions, signSessionToken, verifyAdmin2faToken } from "@/lib/auth";
import { sendOtpChallenge, verifyOtpChallenge } from "@/lib/services/auth-otp.service";

const schema = z.object({
  challengeToken: z.string().trim().min(10, "Phiên xác thực 2 lớp không hợp lệ."),
  code: z.string().trim().optional(),
  resend: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Dữ liệu xác thực không hợp lệ." },
        { status: 400 },
      );
    }

    const payload = await verifyAdmin2faToken(parsed.data.challengeToken);
    if (!payload) {
      return NextResponse.json(
        { message: "Phiên xác thực 2 lớp đã hết hạn (10 phút). Vui lòng đăng nhập lại mật khẩu." },
        { status: 401 },
      );
    }

    const user = await getUserById(payload.userId);
    if (!user || user.isLocked || user.role !== "super_admin") {
      return NextResponse.json(
        { message: "Tài khoản quản trị không hợp lệ hoặc đã tạm khóa." },
        { status: 403 },
      );
    }

    if (parsed.data.resend) {
      const resent = await sendOtpChallenge({
        channel: "email",
        target: user.email,
        bypassStaffCheck: true,
        bypassDailyQuota: true,
      });
      if (!resent.ok) {
        return NextResponse.json(
          { message: resent.message || "Chưa gửi lại được mã OTP lúc này." },
          { status: resent.statusCode ?? 502 },
        );
      }
      return NextResponse.json({
        ok: true,
        ...(resent.sandboxCodeHint ? { sandboxCodeHint: resent.sandboxCodeHint } : {}),
        message: "Đã gửi lại mã OTP 6 chữ số mới tới email quản trị.",
      });
    }

    const code = parsed.data.code?.trim() || "";
    if (code.length !== 6) {
      return NextResponse.json({ message: "Mã OTP phải gồm đúng 6 chữ số." }, { status: 400 });
    }

    const check = await verifyOtpChallenge({
      channel: "email",
      target: user.email,
      code,
    });
    if (!check.ok) {
      return NextResponse.json(
        { message: check.reason || "Mã OTP 6 chữ số chưa chính xác." },
        { status: 401 },
      );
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
    return NextResponse.json(
      { message: "Không thể hoàn tất xác thực 2 lớp lúc này." },
      { status: 500 },
    );
  }
}
