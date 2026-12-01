import { NextResponse } from "next/server";
import { z } from "zod";
import { validateVoucherCode } from "@/db/store";

const schema = z.object({
  code: z.string().trim().min(1),
  subtotal: z.number().nonnegative(),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { valid: false, message: "Vui lòng nhập mã giảm giá.", discountAmount: 0 },
        { status: 400 },
      );
    }
    const result = await validateVoucherCode(parsed.data.code, parsed.data.subtotal);
    return NextResponse.json(result, { status: result.valid ? 200 : 400 });
  } catch {
    return NextResponse.json(
      { valid: false, message: "Không thể kiểm tra mã giảm giá.", discountAmount: 0 },
      { status: 500 },
    );
  }
}
