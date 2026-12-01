import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import {
  normalizeOrderStatus,
  updateOrderStatusWithHistory,
  VALID_ORDER_STATUSES,
  type OrderStatus,
} from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";
import { buildPhoCoEmailHtml, sendTransactionalEmail } from "@/lib/services/email.service";

const STATUS_LABEL_VI: Record<string, string> = {
  pending: "Chờ tiếp nhận",
  confirmed: "Đã xác nhận",
  preparing: "Thợ hoa đang cắm & gói tay",
  ready_to_ship: "Đã hoàn thành bó hoa, chờ xuất giao",
  shipping: "Shipper đang giao hỏa tốc",
  delivered: "Đã giao hoàn tất",
  cancelled: "Đã hủy",
  refund_requested: "Đang xử lý hoàn tiền",
  refunded: "Đã hoàn tiền",
};

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "orders")) {
    return NextResponse.json({ message: "Không có quyền cập nhật đơn hàng." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const rawStatus = String(body?.status ?? "").trim();
  const normalized = normalizeOrderStatus(rawStatus);
  if (!VALID_ORDER_STATUSES.includes(normalized)) {
    return NextResponse.json({ message: "Trạng thái đơn không hợp lệ." }, { status: 400 });
  }

  const note = typeof body?.note === "string" ? body.note.trim() : undefined;
  const res = await updateOrderStatusWithHistory({
    orderId: id,
    status: normalized as OrderStatus,
    actorId: session.userId,
    actorName: session.fullName || session.username,
    ...(note ? { note } : {}),
  });
  if (!res) return NextResponse.json({ message: "Không tìm thấy đơn hàng." }, { status: 404 });

  await recordAuditLog({
    actor: session,
    action: "ORDER_STATUS_UPDATE",
    module: "orders",
    targetId: id,
    beforeData: { status: res.previousStatus },
    afterData: { status: res.order.status, note: note ?? null },
  });

  if (res.order.customerEmail && !res.order.customerEmail.endsWith("@phone.huongly.vn")) {
    const label = STATUS_LABEL_VI[res.order.status] || res.order.status;
    void sendTransactionalEmail({
      to: res.order.customerEmail,
      subject: `Cập nhật đơn ${res.order.orderCode}: ${label}`,
      html: buildPhoCoEmailHtml({
        heading: `Đơn hoa ${res.order.orderCode} chuyển trạng thái`,
        paragraphs: [
          `Xin chào ${res.order.customerName}, đơn hoa của bạn hiện ở trạng thái: ${label}.`,
          note
            ? `Ghi chú từ tiệm hoa: ${note}`
            : `Lịch giao dự kiến: ${res.order.deliveryDate} (${res.order.deliverySlot}).`,
        ],
        highlightBox: label,
      }),
    }).catch(() => {});
  }

  return NextResponse.json({ order: res.order });
}
