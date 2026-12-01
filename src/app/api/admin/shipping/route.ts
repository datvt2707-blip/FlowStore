import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { assignOrderShipping } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

const shippingSchema = z.object({
  orderId: z.string().min(1),
  shipperId: z.string().nullable().optional(),
  shipperName: z.string().nullable().optional(),
  trackingCode: z.string().nullable().optional(),
  deliveryIssueNote: z.string().nullable().optional(),
  shippingFee: z.number().int().nonnegative().optional(),
});

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "shipping")) {
    return NextResponse.json({ message: "Không có quyền điều phối giao hàng." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = shippingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Thông tin giao vận chưa hợp lệ." }, { status: 400 });
  }

  const updated = await assignOrderShipping(parsed.data.orderId, {
    ...(parsed.data.shipperId !== undefined ? { shipperId: parsed.data.shipperId } : {}),
    ...(parsed.data.shipperName !== undefined ? { shipperName: parsed.data.shipperName } : {}),
    ...(parsed.data.trackingCode !== undefined ? { trackingCode: parsed.data.trackingCode } : {}),
    ...(parsed.data.deliveryIssueNote !== undefined
      ? { deliveryIssueNote: parsed.data.deliveryIssueNote }
      : {}),
    ...(parsed.data.shippingFee !== undefined ? { shippingFee: parsed.data.shippingFee } : {}),
  });

  if (!updated) {
    return NextResponse.json({ message: "Không tìm thấy đơn hàng." }, { status: 404 });
  }

  await recordAuditLog({
    actor: session,
    action: "SHIPPING_ASSIGN",
    module: "shipping",
    targetId: updated.id,
    afterData: {
      shipperName: updated.shipperName,
      trackingCode: updated.trackingCode,
      deliveryIssueNote: updated.deliveryIssueNote,
    },
  });

  return NextResponse.json({ order: updated });
}
