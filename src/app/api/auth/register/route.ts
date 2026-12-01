import { NextResponse } from "next/server";
import { registerUser } from "@/db/store";
import { sessionCookieOptions, signSessionToken } from "@/lib/auth";
import { buildPhoCoEmailHtml, sendTransactionalEmail } from "@/lib/services/email.service";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const fullName = String(body?.fullName ?? "").trim();
    const email = String(body?.email ?? "").trim();
    const phone = String(body?.phone ?? "").trim();
    const password = String(body?.password ?? "");

    if (fullName.length < 2) {
      return NextResponse.json({ message: "Vui lòng nhập họ tên đầy đủ." }, { status: 400 });
    }
    if (!email.includes("@")) {
      return NextResponse.json({ message: "Email chưa hợp lệ." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ message: "Mật khẩu cần tối thiểu 6 ký tự." }, { status: 400 });
    }

    const result = await registerUser({ fullName, email, phone, password });
    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: 409 });
    }

    const user = result.user;
    const token = await signSessionToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      avatarUrl: user.avatarUrl,
    });

    const res = NextResponse.json(
      {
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
      },
      { status: 201 },
    );
    if (!user.email.endsWith("@phone.huongly.vn")) {
      void sendTransactionalEmail({
        to: user.email,
        subject: "Chào mừng bạn đến với Hương Ly · Tiệm Hoa Phố Cổ",
        html: buildPhoCoEmailHtml({
          heading: `Xin chào ${user.fullName},`,
          paragraphs: [
            "Tài khoản thành viên tại Hương Ly · Tiệm Hoa Phố Cổ đã sẵn sàng.",
            "Bạn có thể lưu sổ địa chỉ, theo dõi tiến độ cắm hoa và nhận nhắc nhở dịp lễ quan trọng hàng năm.",
          ],
        }),
      }).catch(() => {});
    }

    res.cookies.set({ ...sessionCookieOptions(req), value: token });
    return res;
  } catch {
    return NextResponse.json({ message: "Không thể đăng ký lúc này." }, { status: 500 });
  }
}
