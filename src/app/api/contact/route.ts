import { NextResponse } from "next/server";
import { z } from "zod";
import { createContactMessage } from "@/db/store";
import { dispatchContactAlert } from "@/lib/services/contact-notify.service";

const schema = z.object({
  name: z.string().trim().min(2, "Vui lòng nhập họ tên."),
  phone: z.string().trim().min(9, "Vui lòng nhập số điện thoại hợp lệ."),
  topic: z.string().trim().min(1).default("Tư vấn hoa"),
  message: z.string().trim().min(4, "Vui lòng nhập nội dung lời nhắn."),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Thông tin chưa đầy đủ." },
        { status: 400 },
      );
    }

    const saved = await createContactMessage(parsed.data);
    const alert = await dispatchContactAlert({
      kind: "contact",
      name: saved.name,
      phone: saved.phone,
      topic: saved.topic,
      message: saved.message,
    });

    return NextResponse.json({ ok: true, contact: saved, alert }, { status: 201 });
  } catch {
    return NextResponse.json({ message: "Chưa gửi được lời nhắn lúc này." }, { status: 500 });
  }
}
