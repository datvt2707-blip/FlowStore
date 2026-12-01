import { createOtpChallenge, verifyOtpChallengeRecord } from "@/db/store";
import {
  buildPhoCoEmailHtml,
  hasAnyLiveEmailConfig,
  sendTransactionalEmail,
} from "@/lib/services/email.service";

/**
 * DỊCH VỤ XÁC THỰC DUAL-OTP (SMS FIREBASE PHONE AUTH + EMAIL OTP)
 * ==============================================================================
 * - SMS OTP: Firebase Phone Auth + chuẩn WebOTP "@huongly.vn #123456"
 * - Email OTP: Tự động chuyển qua ACTIVE_EMAIL_PROVIDER ("resend,brevo" | "brevo" | "resend" | "smtp")
 * - Khi chưa điền API key thực trong .env, hệ thống tự bật chế độ Sandbox (OTP mẫu: 170603).
 */

export type OtpChannel = "sms" | "email";

function generate6DigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function sendOtpChallenge(input: { channel: OtpChannel; target: string }): Promise<{
  ok: boolean;
  mode: "live" | "sandbox";
  message: string;
  webOtpFormat: string;
  sandboxCodeHint?: string;
}> {
  const target = input.target.trim();
  const hasSmsKey = Boolean(process.env["NEXT_PUBLIC_FIREBASE_API_KEY"]?.trim());
  const hasEmailKey = hasAnyLiveEmailConfig();

  const isLive =
    (input.channel === "sms" && hasSmsKey) || (input.channel === "email" && hasEmailKey);

  const code = isLive ? generate6DigitCode() : "170603";
  await createOtpChallenge({
    channel: input.channel,
    target,
    code,
    ttlMinutes: 10,
  });

  const webOtpFormat = `Ma xac thuc tiem hoa Huong Ly: ${code}\n\n@huongly.vn #${code}`;

  if (input.channel === "email" && hasEmailKey) {
    const html = buildPhoCoEmailHtml({
      heading: "Mã xác thực đăng nhập tài khoản",
      paragraphs: [
        "Bạn vừa yêu cầu đăng nhập nhanh vào Hương Ly — Tiệm Hoa Phố Cổ qua Email OTP.",
        "Mã xác thực có hiệu lực trong 10 phút. Vui lòng không chia sẻ mã này cho người khác:",
      ],
      highlightBox: code,
    });
    const dispatched = await sendTransactionalEmail({
      to: target,
      subject: `[Hương Ly · Phố Cổ] Mã xác thực đăng nhập: ${code}`,
      html,
      text: `Mã xác thực đăng nhập Hương Ly của bạn là: ${code} (hiệu lực 10 phút).`,
    });
    if (!dispatched.ok) {
      console.warn(`[Email OTP ${dispatched.provider} warning]:`, dispatched.error);
    }
  }

  return {
    ok: true,
    mode: isLive ? "live" : "sandbox",
    webOtpFormat,
    ...(isLive ? {} : { sandboxCodeHint: "170603" }),
    message:
      input.channel === "sms"
        ? isLive
          ? `Đã gửi mã OTP SMS (chuẩn WebOTP @huongly.vn) tới ${target}.`
          : `Chế độ thử nghiệm SMS OTP đang bật (mã mẫu: 170603).`
        : isLive
          ? `Đã gửi mã OTP 6 chữ số tới hộp thư ${target}.`
          : `Chế độ thử nghiệm Email OTP đang bật (mã mẫu: 170603).`,
  };
}

export async function verifyOtpChallenge(input: {
  channel: OtpChannel;
  target: string;
  code: string;
}) {
  return verifyOtpChallengeRecord(input);
}
