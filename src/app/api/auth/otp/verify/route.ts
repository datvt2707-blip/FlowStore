import { NextResponse } from "next/server";
import { z } from "zod";
import { oauthOrOtpLogin } from "@/db/store";
import { sessionCookieOptions, signSessionToken } from "@/lib/auth";
import { verifyOtpChallenge } from "@/lib/services/auth-otp.service";

const schema = z.object({
  channel: z.enum(["sms", "email"]),
  target: z.string().trim().min(5),
  code: z.string().trim().length(6, "Mã OTP phải gồm đúng 6 chữ số."),
  fullName: z.string().trim().optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Mã OTP chưa hợp lệ." },
        { status: 400 },
      );
    }

    const check = await verifyOtpChallenge({
      channel: parsed.data.channel,
      target: parsed.data.target,
      code: parsed.data.code,
    });
    if (!check.ok) {
      return NextResponse.json(
        { message: check.reason || "Mã OTP không chính xác." },
        { status: 401 },
      );
    }

    const user = await oauthOrOtpLogin({
      provider: parsed.data.channel === "sms" ? "phone" : "email_otp",
      identifier: parsed.data.target,
      ...(parsed.data.fullName ? { fullName: parsed.data.fullName } : {}),
    });

    if (user.isLocked) {
      return NextResponse.json(
        { message: "Tài khoản này đang tạm khóa. Vui lòng liên hệ hotline 0964 851 720." },
        { status: 403 },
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
    return NextResponse.json({ message: "Chưa thể xác thực OTP lúc này." }, { status: 500 });
  }
}
