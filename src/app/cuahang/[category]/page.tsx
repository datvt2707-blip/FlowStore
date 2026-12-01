import { notFound } from "next/navigation";
import { ShopCategoryPage } from "@/components/shop/ShopCategoryPage";
import { SHOP_CATEGORIES, type ShopSlug } from "@/lib/shop-catalog";

export default async function CategoryRoutePage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const matched = SHOP_CATEGORIES.find((c) => c.slug === category);
  if (!matched) {
    notFound();
  }
  return <ShopCategoryPage slug={matched.slug as ShopSlug} />;
}
