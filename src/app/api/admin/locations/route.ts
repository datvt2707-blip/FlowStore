import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { deleteDeliveryZone, listDeliveryZones, upsertDeliveryZone } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

const upsertSchema = z.object({
  id: z.string().optional(),
  province: z.string().trim().min(2).max(120),
  district: z.string().trim().min(2).max(120),
  wards: z.array(z.string().trim().min(1)).min(1),
  shippingFeeOverride: z.number().int().min(0).max(500000).nullable().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

function canViewZones(role: string) {
  return canAccessAdminModule(role, "shipping") || canAccessAdminModule(role, "settings");
}

function canEditZones(role: string) {
  return role === "super_admin" || role === "admin" || role === "manager";
}

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canViewZones(session.role)) {
    return NextResponse.json({ message: "Không có quyền xem địa bàn giao hoa." }, { status: 403 });
  }
  const zones = await listDeliveryZones({ includeInactive: true });
  return NextResponse.json({ zones });
}

export async function POST(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canEditZones(session.role)) {
    return NextResponse.json(
      { message: "Chỉ Quản lý / Admin mới được chỉnh sửa địa bàn giao hoa." },
      { status: 403 },
    );
  }
  const raw = await req.json();
  const parsed = upsertSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Vui lòng nhập đầy đủ Tỉnh/TP, Quận/Huyện và ít nhất 1 Phường/Xã." },
      { status: 400 },
    );
  }
  const zone = await upsertDeliveryZone({
    ...(parsed.data.id ? { id: parsed.data.id } : {}),
    province: parsed.data.province,
    district: parsed.data.district,
    wards: parsed.data.wards,
    ...(parsed.data.shippingFeeOverride !== undefined
      ? { shippingFeeOverride: parsed.data.shippingFeeOverride }
      : {}),
    ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    ...(parsed.data.sortOrder !== undefined ? { sortOrder: parsed.data.sortOrder } : {}),
  });

  await recordAuditLog({
    actor: session,
    action: parsed.data.id ? "DELIVERY_ZONE_UPDATE" : "DELIVERY_ZONE_UPSERT",
    module: "shipping",
    targetId: zone.id,
    afterData: { province: zone.province, district: zone.district, wardsCount: zone.wards.length },
  });

  return NextResponse.json({ zone });
}

export async function PATCH(req: Request) {
  return POST(req);
}

export async function DELETE(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canEditZones(session.role)) {
    return NextResponse.json(
      { message: "Chỉ Quản lý / Admin mới được xóa địa bàn giao hoa." },
      { status: 403 },
    );
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ message: "Thiếu id địa bàn." }, { status: 400 });
  }
  const removed = await deleteDeliveryZone(id);
  if (removed) {
    await recordAuditLog({
      actor: session,
      action: "DELIVERY_ZONE_DELETE",
      module: "shipping",
      targetId: id,
    });
  }
  return NextResponse.json({ ok: removed });
}
