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
  const nextPrice = body.price !== undefined ? Number(body.price) : existing.price;
  let nextOriginal: number | null | undefined = undefined;
  if (body.originalPrice !== undefined) {
    if (
      body.originalPrice === null ||
      body.originalPrice === "" ||
      Number(body.originalPrice) === 0
    ) {
      nextOriginal = null;
    } else {
      const parsedOrig = Number(body.originalPrice);
      if (!Number.isFinite(parsedOrig) || parsedOrig <= nextPrice) {
        return NextResponse.json(
          { message: "Giá gạch (giá gốc) phải lớn hơn giá bán để hiển thị giảm giá." },
          { status: 400 },
        );
      }
      nextOriginal = parsedOrig;
    }
  } else if (
    body.price !== undefined &&
    existing.originalPrice !== null &&
    existing.originalPrice <= nextPrice
  ) {
    nextOriginal = null;
  }

  const parseOptionalList = (v: unknown): string[] | undefined => {
    if (v === undefined) return undefined;
    if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
    if (typeof v === "string") {
      return v
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
    }
    return undefined;
  };
  const nextSpecies = parseOptionalList(body.species);
  const nextColors = parseOptionalList(body.colors);
  const nextSizes = parseOptionalList(body.sizes);

  const updated = await updateProduct(slug, {
    ...(body.name !== undefined ? { name: body.name } : {}),
    ...(body.sku !== undefined ? { sku: body.sku } : {}),
    ...(body.costPrice !== undefined ? { costPrice: Number(body.costPrice) } : {}),
    ...(body.price !== undefined ? { price: nextPrice } : {}),
    ...(nextOriginal !== undefined ? { originalPrice: nextOriginal } : {}),
    ...(body.stock !== undefined ? { stock: Number(body.stock) } : {}),
    ...(body.tag !== undefined ? { tag: body.tag } : {}),
    ...(body.desc !== undefined ? { desc: body.desc } : {}),
    ...(body.categorySlug !== undefined ? { categorySlug: body.categorySlug } : {}),
    ...(body.image !== undefined ? { image: body.image } : {}),
    ...(body.thumb !== undefined ? { thumb: body.thumb } : {}),
    ...(body.gallery !== undefined ? { gallery: body.gallery } : {}),
    ...(nextSpecies !== undefined ? { species: nextSpecies } : {}),
    ...(nextColors !== undefined ? { colors: nextColors } : {}),
    ...(nextSizes !== undefined ? { sizes: nextSizes } : {}),
    ...(body.scentProfile !== undefined ? { scentProfile: String(body.scentProfile) } : {}),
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
