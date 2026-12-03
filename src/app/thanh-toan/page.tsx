"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  MapPin,
  Printer,
  QrCode,
  ShieldCheck,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import type { DeliveryZoneRecord, OrderRecord } from "@/db/store";
import { InvoiceDocument } from "@/components/shop/InvoiceDocument";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth-context";
import { formatVnd } from "@/lib/data";
import { DEFAULT_DELIVERY_ZONES } from "@/lib/vn-delivery-zones";

const SHIP = 30000;
const CUSTOM_WARD_VALUE = "__custom_ward__";

type PaymentProviderOption = "payos" | "vietqr" | "sepay" | "vnpay" | "momo";

const QUICK_VOUCHERS = [
  { code: "PHOCO10", hint: "Giảm 10%" },
  { code: "HUONGLY50K", hint: "Giảm 50.000đ" },
] as const;

type CreatedOrderSummary = {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  recipientName: string;
  deliveryAddress: string;
  deliveryDate: string;
  deliverySlot: string;
  paymentMethod: string;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalAmount: number;
  orderNotes: string | null;
  items: { productName: string; quantity: number; unitPrice: number }[];
};

type PaymentSessionResult = {
  provider: string;
  providerLabel: string;
  transactionRef: string;
  qrDataUrl: string;
  bankAccountNo: string;
  bankAccountName: string;
  bankName: string;
  transferNote: string;
  expiresAt: string;
};

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm">
      <span className="text-[11px] font-medium uppercase tracking-wider text-[#24402f]/75">
        {label}
      </span>
      <input
        {...props}
        className="mt-1.5 h-11 w-full rounded-none border border-[#a9873f]/50 bg-[#ede4d0]/45 px-3 text-sm text-[#24402f] outline-none transition placeholder:text-[#24402f]/40 focus:border-[#24402f] focus:bg-white/70"
      />
    </label>
  );
}

