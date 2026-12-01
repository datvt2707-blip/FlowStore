import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { updateOrderShipperLocation } from "@/db/store";

export async function POST(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "shipping")) {
    return NextResponse.json(
      { message: "Chỉ nhân sự giao vận hoặc quản lý mới được cập nhật GPS." },
      { status: 403 },
    );
  }

  try {
    const body = await req.json();
    const orderId = String(body?.orderId ?? "").trim();
    const lat = Number(body?.lat);
    const lng = Number(body?.lng);

    if (
      !orderId ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        { message: "Tọa độ GPS hoặc mã đơn không hợp lệ." },
        { status: 400 },
      );
    }

    const updated = await updateOrderShipperLocation({
      orderId,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      shipperId: session.userId,
      shipperName: session.fullName || session.username,
    });

    if (!updated) {
      return NextResponse.json(
        { message: "Không tìm thấy đơn hoa cần cập nhật GPS." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      orderId: updated.id,
      orderCode: updated.orderCode,
      shipperLat: updated.shipperLat,
      shipperLng: updated.shipperLng,
      shipperLocationUpdatedAt: updated.shipperLocationUpdatedAt,
    });
  } catch {
    return NextResponse.json({ message: "Không thể cập nhật tọa độ giao hoa." }, { status: 500 });
  }
}
