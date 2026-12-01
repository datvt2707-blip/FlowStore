import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { listAdminNotifications, markAllNotificationsRead, markNotificationRead } from "@/db/store";

export async function GET() {
  const session = await requireStaffSession();
  if (!session) {
    return NextResponse.json({ message: "Không có quyền." }, { status: 403 });
  }
  const notifications = await listAdminNotifications();
  return NextResponse.json({ notifications });
}

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session) {
    return NextResponse.json({ message: "Không có quyền." }, { status: 403 });
  }
  const body = await req.json();
  if (body?.markAll) {
    await markAllNotificationsRead();
    return NextResponse.json({ ok: true });
  }
  if (body?.id) {
    await markNotificationRead(String(body.id));
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ message: "Thiếu thông tin thông báo." }, { status: 400 });
}
