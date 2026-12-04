import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatCurrencyInputDisplay,
  parseCurrencyInputDigits,
} from "@/components/ui/currency-input";
import {
  buildInvoiceVerifyPayload,
  signInvoiceData,
  verifyInvoiceSignature,
} from "@/lib/invoice-sign";
import {
  getActiveEmailProvider,
  getEmailProviderChain,
  sendTransactionalEmail,
} from "@/lib/services/email.service";
import {
  createOrder,
  deleteDeliveryZone,
  findOrderByCodeOrPhone,
  listDeliveryZones,
  resetEmailDailyUsageMemory,
  updateOrderShipperLocation,
  upsertDeliveryZone,
} from "@/db/store";
import { resolveMapProvider } from "@/components/shop/map-provider";
import {
  detectSensitiveHandover,
  getActiveZaloConfig,
  getActiveZaloMode,
  handleIncomingZaloWebhook,
} from "@/lib/services/zalo-bot.service";
import { askFloristAssistant } from "@/lib/services/chat-assistant.service";
import { createDynamicPaymentQr } from "@/lib/services/payment.service";

describe("CurrencyInput Formatting & Parsing", () => {
  it("định dạng phân tách hàng nghìn bằng dấu phẩy và giữ nguyên chuỗi số sạch", () => {
    expect(formatCurrencyInputDisplay(2150000)).toBe("2,150,000");
    expect(formatCurrencyInputDisplay("680000")).toBe("680,000");
    expect(formatCurrencyInputDisplay("")).toBe("");
    expect(parseCurrencyInputDigits("2,150,000 đ")).toBe("2150000");
  });
});

describe("Invoice HMAC-SHA256 Signing & Verification", () => {
  it("ký số và xác thực toàn vẹn dữ liệu hóa đơn Phố Cổ", () => {
    const payload = {
      orderCode: "HL261101",
      totalAmount: 950000,
      createdAt: "2026-11-27T08:00:00.000Z",
      customerPhone: "0964851720",
    };
    const signed = signInvoiceData(payload);
    expect(signed.payload).toBe(buildInvoiceVerifyPayload(payload));
    expect(signed.sealId).toContain("HL-SEAL-HL261101-");
    expect(signed.shortHash).toHaveLength(16);
    expect(verifyInvoiceSignature(payload, signed.signature)).toBe(true);
    expect(verifyInvoiceSignature({ ...payload, totalAmount: 951000 }, signed.signature)).toBe(
      false,
    );
  });
});

describe("Zalo 3 Modes & Per-User Human Handover", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("đọc cấu hình kênh Zalo qua biến môi trường ACTIVE_ZALO_MODE (cach_1 / cach_2 / cach_3)", async () => {
    vi.stubEnv("ACTIVE_ZALO_MODE", "cach_2");
    expect(getActiveZaloMode()).toBe("cach_2");
    const cfg2 = await getActiveZaloConfig();
    expect(cfg2.mode).toBe("cach_2");
    expect(cfg2.phone).toBe("0964851720");

    vi.stubEnv("ACTIVE_ZALO_MODE", "cach_3");
    expect(getActiveZaloMode()).toBe("cach_3");
    const cfg3 = await getActiveZaloConfig();
    expect(cfg3.mode).toBe("cach_3");
  });

  it("nhận diện /pause, /resume, isSelf === true (30 phút) và từ khóa nhạy cảm", async () => {
    const extId = `zalo-test-${Date.now()}`;

    // Customer sends normal message -> bot replies AUTO
    const first = await handleIncomingZaloWebhook({
      externalUserId: extId,
      customerName: "Chị Lan",
      text: "Cho hỏi giờ mở cửa tiệm hoa",
    });
    expect(first.action).toBe("replied");
    expect(first.shouldBotReply).toBe(true);
    expect(first.botMode).toBe("AUTO");

    // Owner replies manually from phone (isSelf === true, unknown messageId) -> mute 30m
    const selfMsg = await handleIncomingZaloWebhook({
      externalUserId: extId,
      isSelf: true,
      text: "Để anh tự gọi tư vấn chị nhé",
      messageId: "phone-msg-999",
    });
    expect(selfMsg.action).toBe("handover_manual");
    expect(selfMsg.botMode).toBe("MANUAL");

    // Subsequent customer message while MANUAL -> bot skips reply
    const skipped = await handleIncomingZaloWebhook({
      externalUserId: extId,
      text: "Vâng anh ơi",
    });
    expect(skipped.action).toBe("skipped_manual");
    expect(skipped.shouldBotReply).toBe(false);

    // Owner types /resume -> immediately returns AUTO
    const resumed = await handleIncomingZaloWebhook({
      externalUserId: extId,
      text: "/resume",
    });
    expect(resumed.action).toBe("resumed_auto");
    expect(resumed.botMode).toBe("AUTO");

    // Sensitive keyword -> escalates to MANUAL
    expect(detectSensitiveHandover("Hoa bị héo mình muốn đổi trả")).toBeTruthy();
    const escalated = await handleIncomingZaloWebhook({
      externalUserId: extId,
      text: "Hoa giao tới bị héo, cho mình gặp nhân viên",
    });
    expect(escalated.action).toBe("escalated");
    expect(escalated.botMode).toBe("MANUAL");
  });
});

