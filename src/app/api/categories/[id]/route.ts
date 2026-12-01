import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { deleteCategory, updateCategory } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "categories")) {
    return NextResponse.json({ message: "Không có quyền sửa danh mục." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const updated = await updateCategory(Number(id), body);
  if (!updated) return NextResponse.json({ message: "Không tìm thấy danh mục." }, { status: 404 });

  await recordAuditLog({
    actor: session,
    action: "CATEGORY_UPDATE",
    module: "categories",
    targetId: id,
    afterData: { name: updated.name, isVisible: updated.isVisible },
  });

  return NextResponse.json({ category: updated });
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "categories")) {
    return NextResponse.json({ message: "Không có quyền xóa danh mục." }, { status: 403 });
  }

  const { id } = await context.params;
  await deleteCategory(Number(id));

  await recordAuditLog({
    actor: session,
    action: "CATEGORY_DELETE",
    module: "categories",
    targetId: id,
  });

  return NextResponse.json({ ok: true });
}
