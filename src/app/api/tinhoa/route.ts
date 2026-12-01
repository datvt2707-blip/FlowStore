import { NextResponse } from "next/server";
import { getAllTinHoaArticles } from "@/lib/tinhoa-catalog";

export async function GET() {
  const articles = await getAllTinHoaArticles();
  const topViewed = [...articles].sort((a, b) => b.viewCount - a.viewCount).slice(0, 3);
  const topRated = [...articles]
    .sort((a, b) => b.avgRating - a.avgRating || b.reviewCount - a.reviewCount)
    .slice(0, 3);

  return NextResponse.json({ articles, topViewed, topRated });
}
