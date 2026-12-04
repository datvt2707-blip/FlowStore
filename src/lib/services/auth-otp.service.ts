import {
  createOtpChallenge,
  findUserByIdentifier,
  getEmailDailySentCount,
  getVietnamDateKey,
  incrementEmailDailySentCount,
  verifyOtpChallengeRecord,
} from "@/db/store";
import { ROLE_LABELS } from "@/lib/rbac";
import {
  buildPhoCoEmailHtml,
  hasAnyLiveEmailConfig,
  sendTransactionalEmail,
} from "@/lib/services/email.service";

/**
 * DỊCH VỤ XÁC THỰC DUAL-OTP & CHÍNH SÁCH BẢO MẬT NHÂN SỰ
 * ==============================================================================
 * - SMS OTP (Firebase Phone Auth): giới hạn ngày mặc định 10 lượt/ngày (FIREBASE_SMS_DAILY_LIMIT).
 * - Email OTP (Kịch bản C2): dùng luồng email riêng (`stream: "otp"`), giới hạn mặc định 100 lượt/ngày (OTP_EMAIL_DAILY_LIMIT).
 * - Chặn tài khoản điều hành/nhân viên ở màn `OTP Nhanh`: tra cứu DB từ chuỗi người dùng nhập,
 *   nếu khớp tài khoản role !== "customer" -> chặn phát OTP (không trừ quota) và yêu cầu sang tab Mật khẩu.
 * - Khi chưa điền API key thực trong .env, hệ thống tự bật chế độ Sandbox (OTP mẫu: 170603).
 */

export type OtpChannel = "sms" | "email";

const SMS_QUOTA_PROVIDER_KEY = "__sms_otp__";
const EMAIL_OTP_QUOTA_PROVIDER_KEY = "__email_otp__";

export type OtpQuotaStatus = {
  dateKey: string;
  sms: {
    used: number;
    limit: number;
    remaining: number;
    firebaseLive: boolean;
  };
  email: {
    used: number;
    limit: number;
    remaining: number;
    emailLive: boolean;
  };
};

function generate6DigitCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function normalizeVnPhoneToE164(raw: string): string {
  const compact = raw.trim().replace(/[\s().-]+/g, "");
  const digits = compact.replace(/[^0-9]/g, "");
  if (compact.startsWith("+") && digits.length >= 9) return `+${digits}`;
  if (digits.startsWith("84") && digits.length >= 10) return `+${digits}`;
  if (digits.startsWith("0") && digits.length >= 9) return `+84${digits.slice(1)}`;
  return digits ? `+84${digits}` : compact;
}

export function normalizeVnPhoneToLocal(raw: string): string {
  const compact = raw.trim().replace(/[\s().-]+/g, "");
  const digits = compact.replace(/[^0-9]/g, "");
  if (digits.startsWith("84") && digits.length >= 10) return `0${digits.slice(2)}`;
  if (digits.startsWith("0") && digits.length >= 9) return digits;
  return compact;
}

export function getSmsOtpDailyLimit(): number {
  const raw = process.env["FIREBASE_SMS_DAILY_LIMIT"]?.trim();
  if (!raw) return 10;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 10;
}

export function getEmailOtpDailyLimit(): number {
  const raw = process.env["OTP_EMAIL_DAILY_LIMIT"]?.trim();
  if (!raw) return 100;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 100;
}

export async function getOtpQuotaStatus(): Promise<OtpQuotaStatus> {
  const dateKey = getVietnamDateKey();
  const smsLimit = getSmsOtpDailyLimit();
  const emailLimit = getEmailOtpDailyLimit();
  const [smsUsed, emailUsed] = await Promise.all([
    getEmailDailySentCount(SMS_QUOTA_PROVIDER_KEY, dateKey),
    getEmailDailySentCount(EMAIL_OTP_QUOTA_PROVIDER_KEY, dateKey),
  ]);
  const firebaseLive = Boolean(process.env["NEXT_PUBLIC_FIREBASE_API_KEY"]?.trim());
  const emailLive = hasAnyLiveEmailConfig("otp");

  return {
    dateKey,
    sms: {
      used: smsUsed,
      limit: smsLimit,
      remaining: Math.max(0, smsLimit - smsUsed),
      firebaseLive,
    },
    email: {
      used: emailUsed,
      limit: emailLimit,
      remaining: Math.max(0, emailLimit - emailUsed),
      emailLive,
    },
  };
}

