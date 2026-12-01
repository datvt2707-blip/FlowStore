import { NextResponse } from "next/server";
import { getChatSessionByExternalId, setChatSessionMode, upsertChatSession } from "@/db/store";
import { notifyZaloOwnerSync } from "@/lib/services/zalo-bot.service";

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

export async function GET(req: Request) {
  if (!isAuthorizedZaloRequest(req)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const externalUserId = searchParams.get("externalUserId")?.trim();
  if (!externalUserId) {
    return NextResponse.json({ message: "Thiếu externalUserId" }, { status: 400 });
  }
  const session = await getChatSessionByExternalId(externalUserId);
  return NextResponse.json({
    externalUserId,
    botMode: session?.botMode ?? "AUTO",
    muteUntil: session?.muteUntil ?? null,
    handoverReason: session?.handoverReason ?? null,
  });
}

export async function POST(req: Request) {
  if (!isAuthorizedZaloRequest(req)) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const externalUserId = String(body?.externalUserId || body?.userId || "").trim();
  const botMode = String(body?.botMode || "MANUAL").toUpperCase() === "AUTO" ? "AUTO" : "MANUAL";
  if (!externalUserId) {
    return NextResponse.json({ message: "Thiếu externalUserId" }, { status: 400 });
  }

  const muteMinutes = body?.muteMinutes !== undefined ? Number(body.muteMinutes) : null;
  const reason = body?.reason ? String(body.reason) : null;

  let updated = await setChatSessionMode(externalUserId, botMode, { muteMinutes, reason });
  if (!updated) {
    updated = await upsertChatSession({
      externalUserId,
      ...(body?.customerName ? { customerName: String(body.customerName) } : {}),
      ...(body?.customerPhone ? { customerPhone: String(body.customerPhone) } : {}),
      botMode,
      muteUntil:
        botMode === "MANUAL" && muteMinutes
          ? new Date(Date.now() + muteMinutes * 60000).toISOString()
          : null,
      handoverAt: botMode === "MANUAL" ? new Date().toISOString() : null,
      handoverReason: reason,
    });
  }

  await notifyZaloOwnerSync({
    externalUserId: updated.externalUserId,
    botMode: updated.botMode,
    muteUntil: updated.muteUntil,
    reason: updated.handoverReason,
  });

  return NextResponse.json({ ok: true, session: updated });
}
