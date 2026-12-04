"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronRight,
  Clock,
  Heart,
  MapPin,
  MessageSquareText,
  Minus,
  Play,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  ThumbsUp,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { ProductRecord } from "@/db/store";
import type { Category, Product, Species } from "@/lib/data";
import { formatVnd } from "@/lib/data";
import {
  buildCareInstructions,
  buildFloralSpecs,
  buildProductGallery,
  buildVariantGroups,
  getReviewsForProduct,
  type SeedReview,
} from "@/lib/product-details";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";

function toCartBaseProduct(p: ProductRecord): Product {
  return {
    id: p.id,
    name: p.name,
    price: p.price,
    category: p.categoryName as Category,
    species: p.species as Species[],
    image: p.image,
    ...(p.thumb ? { thumb: p.thumb } : {}),
    gallery: p.gallery,
    ...(p.tag ? { tag: p.tag } : {}),
    desc: p.desc,
    variants: p.variants.map((v) => ({ id: v.id, label: v.label, surcharge: v.surcharge })),
  };
}

export function ProductDetailClient({
  product,
  initialReviews,
  relatedProducts,
}: {
  product: ProductRecord;
  initialReviews: SeedReview[];
  relatedProducts: ProductRecord[];
}) {
  const router = useRouter();
  const { add } = useCart();
  const { user, favoriteIds, toggleFavorite } = useAuth();

  const cartProduct = useMemo(() => toCartBaseProduct(product), [product]);
  const gallery = useMemo(() => buildProductGallery(cartProduct), [cartProduct]);
  const variantGroups = useMemo(() => buildVariantGroups(cartProduct), [cartProduct]);
  const specs = useMemo(() => buildFloralSpecs(cartProduct), [cartProduct]);
  const careSteps = useMemo(() => buildCareInstructions(cartProduct), [cartProduct]);

  const [activeAngle, setActiveAngle] = useState(0);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const group of variantGroups) {
      if (group.options[0]) init[group.name] = group.options[0].id;
    }
    return init;
  });
  const [selectedOffer, setSelectedOffer] = useState<"combo1" | "combo2">("combo1");
  const [deliveryMode, setDeliveryMode] = useState<"express" | "pickup">("express");
  const [qty, setQty] = useState(1);

  const [reviews, setReviews] = useState<SeedReview[]>(() =>
    getReviewsForProduct(product.id, initialReviews),
  );
  const [reviewFilter, setReviewFilter] = useState<"all" | "5" | "4" | "3" | "text" | "media">(
    "all",
  );
  const [helpfulIds, setHelpfulIds] = useState<string[]>([]);
  const [lightboxMedia, setLightboxMedia] = useState<{
    kind: "image" | "video";
    url: string;
    poster?: string;
  } | null>(null);

  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const variantSurcharge = useMemo(() => {
    let total = 0;
    for (const group of variantGroups) {
      const chosenId = selectedVariants[group.name];
      const opt = group.options.find((o) => o.id === chosenId);
      if (opt) total += opt.surcharge;
    }
    return total;
  }, [variantGroups, selectedVariants]);

  const variantSummaryLabel = useMemo(() => {
    const parts: string[] = [];
    for (const group of variantGroups) {
      const chosenId = selectedVariants[group.name];
      const opt = group.options.find((o) => o.id === chosenId);
      if (opt) parts.push(opt.label);
    }
    return parts.join(" · ");
  }, [variantGroups, selectedVariants]);

  const offerDiscount =
    selectedOffer === "combo2" ? Math.round((product.price + variantSurcharge) * 0.1) : 0;
  const finalUnitPrice = Math.max(0, product.price + variantSurcharge - offerDiscount);
  const isFavorited = favoriteIds.includes(product.id);

  const currentMedia = gallery[activeAngle] ?? gallery[0]!;

  const avgRating = useMemo(() => {
    if (!reviews.length) return 5.0;
    const sum = reviews.reduce((s, r) => s + r.rating, 0);
    return Math.round((sum / reviews.length) * 10) / 10;
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (reviewFilter === "5") return r.rating === 5;
      if (reviewFilter === "4") return r.rating === 4;
      if (reviewFilter === "3") return r.rating <= 3;
      if (reviewFilter === "text") return r.comment.trim().length > 0;
      if (reviewFilter === "media") return r.media.length > 0;
      return true;
    });
  }, [reviews, reviewFilter]);

  function buildConfiguredCartItem(): Product {
    const variantKey = Object.values(selectedVariants).filter(Boolean).join("-");
    return {
      ...cartProduct,
      id: variantKey ? `${product.id}::${variantKey}` : product.id,
      name: variantSummaryLabel ? `${product.name} (${variantSummaryLabel})` : product.name,
      price: finalUnitPrice,
    };
  }

  function handleAddToCart(openDrawer = true) {
    if (product.stock <= 0) {
      toast.error("Mẫu hoa này hiện tạm hết hoa tươi trong ngày.");
      return;
    }
    const item = buildConfiguredCartItem();
    add(item, qty, openDrawer);
    if (!openDrawer) {
      router.push("/thanh-toan");
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push(`/dangnhap?next=${encodeURIComponent(`/sanpham/${product.slug}`)}`);
      return;
    }
    if (newComment.trim().length < 6) {
      toast.error("Vui lòng chia sẻ cảm nhận tối thiểu 6 ký tự.");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          rating: newRating,
          variantSummary: variantSummaryLabel || "Tiêu chuẩn",
          comment: newComment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message ?? "Chưa gửi được đánh giá.");
        return;
      }
      setReviews((prev) => [data.review, ...prev]);
      setNewComment("");
      setNewRating(5);
      toast.success("Cảm ơn bạn đã gửi cảm nhận về tiệm Hương Ly.");
    } catch {
      toast.error("Có lỗi kết nối khi gửi đánh giá.");
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="shop-surface min-h-screen text-[#24402f]">
      <div className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6">
        {/* Breadcrumb */}
        <nav
          aria-label="Đường dẫn"
          className="mb-6 flex flex-wrap items-center gap-2 text-xs text-[#24402f]/75"
        >
          <Link href="/" className="hover:text-[#a9873f] hover:underline">
            Trang chủ
          </Link>
          <ChevronRight size={13} />
          <Link href="/cuahang" className="hover:text-[#a9873f] hover:underline">
            Cửa hàng
          </Link>
          <ChevronRight size={13} />
          <Link
            href={`/cuahang/${product.categorySlug}`}
            className="hover:text-[#a9873f] hover:underline"
          >
            {product.categoryName}
          </Link>
          <ChevronRight size={13} />
          <span className="font-medium text-[#24402f]">{product.name}</span>
        </nav>

        {/* UPPER SECTION: FPT Shop-inspired layout adapted for Phố Cổ Luxury Floristry */}
        <section className="grid gap-8 border border-[#a9873f]/35 bg-[#e3d8c1]/65 p-5 lg:grid-cols-12 lg:p-8 rounded-none">
          {/* Left column: Multi-angle Botanical Gallery + Optional Video + Highlights */}
          <div className="lg:col-span-6 space-y-4">
            <div className="relative aspect-square w-full overflow-hidden border border-[#a9873f]/45 bg-[#ede4d0] p-4 rounded-none">
              {product.tag && (
                <span className="absolute left-4 top-4 z-10 border border-[#a9873f] bg-[#24402f] px-3 py-1 font-display text-sm italic text-[#ede4d0] rounded-none">
                  {product.tag}
                </span>
              )}
              {currentMedia.kind === "video" ? (
                <video
                  key={currentMedia.url}
                  src={currentMedia.url}
                  poster={currentMedia.poster}
                  controls
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="h-full w-full object-cover rounded-none"
                />
              ) : (
                <img
                  src={currentMedia.url}
                  alt={`${product.name} — ${currentMedia.label}`}
                  className="h-full w-full object-contain transition duration-300"
                />
              )}
            </div>

            {/* Thumbnail Strip */}
            <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-6">
              {gallery.map((item, idx) => {
                const active = idx === activeAngle;
                return (
                  <button
                    key={`${item.label}-${idx}`}
                    type="button"
                    onClick={() => setActiveAngle(idx)}
                    aria-label={item.label}
                    className={`group relative aspect-square overflow-hidden border p-1 transition rounded-none ${
                      active
                        ? "border-[#24402f] bg-[#ede4d0] ring-1 ring-[#24402f]"
                        : "border-[#a9873f]/35 bg-[#ede4d0]/70 hover:border-[#24402f]/60"
                    }`}
                  >
                    <img
                      src={item.kind === "video" ? item.poster || product.image : item.url}
                      alt={item.label}
                      className="h-full w-full object-cover"
                    />
                    {item.kind === "video" && (
                      <span className="absolute inset-0 grid place-items-center bg-[#24402f]/40 text-[#ede4d0]">
                        <Play size={16} fill="currentColor" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <p className="text-[11px] uppercase tracking-wider text-[#24402f]/70">
              Góc xem: <strong className="text-[#24402f]">{currentMedia.label}</strong>
            </p>

            {/* Quick Floral Highlights Box (replacing FPT Shop's "Thông số nổi bật") */}
            <div className="border border-[#a9873f]/35 bg-[#ede4d0] p-4 rounded-none">
              <div className="mb-3 flex items-center justify-between border-b border-[#a9873f]/25 pb-2">
                <h2 className="font-display text-xl font-medium text-[#24402f]">Đặc Điểm Bó Hoa</h2>
                <a
                  href="#chi-tiet-bo-hoa"
                  className="text-xs underline underline-offset-4 hover:text-[#a9873f]"
                >
                  Xem thông số chi tiết
                </a>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div className="border border-[#24402f]/10 bg-[#e3d8c1]/50 p-2.5 rounded-none">
                  <p className="text-[10px] uppercase text-[#a9873f]">Loài hoa chính</p>
                  <p className="mt-1 font-medium leading-snug">{specs.mainSpecies}</p>
                </div>
                <div className="border border-[#24402f]/10 bg-[#e3d8c1]/50 p-2.5 rounded-none">
                  <p className="text-[10px] uppercase text-[#a9873f]">Độ bền tươi</p>
                  <p className="mt-1 font-medium leading-snug">
                    {product.freshnessDays || specs.freshnessDays}
                  </p>
                </div>
                <div className="border border-[#24402f]/10 bg-[#e3d8c1]/50 p-2.5 rounded-none">
                  <p className="text-[10px] uppercase text-[#a9873f]">Nguồn hoa</p>
                  <p className="mt-1 font-medium leading-snug">{product.origin || specs.origin}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Pricing, Variants, Offers, Delivery Options, Buy Actions */}
          <div className="lg:col-span-6 space-y-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#a9873f]">
                {product.categoryName} · Mã {product.slug.toUpperCase()}
              </p>
              <h1 className="mt-1.5 font-display text-4xl font-medium leading-tight text-[#24402f] sm:text-[42px]">
                {product.name}
              </h1>

              {/* Rating + Sold Count + Stock */}
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#24402f]/80">
                <a
                  href="#danh-gia-khach-hang"
                  className="flex items-center gap-1.5 hover:text-[#24402f]"
                >
                  <span className="font-semibold text-[#a9873f] tabular-nums">
                    {avgRating.toFixed(1)}
                  </span>
                  <span className="flex text-[#a9873f]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={13}
                        fill={i < Math.round(avgRating) ? "currentColor" : "none"}
                      />
                    ))}
                  </span>
                  <span className="underline underline-offset-4">({reviews.length} đánh giá)</span>
                </a>
                <span className="h-3.5 w-px bg-[#24402f]/20" />
                <span className="tabular-nums">
                  Đã trao gửi: <strong>{product.soldCount}</strong> bó
                </span>
                <span className="h-3.5 w-px bg-[#24402f]/20" />
                <span
                  className={product.stock > 5 ? "text-[#24402f]" : "font-medium text-[#8f2f29]"}
                >
                  {product.stock > 0
                    ? `Sẵn sàng ${product.stock} bó hôm nay`
                    : "Tạm hết hoa trong ngày"}
                </span>
              </div>
            </div>

            {/* Pricing Panel */}
            <div className="border border-[#a9873f]/45 bg-[#ede4d0] p-4 rounded-none">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-display text-4xl font-semibold text-[#24402f] tabular-nums">
                  {formatVnd(finalUnitPrice)}
                </span>
                {((typeof product.originalPrice === "number" &&
                  product.originalPrice > product.price) ||
                  offerDiscount > 0) && (
                  <>
                    <span className="text-sm text-[#24402f]/50 line-through tabular-nums">
                      {formatVnd(
                        typeof product.originalPrice === "number" &&
                          product.originalPrice > product.price
                          ? product.originalPrice + variantSurcharge
                          : product.price + variantSurcharge,
                      )}
                    </span>
                    {typeof product.originalPrice === "number" &&
                      product.originalPrice > product.price && (
                        <span className="border border-[#8f2f29]/50 bg-[#8f2f29] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#ede4d0] rounded-none">
                          Giảm{" "}
                          {Math.round(
                            ((product.originalPrice - product.price) / product.originalPrice) * 100,
                          )}
                          %
                        </span>
                      )}
                  </>
                )}
                {product.isPreorder && (
                  <span className="border border-[#a9873f] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#24402f] rounded-none">
                    Đặt trước 24h
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs text-[#24402f]/75">{product.desc}</p>
            </div>

            {/* Floristry Variant Selectors */}
            {variantGroups.map((group) => (
              <div key={group.name} className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-[#24402f]/80">
                  {group.name}
                </p>
                <div className="flex flex-wrap gap-2">
                  {group.options.map((opt) => {
                    const active = selectedVariants[group.name] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setSelectedVariants((prev) => ({ ...prev, [group.name]: opt.id }))
                        }
                        className={`border px-3.5 py-2 text-left text-xs transition rounded-none ${
                          active
                            ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                            : "border-[#a9873f]/45 bg-[#ede4d0] text-[#24402f] hover:border-[#24402f]"
                        }`}
                      >
                        <span className="block font-medium">{opt.label}</span>
                        {opt.surcharge > 0 && (
                          <span className="text-[10px] opacity-80 tabular-nums">
                            +{formatVnd(opt.surcharge)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Special Bouquet Offers Box (Khuyến mãi đi kèm - Vintage Phố Cổ style) */}
            <div className="border border-[#a9873f]/50 bg-[#ede4d0] p-4 rounded-none">
              <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#24402f]">
                <Sparkles size={14} className="text-[#a9873f]" />
                Ưu Đãi Tiệm Hoa Phố Cổ
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setSelectedOffer("combo1")}
                  className={`flex w-full items-start justify-between gap-3 border p-3 text-left text-xs transition rounded-none ${
                    selectedOffer === "combo1"
                      ? "border-[#24402f] bg-[#e3d8c1]"
                      : "border-[#a9873f]/30 bg-transparent hover:border-[#24402f]/50"
                  }`}
                >
                  <div>
                    <p className="font-medium text-[#24402f]">
                      Đặc quyền 1 · Thiệp giấy dó viết tay & niêm phong sáp ong HL
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#24402f]/75">
                      Tặng kèm 01 gói dưỡng hoa Chrysal Hà Lan giúp hoa bền tươi đến 5 ngày.
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-[#a9873f]">Miễn phí</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedOffer("combo2")}
                  className={`flex w-full items-start justify-between gap-3 border p-3 text-left text-xs transition rounded-none ${
                    selectedOffer === "combo2"
                      ? "border-[#24402f] bg-[#e3d8c1]"
                      : "border-[#a9873f]/30 bg-transparent hover:border-[#24402f]/50"
                  }`}
                >
                  <div>
                    <p className="font-medium text-[#24402f]">
                      Đặc quyền 2 · Giảm 10% đơn này khi đặt giao hỏa tốc trong ngày
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#24402f]/75">
                      Gửi ảnh thành phẩm bó hoa qua Zalo/điện thoại trước khi shipper rời tiệm.
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-[#8f2f29]">-10%</span>
                </button>
              </div>
            </div>

            {/* Delivery Options */}
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-[#24402f]/80">
                Hình thức giao nhận tại Hà Nội
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setDeliveryMode("express")}
                  className={`flex items-start gap-2.5 border p-3 text-left text-xs transition rounded-none ${
                    deliveryMode === "express"
                      ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                      : "border-[#a9873f]/45 bg-[#ede4d0] text-[#24402f]"
                  }`}
                >
                  <Truck size={16} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium">Giao hỏa tốc nội thành 2h</p>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      Giữ ẩm gốc, giao tận tay người nhận
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryMode("pickup")}
                  className={`flex items-start gap-2.5 border p-3 text-left text-xs transition rounded-none ${
                    deliveryMode === "pickup"
                      ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                      : "border-[#a9873f]/45 bg-[#ede4d0] text-[#24402f]"
                  }`}
                >
                  <MapPin size={16} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium">Nhận tại tiệm 17 Ngũ Nhạc</p>
                    <p className="mt-0.5 text-[11px] opacity-80">Mở cửa 7:00 – 21:00 mỗi ngày</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Quantity & CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center border border-[#24402f]/35 bg-[#ede4d0] rounded-none">
                <button
                  type="button"
                  aria-label="Giảm số lượng"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="grid h-11 w-10 place-items-center text-[#24402f] hover:bg-[#24402f]/10 rounded-none"
                >
                  <Minus size={14} />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">{qty}</span>
                <button
                  type="button"
                  aria-label="Tăng số lượng"
                  onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  className="grid h-11 w-10 place-items-center text-[#24402f] hover:bg-[#24402f]/10 rounded-none"
                >
                  <Plus size={14} />
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => handleAddToCart(true)}
                className="h-11 flex-1 border-[#24402f] bg-transparent px-5 text-xs uppercase tracking-wider text-[#24402f] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
              >
                <ShoppingBag size={15} className="mr-2" />
                Thêm vào giỏ
              </Button>

              <Button
                type="button"
                onClick={() => handleAddToCart(false)}
                className="h-11 flex-1 bg-[#24402f] px-5 text-xs uppercase tracking-wider text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
              >
                Đặt hoa ngay
              </Button>

              <button
                type="button"
                aria-label="Yêu thích"
                onClick={() => toggleFavorite(product.id)}
                className={`grid h-11 w-11 place-items-center border transition rounded-none ${
                  isFavorited
                    ? "border-[#8f2f29] bg-[#8f2f29]/10 text-[#8f2f29]"
                    : "border-[#24402f]/30 bg-[#ede4d0] text-[#24402f] hover:border-[#24402f]"
                }`}
              >
                <Heart size={18} fill={isFavorited ? "currentColor" : "none"} />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#a9873f]/30 pt-3 text-[11px] text-[#24402f]/80">
              <div className="flex flex-wrap gap-4">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#a9873f]" /> Cam kết hoa tươi cắt sáng sớm
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock size={14} className="text-[#a9873f]" /> Gửi ảnh bó hoa trước khi giao
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("huongly:open-chat", {
                      detail: {
                        product: {
                          id: product.id,
                          name: product.name,
                          price: finalUnitPrice,
                          categoryName: product.categoryName,
                        },
                      },
                    }),
                  )
                }
                className="text-left text-xs font-medium text-[#24402f] underline decoration-[#a9873f] underline-offset-4 transition hover:text-[#8d6b23]"
              >
                Cần tư vấn thêm về bó hoa này? Hỏi Trợ Lý Shop Hương Ly →
              </button>
            </div>
          </div>
        </section>

        {/* LOWER SECTION: Shopee-inspired modular info adapted to Hương Ly Phố Cổ */}
        <div className="mt-8 space-y-6">
          {/* 1. Shop Identity Bar */}
          <section className="flex flex-wrap items-center justify-between gap-6 border border-[#a9873f]/35 bg-[#e3d8c1]/75 p-5 rounded-none">
            <div className="flex items-center gap-4">
              <img
                src={gallery[gallery.length - 1]?.url || product.image}
                alt="Hương Ly · Tiệm Hoa Phố Cổ"
                className="h-14 w-14 shrink-0 rounded-full border border-[#a9873f] object-cover"
              />
              <div>
                <p className="font-display text-2xl font-medium text-[#24402f]">
                  Hương Ly · Tiệm Hoa Phố Cổ
                </p>
                <p className="text-xs text-[#24402f]/75">
                  17 phố Ngũ Nhạc, Hoàng Mai, Hà Nội · Hoạt động từ 2003
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link
                    href="/lienhe"
                    className="inline-flex items-center gap-1.5 border border-[#24402f] bg-[#24402f] px-3 py-1.5 text-xs text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
                  >
                    <MessageSquareText size={13} /> Nhắn Tiệm Đặt Riêng
                  </Link>
                  <Link
                    href="/cuahang"
                    className="inline-flex items-center gap-1.5 border border-[#24402f]/40 px-3 py-1.5 text-xs text-[#24402f] transition hover:bg-[#24402f]/10 rounded-none"
                  >
                    <Store size={13} /> Xem Cửa Hàng
                  </Link>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-xs sm:grid-cols-3">
              <div>
                <span className="block text-[#24402f]/65">Tỉ lệ phản hồi</span>
                <strong className="text-sm text-[#24402f] tabular-nums">99% (trong 10 phút)</strong>
              </div>
              <div>
                <span className="block text-[#24402f]/65">Mẫu hoa hiện có</span>
                <strong className="text-sm text-[#24402f] tabular-nums">52+ tác phẩm</strong>
              </div>
              <div>
                <span className="block text-[#24402f]/65">Thương hiệu</span>
                <strong className="text-sm text-[#24402f]">Hơn 22 năm tại Hà Nội</strong>
              </div>
            </div>
          </section>

          {/* 2. Chi Tiết Bó Hoa (Floral Specifications Table) */}
          <section
            id="chi-tiet-bo-hoa"
            className="border border-[#a9873f]/35 bg-[#ede4d0] p-6 rounded-none"
          >
            <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-3xl text-[#24402f]">
              Chi Tiết Bó Hoa
            </h2>
            <dl className="mt-4 divide-y divide-[#a9873f]/20 text-sm">
              {[
                ["Danh mục", product.categoryName],
                ["Loài hoa chủ đạo", specs.mainSpecies],
                ["Tầng hương đặc trưng", product.scentProfile || specs.scentProfile],
                ["Độ bền tươi trung bình", product.freshnessDays || specs.freshnessDays],
                ["Kích thước ước tính", product.dimensions || specs.dimensions],
                ["Chất liệu giấy gói", specs.wrappingMaterial],
                ["Nguồn tuyển chọn", product.origin || specs.origin],
                ["Gửi từ tiệm", specs.dispatchFrom],
              ].map(([label, value]) => (
                <div key={label} className="grid gap-2 py-3 sm:grid-cols-4">
                  <dt className="text-xs uppercase tracking-wider text-[#24402f]/65">{label}</dt>
                  <dd className="sm:col-span-3 font-medium text-[#24402f]">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 3. Mô Tả, Câu Chuyện & Hướng Dẫn Chăm Hoa */}
          <section className="grid gap-6 border border-[#a9873f]/35 bg-[#ede4d0] p-6 lg:grid-cols-12 rounded-none">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="font-display text-3xl text-[#24402f]">Câu Chuyện & Ý Nghĩa Bó Hoa</h2>
              <p className="text-sm leading-relaxed text-[#24402f]/85">
                {product.story ||
                  `Mỗi sáng sớm tại góc phố cổ 17 Ngũ Nhạc, nghệ nhân tiệm Hương Ly chọn lựa từng cành hoa đạt độ hé nụ vừa vặn nhất để kết nên tác phẩm ${product.name}.`}
              </p>
              <p className="text-sm leading-relaxed text-[#24402f]/85">{product.desc}</p>
            </div>
            <div className="lg:col-span-5 border-t border-[#a9873f]/25 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <h3 className="font-display text-2xl text-[#24402f]">Hướng Dẫn Chăm Hoa Tươi Lâu</h3>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#24402f]/85">
                {careSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check size={14} className="mt-0.5 shrink-0 text-[#a9873f]" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 4. Đánh Giá & Cảm Nhận Khách Hàng */}
          <section
            id="danh-gia-khach-hang"
            className="border border-[#a9873f]/35 bg-[#ede4d0] p-6 rounded-none"
          >
            <h2 className="font-display text-3xl text-[#24402f]">Đánh Giá & Cảm Nhận Khách Hàng</h2>

            {/* Rating Summary & Filter Bar */}
            <div className="mt-4 flex flex-col gap-5 border border-[#a9873f]/35 bg-[#e3d8c1]/65 p-5 md:flex-row md:items-center rounded-none">
              <div className="shrink-0 pr-6 md:border-r md:border-[#a9873f]/30">
                <p className="font-display text-4xl font-semibold text-[#24402f] tabular-nums">
                  {avgRating.toFixed(1)}{" "}
                  <span className="text-lg font-normal text-[#24402f]/70">trên 5</span>
                </p>
                <div className="mt-1 flex gap-1 text-[#a9873f]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={16}
                      fill={i < Math.round(avgRating) ? "currentColor" : "none"}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { key: "all", label: `Tất cả (${reviews.length})` },
                  { key: "5", label: `5 Sao (${reviews.filter((r) => r.rating === 5).length})` },
                  { key: "4", label: `4 Sao (${reviews.filter((r) => r.rating === 4).length})` },
                  { key: "3", label: `≤ 3 Sao (${reviews.filter((r) => r.rating <= 3).length})` },
                  { key: "text", label: "Có Bình Luận" },
                  {
                    key: "media",
                    label: `Có Hình Ảnh / Video (${reviews.filter((r) => r.media.length > 0).length})`,
                  },
                ].map((tab) => {
                  const active = reviewFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setReviewFilter(tab.key as typeof reviewFilter)}
                      className={`border px-3.5 py-2 text-xs transition rounded-none ${
                        active
                          ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                          : "border-[#a9873f]/40 bg-[#ede4d0] text-[#24402f] hover:border-[#24402f]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Review Submission Form */}
            <form
              onSubmit={handleSubmitReview}
              className="mt-5 border border-[#a9873f]/30 bg-[#e3d8c1]/35 p-4 rounded-none"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-display text-xl text-[#24402f]">
                  Gửi cảm nhận của bạn về mẫu hoa này
                </p>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setNewRating(star)}
                      aria-label={`Chọn ${star} sao`}
                      className="p-0.5 text-[#a9873f]"
                    >
                      <Star size={17} fill={star <= newRating ? "currentColor" : "none"} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <textarea
                  rows={2}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder={
                    user
                      ? "Chia sẻ độ tươi, mùi hương và cách gói của tiệm Hương Ly..."
                      : "Đăng nhập để chia sẻ cảm nhận thực tế về bó hoa..."
                  }
                  className="flex-1 border border-[#a9873f]/45 bg-[#ede4d0] p-3 text-xs text-[#24402f] placeholder:text-[#24402f]/45 focus:border-[#24402f] focus:outline-none rounded-none"
                />
                <Button
                  type="submit"
                  disabled={submittingReview}
                  className="h-auto bg-[#24402f] px-5 py-3 text-xs uppercase tracking-wider text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                >
                  {user
                    ? submittingReview
                      ? "Đang gửi..."
                      : "Gửi đánh giá"
                    : "Đăng nhập để đánh giá"}
                </Button>
              </div>
            </form>

            {/* Review List */}
            <div className="mt-6 divide-y divide-[#a9873f]/25">
              {filteredReviews.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#24402f]/65">
                  Chưa có đánh giá nào khớp bộ lọc này.
                </p>
              ) : (
                filteredReviews.map((rev) => {
                  const voted = helpfulIds.includes(rev.id);
                  return (
                    <article key={rev.id} className="py-5">
                      <div className="flex items-start gap-3.5">
                        <img
                          src={rev.authorAvatar}
                          alt={rev.authorName}
                          className="h-10 w-10 shrink-0 rounded-full border border-[#a9873f]/60 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-medium text-[#24402f]">{rev.authorName}</p>
                            <span className="text-[11px] text-[#24402f]/60 tabular-nums">
                              {new Date(rev.createdAt).toLocaleDateString("vi-VN")}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-xs text-[#a9873f]">
                            <span className="flex">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  size={12}
                                  fill={i < rev.rating ? "currentColor" : "none"}
                                />
                              ))}
                            </span>
                            <span className="text-[#24402f]/65">
                              | Phân loại: {rev.variantSummary}
                            </span>
                          </div>
                          <p className="mt-2.5 text-sm leading-relaxed text-[#24402f]/90">
                            {rev.comment}
                          </p>

                          {(rev as SeedReview & { adminReply?: string | null }).adminReply && (
                            <div className="mt-3 border-l-2 border-[#a9873f] bg-[#e3d8c1]/70 px-3.5 py-2.5 text-xs text-[#24402f] rounded-none">
                              <p className="font-semibold uppercase tracking-wider text-[10px] text-[#a9873f]">
                                Phản hồi từ Tiệm Hoa Hương Ly
                              </p>
                              <p className="mt-1 leading-relaxed">
                                {(rev as SeedReview & { adminReply?: string | null }).adminReply}
                              </p>
                            </div>
                          )}

                          {rev.media.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2.5">
                              {rev.media.map((m, idx) => (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setLightboxMedia(m)}
                                  className="relative h-20 w-20 overflow-hidden border border-[#a9873f]/45 bg-[#e3d8c1] rounded-none"
                                >
                                  <img
                                    src={m.kind === "video" ? m.poster || product.image : m.url}
                                    alt="Ảnh thực tế từ khách hàng"
                                    className="h-full w-full object-cover"
                                  />
                                  {m.kind === "video" && (
                                    <span className="absolute inset-0 grid place-items-center bg-[#24402f]/40 text-[#ede4d0]">
                                      <Play size={16} fill="currentColor" />
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setHelpfulIds((ids) =>
                                ids.includes(rev.id)
                                  ? ids.filter((x) => x !== rev.id)
                                  : [...ids, rev.id],
                              )
                            }
                            className={`mt-3 inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] transition rounded-none ${
                              voted
                                ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                                : "border-[#a9873f]/35 text-[#24402f]/75 hover:border-[#24402f]"
                            }`}
                          >
                            <ThumbsUp size={12} /> Hữu ích ({rev.helpfulCount + (voted ? 1 : 0)})
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          {/* 5. Sản Phẩm Tương Tự */}
          {relatedProducts.length > 0 && (
            <section className="pt-4">
              <div className="mb-4 flex items-end justify-between border-b border-[#a9873f]/35 pb-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#a9873f]">
                    Gợi ý cùng phong vị
                  </p>
                  <h2 className="font-display text-3xl text-[#24402f]">Tác Phẩm Tương Tự</h2>
                </div>
                <Link
                  href={`/cuahang/${product.categorySlug}`}
                  className="text-xs underline underline-offset-4 hover:text-[#a9873f]"
                >
                  Xem toàn bộ {product.categoryName}
                </Link>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {relatedProducts.map((rel) => (
                  <Link
                    key={rel.id}
                    href={`/sanpham/${rel.slug}`}
                    className="group border border-[#a9873f]/35 bg-[#e3d8c1] p-3.5 transition hover:border-[#24402f] rounded-none"
                  >
                    <div className="aspect-square overflow-hidden border border-[#a9873f]/25 bg-[#ede4d0] p-3 rounded-none">
                      <img
                        src={rel.image}
                        alt={rel.name}
                        className="h-full w-full object-contain transition duration-300 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-3 text-[10px] uppercase text-[#a9873f]">{rel.categoryName}</p>
                    <h3 className="mt-1 font-display text-2xl leading-tight text-[#24402f]">
                      {rel.name}
                    </h3>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2 text-sm font-medium text-[#24402f] tabular-nums">
                      <span>{formatVnd(rel.price)}</span>
                      {typeof rel.originalPrice === "number" && rel.originalPrice > rel.price && (
                        <span className="text-xs font-normal text-[#24402f]/50 line-through">
                          {formatVnd(rel.originalPrice)}
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Media Lightbox Modal (strictly sharp-edged rounded-none) */}
      {lightboxMedia && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4"
          onClick={() => setLightboxMedia(null)}
        >
          <div
            className="relative w-full max-w-2xl border border-[#a9873f] bg-[#ede4d0] p-4 rounded-none"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxMedia(null)}
              aria-label="Đóng xem ảnh"
              className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center border border-[#24402f]/40 bg-[#ede4d0] text-[#24402f] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
            >
              <X size={16} />
            </button>
            {lightboxMedia.kind === "video" ? (
              <video
                src={lightboxMedia.url}
                poster={lightboxMedia.poster}
                controls
                autoPlay
                className="max-h-[75vh] w-full object-contain rounded-none"
              />
            ) : (
              <img
                src={lightboxMedia.url}
                alt="Hình ảnh khách hàng"
                className="max-h-[75vh] w-full object-contain rounded-none"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
