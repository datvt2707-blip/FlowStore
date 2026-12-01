import { GoogleGenAI, Type, type Content, type FunctionDeclaration } from "@google/genai";
import {
  findOrderByCodeOrPhone,
  getSiteSettings,
  listProducts,
  upsertChatSession,
} from "@/db/store";
import { formatVnd } from "@/lib/data";
import { dispatchContactAlert } from "@/lib/services/contact-notify.service";
import { detectSensitiveHandover } from "@/lib/services/zalo-bot.service";

/**
 * TRỢ LÝ AI TIỆM HOA HƯƠNG LY (MULTI-PROVIDER + FUNCTION CALLING VÀO DB)
 * ==============================================================================
 * Đổi nhà cung cấp AI qua biến ACTIVE_AI_PROVIDER trong .env:
 *   - "gemini" (mặc định, dùng model "gemini-4-hydrogen" hoặc GEMINI_MODEL)
 *   - "openai_compatible" (9Router Proxy http://localhost:20128/v1)
 *   - "openai" (OpenAI GPT)
 *   - "anthropic" (Anthropic Claude)
 * Mọi con số giá bán, tồn kho, trạng thái đơn, phí vận chuyển đều tra trực tiếp
 * từ PostgreSQL/Store qua Function Calling (không bịa dữ liệu).
 */

export type AiEngineKey =
  "gemini" | "openai" | "anthropic" | "openai_compatible" | "catalog_advisor";

export type AssistantPageContext = {
  pathname?: string;
  pageTitle?: string;
  productContext?: { id?: string; name?: string; price?: number; categoryName?: string } | null;
  cartContext?: {
    items?: { name: string; quantity: number; price: number }[];
    subtotal?: number;
  } | null;
};

async function runTool(
  name: string,
  args: Record<string, unknown>,
  sessionKey?: string,
): Promise<Record<string, unknown>> {
  if (name === "search_products") {
    const keyword = String(args["keyword"] || "").trim();
    const maxPrice = args["max_price"] ? Number(args["max_price"]) : undefined;
    const all = await listProducts(keyword ? { q: keyword } : undefined);
    const filtered = all
      .filter((p) => (maxPrice ? p.price <= maxPrice : true))
      .slice(0, 6)
      .map((p) => ({
        id: p.id,
        name: p.name,
        category: p.categoryName,
        price: p.price,
        priceFormatted: formatVnd(p.price),
        stock: p.stock,
        isPreorder: p.isPreorder,
        desc: p.desc,
      }));
    return { found: filtered.length, products: filtered };
  }

  if (name === "check_order_status") {
    const query = String(args["order_code_or_phone"] || "").trim();
    if (!query) return { found: false, message: "Thiếu mã đơn hoặc SĐT." };
    const order = await findOrderByCodeOrPhone(query);
    if (!order) return { found: false, message: `Không tìm thấy đơn khớp "${query}".` };
    return {
      found: true,
      orderCode: order.orderCode,
      status: order.status,
      paymentStatus: order.paymentStatus,
      recipientName: order.recipientName,
      deliveryDate: order.deliveryDate,
      deliverySlot: order.deliverySlot,
      totalAmount: order.totalAmount,
      totalFormatted: formatVnd(order.totalAmount),
      shipperName: order.shipperName,
    };
  }

  if (name === "calculate_shipping") {
    const district = String(args["district_or_address"] || "Hà Nội").trim();
    const orderSubtotal = Number(args["subtotal"] || 0);
    const settings = await getSiteSettings();
    const isFree = orderSubtotal >= settings.freeShippingThreshold;
    return {
      district,
      subtotal: orderSubtotal,
      shippingFee: isFree ? 0 : settings.shippingFee,
      freeThreshold: settings.freeShippingThreshold,
      note: isFree
        ? `Đơn từ ${formatVnd(settings.freeShippingThreshold)} được miễn phí giao hỏa tốc nội thành Hà Nội.`
        : `Phí giao hỏa tốc nội thành chuẩn là ${formatVnd(settings.shippingFee)} (miễn phí từ ${formatVnd(settings.freeShippingThreshold)}).`,
    };
  }

  if (name === "escalate_to_human") {
    const reason = String(args["reason"] || "Khách yêu cầu gặp nhân viên tư vấn trực tiếp.");
    const contact = String(args["customer_contact"] || "Khách chat trên Website");
    const extId = sessionKey || `web-${Date.now()}`;
    await upsertChatSession({
      externalUserId: extId,
      channel: "web_assistant",
      customerName: "Khách Website Hương Ly",
      customerPhone: contact.startsWith("0") ? contact : null,
      botMode: "MANUAL",
      handoverAt: new Date().toISOString(),
      handoverReason: reason,
      lastSummary: reason,
    });
    await dispatchContactAlert({
      kind: "escalation",
      name: "Khách Website Hương Ly",
      phone: contact,
      topic: "Trợ lý Web chuyển tiếp nhân viên",
      message: reason,
    });
    return {
      escalated: true,
      hotline: "0964 851 720",
      message: "Đã chuyển tiếp sang chủ tiệm qua Telegram & Zalo 0964 851 720.",
    };
  }

  return { error: `Unknown tool: ${name}` };
}

