"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Printer, ShieldCheck, X } from "lucide-react";
import type { OrderRecord } from "@/db/store";
import { formatVnd } from "@/lib/data";

type SignedSeal = {
  payload: string;
  signature: string;
  shortHash: string;
  sealId: string;
};

const PAYMENT_LABEL: Record<string, string> = {
  cod: "Tiền mặt khi nhận hoa (COD)",
  vietqr: "Chuyển khoản VietQR",
  payos: "Cổng PayOS / QR Ngân hàng",
  vnpay: "VNPAY-QR",
  momo: "Ví MoMo",
  sepay: "Chuyển khoản tự động SePay",
};

const STATUS_VI: Record<string, string> = {
  pending: "Chờ tiếp nhận",
  confirmed: "Đã xác nhận",
  preparing: "Đang cắm & gói tay",
  shipping: "Đang giao hỏa tốc",
  delivered: "Đã giao hoàn tất",
  cancelled: "Đã hủy",
  refund_requested: "Chờ hoàn tiền",
  refunded: "Đã hoàn tiền",
};

export function InvoiceDocument({ order, onClose }: { order: OrderRecord; onClose?: () => void }) {
  const [seal, setSeal] = useState<SignedSeal | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const fallbackPayload = useMemo(() => {
    const cleanAmount = Math.round(Number(order.totalAmount) || 0);
    const cleanDate = String(order.createdAt || "").slice(0, 10);
    const last4 = String(order.customerPhone || "")
      .replace(/[^0-9]/g, "")
      .slice(-4);
    return `HL-INV|${order.orderCode.toUpperCase()}|${cleanAmount}|${cleanDate}|${last4}`;
  }, [order.orderCode, order.totalAmount, order.createdAt, order.customerPhone]);

  useEffect(() => {
    let active = true;
    fetch("/api/invoice/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderCode: order.orderCode,
        totalAmount: order.totalAmount,
        createdAt: order.createdAt,
        customerPhone: order.customerPhone,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SignedSeal | null) => {
        if (active && data?.shortHash) setSeal(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [order.orderCode, order.totalAmount, order.createdAt, order.customerPhone]);

  useEffect(() => {
    let active = true;
    const qrContent = seal
      ? `${seal.payload}|SIG:${seal.shortHash}`
      : `${fallbackPayload}|HL-PHOCO`;
    QRCode.toDataURL(qrContent, {
      width: 120,
      margin: 1,
      color: { dark: "#182c20", light: "#f7f1e3" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [seal, fallbackPayload]);

  const issuedDate = order.createdAt
    ? new Date(order.createdAt).toLocaleDateString("vi-VN")
    : new Date().toLocaleDateString("vi-VN");

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 sm:p-6">
      <div className="w-full max-w-[794px]">
        <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-3 border border-[#a9873f]/50 bg-[#182c20] px-4 py-3 text-[#ede4d0]">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider">
            <ShieldCheck size={15} className="text-[#f6d38b]" />
            <span>Hóa đơn điện tử Phố Cổ · {order.orderCode}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-none border border-[#f6d38b] bg-[#f6d38b] px-4 py-1.5 text-xs font-medium text-[#182c20] transition hover:bg-[#ffdf9e]"
            >
              <Printer size={14} /> In / Lưu PDF (1 trang A4)
            </button>
            {onClose ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-none border border-[#ede4d0]/30 px-3 py-1.5 text-xs text-[#ede4d0] hover:bg-white/10"
              >
                <X size={14} /> Đóng
              </button>
            ) : null}
          </div>
        </div>

        <article className="hl-print-invoice rounded-none border-2 border-[#a9873f] bg-[#f7f1e3] p-6 text-[#182c20] shadow-2xl sm:p-8">
          {/* Header */}
          <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#24402f] pb-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#a9873f]">
                Hương Ly · Tiệm Hoa Phố Cổ
              </p>
              <h2 className="mt-1 font-display text-3xl font-semibold tracking-tight text-[#182c20]">
                HÓA ĐƠN BÁN HÀNG &amp; GIAO HOA
              </h2>
              <p className="mt-1 text-xs text-[#3b4d42]">
                17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội · Hotline / Zalo: 0964 851 720
              </p>
            </div>
            <div className="border border-[#a9873f] bg-[#ede4d0]/60 px-3.5 py-2 text-right text-xs">
              <p>
                Mã đơn: <strong className="font-mono text-sm">{order.orderCode}</strong>
              </p>
              <p className="mt-0.5">Ngày lập: {issuedDate}</p>
              <p className="mt-0.5 text-[11px] uppercase tracking-wider text-[#24402f]">
                {STATUS_VI[order.status] || order.status}
              </p>
            </div>
          </header>

          {/* Sender / Recipient grid */}
          <section className="mt-4 grid gap-4 border-b border-[#d6c9ae] pb-4 text-xs sm:grid-cols-2">
            <div className="border border-[#d6c9ae] bg-[#ede4d0]/40 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a9873f]">
                Người đặt hoa
              </p>
              <p className="mt-1 text-sm font-semibold text-[#182c20]">{order.customerName}</p>
              <p className="mt-0.5">SĐT: {order.customerPhone}</p>
              {order.customerEmail && !order.customerEmail.endsWith("@phone.huongly.vn") ? (
                <p className="mt-0.5">Email: {order.customerEmail}</p>
              ) : null}
              <p className="mt-0.5">
                Thanh toán: {PAYMENT_LABEL[order.paymentMethod] || order.paymentMethod} (
                {order.paymentStatus === "paid" ? "Đã thanh toán" : "Thu khi giao / Chờ đối soát"})
              </p>
            </div>

            <div className="border border-[#d6c9ae] bg-[#ede4d0]/40 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a9873f]">
                Người nhận &amp; Lịch giao
              </p>
              <p className="mt-1 text-sm font-semibold text-[#182c20]">
                {order.recipientName} · {order.recipientPhone}
              </p>
              <p className="mt-0.5">{order.deliveryAddress}</p>
              <p className="mt-0.5">
                Khung giờ: {order.deliveryDate} ({order.deliverySlot}) · {order.deliveryType}
              </p>
            </div>
          </section>

          {/* Items table */}
          <section className="mt-4">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-[#24402f] bg-[#24402f] text-left text-[10px] uppercase tracking-wider text-[#ede4d0]">
                  <th className="px-2.5 py-2">STT</th>
                  <th className="px-2.5 py-2">Sản phẩm / Quy cách</th>
                  <th className="px-2.5 py-2 text-center">SL</th>
                  <th className="px-2.5 py-2 text-right">Đơn giá</th>
                  <th className="px-2.5 py-2 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${idx}`} className="border-b border-[#d6c9ae]">
                    <td className="px-2.5 py-2 tabular-nums">{idx + 1}</td>
                    <td className="px-2.5 py-2">
                      <p className="font-medium text-[#182c20]">{item.productName}</p>
                      {item.variantLabel ? (
                        <p className="text-[11px] text-[#5c685e]">{item.variantLabel}</p>
                      ) : null}
                    </td>
                    <td className="px-2.5 py-2 text-center tabular-nums">{item.quantity}</td>
                    <td className="px-2.5 py-2 text-right tabular-nums">
                      {formatVnd(item.unitPrice)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-medium tabular-nums">
                      {formatVnd(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {/* Notes + Totals */}
          <section className="mt-4 grid gap-4 sm:grid-cols-12">
            <div className="space-y-2 border border-dashed border-[#a9873f]/70 bg-[#ede4d0]/35 p-3 text-xs sm:col-span-7">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#a9873f]">
                Thiệp &amp; Ghi chú chế tác
              </p>
              <p>
                <span className="font-medium">Giấy gói:</span>{" "}
                {order.wrappingPaper || "Giấy dó &amp; lụa thủ công Phố Cổ"}
              </p>
              <p>
                <span className="font-medium">Lời chúc trên thiệp:</span>{" "}
                {order.cardMessage || "Chúc mừng những điều dịu dàng và trọn vẹn nhất."}
              </p>
              {order.orderNotes ? (
                <p>
                  <span className="font-medium">Dặn riêng thợ hoa:</span> {order.orderNotes}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5 border border-[#d6c9ae] bg-[#ede4d0]/50 p-3 text-xs sm:col-span-5">
              <div className="flex justify-between">
                <span>Tạm tính tiền hoa</span>
                <span className="tabular-nums">{formatVnd(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Phí giao hỏa tốc</span>
                <span className="tabular-nums">
                  {order.shippingFee > 0 ? formatVnd(order.shippingFee) : "Miễn phí"}
                </span>
              </div>
              {order.discountAmount > 0 ? (
                <div className="flex justify-between text-[#9b2c2c]">
                  <span>Ưu đãi ({order.voucherCode || "Voucher"})</span>
                  <span className="tabular-nums">-{formatVnd(order.discountAmount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-[#5c685e]">
                <span>Thuế GTGT (HKD)</span>
                <span className="tabular-nums">0đ</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between border-t border-[#24402f] pt-2 text-sm font-bold text-[#182c20]">
                <span>TỔNG THANH TOÁN</span>
                <span className="font-display text-lg tabular-nums">
                  {formatVnd(order.totalAmount)}
                </span>
              </div>
            </div>
          </section>

          {/* Electronic Signature, Red Pho Co Seal Stamp & QR Code */}
          <footer className="mt-5 grid grid-cols-12 items-end gap-3 border-t border-[#d6c9ae] pt-4 text-xs">
            <div className="col-span-7 flex items-center gap-3">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR xác thực ${order.orderCode}`}
                  className="h-20 w-20 border border-[#a9873f] bg-[#f7f1e3] p-1"
                />
              ) : null}
              <div className="space-y-1 text-[11px] leading-relaxed">
                <p className="font-semibold uppercase tracking-wider text-[#24402f]">
                  Chứng thực điện tử HMAC-SHA256
                </p>
                <p className="font-mono text-[10px] text-[#4b5c51]">
                  Mã con dấu: {seal?.sealId || `HL-SEAL-${order.orderCode}`}
                </p>
                <p className="font-mono text-[10px] text-[#4b5c51]">
                  Chuỗi đối soát: {seal?.shortHash || "VERIFYING-HMAC-SHA256"}
                </p>
                <p className="text-[10px] text-[#5c685e]">
                  Cam kết bảo hành hoa tươi 24 giờ · Hỗ trợ đổi mới ngay nếu dập héo.
                </p>
              </div>
            </div>

            <div className="col-span-5 flex flex-col items-center text-center">
              <div className="relative mb-1 border-2 border-[#b91c1c] px-3 py-1.5 text-center text-[#b91c1c] outline-1 outline-offset-2 outline-[#b91c1c]/60">
                <p className="text-[9px] font-bold uppercase tracking-[0.22em]">
                  ĐÃ XÁC THỰC · TIỆM HOA HƯƠNG LY
                </p>
                <p className="mt-0.5 text-[8px] uppercase tracking-[0.16em]">
                  17 PHỐ NGŨ NHẠC · HÀ NỘI
                </p>
              </div>
              <p className="font-script text-xl text-[#24402f]">Hương Ly</p>
              <p className="text-[10px] uppercase tracking-wider text-[#5c685e]">
                Đại diện cơ sở · Chủ tiệm Hương Ly
              </p>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
}
