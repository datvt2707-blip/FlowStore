import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { getUserById, updateUserProfile } from "@/db/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ user: null });
  }
  const user = await getUserById(session.userId);
  if (!user) {
    return NextResponse.json({ user: null });
  }
  return NextResponse.json({
    user: {
      id: user.id,
      role: user.role,
      username: user.username,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      city: user.city,
      address: user.address,
      authProvider: user.authProvider,
    },
  });
}

export async function PATCH(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ message: "Vui lòng đăng nhập." }, { status: 401 });
  }
  try {
    const body = await req.json();
    const updated = await updateUserProfile(session.userId, {
      fullName: body.fullName,
      email: body.email,
      phone: body.phone,
      city: body.city,
      address: body.address,
      avatarUrl: body.avatarUrl,
    });
    if (!updated) {
      return NextResponse.json({ message: "Không tìm thấy tài khoản." }, { status: 404 });
    }
    return NextResponse.json({
      user: {
        id: updated.id,
        role: updated.role,
        username: updated.username,
        email: updated.email,
        phone: updated.phone,
        fullName: updated.fullName,
        avatarUrl: updated.avatarUrl,
        city: updated.city,
        address: updated.address,
        authProvider: updated.authProvider,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "EMAIL_CONFLICT") {
      return NextResponse.json(
        { message: "Email này đã được sử dụng cho một tài khoản khác." },
        { status: 409 },
      );
    }
    if (msg === "INVALID_EMAIL") {
      return NextResponse.json({ message: "Địa chỉ email chưa hợp lệ." }, { status: 400 });
    }
    return NextResponse.json({ message: "Không thể cập nhật hồ sơ lúc này." }, { status: 500 });
  }
}
