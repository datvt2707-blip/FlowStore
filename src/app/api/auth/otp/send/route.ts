import { NextResponse } from "next/server";
import { z } from "zod";
import { sendOtpChallenge } from "@/lib/services/auth-otp.service";

const schema = z.object({
  channel: z.enum(["sms", "email"]),
  target: z.string().trim().min(5, "Vui lòng nhập số điện thoại hoặc email hợp lệ."),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Thông tin không hợp lệ." },
        { status: 400 },
      );
    }

    if (parsed.data.channel === "email" && !parsed.data.target.includes("@")) {
      return NextResponse.json({ message: "Email chưa đúng định dạng." }, { status: 400 });
    }
    if (parsed.data.channel === "sms" && parsed.data.target.replace(/[^0-9]/g, "").length < 9) {
      return NextResponse.json(
        { message: "Số điện thoại phải có tối thiểu 9 chữ số." },
        { status: 400 },
      );
    }

    const result = await sendOtpChallenge(parsed.data);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ message: "Chưa gửi được mã OTP lúc này." }, { status: 500 });
  }
}
