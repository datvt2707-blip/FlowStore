import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { createReview, listReviews } from "@/db/store";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("productId") ?? undefined;
  const mine = searchParams.get("mine") === "1";
  const includeHidden = searchParams.get("all") === "1";

  const session = await getSessionFromCookies();
  if (mine) {
    if (!session) return NextResponse.json({ reviews: [] });
    const reviews = await listReviews({ userId: session.userId, includeHidden: true });
    return NextResponse.json({ reviews });
  }

  const reviews = await listReviews({
    ...(productId ? { productId } : {}),
    includeHidden: Boolean(includeHidden && canAccessAdminModule(session?.role, "reviews")),
  });
  return NextResponse.json({ reviews });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ message: "Vui lòng đăng nhập để viết đánh giá." }, { status: 401 });
  }
  const body = await req.json();
  const productId = String(body?.productId ?? "").trim();
  const comment = String(body?.comment ?? "").trim();
  const rating = Number(body?.rating ?? 5);
  const variantSummary = String(body?.variantSummary ?? "Tiêu chuẩn");

  if (!productId || comment.length < 6) {
    return NextResponse.json(
      { message: "Vui lòng nhập nhận xét tối thiểu 6 ký tự." },
      { status: 400 },
    );
  }

  const review = await createReview({
    productId,
    userId: session.userId,
    authorName: session.fullName || session.username,
    authorAvatar: session.avatarUrl ?? null,
    rating,
    variantSummary,
    comment,
  });

  return NextResponse.json({ review }, { status: 201 });
}
