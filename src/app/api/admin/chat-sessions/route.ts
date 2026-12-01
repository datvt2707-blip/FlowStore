import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { listChatSessions, setChatSessionMode } from "@/db/store";
import { notifyZaloOwnerSync } from "@/lib/services/zalo-bot.service";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "chat_sessions")) {
    return NextResponse.json({ message: "Không có quyền xem phiên chat." }, { status: 403 });
  }
  const chatSessions = await listChatSessions();
  return NextResponse.json({ chatSessions });
}

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "chat_sessions")) {
    return NextResponse.json({ message: "Không có quyền điều chỉnh phiên chat." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || body?.externalUserId || "").trim();
  const botMode = String(body?.botMode || "").toUpperCase() === "AUTO" ? "AUTO" : "MANUAL";
  if (!id) {
    return NextResponse.json({ message: "Thiếu mã phiên chat." }, { status: 400 });
  }

  const updated = await setChatSessionMode(id, botMode, {
    muteMinutes: botMode === "MANUAL" ? (body?.muteMinutes ? Number(body.muteMinutes) : 30) : null,
    reason:
      botMode === "MANUAL"
        ? String(body?.reason || `Nhân viên ${session.fullName} tạm nhận hỗ trợ trực tiếp.`)
        : null,
  });
  if (!updated) {
    return NextResponse.json({ message: "Không tìm thấy phiên chat." }, { status: 404 });
  }

  await notifyZaloOwnerSync({
    externalUserId: updated.externalUserId,
    botMode: updated.botMode,
    muteUntil: updated.muteUntil,
    reason: updated.handoverReason,
  });

  await recordAuditLog({
    actor: session,
    action: "CHAT_SESSION_MODE_UPDATE",
    module: "chat_sessions",
    targetId: updated.externalUserId,
    afterData: { botMode: updated.botMode, muteUntil: updated.muteUntil },
  });

  return NextResponse.json({ chatSession: updated });
}
