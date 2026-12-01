import { NextResponse } from "next/server";
import { signInvoiceData } from "@/lib/invoice-sign";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const orderCode = String(body?.orderCode ?? "").trim();
    const totalAmount = Number(body?.totalAmount ?? 0);
    const createdAt = String(body?.createdAt ?? new Date().toISOString());
    const customerPhone = String(body?.customerPhone ?? "");
    if (!orderCode) {
      return NextResponse.json({ message: "Thiếu mã đơn hàng." }, { status: 400 });
    }
    const signed = signInvoiceData({
      orderCode,
      totalAmount,
      createdAt,
      customerPhone,
    });
    return NextResponse.json(signed);
  } catch {
    return NextResponse.json({ message: "Không thể ký hóa đơn." }, { status: 500 });
  }
}
