import { NextResponse } from "next/server";
import { authenticateUser } from "@/db/store";
import { sessionCookieOptions, signSessionToken } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const identifier = String(body?.identifier ?? "");
    const password = String(body?.password ?? "");

    if (!identifier.trim() || !password) {
      return NextResponse.json(
        { message: "Vui lòng nhập đầy đủ thông tin đăng nhập." },
        { status: 400 },
      );
    }

    const user = await authenticateUser(identifier, password);
    if (!user) {
      return NextResponse.json(
        { message: "Tài khoản hoặc mật khẩu chưa chính xác." },
        { status: 401 },
      );
    }
    if (user.isLocked) {
      return NextResponse.json(
        { message: "Tài khoản này đang tạm khóa. Vui lòng liên hệ hotline 0964 851 720." },
        { status: 403 },
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      avatarUrl: user.avatarUrl,
    });

    const res = NextResponse.json({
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
    res.cookies.set({ ...sessionCookieOptions(req), value: token });
    return res;
  } catch {
    return NextResponse.json({ message: "Không thể xử lý yêu cầu đăng nhập." }, { status: 500 });
  }
}
