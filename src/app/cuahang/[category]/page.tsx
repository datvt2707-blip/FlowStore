import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ShopCategoryPage } from "@/components/shop/ShopCategoryPage";
import { listCategories, listProducts } from "@/db/store";
import { toShopCategory, toShopProduct } from "@/lib/shop-catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const liveCategories = await listCategories(false);
  const matched = liveCategories.find((c) => c.slug === category);
  if (!matched) {
    return { title: "Danh mục không tồn tại — Hương Ly" };
  }
  return {
    title: matched.metaTitle || `${matched.name} — Hương Ly, Hà Nội`,
    description:
      matched.metaDescription || `${matched.intro} Chọn hoa và quà tại tiệm Hương Ly, Hà Nội.`,
  };
}

export default async function CategoryRoutePage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const liveCategories = await listCategories(false);
  const matched = liveCategories.find((c) => c.slug === category);
  if (!matched) {
    notFound();
  }

  const liveProducts = await listProducts({
    category: matched.slug,
    includeHidden: false,
  });

  return (
    <ShopCategoryPage
      slug={matched.slug}
      category={toShopCategory(matched)}
      items={liveProducts.map(toShopProduct)}
    />
  );
}
