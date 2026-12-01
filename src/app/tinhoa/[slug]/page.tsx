import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { TinHoaArticleClient } from "@/components/shop/TinHoaArticleClient";
import { getTinHoaArticleBySlug } from "@/lib/tinhoa-catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getTinHoaArticleBySlug(slug);
  if (!article) {
    return { title: "Không tìm thấy bài viết — Tin hoa Hương Ly" };
  }
  return {
    title: `${article.title} — Tin hoa Hương Ly`,
    description: article.excerpt,
  };
}

export default async function TinHoaDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = await getTinHoaArticleBySlug(slug);
  if (!article) {
    notFound();
  }

  return (
    <>
      <TinHoaArticleClient initialArticle={article} />
      <SiteFooter />
    </>
  );
}
