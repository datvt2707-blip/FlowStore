import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { deleteReview, replyToReview, updateReviewStatus } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "reviews")) {
    return NextResponse.json({ message: "Không có quyền kiểm duyệt đánh giá." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();

  if (typeof body?.adminReply === "string" && body.adminReply.trim()) {
    await replyToReview(id, body.adminReply);
    await recordAuditLog({
      actor: session,
      action: "REVIEW_REPLY",
      module: "reviews",
      targetId: id,
      afterData: { adminReply: body.adminReply.trim() },
    });
    return NextResponse.json({ ok: true });
  }

  const status = body?.status;
  if (status !== "approved" && status !== "pending" && status !== "hidden") {
    return NextResponse.json({ message: "Trạng thái không hợp lệ." }, { status: 400 });
  }
  await updateReviewStatus(id, status);
  await recordAuditLog({
    actor: session,
    action: "REVIEW_MODERATE",
    module: "reviews",
    targetId: id,
    afterData: { status },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "reviews")) {
    return NextResponse.json({ message: "Không có quyền xóa đánh giá." }, { status: 403 });
  }

  const { id } = await context.params;
  await deleteReview(id);
  await recordAuditLog({
    actor: session,
    action: "REVIEW_DELETE",
    module: "reviews",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
