import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { createOrder, listOrders, validateVoucherCode } from "@/db/store";
import { formatVnd } from "@/lib/data";
import { dispatchContactAlert } from "@/lib/services/contact-notify.service";
import { buildPhoCoEmailHtml, sendTransactionalEmail } from "@/lib/services/email.service";

export async function GET(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ message: "Vui lòng đăng nhập để xem đơn hàng." }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope");

  if (scope === "all") {
    if (!canAccessAdminModule(session.role, "orders")) {
      return NextResponse.json(
        { message: "Tài khoản không có quyền xem toàn bộ đơn." },
        { status: 403 },
      );
    }
    const orders = await listOrders();
    return NextResponse.json({ orders });
  }

  const orders = await listOrders(session.userId);
  return NextResponse.json({ orders });
}

export async function POST(req: Request) {
  try {
    const session = await getSessionFromCookies();
    const body = await req.json();

    if (
      !body?.customerName ||
      !body?.customerPhone ||
      !Array.isArray(body?.items) ||
      body.items.length === 0
    ) {
      return NextResponse.json(
        { message: "Vui lòng nhập đầy đủ thông tin người đặt và giỏ hoa." },
        { status: 400 },
      );
    }

    const normalizedItems = body.items.map((item: Record<string, unknown>) => ({
      productId: String(item["productId"] ?? ""),
      productName: String(item["productName"] ?? "Hoa tươi Hương Ly"),
      ...(item["variantLabel"] ? { variantLabel: String(item["variantLabel"]) } : {}),
      unitPrice: Number(item["unitPrice"] ?? 0),
      quantity: Number(item["quantity"] ?? 1),
      productImage: String(item["productImage"] ?? ""),
    }));

    const subtotal = normalizedItems.reduce(
      (s: number, i: { unitPrice: number; quantity: number }) => s + i.unitPrice * i.quantity,
      0,
    );

    let discountAmount = 0;
    let voucherCode: string | null = null;
    if (body.voucherCode && String(body.voucherCode).trim()) {
      const check = await validateVoucherCode(String(body.voucherCode), subtotal);
      if (check.valid) {
        discountAmount = check.discountAmount;
        voucherCode = check.voucher?.code ?? String(body.voucherCode).trim().toUpperCase();
      }
    }

    const resolvedEmail = body.customerEmail ? String(body.customerEmail) : session?.email;
    const order = await createOrder({
      ...(body.orderCode ? { orderCode: String(body.orderCode) } : {}),
      userId: session?.userId ?? null,
      customerName: String(body.customerName),
      customerPhone: String(body.customerPhone),
      ...(resolvedEmail ? { customerEmail: resolvedEmail } : {}),
      recipientName: String(body.recipientName || body.customerName),
      recipientPhone: String(body.recipientPhone || body.customerPhone),
      deliveryAddress: String(body.deliveryAddress || "Nhận tại tiệm 17 Ngũ Nhạc, Hà Nội"),
      ...(body.deliveryProvince ? { deliveryProvince: String(body.deliveryProvince) } : {}),
      ...(body.deliveryDistrict ? { deliveryDistrict: String(body.deliveryDistrict) } : {}),
      deliveryDate: String(body.deliveryDate || new Date().toISOString().slice(0, 10)),
      deliverySlot: String(body.deliverySlot || "14h – 17h"),
      deliveryType: String(body.deliveryType || "hỏa tốc"),
      ...(body.cardMessage ? { cardMessage: String(body.cardMessage) } : {}),
      ...(body.orderNotes ? { orderNotes: String(body.orderNotes) } : {}),
      ...(body.wrappingPaper ? { wrappingPaper: String(body.wrappingPaper) } : {}),
      voucherCode,
      discountAmount,
      paymentMethod: String(body.paymentMethod || "cod"),
      ...(body.paymentStatus ? { paymentStatus: String(body.paymentStatus) } : {}),
      items: normalizedItems,
    });

    await dispatchContactAlert({
      kind: "order",
      name: order.customerName,
      phone: order.customerPhone,
      topic: `Đơn ${order.orderCode} (${order.totalAmount.toLocaleString("vi-VN")}đ)`,
      message: `${order.deliveryType} — ${order.deliveryAddress}${order.orderNotes ? ` | Ghi chú thợ hoa: ${order.orderNotes}` : ""}`,
    });

    if (order.customerEmail && !order.customerEmail.endsWith("@phone.huongly.vn")) {
      void sendTransactionalEmail({
        to: order.customerEmail,
        subject: `Xác nhận đơn hoa ${order.orderCode} — Hương Ly Phố Cổ`,
        html: buildPhoCoEmailHtml({
          heading: `Đã tiếp nhận đơn hoa ${order.orderCode}`,
          paragraphs: [
            `Cảm ơn ${order.customerName} đã đặt hoa tại Hương Ly · Tiệm Hoa Phố Cổ.`,
            `Người nhận: ${order.recipientName} — ${order.deliveryAddress}`,
            `Lịch giao dự kiến: ${order.deliveryDate} (${order.deliverySlot}) · ${order.deliveryType}`,
          ],
          highlightBox: formatVnd(order.totalAmount),
        }),
      }).catch(() => {});
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch {
    return NextResponse.json({ message: "Không thể tạo đơn hoa lúc này." }, { status: 500 });
  }
}
