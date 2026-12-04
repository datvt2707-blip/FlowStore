"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShopProductCard } from "./ShopProductCard";
import { shopProducts, type ShopCategoryItem, type ShopProduct } from "@/lib/shop-catalog";
import { useCart } from "@/lib/cart";

export function ShopRail({
  category,
  products,
}: {
  category: ShopCategoryItem;
  products?: ShopProduct[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { add } = useCart();
  const [edges, setEdges] = useState({ start: true, end: false });
  const source = products ?? shopProducts;
  const items = source.filter((p) => p.shop === category.slug);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const sync = () =>
      setEdges({
        start: node.scrollLeft < 2,
        end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 2,
      });
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    node.addEventListener("scroll", sync, { passive: true });
    sync();
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", sync);
    };
  }, [items.length]);

  function scroll(direction: number) {
    const node = ref.current;
    if (!node) return;
    node.scrollBy({
      left: direction * node.clientWidth * 0.8,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  return (
    <section className="shop-category-row" aria-labelledby={`row-${category.slug}`}>
      <header className="shop-row-heading">
        <div>
          <h2 id={`row-${category.slug}`}>{category.name}</h2>
          <p>{category.intro}</p>
        </div>
        <div className="shop-row-tools">
          <Button variant="link" asChild>
            <Link href={`/cuahang/${category.slug}`}>
              Xem tất cả <ArrowRight />
            </Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="shop-arrow"
            title="Sản phẩm trước"
            aria-label={`${category.name} trước`}
            disabled={edges.start}
            onClick={() => scroll(-1)}
          >
            <ArrowLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="shop-arrow"
            title="Sản phẩm tiếp theo"
            aria-label={`${category.name} tiếp theo`}
            disabled={edges.end}
            onClick={() => scroll(1)}
          >
            <ArrowRight />
          </Button>
        </div>
      </header>
      <div ref={ref} className="shop-rail" role="region" aria-label={category.name} tabIndex={0}>
        {items.length > 0 ? (
          items.map((p) => (
            <ShopProductCard key={p.id} product={p} category={category} onAdd={() => add(p)} />
          ))
        ) : (
          <div className="border border-[#a9873f]/35 bg-[#e3d8c1]/60 p-6 text-xs text-[#24402f]/80 rounded-none">
            <p>Các mẫu hoa trong danh mục {category.name} đang được nghệ nhân cập nhật thêm.</p>
            <Link href="/lienhe" className="mt-2 inline-block underline underline-offset-4">
              Nhắn tiệm đặt mẫu riêng →
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
