import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { getUserFavorites, toggleUserFavorite } from "@/db/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ products: [], ids: [] });
  const products = await getUserFavorites(session.userId);
  return NextResponse.json({
    products,
    ids: products.map((p) => p.id),
  });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json(
      { message: "Vui lòng đăng nhập để lưu sản phẩm yêu thích." },
      { status: 401 },
    );
  }
  const body = await req.json();
  const productId = String(body?.productId ?? "").trim();
  if (!productId) {
    return NextResponse.json({ message: "Thiếu mã sản phẩm." }, { status: 400 });
  }
  const result = await toggleUserFavorite(session.userId, productId);
  return NextResponse.json(result);
}
