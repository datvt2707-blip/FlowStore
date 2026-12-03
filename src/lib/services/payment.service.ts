import crypto from "node:crypto";
import QRCode from "qrcode";
import { getSiteSettings } from "@/db/store";

/**
 * BỘ ADAPTER THANH TOÁN ĐA CỔNG CẮM-VÀ-CHẠY (PLUG-AND-PLAY PAYMENT ADAPTER)
 * ==============================================================================
 * ACTIVE_PAYMENT_PROVIDER: "payos" | "vietqr" | "vnpay" | "momo" | "sepay"
 * Hỗ trợ EMVCo CRC16 VietQR chuẩn NAPAS, PayOS v2, VNPAY HMAC-SHA512, MoMo v2 HMAC-SHA256 & SePay.
 */

export type PaymentProviderKey = "payos" | "vietqr" | "vnpay" | "momo" | "sepay";

const SUPPORTED_PROVIDERS: PaymentProviderKey[] = ["payos", "vietqr", "vnpay", "momo", "sepay"];

export function getActivePaymentProvider(override?: string | null): PaymentProviderKey {
  const cleanOverride = override?.trim().toLowerCase() as PaymentProviderKey | undefined;
  if (cleanOverride && SUPPORTED_PROVIDERS.includes(cleanOverride)) {
    return cleanOverride;
  }
  const envProvider = process.env["ACTIVE_PAYMENT_PROVIDER"]?.trim().toLowerCase() as
    PaymentProviderKey | undefined;
  if (envProvider && SUPPORTED_PROVIDERS.includes(envProvider)) {
    return envProvider;
  }
  return "payos";
}

function tlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

