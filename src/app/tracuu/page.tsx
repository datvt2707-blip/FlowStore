import type { Metadata } from "next";
import { OrderTrackingClient } from "@/components/shop/OrderTrackingClient";

export const metadata: Metadata = {
  title: "Tra mã vận đơn & Hành trình đơn hoa · Hương Ly Phố Cổ",
  description:
    "Tra cứu trạng thái bó hoa, nhật ký nghệ nhân cắm hoa, hành trình shipper giao hỏa tốc và in hóa đơn điện tử Hương Ly.",
};

export default function OrderTrackingIndexPage() {
  return <OrderTrackingClient />;
}
