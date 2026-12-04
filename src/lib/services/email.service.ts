import nodemailer from "nodemailer";
import {
  getEmailDailySentCount,
  getVietnamDateKey,
  incrementEmailDailySentCount,
} from "@/db/store";

/**
 * DỊCH VỤ EMAIL ĐA NHÀ CUNG CẤP & PHÂN LUỒNG 2 KÊNH ĐỘC LẬP
 * ==============================================================================
 * 1) Luồng Đơn Hàng, Hóa Đơn, Nhắc Dịp (`stream: "order_status"` — mặc định):
 *    Đọc `ACTIVE_EMAIL_PROVIDER_ORDER_STATUS` (VD: "resend,mailjet,mailersend,postmark")
 * 2) Luồng Mã OTP Xác Thực Đăng Nhập (`stream: "otp"`):
 *    Đọc `ACTIVE_EMAIL_PROVIDER_OTP_EMAIL` (VD: "mailgun" hoặc "resend,brevo")
 * 3) Tương thích ngược: nếu chưa đặt 2 biến theo luồng trên, tự dùng `ACTIVE_EMAIL_PROVIDER`.
 * - Failover 2 lớp:
 *   + Lớp 1: Chạm ngưỡng ngày (RESEND_DAILY_LIMIT / BREVO_DAILY_LIMIT / ...) -> chuyển ngay nhà kế tiếp.
 *   + Lớp 2: Lỗi HTTP/mạng/rate limit -> chuyển ngay sang nhà kế tiếp trong cùng 1 lần gửi.
 * - SMTP (Nodemailer/Gmail) chỉ chạy khi được liệt kê tường minh trong chuỗi cấu hình.
 */

export type EmailProviderKey =
  "brevo" | "resend" | "mailjet" | "mailersend" | "smtp2go" | "postmark" | "mailgun" | "smtp";

export type EmailStreamKey = "order_status" | "otp";

const VALID_PROVIDERS: EmailProviderKey[] = [
  "brevo",
  "resend",
  "mailjet",
  "mailersend",
  "smtp2go",
  "postmark",
  "mailgun",
  "smtp",
];

const API_AUTO_DETECT_ORDER: EmailProviderKey[] = [
  "resend",
  "brevo",
  "mailjet",
  "mailersend",
  "smtp2go",
  "postmark",
  "mailgun",
];

function parseProviderList(raw: string | undefined): EmailProviderKey[] {
  if (!raw?.trim()) return [];
  const parsed = raw
    .trim()
    .toLowerCase()
    .split(/[,+|_\s]+/)
    .map((s) => s.trim())
    .filter((s): s is EmailProviderKey => (VALID_PROVIDERS as string[]).includes(s));
  return Array.from(new Set(parsed));
}

export function getEmailProviderChain(stream: EmailStreamKey = "order_status"): EmailProviderKey[] {
  const streamEnv =
    stream === "otp"
      ? process.env["ACTIVE_EMAIL_PROVIDER_OTP_EMAIL"]
      : process.env["ACTIVE_EMAIL_PROVIDER_ORDER_STATUS"];

  const streamParsed = parseProviderList(streamEnv);
  if (streamParsed.length > 0) return streamParsed;

  const legacyParsed = parseProviderList(process.env["ACTIVE_EMAIL_PROVIDER"]);
  if (legacyParsed.length > 0) return legacyParsed;

  // Auto-detect only HTTP API providers (never auto-enable Gmail SMTP unless explicitly configured)
  const auto = API_AUTO_DETECT_ORDER.filter(isEmailProviderConfigured);
  return auto.length > 0 ? auto : ["brevo"];
}

export function getActiveEmailProvider(stream: EmailStreamKey = "order_status"): EmailProviderKey {
  return getEmailProviderChain(stream)[0] ?? "brevo";
}

export function isEmailProviderConfigured(provider: EmailProviderKey): boolean {
  if (provider === "brevo") return Boolean(process.env["BREVO_API_KEY"]?.trim());
  if (provider === "resend") return Boolean(process.env["RESEND_API_KEY"]?.trim());
  if (provider === "mailjet") {
    return Boolean(
      process.env["MAILJET_API_KEY"]?.trim() && process.env["MAILJET_SECRET_KEY"]?.trim(),
    );
  }
  if (provider === "mailersend") return Boolean(process.env["MAILERSEND_API_KEY"]?.trim());
  if (provider === "smtp2go") return Boolean(process.env["SMTP2GO_API_KEY"]?.trim());
  if (provider === "postmark") return Boolean(process.env["POSTMARK_SERVER_TOKEN"]?.trim());
  if (provider === "mailgun") {
    return Boolean(process.env["MAILGUN_API_KEY"]?.trim() && process.env["MAILGUN_DOMAIN"]?.trim());
  }
  return Boolean(
    process.env["SMTP_HOST"]?.trim() &&
    process.env["SMTP_USER"]?.trim() &&
    process.env["SMTP_PASS"]?.trim(),
  );
}

