import { NextResponse } from "next/server";
import { z } from "zod";
import { createCustomRequest } from "@/db/store";
import { dispatchContactAlert } from "@/lib/services/contact-notify.service";

const schema = z.object({
  customerName: z.string().trim().min(2, "Vui lòng nhập họ tên."),
  customerPhone: z.string().trim().min(9, "Vui lòng nhập số điện thoại."),
  customerEmail: z.string().trim().optional(),
  budget: z.number().min(100000).default(1000000),
  colorPalette: z.string().trim().optional(),
  preferredFlowers: z.string().trim().optional(),
  description: z.string().trim().min(6, "Mô tả mẫu hoa mong muốn tối thiểu 6 ký tự."),
  referenceImages: z.array(z.string().trim()).optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse({
      ...raw,
      budget: Number(raw?.budget ?? 1000000),
    });
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Thông tin đặt hoa riêng chưa hợp lệ." },
        { status: 400 },
      );
    }

    const requestRecord = await createCustomRequest({
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      ...(parsed.data.customerEmail ? { customerEmail: parsed.data.customerEmail } : {}),
      budget: parsed.data.budget,
      ...(parsed.data.colorPalette ? { colorPalette: parsed.data.colorPalette } : {}),
      ...(parsed.data.preferredFlowers ? { preferredFlowers: parsed.data.preferredFlowers } : {}),
      description: parsed.data.description,
      ...(parsed.data.referenceImages ? { referenceImages: parsed.data.referenceImages } : {}),
    });

    await dispatchContactAlert({
      kind: "custom_request",
      name: requestRecord.customerName,
      phone: requestRecord.customerPhone,
      topic: `Ngân sách ${requestRecord.budget.toLocaleString("vi-VN")}đ`,
      message: requestRecord.description,
    });

    return NextResponse.json({ ok: true, request: requestRecord }, { status: 201 });
  } catch {
    return NextResponse.json(
      { message: "Không thể gửi yêu cầu thiết kế hoa riêng lúc này." },
      { status: 500 },
    );
  }
}
