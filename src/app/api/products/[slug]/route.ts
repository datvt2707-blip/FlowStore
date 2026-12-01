import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { deleteProduct, getProductBySlug, listReviews, updateProduct } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });
  }
  const reviews = await listReviews({ productId: product.id });
  return NextResponse.json({ product, reviews });
}

export async function PATCH(req: Request, context: { params: Promise<{ slug: string }> }) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "products")) {
    return NextResponse.json({ message: "Không có quyền chỉnh sửa sản phẩm." }, { status: 403 });
  }

  const { slug } = await context.params;
  const existing = await getProductBySlug(slug);
  if (!existing) return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });

  const body = await req.json();
  const updated = await updateProduct(slug, {
    ...(body.name !== undefined ? { name: body.name } : {}),
    ...(body.sku !== undefined ? { sku: body.sku } : {}),
    ...(body.costPrice !== undefined ? { costPrice: Number(body.costPrice) } : {}),
    ...(body.price !== undefined ? { price: Number(body.price) } : {}),
    ...(body.originalPrice !== undefined
      ? { originalPrice: body.originalPrice ? Number(body.originalPrice) : null }
      : {}),
    ...(body.stock !== undefined ? { stock: Number(body.stock) } : {}),
    ...(body.tag !== undefined ? { tag: body.tag } : {}),
    ...(body.desc !== undefined ? { desc: body.desc } : {}),
    ...(body.categorySlug !== undefined ? { categorySlug: body.categorySlug } : {}),
    ...(body.image !== undefined ? { image: body.image } : {}),
    ...(body.thumb !== undefined ? { thumb: body.thumb } : {}),
    ...(body.gallery !== undefined ? { gallery: body.gallery } : {}),
    ...(body.colors !== undefined ? { colors: body.colors } : {}),
    ...(body.sizes !== undefined ? { sizes: body.sizes } : {}),
    ...(body.isVisible !== undefined ? { isVisible: Boolean(body.isVisible) } : {}),
    ...(body.isFeatured !== undefined ? { isFeatured: Boolean(body.isFeatured) } : {}),
    ...(body.isBestseller !== undefined ? { isBestseller: Boolean(body.isBestseller) } : {}),
  });
  if (!updated) return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });

  await recordAuditLog({
    actor: session,
    action: "PRODUCT_UPDATE",
    module: "products",
    targetId: updated.id,
    beforeData: {
      name: existing.name,
      price: existing.price,
      stock: existing.stock,
      isVisible: existing.isVisible,
    },
    afterData: {
      name: updated.name,
      price: updated.price,
      stock: updated.stock,
      isVisible: updated.isVisible,
    },
  });

  return NextResponse.json({ product: updated });
}

export async function DELETE(_req: Request, context: { params: Promise<{ slug: string }> }) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "products")) {
    return NextResponse.json({ message: "Không có quyền xóa sản phẩm." }, { status: 403 });
  }

  const { slug } = await context.params;
  const existing = await getProductBySlug(slug);
  await deleteProduct(slug);

  await recordAuditLog({
    actor: session,
    action: "PRODUCT_DELETE",
    module: "products",
    targetId: slug,
    beforeData: existing ? { name: existing.name, sku: existing.sku } : null,
    afterData: null,
  });

  return NextResponse.json({ ok: true });
}