describe("Unified Email Provider & Payment / AI Assistant Services", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetEmailDailyUsageMemory();
  });

  it("chọn đúng Email provider theo ACTIVE_EMAIL_PROVIDER và fallback sandbox an toàn", async () => {
    vi.stubEnv("ACTIVE_EMAIL_PROVIDER", "resend");
    expect(getActiveEmailProvider()).toBe("resend");

    vi.stubEnv("ACTIVE_EMAIL_PROVIDER", "resend,brevo");
    expect(getEmailProviderChain()).toEqual(["resend", "brevo"]);
    expect(getActiveEmailProvider()).toBe("resend");

    const res = await sendTransactionalEmail({
      to: "khach@example.vn",
      subject: "Kiểm thử email Phố Cổ",
      html: "<p>Xin chào</p>",
    });
    expect(res.ok).toBe(true);
    expect(res.provider).toBe("sandbox");
  });

  it("tự động chuyển tiếp từ Resend sang Brevo khi Resend vượt ngưỡng ngày (Lớp 1) hoặc trả lỗi (Lớp 2)", async () => {
    vi.stubEnv("ACTIVE_EMAIL_PROVIDER", "resend,brevo");
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    vi.stubEnv("BREVO_API_KEY", "xkeysib_test_key");
    vi.stubEnv("RESEND_DAILY_LIMIT", "2");

    const calledUrls: string[] = [];
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      calledUrls.push(url);
      if (url.includes("api.resend.com") && calledUrls.length === 1) {
        // Lần đầu mô phỏng Resend lỗi 429 -> Lớp 2 tự chuyển ngay sang Brevo
        return new Response("rate_limit_exceeded", { status: 429 });
      }
      return new Response(JSON.stringify({ id: "ok" }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    // Lần 1: Resend trả 429 -> ngay lập tức failover sang Brevo (chưa tăng bộ đếm Resend)
    const r1 = await sendTransactionalEmail({
      to: "khach1@example.vn",
      subject: "Đơn 1",
      html: "<p>1</p>",
    });
    expect(r1.ok).toBe(true);
    expect(r1.provider).toBe("brevo");
    expect(r1.fallbackFrom).toBe("resend");

    // Lần 2 & 3: Resend gửi thành công 2/2 lượt của ngày
    const r2 = await sendTransactionalEmail({
      to: "khach2@example.vn",
      subject: "Đơn 2",
      html: "<p>2</p>",
    });
    expect(r2.ok).toBe(true);
    expect(r2.provider).toBe("resend");
    expect(r2.dailySentCount).toBe(1);

    const r3 = await sendTransactionalEmail({
      to: "khach3@example.vn",
      subject: "Đơn 3",
      html: "<p>3</p>",
    });
    expect(r3.ok).toBe(true);
    expect(r3.provider).toBe("resend");
    expect(r3.dailySentCount).toBe(2);

    // Lần 4: Đã chạm ngưỡng 2/2 -> Lớp 1 bỏ qua Resend hoàn toàn, đi thẳng sang Brevo
    const callsBeforeR4 = calledUrls.length;
    const r4 = await sendTransactionalEmail({
      to: "khach4@example.vn",
      subject: "Đơn 4",
      html: "<p>4</p>",
    });
    expect(r4.ok).toBe(true);
    expect(r4.provider).toBe("brevo");
    expect(r4.fallbackFrom).toBe("resend");
    expect(calledUrls.slice(callsBeforeR4)).toEqual(["https://api.brevo.com/v3/smtp/email"]);
  });

  it("gửi email thành công qua MailerSend API v1 khi cấu hình MAILERSEND_API_KEY", async () => {
    vi.stubEnv("ACTIVE_EMAIL_PROVIDER_ORDER_STATUS", "mailersend");
    vi.stubEnv("MAILERSEND_API_KEY", "mlsn_test_token_123");

    const fetchMock = vi.fn(async () => new Response("", { status: 202 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await sendTransactionalEmail({
      to: "khach@example.vn",
      subject: "Xác nhận đơn hoa",
      html: "<p>Cảm ơn quý khách</p>",
    });
    expect(res.ok).toBe(true);
    expect(res.provider).toBe("mailersend");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.mailersend.com/v1/email",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer mlsn_test_token_123",
        }),
      }),
    );
  });

  it("trợ lý AI Web fallback trả lời dữ liệu thật từ catalog và từ chối bịa", async () => {
    const res = await askFloristAssistant({
      message: "Cửa hàng mở cửa giờ nào và địa chỉ ở đâu?",
      sessionKey: "test-web-session",
    });
    expect(res.reply).toContain("17");
    expect(res.reply).toContain("0964 851 720");
  });

  it("tạo QR PayOS/SePay có mã QR data URL và nội dung chuyển khoản hợp lệ", async () => {
    const qr = await createDynamicPaymentQr({
      orderCode: "HL998877",
      amount: 550000,
      preferredProvider: "payos",
    });
    expect(qr.provider).toBe("payos");
    expect(qr.orderCode).toBe("HL998877");
    expect(qr.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(qr.transferNote).toBe("HL HL998877");
  });
});

