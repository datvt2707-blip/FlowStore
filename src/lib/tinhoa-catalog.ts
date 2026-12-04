import {
  listAllArticleReviews,
  listArticleMetrics,
  listCmsContents,
  type ArticleReviewRecord,
} from "@/db/store";
import { posts } from "@/lib/data";
import { DEFAULT_TINHOA_SEEDS } from "@/lib/tinhoa-defaults";

export type TinHoaArticle = {
  slug: string;
  title: string;
  date: string;
  tag: string;
  image: string;
  excerpt: string;
  body: string;
  source: "editorial" | "cms";
  viewCount: number;
  avgRating: number;
  reviewCount: number;
  reviews: ArticleReviewRecord[];
};

const SEED_BY_KEY = new Map(DEFAULT_TINHOA_SEEDS.map((item) => [item.key, item]));

export async function getAllTinHoaArticles(): Promise<TinHoaArticle[]> {
  const [cmsItems, metrics, allReviews] = await Promise.all([
    listCmsContents(),
    listArticleMetrics(),
    listAllArticleReviews(),
  ]);

  const metricMap = new Map(metrics.map((m) => [m.slug, m.viewCount]));
  const reviewsBySlug = new Map<string, ArticleReviewRecord[]>();
  for (const r of allReviews) {
    const arr = reviewsBySlug.get(r.articleSlug) ?? [];
    arr.push(r);
    reviewsBySlug.set(r.articleSlug, arr);
  }

  return cmsItems
    .filter((c) => c.sectionType === "news" && c.isPublished)
    .map((c) => {
      const slug = c.key;
      const seedMatch = SEED_BY_KEY.get(slug);
      const reviews = reviewsBySlug.get(slug) ?? [];
      const avg =
        reviews.length > 0
          ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
          : 5;
      const formattedDate = new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }).format(new Date(c.updatedAt));
      return {
        slug,
        title: c.title,
        date: seedMatch?.date ?? formattedDate,
        tag: seedMatch?.tag ?? "Nhật ký tiệm hoa",
        image: c.imageUrl || seedMatch?.imageUrl || posts[0]!.image,
        excerpt: c.subtitle || c.body.slice(0, 140),
        body: c.body,
        source: "cms",
        viewCount: metricMap.get(slug) ?? 45,
        avgRating: avg,
        reviewCount: reviews.length,
        reviews,
      };
    });
}

export async function getTinHoaArticleBySlug(slug: string): Promise<TinHoaArticle | null> {
  const all = await getAllTinHoaArticles();
  return all.find((a) => a.slug === slug.trim().toLowerCase()) ?? null;
}
