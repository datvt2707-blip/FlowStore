import { NextResponse } from "next/server";
import { updatePaymentByWebhook } from "@/db/store";
import {
  getActivePaymentProvider,
  verifyPaymentWebhook,
  type PaymentProviderKey,
} from "@/lib/services/payment.service";

export async function POST(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const providerParam = searchParams.get("provider") || (body["provider"] as string | undefined);
    const provider: PaymentProviderKey = getActivePaymentProvider(providerParam);

    const verified = verifyPaymentWebhook({
      provider,
      headers: req.headers,
      body,
    });

    if (!verified.valid) {
      return NextResponse.json(
        { ok: false, message: "Chữ ký xác thực webhook thanh toán không hợp lệ." },
        { status: 401 },
      );
    }

    if (!verified.orderCode) {
      return NextResponse.json(
        { ok: false, message: "Không tìm thấy mã đơn hợp lệ trong payload." },
        { status: 400 },
      );
    }

    const updated = await updatePaymentByWebhook({
      orderCode: verified.orderCode,
      provider,
      status: "paid",
      ...(verified.transactionRef ? { transactionRef: verified.transactionRef } : {}),
      ...(verified.amount ? { amount: verified.amount } : {}),
    });

    if (!updated.ok) {
      return NextResponse.json(
        { ok: false, message: `Không tìm thấy đơn ${verified.orderCode}.` },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, orderCode: updated.orderCode, provider });
  } catch {
    return NextResponse.json(
      { ok: false, message: "Lỗi xử lý webhook thanh toán." },
      { status: 500 },
    );
  }
}