describe("Order & Waybill Tracking + Shipper Live GPS", () => {
  it("tra cứu được đơn hoa bằng cả mã đơn lẫn mã vận đơn và cập nhật tọa độ GPS shipper", async () => {
    const byOrderCode = await findOrderByCodeOrPhone("HL261102");
    expect(byOrderCode).not.toBeNull();
    expect(byOrderCode?.trackingCode).toBe("HL-HN-8802");

    const byTracking = await findOrderByCodeOrPhone("HL-HN-8802");
    expect(byTracking?.orderCode).toBe("HL261102");

    const updated = await updateOrderShipperLocation({
      orderId: byTracking!.id,
      lat: 21.03125,
      lng: 105.84912,
    });
    expect(updated).not.toBeNull();
    expect(updated?.shipperLat).toBe(21.03125);
    expect(updated?.shipperLng).toBe(105.84912);
    expect(updated?.shipperLocationUpdatedAt).toBeTruthy();
  });
});

describe("T1 Dual Map Provider Resolution", () => {
  it("chọn Leaflet miễn phí mặc định khi không có key hoặc ép NEXT_PUBLIC_MAP_PROVIDER=leaflet", () => {
    expect(resolveMapProvider("auto", "")).toBe("leaflet");
    expect(resolveMapProvider("auto", "AIzaTestKey123")).toBe("google");
    expect(resolveMapProvider("leaflet", "AIzaTestKey123")).toBe("leaflet");
    expect(resolveMapProvider("google", "")).toBe("leaflet");
    expect(resolveMapProvider("google", "AIzaTestKey123")).toBe("google");
  });
});