export async function checkQuickOtpPolicyForTarget(target: string): Promise<{
  blocked: boolean;
  role?: string;
  roleLabel?: string;
  message?: string;
}> {
  const matched = await findUserByIdentifier(target);
  if (!matched || matched.role === "customer") {
    return { blocked: false };
  }
  const roleLabel = ROLE_LABELS[matched.role] ?? "Nhân sự nội bộ";
  const typedLabel = target.trim();
  const isSuperAdmin = matched.role === "super_admin";
  return {
    blocked: true,
    role: matched.role,
    roleLabel,
    message: isSuperAdmin
      ? `Do chính sách bảo mật, tài khoản điều hành "${typedLabel}" chỉ được phép đăng nhập tại tab MẬT KHẨU để xác thực 2 lớp (Mật khẩu + Email OTP).`
      : `Do chính sách bảo mật, tài khoản nhân sự "${typedLabel}" (${roleLabel}) chỉ được phép đăng nhập tại tab MẬT KHẨU.`,
  };
}

export type SendOtpResult = {
  ok: boolean;
  statusCode?: number;
  blockedByPolicy?: boolean;
  quotaExhausted?: boolean;
  roleLabel?: string;
  mode: "live" | "sandbox";
  message: string;
  webOtpFormat: string;
  normalizedPhone?: string;
  sandboxCodeHint?: string;
  quota?: OtpQuotaStatus;
};