const GEMINI_TOOLS: FunctionDeclaration[] = [
  {
    name: "search_products",
    description:
      "Tìm mẫu hoa có thật trong cửa hàng theo từ khóa (tên hoa, màu sắc, dịp tặng) và ngân sách tối đa.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        keyword: {
          type: Type.STRING,
          description: "Từ khóa tìm kiếm hoa (VD: hồng đỏ, tulip, cưới)",
        },
        max_price: { type: Type.NUMBER, description: "Ngân sách tối đa bằng VND (tùy chọn)" },
      },
    },
  },
  {
    name: "check_order_status",
    description:
      "Tra cứu trạng thái thật của đơn hàng theo mã đơn (VD HL261101) hoặc số điện thoại.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        order_code_or_phone: { type: Type.STRING, description: "Mã đơn hàng hoặc SĐT đặt hoa" },
      },
      required: ["order_code_or_phone"],
    },
  },
  {
    name: "calculate_shipping",
    description: "Tính phí giao hoa hỏa tốc nội thành Hà Nội và ngưỡng miễn phí giao hàng.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        district_or_address: { type: Type.STRING, description: "Quận hoặc địa chỉ giao hoa" },
        subtotal: { type: Type.NUMBER, description: "Tổng tiền hàng tạm tính (VND)" },
      },
      required: ["subtotal"],
    },
  },
  {
    name: "escalate_to_human",
    description:
      "Chuyển cuộc trò chuyện sang chủ tiệm / nhân viên thật khi khách có khiếu nại, hỏi đổi trả, hoa héo hoặc yêu cầu gặp người thật.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: { type: Type.STRING, description: "Tóm tắt lý do cần nhân viên hỗ trợ" },
        customer_contact: { type: Type.STRING, description: "SĐT hoặc tên khách nếu có" },
      },
      required: ["reason"],
    },
  },
];

