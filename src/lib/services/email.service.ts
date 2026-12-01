import nodemailer from "nodemailer";
import {
  getEmailDailySentCount,
  getVietnamDateKey,
  incrementEmailDailySentCount,
} from "@/db/store";

/**
 * DỊCH VỤ EMAIL ĐA NHÀ CUNG CẤP (PLUG-AND-PLAY + FAILOVER 2 LỚP)
 * ==============================================================================
 * Cấu hình ACTIVE_EMAIL_PROVIDER trong .env:
 *   - Chuỗi gộp (khuyên dùng): "resend,brevo"
 *     -> Lớp 1: Resend chạy tối đa RESEND_DAILY_LIMIT (mặc định 100/ngày, lưu DB);
 *        vượt ngưỡng sẽ đi thẳng sang Brevo.
 *     -> Lớp 2: Nếu Resend gặp lỗi (429 hết quota tháng, chưa verify domain, mạng lag...),
 *        tự động chuyển ngay sang Brevo trong cùng 1 lần gửi.
 *   - Đơn lẻ: "brevo" | "resend" | "smtp" (Gmail App Password / Hostinger qua Nodemailer)
 */

export type EmailProviderKey = "brevo" | "resend" | "smtp";

const VALID_PROVIDERS: EmailProviderKey[] = ["brevo", "resend", "smtp"];

export function getEmailProviderChain(): EmailProviderKey[] {
  const raw = process.env["ACTIVE_EMAIL_PROVIDER"]?.trim().toLowerCase();
  if (raw) {
    const parsed = raw
      .split(/[,+|_\s]+/)
      .map((s) => s.trim())
      .filter((s): s is EmailProviderKey => (VALID_PROVIDERS as string[]).includes(s));
    const unique = Array.from(new Set(parsed));
    if (unique.length > 0) return unique;
  }

  const auto: EmailProviderKey[] = [];
  if (process.env["BREVO_API_KEY"]?.trim()) auto.push("brevo");
  if (process.env["RESEND_API_KEY"]?.trim()) auto.push("resend");
  if (
    process.env["SMTP_HOST"]?.trim() &&
    process.env["SMTP_USER"]?.trim() &&
    process.env["SMTP_PASS"]?.trim()
  ) {
    auto.push("smtp");
  }
  return auto.length > 0 ? auto : ["brevo"];
}

export function getActiveEmailProvider(): EmailProviderKey {
  return getEmailProviderChain()[0] ?? "brevo";
}

export function isEmailProviderConfigured(provider: EmailProviderKey): boolean {
  if (provider === "brevo") return Boolean(process.env["BREVO_API_KEY"]?.trim());
  if (provider === "resend") return Boolean(process.env["RESEND_API_KEY"]?.trim());
  return Boolean(
    process.env["SMTP_HOST"]?.trim() &&
    process.env["SMTP_USER"]?.trim() &&
    process.env["SMTP_PASS"]?.trim(),
  );
}

export function hasAnyLiveEmailConfig(): boolean {
  return getEmailProviderChain().some(isEmailProviderConfigured);
}

function getProviderDailyLimit(provider: EmailProviderKey): number {
  if (provider === "resend") {
    const raw = process.env["RESEND_DAILY_LIMIT"]?.trim();
    if (raw === undefined || raw === "") return 100;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  if (provider === "brevo") {
    const raw = process.env["BREVO_DAILY_LIMIT"]?.trim();
    if (raw === undefined || raw === "") return 300;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  return 0;
}

function parseFromHeader(rawFrom: string): { name: string; email: string } {
  const match = rawFrom.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1]!.trim().replace(/^["']|["']$/g, "") || "Hương Ly · Tiệm Hoa Phố Cổ",
      email: match[2]!.trim(),
    };
  }
  return { name: "Hương Ly · Tiệm Hoa Phố Cổ", email: rawFrom.trim() || "no-reply@huongly.vn" };
}

export function buildPhoCoEmailHtml(input: {
  eyebrow?: string;
  heading: string;
  paragraphs: string[];
  highlightBox?: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const bodyHtml = input.paragraphs
    .map((p) => `<p style="margin:0 0 12px;line-height:1.65;font-size:14px;">${p}</p>`)
    .join("");
  const highlight = input.highlightBox
    ? `<div style="margin:18px 0;padding:16px 18px;border:1px dashed #a9873f;background:#f7f1e3;font-size:20px;font-weight:bold;letter-spacing:3px;text-align:center;color:#24402f;">${input.highlightBox}</div>`
    : "";
  const cta =
    input.ctaLabel && input.ctaUrl
      ? `<p style="margin:20px 0 0;"><a href="${input.ctaUrl}" style="display:inline-block;padding:11px 22px;background:#24402f;color:#ede4d0;text-decoration:none;font-size:12px;letter-spacing:2px;text-transform:uppercase;">${input.ctaLabel}</a></p>`
      : "";

  return `<div style="font-family:Georgia,serif;background:#ede4d0;color:#24402f;padding:28px;border:1px solid #a9873f;max-width:580px;margin:0 auto;">
    <p style="font-size:11px;letter-spacing:2.5px;text-transform:uppercase;color:#a9873f;margin:0;">${input.eyebrow || "Hương Ly · 17 Phố Ngũ Nhạc, Hà Nội"}</p>
    <h2 style="margin:12px 0 16px;font-size:22px;font-weight:normal;color:#24402f;">${input.heading}</h2>
    ${bodyHtml}
    ${highlight}
    ${cta}
    <hr style="border:none;border-top:1px solid #d7cbb3;margin:22px 0 14px;" />
    <p style="margin:0;font-size:12px;color:#5c685e;">Hotline & Zalo đặt hoa: 0964 851 720 · Mở cửa 7h00 – 21h00 mỗi ngày</p>
  </div>`;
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
      from: input.fromRaw,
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
}): Promise<{
  ok: boolean;
  provider: EmailProviderKey | "sandbox";
  fallbackFrom?: EmailProviderKey;
  dailySentCount?: number;
  error?: string;
}> {
  const configuredChain = getEmailProviderChain().filter(isEmailProviderConfigured);
  if (configuredChain.length === 0) {
    return { ok: true, provider: "sandbox" };
  }

  const fromRaw = process.env["EMAIL_FROM"]?.trim() || "Hương Ly Phố Cổ <no-reply@huongly.vn>";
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
      ...input,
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
      console.warn(`[Email Failover] ${provider} thất bại (${reason}), chuyển sang nhà kế tiếp.`);
    }
  }

  return {
    ok: false,
    provider: configuredChain[configuredChain.length - 1]!,
    error: attempts.map((a) => `${a.provider}: ${a.reason}`).join(" | "),
  };
}
