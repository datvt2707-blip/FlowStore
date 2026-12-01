import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { getUserById, listCustomerNotifications, markCustomerNotificationsRead } from "@/db/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ message: "Vui lòng đăng nhập." }, { status: 401 });
  }
  const user = await getUserById(session.userId);
  const notifications = await listCustomerNotifications({
    userId: session.userId,
    email: user?.email || session.email,
    phone: user?.phone || null,
  });
  return NextResponse.json({ notifications });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ message: "Vui lòng đăng nhập." }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const user = await getUserById(session.userId);
  await markCustomerNotificationsRead({
    userId: session.userId,
    email: user?.email || session.email,
    phone: user?.phone || null,
    ...(body?.notificationId ? { notificationId: String(body.notificationId) } : {}),
  });
  return NextResponse.json({ ok: true });
}
