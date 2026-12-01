"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Minus, Plus, Tag, X } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCart } from "@/lib/cart";
import { formatVnd } from "@/lib/data";

const QUICK_VOUCHERS = [
  { code: "PHOCO10", hint: "-10%" },
  { code: "HUONGLY50K", hint: "-50.000đ" },
] as const;

export function CartSheet() {
  const { lines, open, setOpen, setQty, subtotal } = useCart();
  const [voucherCode, setVoucherCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [voucherError, setVoucherError] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discountAmount: number;
    message: string;
  } | null>(null);

  const appliedCode = appliedVoucher?.code ?? "";

  useEffect(() => {
    if (!appliedCode) return;
    if (subtotal <= 0) {
      setAppliedVoucher(null);
      setVoucherError("");
      return;
    }

    let cancelled = false;
    fetch("/api/vouchers/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: appliedCode, subtotal }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.valid) {
          setAppliedVoucher(null);
          setVoucherError(data.message || "Mã ưu đãi không còn đủ điều kiện áp dụng.");
          return;
        }
        setVoucherError("");
        setAppliedVoucher({
          code: appliedCode,
          discountAmount: Number(data.discountAmount ?? 0),
          message: data.message || `Đã áp dụng mã ${appliedCode}`,
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [appliedCode, subtotal]);

  async function applyVoucher(rawCode: string) {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) {
      setVoucherError("Vui lòng nhập mã ưu đãi trước khi bấm áp dụng.");
      toast.error("Vui lòng nhập mã ưu đãi trước khi bấm áp dụng.");
      return;
    }
    if (subtotal <= 0) return;

    const wasAlreadyApplied = appliedVoucher?.code === clean;
    setVoucherCode(clean);
    setChecking(true);
    setVoucherError("");
    try {
      const res = await fetch("/api/vouchers/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, subtotal }),
      });
      const data = await res.json();
      if (!data.valid) {
        setAppliedVoucher(null);
        const errMsg = data.message || "Mã ưu đãi chưa hợp lệ.";
        setVoucherError(errMsg);
        toast.error(errMsg);
        return;
      }
      const nextVoucher = {
        code: clean,
        discountAmount: Number(data.discountAmount ?? 0),
        message: data.message || `Đã áp dụng mã ${clean}`,
      };
      setAppliedVoucher(nextVoucher);
      toast.success(
        wasAlreadyApplied
          ? `Mã ${clean} đang được áp dụng (${nextVoucher.message})`
          : nextVoucher.message,
      );
    } catch {
      const errMsg = "Chưa kiểm tra được mã ưu đãi.";
      setVoucherError(errMsg);
      toast.error(errMsg);
    } finally {
      setChecking(false);
    }
  }

  const discount = appliedVoucher ? Math.min(subtotal, appliedVoucher.discountAmount) : 0;
  const estimatedTotal = Math.max(0, subtotal - discount);
  const checkoutHref = appliedVoucher
    ? `/thanh-toan?voucher=${encodeURIComponent(appliedVoucher.code)}`
    : "/thanh-toan";

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="flex w-full flex-col border-border bg-popover sm:max-w-md rounded-none">
        <SheetHeader>
          <SheetTitle className="font-display text-3xl font-medium">Giỏ hoa của bạn</SheetTitle>
        </SheetHeader>
        <div className="flex-1 space-y-4 overflow-y-auto py-4">
          {lines.length === 0 && (
            <p className="text-muted-foreground">Giỏ còn trống — chọn một bó hoa nhé.</p>
          )}
          {lines.map(({ product, qty }) => (
            <div key={product.id} className="flex gap-4 border-b border-border pb-4">
              <div className="h-20 w-20 shrink-0 rounded-none bg-muted p-1">
                <img
                  src={product.image}
                  alt={product.name}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="flex-1">
                <p className="font-display text-lg leading-tight">{product.name}</p>
                <p className="text-sm text-primary">{formatVnd(product.price)}</p>
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Bớt"
                    onClick={() => setQty(product.id, qty - 1)}
                    className="grid h-7 w-7 place-items-center rounded-none border border-border"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-5 text-center text-sm tabular-nums">{qty}</span>
                  <button
                    type="button"
                    aria-label="Thêm"
                    onClick={() => setQty(product.id, qty + 1)}
                    className="grid h-7 w-7 place-items-center rounded-none border border-border"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-border pt-4">
          {lines.length > 0 && (
            <div className="mb-4 space-y-2.5 border border-[#a9873f]/40 bg-card/60 p-3 rounded-none">
              <p className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                <Tag size={12} className="text-[#a9873f]" /> Mã ưu đãi Phố Cổ
              </p>
              <div className="flex gap-2">
                <input
                  value={voucherCode}
                  onChange={(e) => {
                    setVoucherCode(e.target.value);
                    if (voucherError) setVoucherError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void applyVoucher(voucherCode);
                    }
                  }}
                  placeholder="Nhập mã (VD: PHOCO10)"
                  className="h-9 flex-1 rounded-none border border-border bg-transparent px-2.5 text-xs uppercase outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={checking || !voucherCode.trim()}
                  onClick={() => void applyVoucher(voucherCode)}
                  className="h-9 rounded-none border border-primary bg-primary px-3 text-[11px] font-medium uppercase tracking-wider text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
                >
                  {checking ? "..." : "Áp dụng"}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground">Mã gợi ý:</span>
                {QUICK_VOUCHERS.map((v) => {
                  const isActive = appliedVoucher?.code === v.code;
                  return (
                    <button
                      key={v.code}
                      type="button"
                      disabled={checking}
                      onClick={() => void applyVoucher(v.code)}
                      className={`border px-2 py-0.5 text-[10px] font-medium transition rounded-none ${
                        isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-[#a9873f]/50 bg-background/60 text-foreground hover:border-primary hover:bg-primary hover:text-primary-foreground"
                      }`}
                    >
                      {v.code} ({v.hint})
                    </button>
                  );
                })}
              </div>
              {appliedVoucher && (
                <div className="flex items-center justify-between gap-2 border border-emerald-500/45 bg-emerald-950/55 px-2.5 py-2 text-[11px] text-emerald-200 rounded-none">
                  <span className="flex items-center gap-1.5 leading-snug">
                    <CheckCircle2 size={13} className="shrink-0 text-emerald-400" />
                    <span>
                      <strong className="font-semibold text-emerald-100">
                        {appliedVoucher.code}
                      </strong>{" "}
                      — {appliedVoucher.message}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label="Gỡ mã ưu đãi"
                    onClick={() => {
                      setAppliedVoucher(null);
                      setVoucherCode("");
                      setVoucherError("");
                      toast.info("Đã gỡ mã ưu đãi.");
                    }}
                    className="inline-flex shrink-0 items-center gap-0.5 border border-emerald-400/35 px-1.5 py-0.5 text-[10px] text-emerald-100 transition hover:bg-emerald-900/60 rounded-none"
                  >
                    <X size={11} /> Gỡ
                  </button>
                </div>
              )}
              {voucherError && <p className="text-[11px] text-[#e5897d]">{voucherError}</p>}
            </div>
          )}

          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Tạm tính</span>
              <span className="tabular-nums">{formatVnd(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#e5897d]">
                <span>Giảm giá ({appliedVoucher?.code})</span>
                <span className="tabular-nums">-{formatVnd(discount)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 font-medium">
              <span>Ước tính</span>
              <span className="tabular-nums text-primary">{formatVnd(estimatedTotal)}</span>
            </div>
          </div>

          <Link
            href={checkoutHref}
            onClick={() => setOpen(false)}
            className={`mt-4 block rounded-none bg-primary py-3 text-center text-sm font-medium text-primary-foreground ${lines.length ? "" : "pointer-events-none opacity-50"}`}
          >
            Đặt hoa
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
