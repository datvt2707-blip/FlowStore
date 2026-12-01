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
