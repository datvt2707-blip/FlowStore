import { NextResponse } from "next/server";
import { handleIncomingZaloWebhook } from "@/lib/services/zalo-bot.service";

function isAuthorizedZaloRequest(req: Request): boolean {
  const secret = process.env["ZALO_WEBHOOK_SECRET"]?.trim();
  if (!secret) return true;
  const headerSecret =
    req.headers.get("x-zalo-secret")?.trim() ||
    req.headers
      .get("authorization")
      ?.replace(/^Bearer\s+/i, "")
      .trim();
  return headerSecret === secret;
}

export async function POST(req: Request) {
  if (!isAuthorizedZaloRequest(req)) {
    return NextResponse.json({ message: "Sai mã bí mật Zalo webhook." }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const externalUserId = String(
    body?.externalUserId || body?.userId || body?.senderId || "",
  ).trim();
  const text = String(body?.text || body?.message || "").trim();
  if (!externalUserId || !text) {
    return NextResponse.json(
      { message: "Thiếu externalUserId hoặc nội dung tin nhắn." },
      { status: 400 },
    );
  }

  const result = await handleIncomingZaloWebhook({
    externalUserId,
    text,
    ...(body?.customerName ? { customerName: String(body.customerName) } : {}),
    ...(body?.customerPhone ? { customerPhone: String(body.customerPhone) } : {}),
    ...(body?.messageId ? { messageId: String(body.messageId) } : {}),
    ...(body?.isSelf !== undefined ? { isSelf: Boolean(body.isSelf) } : {}),
    ...(body?.channel ? { channel: String(body.channel) } : {}),
  });

  return NextResponse.json(result);
}
