import { GoogleGenAI, Type, type Content, type FunctionDeclaration } from "@google/genai";
import {
  createOrder,
  findOrderByCodeOrPhone,
  getProductBySlug,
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
 *   - "gemini" (mặc định, dùng GEMINI_MODEL hoặc "gemini-4-hydrogen" -> "gemini-3.1-flash-lite")
 *   - "openai_compatible" (9Router Proxy http://localhost:20128/v1)
 *   - "openai" (OpenAI GPT)
 *   - "anthropic" (Anthropic Claude)
 * Mọi con số giá bán, tồn kho, trạng thái đơn, phí vận chuyển và thẻ sản phẩm
 * đều tra trực tiếp từ PostgreSQL/Store qua Function Calling (không bịa dữ liệu).
 */

export type AiEngineKey =
  "gemini" | "openai" | "anthropic" | "openai_compatible" | "catalog_advisor";

export type ChatProductCard = {
  id: string;
  slug: string;
  name: string;
  price: number;
  image: string;
  categoryName: string;
  species: string[];
  desc: string;
};

export type ChatHistoryItem = {
  role: "user" | "bot";
  text: string;
};

export type AssistantProductContext = {
  id?: string;
  slug?: string;
  name?: string;
  price?: number;
  categoryName?: string;
  categorySlug?: string;
  desc?: string;
  scentProfile?: string;
  freshnessDays?: string;
  careNote?: string;
  species?: string[];
};

export type AssistantPageContext = {
  pathname?: string;
  pageTitle?: string;
  productContext?: AssistantProductContext | null;
  cartContext?: {
    items?: { name: string; quantity: number; price: number }[];
    subtotal?: number;
  } | null;
};

function toProductCards(
  items: Awaited<ReturnType<typeof listProducts>>,
  limit = 4,
): ChatProductCard[] {
  return items.slice(0, limit).map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    price: p.price,
    image: p.image,
    categoryName: p.categoryName,
    species: p.species,
    desc: p.desc,
  }));
}

function mergeProductCards(target: ChatProductCard[], incoming: ChatProductCard[]): void {
  for (const card of incoming) {
    if (!target.some((t) => t.id === card.id) && target.length < 4) {
      target.push(card);
    }
  }
}

