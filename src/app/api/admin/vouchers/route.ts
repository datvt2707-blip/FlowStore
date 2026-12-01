import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { createVoucher, deleteVoucher, listVouchers, updateVoucher } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

const createVoucherSchema = z.object({
  code: z.string().min(3).max(32),
  discountType: z.enum(["percent", "fixed"]),
  discountValue: z.number().int().positive(),
  minOrderAmount: z.number().int().nonnegative().default(0),
  maxDiscountAmount: z.number().int().positive().nullable().optional(),
  usageLimit: z.number().int().positive().default(100),
  perCustomerLimit: z.number().int().positive().default(1),
  categoryScope: z.string().optional(),
  endsAt: z.string().min(8),
});

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "vouchers")) {
    return NextResponse.json({ message: "Không có quyền xem voucher." }, { status: 403 });
  }
  const vouchers = await listVouchers();
  return NextResponse.json({ vouchers });
}

export async function POST(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "vouchers")) {
    return NextResponse.json({ message: "Không có quyền tạo voucher." }, { status: 403 });
  }
  const body = await req.json();
  const parsed = createVoucherSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Thông tin mã giảm giá chưa hợp lệ." },
      { status: 400 },
    );
  }
  const created = await createVoucher({
    code: parsed.data.code,
    discountType: parsed.data.discountType,
    discountValue: parsed.data.discountValue,
    minOrderAmount: parsed.data.minOrderAmount,
    ...(parsed.data.maxDiscountAmount !== undefined
      ? { maxDiscountAmount: parsed.data.maxDiscountAmount }
      : {}),
    usageLimit: parsed.data.usageLimit,
    perCustomerLimit: parsed.data.perCustomerLimit,
    ...(parsed.data.categoryScope ? { categoryScope: parsed.data.categoryScope } : {}),
    endsAt: parsed.data.endsAt,
  });

  await recordAuditLog({
    actor: session,
    action: "VOUCHER_CREATE",
    module: "vouchers",
    targetId: created.id,
    afterData: { code: created.code, discountValue: created.discountValue },
  });
  return NextResponse.json({ voucher: created }, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "vouchers")) {
    return NextResponse.json({ message: "Không có quyền sửa voucher." }, { status: 403 });
  }
  const body = await req.json();
  const id = String(body?.id ?? "");
  if (!id) return NextResponse.json({ message: "Thiếu ID voucher." }, { status: 400 });

  const updated = await updateVoucher(id, {
    ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
    ...(body.usageLimit !== undefined ? { usageLimit: Number(body.usageLimit) } : {}),
    ...(body.endsAt !== undefined ? { endsAt: String(body.endsAt) } : {}),
  });
  if (!updated) return NextResponse.json({ message: "Không tìm thấy voucher." }, { status: 404 });

  await recordAuditLog({
    actor: session,
    action: "VOUCHER_UPDATE",
    module: "vouchers",
    targetId: id,
    afterData: { code: updated.code, isActive: updated.isActive },
  });
  return NextResponse.json({ voucher: updated });
}

export async function DELETE(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "vouchers")) {
    return NextResponse.json({ message: "Không có quyền xóa voucher." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ message: "Thiếu ID voucher." }, { status: 400 });
  await deleteVoucher(id);
  await recordAuditLog({
    actor: session,
    action: "VOUCHER_DELETE",
    module: "vouchers",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
