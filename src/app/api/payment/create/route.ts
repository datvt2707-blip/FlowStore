import { NextResponse } from "next/server";
import { z } from "zod";
import { createDynamicPaymentQr } from "@/lib/services/payment.service";

const schema = z.object({
  orderCode: z.string().trim().min(3),
  amount: z.number().positive(),
  description: z.string().optional(),
  provider: z.string().optional(),
  preferredProvider: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { message: "Thiếu mã đơn hoặc số tiền thanh toán hợp lệ." },
        { status: 400 },
      );
    }

    const chosenProvider = parsed.data.preferredProvider || parsed.data.provider;
    const result = await createDynamicPaymentQr({
      orderCode: parsed.data.orderCode,
      amount: parsed.data.amount,
      ...(parsed.data.description ? { description: parsed.data.description } : {}),
      ...(chosenProvider ? { preferredProvider: chosenProvider } : {}),
    });
    return NextResponse.json({ payment: result });
  } catch {
    return NextResponse.json(
      { message: "Không thể khởi tạo mã QR thanh toán lúc này." },
      { status: 500 },
    );
  }
}