export function hasAnyLiveEmailConfig(stream?: EmailStreamKey): boolean {
  if (stream) {
    return getEmailProviderChain(stream).some(isEmailProviderConfigured);
  }
  return (
    getEmailProviderChain("order_status").some(isEmailProviderConfigured) ||
    getEmailProviderChain("otp").some(isEmailProviderConfigured)
  );
}

function readDailyLimitEnv(envName: string, defaultLimit: number): number {
  const raw = process.env[envName]?.trim();
  if (raw === undefined || raw === "") return defaultLimit;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function getProviderDailyLimit(provider: EmailProviderKey): number {
  switch (provider) {
    case "resend":
      return readDailyLimitEnv("RESEND_DAILY_LIMIT", 100);
    case "brevo":
      return readDailyLimitEnv("BREVO_DAILY_LIMIT", 300);
    case "mailjet":
      return readDailyLimitEnv("MAILJET_DAILY_LIMIT", 200);
    case "mailersend":
      return readDailyLimitEnv("MAILERSEND_DAILY_LIMIT", 100);
    case "smtp2go":
      return readDailyLimitEnv("SMTP2GO_DAILY_LIMIT", 30);
    case "postmark":
      return readDailyLimitEnv("POSTMARK_DAILY_LIMIT", 100);
    case "mailgun":
      return readDailyLimitEnv("MAILGUN_DAILY_LIMIT", 100);
    default:
      return 0;
  }
}

function parseFromHeader(rawFrom: string): { name: string; email: string } {
  const match = rawFrom.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1]!.trim().replace(/^["']|["']$/g, "") || "Hương Ly · Tiệm Hoa Phố Cổ",
      email: match[2]!.trim(),
    };
  }
  return {
    name: "Hương Ly · Tiệm Hoa Phố Cổ",
    email: rawFrom.trim() || "no-reply@shophuongly.id.vn",
  };
}

function formatRfc2047From(fromObj: { name: string; email: string }): string {
  const hasNonAscii = /[^\x20-\x7E]/.test(fromObj.name);
  if (!hasNonAscii) {
    return `${fromObj.name} <${fromObj.email}>`;
  }
  const encoded = Buffer.from(fromObj.name, "utf8").toString("base64");
  return `=?UTF-8?B?${encoded}?= <${fromObj.email}>`;
}

export function buildPhoCoEmailHtml(input: {
  eyebrow?: string;
  heading: string;
  paragraphs: string[];
  highlightBox?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const sansFont =
    "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
  const serifFont = "'Times New Roman','Noto Serif',Times,serif";
  const bodyHtml = input.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 12px;line-height:1.65;font-size:14px;font-family:${sansFont};color:#24402f;">${p}</p>`,
    )
    .join("");
  const highlight = input.highlightBox
    ? `<div style="margin:18px 0;padding:16px 18px;border:1px dashed #a9873f;background:#f7f1e3;font-family:${serifFont};font-size:22px;font-weight:bold;letter-spacing:4px;text-align:center;color:#24402f;">${input.highlightBox}</div>`
    : "";
  const cta =
    input.ctaLabel && input.ctaUrl
      ? `<p style="margin:20px 0 0;"><a href="${input.ctaUrl}" style="display:inline-block;padding:11px 22px;background:#24402f;color:#ede4d0;text-decoration:none;font-family:${sansFont};font-size:12px;font-weight:600;letter-spacing:1.8px;text-transform:uppercase;">${input.ctaLabel}</a></p>`
      : "";

  return `<!doctype html><html lang="vi"><head><meta charset="UTF-8" /></head><body style="margin:0;padding:12px;background:#f9f6ef;"><div style="font-family:${sansFont};background:#ede4d0;color:#24402f;padding:28px;border:1px solid #a9873f;max-width:580px;margin:0 auto;">
    <p style="font-family:${sansFont};font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#8c6d2c;margin:0;">${input.eyebrow || "Hương Ly · 17 Phố Ngũ Nhạc, Hà Nội"}</p>
    <h2 style="margin:12px 0 16px;font-family:${serifFont};font-size:23px;font-weight:bold;color:#24402f;line-height:1.35;">${input.heading}</h2>
    ${bodyHtml}
    ${highlight}
    ${cta}
    <hr style="border:none;border-top:1px solid #d7cbb3;margin:22px 0 14px;" />
    <p style="margin:0;font-family:${sansFont};font-size:12px;color:#5c685e;">Hotline &amp; Zalo đặt hoa: 0964 851 720 · Mở cửa 7h00 – 21h00 mỗi ngày</p>
  </div></body></html>`;
}