describe("T4 Configurable Delivery Zones (Province -> District -> Wards)", () => {
  it("đọc danh mục địa bàn mặc định, thêm/sửa/xóa khu vực và áp phí ship riêng khi tạo đơn", async () => {
    const initialZones = await listDeliveryZones({ includeInactive: false });
    expect(initialZones.length).toBeGreaterThanOrEqual(14);
    expect(
      initialZones.some((z) => z.province === "Hà Nội" && z.district === "Quận Hoàn Kiếm"),
    ).toBe(true);

    const created = await upsertDeliveryZone({
      province: "Bắc Ninh",
      district: "Thành phố Bắc Ninh",
      wards: ["Phường Suối Hoa", "Phường Tiền An", "Phường Suối Hoa"],
      shippingFeeOverride: 65000,
      isActive: true,
      sortOrder: 99,
    });
    expect(created.province).toBe("Bắc Ninh");
    expect(created.wards).toEqual(["Phường Suối Hoa", "Phường Tiền An"]);
    expect(created.shippingFeeOverride).toBe(65000);

    const orderWithZoneFee = await createOrder({
      customerName: "Anh Nam",
      customerPhone: "0911223344",
      recipientName: "Chị Mai",
      recipientPhone: "0988776655",
      deliveryAddress: "Số 8 Lý Thái Tổ, Phường Suối Hoa, Thành phố Bắc Ninh, Bắc Ninh",
      deliveryProvince: "Bắc Ninh",
      deliveryDistrict: "Thành phố Bắc Ninh",
      deliveryDate: "2026-12-01",
      deliverySlot: "14h – 17h",
      paymentMethod: "cod",
      items: [
        {
          productId: "bo-hong-do-classic",
          productName: "Bó Hồng Đỏ Classic",
          unitPrice: 585000,
          quantity: 1,
          productImage: "/images/hong-do.png",
        },
      ],
    });
    expect(orderWithZoneFee.shippingFee).toBe(65000);
    expect(orderWithZoneFee.totalAmount).toBe(650000);

    const deleted = await deleteDeliveryZone(created.id);
    expect(deleted).toBe(true);
  });
});

