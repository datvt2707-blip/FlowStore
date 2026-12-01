import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { oauthOrOtpLogin } from "@/db/store";
import { sessionCookieOptions, signSessionToken } from "@/lib/auth";
import { buildOAuthPopupCompletionHtml, resolveAppOrigin } from "@/lib/oauth-helpers";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code")?.trim();
  const state = searchParams.get("state")?.trim();
  const oauthError = searchParams.get("error");
  const cookieStore = await cookies();
  const expectedState = cookieStore.get("hl_oauth_state")?.value;
  const isPopup = state?.endsWith(".popup") ?? true;

  const failResponse = (msg: string) => {
    if (isPopup) {
      return buildOAuthPopupCompletionHtml({ ok: false, provider: "google", message: msg });
    }
    return NextResponse.redirect(
      `${resolveAppOrigin(req)}/dangnhap?error=${encodeURIComponent(msg)}`,
    );
  };

  if (oauthError) {
    return failResponse("Bạn đã hủy đăng nhập Google.");
  }
  if (!code || !state || !expectedState || state !== expectedState) {
    return failResponse("Phiên xác thực Google không hợp lệ hoặc đã hết hạn.");
  }

  const clientId = process.env["GOOGLE_CLIENT_ID"]?.trim();
  const clientSecret = process.env["GOOGLE_CLIENT_SECRET"]?.trim();
  if (!clientId || !clientSecret) {
    return failResponse("Máy chủ chưa cấu hình GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.");
  }

  try {
    const origin = resolveAppOrigin(req);
    const redirectUri = `${origin}/api/auth/oauth/google/callback`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenJson.access_token) {
      return failResponse("Không đổi được mã xác thực từ Google.");
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = (await userInfoRes.json()) as {
      email?: string;
      name?: string;
      picture?: string;
    };
    if (!profile.email) {
      return failResponse("Google chưa cấp quyền đọc địa chỉ email của bạn.");
    }

    const user = await oauthOrOtpLogin({
      provider: "google",
      identifier: profile.email,
      ...(profile.name ? { fullName: profile.name } : {}),
      ...(profile.picture ? { avatarUrl: profile.picture } : {}),
    });

    if (user.isLocked) {
      return failResponse("Tài khoản này đang tạm khóa. Vui lòng liên hệ hotline 0964 851 720.");
    }

    const jwt = await signSessionToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      avatarUrl: user.avatarUrl,
    });

    const res = isPopup
      ? buildOAuthPopupCompletionHtml({ ok: true, provider: "google" })
      : NextResponse.redirect(`${origin}/`);
    res.cookies.set({ ...sessionCookieOptions(req), value: jwt });
    res.cookies.delete("hl_oauth_state");
    return res;
  } catch {
    return failResponse("Có lỗi khi kết nối tới Google OAuth.");
  }
}
