"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flower2,
  MapPin,
  Package,
  Phone,
  Printer,
  RefreshCw,
  Search,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import type { OrderRecord } from "@/db/store";
import { formatVnd } from "@/lib/data";
import { useAuth } from "@/lib/auth-context";
import { DeliveryTrackingMap } from "@/components/shop/DeliveryTrackingMap";
import { InvoiceDocument } from "@/components/shop/InvoiceDocument";
import { SiteFooter } from "@/components/shop/SiteFooter";

type TrackHistoryItem = {
  id: number;
  orderId: string;
  fromStatus: string | null;
  toStatus: string;
  changedByName: string;
  note: string | null;
  createdAt: string;
};

type TrackPayload = {
  order: OrderRecord;
  history: TrackHistoryItem[];
  dispatchOrigin: {
    name: string;
    address: string;
    hotline: string;
    lat: number;
    lng: number;
  };
};

const ORDER_STATUS_VI: Record<string, string> = {
  pending: "Đơn hoa đã đặt",
  confirmed: "Đã xác nhận đơn",
  preparing: "Thợ hoa đang cắm & gói tay",
  shipping: "Shipper đang giao hỏa tốc",
  delivered: "Đã giao hoa tận tay",
  cancelled: "Đơn đã hủy",
  refund_requested: "Đang xử lý hoàn tiền",
  refunded: "Đã hoàn tiền",
};

const PROGRESS_STEPS = [
  {
    key: "pending",
    title: "Đơn hoa đã đặt",
    desc: "Tiệm đã tiếp nhận đơn & lưu lời chúc thiệp",
    icon: Package,
  },
  {
    key: "preparing",
    title: "Nghệ nhân cắm hoa",
    desc: "Tuyển cành tươi sáng sớm & gói giấy Phố Cổ",
    icon: Flower2,
  },
  {
    key: "shipping",
    title: "Đang giao hỏa tốc",
    desc: "Shipper riêng đang mang hoa tới người nhận",
    icon: Truck,
  },
  {
    key: "delivered",
    title: "Đã giao tận tay",
    desc: "Hoàn tất đơn hoa & bảo hành tươi 24 giờ",
    icon: CheckCircle2,
  },
] as const;

function resolveStepIndex(status: string): number {
  if (status === "pending") return 0;
  if (status === "confirmed" || status === "preparing") return 1;
  if (status === "shipping") return 2;
  if (status === "delivered") return 3;
  return -1;
}