describe("C2 Auth Policy, Dual-Stream Email, VietQR Bank & AI Product Cards", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    resetEmailDailyUsageMemory();
  });

  it("tách riêng luồng ACTIVE_EMAIL_PROVIDER_ORDER_STATUS và ACTIVE_EMAIL_PROVIDER_OTP_EMAIL + hỗ trợ Mailgun/Mailjet", async () => {
    vi.stubEnv("ACTIVE_EMAIL_PROVIDER_ORDER_STATUS", "mailjet,resend");
    vi.stubEnv("ACTIVE_EMAIL_PROVIDER_OTP_EMAIL", "mailgun");
    vi.stubEnv("MAILJET_API_KEY", "mj_key");
    vi.stubEnv("MAILJET_SECRET_KEY", "mj_secret");
    vi.stubEnv("MAILGUN_API_KEY", "mg_key");
    vi.stubEnv("MAILGUN_DOMAIN", "mg.shophuongly.id.vn");

    expect(getEmailProviderChain("order_status")).toEqual(["mailjet", "resend"]);
    expect(getEmailProviderChain("otp")).toEqual(["mailgun"]);
    expect(getActiveEmailProvider("otp")).toBe("mailgun");

    const calledUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        calledUrls.push(String(input));
        return new Response(JSON.stringify({ id: "ok" }), { status: 200 });
      }),
    );

    const orderMail = await sendTransactionalEmail({
      to: "khach@example.vn",
      subject: "Xác nhận đơn",
      html: "<p>Đơn hoa</p>",
      stream: "order_status",
    });
    expect(orderMail.ok).toBe(true);
    expect(orderMail.provider).toBe("mailjet");

    const otpMail = await sendTransactionalEmail({
      to: "khach@example.vn",
      subject: "OTP",
      html: "<p>OTP</p>",
      stream: "otp",
    });
    expect(otpMail.ok).toBe(true);
    expect(otpMail.provider).toBe("mailgun");
    expect(calledUrls.some((u) => u.includes("api.mailjet.com/v3.1/send"))).toBe(true);
    expect(calledUrls.some((u) => u.includes("mg.shophuongly.id.vn/messages"))).toBe(true);
  });

  it("tự chuẩn hóa /v3 cho MAILGUN_API_BASE và báo rõ lỗi khi Mailgun chạy sandbox domain", async () => {
    vi.stubEnv("ACTIVE_EMAIL_PROVIDER_OTP_EMAIL", "mailgun");
    vi.stubEnv("MAILGUN_API_KEY", "mg_key");
    vi.stubEnv("MAILGUN_DOMAIN", "sandbox123.mailgun.org");
    vi.stubEnv("MAILGUN_API_BASE", "https://api.mailgun.net");

    const calledUrls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL | Request) => {
        calledUrls.push(String(input));
        return new Response(
          JSON.stringify({
            message:
              "Sandbox subdomains are for test purposes only. Please add your own domain or add the address to authorized recipients.",
          }),
          { status: 400 },
        );
      }),
    );

    const { sendOtpChallenge } = await import("@/lib/services/auth-otp.service");
    const res = await sendOtpChallenge({
      channel: "email",
      target: "khachhang@gmail.com",
      bypassDailyQuota: true,
    });

    expect(calledUrls[0]).toBe("https://api.mailgun.net/v3/sandbox123.mailgun.org/messages");
    expect(res.ok).toBe(false);
    expect(res.message).toContain("sandbox");
  });

  it("mã hóa RFC 2047 tên người gửi tiếng Việt cho Mailgun và dùng font chuẩn không vỡ dấu trong HTML", async () => {
    vi.stubEnv("ACTIVE_EMAIL_PROVIDER_OTP_EMAIL", "mailgun");
    vi.stubEnv("MAILGUN_API_KEY", "mg_key");
    vi.stubEnv("MAILGUN_DOMAIN", "mg.shophuongly.id.vn");
    vi.stubEnv("EMAIL_FROM", "Hương Ly Phố Cổ <no-reply@shophuongly.id.vn>");

    let capturedBody = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
        capturedBody = String(init?.body ?? "");
        return new Response(JSON.stringify({ id: "ok" }), { status: 200 });
      }),
    );

    const { buildPhoCoEmailHtml, sendTransactionalEmail } =
      await import("@/lib/services/email.service");
    const html = buildPhoCoEmailHtml({
      heading: "Mã xác thực 2 lớp",
      paragraphs: ["Hệ thống vừa ghi nhận để hoàn tất bước 2."],
      highlightBox: "984418",
    });

    expect(html).not.toContain("Georgia");
    expect(html).toContain('charset="UTF-8"');
    expect(html).toContain("Segoe UI");

    const res = await sendTransactionalEmail({
      to: "admin@gmail.com",
      subject: "Test",
      html,
      stream: "otp",
    });
    expect(res.ok).toBe(true);
    const params = new URLSearchParams(capturedBody);
    const fromVal = params.get("from") || "";
    expect(fromVal).toContain("=?UTF-8?B?");
    expect(fromVal).toContain("<no-reply@shophuongly.id.vn>");
  });

  it("giải mã đúng mọi mã ngân hàng VietQR (TCB -> 970407 Techcombank, VCB -> 970436 Vietcombank)", async () => {
    const { resolveVietQrBank } = await import("@/lib/services/payment.service");
    expect(resolveVietQrBank("TCB")).toEqual({ bin: "970407", shortName: "Techcombank" });
    expect(resolveVietQrBank("VCB")).toEqual({ bin: "970436", shortName: "Vietcombank" });
    expect(resolveVietQrBank("970415")).toEqual({ bin: "970415", shortName: "VietinBank" });

    vi.stubEnv("VIETQR_BANK_ID", "TCB");
    const qr = await createDynamicPaymentQr({
      orderCode: "HL778899",
      amount: 450000,
      preferredProvider: "vietqr",
    });
    expect(qr.bankName).toBe("Techcombank");
    expect(qr.providerLabel).toContain("Techcombank");
  });

  it("chặn tài khoản nhân sự/quản trị ở OTP Nhanh (không trừ quota) và trừ quota 10 SMS/ngày với khách hàng", async () => {
    const { sendOtpChallenge, getOtpQuotaStatus } = await import("@/lib/services/auth-otp.service");
    vi.stubEnv("FIREBASE_SMS_DAILY_LIMIT", "2");

    // Nhập username quản lý trong tab OTP Nhanh -> bị chặn 403, quota vẫn còn nguyên 2/2
    const blocked = await sendOtpChallenge({ channel: "sms", target: "quanly" });
    expect(blocked.ok).toBe(false);
    expect(blocked.blockedByPolicy).toBe(true);
    expect(blocked.statusCode).toBe(403);
    expect(blocked.message).toContain("quanly");

    const statusAfterBlocked = await getOtpQuotaStatus();
    expect(statusAfterBlocked.sms.remaining).toBe(2);

    // Khách hàng gửi SMS OTP -> trừ dần 2 -> 1 -> 0 -> lần 3 bị chặn 429
    const r1 = await sendOtpChallenge({ channel: "sms", target: "0912345678" });
    expect(r1.ok).toBe(true);
    expect(r1.quota?.sms.remaining).toBe(1);

    const r2 = await sendOtpChallenge({ channel: "sms", target: "0988112233" });
    expect(r2.ok).toBe(true);
    expect(r2.quota?.sms.remaining).toBe(0);

    const r3 = await sendOtpChallenge({ channel: "sms", target: "0977554433" });
    expect(r3.ok).toBe(false);
    expect(r3.quotaExhausted).toBe(true);
    expect(r3.statusCode).toBe(429);
  });

  it("ký và xác thực token 2FA cho super_admin + chatbot fallback trả về thẻ sản phẩm thật", async () => {
    const { signAdmin2faToken, verifyAdmin2faToken } = await import("@/lib/auth");
    const token = await signAdmin2faToken({
      userId: "user-admin-1",
      email: "admin@huongly.vn",
      username: "huongly.founder",
    });
    const payload = await verifyAdmin2faToken(token);
    expect(payload?.userId).toBe("user-admin-1");
    expect(payload?.purpose).toBe("admin_2fa");

    const chatRes = await askFloristAssistant({
      message: "Tư vấn bó hoa tặng sinh nhật mẹ tầm 800k",
      sessionKey: "test-cards-session",
    });
    expect(chatRes.products).toBeDefined();
    expect(chatRes.products!.length).toBeGreaterThan(0);
    expect(chatRes.products![0]!.slug).toBeTruthy();
    expect(chatRes.products![0]!.price).toBeLessThanOrEqual(800000);
  });
});

