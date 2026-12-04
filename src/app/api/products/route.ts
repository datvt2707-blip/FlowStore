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
  const priceNum = Number(body.price);
  const rawOriginal =
    body.originalPrice !== undefined && body.originalPrice !== null && body.originalPrice !== ""
      ? Number(body.originalPrice)
      : null;
  if (rawOriginal !== null && (!Number.isFinite(rawOriginal) || rawOriginal <= priceNum)) {
    return NextResponse.json(
      { message: "Giá gạch (giá gốc) phải lớn hơn giá bán để hiển thị giảm giá." },
      { status: 400 },
    );
  }
  const parseList = (v: unknown): string[] =>
    Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean)
      : typeof v === "string"
        ? v
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
        : [];

  const created = await createProduct({
    ...(body.id ? { id: String(body.id) } : {}),
    ...(body.sku ? { sku: String(body.sku) } : {}),
    name: String(body.name),
    categorySlug: String(body.categorySlug || "hoa-bo-nghe-thuat"),
    ...(body.costPrice !== undefined ? { costPrice: Number(body.costPrice) } : {}),
    price: priceNum,
    originalPrice: rawOriginal,
    stock: Number(body.stock ?? 12),
    desc: String(body.desc || "Tuyển chọn hoa tươi mỗi sáng từ tiệm hoa Hương Ly."),
    species: parseList(body.species),
    colors: parseList(body.colors),
    sizes: parseList(body.sizes),
    ...(body.scentProfile !== undefined ? { scentProfile: String(body.scentProfile) } : {}),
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