export async function sendOtpChallenge(input: {
  channel: OtpChannel;
  target: string;
  preflightOnly?: boolean;
  recordSmsDispatch?: boolean;
  bypassStaffCheck?: boolean;
  bypassDailyQuota?: boolean;
}): Promise<SendOtpResult> {
  const target = input.target.trim();
  const hasSmsKey = Boolean(process.env["NEXT_PUBLIC_FIREBASE_API_KEY"]?.trim());
  const hasEmailKey = hasAnyLiveEmailConfig("otp");

  // 1. Chặn tài khoản điều hành/nhân sự tại luồng OTP Nhanh (không trừ quota)
  if (!input.bypassStaffCheck) {
    const policy = await checkQuickOtpPolicyForTarget(target);
    if (policy.blocked) {
      return {
        ok: false,
        statusCode: 403,
        blockedByPolicy: true,
        ...(policy.roleLabel ? { roleLabel: policy.roleLabel } : {}),
        mode: hasSmsKey || hasEmailKey ? "live" : "sandbox",
        message:
          policy.message ??
          `Do chính sách bảo mật, tài khoản "${target}" chỉ được phép đăng nhập tại tab MẬT KHẨU.`,
        webOtpFormat: "",
      };
    }
  }

  const dateKey = getVietnamDateKey();

  // 2. Nhánh SMS OTP (Firebase Phone Auth hoặc Sandbox)
  if (input.channel === "sms") {
    const normalizedPhone = normalizeVnPhoneToE164(target);
    const statusBefore = await getOtpQuotaStatus();

    if (input.recordSmsDispatch) {
      await incrementEmailDailySentCount(SMS_QUOTA_PROVIDER_KEY, dateKey);
      const updatedQuota = await getOtpQuotaStatus();
      return {
        ok: true,
        mode: hasSmsKey ? "live" : "sandbox",
        normalizedPhone,
        webOtpFormat: "",
        quota: updatedQuota,
        message: `Đã gửi mã OTP SMS tới ${normalizedPhone}.`,
      };
    }

    if (!input.bypassDailyQuota && statusBefore.sms.remaining <= 0) {
      return {
        ok: false,
        statusCode: 429,
        quotaExhausted: true,
        mode: hasSmsKey ? "live" : "sandbox",
        normalizedPhone,
        quota: statusBefore,
        webOtpFormat: "",
        message: `Hôm nay Shop Hương Ly đã cấp hết ${statusBefore.sms.limit}/${statusBefore.sms.limit} lượt OTP SMS miễn phí trong ngày. Quý khách vui lòng đăng nhập bằng MẬT KHẨU hoặc OTP qua Email nhé.`,
      };
    }

    // Khi Firebase Live bật và Client gọi preflight trước khi gọi Firebase signInWithPhoneNumber
    if (hasSmsKey && input.preflightOnly) {
      return {
        ok: true,
        mode: "live",
        normalizedPhone,
        quota: statusBefore,
        webOtpFormat: "",
        message: `Sẵn sàng gửi SMS Firebase tới ${normalizedPhone}.`,
      };
    }

    const code = hasSmsKey ? generate6DigitCode() : "170603";
    await createOtpChallenge({
      channel: "sms",
      target: normalizeVnPhoneToLocal(target),
      code,
      ttlMinutes: 10,
    });
    if (!input.bypassDailyQuota) {
      await incrementEmailDailySentCount(SMS_QUOTA_PROVIDER_KEY, dateKey);
    }
    const updatedQuota = await getOtpQuotaStatus();
    const webOtpFormat = `Ma xac thuc tiem hoa Huong Ly: ${code}\n\n@huongly.vn #${code}`;

    return {
      ok: true,
      mode: hasSmsKey ? "live" : "sandbox",
      normalizedPhone,
      webOtpFormat,
      quota: updatedQuota,
      ...(hasSmsKey ? {} : { sandboxCodeHint: "170603" }),
      message: hasSmsKey
        ? `Đã sẵn sàng xác thực SMS tới ${target}.`
        : `Chế độ thử nghiệm SMS OTP đang bật (mã mẫu: 170603).`,
    };
  }

  // 3. Nhánh Email OTP (Kịch bản C2 hoặc Admin Step 2 2FA)
  const statusBefore = await getOtpQuotaStatus();
  if (!input.bypassDailyQuota && statusBefore.email.remaining <= 0) {
    return {
      ok: false,
      statusCode: 429,
      quotaExhausted: true,
      mode: hasEmailKey ? "live" : "sandbox",
      quota: statusBefore,
      webOtpFormat: "",
      message: `Hôm nay tiệm đã đạt giới hạn ${statusBefore.email.limit}/${statusBefore.email.limit} lượt OTP Email trong ngày. Quý khách vui lòng đăng nhập bằng MẬT KHẨU nhé.`,
    };
  }

  const isLive = hasEmailKey;
  const code = isLive ? generate6DigitCode() : "170603";
  await createOtpChallenge({
    channel: "email",
    target,
    code,
    ttlMinutes: 10,
  });

  if (isLive) {
    const html = buildPhoCoEmailHtml({
      heading: input.bypassStaffCheck
        ? "Mã xác thực 2 lớp · Quản trị Hương Ly"
        : "Mã xác thực đăng nhập tài khoản",
      paragraphs: [
        input.bypassStaffCheck
          ? "Hệ thống vừa ghi nhận lượt đăng nhập mật khẩu đúng cho tài khoản Chủ sáng lập. Vui lòng nhập mã xác thực bên dưới để hoàn tất bước 2:"
          : "Bạn vừa yêu cầu đăng nhập nhanh vào Hương Ly — Tiệm Hoa Phố Cổ qua Email OTP.",
        "Mã xác thực có hiệu lực trong 10 phút. Vui lòng không chia sẻ mã này cho người khác:",
      ],
      highlightBox: code,
    });
    const dispatched = await sendTransactionalEmail({
      to: target,
      subject: input.bypassStaffCheck
        ? `[Hương Ly · Bảo Mật 2FA] Mã OTP đăng nhập: ${code}`
        : `[Hương Ly · Phố Cổ] Mã xác thực đăng nhập: ${code}`,
      html,
      text: `Mã xác thực đăng nhập Hương Ly của bạn là: ${code} (hiệu lực 10 phút).`,
      stream: "otp",
    });
    if (!dispatched.ok) {
      const rawErr = dispatched.error || "";
      console.error(`[Email OTP ERROR · provider=${dispatched.provider} · to=${target}]:`, rawErr);
      const lowerErr = rawErr.toLowerCase();
      let safeMessage =
        "Chưa gửi được Email OTP lúc này. Vui lòng thử lại hoặc đăng nhập bằng Mật khẩu.";
      if (lowerErr.includes("sandbox") || lowerErr.includes("authorized recipient")) {
        safeMessage = `Cổng ${dispatched.provider} đang chạy tên miền sandbox nên chặn gửi tới ${target}. Hãy đổi MAILGUN_DOMAIN sang tên miền đã xác thực hoặc thêm nhà dự phòng trong ACTIVE_EMAIL_PROVIDER_OTP_EMAIL.`;
      } else if (lowerErr.includes("http 404") || lowerErr.includes("not found")) {
        safeMessage = `Cổng ${dispatched.provider} gặp lỗi đường dẫn API (HTTP 404). Vui lòng kiểm tra cấu hình endpoint hoặc thêm nhà dự phòng.`;
      } else if (
        lowerErr.includes("401") ||
        lowerErr.includes("403") ||
        lowerErr.includes("unauthorized") ||
        lowerErr.includes("forbidden")
      ) {
        safeMessage = `Cổng ${dispatched.provider} từ chối xác thực (401/403). Vui lòng kiểm tra lại API Key / Domain gửi hoặc thêm nhà dự phòng.`;
      } else if (lowerErr.includes("domain") || lowerErr.includes("verify")) {
        safeMessage = `Tên miền gửi email trên ${dispatched.provider} chưa khớp/chưa xác thực xong (${dispatched.provider}).`;
      }
      return {
        ok: false,
        statusCode: 502,
        mode: "live",
        quota: statusBefore,
        webOtpFormat: "",
        message: safeMessage,
      };
    }
  }

  if (!input.bypassDailyQuota) {
    await incrementEmailDailySentCount(EMAIL_OTP_QUOTA_PROVIDER_KEY, dateKey);
  }
  const updatedQuota = await getOtpQuotaStatus();
  const webOtpFormat = `Ma xac thuc tiem hoa Huong Ly: ${code}\n\n@huongly.vn #${code}`;

  return {
    ok: true,
    mode: isLive ? "live" : "sandbox",
    webOtpFormat,
    quota: updatedQuota,
    ...(isLive ? {} : { sandboxCodeHint: "170603" }),
    message: isLive
      ? `Đã gửi mã OTP 6 chữ số tới hộp thư ${target}.`
      : `Chế độ thử nghiệm Email OTP đang bật (mã mẫu: 170603).`,
  };
}

