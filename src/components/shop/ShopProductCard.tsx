"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatVnd } from "@/lib/data";
import { SHOP_CATEGORIES, type ShopCategoryItem, type ShopProduct } from "@/lib/shop-catalog";

export function ShopProductCard({
  product,
  category: categoryProp,
  onAdd,
}: {
  product: ShopProduct;
  category?: ShopCategoryItem | undefined;
  onAdd: () => void;
}) {
  const category = categoryProp ?? SHOP_CATEGORIES.find((c) => c.slug === product.shop);
  const href = `/sanpham/${product.slug || product.id}`;
  const hasDiscount =
    typeof product.originalPrice === "number" && product.originalPrice > product.price;
  const discountPct = hasDiscount
    ? Math.round(((product.originalPrice! - product.price) / product.originalPrice!) * 100)
    : 0;

  return (
    <article
      className={`shop-product ${category?.popout ? "shop-product-pop" : "shop-product-flat"}`}
    >
      <Link href={href} className="shop-product-photo" aria-label={`Xem ${product.name}`}>
        {hasDiscount && (
          <span className="absolute left-2.5 top-2.5 z-10 border border-[#a9873f] bg-[#8f2f29] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#ede4d0] rounded-none">
            Giảm {discountPct}%
          </span>
        )}
        <img
          src={product.thumb ?? product.image}
          alt={product.name}
          width={384}
          height={384}
          loading="lazy"
        />
      </Link>
      <div className="shop-product-info">
        <p className="shop-product-label">
          {category?.label ?? product.categoryName ?? "Cửa hàng"}
        </p>
        <h3>
          <Link href={href} className="shop-product-name hover:underline">
            {product.name}
          </Link>
        </h3>
        <div className="shop-product-price flex flex-wrap items-baseline gap-2">
          <span className={hasDiscount ? "font-semibold text-[#8f2f29]" : ""}>
            {formatVnd(product.price)}
          </span>
          {hasDiscount && (
            <span className="text-xs line-through opacity-55 tabular-nums">
              {formatVnd(product.originalPrice!)}
            </span>
          )}
        </div>
        {product.variants?.length ? (
          <Button
            asChild
            variant="boutique"
            className="w-full"
            aria-label={`Chọn loại ${product.name}`}
          >
            <Link href={href}>
              <Plus size={15} />
              Chọn loại
            </Link>
          </Button>
        ) : (
          <Button
            variant="boutique"
            className="w-full"
            onClick={onAdd}
            aria-label={`Thêm ${product.name} vào giỏ`}
          >
            <Plus size={15} />
            Thêm vào giỏ
          </Button>
        )}
      </div>
    </article>
  );
}
