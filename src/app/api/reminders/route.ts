import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { deleteOccasionReminder, listOccasionReminders, submitOccasionReminder } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

// Public write-only submission (no login required, 5/hr rate-limit, past dates rejected, email delivery inactive)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await submitOccasionReminder(body);
    return NextResponse.json(result, { status: result.ok ? 201 : 400 });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Chưa lưu được; thử lại sau." },
      { status: 500 },
    );
  }
}

// Strict Staff-only reads (matches RLS write-only security for visitors)
export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "reminders")) {
    return NextResponse.json({ message: "Không có quyền." }, { status: 403 });
  }
  const reminders = await listOccasionReminders();
  return NextResponse.json({ reminders });
}

export async function DELETE(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "reminders")) {
    return NextResponse.json({ message: "Không có quyền." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ message: "Thiếu mã lời nhắc." }, { status: 400 });
  await deleteOccasionReminder(id);
  await recordAuditLog({
    actor: session,
    action: "REMINDER_DELETE",
    module: "reminders",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
