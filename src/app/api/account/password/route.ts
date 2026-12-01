import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { changeUserPassword } from "@/db/store";

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ message: "Vui lòng đăng nhập." }, { status: 401 });
  }
  const body = await req.json();
  const currentPassword = String(body?.currentPassword ?? "");
  const newPassword = String(body?.newPassword ?? "");
  if (newPassword.length < 6) {
    return NextResponse.json({ message: "Mật khẩu mới tối thiểu 6 ký tự." }, { status: 400 });
  }
  const result = await changeUserPassword(session.userId, currentPassword, newPassword);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