const OPENAI_STYLE_TOOLS = [
  {
    type: "function" as const,
    function: {
      name: "search_products",
      description: "Tìm mẫu hoa thật trong cửa hàng theo từ khóa và ngân sách tối đa.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string" },
          max_price: { type: "number" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "check_order_status",
      description: "Tra cứu trạng thái đơn hàng theo mã đơn hoặc SĐT.",
      parameters: {
        type: "object",
        properties: { order_code_or_phone: { type: "string" } },
        required: ["order_code_or_phone"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "calculate_shipping",
      description: "Tính phí vận chuyển nội thành Hà Nội theo tổng đơn.",
      parameters: {
        type: "object",
        properties: {
          district_or_address: { type: "string" },
          subtotal: { type: "number" },
        },
        required: ["subtotal"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "escalate_to_human",
      description: "Chuyển tiếp ca khó, đổi trả, khiếu nại hoặc khách muốn gặp nhân viên thật.",
      parameters: {
        type: "object",
        properties: {
          reason: { type: "string" },
          customer_contact: { type: "string" },
        },
        required: ["reason"],
      },
    },
  },
];

function buildSystemInstruction(context?: AssistantPageContext): string {
  const parts = [
    "Bạn là Trợ Lý Shop Hương Ly — nghệ nhân tư vấn hoa tươi tại Tiệm Hoa Phố Cổ (17 phố Ngũ Nhạc, Hoàng Mai, Hà Nội; Hotline & Zalo: 0964 851 720; mở cửa 7h00–21h00 mỗi ngày).",
    "LUẬT CỨNG CHỐNG BỊA ĐẶT: Chỉ trả lời giá bán, tồn kho, tình trạng đơn hàng và phí vận chuyển dựa trên dữ liệu trả về từ Tools. Nếu Tool không tìm thấy dữ liệu hoặc hết hàng, tuyệt đối không tự suy đoán giá hay tự tạo mã giảm giá.",
    "Phong cách trả lời: thanh lịch, nhã nhặn, đậm chất Hà Nội xưa, súc tích 3–5 câu, không dùng emoji sặc sỡ.",
    "Định dạng câu trả lời gọn gàng (có thể dùng **in đậm** tên hoa/giá tiền và gạch đầu dòng ngắn gọn, tránh tiêu đề # cỡ lớn hoặc bảng phức tạp).",
    "Nếu khách nhắn nội dung liên quan đổi trả, hoa héo, khiếu nại hoặc muốn gặp nhân viên thật, hãy gọi ngay tool escalate_to_human.",
  ];

  if (context?.pathname) {
    parts.push(
      `Trang khách đang mở (đã được khách cấp phép): ${context.pathname}${context.pageTitle ? ` (${context.pageTitle})` : ""}.`,
    );
  }
  if (context?.productContext?.name) {
    parts.push(
      `Mẫu hoa khách đang xem: "${context.productContext.name}" (${context.productContext.categoryName || "Tiệm Hương Ly"}, giá niêm yết ${context.productContext.price ? formatVnd(context.productContext.price) : "theo mẫu"}).`,
    );
  }
  if (context?.cartContext?.items && context.cartContext.items.length > 0) {
    const cartSummary = context.cartContext.items
      .map((i) => `${i.name} x${i.quantity} (${formatVnd(i.price)})`)
      .join(", ");
    parts.push(
      `Giỏ hoa hiện tại của khách: ${cartSummary}; tạm tính ${formatVnd(context.cartContext.subtotal || 0)}.`,
    );
  }

  return parts.join("\n");
}

function getActiveAiProvider(): Exclude<AiEngineKey, "catalog_advisor"> {
  const raw = process.env["ACTIVE_AI_PROVIDER"]?.trim().toLowerCase();
  if (raw === "openai" || raw === "anthropic" || raw === "openai_compatible" || raw === "gemini") {
    return raw;
  }
  return "gemini";
}

export async function askFloristAssistant(input: {
  message: string;
  productContext?: { id?: string; name?: string; price?: number; categoryName?: string } | null;
  pageContext?: AssistantPageContext | null;
  sessionKey?: string;
}): Promise<{ reply: string; engine: AiEngineKey }> {
  const cleanMsg = input.message.trim();
  const mergedContext: AssistantPageContext = {
    ...(input.pageContext ?? {}),
    ...(input.productContext ? { productContext: input.productContext } : {}),
  };
  const systemInstruction = buildSystemInstruction(mergedContext);

  // Automatic sensitive keyword safety check before AI call
  const sensitive = detectSensitiveHandover(cleanMsg);
  if (sensitive) {
    await runTool(
      "escalate_to_human",
      { reason: `${sensitive} — "${cleanMsg}"` },
      input.sessionKey,
    );
  }

  const provider = getActiveAiProvider();

  // 1. Gemini with Function Calling (default model: gemini-4-hydrogen)
  const geminiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (provider === "gemini" && geminiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey: geminiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });
      const model = process.env["GEMINI_MODEL"]?.trim() || "gemini-4-hydrogen";
      const contents: Content[] = [{ role: "user", parts: [{ text: cleanMsg }] }];

      for (let step = 0; step < 3; step++) {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            tools: [{ functionDeclarations: GEMINI_TOOLS }],
          },
        });

        const calls = response.functionCalls;
        if (calls && calls.length > 0) {
          contents.push({
            role: "model",
            parts: calls.map((c) => ({
              functionCall: { name: c.name!, args: c.args ?? {} },
            })),
          });
          const toolResponses = await Promise.all(
            calls.map(async (c) => ({
              functionResponse: {
                name: c.name!,
                response: await runTool(
                  c.name!,
                  (c.args as Record<string, unknown>) ?? {},
                  input.sessionKey,
                ),
              },
            })),
          );
          contents.push({ role: "user", parts: toolResponses });
          continue;
        }

        const text = response.text?.trim();
        if (text) return { reply: text, engine: "gemini" };
        break;
      }
    } catch (err) {
      console.warn(
        "[Gemini fallback to catalog advisor]:",
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  // 2. OpenAI or OpenAI-compatible (9Router http://localhost:20128/v1)
  if (provider === "openai" || provider === "openai_compatible") {
    const isNineRouter = provider === "openai_compatible";
    const apiKey = isNineRouter
      ? process.env["NINE_ROUTER_API_KEY"]?.trim() || "9router-local"
      : process.env["OPENAI_API_KEY"]?.trim();
    const baseUrl = isNineRouter
      ? (process.env["NINE_ROUTER_BASE_URL"]?.trim() || "http://localhost:20128/v1").replace(
          /\/$/,
          "",
        )
      : "https://api.openai.com/v1";
    const model = isNineRouter
      ? process.env["NINE_ROUTER_MODEL"]?.trim() || "gpt-4o-mini"
      : process.env["OPENAI_MODEL"]?.trim() || "gpt-4o-mini";

    if (apiKey) {
      try {
        const messages: Record<string, unknown>[] = [
          { role: "system", content: systemInstruction },
          { role: "user", content: cleanMsg },
        ];
        for (let step = 0; step < 3; step++) {
          const res = await fetch(`${baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({ model, messages, tools: OPENAI_STYLE_TOOLS }),
          });
          const data = (await res.json()) as {
            choices?: {
              message?: {
                content?: string | null;
                tool_calls?: { id: string; function: { name: string; arguments: string } }[];
              };
            }[];
          };
          const msg = data?.choices?.[0]?.message;
          if (msg?.tool_calls && msg.tool_calls.length > 0) {
            messages.push(msg);
            for (const tc of msg.tool_calls) {
              const parsedArgs = JSON.parse(tc.function.arguments || "{}") as Record<
                string,
                unknown
              >;
              const result = await runTool(tc.function.name, parsedArgs, input.sessionKey);
              messages.push({
                role: "tool",
                tool_call_id: tc.id,
                content: JSON.stringify(result),
              });
            }
            continue;
          }
          if (msg?.content?.trim()) {
            return { reply: msg.content.trim(), engine: provider };
          }
          break;
        }
      } catch (err) {
        console.warn(`[${provider} fallback]:`, err instanceof Error ? err.message : String(err));
      }
    }
  }

  // 3. Anthropic Claude Messages API
  const anthropicKey = process.env["ANTHROPIC_API_KEY"]?.trim();
  if (provider === "anthropic" && anthropicKey) {
    try {
      const model = process.env["ANTHROPIC_MODEL"]?.trim() || "claude-3-5-sonnet-latest";
      const tools = OPENAI_STYLE_TOOLS.map((t) => ({
        name: t.function.name,
        description: t.function.description,
        input_schema: t.function.parameters,
      }));
      const messages: Record<string, unknown>[] = [{ role: "user", content: cleanMsg }];

      for (let step = 0; step < 3; step++) {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": anthropicKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model,
            max_tokens: 700,
            system: systemInstruction,
            tools,
            messages,
          }),
        });
        const data = (await res.json()) as {
          content?: {
            type: string;
            text?: string;
            id?: string;
            name?: string;
            input?: Record<string, unknown>;
          }[];
        };
        const blocks = data?.content ?? [];
        const toolUses = blocks.filter((b) => b.type === "tool_use" && b.name && b.id);
        if (toolUses.length > 0) {
          messages.push({ role: "assistant", content: blocks });
          const results = await Promise.all(
            toolUses.map(async (tu) => ({
              type: "tool_result",
              tool_use_id: tu.id,
              content: JSON.stringify(await runTool(tu.name!, tu.input ?? {}, input.sessionKey)),
            })),
          );
          messages.push({ role: "user", content: results });
          continue;
        }
        const textBlock = blocks.find((b) => b.type === "text" && b.text?.trim());
        if (textBlock?.text?.trim()) {
          return { reply: textBlock.text.trim(), engine: "anthropic" };
        }
        break;
      }
    } catch (err) {
      console.warn("[Anthropic fallback]:", err instanceof Error ? err.message : String(err));
    }
  }

  // 4. Smart Catalog-Backed Deterministic Advisor Fallback
  const products = await listProducts();
  const lower = cleanMsg.toLowerCase();
  const codeMatch = cleanMsg.match(/HL\d{4,8}/i);
  if (codeMatch) {
    const orderInfo = await runTool("check_order_status", { order_code_or_phone: codeMatch[0] });
    if (orderInfo["found"]) {
      return {
        engine: "catalog_advisor",
        reply: `Đơn ${orderInfo["orderCode"]} hiện ở trạng thái "${orderInfo["status"]}" — tổng thanh toán ${orderInfo["totalFormatted"]}, giao ngày ${orderInfo["deliveryDate"]} (${orderInfo["deliverySlot"]}) tới ${orderInfo["recipientName"]}.`,
      };
    }
  }

  const activeName = mergedContext.productContext?.name;
  if (activeName && (lower.includes("này") || lower.includes("bó") || lower.includes("tư vấn"))) {
    return {
      engine: "catalog_advisor",
      reply: `Với mẫu "${activeName}"${mergedContext.productContext?.price ? ` (${formatVnd(mergedContext.productContext.price)})` : ""}, nghệ nhân Hương Ly luôn cắt gốc tươi vào sáng sớm và tặng kèm gói dưỡng hoa Chrysal + thiệp giấy dó viết tay niêm phong sáp ong. Nếu bạn muốn đổi tông giấy gói hoặc dặn thợ hoa, chỉ cần ghi chú lúc đặt đơn hoặc gọi 0964 851 720 nhé.`,
    };
  }

  if (lower.includes("mẹ") || lower.includes("sinh nhật") || lower.includes("tặng")) {
    const picked = products
      .filter(
        (p) => p.species.includes("Hoa hồng") || p.species.includes("Hoa ly") || p.price >= 500000,
      )
      .slice(0, 2);
    const names = picked.map((p) => `${p.name} (${formatVnd(p.price)})`).join(" hoặc ");
    return {
      engine: "catalog_advisor",
      reply: `Dịp chúc mừng hoặc tặng mẹ, Hương Ly gợi ý bạn chọn ${names || "Bó Hồng Đỏ Classic hoặc Bó Ly Kép Trắng"}. Tiệm sẽ viết tay thiệp chúc mừng theo lời nhắn của bạn và giao hỏa tốc nội thành Hà Nội trong 2 giờ.`,
    };
  }

  if (lower.includes("cưới") || lower.includes("xe hoa") || lower.includes("cô dâu")) {
    return {
      engine: "catalog_advisor",
      reply: `Với lễ cưới và xe hoa, tiệm có Hoa Cưới Mẫu Đơn và gói Trang Trí Xe Hoa Phố Cổ (đặt trước 24h để thợ hoa chọn bông đẹp nhất). Bạn có thể gửi ảnh mẫu mong muốn tại mục "Đặt hoa theo yêu cầu" trên trang Liên hệ hoặc gọi trực tiếp 0964 851 720 để chốt lịch đón dâu.`,
    };
  }

  if (lower.includes("chăm") || lower.includes("tươi") || lower.includes("héo")) {
    return {
      engine: "catalog_advisor",
      reply: `Để hoa bền tươi 4–6 ngày trong tiết trời Hà Nội, bạn cắt vát gốc cành 2cm dưới nước, tuốt bỏ lá ngập nước và thay nước sạch mỗi sáng kèm gói dưỡng hoa Chrysal. Hương Ly cam kết đổi mới trong 24 giờ nếu hoa gặp sự cố héo sớm.`,
    };
  }

  if (
    lower.includes("giờ") ||
    lower.includes("địa chỉ") ||
    lower.includes("giao") ||
    lower.includes("ship")
  ) {
    return {
      engine: "catalog_advisor",
      reply: `Tiệm hoa Hương Ly mở cửa 7h00 – 21h00 mỗi ngày tại số 17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội (Hotline: 0964 851 720). Đặt trước 15h00 sẽ được giao hỏa tốc trong ngày nội thành; đơn từ 1.500.000đ được miễn phí vận chuyển.`,
    };
  }

  return {
    engine: "catalog_advisor",
    reply: `Chào bạn đến với Hương Ly · Tiệm Hoa Phố Cổ (17 phố Ngũ Nhạc, Hà Nội). Mình có thể tra cứu tồn kho & giá hoa thật tại tiệm, kiểm tra mã đơn (VD: HL261101), hoặc gợi ý bó hoa theo ngân sách. Bạn đang tìm hoa cho dịp nào ạ?`,
  };
}
