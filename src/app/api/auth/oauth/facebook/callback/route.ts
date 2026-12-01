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
      return buildOAuthPopupCompletionHtml({ ok: false, provider: "facebook", message: msg });
    }
    return NextResponse.redirect(
      `${resolveAppOrigin(req)}/dangnhap?error=${encodeURIComponent(msg)}`,
    );
  };

  if (oauthError) {
    return failResponse("Bạn đã hủy đăng nhập Facebook.");
  }
  if (!code || !state || !expectedState || state !== expectedState) {
    return failResponse("Phiên xác thực Facebook không hợp lệ hoặc đã hết hạn.");
  }

  const appId = process.env["FACEBOOK_APP_ID"]?.trim();
  const appSecret = process.env["FACEBOOK_APP_SECRET"]?.trim();
  if (!appId || !appSecret) {
    return failResponse("Máy chủ chưa cấu hình FACEBOOK_APP_ID / FACEBOOK_APP_SECRET.");
  }

  try {
    const origin = resolveAppOrigin(req);
    const redirectUri = `${origin}/api/auth/oauth/facebook/callback`;

    const tokenUrl = new URL("https://graph.facebook.com/v19.0/oauth/access_token");
    tokenUrl.searchParams.set("client_id", appId);
    tokenUrl.searchParams.set("redirect_uri", redirectUri);
    tokenUrl.searchParams.set("client_secret", appSecret);
    tokenUrl.searchParams.set("code", code);

    const tokenRes = await fetch(tokenUrl.toString());
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenJson.access_token) {
      return failResponse("Không đổi được mã xác thực từ Facebook.");
    }

    const meUrl = new URL("https://graph.facebook.com/v19.0/me");
    meUrl.searchParams.set("fields", "id,name,email,picture.type(large)");
    meUrl.searchParams.set("access_token", tokenJson.access_token);
    const meRes = await fetch(meUrl.toString());
    const profile = (await meRes.json()) as {
      id?: string;
      name?: string;
      email?: string;
      picture?: { data?: { url?: string } };
    };

    const identifier = profile.email || (profile.id ? `fb_${profile.id}@facebook.huongly.vn` : "");
    if (!identifier) {
      return failResponse("Facebook chưa trả về thông tin tài khoản hợp lệ.");
    }

    const user = await oauthOrOtpLogin({
      provider: "facebook",
      identifier,
      ...(profile.name ? { fullName: profile.name } : {}),
      ...(profile.picture?.data?.url ? { avatarUrl: profile.picture.data.url } : {}),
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
      ? buildOAuthPopupCompletionHtml({ ok: true, provider: "facebook" })
      : NextResponse.redirect(`${origin}/`);
    res.cookies.set({ ...sessionCookieOptions(req), value: jwt });
    res.cookies.delete("hl_oauth_state");
    return res;
  } catch {
    return failResponse("Có lỗi khi kết nối tới Facebook OAuth.");
  }
}
