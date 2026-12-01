"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, ShieldCheck, Tag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type {
  ContactMessageRecord,
  CustomRequestRecord,
  FloralBatchRecord,
  InventoryMovementRecord,
  PaymentTransactionRecord,
  ProductRecord,
  VoucherRecord,
} from "@/db/store";
import { formatVnd } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";

const CUSTOM_STATUS_VI: Record<CustomRequestRecord["status"], string> = {
  new: "Mới tiếp nhận",
  quoted: "Đã báo giá",
  confirmed: "Khách đã chốt",
  crafting: "Đang cắm mẫu riêng",
  completed: "Đã giao hoàn tất",
  cancelled: "Đã hủy",
};

// =========================================================================
// MODULE 5: KHO HÀNG & LÔ HOA TƯƠI (Floral Batches, Spoilage & Stock Movements)
// =========================================================================
export function AdminInventoryView({
  products,
  batches,
  movements,
  onReload,
}: {
  products: ProductRecord[];
  batches: FloralBatchRecord[];
  movements: InventoryMovementRecord[];
  onReload: () => Promise<void>;
}) {
  const [batchCode, setBatchCode] = useState(`DL-${new Date().getDate()}11-NEW`);
  const [supplierName, setSupplierName] = useState("Vườn Hoa Langbiang Đà Lạt");
  const [flowerType, setFlowerType] = useState("Hoa hồng Đà Lạt loại A+");
  const [importedQty, setImportedQty] = useState("100");
  const [unitCost, setUnitCost] = useState("15000");
  const [expiresInHours, setExpiresInHours] = useState("72");
  const [saving, setSaving] = useState(false);

  const [spoilTarget, setSpoilTarget] = useState<FloralBatchRecord | null>(null);
  const [spoilQty, setSpoilQty] = useState("5");
  const [spoilNote, setSpoilNote] = useState("Hoa dập cánh ngoài khi bảo quản");

  const [movProductId, setMovProductId] = useState(products[0]?.id || "");
  const [movType, setMovType] = useState<"import" | "export" | "adjustment">("import");
  const [movQty, setMovQty] = useState("10");
  const [movNote, setMovNote] = useState("Nhập bổ sung quầy sáng");

  const expiringSoon = batches.filter(
    (b) => b.remainingQty > 0 && new Date(b.expiresAt).getTime() - Date.now() <= 24 * 3600000,
  );

  async function handleCreateBatch(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_batch",
          batchCode,
          supplierName,
          flowerType,
          importedQty: Number(importedQty),
          unitCost: Number(unitCost),
          expiresInHours: Number(expiresInHours),
        }),
      });
      if (!res.ok) {
        toast.error("Chưa nhập được lô hoa.");
        return;
      }
      toast.success("Đã nhập lô hoa tươi vào kho lạnh.");
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleRecordSpoilage(e: React.FormEvent) {
    e.preventDefault();
    if (!spoilTarget) return;
    const res = await fetch("/api/admin/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "record_spoilage",
        batchId: spoilTarget.id,
        spoilageQty: Number(spoilQty),
        note: spoilNote,
      }),
    });
    if (!res.ok) {
      toast.error("Chưa ghi nhận được hao hụt.");
      return;
    }
    toast.success(`Đã ghi nhận hao hụt lô ${spoilTarget.batchCode}.`);
    setSpoilTarget(null);
    await onReload();
  }

  async function handleStockMovement(e: React.FormEvent) {
    e.preventDefault();
    if (!movProductId) return;
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "stock_movement",
        productId: movProductId,
        type: movType,
        quantity: Number(movQty),
        note: movNote,
      }),
    });
    if (!res.ok) {
      toast.error("Chưa điều chỉnh được tồn kho.");
      return;
    }
    toast.success("Đã cập nhật phiếu nhập/xuất tồn kho.");
    await onReload();
  }

  return (
    <div className="space-y-6">
      {expiringSoon.length > 0 && (
        <div className="border border-[#8f2f29] bg-[#8f2f29]/10 p-4 text-xs text-[#8f2f29] rounded-none">
          <p className="flex items-center gap-2 font-semibold uppercase tracking-wider">
            <AlertTriangle size={15} /> Cảnh Báo Kho Hoa Tươi: {expiringSoon.length} Lô Sắp Hết Hạn
            (&lt; 24 Giờ)
          </p>
          <p className="mt-1">
            Ưu tiên xuất cắm đơn sớm cho:{" "}
            {expiringSoon
              .map((b) => `${b.batchCode} (${b.flowerType}, còn ${b.remainingQty} cành)`)
              .join("; ")}
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateBatch}
          className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 text-xs lg:col-span-5 rounded-none"
        >
          <h2 className="font-display text-2xl text-[#24402f]">Nhập Lô Hoa Tươi Sáng Sớm</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block uppercase text-[#24402f]/70">Mã lô hoa *</label>
              <input
                required
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div>
              <label className="block uppercase text-[#24402f]/70">Nhà cung cấp *</label>
              <input
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block uppercase text-[#24402f]/70">Loại hoa *</label>
              <input
                required
                value={flowerType}
                onChange={(e) => setFlowerType(e.target.value)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div>
              <label className="block uppercase text-[#24402f]/70">Số cành nhập</label>
              <input
                type="number"
                required
                value={importedQty}
                onChange={(e) => setImportedQty(e.target.value)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none tabular-nums"
              />
            </div>
            <div>
              <label className="block uppercase text-[#24402f]/70">Giá nhập / cành</label>
              <CurrencyInput
                required
                value={unitCost}
                onValueChange={(clean) => setUnitCost(clean)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block uppercase text-[#24402f]/70">Độ bền tối đa (giờ)</label>
              <input
                type="number"
                required
                value={expiresInHours}
                onChange={(e) => setExpiresInHours(e.target.value)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none tabular-nums"
              />
            </div>
          </div>
          <Button
            type="submit"
            disabled={saving}
            className="mt-4 w-full bg-[#24402f] text-[#ede4d0] rounded-none"
          >
            {saving ? "Đang nhập..." : "Nhập Lô Hoa Vào Kho"}
          </Button>
        </form>

        <form
          onSubmit={handleStockMovement}
          className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 text-xs lg:col-span-7 rounded-none"
        >
          <h2 className="font-display text-2xl text-[#24402f]">
            Điều Chỉnh Nhập / Xuất Tồn Sản Phẩm
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block uppercase text-[#24402f]/70">Mẫu hoa thành phẩm</label>
              <select
                value={movProductId}
                onChange={(e) => setMovProductId(e.target.value)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Hiện tồn: {p.stock})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block uppercase text-[#24402f]/70">Nghiệp vụ</label>
              <select
                value={movType}
                onChange={(e) => setMovType(e.target.value as "import" | "export" | "adjustment")}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              >
                <option value="import">Nhập thêm (+)</option>
                <option value="export">Xuất kho (-)</option>
                <option value="adjustment">Kiểm kê (+)</option>
              </select>
            </div>
            <div>
              <label className="block uppercase text-[#24402f]/70">Số lượng</label>
              <input
                type="number"
                required
                min={1}
                value={movQty}
                onChange={(e) => setMovQty(e.target.value)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block uppercase text-[#24402f]/70">Lý do / Ghi chú</label>
              <input
                value={movNote}
                onChange={(e) => setMovNote(e.target.value)}
                className="mt-1 h-9 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
          </div>
          <Button type="submit" className="mt-4 bg-[#24402f] text-[#ede4d0] rounded-none">
            Ghi nhận biến động tồn kho
          </Button>
        </form>
      </div>

      {/* Floral Batches Table */}
      <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
        <div className="border-b border-[#24402f]/20 bg-[#e3d8c1] px-4 py-3 font-display text-xl text-[#24402f]">
          Theo Dõi Lô Hoa Tươi & Hạn Bảo Quản ({batches.length})
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#24402f]/20 text-[10px] uppercase">
            <tr>
              <th className="p-3">Mã lô</th>
              <th className="p-3">Loại hoa & Nhà vườn</th>
              <th className="p-3 text-right">Còn lại / Nhập</th>
              <th className="p-3 text-right">Héo / Hủy</th>
              <th className="p-3 text-right">Giá vốn</th>
              <th className="p-3">Hạn tươi</th>
              <th className="p-3 text-right">Hao hụt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a9873f]/20">
            {batches.map((b) => {
              const hoursLeft = Math.round(
                (new Date(b.expiresAt).getTime() - Date.now()) / 3600000,
              );
              return (
                <tr key={b.id}>
                  <td className="p-3 font-mono font-semibold">{b.batchCode}</td>
                  <td className="p-3">
                    <p className="font-medium">{b.flowerType}</p>
                    <p className="text-[11px] text-[#24402f]/70">{b.supplierName}</p>
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    <strong>{b.remainingQty}</strong> / {b.importedQty}
                  </td>
                  <td className="p-3 text-right text-[#8f2f29] tabular-nums">{b.spoilageQty}</td>
                  <td className="p-3 text-right tabular-nums">{formatVnd(b.unitCost)}</td>
                  <td className="p-3">
                    <span
                      className={`inline-block border px-2 py-0.5 text-[10px] uppercase rounded-none ${
                        hoursLeft <= 24
                          ? "border-[#8f2f29] bg-[#8f2f29]/10 text-[#8f2f29]"
                          : "border-[#24402f]/40 text-[#24402f]"
                      }`}
                    >
                      {hoursLeft > 0 ? `Còn ${hoursLeft}h` : "Hết hạn"}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSpoilTarget(b);
                        setSpoilQty("3");
                      }}
                      className="border border-[#8f2f29] px-2.5 py-1 text-[11px] text-[#8f2f29] hover:bg-[#8f2f29] hover:text-[#ede4d0] rounded-none"
                    >
                      Ghi hoa héo
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Inventory Movements Ledger */}
      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
        <h3 className="mb-3 font-display text-xl text-[#24402f]">
          Lịch Sử Xuất Nhập Kho Gần Nhất ({movements.length})
        </h3>
        <div className="space-y-2 text-xs">
          {movements.slice(0, 8).map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[#a9873f]/20 pb-2"
            >
              <div>
                <span className="mr-2 border border-[#24402f]/35 px-1.5 py-0.5 text-[10px] uppercase rounded-none">
                  {m.type}
                </span>
                <strong>SL: {m.quantity}</strong> · {m.note || m.supplier}
              </div>
              <span className="text-[11px] text-[#24402f]/70">
                {m.actorName} · {new Date(m.createdAt).toLocaleString("vi-VN")}
              </span>
            </div>
          ))}
        </div>
      </div>

      {spoilTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <form
            onSubmit={handleRecordSpoilage}
            className="w-full max-w-md space-y-3 border border-[#a9873f] bg-[#ede4d0] p-6 text-xs text-[#24402f] rounded-none"
          >
            <h3 className="font-display text-2xl">Ghi Nhận Hao Hụt · {spoilTarget.batchCode}</h3>
            <div>
              <label className="block uppercase">Số cành hoa héo / dập *</label>
              <input
                type="number"
                min={1}
                max={spoilTarget.remainingQty}
                required
                value={spoilQty}
                onChange={(e) => setSpoilQty(e.target.value)}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div>
              <label className="block uppercase">Ghi chú nguyên nhân</label>
              <input
                value={spoilNote}
                onChange={(e) => setSpoilNote(e.target.value)}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSpoilTarget(null)}
                className="rounded-none"
              >
                Hủy
              </Button>
              <Button type="submit" className="bg-[#8f2f29] text-[#ede4d0] rounded-none">
                Xác nhận trừ kho
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// MODULE 8: QUẢN LÝ KHUYẾN MÃI & VOUCHER
// =========================================================================
export function AdminVouchersView({
  vouchers,
  onReload,
}: {
  vouchers: VoucherRecord[];
  onReload: () => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("500000");
  const [usageLimit, setUsageLimit] = useState("100");
  const [endsAt, setEndsAt] = useState(() =>
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/vouchers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount),
        usageLimit: Number(usageLimit),
        endsAt,
      }),
    });
    if (!res.ok) {
      const d = await res.json();
      toast.error(d.message || "Chưa tạo được voucher.");
      return;
    }
    toast.success("Đã phát hành mã ưu đãi mới.");
    setCode("");
    await onReload();
  }

  async function toggleVoucher(v: VoucherRecord) {
    await fetch("/api/admin/vouchers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: v.id, isActive: !v.isActive }),
    });
    await onReload();
  }

  async function removeVoucher(id: string) {
    await fetch(`/api/admin/vouchers?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    toast.success("Đã xóa voucher.");
    await onReload();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleCreate}
        className="h-fit border border-[#a9873f]/40 bg-[#ede4d0] p-5 text-xs lg:col-span-4 rounded-none"
      >
        <h2 className="flex items-center gap-2 font-display text-2xl text-[#24402f]">
          <Tag size={18} /> Phát Hành Voucher Mới
        </h2>
        <div className="mt-4 space-y-3">
          <div>
            <label className="block uppercase">Mã Voucher *</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="PHOCOXUAN15"
              className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 uppercase rounded-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block uppercase">Kiểu giảm</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percent" | "fixed")}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-2 rounded-none"
              >
                <option value="percent">Theo %</option>
                <option value="fixed">Số tiền cố định</option>
              </select>
            </div>
            <div>
              <label className="block uppercase">Giá trị giảm *</label>
              {discountType === "fixed" ? (
                <CurrencyInput
                  required
                  value={discountValue}
                  onValueChange={(clean) => setDiscountValue(clean)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              ) : (
                <input
                  type="number"
                  required
                  min={1}
                  max={100}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none tabular-nums"
                />
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block uppercase">Đơn tối thiểu</label>
              <CurrencyInput
                required
                value={minOrderAmount}
                onValueChange={(clean) => setMinOrderAmount(clean)}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div>
              <label className="block uppercase">Lượt tối đa</label>
              <input
                type="number"
                required
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block uppercase">Hạn sử dụng *</label>
            <input
              type="date"
              required
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
          </div>
          <Button type="submit" className="w-full bg-[#24402f] text-[#ede4d0] rounded-none">
            <Plus size={14} className="mr-1" /> Tạo mã ưu đãi
          </Button>
        </div>
      </form>

      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 lg:col-span-8 rounded-none">
        <h2 className="mb-4 font-display text-2xl text-[#24402f]">
          Danh Sách Voucher ({vouchers.length})
        </h2>
        <div className="divide-y divide-[#a9873f]/25 text-xs">
          {vouchers.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-mono text-sm font-bold text-[#24402f]">{v.code}</p>
                <p className="text-[#24402f]/75">
                  Giảm{" "}
                  {v.discountType === "percent"
                    ? `${v.discountValue}%`
                    : formatVnd(v.discountValue)}{" "}
                  · Đơn tối thiểu {formatVnd(v.minOrderAmount)} · Đã dùng {v.usedCount}/
                  {v.usageLimit}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleVoucher(v)}
                  className={`border px-2.5 py-1 text-[11px] rounded-none ${
                    v.isActive
                      ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                      : "border-[#8f2f29] text-[#8f2f29]"
                  }`}
                >
                  {v.isActive ? "Đang bật" : "Tạm dừng"}
                </button>
                <button
                  type="button"
                  onClick={() => removeVoucher(v.id)}
                  className="border border-[#8f2f29]/40 p-1.5 text-[#8f2f29] rounded-none"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// MODULE 9: QUẢN LÝ THANH TOÁN & ĐỐI SOÁT (Strict Verification Rules)
// =========================================================================
export function AdminPaymentsView({
  transactions,
  onReload,
}: {
  transactions: PaymentTransactionRecord[];
  onReload: () => Promise<void>;
}) {
  const [target, setTarget] = useState<PaymentTransactionRecord | null>(null);
  const [status, setStatus] = useState<"paid" | "failed" | "refunded">("paid");
  const [refInput, setRefInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

  async function handleReconcile(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    const res = await fetch("/api/admin/payments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: target.id,
        status,
        transactionRef: refInput,
        note: noteInput,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.message || "Chưa đối soát được giao dịch.");
      return;
    }
    toast.success(`Đã đối soát giao dịch đơn ${target.orderCode}.`);
    setTarget(null);
    await onReload();
  }

  return (
    <div className="space-y-4">
      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
        <h2 className="flex items-center gap-2 font-display text-2xl text-[#24402f]">
          <ShieldCheck size={18} /> Sổ Thanh Toán & Đối Soát Ngân Hàng
        </h2>
        <p className="text-xs text-[#24402f]/70">
          Bắt buộc nhập mã tham chiếu giao dịch (Transaction Ref) và ghi chú đối soát khi xác nhận
          thu tiền hoặc hoàn tiền.
        </p>
      </div>

      <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase">
            <tr>
              <th className="p-3">Mã đơn</th>
              <th className="p-3">Cổng / Kênh</th>
              <th className="p-3">Mã tham chiếu</th>
              <th className="p-3 text-right">Số tiền</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3">Người đối soát & Ghi chú</th>
              <th className="p-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a9873f]/20">
            {transactions.map((t) => (
              <tr key={t.id}>
                <td className="p-3 font-semibold">{t.orderCode}</td>
                <td className="p-3 uppercase">{t.provider}</td>
                <td className="p-3 font-mono">{t.transactionRef}</td>
                <td className="p-3 text-right font-semibold tabular-nums">{formatVnd(t.amount)}</td>
                <td className="p-3">
                  <span
                    className={`inline-block border px-2 py-0.5 text-[10px] uppercase rounded-none ${
                      t.status === "paid"
                        ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                        : t.status === "refunded"
                          ? "border-[#8f2f29] text-[#8f2f29]"
                          : "border-[#a9873f] text-[#8d6b23]"
                    }`}
                  >
                    {t.status}
                  </span>
                </td>
                <td className="p-3">
                  <p>{t.verifiedBy || "Chờ đối soát"}</p>
                  <p className="text-[11px] text-[#24402f]/70">{t.note}</p>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => {
                      setTarget(t);
                      setStatus("paid");
                      setRefInput(t.transactionRef);
                      setNoteInput(t.note || "Đã kiểm tra sao kê ngân hàng khớp số tiền.");
                    }}
                    className="border border-[#24402f] px-2.5 py-1 text-[11px] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                  >
                    Đối soát
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {target && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <form
            onSubmit={handleReconcile}
            className="w-full max-w-md space-y-3 border border-[#a9873f] bg-[#ede4d0] p-6 text-xs text-[#24402f] rounded-none"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Đối Soát · {target.orderCode}</h3>
              <button type="button" onClick={() => setTarget(null)}>
                <X size={16} />
              </button>
            </div>
            <div>
              <label className="block uppercase">Trạng thái mới</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "paid" | "failed" | "refunded")}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              >
                <option value="paid">Đã thanh toán (Paid)</option>
                <option value="refunded">Đã hoàn tiền (Refunded)</option>
                <option value="failed">Thất bại (Failed)</option>
              </select>
            </div>
            <div>
              <label className="block uppercase">Mã tham chiếu giao dịch *</label>
              <input
                required
                minLength={3}
                value={refInput}
                onChange={(e) => setRefInput(e.target.value)}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div>
              <label className="block uppercase">Ghi chú đối soát *</label>
              <textarea
                required
                minLength={3}
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="mt-1 w-full border border-[#a9873f]/50 bg-[#f6f1e4] p-2 rounded-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTarget(null)}
                className="rounded-none"
              >
                Hủy
              </Button>
              <Button type="submit" className="bg-[#24402f] text-[#ede4d0] rounded-none">
                Lưu đối soát
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// MODULE 11: YÊU CẦU ĐẶT HOA RIÊNG & TIN NHẮN LIÊN HỆ
// =========================================================================
export function AdminCustomRequestsView({
  customRequests,
  contactMessages,
  onReload,
}: {
  customRequests: CustomRequestRecord[];
  contactMessages: ContactMessageRecord[];
  onReload: () => Promise<void>;
}) {
  const [editingReq, setEditingReq] = useState<CustomRequestRecord | null>(null);
  const [quotedPrice, setQuotedPrice] = useState("");
  const [status, setStatus] = useState<CustomRequestRecord["status"]>("quoted");
  const [adminNote, setAdminNote] = useState("");

  async function saveRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!editingReq) return;
    await fetch("/api/admin/custom-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingReq.id,
        quotedPrice: quotedPrice ? Number(quotedPrice) : null,
        status,
        adminNote,
      }),
    });
    toast.success("Đã cập nhật báo giá đặt hoa riêng.");
    setEditingReq(null);
    await onReload();
  }

  async function markContactReplied(id: string) {
    await fetch("/api/admin/custom-requests", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "contact", id }),
    });
    toast.success("Đã đánh dấu đã liên hệ khách.");
    await onReload();
  }

  async function removeCustomReq(id: string) {
    const res = await fetch(`/api/admin/custom-requests?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast.error("Không xóa được yêu cầu.");
      return;
    }
    toast.success("Đã xóa yêu cầu đặt hoa riêng.");
    await onReload();
  }

  return (
    <div className="space-y-6">
      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
        <h2 className="mb-4 font-display text-2xl text-[#24402f]">
          Đặt Hoa Thiết Kế Riêng ({customRequests.length})
        </h2>
        <div className="space-y-3 text-xs">
          {customRequests.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-start justify-between gap-4 border border-[#a9873f]/35 bg-[#f6f1e4] p-4 rounded-none"
            >
              <div className="max-w-xl">
                <p className="font-semibold text-sm">
                  {r.customerName} · {r.customerPhone}
                </p>
                <p className="mt-1 text-[#24402f]/80">{r.description}</p>
                <p className="mt-1 text-[11px] text-[#24402f]/70">
                  Ngân sách khách: <strong>{formatVnd(r.budget)}</strong> · Tông màu:{" "}
                  {r.colorPalette || "—"} · Hoa: {r.preferredFlowers || "—"}
                </p>
                {r.adminNote && (
                  <p className="mt-1 italic text-[#8d6b23]">Ghi chú thợ hoa: {r.adminNote}</p>
                )}
              </div>
              <div className="space-y-2 text-right">
                <span className="block border border-[#24402f] bg-[#ede4d0] px-2 py-0.5 text-[10px] font-medium uppercase rounded-none">
                  {CUSTOM_STATUS_VI[r.status] || r.status}{" "}
                  {r.quotedPrice ? `· ${formatVnd(r.quotedPrice)}` : ""}
                </span>
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingReq(r);
                      setQuotedPrice(r.quotedPrice ? String(r.quotedPrice) : String(r.budget));
                      setStatus(r.status);
                      setAdminNote(r.adminNote || "");
                    }}
                    className="border border-[#24402f] px-3 py-1 text-[11px] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                  >
                    Báo giá &amp; Cập nhật
                  </button>
                  <button
                    type="button"
                    aria-label="Xóa yêu cầu đặt riêng"
                    onClick={() => void removeCustomReq(r.id)}
                    className="border border-[#8f2f29]/45 p-1.5 text-[#8f2f29] hover:bg-[#8f2f29] hover:text-[#ede4d0] rounded-none"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
        <h2 className="mb-4 font-display text-2xl text-[#24402f]">
          Tin Nhắn Từ Trang Liên Hệ ({contactMessages.length})
        </h2>
        <div className="divide-y divide-[#a9873f]/25 text-xs">
          {contactMessages.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold">
                  {c.name} ({c.phone}) · <span className="text-[#a9873f]">{c.topic}</span>
                </p>
                <p className="mt-1 text-[#24402f]/80">{c.message}</p>
              </div>
              {c.status === "new" ? (
                <button
                  type="button"
                  onClick={() => markContactReplied(c.id)}
                  className="inline-flex items-center gap-1 border border-[#24402f] px-3 py-1.5 text-[11px] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                >
                  <CheckCircle2 size={13} /> Đánh dấu đã gọi lại
                </button>
              ) : (
                <span className="border border-[#24402f]/30 px-2 py-1 text-[10px] uppercase rounded-none">
                  Đã phản hồi
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {editingReq && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <form
            onSubmit={saveRequest}
            className="w-full max-w-md space-y-3 border border-[#a9873f] bg-[#ede4d0] p-6 text-xs text-[#24402f] rounded-none"
          >
            <h3 className="font-display text-2xl">Báo Giá · {editingReq.customerName}</h3>
            <div>
              <label className="block uppercase">Giá báo cho khách (VNĐ)</label>
              <CurrencyInput
                value={quotedPrice}
                onValueChange={(clean) => setQuotedPrice(clean)}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div>
              <label className="block uppercase">Trạng thái xử lý</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CustomRequestRecord["status"])}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              >
                <option value="new">Mới tiếp nhận</option>
                <option value="quoted">Đã báo giá</option>
                <option value="confirmed">Khách đã chốt</option>
                <option value="crafting">Đang cắm mẫu riêng</option>
                <option value="completed">Đã giao</option>
                <option value="cancelled">Đã hủy</option>
              </select>
            </div>
            <div>
              <label className="block uppercase">Ghi chú nghệ nhân / Tư vấn</label>
              <textarea
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                className="mt-1 w-full border border-[#a9873f]/50 bg-[#f6f1e4] p-2 rounded-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingReq(null)}
                className="rounded-none"
              >
                Hủy
              </Button>
              <Button type="submit" className="bg-[#24402f] text-[#ede4d0] rounded-none">
                Lưu báo giá
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