async function runTool(
  name: string,
  args: Record<string, unknown>,
  sessionKey?: string,
  collectedCards?: ChatProductCard[],
  channelHint?: "web" | "zalo",
): Promise<Record<string, unknown>> {
  if (name === "search_products") {
    const keyword = String(args["keyword"] || "").trim();
    const category = String(args["category"] || "").trim();
    const maxPrice = args["max_price"] ? Number(args["max_price"]) : undefined;
    let all = await listProducts({
      ...(category ? { category } : {}),
      ...(keyword ? { q: keyword } : {}),
    });
    if (all.length === 0 && category && keyword) {
      all = await listProducts({ category });
    }
    let filtered = all.filter((p) => (maxPrice && maxPrice > 0 ? p.price <= maxPrice : true));

    // If keyword + budget matched 0 items, fallback to category/budget-filtered catalog so customers still get real options
    if (filtered.length === 0 && maxPrice && maxPrice > 0) {
      all = await listProducts(category ? { category } : undefined);
      filtered = all.filter((p) => p.price <= maxPrice).sort((a, b) => b.price - a.price);
    }

    const cards = toProductCards(filtered, 4);
    if (collectedCards) {
      mergeProductCards(collectedCards, cards);
    }

    const compact = filtered.slice(0, 6).map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      category: p.categoryName,
      categorySlug: p.categorySlug,
      price: p.price,
      priceFormatted: formatVnd(p.price),
      stock: p.stock,
      isPreorder: p.isPreorder,
      scentProfile: p.scentProfile,
      freshnessDays: p.freshnessDays,
      desc: p.desc,
    }));
    return { found: compact.length, products: compact };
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

  if (name === "create_zalo_order_lead") {
    const query = String(args["product_id_or_name"] || "").trim();
    const customerName = String(args["customer_name"] || "").trim();
    const customerPhoneRaw = String(args["customer_phone"] || "").trim();
    const customerPhoneDigits = customerPhoneRaw.replace(/[^0-9]/g, "");
    const deliveryAddress = String(args["delivery_address"] || "").trim();
    const qtyRaw = Number(args["quantity"] ?? 1);
    const quantity = Number.isFinite(qtyRaw) ? Math.min(50, Math.max(1, Math.round(qtyRaw))) : 1;
    const deliverySlot = String(args["delivery_slot"] || "").trim() || "Giao sớm nhất trong ngày";
    const cardMessage = String(args["card_message"] || "").trim();
    const extraNote = String(args["note"] || "").trim();
    const orderChannel =
      String(args["channel"] || channelHint || (sessionKey ? "zalo" : "web")).trim() || "zalo";

    const missingFields: string[] = [];
    if (!query) missingFields.push("mẫu hoa muốn đặt");
    if (!customerName) missingFields.push("họ tên khách hàng");
    if (customerPhoneDigits.length < 9) missingFields.push("số điện thoại (tối thiểu 9 số)");
    if (deliveryAddress.length < 5) missingFields.push("địa chỉ nhận hoa");
    if (missingFields.length > 0) {
      return {
        created: false,
        missingFields,
        message: `Chưa đủ thông tin để tạo đơn. Cần hỏi thêm khách: ${missingFields.join(", ")}.`,
      };
    }

    let matched = await getProductBySlug(query);
    if (!matched) {
      const candidates = await listProducts({ q: query });
      matched = candidates[0] ?? null;
    }
    if (!matched) {
      return {
        created: false,
        message: `Không tìm thấy mẫu hoa khớp "${query}" trong kho. Vui lòng gọi search_products để kiểm tra lại tên/slug chính xác trước khi chốt đơn.`,
      };
    }
    if (!matched.isPreorder && matched.stock <= 0) {
      return {
        created: false,
        message: `Mẫu "${matched.name}" hiện tạm hết hoa trong ngày. Hãy gợi ý mẫu tương tự còn hàng cho khách.`,
      };
    }

    const vnToday = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const deliveryDate = String(args["delivery_date"] || "").trim() || vnToday;
    const channelLabel = orderChannel === "zalo" ? "Zalo Bot" : "Trợ lý AI Website";

    const order = await createOrder({
      customerName,
      customerPhone: customerPhoneRaw,
      recipientName: customerName,
      recipientPhone: customerPhoneRaw,
      deliveryAddress,
      deliveryDate,
      deliverySlot,
      deliveryType: "hỏa tốc",
      ...(cardMessage ? { cardMessage } : {}),
      orderNotes: [
        `Đơn chốt tự động qua ${channelLabel}`,
        sessionKey ? `Phiên: ${sessionKey}` : null,
        extraNote || null,
      ]
        .filter(Boolean)
        .join(" · "),
      wrappingPaper: "Giấy Kraft mộc",
      paymentMethod: "cod",
      items: [
        {
          productId: matched.id,
          productName: matched.name,
          variantLabel: "Tiêu chuẩn",
          unitPrice: matched.price,
          quantity,
          productImage: matched.image,
        },
      ],
    });

    if (collectedCards) {
      mergeProductCards(collectedCards, toProductCards([matched], 1));
    }

    if (sessionKey) {
      await upsertChatSession({
        externalUserId: sessionKey,
        channel: orderChannel === "zalo" ? "zalo" : "web_assistant",
        customerName,
        customerPhone: customerPhoneRaw,
        lastSummary: `Đơn ${order.orderCode} (${matched.name} x${quantity} · ${formatVnd(order.totalAmount)})`,
      }).catch(() => null);
    }

    const siteBase = (
      process.env["NEXT_PUBLIC_SITE_URL"]?.trim() || "https://www.shophuongly.id.vn"
    ).replace(/\/$/, "");
    const trackingUrl = `${siteBase}/tracuu?code=${encodeURIComponent(order.orderCode)}`;

    await dispatchContactAlert({
      kind: "order",
      name: order.customerName,
      phone: order.customerPhone,
      topic: `Đơn ${order.orderCode} từ ${channelLabel}`,
      message: [
        `Mẫu hoa: ${matched.name} x${quantity} (${formatVnd(matched.price)})`,
        `Tổng thanh toán (gồm ship): ${formatVnd(order.totalAmount)}`,
        `Địa chỉ giao: ${order.deliveryAddress}`,
        `Lịch giao: ${order.deliveryDate} (${order.deliverySlot})`,
        cardMessage ? `Lời chúc thiệp: ${cardMessage}` : null,
        extraNote ? `Ghi chú: ${extraNote}` : null,
        `Theo dõi: ${trackingUrl}`,
      ]
        .filter(Boolean)
        .join(" | "),
    });

    return {
      created: true,
      orderCode: order.orderCode,
      productId: matched.id,
      productSlug: matched.slug,
      productName: matched.name,
      quantity,
      unitPrice: matched.price,
      subtotal: order.subtotal,
      shippingFee: order.shippingFee,
      totalAmount: order.totalAmount,
      totalFormatted: formatVnd(order.totalAmount),
      status: "Chờ xác nhận",
      trackingUrl,
      quickContactUrl: `${siteBase}/lienhe?sanpham=${encodeURIComponent(matched.slug)}&kenh=${encodeURIComponent(orderChannel)}`,
    };
  }

  return { error: `Unknown tool: ${name}` };
}

