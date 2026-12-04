import crypto from "node:crypto";
import {
  findOrderByCodeOrPhone,
  getChatSessionByExternalId,
  getSiteSettings,
  setChatSessionMode,
  upsertChatSession,
} from "@/db/store";
import { formatVnd } from "@/lib/data";

/**
 * DỊCH VỤ TRỢ LÝ ZALO 3 CHẾ ĐỘ & HUMAN HANDOVER (CÁCH 1 / CÁCH 2 / CÁCH 3)
 * ==============================================================================
 * - Chuyển đổi kênh toàn cục CHỈ qua biến môi trường ACTIVE_ZALO_MODE trong .env:
 *   "cach_1" (Zalo Bot Creator 3 bot miễn phí) | "cach_2" (OpenClaw/zca-js) | "cach_3" (Zalo OA)
 * - Không bao giờ đặt nút gạt chuyển kênh toàn cục trên /admin.
 * - Hỗ trợ đồng bộ phiên chat từng khách qua bảng chat_sessions:
 *   /pause, /resume, isSelf === true (chủ shop nhắn tay -> tắt bot 30p), và từ khóa nhạy cảm.
 */

export type ZaloChannelMode = "cach_1" | "cach_2" | "cach_3";

const ORDER_STATUS_VI: Record<string, string> = {
  pending: "Chờ tiếp nhận",
  confirmed: "Đã xác nhận",
  preparing: "Thợ hoa đang cắm & gói tay",
  ready_to_ship: "Đã hoàn thành bó hoa, chờ xuất giao",
  shipping: "Shipper đang giao hỏa tốc",
  delivered: "Đã giao hoàn tất",
  cancelled: "Đã hủy",
  refund_requested: "Đang xử lý hoàn tiền",
  refunded: "Đã hoàn tiền",
};

const SENSITIVE_HANDOVER_KEYWORDS = [
  "đổi trả",
  "héo",
  "lừa đảo",
  "gặp nhân viên",
  "nói chuyện với người",
  "gặp chủ tiệm",
  "khiếu nại",
  "hoàn tiền",
  "sai mẫu",
  "bắt đền",
];

export function detectSensitiveHandover(text: string): string | null {
  const lower = text.toLowerCase();
  const matched = SENSITIVE_HANDOVER_KEYWORDS.find((kw) => lower.includes(kw));
  return matched ? `Phát hiện từ khóa cần hỗ trợ trực tiếp: "${matched}"` : null;
}

export function getActiveZaloMode(): ZaloChannelMode {
  const raw = process.env["ACTIVE_ZALO_MODE"]?.trim().toLowerCase();
  if (raw === "cach_2" || raw === "cach_3" || raw === "cach_1") return raw;
  return "cach_1";
}

const DEFAULT_ZALO_BOT_URL = "https://zalo.me/0766139201";

function extractPhoneFromZaloUrl(url: string, fallback: string): string {
  const digits = url.replace(/[^0-9]/g, "");
  return digits.length >= 9 ? digits : fallback;
}

