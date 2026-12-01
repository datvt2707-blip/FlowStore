"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, MessageSquareText, Send, Star } from "lucide-react";
import { toast } from "sonner";
import type { TinHoaArticle } from "@/lib/tinhoa-catalog";

export function TinHoaArticleClient({ initialArticle }: { initialArticle: TinHoaArticle }) {
  const [article, setArticle] = useState<TinHoaArticle>(initialArticle);
  const [authorName, setAuthorName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Increment real view counter on visit
  useEffect(() => {
    let active = true;
    fetch(`/api/tinhoa/${encodeURIComponent(initialArticle.slug)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.article) {
          setArticle(data.article);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialArticle.slug]);

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tinhoa/${encodeURIComponent(article.slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorName, rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Chưa gửi được đánh giá.");
        return;
      }
      const nextReviews = [data.review, ...article.reviews];
      const nextAvg =
        Math.round((nextReviews.reduce((s, r) => s + r.rating, 0) / nextReviews.length) * 10) / 10;
      setArticle({
        ...article,
        reviews: nextReviews,
        reviewCount: nextReviews.length,
        avgRating: nextAvg,
      });
      setAuthorName("");
      setComment("");
      setRating(5);
      toast.success("Cảm ơn bạn đã chia sẻ cảm nhận bài viết.");
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  const paragraphs = article.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article className="mx-auto max-w-4xl px-6 py-14">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4 text-xs">
        <Link
          href="/tinhoa"
          className="inline-flex items-center gap-1.5 uppercase tracking-wider text-muted-foreground hover:text-primary"
        >
          <ArrowLeft size={14} /> Quay lại Nhật ký Tin hoa
        </Link>
        <div className="flex flex-wrap items-center gap-4 text-muted-foreground tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Eye size={14} /> {article.viewCount} lượt đọc
          </span>
          <span className="inline-flex items-center gap-1">
            <Star size={14} className="text-accent" /> {article.avgRating.toFixed(1)} / 5
          </span>
          <span className="inline-flex items-center gap-1">
            <MessageSquareText size={14} /> {article.reviewCount} góp ý
          </span>
        </div>
      </div>

      <p className="text-xs uppercase tracking-[0.26em] text-accent">
        {article.tag} · {article.date}
      </p>
      <h1 className="mt-3 font-display text-4xl leading-tight sm:text-6xl">{article.title}</h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">{article.excerpt}</p>

      <div className="mt-8 aspect-[16/9] overflow-hidden border border-border rounded-none">
        <img src={article.image} alt={article.title} className="h-full w-full object-cover" />
      </div>

      <div className="mt-10 space-y-5 text-[16px] leading-relaxed text-foreground/90">
        {paragraphs.map((para, i) => (
          <p key={i} className="whitespace-pre-line">
            {para}
          </p>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-y border-border bg-cream/60 px-6 py-5 rounded-none">
        <div>
          <p className="text-xs uppercase tracking-wider text-accent">Gợi ý từ tiệm Hương Ly</p>
          <p className="mt-1 font-display text-2xl">
            Tìm bó hoa tươi đúng mùa hôm nay tại 17 Ngũ Nhạc
          </p>
        </div>
        <Link
          href="/cuahang"
          className="border border-primary bg-primary px-5 py-2.5 text-xs uppercase tracking-wider text-primary-foreground hover:opacity-90 rounded-none"
        >
          Dạo cửa hàng hoa →
        </Link>
      </div>

      {/* Reader Rating & Comments */}
      <section className="mt-12">
        <h2 className="font-display text-3xl">Đánh giá &amp; Cảm nhận bạn đọc</h2>
        <form
          onSubmit={handleSubmitReview}
          className="mt-4 space-y-4 border border-border bg-card p-6 rounded-none"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <input
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Tên của bạn *"
              className="h-11 border border-input bg-transparent px-3 text-sm outline-none focus:border-primary rounded-none"
            />
            <div className="flex items-center gap-2 border border-input px-3 rounded-none">
              <span className="text-xs text-muted-foreground">Đánh giá:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Chấm ${star} sao`}
                  className="p-1 text-accent"
                >
                  <Star size={16} fill={star <= rating ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
          </div>
          <textarea
            required
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Chia sẻ trải nghiệm giữ hoa hoặc góp ý thêm cho tiệm..."
            className="w-full border border-input bg-transparent p-3 text-sm outline-none focus:border-primary rounded-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-10 items-center gap-2 border border-primary bg-primary px-5 text-xs uppercase tracking-wider text-primary-foreground hover:opacity-90 disabled:opacity-50 rounded-none"
          >
            <Send size={13} /> {submitting ? "Đang gửi..." : "Gửi cảm nhận"}
          </button>
        </form>

        {article.reviews.length > 0 && (
          <div className="mt-6 divide-y divide-border border-t border-border">
            {article.reviews.map((rev) => (
              <div key={rev.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <strong className="text-sm">{rev.authorName}</strong>
                  <span className="text-muted-foreground tabular-nums">
                    {new Date(rev.createdAt).toLocaleDateString("vi-VN")}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-0.5 text-accent">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star key={idx} size={12} fill={idx < rev.rating ? "currentColor" : "none"} />
                  ))}
                </div>
                <p className="mt-2 text-sm text-foreground/85">{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </article>
  );
}
