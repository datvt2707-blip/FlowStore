import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { updateCustomerByAdmin } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "customers")) {
    return NextResponse.json({ message: "Không có quyền quản lý khách hàng." }, { status: 403 });
  }
  const body = await req.json();
  const userId = String(body?.userId ?? "");
  if (!userId) return NextResponse.json({ message: "Thiếu mã khách hàng." }, { status: 400 });

  const updated = await updateCustomerByAdmin(userId, {
    ...(body.fullName !== undefined ? { fullName: String(body.fullName) } : {}),
    ...(body.phone !== undefined ? { phone: body.phone ? String(body.phone) : null } : {}),
    ...(body.city !== undefined ? { city: body.city ? String(body.city) : null } : {}),
    ...(body.address !== undefined ? { address: body.address ? String(body.address) : null } : {}),
    ...(body.isLocked !== undefined ? { isLocked: Boolean(body.isLocked) } : {}),
    ...(body.loyaltyTier !== undefined ? { loyaltyTier: String(body.loyaltyTier) } : {}),
    ...(body.notes !== undefined ? { notes: body.notes ? String(body.notes) : null } : {}),
  });

  if (!updated) {
    return NextResponse.json({ message: "Không tìm thấy khách hàng." }, { status: 404 });
  }

  await recordAuditLog({
    actor: session,
    action:
      body.isLocked !== undefined
        ? body.isLocked
          ? "CUSTOMER_LOCK"
          : "CUSTOMER_UNLOCK"
        : "CUSTOMER_UPDATE",
    module: "customers",
    targetId: userId,
    afterData: {
      fullName: updated.fullName,
      isLocked: updated.isLocked,
      loyaltyTier: updated.loyaltyTier,
    },
  });

  return NextResponse.json({ customer: updated });
}