async function dispatchViaSingleProvider(
  provider: EmailProviderKey,
  input: {
    to: string;
    subject: string;
    html: string;
    text?: string;
    fromRaw: string;
    fromObj: { name: string; email: string };
  },
): Promise<{ ok: boolean; error?: string }> {
  if (provider === "brevo") {
    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": process.env["BREVO_API_KEY"]!.trim(),
        },
        body: JSON.stringify({
          sender: { name: input.fromObj.name, email: input.fromObj.email },
          to: [{ email: input.to.trim() }],
          subject: input.subject,
          htmlContent: input.html,
          ...(input.text ? { textContent: input.text } : {}),
        }),
      });
      if (res.ok) return { ok: true };
      const errText = await res.text().catch(() => "");
      return { ok: false, error: errText || `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Brevo error" };
    }
  }

  if (provider === "resend") {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env["RESEND_API_KEY"]!.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: input.fromRaw,
          to: [input.to.trim()],
          subject: input.subject,
          html: input.html,
          ...(input.text ? { text: input.text } : {}),
        }),
      });
      if (res.ok) return { ok: true };
      const errText = await res.text().catch(() => "");
      return { ok: false, error: errText || `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Resend error" };
    }
  }

  if (provider === "mailjet") {
    try {
      const auth = Buffer.from(
        `${process.env["MAILJET_API_KEY"]!.trim()}:${process.env["MAILJET_SECRET_KEY"]!.trim()}`,
      ).toString("base64");
      const res = await fetch("https://api.mailjet.com/v3.1/send", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          Messages: [
            {
              From: { Email: input.fromObj.email, Name: input.fromObj.name },
              To: [{ Email: input.to.trim() }],
              Subject: input.subject,
              HTMLPart: input.html,
              ...(input.text ? { TextPart: input.text } : {}),
            },
          ],
        }),
      });
      if (res.ok) return { ok: true };
      const errText = await res.text().catch(() => "");
      return { ok: false, error: errText || `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Mailjet error" };
    }
  }

  if (provider === "mailersend") {
    try {
      const res = await fetch("https://api.mailersend.com/v1/email", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env["MAILERSEND_API_KEY"]!.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: { email: input.fromObj.email, name: input.fromObj.name },
          to: [{ email: input.to.trim() }],
          subject: input.subject,
          html: input.html,
          ...(input.text ? { text: input.text } : {}),
        }),
      });
      if (res.ok) return { ok: true };
      const errText = await res.text().catch(() => "");
      return { ok: false, error: errText || `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "MailerSend error" };
    }
  }

  if (provider === "smtp2go") {
    try {
      const res = await fetch("https://api.smtp2go.com/v3/email/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Smtp2go-Api-Key": process.env["SMTP2GO_API_KEY"]!.trim(),
        },
        body: JSON.stringify({
          sender: input.fromRaw,
          to: [input.to.trim()],
          subject: input.subject,
          html_body: input.html,
          ...(input.text ? { text_body: input.text } : {}),
        }),
      });
      if (res.ok) return { ok: true };
      const errText = await res.text().catch(() => "");
      return { ok: false, error: errText || `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "SMTP2GO error" };
    }
  }

  if (provider === "postmark") {
    try {
      const res = await fetch("https://api.postmarkapp.com/email", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-Postmark-Server-Token": process.env["POSTMARK_SERVER_TOKEN"]!.trim(),
        },
        body: JSON.stringify({
          From: input.fromRaw,
          To: input.to.trim(),
          Subject: input.subject,
          HtmlBody: input.html,
          ...(input.text ? { TextBody: input.text } : {}),
        }),
      });
      if (res.ok) return { ok: true };
      const errText = await res.text().catch(() => "");
      return { ok: false, error: errText || `HTTP ${res.status}` };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Postmark error" };
    }
  }

  if (provider === "mailgun") {
    try {
      const domain = process.env["MAILGUN_DOMAIN"]!.trim();
      const rawBase = (
        process.env["MAILGUN_API_BASE"]?.trim() || "https://api.mailgun.net/v3"
      ).replace(/\/+$/, "");
      const base = /\/v\d+$/i.test(rawBase) ? rawBase : `${rawBase}/v3`;
      const auth = Buffer.from(`api:${process.env["MAILGUN_API_KEY"]!.trim()}`).toString("base64");
      const form = new URLSearchParams();
      form.set("from", formatRfc2047From(input.fromObj));
      form.set("to", input.to.trim());
      form.set("subject", input.subject);
      form.set("html", input.html);
      if (input.text) form.set("text", input.text);

      const res = await fetch(`${base}/${domain}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
        },
        body: form.toString(),
      });
      if (res.ok) return { ok: true };
      const errText = await res.text().catch(() => "");
      return {
        ok: false,
        error: errText ? `HTTP ${res.status}: ${errText}` : `HTTP ${res.status}`,
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Mailgun error" };
    }
  }

  try {
    const port = Number(process.env["SMTP_PORT"] || 587);
    const transporter = nodemailer.createTransport({
      host: process.env["SMTP_HOST"]!.trim(),
      port,
      secure: port === 465,
      auth: {
        user: process.env["SMTP_USER"]!.trim(),
        pass: process.env["SMTP_PASS"]!.trim(),
      },
    });
    await transporter.sendMail({
      from: { name: input.fromObj.name, address: input.fromObj.email },
      to: input.to.trim(),
      subject: input.subject,
      html: input.html,
      ...(input.text ? { text: input.text } : {}),
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "SMTP error" };
  }
}

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text?: string;
  stream?: EmailStreamKey;
}): Promise<{
  ok: boolean;
  provider: EmailProviderKey | "sandbox";
  fallbackFrom?: EmailProviderKey;
  dailySentCount?: number;
  error?: string;
}> {
  const stream: EmailStreamKey = input.stream ?? "order_status";
  const configuredChain = getEmailProviderChain(stream).filter(isEmailProviderConfigured);
  if (configuredChain.length === 0) {
    return { ok: true, provider: "sandbox" };
  }

  const fromRaw =
    process.env["EMAIL_FROM"]?.trim() || "Hương Ly Phố Cổ <no-reply@shophuongly.id.vn>";
  const fromObj = parseFromHeader(fromRaw);
  const dateKey = getVietnamDateKey();
  const attempts: { provider: EmailProviderKey; reason: string }[] = [];

  for (let i = 0; i < configuredChain.length; i++) {
    const provider = configuredChain[i]!;
    const hasNextFallback = i < configuredChain.length - 1;

    // Lớp 1: Kiểm tra ngưỡng gửi trong ngày (DB Supabase hoặc Memory fallback)
    const dailyLimit = getProviderDailyLimit(provider);
    if (dailyLimit > 0 && hasNextFallback) {
      const sentToday = await getEmailDailySentCount(provider, dateKey);
      if (sentToday >= dailyLimit) {
        attempts.push({
          provider,
          reason: `Đã đạt ngưỡng ${sentToday}/${dailyLimit} email/ngày`,
        });
        continue;
      }
    }

    // Lớp 2: Gọi nhà cung cấp; nếu lỗi (429/quota tháng/mạng) thì tự động chuyển tiếp nhà sau
    const dispatched = await dispatchViaSingleProvider(provider, {
      to: input.to,
      subject: input.subject,
      html: input.html,
      ...(input.text ? { text: input.text } : {}),
      fromRaw,
      fromObj,
    });

    if (dispatched.ok) {
      const dailySentCount = await incrementEmailDailySentCount(provider, dateKey);
      return {
        ok: true,
        provider,
        dailySentCount,
        ...(attempts.length > 0 ? { fallbackFrom: attempts[0]!.provider } : {}),
      };
    }

    const reason = dispatched.error || "Unknown error";
    attempts.push({ provider, reason });
    if (hasNextFallback) {
      console.warn(
        `[Email Failover · ${stream}] ${provider} thất bại (${reason}), chuyển sang nhà kế tiếp.`,
      );
    }
  }

  const summaryError = attempts.map((a) => `${a.provider}: ${a.reason}`).join(" | ");
  console.error(`[Email Dispatch FAILED · ${stream} · to=${input.to}]: ${summaryError}`);

  return {
    ok: false,
    provider: configuredChain[configuredChain.length - 1]!,
    error: summaryError,
  };
}