export async function getActiveZaloConfig(): Promise<{
  mode: ZaloChannelMode;
  phone: string;
  link: string;
  qrPayload: string;
  ownerPhone: string;
  ownerLink: string;
  botPhone: string;
  botLink: string;
  botQrPayload: string;
  starterMessage: string;
  botLabel: string;
  slotLabel: string;
}> {
  const mode = getActiveZaloMode();
  const settings = await getSiteSettings().catch(() => null);
  const rawPhone = process.env["ZALO_SHOP_PHONE"]?.trim() || settings?.hotline || "0964851720";
  const phone = rawPhone.replace(/[^0-9]/g, "") || "0964851720";
  const ownerLink = `https://zalo.me/${phone}`;
  const starterMessage =
    "Chào Trợ Lý Zalo Hương Ly, mình muốn được tư vấn chọn hoa tươi / quà tặng kèm phù hợp ngân sách hôm nay ạ.";
  const explicitBotUrl = process.env["ZALO_BOT_URL"]?.trim();

  if (mode === "cach_1") {
    const slot = (process.env["ZALO_C1_ACTIVE_SLOT"]?.trim().toLowerCase() || "bot_1") as
      "bot_1" | "bot_2" | "bot_3";
    const slotNum = slot === "bot_2" ? "2" : slot === "bot_3" ? "3" : "1";
    const slotUrl = process.env[`ZALO_C1_BOT${slotNum}_URL`]?.trim();
    const link = slotUrl || ownerLink;
    const botLink =
      explicitBotUrl || (slotUrl && !slotUrl.includes(phone) ? slotUrl : DEFAULT_ZALO_BOT_URL);
    const botPhone = extractPhoneFromZaloUrl(botLink, "0766139201");
    const botLabel =
      process.env[`ZALO_C1_BOT${slotNum}_LABEL`]?.trim() ||
      (slotNum === "1"
        ? "Bot 1 · n8n + 9Router (Chính)"
        : slotNum === "2"
          ? "Bot 2 · OpenClaw + 9Router"
          : "Bot 3 · OpenClaw + API Key");
    return {
      mode,
      phone,
      link,
      qrPayload: link,
      ownerPhone: phone,
      ownerLink,
      botPhone,
      botLink,
      botQrPayload: botLink,
      starterMessage,
      botLabel,
      slotLabel: `Cách 1 · Zalo Bot Creator (${slot})`,
    };
  }

  if (mode === "cach_2") {
    const c2Url = process.env["ZALO_C2_PERSONAL_URL"]?.trim();
    const link = c2Url || ownerLink;
    const botLink =
      explicitBotUrl || (c2Url && !c2Url.includes(phone) ? c2Url : DEFAULT_ZALO_BOT_URL);
    const botPhone = extractPhoneFromZaloUrl(botLink, "0766139201");
    return {
      mode,
      phone,
      link,
      qrPayload: link,
      ownerPhone: phone,
      ownerLink,
      botPhone,
      botLink,
      botQrPayload: botLink,
      starterMessage,
      botLabel: "Zalo Trợ Lý · OpenClaw / zca-js",
      slotLabel: "Cách 2 · Nick Zalo phụ (DB chung)",
    };
  }

  const oaUrl = process.env["ZALO_OA_URL"]?.trim() || ownerLink;
  const botLink =
    explicitBotUrl || (oaUrl && !oaUrl.includes(phone) ? oaUrl : DEFAULT_ZALO_BOT_URL);
  const botPhone = extractPhoneFromZaloUrl(botLink, "0766139201");
  return {
    mode: "cach_3",
    phone,
    link: oaUrl,
    qrPayload: oaUrl,
    ownerPhone: phone,
    ownerLink,
    botPhone,
    botLink,
    botQrPayload: botLink,
    starterMessage,
    botLabel: "Zalo Official Account (OA Doanh nghiệp)",
    slotLabel: "Cách 3 · Zalo OA chính thức + ZNS",
  };
}

export async function notifyZaloOwnerSync(payload: {
  externalUserId: string;
  botMode: "AUTO" | "MANUAL";
  muteUntil?: string | null;
  reason?: string | null;
}): Promise<boolean> {
  const syncUrl = process.env["ZALO_OWNER_SYNC_URL"]?.trim();
  if (!syncUrl) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(syncUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env["ZALO_WEBHOOK_SECRET"]?.trim()
          ? { "x-zalo-secret": process.env["ZALO_WEBHOOK_SECRET"]!.trim() }
          : {}),
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function sendInternalZaloAlert(input: { text: string }): Promise<string | null> {
  const config = await getActiveZaloConfig();
  const targetPhone = config.phone || "0964851720";

  // Cách 3: Official Account API
  const oaToken = process.env["ZALO_OA_ACCESS_TOKEN"]?.trim();
  const oaAdminId = process.env["ZALO_OA_ADMIN_USER_ID"]?.trim();
  if (config.mode === "cach_3" && oaToken && oaAdminId) {
    try {
      const res = await fetch("https://openapi.zalo.me/v3.0/oa/message/cs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          access_token: oaToken,
        },
        body: JSON.stringify({
          recipient: { user_id: oaAdminId },
          message: { text: input.text },
        }),
      });
      if (res.ok) return "zalo_cach_3_oa";
    } catch (err) {
      console.warn("[Zalo C3 alert failed]:", err instanceof Error ? err.message : String(err));
    }
  }

  // Cách 2: OpenClaw / zca-js Gateway Webhook -> chủ tiệm 0964851720
  const c2Webhook = process.env["ZALO_C2_GATEWAY_WEBHOOK"]?.trim();
  if (config.mode === "cach_2" && c2Webhook) {
    try {
      const res = await fetch(c2Webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetPhone,
          channel: "cach_2",
          text: input.text,
        }),
      });
      if (res.ok) return "zalo_cach_2_gateway";
    } catch (err) {
      console.warn("[Zalo C2 alert failed]:", err instanceof Error ? err.message : String(err));
    }
  }

  // Cách 1: Zalo Bot Creator active slot (n8n / OpenClaw webhook hoặc Bot API)
  const slot = process.env["ZALO_C1_ACTIVE_SLOT"]?.trim().toLowerCase() || "bot_1";
  const slotNum = slot === "bot_2" ? "2" : slot === "bot_3" ? "3" : "1";
  const c1Token =
    process.env[`ZALO_C1_BOT${slotNum}_TOKEN`]?.trim() || process.env["ZALO_BOT_API_KEY"]?.trim();
  const c1Webhook = process.env["ZALO_C1_ALERT_WEBHOOK"]?.trim() || c2Webhook;
  if (c1Webhook) {
    try {
      const res = await fetch(c1Webhook, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(c1Token ? { Authorization: `Bearer ${c1Token}` } : {}),
        },
        body: JSON.stringify({
          targetPhone,
          channel: config.mode,
          slot,
          text: input.text,
        }),
      });
      if (res.ok) return `zalo_${config.mode}`;
    } catch (err) {
      console.warn("[Zalo C1 alert failed]:", err instanceof Error ? err.message : String(err));
    }
  }

  return null;
}

