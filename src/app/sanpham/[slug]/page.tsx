import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProductBySlug, listProducts, listReviews } from "@/db/store";
import { ProductDetailClient } from "@/components/shop/ProductDetailClient";
import { SiteFooter } from "@/components/shop/SiteFooter";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    return { title: "Không tìm thấy mẫu hoa · Hương Ly" };
  }
  return {
    title: `${product.name} · Hương Ly Tiệm Hoa Phố Cổ`,
    description: product.desc,
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [reviews, sameCategory] = await Promise.all([
    listReviews({ productId: product.id }),
    listProducts({ category: product.categorySlug }),
  ]);

  const relatedProducts = sameCategory.filter((p) => p.id !== product.id).slice(0, 4);

  return (
    <>
      <main>
        <ProductDetailClient
          product={product}
          initialReviews={reviews}
          relatedProducts={relatedProducts}
        />
      </main>
      <SiteFooter />
    </>
  );
}
