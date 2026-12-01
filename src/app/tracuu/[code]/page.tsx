import type { Metadata } from "next";
import { OrderTrackingClient } from "@/components/shop/OrderTrackingClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const decoded = decodeURIComponent(code);
  return {
    title: `Hành trình đơn ${decoded} · Hương Ly Phố Cổ`,
    description: `Theo dõi trực tiếp trạng thái cắm hoa, mã vận đơn và shipper giao hoa cho đơn ${decoded} tại Hương Ly.`,
  };
}

export default async function OrderTrackingDetailPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <OrderTrackingClient initialCode={decodeURIComponent(code)} />;
}
