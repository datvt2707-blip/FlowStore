import { NextResponse } from "next/server";

export function resolveAppOrigin(req: Request): string {
  const configured = process.env["APP_URL"]?.trim() || process.env["NEXT_PUBLIC_SITE_URL"]?.trim();
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const fwdProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (fwdHost && !fwdHost.includes("localhost")) {
    return `${fwdProto}://${fwdHost}`;
  }
  if (configured) {
    return configured.replace(/\/$/, "");
  }
  const url = new URL(req.url);
  return `${url.protocol}//${url.host}`;
}

export function buildOAuthPopupCompletionHtml(input: {
  ok: boolean;
  provider: "google" | "facebook";
  message?: string;
}): NextResponse {
  const safeMsg = JSON.stringify(
    input.message || (input.ok ? "Đăng nhập thành công." : "Đăng nhập chưa thành công."),
  );
  const statusFlag = input.ok ? "true" : "false";
  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8" /><title>Xác thực ${input.provider}</title></head>
<body style="font-family:Georgia,serif;background:#ede4d0;color:#24402f;padding:32px;text-align:center;">
  <p style="font-size:15px;">${input.ok ? "Đã xác thực tài khoản thành công, đang quay lại Hương Ly..." : "Chưa hoàn tất xác thực. Bạn có thể đóng cửa sổ này."}</p>
  <script>
    (function () {
      var ok = ${statusFlag};
      var msg = ${safeMsg};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(
            { type: ok ? "OAUTH_AUTH_SUCCESS" : "OAUTH_AUTH_ERROR", provider: "${input.provider}", message: msg },
            window.location.origin
          );
          setTimeout(function () { window.close(); }, 180);
          return;
        }
      } catch (e) {}
      window.location.replace(ok ? "/taikhoan" : "/dangnhap");
    })();
  </script>
</body>
</html>`;
  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