const GEMINI_TOOLS: FunctionDeclaration[] = [
  {
    name: "search_products",
    description:
      "Tìm sản phẩm có thật trong cửa hàng (hoa tươi, hoa khô, nến thơm hũ hổ phách, sáp thơm treo tủ, bình gốm, lọ thủy tinh, phụ kiện chăm hoa) theo từ khóa, nhóm danh mục và ngân sách tối đa. Nên gọi tool này bất cứ khi nào gợi ý hoặc kiểm tra thông tin sản phẩm để hệ thống đính kèm thẻ sản phẩm thật cho khách bấm mua.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        keyword: {
          type: Type.STRING,
          description:
            "Từ khóa tìm kiếm sản phẩm (VD: hồng đỏ, tulip, nến, sáp thơm, hoa khô, lavender, bình gốm, kéo cắt cành, quả thông, mẫu đơn, ly)",
        },
        category: {
          type: Type.STRING,
          description:
            "Slug danh mục tùy chọn: hoa-bo-nghe-thuat | hoa-canh-le | lang-hoa-ke-chuc-mung | hoa-kho-hoai-niem | nen-sap-thom-phu-kien",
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
    name: "create_zalo_order_lead",
    description:
      "Tạo đơn hàng thật ở trạng thái Chờ xác nhận vào Supabase DB và gửi thông báo ngay tới nhóm Telegram vận hành khi khách xác nhận đặt mẫu hoa cụ thể và đã cung cấp đủ: Họ tên, Số điện thoại, Địa chỉ giao hoa.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        product_id_or_name: {
          type: Type.STRING,
          description: "Slug, ID hoặc tên chính xác của mẫu hoa từ search_products",
        },
        quantity: { type: Type.NUMBER, description: "Số lượng bó/lẵng (mặc định 1)" },
        customer_name: { type: Type.STRING, description: "Họ và tên khách hàng / người nhận" },
        customer_phone: { type: Type.STRING, description: "Số điện thoại liên hệ nhận hoa" },
        delivery_address: { type: Type.STRING, description: "Địa chỉ giao hoa chi tiết" },
        delivery_date: {
          type: Type.STRING,
          description: "Ngày giao định dạng YYYY-MM-DD (tùy chọn)",
        },
        delivery_slot: { type: Type.STRING, description: "Khung giờ giao mong muốn (tùy chọn)" },
        card_message: { type: Type.STRING, description: "Nội dung ghi thiệp (tùy chọn)" },
        note: { type: Type.STRING, description: "Ghi chú thêm của khách (tùy chọn)" },
        channel: { type: Type.STRING, description: "Kênh phát sinh: zalo hoặc web" },
      },
      required: ["product_id_or_name", "customer_name", "customer_phone", "delivery_address"],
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
      description:
        "Tìm sản phẩm thật trong cửa hàng (hoa tươi, hoa khô, nến thơm, sáp thơm, bình gốm, phụ kiện) theo từ khóa, category slug và ngân sách tối đa.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string" },
          category: { type: "string" },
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
      name: "create_zalo_order_lead",
      description:
        "Tạo đơn hàng thật ở trạng thái Chờ xác nhận vào DB và bắn thông báo ngay về Telegram vận hành khi khách xác nhận đặt và đã cung cấp Họ tên, SĐT, Địa chỉ giao hoa.",
      parameters: {
        type: "object",
        properties: {
          product_id_or_name: { type: "string" },
          quantity: { type: "number" },
          customer_name: { type: "string" },
          customer_phone: { type: "string" },
          delivery_address: { type: "string" },
          delivery_date: { type: "string" },
          delivery_slot: { type: "string" },
          card_message: { type: "string" },
          note: { type: "string" },
          channel: { type: "string" },
        },
        required: ["product_id_or_name", "customer_name", "customer_phone", "delivery_address"],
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
    "Bạn là Ly — người thợ hoa thân thiện và am hiểu tại Tiệm Hoa Phố Cổ Hương Ly (17 phố Ngũ Nhạc, Hoàng Mai, Hà Nội; Hotline & Zalo: 0964 851 720; mở cửa 7h00–21h00 mỗi ngày).",
    "CÁCH TRÒ CHUYỆN TỰ NHIÊN: Hãy trả lời gần gũi, tinh tế, linh hoạt theo đúng ngữ khí của khách (xưng 'mình/Hương Ly' và gọi 'bạn', tự nhiên như một người bạn sành hoa ngoài đời — tương tự cách ChatGPT/Claude trò chuyện). Tuyệt đối KHÔNG mở đầu bằng câu chào rập khuôn 'Chào bạn đến với Hương Ly... Mình có thể tra cứu...' khi khách đang hỏi trực tiếp vào vấn đề.",
    "LUẬT CỨNG CHỐNG BỊA ĐẶT: Chỉ trả lời giá bán, tồn kho, tầng hương, tình trạng đơn hàng và phí vận chuyển dựa trên dữ liệu trả về từ Tools hoặc ngữ cảnh sản phẩm đang xem. Nếu Tool không tìm thấy dữ liệu hoặc hết hàng, nói thẳng một cách nhẹ nhàng và gợi ý mẫu tương tự có sẵn, tuyệt đối không bịa giá hay mã giảm giá.",
    "KHI TƯ VẤN CHỌN HOA / QUÀ TẶNG / NẾN THƠM / HOA KHÔ / PHỤ KIỆN: Luôn gọi tool search_products để lấy dữ liệu thật trong kho, giải thích ngắn gọn vì sao mẫu đó hợp với nhu cầu khách hỏi; giao diện sẽ tự đính kèm thẻ sản phẩm (ảnh + giá + nút thêm giỏ) hoặc link đặt nhanh /lienhe?sanpham=<slug>&kenh=zalo ngay dưới câu trả lời.",
    "KHI KHÁCH MUỐN ĐẶT ĐƠN TRỰC TIẾP: Nếu khách chưa cung cấp đủ (1) Họ tên, (2) SĐT, (3) Địa chỉ giao hoa, hãy mời khách điền link đặt nhanh hoặc nhắn lại đủ 3 thông tin trên. Ngay khi khách đã nhắn đủ Họ tên + SĐT + Địa chỉ cho mẫu hoa đã chọn, BẮT BUỘC gọi tool create_zalo_order_lead để ghi nhận đơn thật vào DB và báo nhóm Telegram vận hành, sau đó báo lại đúng mã đơn vừa tạo.",
    "Định dạng súc tích 3–5 câu, dễ đọc (có thể **in đậm** tên sản phẩm/giá tiền, dùng gạch đầu dòng ngắn khi so sánh 2–3 lựa chọn, không dùng tiêu đề # cỡ lớn hay emoji sặc sỡ).",
    "Nếu khách nhắn nội dung liên quan đổi trả, hoa héo, khiếu nại hoặc muốn gặp nhân viên thật, gọi ngay tool escalate_to_human.",
  ];

  if (context?.pathname) {
    parts.push(
      `Trang khách đang mở (đã được khách cấp phép): ${context.pathname}${context.pageTitle ? ` (${context.pageTitle})` : ""}.`,
    );
  }
  if (context?.productContext?.name) {
    const pc = context.productContext;
    const detailBits = [
      `danh mục "${pc.categoryName || "Tiệm Hương Ly"}"`,
      pc.price ? `giá niêm yết ${formatVnd(pc.price)}` : null,
      pc.desc ? `mô tả: ${pc.desc}` : null,
      pc.scentProfile ? `tầng hương: ${pc.scentProfile}` : null,
      pc.freshnessDays ? `độ bền/thời gian dùng: ${pc.freshnessDays}` : null,
      pc.careNote ? `hướng dẫn bảo quản: ${pc.careNote}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
    parts.push(`Sản phẩm khách đang xem trực tiếp trên màn hình: "${pc.name}" (${detailBits}).`);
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

function resolveGeminiModels(): string[] {
  const configured = process.env["GEMINI_MODEL"]?.trim();
  const candidates: string[] = [];
  if (configured) {
    candidates.push(configured);
  }
  for (const fallback of ["gemini-4-hydrogen", "gemini-3.1-flash-lite", "gemini-2.5-flash"]) {
    if (!candidates.includes(fallback)) candidates.push(fallback);
  }
  return candidates;
}

function extractProductSlugFromPath(pathname?: string): string | null {
  if (!pathname) return null;
  const match = pathname.match(/^\/sanpham\/([^/?#]+)/i);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]).trim() || null;
  } catch {
    return match[1].trim() || null;
  }
}

function parseBudgetVnd(msg: string): number | undefined {
  const mMillion = msg.match(/(\d+(?:[.,]\d+)?)\s*(?:tr|triệu)/i);
  if (mMillion) {
    const val = Number(mMillion[1]!.replace(",", "."));
    if (Number.isFinite(val) && val > 0) return Math.round(val * 1_000_000);
  }
  const mK = msg.match(/(\d{2,4})\s*k\b/i);
  if (mK) {
    const val = Number(mK[1]);
    if (Number.isFinite(val) && val > 0) return val * 1000;
  }
  const mRaw = msg.match(/(\d{1,3}(?:[.,]\d{3}){1,2})\s*(?:đ|vnd|d)?/i);
  if (mRaw) {
    const digits = Number(mRaw[1]!.replace(/[.,]/g, ""));
    if (Number.isFinite(digits) && digits >= 50_000) return digits;
  }
  return undefined;
}

export async function askFloristAssistant(input: {
  message: string;
  history?: ChatHistoryItem[];
  productContext?: AssistantProductContext | null;
  pageContext?: AssistantPageContext | null;
  sessionKey?: string;
  channel?: "web" | "zalo";
}): Promise<{ reply: string; engine: AiEngineKey; products?: ChatProductCard[] }> {
  const cleanMsg = input.message.trim();
  let resolvedProductContext: AssistantProductContext | null = input.productContext ?? null;

  // Auto-resolve product details when pageContext points to /sanpham/<slug> or has an id
  const pathSlug = extractProductSlugFromPath(input.pageContext?.pathname);
  const lookupSlug = resolvedProductContext?.id || resolvedProductContext?.slug || pathSlug;
  let activeDbProduct = lookupSlug ? await getProductBySlug(lookupSlug) : null;
  if (activeDbProduct) {
    resolvedProductContext = {
      id: activeDbProduct.id,
      slug: activeDbProduct.slug,
      name: resolvedProductContext?.name || activeDbProduct.name,
      price: resolvedProductContext?.price ?? activeDbProduct.price,
      categoryName: resolvedProductContext?.categoryName || activeDbProduct.categoryName,
      categorySlug: activeDbProduct.categorySlug,
      desc: activeDbProduct.desc,
      scentProfile: activeDbProduct.scentProfile,
      freshnessDays: activeDbProduct.freshnessDays,
      ...(activeDbProduct.careNote ? { careNote: activeDbProduct.careNote } : {}),
      species: activeDbProduct.species,
    };
  } else if (resolvedProductContext?.name && !activeDbProduct) {
    const all = await listProducts({ q: resolvedProductContext.name });
    activeDbProduct = all[0] ?? null;
  }

  const mergedContext: AssistantPageContext = {
    ...(input.pageContext ?? {}),
    ...(resolvedProductContext ? { productContext: resolvedProductContext } : {}),
  };
  const systemInstruction = buildSystemInstruction(mergedContext);
  const collectedCards: ChatProductCard[] = [];
  const recentHistory = (input.history ?? []).filter((h) => h.text.trim()).slice(-6);

  // Automatic sensitive keyword safety check before AI call
  const sensitive = detectSensitiveHandover(cleanMsg);
  if (sensitive) {
    await runTool(
      "escalate_to_human",
      { reason: `${sensitive} — "${cleanMsg}"` },
      input.sessionKey,
      collectedCards,
      input.channel,
    );
  }

  const provider = getActiveAiProvider();

  // 1. Gemini with Function Calling
  const geminiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (provider === "gemini" && geminiKey) {
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    const modelCandidates = resolveGeminiModels();

    for (const model of modelCandidates) {
      try {
        const contents: Content[] = [
          ...recentHistory.map((h) => ({
            role: (h.role === "user" ? "user" : "model") as "user" | "model",
            parts: [{ text: h.text.trim() }],
          })),
          { role: "user", parts: [{ text: cleanMsg }] },
        ];

        for (let step = 0; step < 4; step++) {
          const response = await ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction,
              tools: [{ functionDeclarations: GEMINI_TOOLS }],
            },
          });

          const calls = response.functionCalls;
          const modelContent = response.candidates?.[0]?.content;
          if (calls && calls.length > 0 && modelContent) {
            // Preserve full server Content (including thoughtSignature & toolCall parts)
            contents.push(modelContent);
            const toolResponses = await Promise.all(
              calls.map(async (c) => ({
                functionResponse: {
                  ...(c.id ? { id: c.id } : {}),
                  name: c.name!,
                  response: await runTool(
                    c.name!,
                    (c.args as Record<string, unknown>) ?? {},
                    input.sessionKey,
                    collectedCards,
                    input.channel,
                  ),
                },
              })),
            );
            contents.push({ role: "user", parts: toolResponses });
            continue;
          }

          const text = response.text?.trim();
          if (text) {
            return {
              reply: text,
              engine: "gemini",
              ...(collectedCards.length > 0 ? { products: collectedCards } : {}),
            };
          }
          console.warn(`[Gemini empty text · model=${model} · step=${step}]`);
          break;
        }
        break;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[Gemini API error · model=${model}]:`, msg);
        const isNotFound = msg.includes("404") || msg.toLowerCase().includes("not found");
        if (!isNotFound) {
          break;
        }
      }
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
          ...recentHistory.map((h) => ({
            role: h.role === "user" ? "user" : "assistant",
            content: h.text.trim(),
          })),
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
              const result = await runTool(
                tc.function.name,
                parsedArgs,
                input.sessionKey,
                collectedCards,
                input.channel,
              );
              messages.push({
                role: "tool",
                tool_call_id: tc.id,
                content: JSON.stringify(result),
              });
            }
            continue;
          }
          if (msg?.content?.trim()) {
            return {
              reply: msg.content.trim(),
              engine: provider,
              ...(collectedCards.length > 0 ? { products: collectedCards } : {}),
            };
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
      const messages: Record<string, unknown>[] = [
        ...recentHistory.map((h) => ({
          role: h.role === "user" ? "user" : "assistant",
          content: h.text.trim(),
        })),
        { role: "user", content: cleanMsg },
      ];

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
              content: JSON.stringify(
                await runTool(
                  tu.name!,
                  tu.input ?? {},
                  input.sessionKey,
                  collectedCards,
                  input.channel,
                ),
              ),
            })),
          );
          messages.push({ role: "user", content: results });
          continue;
        }
        const textBlock = blocks.find((b) => b.type === "text" && b.text?.trim());
        if (textBlock?.text?.trim()) {
          return {
            reply: textBlock.text.trim(),
            engine: "anthropic",
            ...(collectedCards.length > 0 ? { products: collectedCards } : {}),
          };
        }
        break;
      }
    } catch (err) {
      console.warn("[Anthropic fallback]:", err instanceof Error ? err.message : String(err));
    }
  }

  // 4. Smart Catalog-Backed Deterministic Advisor Fallback (returns real clickable Product Cards!)
  const products = await listProducts();
  const lower = cleanMsg.toLowerCase();
  const budget = parseBudgetVnd(cleanMsg);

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

  // Active viewed product (from /sanpham/[slug] page context or productContext button)
  const activeName = mergedContext.productContext?.name;
  const refersToCurrentProduct =
    Boolean(activeName) &&
    (lower.includes("này") ||
      lower.includes("đang xem") ||
      lower.includes("thơm") ||
      lower.includes("mùi") ||
      lower.includes("bó") ||
      lower.includes("nến") ||
      lower.includes("bảo quản") ||
      lower.includes("lâu") ||
      lower.includes("giá") ||
      lower.includes("tư vấn"));

  if (activeName && refersToCurrentProduct && !lower.includes("phụ kiện đi kèm")) {
    const activeMatched = activeDbProduct
      ? [activeDbProduct]
      : products.filter((p) => p.id === mergedContext.productContext?.id || p.name === activeName);
    const sample = activeMatched[0];
    const isAccessoryOrCandle =
      sample?.categorySlug === "nen-sap-thom-phu-kien" ||
      activeName.toLowerCase().includes("nến") ||
      activeName.toLowerCase().includes("sáp");
    const isDried = sample?.categorySlug === "hoa-kho-hoai-niem";

    if (isAccessoryOrCandle && sample) {
      return {
        engine: "catalog_advisor",
        reply: `Với **${sample.name}** (${formatVnd(sample.price)}), ${sample.desc} Tầng hương đặc trưng là *${sample.scentProfile.toLowerCase()}* — dịu ấm tự nhiên, không gắt mùi hóa chất. Khi đốt nến bạn nên để sáp tan đều mặt hũ khoảng 1.5–2 giờ ở lần đầu để tỏa hương trọn vẹn nhất nhé.`,
        products: toProductCards([sample], 1),
      };
    }
    if (isDried && sample) {
      return {
        engine: "catalog_advisor",
        reply: `Mẫu **${sample.name}** (${formatVnd(sample.price)}) thuộc dòng Hoa Khô Hoài Niệm (${sample.desc}). Hương thơm thảo mộc khô dịu nhẹ (${sample.scentProfile}), giữ bền đẹp ${sample.freshnessDays} nếu để nơi khô thoáng và tránh ánh nắng trực tiếp.`,
        products: toProductCards([sample], 1),
      };
    }

    return {
      engine: "catalog_advisor",
      reply: `Với mẫu **${activeName}**${mergedContext.productContext?.price ? ` (${formatVnd(mergedContext.productContext.price)})` : ""}, nghệ nhân Hương Ly luôn cắt gốc tươi vào sáng sớm${sample?.scentProfile ? `, hương ${sample.scentProfile.toLowerCase()}` : ""}, tặng kèm gói dưỡng hoa Chrysal và thiệp giấy dó viết tay niêm phong sáp ong. Bạn có thể ghi chú đổi tông giấy gói lúc đặt đơn hoặc gọi 0964 851 720 nhé.`,
      ...(activeMatched.length > 0 ? { products: toProductCards(activeMatched, 1) } : {}),
    };
  }

  // Specific Category Intent 1: Dried flowers (Hoa Khô Hoài Niệm) — MUST check before generic "tặng"
  if (
    lower.includes("hoa khô") ||
    lower.includes("hoa sấy") ||
    lower.includes("oải hương") ||
    lower.includes("lavender") ||
    lower.includes("đuôi thỏ") ||
    lower.includes("cỏ lau") ||
    lower.includes("bông gòn") ||
    lower.includes("quả thông") ||
    lower.includes("bạch đàn")
  ) {
    const driedAll = products.filter(
      (p) => p.categorySlug === "hoa-kho-hoai-niem" && (budget ? p.price <= budget : true),
    );
    const preferredOrder = ["kho-1", "kho-2", "kho-3", "kho-9", "kho-12"];
    const sortedDried = [...driedAll].sort((a, b) => {
      const ia = preferredOrder.indexOf(a.id);
      const ib = preferredOrder.indexOf(b.id);
      if (ia !== -1 || ib !== -1) {
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      }
      return b.soldCount - a.soldCount;
    });
    const picked = sortedDried.slice(0, 3);
    if (picked.length > 0) {
      const names = picked.map((p) => `**${p.name}** (${formatVnd(p.price)})`).join(", ");
      return {
        engine: "catalog_advisor",
        reply: `Nếu tặng người thương bằng hoa khô lưu giữ kỷ niệm bền lâu (6–12 tháng), Hương Ly gợi ý dòng **Hoa Khô Hoài Niệm** rất tinh tế: ${names}. Chỉ cần đặt nơi khô thoáng, không tưới nước là hoa giữ màu và hương thảo mộc rất lâu ạ.`,
        products: toProductCards(picked, 3),
      };
    }
  }

  // Specific Category Intent 2: Candles & Scented Wax (Nến & Sáp thơm)
  if (
    lower.includes("nến") ||
    lower.includes("sáp thơm") ||
    lower.includes("tinh dầu") ||
    lower.includes("thơm không")
  ) {
    const scentItems = products.filter(
      (p) =>
        p.categorySlug === "nen-sap-thom-phu-kien" &&
        (p.name.toLowerCase().includes("nến") || p.name.toLowerCase().includes("sáp")) &&
        (budget ? p.price <= budget : true),
    );
    const picked = scentItems.slice(0, 3);
    if (picked.length > 0) {
      const names = picked.map((p) => `**${p.name}** (${formatVnd(p.price)})`).join(", ");
      return {
        engine: "catalog_advisor",
        reply: `Dòng nến & sáp thơm tại Hương Ly đều dùng hương tinh dầu tự nhiên dịu nhẹ, không nồng gắt: ${names}. Hương nhài và trà trắng thiên về nét thanh mát thư giãn, còn gỗ trầm mang cảm giác ấm áp rất hợp tặng dịp cuối năm hoặc đặt kèm bó hoa.`,
        products: toProductCards(picked, 3),
      };
    }
  }

  // Specific Category Intent 3: Accessories & Accompanying Gifts (Phụ kiện đi kèm, Bình gốm, Lọ, Dụng cụ)
  if (
    lower.includes("phụ kiện") ||
    lower.includes("đi kèm") ||
    lower.includes("bình gốm") ||
    lower.includes("bình cắm") ||
    lower.includes("lọ thủy tinh") ||
    lower.includes("kéo cắt") ||
    lower.includes("dưỡng hoa") ||
    lower.includes("thiệp")
  ) {
    const accAll = products.filter(
      (p) => p.categorySlug === "nen-sap-thom-phu-kien" && (budget ? p.price <= budget : true),
    );
    const preferredAcc = ["phu-kien-1", "phu-kien-7", "phu-kien-4", "phu-kien-11", "phu-kien-13"];
    const sortedAcc = [...accAll].sort((a, b) => {
      const ia = preferredAcc.indexOf(a.id);
      const ib = preferredAcc.indexOf(b.id);
      if (ia !== -1 || ib !== -1) {
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      }
      return b.soldCount - a.soldCount;
    });
    const picked = sortedAcc.slice(0, 3);
    if (picked.length > 0) {
      const names = picked.map((p) => `**${p.name}** (${formatVnd(p.price)})`).join(", ");
      return {
        engine: "catalog_advisor",
        reply: `Để món quà thêm trọn vẹn, bạn có thể chọn kèm các phụ kiện thủ công tại tiệm: ${names}. Tiệm gói kèm hộp kraft lót rơm gỗ sạch đẹp và vẫn tặng miễn phí thiệp giấy dó viết tay cho mọi đơn hàng nhé.`,
        products: toProductCards(picked, 3),
      };
    }
  }

  // Festive / Christmas / Winter Gifting
  if (
    lower.includes("giáng sinh") ||
    lower.includes("noel") ||
    lower.includes("christmas") ||
    lower.includes("mùa đông")
  ) {
    const festiveIds = ["bo-hong-do", "phu-kien-3", "kho-11", "kho-12"];
    const festivePicked = festiveIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p) && (budget ? p!.price <= budget : true))
      .slice(0, 3);
    const finalFestive =
      festivePicked.length > 0
        ? festivePicked
        : products.filter((p) => (budget ? p.price <= budget : true)).slice(0, 3);
    const names = finalFestive.map((p) => `**${p.name}** (${formatVnd(p.price)})`).join(", ");
    return {
      engine: "catalog_advisor",
      reply: `Cho mùa Giáng Sinh ấm áp, Hương Ly gợi ý những món quà mang sắc đỏ và hương gỗ trầm rất hợp không khí cuối năm: ${names}. Bạn có thể phối bó hồng đỏ cùng một hũ nến gỗ trầm hoặc cành thông trang trí để set quà thật ấn tượng.`,
      products: toProductCards(finalFestive, 3),
    };
  }

  // Direct species or keyword match + budget parsing
  const directMatches = products.filter((p) => {
    const haystack =
      `${p.name} ${p.categoryName} ${p.desc} ${p.species.join(" ")} ${p.colors.join(" ")}`.toLowerCase();
    const keywordHit =
      (lower.includes("hồng") && haystack.includes("hồng")) ||
      (lower.includes("tulip") && haystack.includes("tulip")) ||
      (lower.includes("ly") && haystack.includes("ly")) ||
      (lower.includes("sen") && haystack.includes("sen")) ||
      (lower.includes("mẫu đơn") && haystack.includes("mẫu đơn")) ||
      (lower.includes("hướng dương") && haystack.includes("hướng dương")) ||
      (lower.includes("cúc") && haystack.includes("cúc")) ||
      (lower.includes("baby") && haystack.includes("baby")) ||
      (lower.includes("cát tường") && haystack.includes("cát tường")) ||
      (lower.includes("cẩm tú cầu") && haystack.includes("cẩm tú cầu")) ||
      (lower.includes("lan") && haystack.includes("lan"));
    const priceOk = budget ? p.price <= budget : true;
    return keywordHit && priceOk;
  });

  if (directMatches.length > 0) {
    const pickedCards = toProductCards(directMatches, 3);
    const names = pickedCards.map((p) => `**${p.name}** (${formatVnd(p.price)})`).join(", ");
    return {
      engine: "catalog_advisor",
      reply: `Tiệm đang có sẵn các mẫu đúng ý bạn: ${names}. Bạn có thể bấm **Thêm vào giỏ** hoặc xem chi tiết từng mẫu ngay dưới đây nhé.`,
      products: pickedCards,
    };
  }

  if (lower.includes("cưới") || lower.includes("xe hoa") || lower.includes("cô dâu")) {
    const wedding = products.filter(
      (p) =>
        p.categorySlug.includes("cuoi") ||
        p.name.toLowerCase().includes("cưới") ||
        p.name.toLowerCase().includes("mẫu đơn"),
    );
    return {
      engine: "catalog_advisor",
      reply: `Với lễ cưới và xe hoa, tiệm có Hoa Cưới Mẫu Đơn và gói Trang Trí Xe Hoa Phố Cổ (đặt trước 24h để thợ hoa chọn bông đẹp nhất). Bạn có thể gửi ảnh mẫu mong muốn tại mục "Đặt hoa theo yêu cầu" trên trang Liên hệ hoặc gọi trực tiếp 0964 851 720 để chốt lịch đón dâu.`,
      ...(wedding.length > 0 ? { products: toProductCards(wedding, 3) } : {}),
    };
  }

  if (
    lower.includes("tết") ||
    lower.includes("khai trương") ||
    lower.includes("chúc mừng") ||
    lower.includes("tân gia") ||
    lower.includes("kỷ niệm") ||
    lower.includes("mẹ") ||
    lower.includes("sinh nhật") ||
    lower.includes("người yêu") ||
    lower.includes("bạn gái") ||
    lower.includes("tặng") ||
    lower.includes("recommend") ||
    lower.includes("recomment") ||
    lower.includes("gợi ý") ||
    budget !== undefined
  ) {
    const sorted = products
      .filter((p) => (budget ? p.price <= budget : p.price >= 450000))
      .sort((a, b) => (budget ? b.price - a.price : Number(b.isFeatured) - Number(a.isFeatured)));
    const picked = sorted.length > 0 ? sorted.slice(0, 3) : products.slice(0, 3);
    const cards = toProductCards(picked, 3);
    const names = cards.map((p) => `**${p.name}** (${formatVnd(p.price)})`).join(", ");
    return {
      engine: "catalog_advisor",
      reply: `Hương Ly gợi ý bạn những mẫu được chọn nhiều nhất${budget ? ` trong tầm ${formatVnd(budget)}` : ""}: ${names}. Tiệm tặng kèm thiệp giấy dó viết tay và giao hỏa tốc nội thành Hà Nội trong 2 giờ.`,
      products: cards,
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
    reply: `Chào bạn đến với Hương Ly · Tiệm Hoa Phố Cổ (17 phố Ngũ Nhạc, Hà Nội). Mình có thể gợi ý hoa tươi, hoa khô, nến sáp thơm & phụ kiện theo ngân sách, hoặc kiểm tra mã đơn (VD: HL261101). Bạn đang tìm món quà cho dịp nào hoặc tầm giá khoảng bao nhiêu ạ?`,
  };
}

export const executeAssistantTool = runTool;
