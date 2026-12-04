"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ShopRail } from "@/components/shop/ShopRail";
import { ShopProductCard } from "@/components/shop/ShopProductCard";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { Button } from "@/components/ui/button";
import type { ShopCategoryItem, ShopProduct } from "@/lib/shop-catalog";
import { matchesScent } from "@/lib/home-themes";
import { useCart } from "@/lib/cart";

function ShopHubContent({
  categories,
  products,
}: {
  categories: ShopCategoryItem[];
  products: ShopProduct[];
}) {
  const searchParams = useSearchParams();
  const loai = searchParams.get("loai") ?? undefined;
  const huong = searchParams.get("huong") ?? undefined;
  const { add } = useCart();

  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
  const filtered = Boolean(loai || huong);
  const list = products.filter(
    (p) =>
      (!loai ||
        p.species.some((s) => s === loai) ||
        (p.attrs["flower"]?.some((s) => s === loai) ?? false)) &&
      matchesScent(p, huong),
  );

  return (
    <>
      <main className="shop-surface">
        <div className="shop-inner">
          <header className="shop-hub-intro">
            <p className="shop-eyebrow">Hương Ly · Hoa &amp; quà từ phố nhỏ</p>
            <h1>Cửa hàng</h1>
            <p>Một cành hoa ghé nhà, một bó thương gửi phố.</p>
            <nav className="shop-category-links" aria-label="Danh mục cửa hàng">
              {categories.map((c) => (
                <Link key={c.slug} href={`/cuahang/${c.slug}`}>
                  {c.name}
                </Link>
              ))}
            </nav>
          </header>
          {filtered ? (
            <section className="shop-category-row">
              <div className="shop-row-heading">
                <h2>{loai ?? "Hoa theo hương"}</h2>
                <Button variant="link" asChild>
                  <Link href="/cuahang">Xem mọi nhóm hoa</Link>
                </Button>
              </div>
              <p className="shop-result-count">{list.length} sản phẩm</p>
              {list.length ? (
                <div className="shop-grid">
                  {list.map((p) => (
                    <ShopProductCard
                      key={p.id}
                      product={p}
                      category={categoryBySlug.get(p.shop)}
                      onAdd={() => add(p)}
                    />
                  ))}
                </div>
              ) : (
                <p className="shop-empty">
                  Chưa có hoa phù hợp; <Link href="/lienhe">nhắn tiệm đặt trước</Link>.
                </p>
              )}
            </section>
          ) : (
            categories.map((c) => <ShopRail key={c.slug} category={c} products={products} />)
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

export function ShopHubClient({
  categories,
  products,
}: {
  categories: ShopCategoryItem[];
  products: ShopProduct[];
}) {
  return (
    <Suspense fallback={<div className="shop-surface min-h-[60vh]" />}>
      <ShopHubContent categories={categories} products={products} />
    </Suspense>
  );
}
