import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffSession } from "@/lib/auth";
import {
  canAccessAdminModule,
  canModifyStaffPermissions,
  STAFF_ROLES,
  type RoleName,
} from "@/lib/rbac";
import { listCustomers, upsertStaffMember } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

const staffSchema = z.object({
  id: z.string().optional(),
  username: z.string().optional(),
  email: z.string().email(),
  phone: z.string().optional(),
  fullName: z.string().min(2),
  role: z.enum(["super_admin", "admin", "manager", "sales", "warehouse", "shipper"]),
  password: z.string().optional(),
  isLocked: z.boolean().optional(),
});

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "staff")) {
    return NextResponse.json({ message: "Không có quyền xem danh sách nhân sự." }, { status: 403 });
  }
  const all = await listCustomers();
  const staff = all.filter((u) => (STAFF_ROLES as string[]).includes(u.role));
  return NextResponse.json({
    staff,
    canModifyStaffPermissions: canModifyStaffPermissions(session.role),
  });
}

export async function POST(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canModifyStaffPermissions(session.role)) {
    return NextResponse.json(
      { message: "Chỉ Super Admin mới được quyền tạo mới hoặc thay đổi phân quyền nhân viên." },
      { status: 403 },
    );
  }

  const body = await req.json();
  const parsed = staffSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message || "Thông tin nhân sự chưa hợp lệ." },
      { status: 400 },
    );
  }

  const saved = await upsertStaffMember({
    ...(parsed.data.id ? { id: parsed.data.id } : {}),
    ...(parsed.data.username ? { username: parsed.data.username } : {}),
    email: parsed.data.email,
    ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
    fullName: parsed.data.fullName,
    role: parsed.data.role as RoleName,
    ...(parsed.data.password ? { password: parsed.data.password } : {}),
    ...(parsed.data.isLocked !== undefined ? { isLocked: parsed.data.isLocked } : {}),
  });

  await recordAuditLog({
    actor: session,
    action: parsed.data.id ? "STAFF_RBAC_UPDATE" : "STAFF_CREATE",
    module: "staff",
    targetId: saved.id,
    afterData: { email: saved.email, role: saved.role, isLocked: saved.isLocked },
  });

  return NextResponse.json({ staffMember: saved }, { status: parsed.data.id ? 200 : 201 });
}

export async function PATCH(req: Request) {
  return POST(req);
}
