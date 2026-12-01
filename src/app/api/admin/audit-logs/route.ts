import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { listAuditLogs } from "@/db/store";

/**
 * MODULE 17: NHẬT KÝ HOẠT ĐỘNG BẤT BIẾN (IMMUTABLE AUDIT LOGS)
 * Chỉ hỗ trợ GET (append-only từ server). Mọi yêu cầu sửa/xóa đều trả HTTP 405.
 */
export async function GET(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "audit_logs")) {
    return NextResponse.json({ message: "Không có quyền xem nhật ký hệ thống." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const mod = searchParams.get("module") ?? undefined;
  const auditLogs = await listAuditLogs(mod);
  return NextResponse.json({ auditLogs });
}

export async function PUT() {
  return NextResponse.json(
    { message: "Nhật ký hệ thống là bất biến (Append-Only), không thể chỉnh sửa." },
    { status: 405 },
  );
}

export async function PATCH() {
  return NextResponse.json(
    { message: "Nhật ký hệ thống là bất biến (Append-Only), không thể chỉnh sửa." },
    { status: 405 },
  );
}

export async function DELETE() {
  return NextResponse.json(
    { message: "Nhật ký hệ thống là bất biến (Append-Only), không thể xóa." },
    { status: 405 },
  );
}
