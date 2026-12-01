import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { createCategory, listCategories } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function GET() {
  const categories = await listCategories(false);
  return NextResponse.json({ categories });
}

export async function POST(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "categories")) {
    return NextResponse.json({ message: "Không có quyền quản lý danh mục." }, { status: 403 });
  }

  const body = await req.json();
  if (!body?.name || !body?.slug) {
    return NextResponse.json({ message: "Thiếu tên hoặc slug danh mục." }, { status: 400 });
  }
  const created = await createCategory({
    parentId: body.parentId ? Number(body.parentId) : null,
    slug: String(body.slug),
    name: String(body.name),
    label: String(body.label || body.name),
    intro: String(body.intro || ""),
    image: body.image ?? null,
    metaTitle: body.metaTitle ?? null,
    metaDescription: body.metaDescription ?? null,
    isVisible: body.isVisible ?? true,
    popout: Boolean(body.popout),
    sortOrder: Number(body.sortOrder ?? 10),
  });

  await recordAuditLog({
    actor: session,
    action: "CATEGORY_CREATE",
    module: "categories",
    targetId: String(created.id),
    afterData: { name: created.name, slug: created.slug },
  });

  return NextResponse.json({ category: created }, { status: 201 });
}
