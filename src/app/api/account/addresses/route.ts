import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { addUserAddress, deleteUserAddress, getUserAddresses } from "@/db/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
  const addresses = await getUserAddresses(session.userId);
  return NextResponse.json({ addresses });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
  const body = await req.json();
  if (!body?.recipientName || !body?.recipientPhone || !body?.address) {
    return NextResponse.json(
      { message: "Thiếu thông tin người nhận hoặc địa chỉ." },
      { status: 400 },
    );
  }
  const created = await addUserAddress(session.userId, {
    label: String(body.label || "Địa chỉ giao hoa"),
    recipientName: String(body.recipientName),
    recipientPhone: String(body.recipientPhone),
    address: String(body.address),
    city: String(body.city || "Hà Nội"),
    isDefault: Boolean(body.isDefault),
  });
  return NextResponse.json({ address: created }, { status: 201 });
}

export async function DELETE(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ message: "Thiếu mã địa chỉ." }, { status: 400 });
  await deleteUserAddress(session.userId, id);
  return NextResponse.json({ ok: true });
}
