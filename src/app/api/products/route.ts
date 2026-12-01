import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { createProduct, listProducts } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const q = searchParams.get("q");
  const includeHidden = searchParams.get("all") === "1";
  const session = includeHidden ? await requireStaffSession() : null;
  const products = await listProducts({
    ...(category ? { category } : {}),
    ...(q ? { q } : {}),
    includeHidden: Boolean(
      includeHidden && session && canAccessAdminModule(session.role, "products"),
    ),
  });
  return NextResponse.json({ products });
}

export async function POST(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "products")) {
    return NextResponse.json({ message: "Không có quyền quản lý sản phẩm." }, { status: 403 });
  }

  const body = await req.json();
  if (!body?.name || typeof body?.price !== "number") {
    return NextResponse.json({ message: "Thiếu tên hoặc giá sản phẩm." }, { status: 400 });
  }
  const created = await createProduct({
    ...(body.id ? { id: String(body.id) } : {}),
    ...(body.sku ? { sku: String(body.sku) } : {}),
    name: String(body.name),
    categorySlug: String(body.categorySlug || "hoa-bo-nghe-thuat"),
    ...(body.costPrice !== undefined ? { costPrice: Number(body.costPrice) } : {}),
    price: Number(body.price),
    originalPrice: body.originalPrice ? Number(body.originalPrice) : null,
    stock: Number(body.stock ?? 12),
    desc: String(body.desc || "Tuyển chọn hoa tươi mỗi sáng từ tiệm hoa Hương Ly."),
    species: Array.isArray(body.species) ? body.species : [],
    colors: Array.isArray(body.colors) ? body.colors : [],
    sizes: Array.isArray(body.sizes) ? body.sizes : [],
    tag: body.tag ?? null,
    ...(body.image ? { image: String(body.image) } : {}),
    isVisible: body.isVisible ?? true,
    isFeatured: body.isFeatured ?? false,
    isBestseller: body.isBestseller ?? false,
  });

  await recordAuditLog({
    actor: session,
    action: "PRODUCT_CREATE",
    module: "products",
    targetId: created.id,
    beforeData: null,
    afterData: { name: created.name, sku: created.sku, price: created.price, stock: created.stock },
  });

  return NextResponse.json({ product: created }, { status: 201 });
}
