import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { oauthOrOtpLogin } from "@/db/store";
import { sessionCookieOptions, signSessionToken } from "@/lib/auth";
import { resolveAppOrigin } from "@/lib/oauth-helpers";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const provider = searchParams.get("provider")?.trim().toLowerCase();
  const mode = searchParams.get("mode")?.trim().toLowerCase() || "redirect";
  const format = searchParams.get("format")?.trim().toLowerCase() || "";

  if (provider !== "google" && provider !== "facebook") {
    return NextResponse.json({ message: "Nhà cung cấp OAuth không hợp lệ." }, { status: 400 });
  }

  const origin = resolveAppOrigin(req);
  const stateToken = `${crypto.randomBytes(16).toString("hex")}.${mode === "popup" ? "popup" : "redirect"}`;

  let authUrl: string | null = null;
  if (provider === "google") {
    const clientId = process.env["GOOGLE_CLIENT_ID"]?.trim();
    if (clientId) {
      const redirectUri = `${origin}/api/auth/oauth/google/callback`;
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state: stateToken,
        prompt: "select_account",
      });
      authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    }
  } else {
    const appId = process.env["FACEBOOK_APP_ID"]?.trim();
    if (appId) {
      const redirectUri = `${origin}/api/auth/oauth/facebook/callback`;
      const params = new URLSearchParams({
        client_id: appId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "email,public_profile",
        state: stateToken,
      });
      authUrl = `https://www.facebook.com/v19.0/dialog/oauth?${params.toString()}`;
    }
  }

  if (!authUrl) {
    return NextResponse.json(
      {
        configured: false,
        provider,
        message:
          provider === "google"
            ? "Chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET trong .env."
            : "Chưa cấu hình FACEBOOK_APP_ID / FACEBOOK_APP_SECRET trong .env.",
      },
      { status: 200 },
    );
  }

  const res =
    format === "json"
      ? NextResponse.json({ configured: true, authUrl })
      : NextResponse.redirect(authUrl);

  const cookieBase = sessionCookieOptions(req);
  res.cookies.set({
    name: "hl_oauth_state",
    value: stateToken,
    httpOnly: true,
    sameSite: cookieBase.sameSite,
    secure: cookieBase.secure,
    path: "/",
    maxAge: 600,
  });
  return res;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const provider = body?.provider;
    const identifier = String(body?.identifier ?? "").trim();
    const fullName = body?.fullName ? String(body.fullName) : undefined;
    const avatarUrl = body?.avatarUrl ? String(body.avatarUrl) : undefined;

    if (provider !== "google" && provider !== "facebook" && provider !== "phone") {
      return NextResponse.json({ message: "Phương thức xác thực không hợp lệ." }, { status: 400 });
    }
    if (!identifier) {
      return NextResponse.json(
        { message: "Thiếu thông tin định danh tài khoản." },
        { status: 400 },
      );
    }

    if (provider === "phone") {
      const otp = String(body?.otp ?? body?.otpCode ?? "").trim();
      if (otp !== "170603" && otp.length !== 6) {
        return NextResponse.json({ message: "Mã OTP gồm 6 chữ số chưa hợp lệ." }, { status: 400 });
      }
    }

    const user = await oauthOrOtpLogin({
      provider,
      identifier,
      ...(fullName ? { fullName } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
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
    return NextResponse.json({ message: "Đăng nhập nhanh chưa thành công." }, { status: 500 });
  }
}
