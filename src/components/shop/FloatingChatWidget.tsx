"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Markdown from "react-markdown";
import QRCode from "qrcode";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  QrCode,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { formatVnd, type Product } from "@/lib/data";
import mascotHuongLy from "@/assets/mascot-huongly.png";
import mascotHuongLyWave from "@/assets/mascot-huongly-wave.png";
import mascotHuongLyInvite from "@/assets/mascot-huongly-invite.png";

type ChatTab = "assistant" | "zalo_direct" | "zalo_bot";
type MascotPose = "idle" | "wave" | "invite";

type ProductContext = {
  id: string;
  name: string;
  price: number;
  categoryName?: string;
};

type ChatProductCard = {
  id: string;
  slug: string;
  name: string;
  price: number;
  image: string;
  categoryName: string;
  species: string[];
  desc: string;
};

type ChatMessage = {
  id: string;
  sender: "user" | "bot";
  text: string;
  products?: ChatProductCard[];
};

const HOTLINE_PHONE = "0964 851 720";
const ZALO_LINK = "https://zalo.me/0964851720";
const ZALO_BOT_PHONE = "0766 139 201";
const ZALO_BOT_LINK = "https://zalo.me/0766139201";
const DEFAULT_ZALO_BOT_DRAFT =
  "Chào Trợ Lý Zalo Hương Ly, mình muốn được tư vấn chọn hoa tươi / quà tặng kèm phù hợp ngân sách hôm nay ạ.";

function formatPhoneSpaced(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return raw;
}

function buildZaloPrefilledHref(baseUrl: string, draft: string): string {
  const cleanUrl = (baseUrl || ZALO_BOT_LINK).trim();
  const cleanDraft = draft.trim();
  if (!cleanDraft) return cleanUrl;
  const sep = cleanUrl.includes("?") ? "&" : "?";
  return `${cleanUrl}${sep}text=${encodeURIComponent(cleanDraft)}`;
}

const QUICK_PROMPTS = [
  {
    label: "Tư vấn theo ngân sách",
    prompt:
      "Tư vấn giúp mình mẫu hoa tươi phù hợp theo ngân sách khoảng 700.000đ - 1.200.000đ nhé.",
    action: "send" as const,
  },
  {
    label: "Giao hỏa tốc 2h",
    prompt: "Tiệm có nhận bó và giao hỏa tốc nội thành Hà Nội trong 2 giờ hôm nay không?",
    action: "send" as const,
  },
  {
    label: "Tra cứu đơn hàng",
    prompt: "Kiểm tra giúp mình trạng thái đơn hàng mã ",
    action: "prefill" as const,
  },
];

function toCartProduct(card: ChatProductCard): Product {
  return {
    id: card.id,
    name: card.name,
    category: (card.categoryName || "Hoa bó") as Product["category"],
    species: (card.species?.length ? card.species : ["Hoa hồng"]) as Product["species"],
    price: card.price,
    image: card.image,
    desc: card.desc || card.name,
  };
}