export function OrderTrackingClient({ initialCode }: { initialCode?: string }) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [searchCode, setSearchCode] = useState(initialCode ?? "");
  const [tracking, setTracking] = useState<TrackPayload | null>(null);
  const [loadingTrack, setLoadingTrack] = useState(Boolean(initialCode));
  const [trackError, setTrackError] = useState("");
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [loadingMyOrders, setLoadingMyOrders] = useState(false);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const fetchTrackData = useCallback(async (code: string, silent = false) => {
    const clean = code.trim();
    if (!clean) return;
    if (!silent) {
      setLoadingTrack(true);
      setTrackError("");
    }
    try {
      const res = await fetch(`/api/orders/track?code=${encodeURIComponent(clean)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        if (!silent) {
          setTracking(null);
          setTrackError(data.message || "Không tìm thấy đơn hoa phù hợp.");
        }
        return;
      }
      setTracking(data as TrackPayload);
      setTrackError("");
    } catch {
      if (!silent) {
        setTrackError("Kết nối tạm gián đoạn, vui lòng thử lại.");
      }
    } finally {
      if (!silent) setLoadingTrack(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode) {
      setSearchCode(initialCode);
      void fetchTrackData(initialCode);
    }
  }, [initialCode, fetchTrackData]);

  const activeTrackedStatus = tracking?.order?.status;

  // Live polling every 12s while flower delivery is active
  useEffect(() => {
    if (!initialCode || !activeTrackedStatus) return;
    if (!["confirmed", "preparing", "shipping"].includes(activeTrackedStatus)) return;
    const timer = setInterval(() => {
      void fetchTrackData(initialCode, true);
    }, 12_000);
    return () => clearInterval(timer);
  }, [initialCode, activeTrackedStatus, fetchTrackData]);

  // Load logged-in user's past orders on /tracuu index
  useEffect(() => {
    if (initialCode || !user) return;
    let active = true;
    setLoadingMyOrders(true);
    fetch("/api/orders", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.orders) setMyOrders(data.orders as OrderRecord[]);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingMyOrders(false);
      });
    return () => {
      active = false;
    };
  }, [initialCode, user]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const clean = searchCode.trim();
    if (!clean) {
      toast.error("Vui lòng nhập mã đơn hàng hoặc mã vận đơn.");
      return;
    }
    router.push(`/tracuu/${encodeURIComponent(clean)}`);
  }

  function copyValue(value: string) {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedCode(value);
    toast.success(`Đã sao chép ${value}`);
    setTimeout(() => setCopiedCode(null), 1800);
  }

  const order = tracking?.order ?? null;
  const activeStep = order ? resolveStepIndex(order.status) : -1;
  const isTerminalProblem =
    order && ["cancelled", "refund_requested", "refunded"].includes(order.status);

  return (
    <div className="shop-surface min-h-screen text-[#24402f]">
      {/* Top Heritage Banner */}
      <section className="border-b border-[#a9873f]/40 bg-[#24402f] px-4 py-10 text-[#ede4d0] sm:px-6">
        <div className="mx-auto max-w-6xl">
          <nav aria-label="Breadcrumb" className="text-xs text-[#ede4d0]/70">
            <Link href="/" className="hover:text-[#f6d38b]">
              Trang chủ
            </Link>
            <span className="mx-2">/</span>
            <Link href="/tracuu" className="hover:text-[#f6d38b]">
              Tra mã vận đơn &amp; Đơn hàng của tôi
            </Link>
            {order && (
              <>
                <span className="mx-2">/</span>
                <span className="font-mono text-[#f6d38b]">{order.orderCode}</span>
              </>
            )}
          </nav>

          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#a9873f]">
                Sổ Hành Trình Phố Cổ · Hương Ly
              </p>
              <h1 className="mt-1 font-display text-4xl sm:text-5xl">
                {order
                  ? `Hành trình đơn hoa ${order.orderCode}`
                  : "Tra cứu vận đơn & Hành trình giao hoa"}
              </h1>
            </div>
            <Link
              href="/cuahang"
              className="border border-[#a9873f] px-4 py-2 text-xs uppercase tracking-wider text-[#ede4d0] transition hover:bg-[#a9873f] hover:text-[#182c20] rounded-none"
            >
              Xem mẫu hoa mới
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        {/* Search Card */}
        <form
          onSubmit={handleSearchSubmit}
          className="border border-[#a9873f]/50 bg-[#ede4d0] p-4 sm:p-5 rounded-none"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#24402f]/50"
              />
              <input
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                placeholder="Nhập mã đơn hoa (VD: HL261102), mã vận đơn (HL-HN-8802) hoặc SĐT..."
                className="h-12 w-full border border-[#a9873f]/55 bg-[#f6f1e4] pl-10 pr-4 text-sm text-[#24402f] outline-none placeholder:text-[#24402f]/45 focus:border-[#24402f] rounded-none"
              />
            </div>
            <button
              type="submit"
              className="h-12 border border-[#24402f] bg-[#24402f] px-7 text-xs font-semibold uppercase tracking-widest text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
            >
              Tra mã vận đơn
            </button>
          </div>
        </form>

        {/* Single Order Detail & Live Tracking View */}
        {initialCode && (
          <>
            {loadingTrack ? (
              <div className="border border-[#a9873f]/40 bg-[#f6f1e4] p-10 text-center text-sm rounded-none">
                Đang tra cứu sổ hành trình đơn hoa...
              </div>
            ) : trackError ? (
              <div className="border border-[#8f2f29]/50 bg-[#f6f1e4] p-8 text-center rounded-none">
                <AlertCircle size={28} className="mx-auto text-[#8f2f29]" />
                <h2 className="mt-3 font-display text-3xl text-[#24402f]">{trackError}</h2>
                <p className="mt-2 text-xs text-[#24402f]/75">
                  Kiểm tra lại mã đơn hàng trên tin nhắn xác nhận hoặc hóa đơn điện tử của bạn.
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <Link
                    href="/tracuu"
                    className="border border-[#24402f] bg-[#24402f] px-5 py-2.5 text-xs uppercase tracking-wider text-[#ede4d0] rounded-none"
                  >
                    Quay lại tra cứu
                  </Link>
                  <a
                    href="tel:0964851720"
                    className="border border-[#a9873f] px-5 py-2.5 text-xs uppercase tracking-wider text-[#24402f] rounded-none"
                  >
                    Gọi hỗ trợ 0964 851 720
                  </a>
                </div>
              </div>
            ) : order ? (
              <div className="space-y-6">
                {/* 4-Step Progress Bar Card */}
                <section className="border border-[#a9873f]/50 bg-[#f6f1e4] p-6 rounded-none">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#a9873f]/30 pb-4">
                    <div className="flex items-center gap-2">
                      <Clock size={16} className="text-[#a9873f]" />
                      <h2 className="font-display text-2xl sm:text-3xl">
                        Tiến Trình Đơn Hoa &amp; Giao Nhận
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void fetchTrackData(order.orderCode)}
                        className="inline-flex items-center gap-1.5 border border-[#a9873f]/60 bg-[#ede4d0] px-3 py-1.5 text-[11px] font-medium text-[#24402f] hover:bg-[#e3d8c1] rounded-none"
                      >
                        <RefreshCw size={12} /> Làm mới
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(order)}
                        className="inline-flex items-center gap-1.5 border border-[#24402f] bg-[#24402f] px-3.5 py-1.5 text-[11px] font-medium text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                      >
                        <Printer size={12} /> In Hóa Đơn A4
                      </button>
                    </div>
                  </div>

                  {isTerminalProblem ? (
                    <div className="mt-5 border-l-4 border-[#8f2f29] bg-[#8f2f29]/10 p-4 text-sm text-[#8f2f29] rounded-none">
                      <p className="font-semibold uppercase tracking-wider">
                        Trạng thái: {ORDER_STATUS_VI[order.status] || order.status}
                      </p>
                      {order.deliveryIssueNote && (
                        <p className="mt-1 text-xs text-[#24402f]">
                          Ghi chú xử lý: {order.deliveryIssueNote}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="mt-6 grid gap-4 sm:grid-cols-4">
                      {PROGRESS_STEPS.map((step, idx) => {
                        const Icon = step.icon;
                        const completed = activeStep >= idx;
                        const current = activeStep === idx;
                        return (
                          <div
                            key={step.key}
                            className={`relative border p-4 transition rounded-none ${
                              current
                                ? "border-[#24402f] bg-[#ede4d0] shadow-sm"
                                : completed
                                  ? "border-[#a9873f]/55 bg-[#ede4d0]/55"
                                  : "border-[#a9873f]/25 bg-white/40 opacity-65"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={`grid h-9 w-9 place-items-center border font-mono text-xs font-semibold rounded-none ${
                                  current
                                    ? "border-[#a9873f] bg-[#a9873f] text-[#182c20]"
                                    : completed
                                      ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                                      : "border-[#24402f]/30 text-[#24402f]"
                                }`}
                              >
                                <Icon size={16} />
                              </span>
                              <span className="font-mono text-[10px] uppercase tracking-wider text-[#24402f]/60">
                                Bước 0{idx + 1}
                              </span>
                            </div>
                            <h3 className="mt-3 font-display text-xl font-semibold text-[#182c20]">
                              {step.title}
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-[#24402f]/75">
                              {step.desc}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Waybill Metadata Strip */}
                <section className="grid gap-4 border border-[#a9873f]/50 bg-[#ede4d0] p-5 text-xs md:grid-cols-3 rounded-none">
                  <div className="border border-[#a9873f]/35 bg-[#f6f1e4] p-4 rounded-none">
                    <p className="text-[10px] uppercase tracking-wider text-[#a9873f]">
                      Mã đơn &amp; Mã vận đơn
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <strong className="font-mono text-base text-[#182c20]">
                        {order.trackingCode || order.orderCode}
                      </strong>
                      <button
                        type="button"
                        onClick={() => copyValue(order.trackingCode || order.orderCode)}
                        aria-label="Sao chép mã vận đơn"
                        className="border border-[#a9873f]/40 p-1 hover:bg-[#ede4d0] rounded-none"
                      >
                        {copiedCode === (order.trackingCode || order.orderCode) ? (
                          <Check size={12} className="text-[#24402f]" />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                    </div>
                    <p className="mt-1 text-[11px] text-[#24402f]/75">
                      Mã đơn gốc: <span className="font-mono">{order.orderCode}</span> ·{" "}
                      {order.deliveryType}
                    </p>
                  </div>

                  <div className="border border-[#a9873f]/35 bg-[#f6f1e4] p-4 rounded-none">
                    <p className="text-[10px] uppercase tracking-wider text-[#a9873f]">
                      Shipper phụ trách giao hoa
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-[#182c20]">
                      {order.shipperName || "Đội giao hỏa tốc Hương Ly"}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-[#24402f]/75">
                      <Phone size={11} className="text-[#a9873f]" /> Điều phối tiệm:{" "}
                      <a href="tel:0964851720" className="font-semibold underline">
                        {tracking?.dispatchOrigin.hotline || "0964 851 720"}
                      </a>
                    </p>
                  </div>

                  <div className="border border-[#a9873f]/35 bg-[#f6f1e4] p-4 rounded-none">
                    <p className="text-[10px] uppercase tracking-wider text-[#a9873f]">
                      Lịch hẹn giao dự kiến
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-[#182c20]">
                      {order.deliveryDate} · {order.deliverySlot}
                    </p>
                    <p className="mt-1 text-[11px] text-[#24402f]/75">
                      {order.deliveryIssueNote
                        ? `Lưu ý: ${order.deliveryIssueNote}`
                        : "Bảo quản lạnh & dưỡng ẩm chân cành khi di chuyển"}
                    </p>
                  </div>
                </section>

                {/* Live Timeline + Interactive Map */}
                <section className="grid gap-6 lg:grid-cols-12">
                  <div className="border border-[#a9873f]/50 bg-[#f6f1e4] p-6 lg:col-span-5 rounded-none">
                    <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-2xl">
                      Chi Tiết Hành Trình Đơn Hoa
                    </h2>
                    <div className="mt-4 space-y-4">
                      {tracking?.history.length ? (
                        tracking.history.map((item, idx) => (
                          <div
                            key={item.id}
                            className="relative border-l-2 border-[#a9873f]/60 pl-4 pb-1"
                          >
                            <span
                              className={`absolute -left-[6px] top-1 h-2.5 w-2.5 rounded-full ${
                                idx === 0 ? "bg-[#24402f] ring-2 ring-[#a9873f]" : "bg-[#a9873f]"
                              }`}
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <strong className="text-[#182c20]">
                                {ORDER_STATUS_VI[item.toStatus] || item.toStatus}
                              </strong>
                              <span className="font-mono text-[10px] text-[#24402f]/65 tabular-nums">
                                {new Date(item.createdAt).toLocaleString("vi-VN")}
                              </span>
                            </div>
                            {item.note && (
                              <p className="mt-1 text-xs leading-relaxed text-[#24402f]/80">
                                {item.note}
                              </p>
                            )}
                            <p className="mt-0.5 text-[10px] text-[#24402f]/55">
                              Xác nhận bởi: {item.changedByName}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-[#24402f]/70">
                          Đơn hoa đã được ghi nhận lúc{" "}
                          {new Date(order.createdAt).toLocaleString("vi-VN")}.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="border border-[#a9873f]/50 bg-[#ede4d0] p-6 lg:col-span-7 rounded-none">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#a9873f]/30 pb-3">
                      <h2 className="flex items-center gap-2 font-display text-2xl">
                        <MapPin size={18} className="text-[#a9873f]" /> Bản Đồ Giao Hoa Trực Tiếp
                      </h2>
                      {order.status === "shipping" && (
                        <span className="inline-flex items-center gap-1.5 border border-[#24402f] bg-[#24402f] px-2.5 py-1 text-[10px] uppercase tracking-wider text-[#ede4d0] rounded-none">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#f6d38b]" />
                          Tự động cập nhật mỗi 12 giây
                        </span>
                      )}
                    </div>

                    <DeliveryTrackingMap
                      orderCode={order.orderCode}
                      status={order.status}
                      deliveryAddress={order.deliveryAddress}
                      shipperName={order.shipperName}
                      shipperLat={order.shipperLat ?? null}
                      shipperLng={order.shipperLng ?? null}
                      shipperLocationUpdatedAt={order.shipperLocationUpdatedAt ?? null}
                      originLat={tracking?.dispatchOrigin.lat ?? 20.9856}
                      originLng={tracking?.dispatchOrigin.lng ?? 105.8768}
                      originAddress={
                        tracking?.dispatchOrigin.address ??
                        "17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội"
                      }
                    />
                  </div>
                </section>

                {/* Bottom 2 Cards: Items Breakdown + Recipient Info */}
                <section className="grid gap-6 md:grid-cols-2">
                  <div className="border border-[#a9873f]/50 bg-[#f6f1e4] p-6 rounded-none">
                    <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-2xl">
                      Tác Phẩm Hoa Trong Đơn
                    </h2>
                    <div className="mt-4 space-y-3">
                      {order.items.map((item, idx) => (
                        <div
                          key={`${item.productId}-${idx}`}
                          className="flex items-center gap-3 border-b border-[#a9873f]/20 pb-3 last:border-b-0"
                        >
                          <img
                            src={item.productImage}
                            alt={item.productName}
                            className="h-14 w-14 border border-[#a9873f]/35 bg-[#ede4d0] object-contain p-1 rounded-none"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-lg leading-tight text-[#182c20]">
                              {item.productName}
                            </p>
                            <p className="text-xs text-[#24402f]/70">
                              {item.variantLabel || "Tiêu chuẩn"} × {item.quantity}
                            </p>
                          </div>
                          <p className="text-sm font-medium tabular-nums">
                            {formatVnd(item.unitPrice * item.quantity)}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 space-y-1.5 border-t border-[#a9873f]/35 pt-3 text-xs">
                      <div className="flex justify-between">
                        <span>Tạm tính</span>
                        <span className="tabular-nums">{formatVnd(order.subtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Phí giao nội thành</span>
                        <span className="tabular-nums">
                          {order.shippingFee > 0 ? formatVnd(order.shippingFee) : "Miễn phí"}
                        </span>
                      </div>
                      {order.discountAmount > 0 && (
                        <div className="flex justify-between text-[#8f2f29]">
                          <span>Ưu đãi ({order.voucherCode || "Voucher"})</span>
                          <span className="tabular-nums">-{formatVnd(order.discountAmount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-1.5 font-display text-2xl text-[#182c20]">
                        <span>Tổng thanh toán</span>
                        <span className="tabular-nums">{formatVnd(order.totalAmount)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between border border-[#a9873f]/50 bg-[#ede4d0] p-6 rounded-none">
                    <div>
                      <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-2xl">
                        Thông Tin Nhận Hoa &amp; Hỗ Trợ
                      </h2>
                      <div className="mt-4 space-y-2 text-xs leading-relaxed">
                        <p>
                          <span className="text-[#24402f]/65">Người đặt:</span>{" "}
                          <strong>{order.customerName}</strong> ({order.customerPhone})
                        </p>
                        <p>
                          <span className="text-[#24402f]/65">Người nhận:</span>{" "}
                          <strong>{order.recipientName}</strong> ({order.recipientPhone})
                        </p>
                        <p>
                          <span className="text-[#24402f]/65">Địa chỉ giao:</span>{" "}
                          {order.deliveryAddress}
                        </p>
                        {order.cardMessage && (
                          <p className="border-l-2 border-[#a9873f] bg-[#f6f1e4] px-3 py-2 font-script text-lg text-[#24402f]">
                            “{order.cardMessage}”
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#a9873f]/30 pt-4">
                      <a
                        href="tel:0964851720"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 border border-[#24402f] bg-[#24402f] px-4 py-2.5 text-xs font-medium text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                      >
                        <Phone size={13} /> Gọi Tiệm 0964 851 720
                      </a>
                      <button
                        type="button"
                        onClick={() => window.dispatchEvent(new CustomEvent("huongly:open-chat"))}
                        className="inline-flex flex-1 items-center justify-center border border-[#a9873f] bg-[#f6f1e4] px-4 py-2.5 text-xs font-medium text-[#24402f] hover:bg-[#e3d8c1] rounded-none"
                      >
                        Nhắn Trợ Lý Hương Ly
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            ) : null}
          </>
        )}

        {/* Index View: Logged-in user's order list + guest tips */}
        {!initialCode && (
          <section className="space-y-6">
            {user ? (
              <div className="border border-[#a9873f]/50 bg-[#f6f1e4] p-6 rounded-none">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#a9873f]/30 pb-3">
                  <div>
                    <h2 className="font-display text-3xl">Đơn Hoa Đã Đặt ({myOrders.length})</h2>
                    <p className="text-xs text-[#24402f]/70">
                      Bấm vào từng đơn để xem hành trình thợ hoa &amp; vị trí giao trực tiếp.
                    </p>
                  </div>
                  <Link
                    href="/taikhoan?tab=orders"
                    className="text-xs font-medium underline underline-offset-4 hover:text-[#a9873f]"
                  >
                    Quản lý trong Tài khoản →
                  </Link>
                </div>

                {loadingMyOrders ? (
                  <p className="py-8 text-center text-xs text-[#24402f]/70">
                    Đang tải danh sách đơn hoa của bạn...
                  </p>
                ) : myOrders.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#24402f]/70">
                    Bạn chưa có đơn hoa nào trên tài khoản này. Bạn vẫn có thể nhập mã đơn ở ô bên
                    trên để tra cứu đơn đã đặt trước đó.
                  </p>
                ) : (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {myOrders.map((o) => (
                      <article
                        key={o.id}
                        className="flex flex-col justify-between border border-[#a9873f]/40 bg-[#ede4d0]/70 p-4 rounded-none"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 border-b border-[#a9873f]/25 pb-2.5 text-xs">
                            <span className="font-mono font-bold text-[#182c20]">
                              {o.orderCode}
                            </span>
                            <span className="border border-[#24402f]/40 bg-[#f6f1e4] px-2 py-0.5 text-[10px] font-medium uppercase rounded-none">
                              {ORDER_STATUS_VI[o.status] || o.status}
                            </span>
                          </div>
                          <p className="mt-2.5 text-xs text-[#24402f]/80">
                            Người nhận: <strong>{o.recipientName}</strong> · {o.deliveryDate} (
                            {o.deliverySlot})
                          </p>
                          <p className="mt-1 truncate text-xs text-[#24402f]/70">
                            {o.items.map((i) => `${i.productName} ×${i.quantity}`).join(", ")}
                          </p>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#a9873f]/25 pt-3">
                          <strong className="font-display text-xl text-[#182c20] tabular-nums">
                            {formatVnd(o.totalAmount)}
                          </strong>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setInvoiceOrder(o)}
                              className="inline-flex items-center gap-1 border border-[#a9873f]/60 bg-[#f6f1e4] px-2.5 py-1.5 text-[11px] font-medium text-[#24402f] hover:bg-[#e3d8c1] rounded-none"
                            >
                              <Printer size={12} /> In A4
                            </button>
                            <Link
                              href={`/tracuu/${encodeURIComponent(o.orderCode)}`}
                              className="inline-flex items-center gap-1 border border-[#24402f] bg-[#24402f] px-3 py-1.5 text-[11px] font-medium text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                            >
                              Xem hành trình →
                            </Link>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : !authLoading ? (
              <div className="grid gap-6 md:grid-cols-2">
                <div className="border border-[#a9873f]/45 bg-[#ede4d0] p-6 rounded-none">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-[#a9873f]">
                    Hướng dẫn tra cứu nhanh
                  </p>
                  <h2 className="mt-1 font-display text-3xl text-[#182c20]">
                    Xem trạng thái cắm &amp; giao hoa theo thời gian thực
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-[#24402f]/80">
                    Nhập <strong>Mã đơn hoa</strong> (bắt đầu bằng <code>HL...</code> trong email
                    hoặc ảnh Hóa đơn điện tử), <strong>Mã vận đơn</strong> (<code>HL-HN-...</code>)
                    hoặc <strong>Số điện thoại đặt hoa</strong> vào ô tìm kiếm phía trên để xem từng
                    bước thực hiện và vị trí shipper.
                  </p>
                </div>
                <div className="flex flex-col justify-between border border-[#a9873f]/45 bg-[#f6f1e4] p-6 rounded-none">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-[#a9873f]">
                      Khách hàng thành viên
                    </p>
                    <h2 className="mt-1 font-display text-3xl text-[#182c20]">
                      Đăng nhập xem toàn bộ đơn đã đặt
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#24402f]/80">
                      Quản lý lịch sử đặt hoa, tải lại Hóa đơn Phố Cổ 1 trang A4 và theo dõi đơn
                      đang giao bất kỳ lúc nào.
                    </p>
                  </div>
                  <div className="mt-4">
                    <Link
                      href="/dangnhap?next=/tracuu"
                      className="inline-block border border-[#24402f] bg-[#24402f] px-5 py-2.5 text-xs font-medium uppercase tracking-wider text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                    >
                      Đăng nhập tài khoản →
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        )}
      </main>

      {invoiceOrder && (
        <InvoiceDocument order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}
      <SiteFooter />
    </div>
  );
}
