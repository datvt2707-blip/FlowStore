import { NextResponse } from "next/server";
import { z } from "zod";
import { addArticleReview, incrementArticleView } from "@/db/store";
import { getTinHoaArticleBySlug } from "@/lib/tinhoa-catalog";

const reviewSchema = z.object({
  authorName: z.string().trim().min(2, "Vui lòng nhập tên của bạn."),
  rating: z.number().int().min(1).max(5).default(5),
  comment: z.string().trim().min(4, "Nội dung bình luận tối thiểu 4 ký tự."),
});

export async function GET(_req: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const article = await getTinHoaArticleBySlug(slug);
  if (!article) {
    return NextResponse.json({ message: "Không tìm thấy bài viết." }, { status: 404 });
  }
  const viewCount = await incrementArticleView(article.slug);
  return NextResponse.json({ article: { ...article, viewCount } });
}

export async function POST(req: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const article = await getTinHoaArticleBySlug(slug);
  if (!article) {
    return NextResponse.json({ message: "Không tìm thấy bài viết." }, { status: 404 });
  }
  const raw = await req.json().catch(() => ({}));
  const parsed = reviewSchema.safeParse({
    ...raw,
    rating: Number(raw?.rating ?? 5),
  });
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Đánh giá chưa hợp lệ." },
      { status: 400 },
    );
  }
  const review = await addArticleReview({
    slug: article.slug,
    authorName: parsed.data.authorName,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
  });
  return NextResponse.json({ review }, { status: 201 });
}