describe("T1/T2/T3 Chatbot Gemini, Page Context & Zalo Bot 0766139201", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("tự đọc ngữ cảnh /sanpham/phu-kien-1 và tư vấn đúng nến thơm, hoa khô, phụ kiện đi kèm", async () => {
    const candleRes = await askFloristAssistant({
      message: "cái dòng nến tớ đang xem này nó thơm không",
      pageContext: { pathname: "/sanpham/phu-kien-1" },
      sessionKey: "test-candle-ctx",
    });
    expect(candleRes.reply).toContain("Nến Hũ Hổ Phách");
    expect(candleRes.products?.[0]?.slug).toBe("phu-kien-1");

    const driedRes = await askFloristAssistant({
      message: "vậy hoa khô nào tớ nên mua để tặng cho người yêu",
      sessionKey: "test-dried",
    });
    expect(driedRes.products?.length).toBeGreaterThan(0);
    expect(driedRes.products?.every((p) => p.categoryName.includes("Hoa Khô"))).toBe(true);

    const accRes = await askFloristAssistant({
      message: "recommend cho tớ phụ kiện đi kèm đi",
      sessionKey: "test-acc",
    });
    expect(accRes.products?.length).toBeGreaterThan(0);
    expect(
      accRes.products?.some(
        (p) => p.name.includes("Nến") || p.name.includes("Bình") || p.name.includes("Sáp"),
      ),
    ).toBe(true);
  });

  it("trả cấu hình Zalo Bot phụ mặc định 0766139201 tách biệt với hotline chủ tiệm và webhook OpenClaw tra cứu sản phẩm thật", async () => {
    vi.stubEnv("ACTIVE_ZALO_MODE", "cach_2");
    vi.stubEnv("ZALO_C2_PERSONAL_URL", "https://zalo.me/0766139201");
    const cfg = await getActiveZaloConfig();
    expect(cfg.ownerPhone).toBe("0964851720");
    expect(cfg.ownerLink).toBe("https://zalo.me/0964851720");
    expect(cfg.botPhone).toBe("0766139201");
    expect(cfg.botLink).toBe("https://zalo.me/0766139201");

    const webhookRes = await handleIncomingZaloWebhook({
      externalUserId: `zalo-c2-db-${Date.now()}`,
      customerName: "Anh Minh",
      text: "Tư vấn giúp mình hoa khô tặng người yêu",
    });
    expect(webhookRes.action).toBe("replied");
    expect(webhookRes.shouldBotReply).toBe(true);
    expect(webhookRes.reply).toContain("/sanpham/");
    expect(webhookRes.reply).toContain("/lienhe?sanpham=");
    expect(webhookRes.reply).toContain("kenh=zalo");
  });
});

