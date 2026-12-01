import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import {
  findOrderByCodeOrPhone,
  getSiteSettings,
  listOrderStatusHistory,
  type OrderRecord,
} from "@/db/store";

function maskPhoneKeepLast4(phone: string): string {
  const digits = phone.replace(/\s+/g, "");
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 3)}***${digits.slice(-4)}`;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = String(searchParams.get("code") ?? "").trim();

  if (!code) {
    return NextResponse.json(
      { message: "Vui lòng nhập mã đơn hàng hoặc mã vận đơn." },
      { status: 400 },
    );
  }

  const order = await findOrderByCodeOrPhone(code);
  if (!order) {
    return NextResponse.json(
      { message: `Không tìm thấy đơn hoa với mã "${code}".` },
      { status: 404 },
    );
  }

  const [session, history, settings] = await Promise.all([
    getSessionFromCookies(),
    listOrderStatusHistory(order.id),
    getSiteSettings(),
  ]);

  const canViewFullPii = Boolean(
    session &&
    (canAccessAdminModule(session.role, "orders") ||
      (order.userId && order.userId === session.userId)),
  );

  const sanitizedOrder: OrderRecord = canViewFullPii
    ? order
    : {
        ...order,
        userId: null,
        customerEmail: null,
        customerPhone: maskPhoneKeepLast4(order.customerPhone),
        recipientPhone: maskPhoneKeepLast4(order.recipientPhone),
      };

  return NextResponse.json({
    order: sanitizedOrder,
    canPrintInvoice: true,
    history: history.map((h) => ({
      id: h.id,
      orderId: h.orderId,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      changedByName: h.changedByName,
      note: h.note,
      createdAt: h.createdAt,
    })),
    dispatchOrigin: {
      name: settings.shopName || "Hương Ly · Tiệm Hoa Phố Cổ",
      address: settings.address || "17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội",
      hotline: settings.hotline || "0964 851 720",
      lat: 20.9856,
      lng: 105.8768,
    },
  });
}