export async function handleZaloBotQuery(message: string): Promise<{
  reply: string;
  matchedOrderCode?: string;
  zaloLink: string;
}> {
  const clean = message.trim();
  const [settings, config] = await Promise.all([getSiteSettings(), getActiveZaloConfig()]);
  const zaloLink = config.link;

  // Extract order code like HL261101 or 9-11 digit phone number
  const codeMatch = clean.match(/HL\d{4,8}/i);
  const phoneMatch = clean.replace(/[\s.-]/g, "").match(/0\d{8,10}/);
  const lookupKey = codeMatch?.[0] || phoneMatch?.[0];

  if (lookupKey) {
    const order = await findOrderByCodeOrPhone(lookupKey);
    if (!order) {
      return {
        zaloLink,
        reply: `Trợ Lý Zalo chưa tìm thấy đơn hàng khớp "${lookupKey}". Bạn vui lòng kiểm tra lại mã đơn (VD: HL261101) hoặc nhắn trực tiếp chủ tiệm qua Zalo ${settings.hotline} nhé.`,
      };
    }

    const statusLabel = ORDER_STATUS_VI[order.status] || order.status;
    const payLabel =
      order.paymentStatus === "paid"
        ? "Đã thanh toán"
        : order.paymentStatus === "refunded"
          ? "Đã hoàn tiền"
          : "Thanh toán khi nhận / Chờ đối soát";

    return {
      zaloLink,
      matchedOrderCode: order.orderCode,
      reply: [
        `Tra cứu đơn hoa ${order.orderCode}:`,
        `• Trạng thái: ${statusLabel}`,
        `• Người nhận: ${order.recipientName} (${order.deliveryAddress})`,
        `• Lịch giao: ${order.deliveryDate} (${order.deliverySlot})`,
        `• Tổng thanh toán: ${formatVnd(order.totalAmount)} (${payLabel})`,
        order.shipperName ? `• Người giao: ${order.shipperName}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }

  const lower = clean.toLowerCase();
  if (lower.includes("zalo") || lower.includes("hotline") || lower.includes("số")) {
    return {
      zaloLink,
      reply: `Số Hotline & Zalo trực tiếp của chủ tiệm Hương Ly là ${settings.hotline}. Bạn có thể chuyển sang tab "Nhắn chủ tiệm (ZaLo)" để mở chat trực tiếp ngay.`,
    };
  }
  if (lower.includes("địa chỉ") || lower.includes("ở đâu") || lower.includes("giờ")) {
    return {
      zaloLink,
      reply: `Địa chỉ: ${settings.address}. Giờ mở cửa: ${settings.workingHours}. Phí giao nội thành chuẩn ${formatVnd(settings.shippingFee)} (miễn phí đơn từ ${formatVnd(settings.freeShippingThreshold)}).`,
    };
  }

  return {
    zaloLink,
    reply: `Xin chào! Đây là Trợ Lý Zalo tự động của Tiệm Hoa Hương Ly.\n• Để kiểm tra tiến độ đơn hoa, bạn hãy nhập Mã đơn (VD: HL261101) hoặc Số điện thoại đặt hàng.\n• Hoặc hỏi về giờ mở cửa, địa chỉ (${settings.address}), phí giao hoa, chính sách đổi hoa 24h.`,
  };
}

export async function handleIncomingZaloWebhook(input: {
  externalUserId: string;
  customerName?: string;
  customerPhone?: string | null;
  text: string;
  messageId?: string;
  isSelf?: boolean;
  channel?: string;
}): Promise<{
  action: "handover_manual" | "resumed_auto" | "skipped_manual" | "escalated" | "replied";
  shouldBotReply: boolean;
  botMode: "AUTO" | "MANUAL";
  reply?: string;
  botMessageId?: string;
}> {
  const cleanText = input.text.trim();
  const mode = getActiveZaloMode();
  const channel = input.channel?.trim() || `zalo_${mode}`;
  const nowIso = new Date().toISOString();

  // Command /pause or #handover from owner in chat
  if (/^(\/pause|#handover)\b/i.test(cleanText)) {
    const updated = await setChatSessionMode(input.externalUserId, "MANUAL", {
      reason: "Chủ tiệm gõ lệnh /pause trực tiếp trên khung chat.",
    });
    const session =
      updated ??
      (await upsertChatSession({
        externalUserId: input.externalUserId,
        channel,
        ...(input.customerName ? { customerName: input.customerName } : {}),
        ...(input.customerPhone !== undefined ? { customerPhone: input.customerPhone } : {}),
        botMode: "MANUAL",
        handoverAt: nowIso,
        handoverReason: "Chủ tiệm gõ lệnh /pause trực tiếp trên khung chat.",
      }));
    await notifyZaloOwnerSync({
      externalUserId: session.externalUserId,
      botMode: "MANUAL",
      muteUntil: session.muteUntil,
      reason: session.handoverReason,
    });
    return { action: "handover_manual", shouldBotReply: false, botMode: "MANUAL" };
  }

  // Command /resume: immediate Manual Override -> AUTO without waiting
  if (/^\/resume\b/i.test(cleanText)) {
    const updated = await setChatSessionMode(input.externalUserId, "AUTO");
    const session =
      updated ??
      (await upsertChatSession({
        externalUserId: input.externalUserId,
        channel,
        ...(input.customerName ? { customerName: input.customerName } : {}),
        ...(input.customerPhone !== undefined ? { customerPhone: input.customerPhone } : {}),
        botMode: "AUTO",
        muteUntil: null,
      }));
    await notifyZaloOwnerSync({
      externalUserId: session.externalUserId,
      botMode: "AUTO",
      muteUntil: null,
      reason: null,
    });
    return { action: "resumed_auto", shouldBotReply: false, botMode: "AUTO" };
  }

  const existing = await getChatSessionByExternalId(input.externalUserId);

  // Detect owner manual reply from phone (isSelf === true and not sent by AI bot)
  if (input.isSelf) {
    const knownBotIds = existing?.botMessageIds ?? [];
    if (input.messageId && knownBotIds.includes(input.messageId)) {
      return {
        action: "skipped_manual",
        shouldBotReply: false,
        botMode: existing?.botMode ?? "AUTO",
      };
    }
    const muteUntil = new Date(Date.now() + 30 * 60000).toISOString();
    const session = await upsertChatSession({
      externalUserId: input.externalUserId,
      channel,
      ...(input.customerName ? { customerName: input.customerName } : {}),
      ...(input.customerPhone !== undefined ? { customerPhone: input.customerPhone } : {}),
      botMode: "MANUAL",
      muteUntil,
      handoverAt: nowIso,
      handoverReason: "Chủ tiệm trực tiếp nhắn tay trên điện thoại (tạm tắt bot 30 phút).",
      appendMessage: { role: "owner", text: cleanText, at: nowIso },
    });
    await notifyZaloOwnerSync({
      externalUserId: session.externalUserId,
      botMode: "MANUAL",
      muteUntil: session.muteUntil,
      reason: session.handoverReason,
    });
    return { action: "handover_manual", shouldBotReply: false, botMode: "MANUAL" };
  }

  // Record incoming customer message
  const sessionAfterUserMsg = await upsertChatSession({
    externalUserId: input.externalUserId,
    channel,
    ...(input.customerName ? { customerName: input.customerName } : {}),
    ...(input.customerPhone !== undefined ? { customerPhone: input.customerPhone } : {}),
    appendMessage: { role: "user", text: cleanText, at: nowIso },
  });

  // If session is currently MANUAL (and unexpired muteUntil), skip bot reply
  if (sessionAfterUserMsg.botMode === "MANUAL") {
    return { action: "skipped_manual", shouldBotReply: false, botMode: "MANUAL" };
  }

  // Sensitive keyword detection -> switch to MANUAL + notify Telegram & Zalo 0964851720
  const sensitiveReason = detectSensitiveHandover(cleanText);
  if (sensitiveReason) {
    const contextLines = sessionAfterUserMsg.recentMessages
      .slice(-6)
      .map(
        (m) =>
          `[${m.role === "user" ? "Khách" : m.role === "owner" ? "Chủ shop" : "Bot"}] ${m.text}`,
      )
      .join(" | ");
    await upsertChatSession({
      externalUserId: input.externalUserId,
      channel,
      botMode: "MANUAL",
      handoverAt: nowIso,
      handoverReason: sensitiveReason,
      lastSummary: contextLines.slice(0, 320),
    });

    const { dispatchContactAlert } = await import("@/lib/services/contact-notify.service");
    await dispatchContactAlert({
      kind: "escalation",
      name: sessionAfterUserMsg.customerName,
      phone: sessionAfterUserMsg.customerPhone || sessionAfterUserMsg.externalUserId,
      topic: `Chuyển tiếp nhân viên · ${sensitiveReason}`,
      message: contextLines || cleanText,
    });

    await notifyZaloOwnerSync({
      externalUserId: sessionAfterUserMsg.externalUserId,
      botMode: "MANUAL",
      muteUntil: null,
      reason: sensitiveReason,
    });
    return { action: "escalated", shouldBotReply: false, botMode: "MANUAL" };
  }

  // Generate automated DB-backed reply & store bot message ID hash
  const lowerClean = cleanText.toLowerCase();
  const isDirectOrderOrShopInfo =
    /HL\d{4,8}/i.test(cleanText) ||
    /0\d{8,10}/.test(cleanText.replace(/[\s.-]/g, "")) ||
    lowerClean.includes("địa chỉ") ||
    lowerClean.includes("giờ mở") ||
    lowerClean.includes("hotline");

  let replyText: string;
  if (isDirectOrderOrShopInfo) {
    const botRes = await handleZaloBotQuery(cleanText);
    replyText = botRes.reply;
  } else {
    const { askFloristAssistant } = await import("@/lib/services/chat-assistant.service");
    const historyForAi = sessionAfterUserMsg.recentMessages
      .slice(-7, -1)
      .filter((m) => m.role === "user" || m.role === "bot")
      .map((m) => ({
        role: (m.role === "user" ? "user" : "bot") as "user" | "bot",
        text: m.text,
      }));
    const aiRes = await askFloristAssistant({
      message: cleanText,
      history: historyForAi,
      sessionKey: input.externalUserId,
      channel: "zalo",
    });
    const plainReply = aiRes.reply.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1");
    const siteBase = (
      process.env["NEXT_PUBLIC_SITE_URL"]?.trim() || "https://www.shophuongly.id.vn"
    ).replace(/\/$/, "");
    const productLines = (aiRes.products ?? [])
      .slice(0, 3)
      .map(
        (p) =>
          `• ${p.name} — ${formatVnd(p.price)}\n  Xem chi tiết: ${siteBase}/sanpham/${p.slug}\n  Đặt nhanh: ${siteBase}/lienhe?sanpham=${encodeURIComponent(p.slug)}&kenh=zalo`,
      );
    replyText =
      productLines.length > 0
        ? `${plainReply}\n\nMẫu gợi ý có sẵn tại tiệm:\n${productLines.join("\n")}`
        : plainReply;
  }

  const botMessageId = `bot-${crypto.createHash("sha1").update(`${nowIso}-${replyText}`).digest("hex").slice(0, 12)}`;
  await upsertChatSession({
    externalUserId: input.externalUserId,
    channel,
    appendMessage: { role: "bot", text: replyText, at: new Date().toISOString() },
    appendBotMessageId: botMessageId,
    lastSummary: cleanText.slice(0, 160),
  });

  return {
    action: "replied",
    shouldBotReply: true,
    botMode: "AUTO",
    reply: replyText,
    botMessageId,
  };
}
