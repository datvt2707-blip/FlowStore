import { listCategories, listProducts } from "@/db/store";
import { toShopCategory, toShopProduct } from "@/lib/shop-catalog";
import { ShopHubClient } from "@/components/shop/ShopHubClient";

export const dynamic = "force-dynamic";

export default async function ShopHubPage() {
  const [liveCategories, liveProducts] = await Promise.all([
    listCategories(false),
    listProducts({ includeHidden: false }),
  ]);

  const visibleSlugSet = new Set(liveCategories.map((c) => c.slug));
  const categories = liveCategories.map(toShopCategory);
  const products = liveProducts
    .filter((p) => visibleSlugSet.has(p.categorySlug))
    .map(toShopProduct);

  return <ShopHubClient categories={categories} products={products} />;
}
