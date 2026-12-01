import crypto from "node:crypto";

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");

function getSigningSecret(): string {
  return process.env["INVOICE_SIGNING_SECRET"]?.trim() || EPHEMERAL_SECRET;
}

export type InvoiceSignaturePayload = {
  orderCode: string;
  totalAmount: number;
  createdAt: string;
  customerPhone: string;
};

export function buildInvoiceVerifyPayload(input: InvoiceSignaturePayload): string {
  const cleanAmount = Math.round(Number(input.totalAmount) || 0);
  const cleanDate = String(input.createdAt || "").slice(0, 10);
  const last4 = String(input.customerPhone || "")
    .replace(/[^0-9]/g, "")
    .slice(-4);
  return `HL-INV|${input.orderCode.trim().toUpperCase()}|${cleanAmount}|${cleanDate}|${last4}`;
}

export function signInvoiceData(input: InvoiceSignaturePayload): {
  payload: string;
  signature: string;
  shortHash: string;
  sealId: string;
} {
  const payload = buildInvoiceVerifyPayload(input);
  const hmac = crypto.createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  const shortHash = hmac.slice(0, 16).toUpperCase();
  const sealId = `HL-SEAL-${input.orderCode.trim().toUpperCase()}-${shortHash.slice(0, 6)}`;
  return {
    payload,
    signature: hmac,
    shortHash,
    sealId,
  };
}

export function verifyInvoiceSignature(input: InvoiceSignaturePayload, signature: string): boolean {
  const expected = signInvoiceData(input).signature;
  const clean = signature.trim().toLowerCase();
  if (clean.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(clean, "utf8"));
  } catch {
    return false;
  }
}