function crc16Ccitt(data: string): string {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildEmvCoVietQrPayload(input: {
  bankBin: string;
  accountNo: string;
  amount: number;
  purpose: string;
}): string {
  const bin = input.bankBin.replace(/[^0-9]/g, "") || "970422";
  const acc = input.accountNo.replace(/[^A-Za-z0-9]/g, "");
  const cleanPurpose = input.purpose
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .trim()
    .slice(0, 25);

  const bankInfo = tlv("00", bin) + tlv("01", acc);
  const merchantAccountInfo = tlv("00", "A000000727") + tlv("01", bankInfo) + tlv("02", "QRIBFTTA");
  const additionalData = tlv("08", cleanPurpose);

  const rawWithoutCrc =
    tlv("00", "01") +
    tlv("01", "12") +
    tlv("38", merchantAccountInfo) +
    tlv("53", "704") +
    tlv("54", String(Math.round(input.amount))) +
    tlv("58", "VN") +
    tlv("62", additionalData) +
    "6304";

  return `${rawWithoutCrc}${crc16Ccitt(rawWithoutCrc)}`;
}

function formatVnPayDate(date = new Date()): string {
  const vn = new Date(date.getTime() + 7 * 3600000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${vn.getUTCFullYear()}${pad(vn.getUTCMonth() + 1)}${pad(vn.getUTCDate())}${pad(vn.getUTCHours())}${pad(vn.getUTCMinutes())}${pad(vn.getUTCSeconds())}`;
}

type VietQrBankEntry = {
  bin: string;
  shortName: string;
};

const VIETQR_BANKS: Record<string, VietQrBankEntry> = {
  MB: { bin: "970422", shortName: "MB Bank" },
  MBB: { bin: "970422", shortName: "MB Bank" },
  TCB: { bin: "970407", shortName: "Techcombank" },
  TECHCOMBANK: { bin: "970407", shortName: "Techcombank" },
  VCB: { bin: "970436", shortName: "Vietcombank" },
  VIETCOMBANK: { bin: "970436", shortName: "Vietcombank" },
  BIDV: { bin: "970418", shortName: "BIDV" },
  CTG: { bin: "970415", shortName: "VietinBank" },
  VIETINBANK: { bin: "970415", shortName: "VietinBank" },
  ICB: { bin: "970415", shortName: "VietinBank" },
  ACB: { bin: "970416", shortName: "ACB" },
  TPB: { bin: "970423", shortName: "TPBank" },
  TPBANK: { bin: "970423", shortName: "TPBank" },
  VPB: { bin: "970432", shortName: "VPBank" },
  VPBANK: { bin: "970432", shortName: "VPBank" },
  STB: { bin: "970403", shortName: "Sacombank" },
  SACOMBANK: { bin: "970403", shortName: "Sacombank" },
  VIB: { bin: "970441", shortName: "VIB" },
  SHB: { bin: "970443", shortName: "SHB" },
  OCB: { bin: "970448", shortName: "OCB" },
  MSB: { bin: "970426", shortName: "MSB" },
  HDB: { bin: "970437", shortName: "HDBank" },
  HDBANK: { bin: "970437", shortName: "HDBank" },
  SEAB: { bin: "970440", shortName: "SeABank" },
  EXIM: { bin: "970431", shortName: "Eximbank" },
  EIB: { bin: "970431", shortName: "Eximbank" },
  LPB: { bin: "970449", shortName: "LPBank" },
  SCB: { bin: "970429", shortName: "SCB" },
  NAB: { bin: "970428", shortName: "Nam A Bank" },
  KLB: { bin: "970452", shortName: "KienlongBank" },
  AGR: { bin: "970405", shortName: "Agribank" },
  AGRIBANK: { bin: "970405", shortName: "Agribank" },
  CAKE: { bin: "546034", shortName: "CAKE by VPBank" },
  TIMO: { bin: "963388", shortName: "Timo" },
};

const VIETQR_BIN_TO_NAME: Record<string, string> = Object.values(VIETQR_BANKS).reduce<
  Record<string, string>
>((acc, entry) => {
  if (!acc[entry.bin]) acc[entry.bin] = entry.shortName;
  return acc;
}, {});

export function resolveVietQrBank(rawBankId?: string | null): VietQrBankEntry {
  const clean = (rawBankId || "").trim();
  if (!clean) return { bin: "970422", shortName: "MB Bank" };
  const upper = clean.toUpperCase();
  if (VIETQR_BANKS[upper]) return VIETQR_BANKS[upper]!;
  const digits = clean.replace(/[^0-9]/g, "");
  if (digits.length >= 6) {
    return {
      bin: digits,
      shortName: VIETQR_BIN_TO_NAME[digits] || `Ngân hàng (${digits})`,
    };
  }
  return { bin: "970422", shortName: "MB Bank" };
}

export async function createDynamicPaymentQr(input: {
  orderCode: string;
  amount: number;
  description?: string;
  preferredProvider?: string | null;
}): Promise<{
  provider: PaymentProviderKey;
  providerLabel: string;
  orderCode: string;
  amount: number;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  transferNote: string;
  qrDataUrl: string;
  checkoutUrl: string | null;
  expiresAt: string;
  isLiveGateway: boolean;
}> {
  const provider = getActivePaymentProvider(input.preferredProvider);
  const settings = await getSiteSettings();
  const rawBankId = process.env["VIETQR_BANK_ID"]?.trim() || "970422";
  const resolvedBank = resolveVietQrBank(rawBankId);
  const bankId = resolvedBank.bin;
  const bankAccountNo = process.env["VIETQR_ACCOUNT_NO"]?.trim() || settings.bankAccountNo;
  const bankAccountName = process.env["VIETQR_ACCOUNT_NAME"]?.trim() || settings.bankAccountName;
  const transferNote = `HL ${input.orderCode}`;
  const cleanAmount = Math.max(1000, Math.round(input.amount));
  const siteUrl =
    process.env["NEXT_PUBLIC_SITE_URL"]?.trim() ||
    process.env["APP_URL"]?.trim() ||
    "http://localhost:3000";

  let checkoutUrl: string | null = null;
  let qrPayloadString = buildEmvCoVietQrPayload({
    bankBin: bankId,
    accountNo: bankAccountNo,
    amount: cleanAmount,
    purpose: transferNote,
  });
  let isLiveGateway = provider === "vietqr" && Boolean(bankAccountNo);

  // 1. PayOS v2 API integration
  const payosClientId = process.env["PAYOS_CLIENT_ID"]?.trim();
  const payosApiKey = process.env["PAYOS_API_KEY"]?.trim();
  const payosChecksumKey = process.env["PAYOS_CHECKSUM_KEY"]?.trim();

  if (provider === "payos" && payosClientId && payosApiKey && payosChecksumKey) {
    try {
      const numericOrderCode = Number(Date.now().toString().slice(-9));
      const returnUrl = `${siteUrl}/thanh-toan?paid=${input.orderCode}`;
      const cancelUrl = `${siteUrl}/thanh-toan`;
      const desc = (input.description || transferNote).slice(0, 25);
      const rawSig = `amount=${cleanAmount}&cancelUrl=${cancelUrl}&description=${desc}&orderCode=${numericOrderCode}&returnUrl=${returnUrl}`;
      const signature = crypto.createHmac("sha256", payosChecksumKey).update(rawSig).digest("hex");

      const res = await fetch("https://api-merchant.payos.vn/v2/payment-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-client-id": payosClientId,
          "x-api-key": payosApiKey,
        },
        body: JSON.stringify({
          orderCode: numericOrderCode,
          amount: cleanAmount,
          description: desc,
          returnUrl,
          cancelUrl,
          signature,
        }),
      });
      const json = (await res.json()) as {
        code?: string;
        data?: { qrCode?: string; checkoutUrl?: string };
      };
      if (json?.code === "00" && json?.data?.qrCode) {
        qrPayloadString = json.data.qrCode;
        checkoutUrl = json.data.checkoutUrl ?? null;
        isLiveGateway = true;
      }
    } catch (err) {
      console.warn("[PayOS fallback to VietQR]:", err instanceof Error ? err.message : String(err));
    }
  }

  // 2. VNPAY Sandbox/Production Redirect (HMAC-SHA512)
  const vnpTmn = process.env["VNPAY_TMN_CODE"]?.trim();
  const vnpSecret = process.env["VNPAY_HASH_SECRET"]?.trim();
  if (provider === "vnpay" && vnpTmn && vnpSecret) {
    const vnpUrl =
      process.env["VNPAY_URL"]?.trim() || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
    const params: Record<string, string> = {
      vnp_Version: "2.1.0",
      vnp_Command: "pay",
      vnp_TmnCode: vnpTmn,
      vnp_Locale: "vn",
      vnp_CurrCode: "VND",
      vnp_TxnRef: input.orderCode,
      vnp_OrderInfo: (input.description || transferNote).slice(0, 120),
      vnp_OrderType: "other",
      vnp_Amount: String(cleanAmount * 100),
      vnp_ReturnUrl: `${siteUrl}/thanh-toan?paid=${input.orderCode}`,
      vnp_IpAddr: "127.0.0.1",
      vnp_CreateDate: formatVnPayDate(),
    };
    const sortedKeys = Object.keys(params).sort();
    const signData = sortedKeys
      .map((k) => `${k}=${encodeURIComponent(params[k]!).replace(/%20/g, "+")}`)
      .join("&");
    const vnpSecureHash = crypto.createHmac("sha512", vnpSecret).update(signData).digest("hex");
    checkoutUrl = `${vnpUrl}?${signData}&vnp_SecureHash=${vnpSecureHash}`;
    qrPayloadString = checkoutUrl;
    isLiveGateway = true;
  }

  // 3. MoMo Partner v2 (HMAC-SHA256)
  const momoPartner = process.env["MOMO_PARTNER_CODE"]?.trim();
  const momoAccess = process.env["MOMO_ACCESS_KEY"]?.trim();
  const momoSecret = process.env["MOMO_SECRET_KEY"]?.trim();
  if (provider === "momo" && momoPartner && momoAccess && momoSecret) {
    try {
      const requestId = `${input.orderCode}-${Date.now()}`;
      const redirectUrl = `${siteUrl}/thanh-toan?paid=${input.orderCode}`;
      const ipnUrl = `${siteUrl}/api/payments/webhook?provider=momo`;
      const orderInfo = (input.description || transferNote).slice(0, 100);
      const rawSig = `accessKey=${momoAccess}&amount=${cleanAmount}&extraData=&ipnUrl=${ipnUrl}&orderId=${input.orderCode}&orderInfo=${orderInfo}&partnerCode=${momoPartner}&redirectUrl=${redirectUrl}&requestId=${requestId}&requestType=captureWallet`;
      const signature = crypto.createHmac("sha256", momoSecret).update(rawSig).digest("hex");
      const endpoint =
        process.env["MOMO_ENDPOINT"]?.trim() ||
        "https://test-payment.momo.vn/v2/gateway/api/create";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partnerCode: momoPartner,
          accessKey: momoAccess,
          requestId,
          amount: cleanAmount,
          orderId: input.orderCode,
          orderInfo,
          redirectUrl,
          ipnUrl,
          extraData: "",
          requestType: "captureWallet",
          signature,
          lang: "vi",
        }),
      });
      const json = (await res.json()) as { qrCodeUrl?: string; payUrl?: string };
      if (json?.payUrl) {
        checkoutUrl = json.payUrl;
        qrPayloadString = json.qrCodeUrl || json.payUrl;
        isLiveGateway = true;
      }
    } catch (err) {
      console.warn("[MoMo fallback to VietQR]:", err instanceof Error ? err.message : String(err));
    }
  }

  // 4. SePay Bank Virtual Account QR
  const sepayAcc = process.env["SEPAY_ACCOUNT_NUMBER"]?.trim();
  if (provider === "sepay" && sepayAcc) {
    qrPayloadString = buildEmvCoVietQrPayload({
      bankBin: bankId,
      accountNo: sepayAcc,
      amount: cleanAmount,
      purpose: transferNote,
    });
    isLiveGateway = true;
  }

  const qrDataUrl = await QRCode.toDataURL(qrPayloadString, {
    width: 320,
    margin: 2,
    color: {
      dark: "#24402f",
      light: "#ede4d0",
    },
  });

  const labels: Record<PaymentProviderKey, string> = {
    payos: "PayOS · Chuyển khoản QR 24/7",
    vietqr: `VietQR · Ngân hàng ${resolvedBank.shortName}`,
    vnpay: "VNPAY-QR · Cổng thanh toán",
    momo: "Ví điện tử MoMo QR",
    sepay: "SePay · Đối soát tự động",
  };

  return {
    provider,
    providerLabel: labels[provider],
    orderCode: input.orderCode,
    amount: cleanAmount,
    bankName: process.env["VIETQR_BANK_ID"]?.trim() ? resolvedBank.shortName : settings.bankName,
    bankAccountNo: provider === "sepay" && sepayAcc ? sepayAcc : bankAccountNo,
    bankAccountName,
    transferNote,
    qrDataUrl,
    checkoutUrl,
    expiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
    isLiveGateway,
  };
}

export function verifyPaymentWebhook(input: {
  provider: PaymentProviderKey;
  headers: Headers;
  body: Record<string, unknown>;
}): { valid: boolean; orderCode: string | null; transactionRef?: string; amount?: number } {
  const body = input.body;
  const fallbackSecret = process.env["PAYMENT_WEBHOOK_SECRET"]?.trim();
  const headerSecret = input.headers.get("x-webhook-secret")?.trim();

  if (input.provider === "sepay") {
    const token = process.env["SEPAY_API_TOKEN"]?.trim();
    const auth = input.headers.get("authorization")?.trim() || "";
    const matchedToken = token && (auth === `Apikey ${token}` || auth === `Bearer ${token}`);
    const content = String(body["content"] || body["description"] || body["orderCode"] || "");
    const codeMatch = content.match(/HL\d{4,8}/i);
    const valid = Boolean(matchedToken || (fallbackSecret && headerSecret === fallbackSecret));
    return {
      valid,
      orderCode: codeMatch ? codeMatch[0].toUpperCase() : null,
      ...(body["id"] ? { transactionRef: String(body["id"]) } : {}),
      ...(body["transferAmount"] ? { amount: Number(body["transferAmount"]) } : {}),
    };
  }

  if (input.provider === "payos") {
    const data = (body["data"] as Record<string, unknown> | undefined) ?? body;
    const signature = String(body["signature"] || "");
    const checksumKey = process.env["PAYOS_CHECKSUM_KEY"]?.trim();
    let valid = Boolean(fallbackSecret && headerSecret === fallbackSecret);
    if (checksumKey && signature && data && typeof data === "object") {
      const sorted = Object.keys(data)
        .sort()
        .map((k) => `${k}=${data[k] ?? ""}`)
        .join("&");
      const expected = crypto.createHmac("sha256", checksumKey).update(sorted).digest("hex");
      valid = expected.toLowerCase() === signature.toLowerCase();
    }
    const desc = String(data["description"] || body["orderCode"] || "");
    const codeMatch = desc.match(/HL\d{4,8}/i);
    return {
      valid,
      orderCode: codeMatch ? codeMatch[0].toUpperCase() : null,
      ...(data["reference"] ? { transactionRef: String(data["reference"]) } : {}),
      ...(data["amount"] ? { amount: Number(data["amount"]) } : {}),
    };
  }

  if (input.provider === "momo") {
    const secret = process.env["MOMO_SECRET_KEY"]?.trim();
    const access = process.env["MOMO_ACCESS_KEY"]?.trim();
    const sig = String(body["signature"] || "");
    let valid = Boolean(fallbackSecret && headerSecret === fallbackSecret);
    if (secret && access && sig) {
      const raw = `accessKey=${access}&amount=${body["amount"] ?? ""}&extraData=${body["extraData"] ?? ""}&message=${body["message"] ?? ""}&orderId=${body["orderId"] ?? ""}&orderInfo=${body["orderInfo"] ?? ""}&orderType=${body["orderType"] ?? ""}&partnerCode=${body["partnerCode"] ?? ""}&payType=${body["payType"] ?? ""}&requestId=${body["requestId"] ?? ""}&responseTime=${body["responseTime"] ?? ""}&resultCode=${body["resultCode"] ?? ""}&transId=${body["transId"] ?? ""}`;
      const expected = crypto.createHmac("sha256", secret).update(raw).digest("hex");
      valid = expected.toLowerCase() === sig.toLowerCase() && Number(body["resultCode"]) === 0;
    }
    return {
      valid,
      orderCode: body["orderId"] ? String(body["orderId"]).toUpperCase() : null,
      ...(body["transId"] ? { transactionRef: String(body["transId"]) } : {}),
      ...(body["amount"] ? { amount: Number(body["amount"]) } : {}),
    };
  }

  if (input.provider === "vnpay") {
    const secret = process.env["VNPAY_HASH_SECRET"]?.trim();
    const vnpHash = String(body["vnp_SecureHash"] || "");
    let valid = Boolean(fallbackSecret && headerSecret === fallbackSecret);
    if (secret && vnpHash) {
      const clone: Record<string, string> = {};
      for (const [k, v] of Object.entries(body)) {
        if (k.startsWith("vnp_") && k !== "vnp_SecureHash" && k !== "vnp_SecureHashType") {
          clone[k] = String(v ?? "");
        }
      }
      const signData = Object.keys(clone)
        .sort()
        .map((k) => `${k}=${encodeURIComponent(clone[k]!).replace(/%20/g, "+")}`)
        .join("&");
      const expected = crypto.createHmac("sha512", secret).update(signData).digest("hex");
      valid =
        expected.toLowerCase() === vnpHash.toLowerCase() &&
        String(body["vnp_ResponseCode"]) === "00";
    }
    return {
      valid,
      orderCode: body["vnp_TxnRef"] ? String(body["vnp_TxnRef"]).toUpperCase() : null,
      ...(body["vnp_TransactionNo"] ? { transactionRef: String(body["vnp_TransactionNo"]) } : {}),
      ...(body["vnp_Amount"] ? { amount: Math.round(Number(body["vnp_Amount"]) / 100) } : {}),
    };
  }

  // Generic VietQR / Shared secret verification
  const rawOrderCode = String(body["orderCode"] || body["description"] || "");
  const codeMatch = rawOrderCode.match(/HL\d{4,8}/i);
  return {
    valid: Boolean(fallbackSecret && headerSecret === fallbackSecret),
    orderCode: codeMatch ? codeMatch[0].toUpperCase() : null,
    ...(body["transactionRef"] ? { transactionRef: String(body["transactionRef"]) } : {}),
    ...(body["amount"] ? { amount: Number(body["amount"]) } : {}),
  };
}
