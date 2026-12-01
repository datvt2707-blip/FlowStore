import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserById, trustAdminDevice } from "@/db/store";
import {
  ADMIN_PENDING_COOKIE_NAME,
  sessionCookieOptions,
  signSessionToken,
  verifyAdminPendingToken,
} from "@/lib/auth";
import { verifyOtpChallenge } from "@/lib/services/auth-otp.service";

const schema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Mã OTP phải gồm đúng 6 chữ số."),
});

export async function POST(req: Request) {
  try {
    const match = req.headers.get("cookie")?.match(/(?:^|;\s*)hl_admin_pending=([^;]+)/);
    const pendingToken = match?.[1];
    if (!pendingToken) {
      return NextResponse.json(
        { message: "Phiên xác minh admin đã hết hạn. Vui lòng đăng nhập lại." },
        { status: 401 },
      );
    }

    const pending = await verifyAdminPendingToken(decodeURIComponent(pendingToken));
    if (!pending) {
      return NextResponse.json(
        { message: "Phiên xác minh admin không hợp lệ hoặc đã hết hạn." },
        { status: 401 },
      );
    }

    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Mã OTP chưa hợp lệ." },
        { status: 400 },
      );
    }

    const check = await verifyOtpChallenge({
      channel: "email",
      target: pending.email,
      code: parsed.data.code,
    });
    if (!check.ok) {
      return NextResponse.json(
        { message: check.reason || "Mã xác minh không chính xác." },
        { status: 401 },
      );
    }

    const user = await getUserById(pending.userId);
    if (!user || user.isLocked) {
      return NextResponse.json(
        { message: "Tài khoản quản trị không tồn tại hoặc đang bị khóa." },
        { status: 403 },
      );
    }

    await trustAdminDevice({
      userId: user.id,
      deviceFingerprint: pending.fingerprint,
      deviceName: req.headers.get("sec-ch-ua-platform")?.replaceAll('"', "") || "Thiết bị quản trị",
      ...(req.headers.get("user-agent") ? { userAgent: req.headers.get("user-agent")! } : {}),
      ttlDays: 30,
    });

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
    res.cookies.set({
      ...sessionCookieOptions(req),
      name: ADMIN_PENDING_COOKIE_NAME,
      value: "",
      maxAge: 0,
    });
    return res;
  } catch (error) {
    console.error("[Admin Email OTP] Lỗi xác minh đăng nhập:", error);
    return NextResponse.json(
      { message: "Không thể xác minh mã OTP quản trị lúc này. Vui lòng thử lại." },
      { status: 500 },
    );
  }
}