describe("T1 Zalo Order Lead & T2 Live Catalog / CMS / Client Env Sync", () => {
  it("create_zalo_order_lead từ chối khi thiếu thông tin và tạo đơn + lưu DB khi đủ dữ liệu", async () => {
    const { executeAssistantTool } = await import("@/lib/services/chat-assistant.service");
    const incomplete = await executeAssistantTool(
      "create_zalo_order_lead",
      {
        product_id_or_name: "hoa-hong-ecuador-do",
        customer_name: "Chị Lan",
      },
      "zalo-test-incomplete",
      undefined,
      "zalo",
    );
    expect(incomplete["created"]).toBe(false);
    expect(Array.isArray(incomplete["missingFields"])).toBe(true);
    expect((incomplete["missingFields"] as string[]).length).toBeGreaterThan(0);

    const uniquePhone = `0987${Date.now().toString().slice(-6)}`;
    const valid = await executeAssistantTool(
      "create_zalo_order_lead",
      {
        product_id_or_name: "phu-kien-1",
        customer_name: "Chị Lan Anh",
        customer_phone: uniquePhone,
        delivery_address: "28 Hàng Đào, Hoàn Kiếm, Hà Nội",
        quantity: 1,
        delivery_slot: "14:00 - 16:00",
        card_message: "Chúc mừng sinh nhật",
      },
      `zalo-lead-${Date.now()}`,
      undefined,
      "zalo",
    );
    expect(valid["created"]).toBe(true);
    expect(typeof valid["orderCode"]).toBe("string");

    const stored = await findOrderByCodeOrPhone(String(valid["orderCode"]));
    expect(stored).not.toBeNull();
    expect(stored?.customerPhone).toBe(uniquePhone);
    expect(stored?.status).toBe("pending");
  });

  it("đồng bộ loài hoa mới, bộ lọc danh mục tùy chỉnh và chuẩn hóa originalPrice > price", async () => {
    const { createProduct } = await import("@/db/store");
    const { filterShopProducts, getCategoryFilterConfig, shopFilterOptions, toShopProduct } =
      await import("@/lib/shop-catalog");

    const invalidDiscountProduct = await createProduct({
      name: "Bó Ánh Tuyết Thử Nghiệm",
      categorySlug: "hoa-bo-nghe-thuat",
      price: 520000,
      originalPrice: 480000,
      stock: 5,
      desc: "Sản phẩm kiểm thử lọc loài hoa mới và giá gốc không hợp lệ.",
      species: ["Hoa Ánh Tuyết"],
      colors: ["Trắng"],
      scentProfile: "Mát dịu buổi sớm",
    });
    expect(invalidDiscountProduct.originalPrice).toBeNull();

    const validDiscountProduct = await createProduct({
      name: "Bó Ánh Tuyết Giảm Giá",
      categorySlug: "hoa-bo-nghe-thuat",
      price: 450000,
      originalPrice: 600000,
      stock: 4,
      desc: "Sản phẩm kiểm thử giảm giá hợp lệ.",
      species: ["Hoa Ánh Tuyết"],
      colors: ["Kem"],
    });
    expect(validDiscountProduct.originalPrice).toBe(600000);

    const shopItem1 = toShopProduct(invalidDiscountProduct);
    const shopItem2 = toShopProduct(validDiscountProduct);
    const options = shopFilterOptions([shopItem1, shopItem2], "flower", "hoa-bo-nghe-thuat");
    expect(options).toContain("Hoa Ánh Tuyết");

    const filtered = filterShopProducts([shopItem1, shopItem2], {
      flower: ["Hoa Ánh Tuyết"],
      color: ["Kem"],
    });
    expect(filtered.map((p) => p.id)).toEqual([shopItem2.id]);

    const customCatCfg = getCategoryFilterConfig("danh-muc-tuy-chinh");
    expect(customCatCfg.groups.some((g) => g.key === "flower")).toBe(true);
    expect(customCatCfg.prices.length).toBeGreaterThan(0);
  });

  it("upsertCmsContent hỗ trợ cập nhật theo id và getAllTinHoaArticles không trùng lặp bài viết", async () => {
    const { listCmsContents, upsertCmsContent } = await import("@/db/store");
    const { getAllTinHoaArticles } = await import("@/lib/tinhoa-catalog");

    const initialArticles = await getAllTinHoaArticles();
    const slugSet = new Set(initialArticles.map((a) => a.slug));
    expect(slugSet.size).toBe(initialArticles.length);

    const created = await upsertCmsContent({
      key: `bai-viet-kiem-thu-${Date.now()}`,
      sectionType: "news",
      title: "Tiêu đề nháp ban đầu",
      subtitle: "Tóm tắt ban đầu",
      body: "Nội dung chi tiết bài viết ban đầu.",
      isPublished: true,
    });
    const edited = await upsertCmsContent({
      id: created.id,
      key: `${created.key}-da-sua`,
      sectionType: "news",
      title: "Tiêu đề sau khi chỉnh sửa",
      subtitle: "Tóm tắt đã sửa",
      body: "Nội dung chi tiết sau khi chỉnh sửa.",
      isPublished: true,
    });
    expect(edited.id).toBe(created.id);
    expect(edited.title).toBe("Tiêu đề sau khi chỉnh sửa");

    const cmsAfter = await listCmsContents();
    expect(cmsAfter.filter((c) => c.id === created.id).length).toBe(1);
    const allAfter = await getAllTinHoaArticles();
    expect(
      allAfter.some((a) => a.slug === edited.key && a.title === "Tiêu đề sau khi chỉnh sửa"),
    ).toBe(true);
    expect(new Set(allAfter.map((a) => a.slug)).size).toBe(allAfter.length);
  });

  it("client modules chỉ dùng dot-notation cho biến NEXT_PUBLIC_* để Next.js inline đúng lúc build", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const firebaseClient = fs.readFileSync(
      path.join(process.cwd(), "src/lib/firebase-client.ts"),
      "utf8",
    );
    const trackingMap = fs.readFileSync(
      path.join(process.cwd(), "src/components/shop/DeliveryTrackingMap.tsx"),
      "utf8",
    );
    expect(firebaseClient).not.toMatch(/process\.env\[["']NEXT_PUBLIC_/);
    expect(trackingMap).not.toMatch(/process\.env\[["']NEXT_PUBLIC_/);
    expect(firebaseClient).toContain("process.env.NEXT_PUBLIC_FIREBASE_API_KEY");
    expect(trackingMap).toContain("process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY");
  });
});
