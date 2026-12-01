import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Star } from "lucide-react";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { getAllTinHoaArticles } from "@/lib/tinhoa-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tin hoa — Nhật ký phố hoa của Hương Ly",
  description:
    "Tin hoa & xu hướng từ tiệm Hương Ly: mùa cúc hoạ mi, mẹo giữ hoa tươi lâu, xu hướng bó hoa vườn dại 2026.",
};

export default async function TinHoaPage() {
  const articles = await getAllTinHoaArticles();
  const topViewed = [...articles].sort((a, b) => b.viewCount - a.viewCount).slice(0, 3);

  return (
    <>
      <section className="grain bg-cream text-cream-foreground">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <p className="text-xs uppercase tracking-[0.3em] opacity-70">Số 04 · Nhật ký phố hoa</p>
          <h1 className="mt-3 text-6xl md:text-7xl">Tin hoa &amp; xu hướng</h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed opacity-80">
            Mùa hoa nào đang về trên phố, cách người bán hoa giữ hoa tươi, và những dáng bó đang
            được yêu thích từ sổ tay tiệm hoa Hương Ly.
          </p>

          {topViewed.length > 0 && (
            <div className="mt-8 grid gap-4 border-t border-current/15 pt-6 sm:grid-cols-3">
              {topViewed.map((item) => (
                <Link
                  key={`top-${item.slug}`}
                  href={`/tinhoa/${item.slug}`}
                  className="block border border-current/20 bg-white/35 p-4 transition hover:border-current rounded-none"
                >
                  <p className="flex items-center justify-between text-[11px] uppercase tracking-wider opacity-75">
                    <span>Đọc nhiều</span>
                    <span className="inline-flex items-center gap-2 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Eye size={12} /> {item.viewCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Star size={12} /> {item.avgRating.toFixed(1)}
                      </span>
                    </span>
                  </p>
                  <p className="mt-1.5 font-display text-2xl leading-snug">{item.title}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-12 md:grid-cols-3">
          {articles.map((p, i) => (
            <article
              key={p.slug}
              className={`group ${i === 0 ? "md:col-span-2 md:row-span-2" : ""}`}
            >
              <Link href={`/tinhoa/${p.slug}`} className="block">
                <div
                  className={`overflow-hidden rounded-none border border-border ${i === 0 ? "aspect-[16/11]" : "aspect-[16/10]"}`}
                >
                  <img
                    src={p.image}
                    alt={p.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                </div>
              </Link>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs uppercase tracking-widest text-accent">
                <span>
                  {p.tag} · {p.date}
                </span>
                <span className="inline-flex items-center gap-3 text-muted-foreground tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Eye size={13} /> {p.viewCount} lượt đọc
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Star size={13} className="text-accent" /> {p.avgRating.toFixed(1)}
                    {p.reviewCount > 0 ? ` (${p.reviewCount})` : ""}
                  </span>
                </span>
              </div>
              <h2
                className={`mt-2 font-display leading-tight ${i === 0 ? "text-5xl" : "text-3xl"}`}
              >
                <Link href={`/tinhoa/${p.slug}`} className="hover:text-primary">
                  {p.title}
                </Link>
              </h2>
              <p
                className={`mt-3 text-muted-foreground ${i === 0 ? "max-w-xl text-base leading-relaxed" : "text-sm"}`}
              >
                {p.excerpt}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-5">
                <Link
                  href={`/tinhoa/${p.slug}`}
                  className="inline-block text-sm font-medium underline underline-offset-4 hover:text-primary"
                >
                  Đọc bài viết →
                </Link>
                <Link
                  href="/cuahang"
                  className="inline-block text-xs text-muted-foreground underline underline-offset-4 hover:text-primary"
                >
                  Xem hoa theo mùa
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-border bg-card">
        <div className="mx-auto max-w-7xl px-6 py-16 text-center">
          <p className="text-sm text-muted-foreground">
            Tin mới nhất được biên tập trực tiếp từ tiệm hoa Hương Ly 17 Ngũ Nhạc mỗi tuần.
          </p>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