export async function verifyOtpChallenge(input: {
  channel: OtpChannel;
  target: string;
  code: string;
}) {
  const normalizedTarget =
    input.channel === "sms" ? normalizeVnPhoneToLocal(input.target) : input.target.trim();
  return verifyOtpChallengeRecord({
    channel: input.channel,
    target: normalizedTarget,
    code: input.code,
  });
}

export async function verifyFirebasePhoneIdToken(input: {
  idToken: string;
  expectedPhone?: string;
}): Promise<{ ok: true; phoneNumber: string } | { ok: false; reason: string }> {
  const apiKey =
    process.env["FIREBASE_WEB_API_KEY"]?.trim() ||
    process.env["NEXT_PUBLIC_FIREBASE_API_KEY"]?.trim();
  if (!apiKey) {
    return { ok: false, reason: "Máy chủ chưa cấu hình FIREBASE_WEB_API_KEY." };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: input.idToken }),
      },
    );
    if (!res.ok) {
      return { ok: false, reason: "Phiên xác thực Firebase SMS không hợp lệ hoặc đã hết hạn." };
    }
    const json = (await res.json()) as {
      users?: { phoneNumber?: string; localId?: string }[];
    };
    const phone = json.users?.[0]?.phoneNumber?.trim();
    if (!phone) {
      return { ok: false, reason: "Không tìm thấy số điện thoại đã xác thực từ Firebase." };
    }
    if (input.expectedPhone) {
      const expectedLocal = normalizeVnPhoneToLocal(input.expectedPhone);
      const actualLocal = normalizeVnPhoneToLocal(phone);
      if (expectedLocal !== actualLocal) {
        return { ok: false, reason: "Số điện thoại xác thực không khớp với số đã nhập." };
      }
    }
    return { ok: true, phoneNumber: normalizeVnPhoneToLocal(phone) };
  } catch {
    return { ok: false, reason: "Không thể kết nối máy chủ Firebase để xác minh mã OTP." };
  }
}