export function FloatingChatWidget() {
  const pathname = usePathname();
  const { add, lines, subtotal, open: cartOpen } = useCart();
  const prefersReducedMotion = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [waveBurst, setWaveBurst] = useState(false);
  const [proactiveVisible, setProactiveVisible] = useState(false);
  const [proactiveDismissed, setProactiveDismissed] = useState(false);

  const [tab, setTab] = useState<ChatTab>("assistant");
  const [productContext, setProductContext] = useState<ProductContext | null>(null);
  const [zaloQrUrl, setZaloQrUrl] = useState<string | null>(null);
  const [zaloBotQrUrl, setZaloBotQrUrl] = useState<string | null>(null);
  const [allowPageContext, setAllowPageContext] = useState(false);
  const [sessionKey] = useState(
    () => `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
  );
  const [zaloInfo, setZaloInfo] = useState({
    ownerLink: ZALO_LINK,
    phone: HOTLINE_PHONE,
    botLink: ZALO_BOT_LINK,
    botPhone: ZALO_BOT_PHONE,
    botQrPayload: ZALO_BOT_LINK,
    starterMessage: DEFAULT_ZALO_BOT_DRAFT,
    botLabel: "Zalo Hương Ly Phố Cổ",
  });
  const [zaloDraftText, setZaloDraftText] = useState(DEFAULT_ZALO_BOT_DRAFT);

  const [assistantMsgs, setAssistantMsgs] = useState<ChatMessage[]>([
    {
      id: "init-a",
      sender: "bot",
      text: "Chào bạn ghé Hương Ly · 17 Ngũ Nhạc! Mình là Trợ Lý Chọn Hoa. Bạn muốn tìm hoa tặng dịp nào hay cần gợi ý theo ngân sách?",
    },
  ]);

  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (open || proactiveDismissed || pathname?.startsWith("/admin")) return;
    const timer = setTimeout(() => {
      setProactiveVisible(true);
    }, 4500);
    return () => clearTimeout(timer);
  }, [open, proactiveDismissed, pathname]);

  useEffect(() => {
    if (open || hovered || prefersReducedMotion || pathname?.startsWith("/admin")) {
      setWaveBurst(false);
      return;
    }

    let hideTimer: ReturnType<typeof setTimeout> | null = null;
    const triggerWave = () => {
      setWaveBurst(true);
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        setWaveBurst(false);
      }, 2600);
    };

    const initialTimer = setTimeout(triggerWave, 1400);
    const cycleTimer = setInterval(triggerWave, 9500);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(cycleTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [open, hovered, prefersReducedMotion, pathname]);

  useEffect(() => {
    let active = true;
    fetch("/api/zalo-link", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const ownerLink = data.ownerLink || ZALO_LINK;
        const botLink = data.botLink || ZALO_BOT_LINK;
        const starter = data.starterMessage || DEFAULT_ZALO_BOT_DRAFT;
        setZaloInfo({
          ownerLink,
          phone: formatPhoneSpaced(data.ownerPhone || data.phone || HOTLINE_PHONE),
          botLink,
          botPhone: formatPhoneSpaced(data.botPhone || ZALO_BOT_PHONE),
          botQrPayload: data.botQrPayload || botLink,
          starterMessage: starter,
          botLabel: data.botLabel || "Zalo Hương Ly Phố Cổ",
        });
        setZaloDraftText((prev) => (prev === DEFAULT_ZALO_BOT_DRAFT ? starter : prev));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    QRCode.toDataURL(zaloInfo.ownerLink || ZALO_LINK, {
      width: 200,
      margin: 1,
      color: { dark: "#24402f", light: "#ede4d0" },
    })
      .then((url) => setZaloQrUrl(url))
      .catch(() => {});
  }, [zaloInfo.ownerLink]);

  useEffect(() => {
    QRCode.toDataURL(zaloInfo.botQrPayload || ZALO_BOT_LINK, {
      width: 200,
      margin: 1,
      color: { dark: "#24402f", light: "#ede4d0" },
    })
      .then((url) => setZaloBotQrUrl(url))
      .catch(() => {});
  }, [zaloInfo.botQrPayload]);

  useEffect(() => {
    function handleOpenChat(ev: Event) {
      const custom = ev as CustomEvent<{ product?: ProductContext }>;
      const prod = custom.detail?.product ?? null;
      setOpen(true);
      setTab("assistant");
      if (prod) {
        setProductContext(prod);
        setAssistantMsgs((prev) => [
          ...prev,
          {
            id: `ctx-${Date.now()}`,
            sender: "bot",
            text: `Bạn đang xem tác phẩm "${prod.name}". Bạn cần mình tư vấn độ bền tươi, cách chọn thiệp viết tay hay thay đổi giấy gói mộc cho mẫu này?`,
          },
        ]);
      }
    }

    window.addEventListener("huongly:open-chat", handleOpenChat);
    return () => window.removeEventListener("huongly:open-chat", handleOpenChat);
  }, []);

  if (pathname?.startsWith("/admin") || (cartOpen && !open)) {
    return null;
  }

  async function submitMessage(rawText: string) {
    const clean = rawText.trim();
    if (!clean || sending) return;

    const historySnapshot = assistantMsgs
      .filter((m) => m.id !== "init-a")
      .slice(-6)
      .map((m) => ({ role: m.sender, text: m.text }));

    const newMsg: ChatMessage = { id: `u-${Date.now()}`, sender: "user", text: clean };
    setAssistantMsgs((prev) => [...prev, newMsg]);
    setInputText("");
    setSending(true);

    try {
      const pageContextPayload = allowPageContext
        ? {
            pathname,
            pageTitle: typeof document !== "undefined" ? document.title : "",
            cartContext: {
              items: lines.map((l) => ({
                name: l.product.name,
                quantity: l.qty,
                price: l.product.price,
              })),
              subtotal,
            },
          }
        : undefined;

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tab: "assistant",
          message: clean,
          sessionKey,
          ...(historySnapshot.length > 0 ? { history: historySnapshot } : {}),
          ...(productContext ? { productContext } : {}),
          ...(pageContextPayload ? { pageContext: pageContextPayload } : {}),
        }),
      });
      const data = await res.json();
      const cards = Array.isArray(data.products) ? (data.products as ChatProductCard[]) : undefined;
      const botMsg: ChatMessage = {
        id: `b-${Date.now()}`,
        sender: "bot",
        text: data.reply || "Xin lỗi, vui lòng gọi trực tiếp 0964 851 720 để được hỗ trợ ngay.",
        ...(cards && cards.length > 0 ? { products: cards } : {}),
      };
      setAssistantMsgs((prev) => [...prev, botMsg]);
    } catch {
      const fallbackMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: "bot",
        text: "Kết nối tạm gián đoạn. Bạn có thể nhắn Zalo hoặc gọi 0964 851 720 nhé.",
      };
      setAssistantMsgs((p) => [...p, fallbackMsg]);
    } finally {
      setSending(false);
    }
  }

  function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    void submitMessage(inputText);
  }

  function handleQuickOpenPrompt(prompt: string) {
    setHovered(false);
    setOpen(true);
    setTab("assistant");
    void submitMessage(prompt);
  }

  async function handleCopyZaloDraft(openedChat = false) {
    const clean = zaloDraftText.trim();
    if (!clean) return;
    try {
      await navigator.clipboard?.writeText(clean);
      toast.success(
        openedChat
          ? "Đã điền sẵn & sao chép tin nhắn gợi ý — bạn chỉ việc Dán & Gửi trong Zalo nhé!"
          : "Đã sao chép tin nhắn gợi ý để dán vào Zalo.",
      );
    } catch {
      if (openedChat) {
        toast.info("Mở Zalo Bot tư vấn — bạn có thể gửi ngay nội dung gợi ý nhé.");
      }
    }
  }

  const activePose: MascotPose = hovered ? "invite" : waveBurst ? "wave" : "idle";
  const showBubble = hovered || waveBurst || (proactiveVisible && !proactiveDismissed);
  const speechText = hovered
    ? "Ly đang sẵn sàng chọn hoa theo dịp & ngân sách cho bạn nè!"
    : pathname?.startsWith("/sanpham/")
      ? "Bó hoa này đang có sẵn sáng nay, hỏi Ly tư vấn thêm nha!"
      : waveBurst
        ? "Hương Ly xin chào! Cần tìm bó hoa thật ưng ý hôm nay không?"
        : "Chào bạn, tìm hoa cùng Ly nha!";

  return (
    <div className="fixed bottom-3 right-3 z-50 sm:bottom-5 sm:right-5">
      {!open ? (
        <div
          className="relative flex flex-col items-end"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setHovered(false);
            }
          }}
        >
          {/* Interactive Speech Bubble constrained safely on mobile */}
          <AnimatePresence>
            {showBubble && (
              <motion.div
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.96 }}
                animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.96 }}
                transition={{ duration: 0.22 }}
                className={`relative mb-2 mr-1 max-w-[calc(100vw-24px)] border border-[#a9873f] bg-[#f6f1e4] px-3 py-2 text-left text-[11px] leading-snug text-[#24402f] shadow-xl rounded-none transition-[width] duration-200 ${
                  hovered ? "w-64" : "w-52 sm:w-56"
                }`}
              >
                <button
                  type="button"
                  aria-label="Ẩn lời chào"
                  onClick={(e) => {
                    e.stopPropagation();
                    setProactiveDismissed(true);
                    setWaveBurst(false);
                    setHovered(false);
                  }}
                  className="float-right ml-1.5 text-[#24402f]/50 hover:text-[#24402f]"
                >
                  <X size={12} />
                </button>
                <p className="font-medium text-[#182c20]">{speechText}</p>
                {hovered && (
                  <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[#a9873f]/25 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickOpenPrompt(
                          "Gợi ý giúp mình bó hoa tươi theo dịp tặng & ngân sách khoảng 700.000đ - 1.200.000đ nhé.",
                        )
                      }
                      className="border border-[#24402f]/35 bg-[#ede4d0] px-2 py-1 text-[10px] font-semibold text-[#24402f] transition hover:border-[#24402f] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                    >
                      Gợi ý hoa theo dịp
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleQuickOpenPrompt(
                          "Tiệm có nhận bó và giao hỏa tốc nội thành Hà Nội trong 2 giờ hôm nay không?",
                        )
                      }
                      className="border border-[#a9873f] bg-[#24402f] px-2 py-1 text-[10px] font-semibold text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
                    >
                      Giao hỏa tốc 2h
                    </button>
                  </div>
                )}
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1.5 right-6 h-3 w-3 rotate-45 border-b border-r border-[#a9873f] bg-[#f6f1e4]"
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Animated Ao Dai Mascot + Label Trigger */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Mở hộp thoại tư vấn Hương Ly"
            className="group flex flex-col items-end focus:outline-none"
          >
            <div className="relative -mb-1.5 mr-1.5 sm:-mb-2 sm:mr-2">
              <motion.div
                aria-hidden="true"
                animate={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : hovered
                      ? { opacity: 0.72, scale: 1.08 }
                      : waveBurst
                        ? { opacity: 0.48, scale: [0.95, 1.05, 0.98] }
                        : { opacity: 0.16, scale: 0.95 }
                }
                transition={{ duration: 0.35 }}
                className="pointer-events-none absolute inset-x-1 bottom-2 top-3 -z-10 bg-[radial-gradient(circle,rgba(246,211,139,0.55)_0%,rgba(169,135,63,0.18)_48%,transparent_75%)] blur-md"
              />

              <AnimatePresence>
                {!prefersReducedMotion && (waveBurst || hovered) && (
                  <motion.span
                    initial={{ opacity: 0, y: 6, scale: 0.6 }}
                    animate={{
                      opacity: [0, 1, 0.85, 0],
                      y: [-2, -14, -20],
                      scale: [0.7, 1.15, 0.9],
                    }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.8, repeat: hovered ? Infinity : 1 }}
                    className="pointer-events-none absolute -left-2 top-3 z-20 text-[#f6d38b] drop-shadow-[0_2px_6px_rgba(24,44,32,0.7)]"
                  >
                    <Sparkles size={14} />
                  </motion.span>
                )}
              </AnimatePresence>

              <motion.div
                animate={
                  prefersReducedMotion
                    ? { y: 0, rotate: 0, scale: 1 }
                    : activePose === "invite"
                      ? { y: -8, rotate: -1.8, scale: 1.055 }
                      : activePose === "wave"
                        ? {
                            y: [0, -7, -2, -6, 0],
                            rotate: [0, 2.4, -1.8, 1.6, 0],
                            scale: [1, 1.03, 1.01, 1.03, 1],
                          }
                        : { y: [0, -3, 0], rotate: [0, 0.7, 0, -0.5, 0], scale: 1 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : activePose === "invite"
                      ? { type: "spring", stiffness: 320, damping: 20 }
                      : activePose === "wave"
                        ? { duration: 1.35, repeat: 1, ease: "easeInOut" }
                        : { duration: 4.4, repeat: Infinity, ease: "easeInOut" }
                }
                className="pointer-events-none relative h-24 w-14 origin-bottom sm:h-44 sm:w-24"
              >
                <Image
                  src={mascotHuongLy}
                  alt="Linh vật Hương Ly mặc áo dài ôm bó hoa ly trắng"
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 h-full w-full select-none object-contain object-bottom drop-shadow-[0_8px_16px_rgba(24,44,32,0.34)] transition-opacity duration-200 ${
                    activePose === "idle" ? "opacity-100" : "opacity-0"
                  }`}
                  priority={false}
                />
                <Image
                  src={mascotHuongLyWave}
                  alt="Linh vật Hương Ly vẫy tay chào khách"
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 h-full w-full select-none object-contain object-bottom drop-shadow-[0_10px_18px_rgba(24,44,32,0.38)] transition-opacity duration-200 ${
                    activePose === "wave" ? "opacity-100" : "opacity-0"
                  }`}
                  priority={false}
                />
                <Image
                  src={mascotHuongLyInvite}
                  alt="Linh vật Hương Ly mời bạn xem gợi ý chọn hoa"
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 h-full w-full select-none object-contain object-bottom drop-shadow-[0_12px_22px_rgba(169,135,63,0.42)] transition-opacity duration-200 ${
                    activePose === "invite" ? "opacity-100" : "opacity-0"
                  }`}
                  priority={false}
                />
              </motion.div>
            </div>

            <span
              className={`flex items-center gap-1.5 border px-2.5 py-2 text-[11px] font-medium uppercase tracking-wider text-[#ede4d0] shadow-xl transition rounded-none sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-xs ${
                hovered
                  ? "border-[#f6d38b] bg-[#1a3023] shadow-[0_0_20px_rgba(246,211,139,0.4)]"
                  : waveBurst
                    ? "border-[#f6d38b]/80 bg-[#24402f] shadow-[0_0_14px_rgba(169,135,63,0.3)]"
                    : "border-[#a9873f] bg-[#24402f]"
              }`}
            >
              <span className="relative flex h-2 w-2">
                {!prefersReducedMotion && (
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f6d38b] opacity-75" />
                )}
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#a9873f]" />
              </span>
              <MessageCircle size={14} className="text-[#a9873f]" />
              <span>Tư Vấn Hương Ly</span>
            </span>
          </button>
        </div>
      ) : (
        <div className="flex h-[min(545px,78dvh)] w-[min(370px,calc(100vw-24px))] flex-col border border-[#a9873f] bg-[#ede4d0] text-[#24402f] shadow-2xl rounded-none">
          {/* Header with Mascot Avatar */}
          <div className="flex items-center justify-between border-b border-[#a9873f]/50 bg-[#24402f] px-3.5 py-2.5 text-[#ede4d0] sm:px-4 sm:py-3 rounded-none">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-[#a9873f] bg-[#f6f1e4] sm:h-10 sm:w-10">
                <Image
                  src={mascotHuongLy}
                  alt="Trợ lý Hương Ly"
                  referrerPolicy="no-referrer"
                  className="h-full w-full scale-125 object-cover object-top"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[10px] uppercase tracking-[0.18em] text-[#a9873f]">
                  Hương Ly Phố Cổ · {zaloInfo.phone}
                </p>
                <p className="truncate font-display text-base leading-tight sm:text-lg">
                  Hỗ Trợ Khách Hàng
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng hộp chat"
              onClick={() => setOpen(false)}
              className="grid h-8 w-8 shrink-0 place-items-center border border-[#a9873f]/40 text-[#ede4d0] hover:bg-[#a9873f] hover:text-[#182c20] rounded-none"
            >
              <X size={15} />
            </button>
          </div>

          {/* 3-Tab Switcher */}
          <div className="grid grid-cols-3 border-b border-[#a9873f]/40 bg-[#e3d8c1] text-[10px] font-medium rounded-none">
            {[
              { key: "assistant", label: "Trợ Lý Shop" },
              { key: "zalo_direct", label: "Nhắn chủ tiệm" },
              { key: "zalo_bot", label: "Trợ Lý Zalo" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key as ChatTab)}
                className={`border-r last:border-r-0 border-[#a9873f]/30 px-1.5 py-2.5 text-center transition rounded-none ${
                  tab === item.key
                    ? "bg-[#24402f] text-[#ede4d0]"
                    : "text-[#24402f] hover:bg-[#24402f]/10"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Content Area */}
          {tab === "zalo_direct" ? (
            <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto p-5 text-center">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#24402f]">
                <QrCode size={14} className="text-[#a9873f]" /> Kết nối trực tiếp chủ tiệm
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#a9873f]">
                Chủ tiệm Hương Ly · {zaloInfo.phone}
              </p>
              <p className="mt-1 text-xs text-[#24402f]/75">
                Nhắn gửi mẫu hoa riêng hoặc yêu cầu chụp ảnh bó hoa thật trước khi giao.
              </p>

              {zaloQrUrl && (
                <div className="my-3.5 border border-[#24402f]/30 bg-[#f6f1e4] p-2.5 rounded-none">
                  <img
                    src={zaloQrUrl}
                    alt={`Mã QR Zalo chủ tiệm Hương Ly ${zaloInfo.phone}`}
                    className="h-36 w-36 object-contain sm:h-40 sm:w-40 rounded-none"
                  />
                </div>
              )}

              <a
                href={zaloInfo.ownerLink}
                target="_blank"
                rel="noreferrer"
                className="flex h-10 w-full items-center justify-center gap-2 border border-[#24402f] bg-[#24402f] text-xs font-medium uppercase tracking-wider text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
              >
                Mở Zalo {zaloInfo.phone} <ExternalLink size={13} />
              </a>
            </div>
          ) : tab === "zalo_bot" ? (
            <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto p-5 text-center">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#24402f]">
                <QrCode size={14} className="text-[#a9873f]" /> Trợ Lý Zalo Tự Động
              </p>
              <p className="mt-1 text-[11px] font-medium text-[#8d6b23]">
                Zalo Bot Hương Ly · {zaloInfo.botPhone}
              </p>
              <p className="mt-1 text-xs text-[#24402f]/75">
                Quét mã QR hoặc bấm nút bên dưới để mở thẳng đoạn chat với Trợ Lý Zalo kèm lời chào
                gợi ý sẵn.
              </p>

              {zaloBotQrUrl && (
                <div className="my-3.5 border border-[#a9873f] bg-[#f6f1e4] p-2.5 shadow-sm rounded-none">
                  <img
                    src={zaloBotQrUrl}
                    alt={`Mã QR Trợ Lý Zalo ${zaloInfo.botPhone}`}
                    className="h-36 w-36 object-contain sm:h-40 sm:w-40 rounded-none"
                  />
                </div>
              )}

              <div className="mb-3 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 py-2 text-left rounded-none">
                <div className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-[#24402f]/70">
                  <span>Tin nhắn gợi ý sẵn</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyZaloDraft(false)}
                    className="inline-flex items-center gap-1 text-[#24402f] underline underline-offset-2 hover:text-[#8d6b23]"
                  >
                    <Copy size={11} /> Sao chép
                  </button>
                </div>
                <p className="text-[11px] leading-snug text-[#24402f]">{zaloDraftText}</p>
              </div>

              <a
                href={buildZaloPrefilledHref(zaloInfo.botLink, zaloDraftText)}
                target="_blank"
                rel="noreferrer"
                onClick={() => void handleCopyZaloDraft(true)}
                className="flex min-h-10 w-full items-center justify-center gap-2 border border-[#24402f] bg-[#24402f] px-3 py-2.5 text-xs font-semibold leading-tight text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
              >
                <span>Bấm vào đây để được nhận tư vấn qua Zalo</span>
                <ExternalLink size={13} className="shrink-0" />
              </a>

              <div className="mt-3 flex w-full items-center justify-between border-t border-[#a9873f]/25 pt-2.5 text-[10px] text-[#24402f]/75">
                <span className="flex items-center gap-1">
                  <MapPin size={11} className="text-[#a9873f]" />
                  Tra tiến độ đơn hàng:
                </span>
                <Link
                  href="/tracuu"
                  onClick={() => setOpen(false)}
                  className="font-semibold text-[#24402f] underline underline-offset-2 hover:text-[#a9873f]"
                >
                  Tra vận đơn →
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="border-b border-[#a9873f]/30 bg-[#f6f1e4] px-3 py-2 text-[11px] rounded-none">
                <label className="flex cursor-pointer items-center gap-2 text-[#24402f]">
                  <input
                    type="checkbox"
                    checked={allowPageContext}
                    onChange={(e) => setAllowPageContext(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#24402f] rounded-none"
                  />
                  <span>Cho phép Trợ Lý đọc trang &amp; giỏ hàng hiện tại</span>
                </label>
                {productContext && (
                  <div className="mt-1.5 flex items-center justify-between border-t border-[#a9873f]/20 pt-1.5">
                    <span className="truncate font-medium">
                      <Sparkles size={12} className="mr-1 inline text-[#a9873f]" />
                      Đang hỏi: {productContext.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setProductContext(null)}
                      className="ml-2 text-[10px] underline"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto p-3 text-xs sm:p-3.5">
                {assistantMsgs.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[90%] border px-3 py-2 leading-relaxed rounded-none ${
                        m.sender === "user"
                          ? "whitespace-pre-wrap border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                          : "border-[#a9873f]/45 bg-[#f6f1e4] text-[#24402f]"
                      }`}
                    >
                      {m.sender === "user" ? (
                        m.text
                      ) : (
                        <div className="space-y-1.5 text-xs leading-relaxed">
                          <Markdown
                            components={{
                              p: ({ children }) => <p className="m-0">{children}</p>,
                              ul: ({ children }) => (
                                <ul className="my-1 list-disc space-y-0.5 pl-4">{children}</ul>
                              ),
                              ol: ({ children }) => (
                                <ol className="my-1 list-decimal space-y-0.5 pl-4">{children}</ol>
                              ),
                              li: ({ children }) => <li>{children}</li>,
                              strong: ({ children }) => (
                                <strong className="font-semibold text-[#182c20]">{children}</strong>
                              ),
                              a: ({ href, children }) => (
                                <a
                                  href={href}
                                  target={href?.startsWith("http") ? "_blank" : undefined}
                                  rel={href?.startsWith("http") ? "noreferrer" : undefined}
                                  className="font-medium text-[#24402f] underline underline-offset-2 hover:text-[#a9873f]"
                                >
                                  {children}
                                </a>
                              ),
                              code: ({ children }) => (
                                <code className="border border-[#a9873f]/30 bg-[#ede4d0] px-1 py-0.5 font-mono text-[11px]">
                                  {children}
                                </code>
                              ),
                            }}
                          >
                            {m.text}
                          </Markdown>
                        </div>
                      )}
                    </div>

                    {/* Real Product Suggestion Cards attached from DB */}
                    {m.sender === "bot" && m.products && m.products.length > 0 && (
                      <div className="mt-2 w-[94%] space-y-1.5">
                        {m.products.map((prod) => (
                          <div
                            key={prod.id}
                            className="flex items-center gap-2.5 border border-[#a9873f]/50 bg-[#f6f1e4] p-2 rounded-none"
                          >
                            <img
                              src={prod.image}
                              alt={prod.name}
                              className="h-14 w-14 shrink-0 border border-[#a9873f]/30 object-cover rounded-none"
                            />
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/sanpham/${prod.slug}`}
                                onClick={() => setOpen(false)}
                                className="block truncate text-xs font-semibold text-[#24402f] hover:text-[#a9873f]"
                              >
                                {prod.name}
                              </Link>
                              <p className="mt-0.5 text-[11px] font-semibold tabular-nums text-[#8f2f29]">
                                {formatVnd(prod.price)}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    add(toCartProduct(prod), 1, false);
                                    toast.success(`Đã thêm "${prod.name}" vào giỏ hoa.`);
                                  }}
                                  className="inline-flex items-center gap-1 bg-[#24402f] px-2 py-1 text-[10px] font-medium text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
                                >
                                  <ShoppingBag size={11} /> Thêm vào giỏ
                                </button>
                                <Link
                                  href={`/sanpham/${prod.slug}`}
                                  onClick={() => setOpen(false)}
                                  className="border border-[#24402f]/35 bg-[#ede4d0] px-2 py-1 text-[10px] font-medium text-[#24402f] transition hover:border-[#24402f] rounded-none"
                                >
                                  Xem chi tiết →
                                </Link>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {sending && (
                  <p className="text-[11px] italic text-[#24402f]/65">
                    Trợ lý Hương Ly đang trả lời...
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 border-t border-[#a9873f]/30 bg-[#e3d8c1]/65 px-2.5 py-2 rounded-none">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    disabled={sending}
                    onClick={() => {
                      if (q.action === "prefill") {
                        setInputText(q.prompt);
                      } else {
                        void submitMessage(q.prompt);
                      }
                    }}
                    className="border border-[#a9873f]/55 bg-[#f6f1e4] px-2 py-1 text-[10px] font-medium text-[#24402f] transition hover:border-[#24402f] hover:bg-[#24402f] hover:text-[#ede4d0] disabled:opacity-50 rounded-none"
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="flex border-t border-[#a9873f]/45 bg-[#f6f1e4] p-2 rounded-none"
              >
                <input
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Hỏi chọn hoa, nến thơm, hoa khô hoặc mã đơn..."
                  className="h-9 flex-1 bg-transparent px-2 text-xs text-[#24402f] outline-none placeholder:text-[#24402f]/45 rounded-none"
                />
                <button
                  type="submit"
                  disabled={sending}
                  aria-label="Gửi tin nhắn"
                  className="grid h-9 w-10 place-items-center bg-[#24402f] text-[#ede4d0] transition hover:bg-[#1a3023] disabled:opacity-50 rounded-none"
                >
                  <Send size={14} />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
