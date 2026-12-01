import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { getSiteSettings, updateSiteSettings } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "settings")) {
    return NextResponse.json({ message: "Không có quyền xem cấu hình." }, { status: 403 });
  }
  const settings = await getSiteSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "settings")) {
    return NextResponse.json({ message: "Không có quyền sửa cấu hình." }, { status: 403 });
  }
  const before = await getSiteSettings();
  const body = await req.json();
  const updated = await updateSiteSettings({
    ...(body.shopName !== undefined ? { shopName: String(body.shopName) } : {}),
    ...(body.hotline !== undefined ? { hotline: String(body.hotline) } : {}),
    ...(body.address !== undefined ? { address: String(body.address) } : {}),
    ...(body.email !== undefined ? { email: String(body.email) } : {}),
    ...(body.workingHours !== undefined ? { workingHours: String(body.workingHours) } : {}),
    ...(body.shippingFee !== undefined ? { shippingFee: Number(body.shippingFee) } : {}),
    ...(body.freeShippingThreshold !== undefined
      ? { freeShippingThreshold: Number(body.freeShippingThreshold) }
      : {}),
    ...(body.bankName !== undefined ? { bankName: String(body.bankName) } : {}),
    ...(body.bankAccountNo !== undefined ? { bankAccountNo: String(body.bankAccountNo) } : {}),
    ...(body.bankAccountName !== undefined
      ? { bankAccountName: String(body.bankAccountName) }
      : {}),
    ...(body.seoTitle !== undefined ? { seoTitle: String(body.seoTitle) } : {}),
    ...(body.seoDescription !== undefined ? { seoDescription: String(body.seoDescription) } : {}),
  });

  await recordAuditLog({
    actor: session,
    action: "SITE_SETTINGS_UPDATE",
    module: "settings",
    targetId: "site-settings-1",
    beforeData: { hotline: before.hotline, shippingFee: before.shippingFee },
    afterData: { hotline: updated.hotline, shippingFee: updated.shippingFee },
  });

  return NextResponse.json({ settings: updated });
}
