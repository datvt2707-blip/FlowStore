"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  History,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Printer,
  Radio,
  Trash2,
  Truck,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  CategoryRecord,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  ProductRecord,
} from "@/db/store";
import { formatVnd, speciesList } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { InvoiceDocument } from "@/components/shop/InvoiceDocument";
import type { CustomerRow } from "./admin-types";
import { ORDER_STATUS_LABELS, ORDER_STATUS_OPTIONS } from "./admin-types";

// =========================================================================
// MODULE 2: QUẢN LÝ SẢN PHẨM (Products CRUD + SKU + Cost Price + Visibility)
// =========================================================================
export function AdminProductsView({
  products,
  categories,
  onReload,
}: {
  products: ProductRecord[];
  categories: CategoryRecord[];
  onReload: () => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRecord | null>(null);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [catSlug, setCatSlug] = useState(categories[0]?.slug || "hoa-bo-nghe-thuat");
  const [costPrice, setCostPrice] = useState("350000");
  const [price, setPrice] = useState("650000");
  const [originalPrice, setOriginalPrice] = useState("");
  const [stock, setStock] = useState("15");
  const [tag, setTag] = useState("");
  const [desc, setDesc] = useState("");
  const [speciesInput, setSpeciesInput] = useState("");
  const [colorsInput, setColorsInput] = useState("");
  const [scentProfileInput, setScentProfileInput] = useState("Thanh khiết tự nhiên");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isBestseller, setIsBestseller] = useState(false);
  const [saving, setSaving] = useState(false);

  const quickSpeciesOptions = speciesList.filter((s) => s !== "Tất cả");

  function openCreate() {
    setEditing(null);
    setSku(`HL-${Math.floor(100 + Math.random() * 900)}`);
    setName("");
    setCatSlug(categories[0]?.slug || "hoa-bo-nghe-thuat");
    setCostPrice("350000");
    setPrice("650000");
    setOriginalPrice("");
    setStock("15");
    setTag("Mới về");
    setDesc("Tuyển chọn hoa tươi cắt sáng sớm theo phong vị Phố Cổ.");
    setSpeciesInput("");
    setColorsInput("");
    setScentProfileInput("Thanh khiết tự nhiên");
    setImageUrl("");
    setIsVisible(true);
    setIsBestseller(false);
    setModalOpen(true);
  }

  function openEdit(p: ProductRecord) {
    setEditing(p);
    setSku(p.sku || "");
    setName(p.name);
    setCatSlug(p.categorySlug);
    setCostPrice(String(p.costPrice));
    setPrice(String(p.price));
    setOriginalPrice(p.originalPrice ? String(p.originalPrice) : "");
    setStock(String(p.stock));
    setTag(p.tag || "");
    setDesc(p.desc);
    setSpeciesInput(p.species.join(", "));
    setColorsInput(p.colors.join(", "));
    setScentProfileInput(p.scentProfile || "Thanh khiết tự nhiên");
    setImageUrl(p.image || "");
    setIsVisible(p.isVisible);
    setIsBestseller(p.isBestseller);
    setModalOpen(true);
  }

  function toggleQuickSpecies(sp: string) {
    const current = speciesInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.some((item) => item.toLowerCase() === sp.toLowerCase());
    const next = exists
      ? current.filter((item) => item.toLowerCase() !== sp.toLowerCase())
      : [...current, sp];
    setSpeciesInput(next.join(", "));
  }

  async function handleProductImageUpload(file: File | null) {
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "products");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Chưa tải được ảnh sản phẩm.");
        return;
      }
      setImageUrl(data.url);
      toast.success("Đã tải ảnh sản phẩm lên máy chủ.");
    } catch {
      toast.error("Lỗi kết nối khi tải ảnh.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const numPrice = Number(price || 0);
    const hasOrig = originalPrice.trim().length > 0;
    const numOrig = hasOrig ? Number(originalPrice) : null;
    if (hasOrig && (!Number.isFinite(numOrig) || (numOrig ?? 0) <= numPrice)) {
      toast.error(
        "Giá gạch (giá gốc) phải lớn hơn giá bán. Nếu không giảm giá, hãy để trống ô Giá gạch.",
      );
      return;
    }

    setSaving(true);
    try {
      const url = editing ? `/api/products/${encodeURIComponent(editing.id)}` : "/api/products";
      const method = editing ? "PATCH" : "POST";
      const cleanImg = imageUrl.trim();
      const speciesArr = speciesInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const colorsArr = colorsInput
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: sku.trim() || null,
          name: name.trim(),
          categorySlug: catSlug,
          costPrice: Number(costPrice || 0),
          price: numPrice,
          originalPrice: numOrig,
          stock: Number(stock || 0),
          tag: tag.trim() || null,
          desc: desc.trim(),
          species: speciesArr,
          colors: colorsArr,
          scentProfile: scentProfileInput.trim() || "Thanh khiết tự nhiên",
          ...(cleanImg ? { image: cleanImg, thumb: cleanImg } : {}),
          isVisible,
          isBestseller,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.message || "Chưa lưu được sản phẩm.");
        return;
      }
      toast.success(editing ? "Đã cập nhật mẫu hoa." : "Đã thêm mẫu hoa mới.");
      setModalOpen(false);
      await onReload();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slug: string, pName: string) {
    const res = await fetch(`/api/products/${encodeURIComponent(slug)}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(`Đã xóa mẫu hoa ${pName}.`);
      await onReload();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
        <div>
          <h2 className="font-display text-2xl text-[#24402f]">
            Quản Lý Sản Phẩm ({products.length})
          </h2>
          <p className="text-xs text-[#24402f]/70">
            Quản lý SKU, giá vốn, giá bán, tồn kho và trạng thái hiển thị trên cửa hàng.
          </p>
        </div>
        <Button
          onClick={openCreate}
          className="bg-[#24402f] text-xs uppercase tracking-wider text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
        >
          <Plus size={14} className="mr-1.5" /> Thêm mẫu hoa mới
        </Button>
      </div>

      <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase tracking-wider">
            <tr>
              <th className="p-3">SKU</th>
              <th className="p-3">Sản phẩm</th>
              <th className="p-3">Danh mục</th>
              <th className="p-3 text-right">Giá vốn</th>
              <th className="p-3 text-right">Giá bán</th>
              <th className="p-3 text-right">Tồn</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a9873f]/20">
            {products.map((p) => (
              <tr key={p.id} className="hover:bg-[#e3d8c1]/50">
                <td className="p-3 font-mono text-[11px]">{p.sku || "—"}</td>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={p.image}
                      alt={p.name}
                      className="h-10 w-10 border border-[#a9873f]/40 bg-[#f6f1e4] object-contain rounded-none"
                    />
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-[11px] text-[#24402f]/65">Đã bán: {p.soldCount}</p>
                    </div>
                  </div>
                </td>
                <td className="p-3">{p.categoryName}</td>
                <td className="p-3 text-right tabular-nums text-[#24402f]/75">
                  {formatVnd(p.costPrice)}
                </td>
                <td className="p-3 text-right font-semibold tabular-nums">
                  <span>{formatVnd(p.price)}</span>
                  {p.originalPrice && p.originalPrice > p.price ? (
                    <span className="block text-[10px] font-normal text-[#8f2f29]">
                      <span className="line-through text-[#24402f]/50">
                        {formatVnd(p.originalPrice)}
                      </span>{" "}
                      (-{Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)}%)
                    </span>
                  ) : null}
                </td>
                <td
                  className={`p-3 text-right font-medium tabular-nums ${p.stock <= 5 ? "text-[#8f2f29]" : ""}`}
                >
                  {p.stock}
                </td>
                <td className="p-3">
                  <span
                    className={`inline-block border px-2 py-0.5 text-[10px] uppercase rounded-none ${
                      p.isVisible
                        ? "border-[#24402f] bg-[#24402f]/10 text-[#24402f]"
                        : "border-[#8f2f29] text-[#8f2f29]"
                    }`}
                  >
                    {p.isVisible ? "Đang bán" : "Đang ẩn"}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      aria-label="Sửa sản phẩm"
                      className="border border-[#24402f]/30 p-1.5 hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id, p.name)}
                      aria-label="Xóa sản phẩm"
                      className="border border-[#8f2f29]/40 p-1.5 text-[#8f2f29] hover:bg-[#8f2f29] hover:text-[#ede4d0] rounded-none"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto border border-[#a9873f] bg-[#ede4d0] p-6 text-[#24402f] rounded-none"
          >
            <div className="flex items-center justify-between border-b border-[#a9873f]/35 pb-3">
              <h3 className="font-display text-2xl">
                {editing ? `Sửa mẫu: ${editing.name}` : "Thêm mẫu hoa mới"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <label className="block uppercase text-[#24402f]/70">Mã SKU</label>
                <input
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">Danh mục *</label>
                <select
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block uppercase text-[#24402f]/70">Tên mẫu hoa *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">Giá vốn (VNĐ)</label>
                <CurrencyInput
                  required
                  value={costPrice}
                  onValueChange={(clean) => setCostPrice(clean)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">Giá bán (VNĐ) *</label>
                <CurrencyInput
                  required
                  value={price}
                  onValueChange={(clean) => setPrice(clean)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">
                  Giá gạch / Giá gốc (tùy chọn)
                </label>
                <CurrencyInput
                  value={originalPrice}
                  onValueChange={(clean) => setOriginalPrice(clean)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
                {originalPrice.trim() && Number(originalPrice) > Number(price || 0) ? (
                  <p className="mt-1 text-[10px] font-medium text-[#24402f]">
                    Giảm{" "}
                    {Math.round(
                      ((Number(originalPrice) - Number(price || 0)) / Number(originalPrice)) * 100,
                    )}
                    % so với giá niêm yết
                  </p>
                ) : originalPrice.trim() ? (
                  <p className="mt-1 text-[10px] text-[#8f2f29]">
                    Phải lớn hơn giá bán ({formatVnd(Number(price || 0))})
                  </p>
                ) : null}
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">Tồn kho *</label>
                <input
                  type="number"
                  required
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block uppercase text-[#24402f]/70">
                  Loài hoa chủ đạo (cách nhau dấu phẩy, hỗ trợ lọc trên Cửa hàng)
                </label>
                <input
                  value={speciesInput}
                  onChange={(e) => setSpeciesInput(e.target.value)}
                  placeholder="Ví dụ: Hoa hồng, Hoa Ánh Tuyết"
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {quickSpeciesOptions.map((sp) => {
                    const selectedSp = speciesInput
                      .split(",")
                      .map((x) => x.trim().toLowerCase())
                      .includes(sp.toLowerCase());
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => toggleQuickSpecies(sp)}
                        className={`border px-2 py-0.5 text-[10px] transition rounded-none ${
                          selectedSp
                            ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                            : "border-[#a9873f]/40 bg-[#f6f1e4] text-[#24402f] hover:border-[#24402f]"
                        }`}
                      >
                        {sp}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">Tông màu sắc</label>
                <input
                  value={colorsInput}
                  onChange={(e) => setColorsInput(e.target.value)}
                  placeholder="Ví dụ: Trắng, Hồng phấn, Kem"
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">Tầng hương / Đặc trưng</label>
                <input
                  value={scentProfileInput}
                  onChange={(e) => setScentProfileInput(e.target.value)}
                  placeholder="Thanh khiết tự nhiên"
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block uppercase text-[#24402f]/70">
                  Ảnh sản phẩm (Tải lên máy chủ hoặc nhập URL /uploads/...)
                </label>
                <div className="mt-1 flex flex-wrap items-center gap-3">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Xem trước mẫu hoa"
                      className="h-14 w-14 shrink-0 border border-[#a9873f] bg-[#f6f1e4] object-cover rounded-none"
                    />
                  ) : null}
                  <div className="flex-1 space-y-2">
                    <input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="/uploads/products/... hoặc URL ảnh"
                      className="h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#24402f] bg-[#f6f1e4] px-3 py-1.5 text-[11px] font-medium hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none">
                      <Upload size={13} />
                      {uploadingImage ? "Đang tải ảnh lên..." : "Chọn ảnh từ máy (PNG/JPG/WEBP)"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        disabled={uploadingImage}
                        onChange={(e) => void handleProductImageUpload(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block uppercase text-[#24402f]/70">Nhãn nổi bật</label>
                <input
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="Ví dụ: Mới về, Bán chạy"
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block uppercase text-[#24402f]/70">Mô tả chi tiết</label>
                <textarea
                  rows={3}
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  className="mt-1 w-full border border-[#a9873f]/50 bg-[#f6f1e4] p-3 rounded-none"
                />
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                />
                Hiển thị trên cửa hàng
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isBestseller}
                  onChange={(e) => setIsBestseller(e.target.checked)}
                />
                Đánh dấu Bán chạy (Bestseller)
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                className="rounded-none"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#24402f] text-[#ede4d0] rounded-none"
              >
                {saving ? "Đang lưu..." : "Lưu mẫu hoa"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// MODULE 3: QUẢN LÝ DANH MỤC (Categories CRUD + SEO + Visibility)
// =========================================================================
export function AdminCategoriesView({
  categories,
  onReload,
}: {
  categories: CategoryRecord[];
  onReload: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [intro, setIntro] = useState("");
  const [metaTitle, setMetaTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim().toLowerCase().replace(/\s+/g, "-"),
          intro: intro.trim(),
          metaTitle: metaTitle.trim() || `${name.trim()} — Hương Ly Phố Cổ`,
          isVisible: true,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast.error(d.message || "Chưa tạo được danh mục.");
        return;
      }
      toast.success("Đã tạo danh mục hoa.");
      setName("");
      setSlug("");
      setIntro("");
      setMetaTitle("");
      await onReload();
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleVisibility(c: CategoryRecord) {
    await fetch(`/api/categories/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isVisible: !c.isVisible }),
    });
    toast.success(`Đã ${c.isVisible ? "ẩn" : "hiện"} danh mục ${c.name}.`);
    await onReload();
  }

  async function removeCat(id: number) {
    await fetch(`/api/categories/${id}`, { method: "DELETE" });
    toast.success("Đã xóa danh mục.");
    await onReload();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleCreate}
        className="h-fit border border-[#a9873f]/40 bg-[#ede4d0] p-5 lg:col-span-4 rounded-none"
      >
        <h2 className="font-display text-2xl text-[#24402f]">Thêm Danh Mục Mới</h2>
        <div className="mt-4 space-y-3 text-xs">
          <div>
            <label className="block uppercase text-[#24402f]/70">Tên danh mục *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Hoa Lan Hồ Điệp"
              className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
          </div>
          <div>
            <label className="block uppercase text-[#24402f]/70">Slug đường dẫn *</label>
            <input
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="hoa-lan-ho-diep"
              className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
          </div>
          <div>
            <label className="block uppercase text-[#24402f]/70">Tiêu đề SEO</label>
            <input
              value={metaTitle}
              onChange={(e) => setMetaTitle(e.target.value)}
              className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
          </div>
          <div>
            <label className="block uppercase text-[#24402f]/70">Mô tả</label>
            <textarea
              rows={3}
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
              className="mt-1 w-full border border-[#a9873f]/50 bg-[#f6f1e4] p-3 rounded-none"
            />
          </div>
          <Button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#24402f] text-[#ede4d0] rounded-none"
          >
            {submitting ? "Đang tạo..." : "Lưu danh mục"}
          </Button>
        </div>
      </form>

      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 lg:col-span-8 rounded-none">
        <h2 className="mb-4 font-display text-2xl text-[#24402f]">
          Danh Mục Hiện Hành ({categories.length})
        </h2>
        <div className="divide-y divide-[#a9873f]/25 text-xs">
          {categories.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold text-sm text-[#24402f]">
                  {c.name}{" "}
                  <span className="font-mono text-[11px] font-normal text-[#24402f]/65">
                    /{c.slug}
                  </span>
                </p>
                <p className="mt-0.5 text-[#24402f]/75">{c.intro || c.metaTitle}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleVisibility(c)}
                  className={`border px-2.5 py-1 text-[11px] rounded-none ${
                    c.isVisible
                      ? "border-[#24402f] text-[#24402f]"
                      : "border-[#8f2f29] text-[#8f2f29]"
                  }`}
                >
                  {c.isVisible ? "Đang hiện" : "Đang ẩn"}
                </button>
                <button
                  type="button"
                  onClick={() => removeCat(c.id)}
                  aria-label="Xóa danh mục"
                  className="border border-[#8f2f29]/40 p-1.5 text-[#8f2f29] hover:bg-[#8f2f29] hover:text-[#ede4d0] rounded-none"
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
// MODULE 4: QUẢN LÝ ĐƠN HÀNG (8-step Lifecycle, Timeline, Print Invoice/Slip)
// =========================================================================
export function AdminOrdersView({
  orders,
  history,
  onReload,
}: {
  orders: OrderRecord[];
  history: OrderStatusHistoryRecord[];
  onReload: () => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [inspectOrder, setInspectOrder] = useState<OrderRecord | null>(null);
  const [printMode, setPrintMode] = useState<"invoice" | "slip" | null>(null);

  const visibleOrders =
    statusFilter === "all" ? orders : orders.filter((o) => o.status === statusFilter);

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: nextStatus,
        note: `Cập nhật sang trạng thái: ${ORDER_STATUS_LABELS[nextStatus] || nextStatus}`,
      }),
    });
    if (!res.ok) {
      toast.error("Không thể cập nhật trạng thái đơn.");
      return;
    }
    toast.success("Đã cập nhật trạng thái đơn & lưu lịch sử.");
    await onReload();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
        <div>
          <h2 className="font-display text-2xl text-[#24402f]">
            Quản Lý Đơn Hoa 8 Bước ({visibleOrders.length})
          </h2>
          <p className="text-xs text-[#24402f]/70">
            Mỗi bước chuyển trạng thái được ghi dấu vĩnh viễn vào lịch sử đơn hàng & nhật ký hệ
            thống.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 border border-[#24402f]/40 bg-[#f6f1e4] px-3 text-xs rounded-none"
        >
          <option value="all">Tất cả trạng thái</option>
          {ORDER_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase tracking-wider">
            <tr>
              <th className="p-3">Mã đơn</th>
              <th className="p-3">Khách đặt / Người nhận</th>
              <th className="p-3">Lịch giao & Ghi chú thợ hoa</th>
              <th className="p-3 text-right">Tổng tiền</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3 text-right">In / Lịch sử</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a9873f]/20">
            {visibleOrders.map((o) => (
              <tr key={o.id} className="hover:bg-[#e3d8c1]/40">
                <td className="p-3 font-semibold">{o.orderCode}</td>
                <td className="p-3">
                  <p className="font-medium">{o.customerName}</p>
                  <p className="text-[11px] text-[#24402f]/70">
                    Nhận: {o.recipientName} ({o.recipientPhone})
                  </p>
                </td>
                <td className="p-3 max-w-xs">
                  <p>
                    {o.deliveryDate} · {o.deliverySlot} ({o.deliveryType})
                  </p>
                  {o.orderNotes && (
                    <p className="mt-0.5 text-[11px] italic text-[#8d6b23]">
                      Thợ hoa: {o.orderNotes}
                    </p>
                  )}
                </td>
                <td className="p-3 text-right font-semibold tabular-nums">
                  {formatVnd(o.totalAmount)}
                </td>
                <td className="p-3">
                  <select
                    value={o.status}
                    onChange={(e) => handleStatusChange(o.id, e.target.value as OrderStatus)}
                    className="h-8 border border-[#24402f]/40 bg-[#f6f1e4] px-2 text-xs rounded-none"
                  >
                    {ORDER_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      title="Lịch sử trạng thái"
                      onClick={() => {
                        setInspectOrder(o);
                        setPrintMode(null);
                      }}
                      className="border border-[#24402f]/35 p-1.5 hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                    >
                      <History size={13} />
                    </button>
                    <button
                      type="button"
                      title="In hóa đơn"
                      onClick={() => {
                        setInspectOrder(o);
                        setPrintMode("invoice");
                      }}
                      className="border border-[#24402f]/35 px-2 py-1 text-[11px] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                    >
                      <Printer size={12} className="inline mr-1" /> HĐ
                    </button>
                    <button
                      type="button"
                      title="In phiếu giao hàng & lời thiệp"
                      onClick={() => {
                        setInspectOrder(o);
                        setPrintMode("slip");
                      }}
                      className="border border-[#a9873f] px-2 py-1 text-[11px] hover:bg-[#a9873f] hover:text-[#182c20] rounded-none"
                    >
                      Phiếu giao
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Single-Page Phố Cổ Invoice Document */}
      {inspectOrder && printMode === "invoice" && (
        <InvoiceDocument order={inspectOrder} onClose={() => setInspectOrder(null)} />
      )}

      {/* Order Status History OR Delivery Slip Modal */}
      {inspectOrder && printMode !== "invoice" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#a9873f] bg-[#ede4d0] p-6 text-[#24402f] rounded-none">
            <div className="flex items-center justify-between border-b border-[#a9873f]/40 pb-3">
              <h3 className="font-display text-2xl">
                {printMode === "slip"
                  ? `Phiếu Giao Hoa Hỏa Tốc · ${inspectOrder.orderCode}`
                  : `Lịch Sử Trạng Thái · ${inspectOrder.orderCode}`}
              </h3>
              <button type="button" onClick={() => setInspectOrder(null)}>
                <X size={18} />
              </button>
            </div>

            {printMode === "slip" ? (
              <div className="mt-4 space-y-4 text-xs">
                <div className="border border-[#24402f]/30 bg-[#f6f1e4] p-4 rounded-none">
                  <p className="font-semibold uppercase tracking-wider text-[#a9873f]">
                    HƯƠNG LY · TIỆM HOA PHỐ CỔ (17 NGŨ NHẠC · 0964 851 720)
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    <p>
                      <strong>Người đặt:</strong> {inspectOrder.customerName} (
                      {inspectOrder.customerPhone})
                    </p>
                    <p>
                      <strong>Người nhận:</strong> {inspectOrder.recipientName} (
                      {inspectOrder.recipientPhone})
                    </p>
                    <p className="sm:col-span-2">
                      <strong>Địa chỉ giao:</strong> {inspectOrder.deliveryAddress}
                    </p>
                    <p>
                      <strong>Thời gian:</strong> {inspectOrder.deliveryDate} (
                      {inspectOrder.deliverySlot})
                    </p>
                    <p>
                      <strong>Thanh toán:</strong> {inspectOrder.paymentMethod.toUpperCase()} (
                      {inspectOrder.paymentStatus})
                    </p>
                  </div>
                </div>

                <div className="border border-[#a9873f]/50 bg-[#f6f1e4] p-4 rounded-none">
                  <p className="font-semibold uppercase text-[11px] text-[#24402f]">
                    Lời Thiệp & Ghi Chú Kỹ Thuật Cho Thợ Hoa
                  </p>
                  <p className="mt-1">
                    <strong>Lời thiệp:</strong> {inspectOrder.cardMessage || "Không có"}
                  </p>
                  <p className="mt-1 text-[#8d6b23]">
                    <strong>Ghi chú kỹ thuật:</strong>{" "}
                    {inspectOrder.orderNotes || "Theo quy chuẩn tiệm"}
                  </p>
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    onClick={() => window.print()}
                    className="bg-[#24402f] text-[#ede4d0] rounded-none"
                  >
                    <Printer size={14} className="mr-1.5" /> In phiếu giao
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-xs">
                {history.filter((h) => h.orderId === inspectOrder.id).length === 0 ? (
                  <p className="text-[#24402f]/70">Chưa có lịch sử chuyển trạng thái.</p>
                ) : (
                  history
                    .filter((h) => h.orderId === inspectOrder.id)
                    .map((h) => (
                      <div
                        key={h.id}
                        className="border-l-2 border-[#a9873f] bg-[#f6f1e4] px-3 py-2 rounded-none"
                      >
                        <p className="font-semibold">
                          {h.fromStatus
                            ? `${ORDER_STATUS_LABELS[h.fromStatus] || h.fromStatus} → `
                            : ""}
                          {ORDER_STATUS_LABELS[h.toStatus] || h.toStatus}
                        </p>
                        <p className="text-[11px] text-[#24402f]/75">
                          Bởi: {h.changedByName} · {new Date(h.createdAt).toLocaleString("vi-VN")}
                        </p>
                        {h.note && <p className="mt-0.5 italic">{h.note}</p>}
                      </div>
                    ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// MODULE 10: QUẢN LÝ VẬN CHUYỂN & SHIPPER + ĐỊA BÀN GIAO HOA (Tỉnh/Quận/Phường)
// =========================================================================
type DeliveryZoneRow = {
  id: string;
  province: string;
  district: string;
  wards: string[];
  shippingFeeOverride: number | null;
  isActive: boolean;
  sortOrder: number;
};

export function AdminShippingView({
  orders,
  staff,
  isShipperMode = false,
  onReload,
}: {
  orders: OrderRecord[];
  staff: CustomerRow[];
  isShipperMode?: boolean;
  onReload: () => Promise<void>;
}) {
  const shippers = staff.filter((s) => s.role === "shipper" || s.role === "manager");
  const [shippingTab, setShippingTab] = useState<"dispatch" | "zones">("dispatch");
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [shipperName, setShipperName] = useState("");
  const [trackingCode, setTrackingCode] = useState("");
  const [shippingFee, setShippingFee] = useState("30000");
  const [issueNote, setIssueNote] = useState("");
  const [quickBusyId, setQuickBusyId] = useState<string | null>(null);
  const [gpsOrderId, setGpsOrderId] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number; at: string } | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lastPushRef = useRef<number>(0);

  // Delivery Zones DB CRUD state
  const [zones, setZones] = useState<DeliveryZoneRow[]>([]);
  const [zonesLoading, setZonesLoading] = useState(false);
  const [zoneProvFilter, setZoneProvFilter] = useState("all");
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<DeliveryZoneRow | null>(null);
  const [zProvince, setZProvince] = useState("Hà Nội");
  const [zDistrict, setZDistrict] = useState("");
  const [zWardsText, setZWardsText] = useState("");
  const [zFeeOverride, setZFeeOverride] = useState("");
  const [zSortOrder, setZSortOrder] = useState("50");
  const [zIsActive, setZIsActive] = useState(true);
  const [savingZone, setSavingZone] = useState(false);

  const deliveryQueue = orders.filter((o) =>
    isShipperMode ? ["confirmed", "preparing", "shipping", "delivered"].includes(o.status) : true,
  );

  async function loadZones() {
    setZonesLoading(true);
    try {
      const res = await fetch("/api/admin/locations", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setZones(Array.isArray(data.zones) ? (data.zones as DeliveryZoneRow[]) : []);
      }
    } catch {
      toast.error("Chưa tải được danh sách địa bàn giao hoa.");
    } finally {
      setZonesLoading(false);
    }
  }

  useEffect(() => {
    if (!isShipperMode && shippingTab === "zones") {
      void loadZones();
    }
  }, [isShipperMode, shippingTab]);

  function openCreateZone() {
    setEditingZone(null);
    setZProvince("Hà Nội");
    setZDistrict("");
    setZWardsText("");
    setZFeeOverride("");
    setZSortOrder(String(zones.length + 1));
    setZIsActive(true);
    setZoneModalOpen(true);
  }

  function openEditZone(z: DeliveryZoneRow) {
    setEditingZone(z);
    setZProvince(z.province);
    setZDistrict(z.district);
    setZWardsText(z.wards.join("\n"));
    setZFeeOverride(
      z.shippingFeeOverride !== null && z.shippingFeeOverride !== undefined
        ? String(z.shippingFeeOverride)
        : "",
    );
    setZSortOrder(String(z.sortOrder));
    setZIsActive(z.isActive);
    setZoneModalOpen(true);
  }

  async function handleSaveZone(e: React.FormEvent) {
    e.preventDefault();
    const wardsList = Array.from(
      new Set(
        zWardsText
          .split(/[\n,]+/)
          .map((w) => w.trim())
          .filter(Boolean),
      ),
    );
    if (!zProvince.trim() || !zDistrict.trim() || wardsList.length === 0) {
      toast.error("Vui lòng nhập Tỉnh/TP, Quận/Huyện và ít nhất 1 Phường/Xã.");
      return;
    }
    setSavingZone(true);
    try {
      const res = await fetch("/api/admin/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingZone ? { id: editingZone.id } : {}),
          province: zProvince.trim(),
          district: zDistrict.trim(),
          wards: wardsList,
          shippingFeeOverride: zFeeOverride.trim() ? Number(zFeeOverride) : null,
          isActive: zIsActive,
          sortOrder: Number(zSortOrder || 50),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Chưa lưu được địa bàn giao hoa.");
        return;
      }
      toast.success(
        editingZone
          ? `Đã cập nhật khu vực ${zDistrict.trim()}.`
          : `Đã thêm khu vực ${zDistrict.trim()} (${zProvince.trim()}).`,
      );
      setZoneModalOpen(false);
      await loadZones();
    } catch {
      toast.error("Lỗi kết nối khi lưu địa bàn.");
    } finally {
      setSavingZone(false);
    }
  }

  async function toggleZoneActive(z: DeliveryZoneRow) {
    try {
      const res = await fetch("/api/admin/locations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: z.id,
          province: z.province,
          district: z.district,
          wards: z.wards,
          shippingFeeOverride: z.shippingFeeOverride,
          isActive: !z.isActive,
          sortOrder: z.sortOrder,
        }),
      });
      if (!res.ok) {
        toast.error("Không đổi được trạng thái địa bàn.");
        return;
      }
      toast.success(
        `Đã ${z.isActive ? "tạm ngưng" : "mở giao"} tại ${z.district} (${z.province}).`,
      );
      await loadZones();
    } catch {
      toast.error("Lỗi kết nối.");
    }
  }

  async function handleDeleteZone(z: DeliveryZoneRow) {
    try {
      const res = await fetch(`/api/admin/locations?id=${encodeURIComponent(z.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Không xóa được địa bàn.");
        return;
      }
      toast.success(`Đã xóa ${z.district} khỏi danh mục giao hoa.`);
      await loadZones();
    } catch {
      toast.error("Lỗi kết nối.");
    }
  }

  function stopGpsWatch(notify = false) {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsOrderId(null);
    if (notify) toast.info("Đã dừng chia sẻ tọa độ GPS.");
  }

  useEffect(() => {
    return () => {
      if (
        watchIdRef.current !== null &&
        typeof navigator !== "undefined" &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  function toggleGpsWatch(o: OrderRecord) {
    if (gpsOrderId === o.id) {
      stopGpsWatch(true);
      return;
    }
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("Trình duyệt hoặc thiết bị này chưa hỗ trợ định vị GPS.");
      return;
    }
    stopGpsWatch(false);
    setGpsOrderId(o.id);
    lastPushRef.current = 0;
    toast.success(`Đang bật chia sẻ GPS trực tiếp cho đơn ${o.orderCode}...`);

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const nowMs = Date.now();
        setGpsCoords({ lat, lng, at: new Date(nowMs).toLocaleTimeString("vi-VN") });
        if (nowMs - lastPushRef.current < 4000) return;
        lastPushRef.current = nowMs;

        try {
          await fetch("/api/shipper/location", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: o.id, lat, lng }),
          });
        } catch {
          // keep watch alive on transient network blip
        }
      },
      (err) => {
        toast.error(
          err.code === 1
            ? "Bạn chưa cấp quyền truy cập vị trí cho trình duyệt."
            : "Không lấy được tín hiệu GPS hiện tại.",
        );
        stopGpsWatch(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 5000 },
    );
  }

  function openAssign(o: OrderRecord) {
    setEditingOrder(o);
    setShipperName(o.shipperName || shippers[0]?.fullName || "Nguyễn Văn Hùng (Shipper)");
    setTrackingCode(o.trackingCode || `HL-HN-${o.orderCode.slice(-4)}`);
    setShippingFee(String(o.shippingFee));
    setIssueNote(o.deliveryIssueNote || "");
  }

  async function saveShipping(e: React.FormEvent) {
    e.preventDefault();
    if (!editingOrder) return;
    const matched = shippers.find((s) => s.fullName === shipperName);
    const res = await fetch("/api/admin/shipping", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId: editingOrder.id,
        shipperId: matched?.id || null,
        shipperName,
        trackingCode,
        shippingFee: Number(shippingFee || 0),
        deliveryIssueNote: issueNote.trim() || null,
      }),
    });
    if (!res.ok) {
      toast.error("Chưa cập nhật được giao vận.");
      return;
    }
    toast.success(`Đã điều phối shipper cho đơn ${editingOrder.orderCode}.`);
    setEditingOrder(null);
    await onReload();
  }

  async function quickShipperAction(
    o: OrderRecord,
    nextStatus: "shipping" | "delivered",
    noteText: string,
  ) {
    setQuickBusyId(o.id);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(o.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, note: noteText }),
      });
      if (!res.ok) {
        toast.error("Chưa cập nhật được trạng thái giao.");
        return;
      }
      toast.success(
        nextStatus === "delivered"
          ? `Đơn ${o.orderCode} đã giao hoàn tất!`
          : `Đơn ${o.orderCode} đã xuất giao hỏa tốc.`,
      );
      await onReload();
    } finally {
      setQuickBusyId(null);
    }
  }

  async function quickIssueNote(o: OrderRecord, reason: string) {
    setQuickBusyId(o.id);
    try {
      const res = await fetch("/api/admin/shipping", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: o.id,
          shipperName: o.shipperName || "Shipper Hương Ly",
          trackingCode: o.trackingCode || `HL-HN-${o.orderCode.slice(-4)}`,
          shippingFee: o.shippingFee,
          deliveryIssueNote: reason,
        }),
      });
      if (res.ok) {
        toast.success(`Đã ghi nhận sự cố đơn ${o.orderCode}.`);
        await onReload();
      }
    } finally {
      setQuickBusyId(null);
    }
  }

  const zoneProvinces = Array.from(new Set(zones.map((z) => z.province)));
  const visibleZones =
    zoneProvFilter === "all" ? zones : zones.filter((z) => z.province === zoneProvFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
        <div>
          <h2 className="font-display text-2xl text-[#24402f]">
            {isShipperMode
              ? `Chuyến Giao Hoa Hôm Nay (${deliveryQueue.length})`
              : shippingTab === "zones"
                ? `Địa Bàn Giao Hoa (${zones.length} quận/huyện)`
                : "Điều Phối Vận Chuyển & Shipper"}
          </h2>
          <p className="text-xs text-[#24402f]/70">
            {isShipperMode
              ? "Chạm nhanh để nhận chuyến, cập nhật đã giao hoàn tất hoặc báo sự cố trên đường giao."
              : shippingTab === "zones"
                ? "Thêm, sửa Tỉnh/TP, Quận/Huyện, danh sách Phường/Xã và phí giao riêng hiển thị ở trang Đặt hàng."
                : "Gán tài xế giao hoa hỏa tốc, mã vận đơn và theo dõi lý do giao trễ/hoàn."}
          </p>
        </div>

        {!isShipperMode && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShippingTab("dispatch")}
              className={`border px-3 py-2 text-xs font-medium uppercase tracking-wider transition rounded-none ${
                shippingTab === "dispatch"
                  ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                  : "border-[#a9873f]/50 bg-[#f6f1e4] text-[#24402f] hover:border-[#24402f]"
              }`}
            >
              Đơn giao vận ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setShippingTab("zones")}
              className={`border px-3 py-2 text-xs font-medium uppercase tracking-wider transition rounded-none ${
                shippingTab === "zones"
                  ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                  : "border-[#a9873f]/50 bg-[#f6f1e4] text-[#24402f] hover:border-[#24402f]"
              }`}
            >
              Địa bàn giao hoa (Tỉnh / Quận / Phường)
            </button>
          </div>
        )}
      </div>

      {!isShipperMode && shippingTab === "zones" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#a9873f]/40 bg-[#f6f1e4] p-4 rounded-none">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium uppercase text-[#24402f]/75">Lọc Tỉnh / TP:</span>
              <select
                value={zoneProvFilter}
                onChange={(e) => setZoneProvFilter(e.target.value)}
                className="h-9 border border-[#24402f]/40 bg-[#ede4d0] px-3 text-xs rounded-none"
              >
                <option value="all">Tất cả ({zones.length})</option>
                {zoneProvinces.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <Button
              type="button"
              onClick={openCreateZone}
              className="bg-[#24402f] text-xs uppercase tracking-wider text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
            >
              <Plus size={14} className="mr-1.5" /> Thêm Quận / Huyện / Thành Phố
            </Button>
          </div>

          <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase tracking-wider">
                <tr>
                  <th className="p-3">STT</th>
                  <th className="p-3">Tỉnh / Thành phố</th>
                  <th className="p-3">Quận / Huyện</th>
                  <th className="p-3">Phường / Xã phục vụ</th>
                  <th className="p-3 text-right">Phí ship khu vực</th>
                  <th className="p-3">Trạng thái</th>
                  <th className="p-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a9873f]/20">
                {zonesLoading && zones.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-[#24402f]/70">
                      Đang tải dữ liệu địa bàn giao hoa...
                    </td>
                  </tr>
                ) : visibleZones.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-[#24402f]/70">
                      Chưa có địa bàn nào trong nhóm này.
                    </td>
                  </tr>
                ) : (
                  visibleZones.map((z) => (
                    <tr key={z.id} className="hover:bg-[#e3d8c1]/40">
                      <td className="p-3 font-mono text-[11px]">{z.sortOrder}</td>
                      <td className="p-3 font-medium">{z.province}</td>
                      <td className="p-3 font-semibold text-[#182c20]">{z.district}</td>
                      <td className="p-3 max-w-sm">
                        <p className="text-[11px] leading-relaxed text-[#24402f]/85">
                          {z.wards.slice(0, 4).join(", ")}
                          {z.wards.length > 4 ? ` (+${z.wards.length - 4} phường/xã)` : ""}
                        </p>
                      </td>
                      <td className="p-3 text-right tabular-nums">
                        {z.shippingFeeOverride !== null && z.shippingFeeOverride !== undefined
                          ? formatVnd(z.shippingFeeOverride)
                          : "Mặc định tiệm"}
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => void toggleZoneActive(z)}
                          className={`border px-2 py-0.5 text-[10px] uppercase rounded-none ${
                            z.isActive
                              ? "border-[#24402f] bg-[#24402f]/10 text-[#24402f]"
                              : "border-[#8f2f29] text-[#8f2f29]"
                          }`}
                        >
                          {z.isActive ? "Đang giao" : "Tạm ngưng"}
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditZone(z)}
                            aria-label="Sửa địa bàn"
                            className="border border-[#24402f]/30 p-1.5 hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteZone(z)}
                            aria-label="Xóa địa bàn"
                            className="border border-[#8f2f29]/40 p-1.5 text-[#8f2f29] hover:bg-[#8f2f29] hover:text-[#ede4d0] rounded-none"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile-First Touch Cards for Shipper or Narrow Screens */}
          <div className={isShipperMode ? "grid gap-4 md:grid-cols-2" : "grid gap-4 lg:hidden"}>
            {deliveryQueue.map((o) => (
              <div
                key={o.id}
                className="flex flex-col justify-between border-2 border-[#a9873f]/60 bg-[#f6f1e4] p-4 text-xs text-[#24402f] rounded-none"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-[#a9873f]/30 pb-2.5">
                    <div>
                      <p className="font-mono text-sm font-bold text-[#182c20]">{o.orderCode}</p>
                      <p className="text-[11px] text-[#24402f]/75">
                        {o.deliveryDate} · {o.deliverySlot} ({o.deliveryType})
                      </p>
                    </div>
                    <span className="border border-[#24402f] bg-[#24402f] px-2 py-0.5 text-[10px] uppercase text-[#ede4d0] rounded-none">
                      {ORDER_STATUS_LABELS[o.status] || o.status}
                    </span>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <p className="text-sm font-semibold">{o.recipientName}</p>
                    <a
                      href={`tel:${o.recipientPhone.replace(/[^0-9+]/g, "")}`}
                      className="inline-flex items-center gap-1.5 border border-[#24402f]/30 bg-[#ede4d0] px-2.5 py-1.5 font-mono text-xs font-semibold text-[#182c20] rounded-none"
                    >
                      <Phone size={13} /> Gọi nhận hoa: {o.recipientPhone}
                    </a>
                    <p className="flex items-start gap-1.5 pt-1 text-[12px] leading-relaxed">
                      <MapPin size={14} className="mt-0.5 shrink-0 text-[#a9873f]" />
                      <span>{o.deliveryAddress}</span>
                    </p>
                    <p className="text-[11px]">
                      Thu hộ (COD):{" "}
                      <strong className="text-sm tabular-nums">
                        {o.paymentStatus === "paid"
                          ? "0đ (Đã thanh toán)"
                          : formatVnd(o.totalAmount)}
                      </strong>
                    </p>
                    {o.deliveryIssueNote ? (
                      <p className="border-l-2 border-[#8f2f29] bg-[#8f2f29]/10 px-2 py-1 text-[11px] text-[#8f2f29]">
                        Ghi chú giao: {o.deliveryIssueNote}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 space-y-2 border-t border-[#a9873f]/30 pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={
                        quickBusyId === o.id || o.status === "shipping" || o.status === "delivered"
                      }
                      onClick={() =>
                        void quickShipperAction(
                          o,
                          "shipping",
                          "Shipper đã nhận hoa và đang xuất giao hỏa tốc.",
                        )
                      }
                      className="flex min-h-11 items-center justify-center gap-1.5 border border-[#24402f] bg-[#ede4d0] px-3 text-xs font-semibold text-[#24402f] disabled:opacity-45 rounded-none"
                    >
                      <Truck size={15} /> Đang đi giao
                    </button>
                    <button
                      type="button"
                      disabled={quickBusyId === o.id || o.status === "delivered"}
                      onClick={() =>
                        void quickShipperAction(
                          o,
                          "delivered",
                          "Shipper đã giao hoa tận tay người nhận.",
                        )
                      }
                      className="flex min-h-11 items-center justify-center gap-1.5 bg-[#24402f] px-3 text-xs font-semibold text-[#ede4d0] disabled:opacity-45 rounded-none"
                    >
                      <CheckCircle2 size={15} /> Đã giao xong
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      disabled={o.status === "delivered" || o.status === "cancelled"}
                      onClick={() => toggleGpsWatch(o)}
                      className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-45 rounded-none ${
                        gpsOrderId === o.id
                          ? "border-[#24402f] bg-[#24402f] text-[#f6d38b]"
                          : "border-[#a9873f] bg-[#ede4d0] text-[#24402f] hover:bg-[#a9873f] hover:text-[#182c20]"
                      }`}
                    >
                      {gpsOrderId === o.id ? <Radio size={12} /> : <Navigation size={12} />}
                      {gpsOrderId === o.id
                        ? "Đang phát GPS (Bấm để dừng)"
                        : "Bật chia sẻ GPS trực tiếp"}
                    </button>
                    {["Khách chưa nghe máy", "Hẹn giao lại sau 30p"].map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        disabled={quickBusyId === o.id}
                        onClick={() => void quickIssueNote(o, reason)}
                        className="border border-[#8f2f29]/45 px-2.5 py-1 text-[11px] text-[#8f2f29] hover:bg-[#8f2f29] hover:text-[#ede4d0] rounded-none"
                      >
                        + {reason}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => openAssign(o)}
                      className="ml-auto border border-[#a9873f] px-2.5 py-1 text-[11px] text-[#24402f] rounded-none"
                    >
                      Ghi chú khác
                    </button>
                  </div>
                  {gpsOrderId === o.id && gpsCoords && (
                    <p className="border-l-2 border-[#24402f] bg-[#ede4d0] px-2.5 py-1 font-mono text-[10px] text-[#182c20] tabular-nums">
                      GPS trực tiếp: {gpsCoords.lat}, {gpsCoords.lng} · lúc {gpsCoords.at}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Dispatch Table for Non-Shipper Staff */}
          {!isShipperMode && (
            <div className="hidden overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] lg:block rounded-none">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase">
                  <tr>
                    <th className="p-3">Mã đơn</th>
                    <th className="p-3">Địa chỉ & Khung giờ</th>
                    <th className="p-3">Shipper phụ trách</th>
                    <th className="p-3">Mã vận đơn</th>
                    <th className="p-3 text-right">Phí ship</th>
                    <th className="p-3">Ghi chú giao</th>
                    <th className="p-3 text-right">Điều phối</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#a9873f]/20">
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3 font-semibold">{o.orderCode}</td>
                      <td className="p-3">
                        <p>{o.deliveryAddress}</p>
                        <p className="text-[11px] text-[#24402f]/65">
                          {o.deliveryDate} · {o.deliverySlot}
                        </p>
                      </td>
                      <td className="p-3">{o.shipperName || "Chưa gán"}</td>
                      <td className="p-3 font-mono">{o.trackingCode || "—"}</td>
                      <td className="p-3 text-right tabular-nums">{formatVnd(o.shippingFee)}</td>
                      <td className="p-3 text-[#8f2f29]">{o.deliveryIssueNote || "Bình thường"}</td>
                      <td className="p-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={o.status === "delivered" || o.status === "cancelled"}
                            onClick={() => toggleGpsWatch(o)}
                            className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] disabled:opacity-45 rounded-none ${
                              gpsOrderId === o.id
                                ? "border-[#24402f] bg-[#24402f] text-[#f6d38b]"
                                : "border-[#a9873f] text-[#24402f] hover:bg-[#a9873f] hover:text-[#182c20]"
                            }`}
                          >
                            <Navigation size={11} /> {gpsOrderId === o.id ? "Dừng GPS" : "Phát GPS"}
                          </button>
                          <button
                            type="button"
                            onClick={() => openAssign(o)}
                            className="inline-flex items-center gap-1 border border-[#24402f] px-2.5 py-1 text-[11px] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                          >
                            <Truck size={12} /> Gán shipper
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {editingOrder && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <form
            onSubmit={saveShipping}
            className="w-full max-w-md space-y-3 border border-[#a9873f] bg-[#ede4d0] p-6 text-xs text-[#24402f] rounded-none"
          >
            <h3 className="font-display text-2xl">Gán Vận Chuyển · {editingOrder.orderCode}</h3>
            <div>
              <label className="block uppercase text-[#24402f]/70">Shipper phụ trách</label>
              <input
                value={shipperName}
                onChange={(e) => setShipperName(e.target.value)}
                list="shipper-suggestions"
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
              <datalist id="shipper-suggestions">
                {shippers.map((s) => (
                  <option key={s.id} value={s.fullName} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block uppercase text-[#24402f]/70">Mã vận đơn</label>
              <input
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div>
              <label className="block uppercase text-[#24402f]/70">Phí vận chuyển (VNĐ)</label>
              <CurrencyInput
                value={shippingFee}
                onValueChange={(clean) => setShippingFee(clean)}
                className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
              />
            </div>
            <div>
              <label className="block uppercase text-[#24402f]/70">
                Ghi chú sự cố giao hàng (nếu có)
              </label>
              <textarea
                rows={2}
                value={issueNote}
                onChange={(e) => setIssueNote(e.target.value)}
                className="mt-1 w-full border border-[#a9873f]/50 bg-[#f6f1e4] p-2 rounded-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingOrder(null)}
                className="rounded-none"
              >
                Hủy
              </Button>
              <Button type="submit" className="bg-[#24402f] text-[#ede4d0] rounded-none">
                Lưu điều phối
              </Button>
            </div>
          </form>
        </div>
      )}

      {zoneModalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <form
            onSubmit={handleSaveZone}
            className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto border border-[#a9873f] bg-[#ede4d0] p-6 text-xs text-[#24402f] rounded-none"
          >
            <div className="flex items-center justify-between border-b border-[#a9873f]/35 pb-2.5">
              <h3 className="font-display text-2xl">
                {editingZone
                  ? `Sửa Địa Bàn · ${editingZone.district}`
                  : "Thêm Địa Bàn Giao Hoa Mới"}
              </h3>
              <button type="button" onClick={() => setZoneModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block uppercase text-[#24402f]/70">Tỉnh / Thành phố *</label>
                <input
                  required
                  value={zProvince}
                  onChange={(e) => setZProvince(e.target.value)}
                  list="province-suggestions"
                  placeholder="Ví dụ: Hà Nội"
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
                <datalist id="province-suggestions">
                  {zoneProvinces.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">Quận / Huyện *</label>
                <input
                  required
                  value={zDistrict}
                  onChange={(e) => setZDistrict(e.target.value)}
                  placeholder="Ví dụ: Quận Hoàn Kiếm"
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">
                  Phí ship riêng (VNĐ — trống = mặc định)
                </label>
                <CurrencyInput
                  value={zFeeOverride}
                  onValueChange={(clean) => setZFeeOverride(clean)}
                  placeholder="VD: 25000"
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
                />
              </div>
              <div>
                <label className="block uppercase text-[#24402f]/70">Thứ tự ưu tiên</label>
                <input
                  type="number"
                  min={0}
                  value={zSortOrder}
                  onChange={(e) => setZSortOrder(e.target.value)}
                  className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block uppercase text-[#24402f]/70">
                Danh sách Phường / Xã (mỗi dòng 1 phường hoặc cách bằng dấu phẩy) *
              </label>
              <textarea
                rows={5}
                required
                value={zWardsText}
                onChange={(e) => setZWardsText(e.target.value)}
                placeholder={"Phường Hàng Bông\nPhường Hàng Đào\nPhường Cửa Đông"}
                className="mt-1 w-full border border-[#a9873f]/50 bg-[#f6f1e4] p-3 leading-relaxed rounded-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 pt-1">
              <input
                type="checkbox"
                checked={zIsActive}
                onChange={(e) => setZIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#24402f] rounded-none"
              />
              <span>Kích hoạt hiển thị địa bàn này ở trang Đặt hàng</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setZoneModalOpen(false)}
                className="rounded-none"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={savingZone}
                className="bg-[#24402f] text-[#ede4d0] rounded-none"
              >
                {savingZone ? "Đang lưu..." : "Lưu địa bàn"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
