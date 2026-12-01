import { sendInternalZaloAlert } from "@/lib/services/zalo-bot.service";

/**
 * DỊCH VỤ CẢNH BÁO NỘI BỘ ĐỒNG THỜI (TELEGRAM BOT + ZALO CHỦ TIỆM 0964851720)
 * ==============================================================================
 * - Mọi đơn hàng mới, lời nhắn /lienhe, đặt hoa riêng, hoặc ca cần gặp nhân viên
 *   đều bắn song song về:
 *   1. Telegram Bot (TELEGRAM_BOT_TOKEN -> TELEGRAM_CHAT_ID)
 *   2. Kênh Chatbot Zalo đang active theo ACTIVE_ZALO_MODE -> Zalo chủ tiệm 0964851720
 * - Đồng thời luôn lưu an toàn vào PostgreSQL/Store & chuông thông báo /admin.
 */

export async function dispatchContactAlert(input: {
  kind: "contact" | "custom_request" | "order" | "escalation";
  name: string;
  phone: string;
  topic: string;
  message: string;
}): Promise<{ dispatched: string[] }> {
  const dispatched: string[] = [];
  const prefix =
    input.kind === "custom_request"
      ? "🌸 [ĐẶT HOA THIẾT KẾ RIÊNG]"
      : input.kind === "order"
        ? "💐 [ĐƠN HOA MỚI]"
        : input.kind === "escalation"
          ? "🚨 [KHÁCH CẦN GẶP NHÂN VIÊN / HANDOVER]"
          : "✉️ [LỜI NHẮN TỪ KHÁCH]";

  const text = [
    `${prefix} Hương Ly · Phố Cổ`,
    `• Khách hàng: ${input.name}`,
    `• SĐT / Định danh: ${input.phone}`,
    `• Chủ đề: ${input.topic}`,
    `• Nội dung: ${input.message}`,
  ].join("\n");

  const tgTask = (async () => {
    const tgToken = process.env["TELEGRAM_BOT_TOKEN"]?.trim();
    const tgChatId = process.env["TELEGRAM_CHAT_ID"]?.trim();
    if (!tgToken || !tgChatId) return null;
    try {
      const res = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: tgChatId, text }),
      });
      return res.ok ? "telegram" : null;
    } catch (err) {
      console.warn("[Telegram notify skipped]:", err instanceof Error ? err.message : String(err));
      return null;
    }
  })();

  const zaloTask = sendInternalZaloAlert({ text });

  const results = await Promise.allSettled([tgTask, zaloTask]);
  for (const r of results) {
    if (r.status === "fulfilled" && r.value) {
      dispatched.push(r.value);
    }
  }

  return { dispatched };
}
