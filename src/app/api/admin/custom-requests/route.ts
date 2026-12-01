import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import {
  deleteCustomRequest,
  listContactMessages,
  listCustomRequests,
  markContactMessageReplied,
  updateCustomRequest,
  type CustomRequestRecord,
} from "@/db/store";
import { formatVnd } from "@/lib/data";
import { recordAuditLog } from "@/lib/services/audit-log.service";
import { buildPhoCoEmailHtml, sendTransactionalEmail } from "@/lib/services/email.service";

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "custom_requests")) {
    return NextResponse.json({ message: "Không có quyền." }, { status: 403 });
  }
  const [customRequests, contactMessages] = await Promise.all([
    listCustomRequests(),
    listContactMessages(),
  ]);
  return NextResponse.json({ customRequests, contactMessages });
}

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "custom_requests")) {
    return NextResponse.json({ message: "Không có quyền xử lý yêu cầu." }, { status: 403 });
  }

  const body = await req.json();
  if (body?.kind === "contact" && body?.id) {
    await markContactMessageReplied(String(body.id));
    await recordAuditLog({
      actor: session,
      action: "CONTACT_MARK_REPLIED",
      module: "custom_requests",
      targetId: String(body.id),
    });
    return NextResponse.json({ ok: true });
  }

  const id = String(body?.id ?? "");
  if (!id) return NextResponse.json({ message: "Thiếu mã yêu cầu." }, { status: 400 });

  const updated = await updateCustomRequest(id, {
    ...(body.quotedPrice !== undefined
      ? { quotedPrice: body.quotedPrice === null ? null : Number(body.quotedPrice) }
      : {}),
    ...(body.status !== undefined
      ? { status: String(body.status) as CustomRequestRecord["status"] }
      : {}),
    ...(body.adminNote !== undefined ? { adminNote: String(body.adminNote) } : {}),
  });
  if (!updated) return NextResponse.json({ message: "Không tìm thấy yêu cầu." }, { status: 404 });

  await recordAuditLog({
    actor: session,
    action: "CUSTOM_REQUEST_UPDATE",
    module: "custom_requests",
    targetId: id,
    afterData: { status: updated.status, quotedPrice: updated.quotedPrice },
  });

  if (
    body.quotedPrice !== undefined &&
    updated.quotedPrice &&
    updated.customerEmail &&
    !updated.customerEmail.endsWith("@phone.huongly.vn")
  ) {
    void sendTransactionalEmail({
      to: updated.customerEmail,
      subject: `Báo giá mẫu hoa thiết kế riêng — Hương Ly Phố Cổ`,
      html: buildPhoCoEmailHtml({
        heading: `Báo giá cho ${updated.customerName}`,
        paragraphs: [
          `Nghệ nhân Hương Ly đã tiếp nhận yêu cầu thiết kế riêng (${updated.preferredFlowers || updated.colorPalette || "hoa thiết kế theo yêu cầu"}) của bạn.`,
          updated.adminNote
            ? `Ghi chú thợ hoa: ${updated.adminNote}`
            : "Mẫu hoa dự kiến sử dụng hoa tươi cắt gốc sáng sớm cùng giấy gói thủ công.",
        ],
        highlightBox: formatVnd(updated.quotedPrice),
      }),
    }).catch(() => {});
  }

  return NextResponse.json({ request: updated });
}

export async function DELETE(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "custom_requests")) {
    return NextResponse.json({ message: "Không có quyền xóa yêu cầu." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id")?.trim() || "";
  if (!id) return NextResponse.json({ message: "Thiếu mã yêu cầu." }, { status: 400 });

  await deleteCustomRequest(id);
  await recordAuditLog({
    actor: session,
    action: "CUSTOM_REQUEST_DELETE",
    module: "custom_requests",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