export default function CheckoutPage() {
  const { lines, subtotal, clear } = useCart();
  const { user } = useAuth();

  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<CreatedOrderSummary | null>(null);
  const [createdOrderRecord, setCreatedOrderRecord] = useState<OrderRecord | null>(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [paymentSession, setPaymentSession] = useState<PaymentSessionResult | null>(null);
  const [invoicePngUrl, setInvoicePngUrl] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(900);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [sameAsBuyer, setSameAsBuyer] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZoneRecord[]>(() =>
    DEFAULT_DELIVERY_ZONES.map((z) => ({
      ...z,
      createdAt: "",
      updatedAt: "",
    })),
  );
  const [defaultShippingFee, setDefaultShippingFee] = useState<number>(SHIP);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number>(1500000);
  const [selectedProvince, setSelectedProvince] = useState("Hà Nội");
  const [selectedDistrict, setSelectedDistrict] = useState("Quận Hoàn Kiếm");
  const [selectedWard, setSelectedWard] = useState(
    DEFAULT_DELIVERY_ZONES[0]?.wards[0] ?? "Phường Hàng Bông",
  );
  const [customWard, setCustomWard] = useState("");
  const [streetDetail, setStreetDetail] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deliverySlot, setDeliverySlot] = useState("14h – 17h");
  const [deliveryType, setDeliveryType] = useState<"hỏa tốc" | "nhận tại tiệm">("hỏa tốc");
  const [cardMessage, setCardMessage] = useState("");
  const [orderNotes, setOrderNotes] = useState("");

  // Voucher state
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discountAmount: number;
    message: string;
  } | null>(null);
  const [checkingVoucher, setCheckingVoucher] = useState(false);
  const initialVoucherCheckedRef = useRef(false);

  // Payment mode: cod vs prepaid QR provider
  const [payMode, setPayMode] = useState<"prepaid" | "cod">("prepaid");
  const [prepaidProvider, setPrepaidProvider] = useState<PaymentProviderOption>("payos");

  // Load DB-backed delivery zones (Province -> District -> Wards + zone fee)
  useEffect(() => {
    let active = true;
    fetch("/api/locations", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const fetchedZones = Array.isArray(data.zones) ? (data.zones as DeliveryZoneRecord[]) : [];
        if (fetchedZones.length > 0) {
          setDeliveryZones(fetchedZones);
          const firstProv = fetchedZones[0]!.province;
          const hasCurrentProv = fetchedZones.some((z) => z.province === selectedProvince);
          const nextProv = hasCurrentProv ? selectedProvince : firstProv;
          const provDistricts = fetchedZones.filter((z) => z.province === nextProv);
          const hasCurrentDist = provDistricts.some((z) => z.district === selectedDistrict);
          const nextZone = hasCurrentDist
            ? provDistricts.find((z) => z.district === selectedDistrict)!
            : provDistricts[0]!;
          setSelectedProvince(nextProv);
          setSelectedDistrict(nextZone.district);
          if (nextZone.wards.length > 0 && !nextZone.wards.includes(selectedWard)) {
            setSelectedWard(nextZone.wards[0]!);
          }
        }
        if (typeof data.defaultShippingFee === "number") {
          setDefaultShippingFee(data.defaultShippingFee);
        }
        if (typeof data.freeShippingThreshold === "number") {
          setFreeShippingThreshold(data.freeShippingThreshold);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user) {
      setCustomerName((v) => v || user.fullName);
      setCustomerPhone((v) => v || user.phone || "");
      if (user.email && !user.email.endsWith("@phone.huongly.vn")) {
        setCustomerEmail((v) => v || user.email);
      }
      setRecipientName((v) => v || user.fullName);
      setRecipientPhone((v) => v || user.phone || "");
      setStreetDetail((v) => v || user.address || "");
    }
  }, [user]);

  // Keep recipient synchronized when "Tôi là người nhận hoa" is checked
  useEffect(() => {
    if (sameAsBuyer) {
      setRecipientName(customerName);
      setRecipientPhone(customerPhone);
    }
  }, [sameAsBuyer, customerName, customerPhone]);

  const validateAndApplyVoucher = useCallback(
    async (rawCode: string, currentSubtotal: number, silent = false) => {
      const clean = rawCode.trim().toUpperCase();
      if (!clean) return;
      setVoucherInput(clean);
      setCheckingVoucher(true);
      try {
        const res = await fetch("/api/vouchers/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: clean, subtotal: currentSubtotal }),
        });
        const data = await res.json();
        if (!data.valid) {
          setAppliedVoucher(null);
          if (!silent) toast.error(data.message || "Mã ưu đãi không hợp lệ.");
          return;
        }
        setAppliedVoucher({
          code: clean,
          discountAmount: data.discountAmount,
          message: data.message,
        });
        if (!silent) toast.success(data.message);
      } catch {
        if (!silent) toast.error("Chưa kiểm tra được mã ưu đãi.");
      } finally {
        setCheckingVoucher(false);
      }
    },
    [],
  );

  // Auto-apply voucher handed off from CartSheet (?voucher=...)
  useEffect(() => {
    if (initialVoucherCheckedRef.current || subtotal <= 0) return;
    if (typeof window === "undefined") return;
    const paramCode = new URLSearchParams(window.location.search).get("voucher");
    if (paramCode && paramCode.trim()) {
      initialVoucherCheckedRef.current = true;
      void validateAndApplyVoucher(paramCode, subtotal, true);
    }
  }, [subtotal, validateAndApplyVoucher]);

  // 15-minute live countdown timer for prepaid QR
  useEffect(() => {
    if (!paymentSession) return;
    const expiryMs = new Date(paymentSession.expiresAt).getTime();
    const tick = () => {
      const diff = Math.max(0, Math.floor((expiryMs - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [paymentSession]);

  // Generate sharp-edged parchment Digital Invoice + QR PNG via HTML5 <canvas>
  useEffect(() => {
    if (!createdOrder) return;
    let cancelled = false;

    async function renderInvoicePng(order: CreatedOrderSummary) {
      const verifyPayload = `HUONGLY-INVOICE|${order.orderCode}|${order.totalAmount}|${order.customerPhone}|17-NGU-NHAC`;
      const qrData = await QRCode.toDataURL(verifyPayload, {
        width: 220,
        margin: 1,
        color: { dark: "#24402f", light: "#ede4d0" },
      });

      const canvas = document.createElement("canvas");
      const width = 760;
      const height = 980;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#ede4d0";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "#24402f";
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, width - 48, height - 48);
      ctx.strokeStyle = "#a9873f";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(34, 34, width - 68, height - 68);

      ctx.fillStyle = "#24402f";
      ctx.fillRect(34, 34, width - 68, 122);
      ctx.fillStyle = "#a9873f";
      ctx.font = "600 13px sans-serif";
      ctx.fillText("HƯƠNG LY · TIỆM HOA PHỐ CỔ · TỪ 2003", 58, 72);
      ctx.fillStyle = "#ede4d0";
      ctx.font = "600 32px Georgia, serif";
      ctx.fillText("HÓA ĐƠN ĐIỆN TỬ", 58, 114);
      ctx.font = "400 13px sans-serif";
      ctx.fillStyle = "#ede4d0";
      ctx.fillText("17 phố Ngũ Nhạc, Hoàng Mai, Hà Nội · Hotline/Zalo: 0964 851 720", 58, 138);

      let y = 196;
      ctx.fillStyle = "#24402f";
      ctx.font = "600 18px Georgia, serif";
      ctx.fillText(`Mã đơn hoa: ${order.orderCode}`, 58, y);
      ctx.font = "400 14px sans-serif";
      ctx.fillText(
        `Phương thức: ${order.paymentMethod === "cod" ? "Thanh toán khi nhận (COD)" : `Trả trước (${order.paymentMethod.toUpperCase()})`}`,
        410,
        y,
      );

      y += 30;
      ctx.fillText(`Khách đặt: ${order.customerName} (${order.customerPhone})`, 58, y);
      y += 24;
      ctx.fillText(`Người nhận: ${order.recipientName}`, 58, y);
      y += 24;
      ctx.fillText(`Địa chỉ giao: ${order.deliveryAddress.slice(0, 68)}`, 58, y);
      y += 24;
      ctx.fillText(`Lịch giao: ${order.deliveryDate} · Khung giờ ${order.deliverySlot}`, 58, y);

      if (order.orderNotes) {
        y += 26;
        ctx.fillStyle = "#8d6b23";
        ctx.fillText(`Ghi chú thợ hoa: ${order.orderNotes.slice(0, 70)}`, 58, y);
        ctx.fillStyle = "#24402f";
      }

      y += 28;
      ctx.strokeStyle = "#a9873f";
      ctx.beginPath();
      ctx.moveTo(58, y);
      ctx.lineTo(width - 58, y);
      ctx.stroke();

      y += 30;
      ctx.font = "600 14px sans-serif";
      ctx.fillText("TÁC PHẨM HOA", 58, y);
      ctx.fillText("SL", 480, y);
      ctx.fillText("THÀNH TIỀN", 580, y);

      ctx.font = "400 14px sans-serif";
      for (const item of order.items.slice(0, 6)) {
        y += 30;
        ctx.fillText(item.productName.slice(0, 42), 58, y);
        ctx.fillText(`x${item.quantity}`, 484, y);
        ctx.fillText(formatVnd(item.unitPrice * item.quantity), 580, y);
      }

      y += 30;
      ctx.strokeStyle = "#a9873f";
      ctx.beginPath();
      ctx.moveTo(58, y);
      ctx.lineTo(width - 58, y);
      ctx.stroke();

      y += 34;
      ctx.font = "400 15px sans-serif";
      ctx.fillText(`Tạm tính: ${formatVnd(order.subtotal)}`, 58, y);
      y += 26;
      ctx.fillText(`Phí giao hỏa tốc: ${formatVnd(order.shippingFee)}`, 58, y);
      if (order.discountAmount > 0) {
        y += 26;
        ctx.fillStyle = "#8f2f29";
        ctx.fillText(`Giảm giá Voucher: -${formatVnd(order.discountAmount)}`, 58, y);
        ctx.fillStyle = "#24402f";
      }
      y += 36;
      ctx.font = "700 24px Georgia, serif";
      ctx.fillText(`TỔNG THANH TOÁN: ${formatVnd(order.totalAmount)}`, 58, y);

      const qrImg = new Image();
      qrImg.onload = () => {
        if (cancelled) return;
        ctx.drawImage(qrImg, width - 230, height - 245, 165, 165);
        ctx.font = "400 12px sans-serif";
        ctx.fillStyle = "#24402f";
        ctx.fillText("Quét mã kiểm tra hóa đơn", width - 224, height - 62);
        ctx.fillText("Cảm ơn quý khách đã tin chọn Hương Ly Phố Cổ.", 58, height - 62);
        setInvoicePngUrl(canvas.toDataURL("image/png"));
      };
      qrImg.src = qrData;
    }

    void renderInvoicePng(createdOrder);
    return () => {
      cancelled = true;
    };
  }, [createdOrder]);

  const provinces = useMemo(
    () => Array.from(new Set(deliveryZones.map((z) => z.province))),
    [deliveryZones],
  );

  const provinceZones = useMemo(
    () => deliveryZones.filter((z) => z.province === selectedProvince),
    [deliveryZones, selectedProvince],
  );

  const activeZone = useMemo(
    () => provinceZones.find((z) => z.district === selectedDistrict) ?? provinceZones[0] ?? null,
    [provinceZones, selectedDistrict],
  );

  const wardOptions = activeZone?.wards ?? [];
  const resolvedWard = selectedWard === CUSTOM_WARD_VALUE ? customWard.trim() : selectedWard.trim();
  const composedDeliveryAddress = [
    streetDetail.trim(),
    resolvedWard,
    activeZone?.district || selectedDistrict,
    selectedProvince,
  ]
    .filter(Boolean)
    .join(", ");

  const zoneShippingBase =
    activeZone?.shippingFeeOverride !== null && activeZone?.shippingFeeOverride !== undefined
      ? activeZone.shippingFeeOverride
      : defaultShippingFee;

  const shippingFee =
    deliveryType === "nhận tại tiệm" ? 0 : subtotal >= freeShippingThreshold ? 0 : zoneShippingBase;
  const discountAmount = appliedVoucher?.discountAmount ?? 0;
  const finalTotal = Math.max(0, subtotal + shippingFee - discountAmount);

  function handleProvinceChange(nextProvince: string) {
    setSelectedProvince(nextProvince);
    const matching = deliveryZones.filter((z) => z.province === nextProvince);
    const firstDist = matching[0];
    if (firstDist) {
      setSelectedDistrict(firstDist.district);
      setSelectedWard(firstDist.wards[0] ?? CUSTOM_WARD_VALUE);
      setCustomWard("");
    }
  }

  function handleDistrictChange(nextDistrict: string) {
    setSelectedDistrict(nextDistrict);
    const zone = provinceZones.find((z) => z.district === nextDistrict);
    if (zone) {
      setSelectedWard(zone.wards[0] ?? CUSTOM_WARD_VALUE);
      setCustomWard("");
    }
  }

  function handleValidateVoucher() {
    void validateAndApplyVoucher(voucherInput, subtotal);
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!lines.length || submitting) return;
    if (deliveryType === "hỏa tốc" && !streetDetail.trim()) {
      toast.error("Vui lòng nhập số nhà, ngõ/ngách hoặc tên phố.");
      return;
    }
    if (deliveryType === "hỏa tốc" && selectedWard === CUSTOM_WARD_VALUE && !customWard.trim()) {
      toast.error("Vui lòng nhập tên Phường / Xã.");
      return;
    }

    setSubmitting(true);
    const chosenMethod = payMode === "cod" ? "cod" : prepaidProvider;
    const resolvedRecipientName = sameAsBuyer ? customerName : recipientName;
    const resolvedRecipientPhone = sameAsBuyer ? customerPhone : recipientPhone;

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail: customerEmail.trim() || user?.email,
          recipientName: resolvedRecipientName,
          recipientPhone: resolvedRecipientPhone,
          deliveryAddress:
            deliveryType === "nhận tại tiệm"
              ? "Nhận trực tiếp tại 17 phố Ngũ Nhạc, Hoàng Mai, Hà Nội"
              : composedDeliveryAddress,
          ...(deliveryType === "hỏa tốc"
            ? {
                deliveryProvince: selectedProvince,
                deliveryDistrict: activeZone?.district || selectedDistrict,
              }
            : {}),
          deliveryDate,
          deliverySlot,
          deliveryType,
          cardMessage,
          orderNotes,
          voucherCode: appliedVoucher?.code,
          paymentMethod: chosenMethod,
          items: lines.map(({ product, qty }) => ({
            productId: product.id,
            productName: product.name,
            unitPrice: product.price,
            quantity: qty,
            productImage: product.image,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Chưa đặt được đơn hoa.");
        return;
      }

      const ord = data.order as OrderRecord;
      setCreatedOrderRecord(ord);
      setCreatedOrder({
        orderCode: ord.orderCode,
        customerName: ord.customerName,
        customerPhone: ord.customerPhone,
        recipientName: ord.recipientName,
        deliveryAddress: ord.deliveryAddress,
        deliveryDate: ord.deliveryDate,
        deliverySlot: ord.deliverySlot,
        paymentMethod: ord.paymentMethod,
        subtotal: ord.subtotal,
        shippingFee: ord.shippingFee,
        discountAmount: ord.discountAmount,
        totalAmount: ord.totalAmount,
        orderNotes: ord.orderNotes,
        items: ord.items,
      });

      if (payMode === "prepaid") {
        const payRes = await fetch("/api/payment/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderCode: ord.orderCode,
            amount: ord.totalAmount,
            customerName: ord.customerName,
            provider: prepaidProvider,
          }),
        });
        if (payRes.ok) {
          const payData = await payRes.json();
          setPaymentSession(payData.payment);
        }
      }

      clear();
      toast.success(`Đã tiếp nhận đơn hoa ${ord.orderCode}`);
    } catch {
      toast.error("Kết nối tạm gián đoạn, vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
    const secs = String(secondsLeft % 60).padStart(2, "0");

    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
        <div className="border border-[#a9873f]/60 bg-[#ede4d0] p-4 text-[#24402f] sm:p-8 rounded-none">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#a9873f]/35 pb-5 sm:gap-4">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#a9873f]">
                Hương Ly · Xác Nhận Đơn Hoa
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-4xl">
                Đơn hoa {createdOrder.orderCode} đã được ghi nhận
              </h1>
            </div>
            <span className="inline-flex items-center gap-1.5 border border-[#24402f] bg-[#24402f] px-3 py-1.5 text-xs text-[#ede4d0] rounded-none">
              <CheckCircle2 size={14} /> Thành công
            </span>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2 md:gap-8">
            {/* Left: Payment QR if prepaid OR Digital Receipt preview */}
            <div className="border border-[#a9873f]/45 bg-[#f6f1e4] p-4 sm:p-5 rounded-none">
              {paymentSession ? (
                <div className="text-center">
                  <p className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#24402f]">
                    <QrCode size={15} className="text-[#a9873f]" />
                    Quét QR Thanh Toán ({paymentSession.providerLabel})
                  </p>
                  <div className="my-4 inline-block border border-[#24402f]/30 bg-[#ede4d0] p-2.5 sm:p-3 rounded-none">
                    <img
                      src={paymentSession.qrDataUrl}
                      alt={`Mã QR thanh toán đơn ${createdOrder.orderCode}`}
                      className="h-44 w-44 object-contain sm:h-52 sm:w-52 rounded-none"
                    />
                  </div>
                  <div className="space-y-1.5 text-left text-xs text-[#24402f]">
                    <p className="flex justify-between border-b border-[#a9873f]/25 pb-1">
                      <span>Số tiền cần chuyển:</span>
                      <strong className="text-sm tabular-nums text-[#8f2f29]">
                        {formatVnd(createdOrder.totalAmount)}
                      </strong>
                    </p>
                    <p className="flex justify-between border-b border-[#a9873f]/25 pb-1">
                      <span>Ngân hàng:</span>
                      <strong>{paymentSession.bankName}</strong>
                    </p>
                    <p className="flex justify-between border-b border-[#a9873f]/25 pb-1">
                      <span>Số tài khoản:</span>
                      <strong className="tabular-nums">{paymentSession.bankAccountNo}</strong>
                    </p>
                    <p className="flex justify-between border-b border-[#a9873f]/25 pb-1">
                      <span>Chủ tài khoản:</span>
                      <strong>{paymentSession.bankAccountName}</strong>
                    </p>
                    <p className="flex justify-between">
                      <span>Nội dung CK:</span>
                      <strong className="text-[#8f2f29]">{paymentSession.transferNote}</strong>
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-center gap-2 border border-[#a9873f]/50 bg-[#e3d8c1] py-2 text-xs font-medium text-[#24402f] rounded-none tabular-nums">
                    <Clock size={14} className="text-[#8f2f29]" />
                    Mã QR giữ hiệu lực trong:{" "}
                    <strong>
                      {mins}:{secs}
                    </strong>
                  </div>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#24402f]">
                    Hóa Đơn Điện Tử Trả Sau (COD)
                  </p>
                  <p className="mt-1 text-xs text-[#24402f]/75">
                    Quý khách thanh toán tiền mặt hoặc quét mã trực tiếp cho shipper khi nhận bó hoa
                    tươi.
                  </p>
                  <div className="mt-4 space-y-2 border-t border-[#a9873f]/25 pt-3 text-xs">
                    <div className="flex justify-between">
                      <span>Tổng tiền cần thanh toán:</span>
                      <strong className="text-base tabular-nums text-[#24402f]">
                        {formatVnd(createdOrder.totalAmount)}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Giao tới:</span>
                      <span className="text-right">{createdOrder.deliveryAddress}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Khung giờ giao:</span>
                      <span>
                        {createdOrder.deliveryDate} ({createdOrder.deliverySlot})
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Live Tracking CTA + Downloadable Digital Invoice PNG */}
            <div className="flex flex-col justify-between space-y-4">
              <div>
                <h2 className="font-display text-2xl text-[#24402f]">
                  Chi tiết đơn &amp; Hóa đơn PNG
                </h2>
                <p className="mt-1 text-xs text-[#24402f]/75">
                  Lưu ảnh hóa đơn điện tử có mã QR xác thực về máy hoặc theo dõi hành trình bó hoa
                  trực tiếp theo thời gian thực.
                </p>
                {invoicePngUrl && (
                  <div className="mt-3 border border-[#a9873f]/45 bg-[#e3d8c1] p-2 rounded-none">
                    <img
                      src={invoicePngUrl}
                      alt={`Hóa đơn điện tử ${createdOrder.orderCode}`}
                      className="max-h-56 w-full object-contain rounded-none"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <Link
                  href={`/tracuu/${encodeURIComponent(createdOrder.orderCode)}`}
                  className="flex h-11 w-full items-center justify-center gap-2 border border-[#a9873f] bg-[#a9873f] text-xs font-semibold uppercase tracking-wider text-[#182c20] transition hover:bg-[#f6d38b] rounded-none"
                >
                  <MapPin size={15} /> Theo dõi hành trình đơn hoa <ArrowRight size={14} />
                </Link>
                {createdOrderRecord && (
                  <button
                    type="button"
                    onClick={() => setShowInvoiceModal(true)}
                    className="flex h-11 w-full items-center justify-center gap-2 border border-[#a9873f] bg-[#f6f1e4] text-xs font-semibold uppercase tracking-wider text-[#24402f] transition hover:bg-[#e3d8c1] rounded-none"
                  >
                    <Printer size={15} /> Xem &amp; In Hóa Đơn Phố Cổ (1 trang A4)
                  </button>
                )}
                {invoicePngUrl && (
                  <a
                    href={invoicePngUrl}
                    download={`HoaDon-HuongLy-${createdOrder.orderCode}.png`}
                    className="flex h-11 w-full items-center justify-center gap-2 border border-[#24402f] bg-[#24402f] text-xs font-medium uppercase tracking-wider text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
                  >
                    <Download size={15} /> Tải ảnh hóa đơn về máy (PNG)
                  </a>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/taikhoan?tab=orders"
                    className="flex h-10 items-center justify-center border border-[#24402f]/40 text-xs uppercase tracking-wider text-[#24402f] transition hover:bg-[#24402f]/10 rounded-none"
                  >
                    Đơn hàng của tôi
                  </Link>
                  <Link
                    href="/cuahang"
                    className="flex h-10 items-center justify-center border border-[#24402f]/40 text-xs uppercase tracking-wider text-[#24402f] transition hover:bg-[#24402f]/10 rounded-none"
                  >
                    Tiếp tục chọn hoa
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
        {showInvoiceModal && createdOrderRecord && (
          <InvoiceDocument order={createdOrderRecord} onClose={() => setShowInvoiceModal(false)} />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="border-b border-[#a9873f]/35 pb-5">
        <p className="text-[11px] uppercase tracking-[0.22em] text-[#a9873f]">
          Hương Ly · 17 Phố Ngũ Nhạc, Hà Nội
        </p>
        <h1 className="mt-1 font-display text-4xl sm:text-5xl">
          Thanh toán &amp; Gửi yêu cầu thợ hoa
        </h1>
      </div>

      {lines.length === 0 ? (
        <p className="mt-8 text-muted-foreground">
          Giỏ hoa đang trống.{" "}
          <Link href="/cuahang" className="text-primary underline">
            Chọn hoa
          </Link>
        </p>
      ) : (
        <form onSubmit={submit} className="mt-10 grid gap-8 lg:grid-cols-[1.45fr_1fr]">
          <div className="space-y-6">
            {/* Card 01: Customer Info */}
            <fieldset className="border border-[#a9873f]/50 bg-[#f6f1e4] p-6 text-[#24402f] sm:p-7 rounded-none">
              <div className="mb-5 flex items-center gap-3 border-b border-[#a9873f]/30 pb-3.5">
                <span className="grid h-7 w-7 place-items-center bg-[#24402f] font-mono text-xs font-semibold text-[#ede4d0] rounded-none">
                  01
                </span>
                <legend className="font-display text-2xl sm:text-3xl">
                  Thông Tin Người Đặt Hoa
                </legend>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Họ và tên *"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh Hằng"
                />
                <Field
                  label="Số điện thoại *"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0912 345 678"
                />
                <div className="sm:col-span-2">
                  <Field
                    label="Email (Nhận hóa đơn & mã tra cứu hành trình)"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="email@example.com (không bắt buộc)"
                  />
                </div>
              </div>
            </fieldset>

            {/* Card 02: Recipient, Address & Message */}
            <fieldset className="border border-[#a9873f]/50 bg-[#f6f1e4] p-6 text-[#24402f] sm:p-7 rounded-none">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#a9873f]/30 pb-3.5">
                <div className="flex items-center gap-3">
                  <span className="grid h-7 w-7 place-items-center bg-[#24402f] font-mono text-xs font-semibold text-[#ede4d0] rounded-none">
                    02
                  </span>
                  <legend className="font-display text-2xl sm:text-3xl">
                    Người Nhận, Địa Chỉ &amp; Lời Nhắn Thiệp
                  </legend>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 border border-[#a9873f]/55 bg-[#ede4d0] px-3 py-1.5 text-xs font-medium text-[#24402f] rounded-none">
                  <input
                    type="checkbox"
                    checked={sameAsBuyer}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSameAsBuyer(checked);
                      if (checked) {
                        setRecipientName(customerName);
                        setRecipientPhone(customerPhone);
                      }
                    }}
                    className="h-4 w-4 accent-[#24402f] rounded-none"
                  />
                  <span>Tôi là người nhận hoa</span>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(["hỏa tốc", "nhận tại tiệm"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDeliveryType(type)}
                      className={`rounded-none border p-3.5 text-left text-sm transition ${
                        deliveryType === type
                          ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                          : "border-[#a9873f]/45 bg-[#ede4d0]/40 text-[#24402f] hover:border-[#24402f]"
                      }`}
                    >
                      <span className="block font-medium">
                        {type === "hỏa tốc"
                          ? "Giao hỏa tốc nội thành 2h"
                          : "Nhận trực tiếp tại 17 Ngũ Nhạc"}
                      </span>
                      <span className="mt-0.5 block text-[11px] opacity-75">
                        {type === "hỏa tốc"
                          ? "Shipper riêng giữ tươi & giao tận tay"
                          : "Miễn phí vận chuyển · Gói sẵn đúng giờ hẹn"}
                      </span>
                    </button>
                  ))}
                </div>

                <Field
                  label="Tên người nhận *"
                  required
                  value={recipientName}
                  onChange={(e) => {
                    if (sameAsBuyer) setSameAsBuyer(false);
                    setRecipientName(e.target.value);
                  }}
                />
                <Field
                  label="SĐT người nhận *"
                  type="tel"
                  required
                  value={recipientPhone}
                  onChange={(e) => {
                    if (sameAsBuyer) setSameAsBuyer(false);
                    setRecipientPhone(e.target.value);
                  }}
                />
                {deliveryType === "hỏa tốc" && (
                  <div className="space-y-3 sm:col-span-2">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-sm">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-[#24402f]/75">
                          Tỉnh / Thành phố *
                        </span>
                        <select
                          value={selectedProvince}
                          onChange={(e) => handleProvinceChange(e.target.value)}
                          className="mt-1.5 h-11 w-full rounded-none border border-[#a9873f]/50 bg-[#ede4d0]/45 px-3 text-sm text-[#24402f] outline-none focus:border-[#24402f]"
                        >
                          {provinces.map((prov) => (
                            <option key={prov} value={prov}>
                              {prov}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-sm">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-[#24402f]/75">
                          Quận / Huyện *
                        </span>
                        <select
                          value={activeZone?.district || selectedDistrict}
                          onChange={(e) => handleDistrictChange(e.target.value)}
                          className="mt-1.5 h-11 w-full rounded-none border border-[#a9873f]/50 bg-[#ede4d0]/45 px-3 text-sm text-[#24402f] outline-none focus:border-[#24402f]"
                        >
                          {provinceZones.map((zone) => (
                            <option key={zone.id} value={zone.district}>
                              {zone.district}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-sm">
                        <span className="text-[11px] font-medium uppercase tracking-wider text-[#24402f]/75">
                          Phường / Xã *
                        </span>
                        <select
                          value={selectedWard}
                          onChange={(e) => setSelectedWard(e.target.value)}
                          className="mt-1.5 h-11 w-full rounded-none border border-[#a9873f]/50 bg-[#ede4d0]/45 px-3 text-sm text-[#24402f] outline-none focus:border-[#24402f]"
                        >
                          {wardOptions.map((ward) => (
                            <option key={ward} value={ward}>
                              {ward}
                            </option>
                          ))}
                          <option value={CUSTOM_WARD_VALUE}>Khác (tự nhập)...</option>
                        </select>
                      </label>
                    </div>

                    {selectedWard === CUSTOM_WARD_VALUE && (
                      <Field
                        label="Tên Phường / Xã / Thị trấn *"
                        required
                        value={customWard}
                        onChange={(e) => setCustomWard(e.target.value)}
                        placeholder="Ví dụ: Phường Hoàng Liệt"
                      />
                    )}

                    <Field
                      label="Số nhà, ngõ/ngách, tên phố *"
                      required
                      value={streetDetail}
                      onChange={(e) => setStreetDetail(e.target.value)}
                      placeholder="Ví dụ: Số 17, ngõ 88 phố Ngũ Nhạc"
                    />

                    <p className="border-l-2 border-[#a9873f] bg-[#ede4d0]/60 px-3 py-1.5 text-[11px] text-[#24402f]/85">
                      <strong>Địa chỉ giao dự kiến:</strong>{" "}
                      {composedDeliveryAddress || "Chưa nhập số nhà"} ·{" "}
                      <span className="font-medium text-[#24402f]">
                        Phí khu vực: {shippingFee === 0 ? "Miễn phí" : formatVnd(shippingFee)}
                      </span>
                    </p>
                  </div>
                )}
                <Field
                  label="Ngày giao *"
                  type="date"
                  required
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
                <label className="block text-sm">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#24402f]/75">
                    Khung giờ nhận hoa
                  </span>
                  <select
                    value={deliverySlot}
                    onChange={(e) => setDeliverySlot(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-none border border-[#a9873f]/50 bg-[#ede4d0]/45 px-3 text-sm text-[#24402f] outline-none focus:border-[#24402f]"
                  >
                    <option>8h – 11h</option>
                    <option>11h – 14h</option>
                    <option>14h – 17h</option>
                    <option>17h – 20h</option>
                  </select>
                </label>

                <label className="block text-sm sm:col-span-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#24402f]/75">
                    Lời nhắn trên thiệp viết tay
                  </span>
                  <textarea
                    rows={2}
                    value={cardMessage}
                    onChange={(e) => setCardMessage(e.target.value)}
                    className="mt-1.5 w-full rounded-none border border-[#a9873f]/50 bg-[#ede4d0]/45 p-3 font-script text-xl text-[#24402f] outline-none placeholder:text-[#24402f]/40 focus:border-[#24402f]"
                    placeholder="Gửi người mình thương..."
                  />
                </label>

                <label className="block text-sm sm:col-span-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-[#24402f]/75">
                    Ghi chú kỹ thuật cho thợ hoa (chọn độ nở nụ, giấy gói, giờ gọi trước...)
                  </span>
                  <textarea
                    rows={3}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    className="mt-1.5 w-full rounded-none border border-[#a9873f]/50 bg-[#ede4d0]/45 p-3 text-sm text-[#24402f] outline-none placeholder:text-[#24402f]/45 focus:border-[#24402f]"
                    placeholder="Ví dụ: Chọn nụ hồng hé vừa, gói giấy báo xưa dây gai mộc, chụp ảnh thành phẩm qua Zalo trước khi shipper xuất phát..."
                  />
                </label>
              </div>
            </fieldset>

            {/* Card 03: Payment Method */}
            <fieldset className="border border-[#a9873f]/50 bg-[#f6f1e4] p-6 text-[#24402f] sm:p-7 rounded-none">
              <div className="mb-5 flex items-center gap-3 border-b border-[#a9873f]/30 pb-3.5">
                <span className="grid h-7 w-7 place-items-center bg-[#24402f] font-mono text-xs font-semibold text-[#ede4d0] rounded-none">
                  03
                </span>
                <legend className="font-display text-2xl sm:text-3xl">
                  Phương Thức Thanh Toán
                </legend>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPayMode("prepaid")}
                  className={`rounded-none border p-4 text-left text-sm transition ${
                    payMode === "prepaid"
                      ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                      : "border-[#a9873f]/45 bg-[#ede4d0]/40 text-[#24402f] hover:border-[#24402f]"
                  }`}
                >
                  <span className="block font-medium">Trả trước qua QR Ngân Hàng / Ví</span>
                  <span className="mt-1 block text-xs opacity-75">
                    Quét QR tự động (PayOS, VietQR, SePay, MoMo, VNPay)
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPayMode("cod")}
                  className={`rounded-none border p-4 text-left text-sm transition ${
                    payMode === "cod"
                      ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                      : "border-[#a9873f]/45 bg-[#ede4d0]/40 text-[#24402f] hover:border-[#24402f]"
                  }`}
                >
                  <span className="block font-medium">Trả sau khi nhận hoa (COD)</span>
                  <span className="mt-1 block text-xs opacity-75">
                    Xuất Hóa đơn điện tử PNG &amp; mã QR xác thực đơn hàng
                  </span>
                </button>
              </div>

              {payMode === "prepaid" && (
                <div className="mt-4 border border-[#a9873f]/40 bg-[#ede4d0]/60 p-4 rounded-none">
                  <p className="mb-2.5 text-xs uppercase tracking-wider text-[#24402f]/75">
                    Chọn cổng tạo mã QR thanh toán
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(
                      [
                        ["payos", "PayOS (Mặc định)"],
                        ["vietqr", "VietQR MB Bank"],
                        ["sepay", "SePay Đối Soát"],
                        ["vnpay", "VNPAY QR / Thẻ"],
                        ["momo", "Ví MoMo"],
                      ] as const
                    ).map(([code, label]) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setPrepaidProvider(code)}
                        className={`rounded-none border px-3 py-2 text-left text-xs transition ${
                          prepaidProvider === code
                            ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                            : "border-[#a9873f]/45 bg-[#f6f1e4] text-[#24402f] hover:border-[#24402f]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </fieldset>
          </div>

          <aside className="h-fit rounded-none border border-[#a9873f]/55 bg-[#ede4d0] p-6 text-[#24402f] lg:sticky lg:top-28">
            <h2 className="font-display text-3xl">Đơn hoa của bạn ({lines.length})</h2>
            <div className="mt-4 space-y-3">
              {lines.map(({ product, qty }) => (
                <div key={product.id} className="flex items-center gap-3 text-sm">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="h-14 w-14 border border-[#a9873f]/30 bg-[#f6f1e4] object-contain p-1 rounded-none"
                  />
                  <span className="flex-1">
                    {product.name} × {qty}
                  </span>
                  <span className="tabular-nums font-medium">{formatVnd(product.price * qty)}</span>
                </div>
              ))}
            </div>

            {/* Voucher Input + Quick Chips */}
            <div className="mt-5 border-t border-[#a9873f]/35 pt-4">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs uppercase tracking-wider">
                <Tag size={13} className="text-[#a9873f]" /> Mã ưu đãi Phố Cổ
              </label>
              <div className="flex gap-2">
                <input
                  value={voucherInput}
                  onChange={(e) => setVoucherInput(e.target.value)}
                  placeholder="Nhập mã voucher..."
                  className="h-10 flex-1 rounded-none border border-[#a9873f]/50 bg-[#f6f1e4] px-3 text-xs uppercase outline-none focus:border-[#24402f]"
                />
                <button
                  type="button"
                  disabled={checkingVoucher}
                  onClick={handleValidateVoucher}
                  className="h-10 border border-[#24402f] bg-[#24402f] px-4 text-xs font-medium uppercase tracking-wider text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
                >
                  {checkingVoucher ? "..." : "Áp dụng"}
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#24402f]/70">Mã có sẵn:</span>
                {QUICK_VOUCHERS.map((v) => (
                  <button
                    key={v.code}
                    type="button"
                    disabled={checkingVoucher}
                    onClick={() => void validateAndApplyVoucher(v.code, subtotal)}
                    className={`border px-2 py-1 text-[11px] font-medium transition rounded-none ${
                      appliedVoucher?.code === v.code
                        ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                        : "border-[#a9873f]/55 bg-[#f6f1e4] text-[#24402f] hover:border-[#24402f]"
                    }`}
                  >
                    {v.code} ({v.hint})
                  </button>
                ))}
              </div>
              {appliedVoucher && (
                <p className="mt-1.5 text-xs font-medium text-[#24402f]">
                  {appliedVoucher.message}
                </p>
              )}
            </div>

            <div className="mt-5 space-y-2 border-t border-[#a9873f]/35 pt-4 text-sm">
              <div className="flex justify-between">
                <span>Tạm tính</span>
                <span className="tabular-nums">{formatVnd(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Phí giao nội thành</span>
                <span className="tabular-nums">
                  {shippingFee === 0 ? "Miễn phí" : formatVnd(shippingFee)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#8f2f29]">
                  <span>Giảm giá ({appliedVoucher?.code})</span>
                  <span className="tabular-nums">-{formatVnd(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#a9873f]/30 pt-2 font-display text-2xl">
                <span>Tổng thanh toán</span>
                <span className="tabular-nums">{formatVnd(finalTotal)}</span>
              </div>
            </div>
            <button
              disabled={submitting}
              className="mt-6 h-12 w-full rounded-none bg-[#24402f] text-sm font-medium uppercase tracking-wider text-[#ede4d0] transition hover:bg-[#1a3023] disabled:opacity-50"
            >
              {submitting
                ? "Đang khởi tạo đơn hoa..."
                : payMode === "prepaid"
                  ? `Đặt hoa & Lấy QR · ${formatVnd(finalTotal)}`
                  : `Xác nhận đặt hoa · ${formatVnd(finalTotal)}`}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] opacity-75">
              <ShieldCheck size={13} /> Đổi hoa miễn phí nếu héo trong 24 giờ
            </p>
          </aside>
        </form>
      )}
    </div>
  );
}
