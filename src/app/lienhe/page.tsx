"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { MessageSquare, PhoneCall, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { CurrencyInput } from "@/components/ui/currency-input";
import { categories, formatVnd, streets } from "@/lib/data";

type PrefilledProduct = {
  id: string;
  slug: string;
  name: string;
  price: number;
  originalPrice: number | null;
  image: string;
  categoryName: string;
  species: string[];
};

function LienHeContent() {
  const searchParams = useSearchParams();
  const sanphamParam = searchParams.get("sanpham")?.trim() || "";
  const kenhParam = searchParams.get("kenh")?.trim() || "";

  const [formTab, setFormTab] = useState<"contact" | "custom">("contact");
  const [selectedProduct, setSelectedProduct] = useState<PrefilledProduct | null>(null);
  const [topicOptions, setTopicOptions] = useState<string[]>(() =>
    categories.filter((c) => c !== "Tất cả"),
  );

  // Contact form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [topic, setTopic] = useState<string>(categories[1] || "Hoa bó");
  const [msg, setMsg] = useState("");
  const [sendingContact, setSendingContact] = useState(false);

  // Bespoke custom floral design form state (Module 11)
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cEmail, setCEmail] = useState("");
  const [cBudget, setCBudget] = useState("1500000");
  const [cPalette, setCPalette] = useState("Trắng kem, Vàng bơ & Xanh lá bạc");
  const [cFlowers, setCFlowers] = useState("Hoa hồng cổ Đà Lạt, Mẫu đơn & Cúc Tana");
  const [cRefImage, setCRefImage] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [sendingCustom, setSendingCustom] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/categories", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !Array.isArray(data?.categories)) return;
        const dbNames = (data.categories as { name: string }[]).map((c) => c.name);
        setTopicOptions((prev) => Array.from(new Set([...dbNames, ...prev])));
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!sanphamParam) {
      setSelectedProduct(null);
      return;
    }
    let active = true;
    fetch(`/api/products/${encodeURIComponent(sanphamParam)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.product) return;
        const p = data.product as PrefilledProduct;
        setSelectedProduct(p);
        const channelLabel =
          kenhParam.toLowerCase() === "zalo"
            ? "Zalo Bot Hương Ly"
            : kenhParam
              ? kenhParam
              : "Website";
        const quickTopic = `Đặt nhanh: ${p.name}`;
        setTopicOptions((prev) => Array.from(new Set([quickTopic, p.categoryName, ...prev])));
        setTopic(quickTopic);
        setMsg((prev) =>
          prev.trim()
            ? prev
            : `Mình muốn đặt mẫu: ${p.name} (${formatVnd(p.price)}) [Kênh: ${channelLabel}].\nĐịa chỉ nhận hoa: \nKhung giờ giao & lời chúc thiệp: `,
        );
        setCBudget(String(p.price));
        if (p.species?.length) setCFlowers(p.species.join(", "));
        setCDesc((prev) =>
          prev.trim()
            ? prev
            : `Thiết kế theo cảm hứng mẫu ${p.name} (${formatVnd(p.price)}) từ ${channelLabel}.`,
        );
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [sanphamParam, kenhParam]);

  const submitContact = async (e: FormEvent) => {
    e.preventDefault();
    if (sendingContact) return;
    setSendingContact(true);
    try {
      const effectiveTopic = selectedProduct
        ? `${topic} · ${formatVnd(selectedProduct.price)}${kenhParam ? ` · Kênh ${kenhParam}` : ""}`
        : topic;
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, topic: effectiveTopic, message: msg }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Chưa gửi được lời nhắn.");
        return;
      }
      toast.success("Đã gửi yêu cầu đặt & lời nhắn!", {
        description:
          "Đơn tư vấn đã lưu hệ thống & báo nhóm vận hành. Thợ hoa Hương Ly sẽ gọi xác nhận ngay.",
      });
      setName("");
      setPhone("");
      setMsg("");
      setTopic(topicOptions[0] || "Hoa bó");
    } catch {
      toast.error("Kết nối tạm gián đoạn, vui lòng gọi 0964 851 720.");
    } finally {
      setSendingContact(false);
    }
  };

  const submitCustomRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (sendingCustom) return;
    setSendingCustom(true);
    try {
      const res = await fetch("/api/custom-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: cName,
          customerPhone: cPhone,
          customerEmail: cEmail || undefined,
          budget: Number(cBudget || 1000000),
          colorPalette: cPalette,
          preferredFlowers: cFlowers,
          description: cDesc,
          referenceImages: cRefImage.trim() ? [cRefImage.trim()] : [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Chưa gửi được yêu cầu đặt hoa riêng.");
        return;
      }
      toast.success("Đã tiếp nhận yêu cầu thiết kế hoa riêng!", {
        description:
          "Nghệ nhân cắm hoa sẽ phác thảo ý tưởng & báo giá chi tiết qua Zalo 0964 851 720.",
      });
      setCName("");
      setCPhone("");
      setCEmail("");
      setCDesc("");
      setCRefImage("");
    } catch {
      toast.error("Có lỗi kết nối máy chủ.");
    } finally {
      setSendingCustom(false);
    }
  };

  return (
    <>
      <section className="grain bg-cream text-cream-foreground">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <p className="text-xs uppercase tracking-[0.3em] opacity-70">
            Số 05 · Liên hệ & Đặt riêng
          </p>
          <h1 className="mt-3 text-6xl md:text-7xl">Ghé tiệm, hoặc nhắn trước</h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed opacity-80">
            Hoa cắt mỗi sáng — đặt trước 15 giờ để nhận hoa trong ngày nội thành Hà Nội.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <div className="overflow-hidden border border-border rounded-none">
              <img
                src={streets[0]!.src}
                alt="Tiệm hoa Hương Ly"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
            <div className="mt-8 space-y-3 text-[15px] leading-relaxed">
              <p>
                <span className="text-xs uppercase tracking-[0.25em] text-accent">Địa chỉ: </span>
                17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội
              </p>
              <p>
                <span className="text-xs uppercase tracking-[0.25em] text-accent">
                  Hotline & Zalo:{" "}
                </span>
                <a
                  href="tel:0964851720"
                  className="font-medium underline underline-offset-4 hover:text-primary"
                >
                  0964 851 720
                </a>
              </p>
              <p>
                <span className="text-xs uppercase tracking-[0.25em] text-accent">Email: </span>
                lienhe@huongly.vn
              </p>
              <p>
                <span className="text-xs uppercase tracking-[0.25em] text-accent">
                  Giờ mở cửa:{" "}
                </span>
                7h00 – 21h00, mỗi ngày (kể cả ngày lễ)
              </p>
              <p className="text-sm text-muted-foreground">
                Đổi hoa nếu héo trong 24 giờ · Giao hỏa tốc nội thành · Gửi ảnh bó hoa trước khi
                giao
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="tel:0964851720"
                className="inline-flex items-center gap-2 rounded-none border border-primary bg-primary px-5 py-2.5 text-xs uppercase tracking-wider text-primary-foreground transition hover:bg-primary/90"
              >
                <PhoneCall size={14} /> Gọi ngay 0964 851 720
              </a>
              <a
                href="https://zalo.me/0964851720"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-none border border-border px-5 py-2.5 text-xs uppercase tracking-wider transition hover:border-primary"
              >
                <MessageSquare size={14} /> Nhắn Zalo chủ tiệm
              </a>
            </div>
          </div>

          <div className="rounded-none border border-border bg-card p-6 sm:p-8">
            {/* Compact Selected Product Card when navigated from Zalo/Web quick link (?sanpham=<slug>) */}
            {selectedProduct && (
              <div className="mb-6 flex items-center gap-4 border border-[#a9873f] bg-[#e3d8c1]/80 p-3.5 text-[#24402f] rounded-none">
                <img
                  src={selectedProduct.image}
                  alt={selectedProduct.name}
                  className="h-16 w-16 shrink-0 border border-[#a9873f]/50 bg-[#ede4d0] object-contain p-1 rounded-none"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#a9873f]">
                    Mẫu hoa đã chọn {kenhParam ? `· Từ ${kenhParam.toUpperCase()}` : ""}
                  </p>
                  <Link
                    href={`/sanpham/${selectedProduct.slug}`}
                    className="block truncate font-display text-xl font-medium hover:underline"
                  >
                    {selectedProduct.name}
                  </Link>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                    <span className="text-sm font-semibold tabular-nums">
                      {formatVnd(selectedProduct.price)}
                    </span>
                    {selectedProduct.originalPrice &&
                      selectedProduct.originalPrice > selectedProduct.price && (
                        <span className="text-xs text-[#24402f]/55 line-through tabular-nums">
                          {formatVnd(selectedProduct.originalPrice)}
                        </span>
                      )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  aria-label="Bỏ chọn mẫu hoa"
                  className="border border-[#24402f]/25 p-1.5 text-[#24402f]/70 hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Switch between General Contact and Custom Bespoke Design */}
            <div className="mb-6 grid grid-cols-2 border border-border rounded-none">
              <button
                type="button"
                onClick={() => setFormTab("contact")}
                className={`py-3 text-xs font-medium uppercase tracking-wider transition rounded-none ${
                  formTab === "contact"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted/30"
                }`}
              >
                {selectedProduct ? "Chốt đặt nhanh mẫu này" : "Gửi lời nhắn tư vấn"}
              </button>
              <button
                type="button"
                onClick={() => setFormTab("custom")}
                className={`flex items-center justify-center gap-1.5 py-3 text-xs font-medium uppercase tracking-wider transition rounded-none ${
                  formTab === "custom"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted/30"
                }`}
              >
                <Sparkles size={13} /> Đặt hoa theo yêu cầu
              </button>
            </div>

            {formTab === "contact" ? (
              <form onSubmit={submitContact}>
                <h2 className="font-display text-3xl sm:text-4xl">
                  {selectedProduct ? "Xác nhận đặt mẫu hoa" : "Gửi lời nhắn cho tiệm"}
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Điền vài dòng — thợ hoa Hương Ly sẽ gọi lại để chốt hoa và giờ giao.
                </p>
                <div className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="lh-ten"
                      className="text-xs uppercase tracking-[0.2em] text-muted-foreground"
                    >
                      Họ tên
                    </label>
                    <input
                      id="lh-ten"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="mt-1 h-11 w-full rounded-none border border-input bg-transparent px-3"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lh-dt"
                      className="text-xs uppercase tracking-[0.2em] text-muted-foreground"
                    >
                      Số điện thoại
                    </label>
                    <input
                      id="lh-dt"
                      required
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0964 851 720"
                      className="mt-1 h-11 w-full rounded-none border border-input bg-transparent px-3"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lh-chu-de"
                      className="text-xs uppercase tracking-[0.2em] text-muted-foreground"
                    >
                      Bạn quan tâm đến
                    </label>
                    <select
                      id="lh-chu-de"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="mt-1 h-11 w-full rounded-none border border-input bg-card px-3"
                    >
                      {topicOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                      <option value="Khác">Khác</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="lh-loi-nhan"
                      className="text-xs uppercase tracking-[0.2em] text-muted-foreground"
                    >
                      Lời nhắn & địa chỉ giao
                    </label>
                    <textarea
                      id="lh-loi-nhan"
                      required
                      rows={4}
                      value={msg}
                      onChange={(e) => setMsg(e.target.value)}
                      placeholder="Ví dụ: bó hồng cho mẹ, giao sáng thứ bảy…"
                      className="mt-1 w-full rounded-none border border-input bg-transparent px-3 py-2"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={sendingContact}
                  className="mt-6 h-12 w-full rounded-none bg-primary text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                >
                  {sendingContact ? "Đang gửi lời nhắn..." : "Gửi lời nhắn"}
                </button>
              </form>
            ) : (
              <form onSubmit={submitCustomRequest}>
                <h2 className="font-display text-3xl sm:text-4xl">Đặt hoa thiết kế riêng</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Mô tả ngân sách, bảng màu và loài hoa bạn yêu thích — tiệm sẽ cắm riêng theo gu
                  Phố Cổ.
                </p>
                <div className="mt-5 space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Họ tên *
                      </label>
                      <input
                        required
                        value={cName}
                        onChange={(e) => setCName(e.target.value)}
                        className="mt-1 h-10 w-full rounded-none border border-input bg-transparent px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Số điện thoại *
                      </label>
                      <input
                        required
                        type="tel"
                        value={cPhone}
                        onChange={(e) => setCPhone(e.target.value)}
                        className="mt-1 h-10 w-full rounded-none border border-input bg-transparent px-3 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Email (tuỳ chọn)
                      </label>
                      <input
                        type="email"
                        value={cEmail}
                        onChange={(e) => setCEmail(e.target.value)}
                        className="mt-1 h-10 w-full rounded-none border border-input bg-transparent px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Ngân sách dự kiến (VNĐ) *
                      </label>
                      <CurrencyInput
                        required
                        value={cBudget}
                        onValueChange={(clean) => setCBudget(clean)}
                        className="mt-1 h-10 w-full rounded-none border border-input bg-transparent px-3 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Tông màu chủ đạo
                      </label>
                      <input
                        value={cPalette}
                        onChange={(e) => setCPalette(e.target.value)}
                        className="mt-1 h-10 w-full rounded-none border border-input bg-transparent px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Loài hoa ưu tiên
                      </label>
                      <input
                        value={cFlowers}
                        onChange={(e) => setCFlowers(e.target.value)}
                        className="mt-1 h-10 w-full rounded-none border border-input bg-transparent px-3 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      Link ảnh mẫu tham khảo (nếu có)
                    </label>
                    <input
                      value={cRefImage}
                      onChange={(e) => setCRefImage(e.target.value)}
                      placeholder="https://..."
                      className="mt-1 h-10 w-full rounded-none border border-input bg-transparent px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      Mô tả chi tiết dịp tặng & phong cách *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={cDesc}
                      onChange={(e) => setCDesc(e.target.value)}
                      placeholder="Ví dụ: Hoa cầm tay cô dâu phong cách tối giản thanh lịch, gói lụa tơ tằm..."
                      className="mt-1 w-full rounded-none border border-input bg-transparent px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={sendingCustom}
                  className="mt-6 h-12 w-full rounded-none bg-primary text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                >
                  {sendingCustom ? "Đang gửi yêu cầu..." : "Gửi yêu cầu thiết kế riêng"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}

export default function LienHePage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] bg-background" />}>
      <LienHeContent />
    </Suspense>
  );
}
