"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatVnd } from "@/lib/data";
import { SHOP_CATEGORIES, type ShopProduct } from "@/lib/shop-catalog";

export function ShopProductCard({ product, onAdd }: { product: ShopProduct; onAdd: () => void }) {
  const category = SHOP_CATEGORIES.find((c) => c.slug === product.shop);
  const href = `/sanpham/${product.id}`;
  return (
    <article
      className={`shop-product ${category?.popout ? "shop-product-pop" : "shop-product-flat"}`}
    >
      <Link href={href} className="shop-product-photo" aria-label={`Xem ${product.name}`}>
        <img
          src={product.thumb ?? product.image}
          alt={product.name}
          width={384}
          height={384}
          loading="lazy"
        />
      </Link>
      <div className="shop-product-info">
        <p className="shop-product-label">{category?.label}</p>
        <h3>
          <Link href={href} className="shop-product-name hover:underline">
            {product.name}
          </Link>
        </h3>
        <p className="shop-product-price">{formatVnd(product.price)}</p>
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
