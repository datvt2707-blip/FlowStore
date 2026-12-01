import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import {
  deleteCmsContent,
  listCmsContents,
  upsertCmsContent,
  type CmsContentRecord,
} from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "cms")) {
    return NextResponse.json({ message: "Không có quyền truy cập CMS." }, { status: 403 });
  }
  const contents = await listCmsContents();
  return NextResponse.json({ cmsContents: contents });
}

export async function POST(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "cms")) {
    return NextResponse.json({ message: "Không có quyền chỉnh sửa CMS." }, { status: 403 });
  }
  const body = await req.json();
  if (!body?.key || !body?.title || !body?.body) {
    return NextResponse.json({ message: "Thiếu key, tiêu đề hoặc nội dung CMS." }, { status: 400 });
  }
  const saved = await upsertCmsContent({
    ...(body.id ? { id: String(body.id) } : {}),
    key: String(body.key),
    sectionType: (body.sectionType || "news") as CmsContentRecord["sectionType"],
    title: String(body.title),
    ...(body.subtitle ? { subtitle: String(body.subtitle) } : {}),
    body: String(body.body),
    ...(body.imageUrl ? { imageUrl: String(body.imageUrl) } : {}),
    ...(body.seoTitle ? { seoTitle: String(body.seoTitle) } : {}),
    ...(body.seoDescription ? { seoDescription: String(body.seoDescription) } : {}),
    isPublished: body.isPublished ?? true,
  });

  await recordAuditLog({
    actor: session,
    action: "CMS_UPSERT",
    module: "cms",
    targetId: saved.id,
    afterData: { key: saved.key, title: saved.title, isPublished: saved.isPublished },
  });

  return NextResponse.json({ content: saved });
}

export async function DELETE(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "cms")) {
    return NextResponse.json({ message: "Không có quyền xóa CMS." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ message: "Thiếu ID." }, { status: 400 });
  await deleteCmsContent(id);
  await recordAuditLog({
    actor: session,
    action: "CMS_DELETE",
    module: "cms",
    targetId: id,
  });
  return NextResponse.json({ ok: true });
}
