import { NextResponse } from "next/server";
import { z } from "zod";
import { oauthOrOtpLogin } from "@/db/store";
import { sessionCookieOptions, signSessionToken } from "@/lib/auth";
import {
  checkQuickOtpPolicyForTarget,
  normalizeVnPhoneToLocal,
  verifyFirebasePhoneIdToken,
  verifyOtpChallenge,
} from "@/lib/services/auth-otp.service";

const schema = z.object({
  channel: z.enum(["sms", "email"]),
  target: z.string().trim().min(3),
  code: z.string().trim().optional(),
  firebaseIdToken: z.string().trim().optional(),
  fullName: z.string().trim().optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Thông tin xác thực chưa hợp lệ." },
        { status: 400 },
      );
    }

    // Chặn tuyệt đối tài khoản nhân sự/điều hành ở endpoint OTP Nhanh
    const policy = await checkQuickOtpPolicyForTarget(parsed.data.target);
    if (policy.blocked) {
      return NextResponse.json(
        {
          blockedByPolicy: true,
          message: policy.message,
        },
        { status: 403 },
      );
    }

    let resolvedIdentifier = parsed.data.target;

    if (parsed.data.channel === "sms" && parsed.data.firebaseIdToken) {
      const verified = await verifyFirebasePhoneIdToken({
        idToken: parsed.data.firebaseIdToken,
        expectedPhone: parsed.data.target,
      });
      if (!verified.ok) {
        return NextResponse.json({ message: verified.reason }, { status: 401 });
      }
      resolvedIdentifier = verified.phoneNumber;
    } else {
      const code = parsed.data.code?.trim() || "";
      if (code.length !== 6) {
        return NextResponse.json({ message: "Mã OTP phải gồm đúng 6 chữ số." }, { status: 400 });
      }
      const check = await verifyOtpChallenge({
        channel: parsed.data.channel,
        target: parsed.data.target,
        code,
      });
      if (!check.ok) {
        return NextResponse.json(
          { message: check.reason || "Mã OTP không chính xác." },
          { status: 401 },
        );
      }
      if (parsed.data.channel === "sms") {
        resolvedIdentifier = normalizeVnPhoneToLocal(parsed.data.target);
      }
    }

    const user = await oauthOrOtpLogin({
      provider: parsed.data.channel === "sms" ? "phone" : "email_otp",
      identifier: resolvedIdentifier,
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
