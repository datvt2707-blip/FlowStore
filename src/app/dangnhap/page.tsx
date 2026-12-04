"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  Smartphone,
  User,
} from "lucide-react";
import { RecaptchaVerifier, signInWithPhoneNumber, type ConfirmationResult } from "firebase/auth";
import { toast } from "sonner";
import { BrandLockup } from "@/components/shop/BrandLogo";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { streets } from "@/lib/data";
import {
  getFirebaseClientAuth,
  isFirebaseClientConfigured,
  normalizeVnPhoneE164,
} from "@/lib/firebase-client";

type OtpQuotaSnapshot = {
  dateKey: string;
  sms: { used: number; limit: number; remaining: number; firebaseLive: boolean };
  email: { used: number; limit: number; remaining: number; emailLive: boolean };
};

const GOLDEN_MOTES = [
  { id: "m1", left: "14%", top: "24%", size: 4, delay: 0, dur: 6.5, dx: 18, dy: -22 },
  { id: "m2", left: "28%", top: "42%", size: 3, delay: 1.1, dur: 7.4, dx: -14, dy: -26 },
  { id: "m3", left: "46%", top: "18%", size: 5, delay: 0.6, dur: 8.2, dx: 22, dy: -18 },
  { id: "m4", left: "63%", top: "36%", size: 3, delay: 1.9, dur: 6.8, dx: -16, dy: -20 },
  { id: "m5", left: "74%", top: "54%", size: 4, delay: 0.3, dur: 7.9, dx: 14, dy: -24 },
  { id: "m6", left: "34%", top: "68%", size: 5, delay: 2.2, dur: 8.5, dx: 20, dy: -28 },
  { id: "m7", left: "55%", top: "74%", size: 3, delay: 1.4, dur: 6.2, dx: -12, dy: -18 },
  { id: "m8", left: "82%", top: "28%", size: 4, delay: 2.7, dur: 7.6, dx: -18, dy: -22 },
  { id: "m9", left: "21%", top: "58%", size: 3, delay: 0.9, dur: 7.1, dx: 16, dy: -16 },
  { id: "m10", left: "68%", top: "16%", size: 4, delay: 1.6, dur: 8.0, dx: 12, dy: -20 },
];

function GoogleLogoSvg() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.2-1.4 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-2H12z"
      />
      <path
        fill="#34A853"
        d="M3.3 7.3l3.2 2.3C7.4 7.7 9.5 6.2 12 6.2c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 8.2 2.2 4.9 4.3 3.3 7.3z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.8c2.6 0 4.8-.9 6.4-2.4l-3-2.5c-.8.6-1.9 1-3.4 1-2.5 0-4.7-1.7-5.5-4.1l-3.2 2.5c1.6 3.3 4.9 5.5 8.7 5.5z"
      />
      <path
        fill="#4285F4"
        d="M21.4 12.2c0-.6-.1-1.1-.2-2H12v3.9h5.4c-.3 1.3-1 2.4-2 3.1l3 2.5c1.8-1.6 3-4.1 3-7.5z"
      />
    </svg>
  );
}

function FacebookLogoSvg() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12c0-6.6-5.4-12-12-12S0 5.4 0 12c0 6 4.4 11 10.1 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4C19.6 23 24 17.9 24 12z"
      />
      <path
        fill="#FFFFFF"
        d="M16.7 15.5l.5-3.5h-3.4V9.8c0-1 .5-1.9 2-1.9h1.5v-3s-1.4-.2-2.7-.2c-2.7 0-4.5 1.7-4.5 4.7V12h-3v3.5h3v8.4c.6.1 1.3.1 1.9.1s1.3 0 1.9-.1v-8.4h2.8z"
      />
    </svg>
  );
}

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useAuth();
  const nextUrl = searchParams.get("next");
  const initialTab =
    nextUrl?.startsWith("/admin") || searchParams.get("tab") === "credentials"
      ? "credentials"
      : "otp";

  const prefersReducedMotion = useReducedMotion();

  const [tab, setTab] = useState<"otp" | "credentials" | "register">(initialTab);

  // Dual OTP State (Phone SMS + Email)
  const [otpChannel, setOtpChannel] = useState<"sms" | "email">("sms");
  const [otpTarget, setOtpTarget] = useState("");
  const [otpFullName, setOtpFullName] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [sandboxHint, setSandboxHint] = useState<string | null>(null);
  const [otpQuota, setOtpQuota] = useState<OtpQuotaSnapshot | null>(null);
  const [policyAlert, setPolicyAlert] = useState<{
    message: string;
    typedValue: string;
  } | null>(null);

  // Firebase Phone Auth refs
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const firebaseConfirmRef = useRef<ConfirmationResult | null>(null);

  // Credentials & Register State
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Super Admin Step 2 Email OTP 2FA State
  const [admin2fa, setAdmin2fa] = useState<{
    challengeToken: string;
    maskedEmail: string;
    sandboxCodeHint: string | null;
    message: string;
  } | null>(null);
  const [admin2faCode, setAdmin2faCode] = useState("");

  // Real OAuth 2.0 popup / redirect status
  const [oauthNotice, setOauthNotice] = useState<{
    provider: "google" | "facebook";
    message: string;
  } | null>(null);

  const loadOtpQuota = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/otp/status", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as OtpQuotaSnapshot;
        setOtpQuota(data);
      }
    } catch {
      // Ignore temporary fetch issues on mount
    }
  }, []);

  useEffect(() => {
    void loadOtpQuota();
    return () => {
      try {
        recaptchaRef.current?.clear();
      } catch {
        // Ignore clear error
      }
      recaptchaRef.current = null;
    };
  }, [loadOtpQuota]);

  async function redirectAfterLogin() {
    await refreshAuth();
    const target = nextUrl && nextUrl.startsWith("/") ? nextUrl : "/";
    router.push(target);
    router.refresh();
  }

  // Listen for OAuth 2.0 popup callback postMessage
  useEffect(() => {
    function handleOAuthMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
        const p = event.data?.provider === "facebook" ? "Facebook" : "Google";
        toast.success(`Đã xác thực ${p} thành công.`);
        void refreshAuth().then(() => {
          const target = nextUrl && nextUrl.startsWith("/") ? nextUrl : "/";
          router.push(target);
          router.refresh();
        });
      }
    }
    window.addEventListener("message", handleOAuthMessage);
    return () => window.removeEventListener("message", handleOAuthMessage);
  }, [nextUrl, refreshAuth, router]);

  // WebOTP API listener for SMS auto-fill (@huongly.vn #123456)
  useEffect(() => {
    if (!otpSent || otpChannel !== "sms") return;
    if (typeof window === "undefined" || !("OTPCredential" in window)) return;

    const ac = new AbortController();
    (
      navigator.credentials as unknown as {
        get: (opts: unknown) => Promise<{ code?: string } | null>;
      }
    )
      .get({
        otp: { transport: ["sms"] },
        signal: ac.signal,
      })
      .then((otp) => {
        if (otp?.code) {
          setOtpCode(otp.code);
          toast.success("Đã tự động điền mã OTP từ tin nhắn SMS.");
        }
      })
      .catch(() => {
        // Ignored when browser cancels or desktop does not support WebOTP
      });

    return () => ac.abort();
  }, [otpSent, otpChannel]);

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    const cleanTarget = otpTarget.trim();
    if (!cleanTarget) {
      toast.error("Vui lòng nhập số điện thoại hoặc email.");
      return;
    }

    setSubmitting(true);
    setPolicyAlert(null);
    firebaseConfirmRef.current = null;

    try {
      const useFirebaseSms = otpChannel === "sms" && isFirebaseClientConfigured();
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: otpChannel,
          target: cleanTarget,
          ...(useFirebaseSms ? { preflightOnly: true } : {}),
        }),
      });
      const data = await res.json();
      if (data.quota) setOtpQuota(data.quota as OtpQuotaSnapshot);

      if (res.status === 403 && data.blockedByPolicy) {
        setPolicyAlert({
          message: data.message,
          typedValue: cleanTarget,
        });
        toast.error("Tài khoản nhân sự cần đăng nhập bằng Mật khẩu.");
        return;
      }

      if (!res.ok) {
        toast.error(data.message || "Chưa gửi được mã OTP.");
        return;
      }

      // Live Firebase SMS flow when NEXT_PUBLIC_FIREBASE_* keys are active
      if (useFirebaseSms && data.mode === "live") {
        const auth = getFirebaseClientAuth();
        if (!auth) {
          toast.error("Cấu hình Firebase Web trên trình duyệt chưa đầy đủ.");
          return;
        }

        try {
          recaptchaRef.current?.clear();
        } catch {
          // ignore stale verifier
        }
        const verifier = new RecaptchaVerifier(auth, "recaptcha-container", {
          size: "invisible",
          badge: "bottomleft",
        });
        recaptchaRef.current = verifier;

        const e164Phone = data.normalizedPhone || normalizeVnPhoneE164(cleanTarget);
        const confirmation = await signInWithPhoneNumber(auth, e164Phone, verifier);
        firebaseConfirmRef.current = confirmation;

        // Record actual SMS dispatch against the daily quota in DB
        const quotaRes = await fetch("/api/auth/otp/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channel: "sms",
            target: cleanTarget,
            recordSmsDispatch: true,
          }),
        });
        const quotaData = await quotaRes.json();
        if (quotaData.quota) setOtpQuota(quotaData.quota as OtpQuotaSnapshot);

        setOtpSent(true);
        setSandboxHint(null);
        toast.success(`Đã gửi mã OTP SMS qua Firebase tới ${e164Phone}.`);
        return;
      }

      if (otpChannel === "sms" && data.mode === "live" && !useFirebaseSms) {
        toast.error(
          "Trình duyệt chưa nhận được cấu hình Firebase Client (NEXT_PUBLIC_FIREBASE_*). Vui lòng redeploy hoặc dùng OTP qua Email / Mật khẩu.",
        );
        return;
      }

      setOtpSent(true);
      setSandboxHint(data.sandboxCodeHint || data.sandboxCode || null);
      toast.success(data.message);
    } catch (err) {
      console.error("[Firebase SMS OTP Error]", err);
      const fbCode =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code || "")
          : "";
      const fbMsg = err instanceof Error ? `${fbCode} ${err.message}` : fbCode;
      if (fbMsg.includes("too-many-requests")) {
        toast.error("Số điện thoại này đang bị giới hạn gửi SMS tạm thời, vui lòng thử lại sau.");
      } else if (fbMsg.includes("invalid-phone-number")) {
        toast.error("Định dạng số điện thoại Việt Nam chưa hợp lệ.");
      } else if (fbMsg.includes("billing-not-enabled")) {
        toast.error(
          "Firebase Phone SMS yêu cầu bật gói Blaze trên Firebase Console để gửi SMS thực tế. Vui lòng dùng OTP qua Email hoặc Mật khẩu.",
        );
      } else if (fbMsg.includes("unauthorized-domain")) {
        toast.error(
          "Tên miền này chưa được thêm vào Authorized domains trong Firebase Console -> Authentication -> Settings.",
        );
      } else if (fbMsg.includes("operation-not-allowed")) {
        toast.error("Nhà cung cấp Phone chưa được bật trong Firebase Console -> Authentication.");
      } else if (fbMsg.includes("captcha-check-failed")) {
        toast.error("Xác thực reCAPTCHA chưa đạt, vui lòng tải lại trang và thử lại.");
      } else if (fbMsg.includes("quota-exceeded")) {
        toast.error("Hạn mức SMS trong ngày của dự án Firebase đã hết.");
      } else {
        toast.error(
          `Không thể gửi mã OTP lúc này${fbCode ? ` (${fbCode})` : ""}. Vui lòng thử lại hoặc dùng Mật khẩu.`,
        );
      }
      try {
        recaptchaRef.current?.clear();
      } catch {
        // ignore cleanup error
      }
      recaptchaRef.current = null;
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      let firebaseIdToken: string | undefined;
      if (otpChannel === "sms" && firebaseConfirmRef.current) {
        const cred = await firebaseConfirmRef.current.confirm(otpCode.trim());
        firebaseIdToken = await cred.user.getIdToken();
      }

      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: otpChannel,
          target: otpTarget.trim(),
          ...(firebaseIdToken ? { firebaseIdToken } : { code: otpCode.trim() }),
          ...(otpFullName.trim() ? { fullName: otpFullName.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (res.status === 403 && data.blockedByPolicy) {
        setPolicyAlert({ message: data.message, typedValue: otpTarget.trim() });
        setOtpSent(false);
        return;
      }
      if (!res.ok) {
        toast.error(data.message || "Mã OTP không hợp lệ.");
        return;
      }
      toast.success(`Chào mừng ${data.user.fullName} đến với Tiệm Hoa Hương Ly.`);
      await redirectAfterLogin();
    } catch {
      toast.error("Mã OTP chưa đúng hoặc đã hết hạn.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCredentialsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const endpoint = tab === "credentials" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        tab === "credentials" ? { identifier, password } : { fullName, email, phone, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message ?? "Thông tin chưa hợp lệ.");
        return;
      }

      // Super Admin Step 2 Email OTP Challenge
      if (data.requiresEmailOtp && data.challengeToken) {
        setAdmin2fa({
          challengeToken: data.challengeToken,
          maskedEmail: data.maskedEmail || "email quản trị",
          sandboxCodeHint: data.sandboxCodeHint || null,
          message: data.message,
        });
        setAdmin2faCode("");
        toast.success(data.message);
        return;
      }

      toast.success(
        tab === "credentials"
          ? `Chào mừng ${data.user.fullName} quay lại tiệm.`
          : "Đã mở sổ khách hàng thành công.",
      );
      await redirectAfterLogin();
    } catch {
      toast.error("Có lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyAdmin2fa(e: React.FormEvent) {
    e.preventDefault();
    if (!admin2fa) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken: admin2fa.challengeToken,
          code: admin2faCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Mã OTP 2 lớp chưa chính xác.");
        return;
      }
      toast.success(`Chào mừng ${data.user.fullName} đăng nhập thành công.`);
      await redirectAfterLogin();
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendAdmin2fa() {
    if (!admin2fa || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken: admin2fa.challengeToken,
          resend: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Không thể gửi lại mã OTP.");
        return;
      }
      setAdmin2fa((prev) =>
        prev
          ? {
              ...prev,
              sandboxCodeHint: data.sandboxCodeHint ?? prev.sandboxCodeHint,
              message: data.message,
            }
          : null,
      );
      toast.success(data.message || "Đã gửi lại mã OTP.");
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOAuthLogin(provider: "google" | "facebook") {
    setSubmitting(true);
    setOauthNotice(null);
    try {
      const res = await fetch(`/api/auth/oauth?provider=${provider}&mode=popup&format=json`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!data.configured || !data.authUrl) {
        setOauthNotice({
          provider,
          message:
            data.message ||
            `Chưa cấu hình khóa ứng dụng ${provider === "google" ? "Google" : "Facebook"} trong .env.`,
        });
        return;
      }

      const width = 520;
      const height = 640;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
      const popup = window.open(
        data.authUrl,
        "huongly-oauth",
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`,
      );
      if (!popup) {
        window.location.href = data.authUrl;
      }
    } catch {
      toast.error("Không thể khởi tạo phiên đăng nhập OAuth.");
    } finally {
      setSubmitting(false);
    }
  }

  const smsRemaining = otpQuota?.sms.remaining ?? 10;
  const smsLimit = otpQuota?.sms.limit ?? 10;
  const emailRemaining = otpQuota?.email.remaining ?? 100;
  const emailLimit = otpQuota?.email.limit ?? 100;
  const isCurrentChannelExhausted =
    !otpSent &&
    ((otpChannel === "sms" && smsRemaining <= 0) ||
      (otpChannel === "email" && emailRemaining <= 0));

  return (
    <>
      {/* Invisible reCAPTCHA mount node for Firebase Phone Auth (must stay outside CSS grid) */}
      <div id="recaptcha-container" />
      <div className="grid min-h-[calc(100vh-88px)] overflow-x-hidden bg-[#182c20] lg:grid-cols-2 rounded-none">
        {/* LEFT COLUMN (50%): Sunlit Old Quarter Hanoi Flower Shop */}
        <div className="relative flex min-h-[240px] flex-col justify-between overflow-hidden border-b border-[#a9873f]/40 bg-[#232018] p-5 text-[#fdf8ee] sm:min-h-[340px] sm:p-8 lg:min-h-full lg:border-b-0 lg:border-r lg:p-12 rounded-none">
          <img
            src={streets[0]!.src}
            alt="Góc tiệm hoa cửa chớp Phố Cổ Hà Nội dưới nắng mai"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-100 brightness-[1.04] contrast-[1.06] saturate-[1.08]"
          />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_24%_22%,rgba(22,30,22,0.72)_0%,rgba(24,33,24,0.34)_48%,rgba(22,26,18,0.16)_100%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#161c15]/80 via-transparent to-[#161c15]/45"
          />

          <motion.div
            aria-hidden="true"
            animate={
              prefersReducedMotion
                ? { opacity: 0.42 }
                : { opacity: [0.34, 0.56, 0.34], scale: [1, 1.05, 1] }
            }
            transition={{ duration: 8.5, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute inset-0 mix-blend-screen bg-[radial-gradient(circle_at_30%_16%,rgba(255,223,158,0.42)_0%,rgba(246,211,139,0.22)_34%,transparent_68%)]"
          />

          <motion.div
            aria-hidden="true"
            animate={
              prefersReducedMotion
                ? { opacity: 0.38 }
                : { x: [-16, 16, -16], opacity: [0.34, 0.52, 0.34] }
            }
            transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute -inset-24 origin-top-left -rotate-12 mix-blend-screen"
            style={{
              backgroundImage:
                "repeating-linear-gradient(96deg, transparent 0px, transparent 36px, rgba(255, 223, 158, 0.28) 36px, rgba(246, 211, 139, 0.16) 64px, transparent 64px, transparent 118px)",
              filter: "blur(2.5px)",
            }}
          />

          {!prefersReducedMotion && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              {GOLDEN_MOTES.map((m) => (
                <motion.span
                  key={m.id}
                  style={{
                    left: m.left,
                    top: m.top,
                    width: `${m.size}px`,
                    height: `${m.size}px`,
                    backgroundColor: "#ffdf9e",
                    boxShadow: "0 0 10px 3px rgba(246, 211, 139, 0.72)",
                  }}
                  animate={{
                    x: [0, m.dx, 0],
                    y: [0, m.dy, 0],
                    opacity: [0.22, 0.92, 0.22],
                    scale: [0.85, 1.25, 0.85],
                  }}
                  transition={{
                    duration: m.dur,
                    delay: m.delay,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="absolute rounded-full"
                />
              ))}
            </div>
          )}

          <div className="relative z-10 max-w-xl">
            <BrandLockup tone="dark" />
            <p className="mt-4 text-[10px] font-medium uppercase tracking-[0.22em] text-[#ffdf9e] drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)] sm:mt-8 sm:tracking-[0.26em]">
              Nắng Sớm Phố Cổ · 17 Phố Ngũ Nhạc · Từ 2003
            </p>
            <h1 className="mt-2 font-display text-2xl font-medium leading-[1.15] text-[#fdf8ee] drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] sm:mt-3 sm:text-4xl lg:text-5xl">
              Ánh nắng qua khung cửa chớp, lưu giữ từng hẹn ước hoa
            </h1>
            <p className="mt-3 hidden max-w-md text-xs leading-relaxed text-[#fdf8ee]/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)] sm:mt-4 sm:block">
              Đăng nhập nhanh chỉ bằng Số điện thoại hoặc Email (OTP tự động điền trên điện thoại —
              không cần nhớ mật khẩu), thuận tiện cho cả cô bác lớn tuổi và khách quen lâu năm.
            </p>
          </div>

          <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#f6d38b]/40 pt-3 text-[10px] text-[#fdf8ee]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)] sm:mt-10 sm:pt-4 sm:text-[11px]">
            <span className="uppercase tracking-[0.16em] text-[#ffdf9e]">
              Góc Hoa Phố Cổ · Nắng Mai 07:30
            </span>
            <span>17 Phố Ngũ Nhạc · Hotline 0964 851 720</span>
          </div>
        </div>

        {/* RIGHT COLUMN (50%): Minimalist Aged Parchment Login Panel */}
        <div className="flex flex-col justify-center bg-[#ede4d0] px-4 py-8 text-[#24402f] sm:px-12 lg:px-16 rounded-none">
          <div className="mx-auto w-full max-w-md">
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#a9873f]">
              Sổ Khách Quen &amp; Điều Hành
            </p>
            <h2 className="mt-1 font-display text-3xl text-[#24402f]">Mở Sổ Hương Ly</h2>

            {/* Mode Selector Tabs (Strict rounded-none) */}
            <div className="mt-5 grid grid-cols-3 border border-[#24402f]/30 bg-[#e3d8c1] rounded-none">
              {[
                { key: "otp", label: "OTP Nhanh" },
                { key: "credentials", label: "Mật khẩu" },
                { key: "register", label: "Đăng ký" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setTab(t.key as "otp" | "credentials" | "register");
                    setOauthNotice(null);
                    setPolicyAlert(null);
                    if (t.key !== "credentials") setAdmin2fa(null);
                  }}
                  className={`py-3 text-[11px] font-medium uppercase tracking-wider transition rounded-none ${
                    tab === t.key
                      ? "bg-[#24402f] text-[#ede4d0]"
                      : "text-[#24402f]/75 hover:bg-[#24402f]/5"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "otp" ? (
              <div className="mt-6 space-y-4">
                {/* Dual OTP Channel Toggle */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOtpChannel("sms");
                      setOtpTarget("");
                      setOtpSent(false);
                      setOtpCode("");
                      setPolicyAlert(null);
                      firebaseConfirmRef.current = null;
                    }}
                    className={`flex items-center justify-center gap-1.5 border px-2 py-2.5 text-[11px] sm:text-xs transition rounded-none ${
                      otpChannel === "sms"
                        ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                        : "border-[#a9873f]/50 bg-[#e3d8c1]/60 text-[#24402f]"
                    }`}
                  >
                    <Smartphone size={14} className="shrink-0" />
                    <span className="truncate">OTP Điện thoại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpChannel("email");
                      setOtpTarget("");
                      setOtpSent(false);
                      setOtpCode("");
                      setPolicyAlert(null);
                      firebaseConfirmRef.current = null;
                    }}
                    className={`flex items-center justify-center gap-1.5 border px-2 py-2.5 text-[11px] sm:text-xs transition rounded-none ${
                      otpChannel === "email"
                        ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                        : "border-[#a9873f]/50 bg-[#e3d8c1]/60 text-[#24402f]"
                    }`}
                  >
                    <Mail size={14} className="shrink-0" />
                    <span className="truncate">OTP qua Email</span>
                  </button>
                </div>

                {/* Staff / Executive Policy Alert */}
                {policyAlert && (
                  <div
                    role="alert"
                    className="border border-[#8f2f29]/60 bg-[#f6e8e4] p-3.5 text-xs text-[#24402f] rounded-none"
                  >
                    <div className="flex items-start gap-2">
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#8f2f29]" />
                      <div className="space-y-2">
                        <p className="font-semibold uppercase tracking-wider text-[10px] text-[#8f2f29]">
                          Cảnh báo chính sách bảo mật
                        </p>
                        <p className="leading-relaxed text-[#24402f]">{policyAlert.message}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setIdentifier(policyAlert.typedValue);
                            setPolicyAlert(null);
                            setTab("credentials");
                          }}
                          className="inline-flex items-center gap-1 border border-[#24402f] bg-[#24402f] px-3 py-1.5 text-[11px] font-medium text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
                        >
                          Chuyển sang tab MẬT KHẨU <ArrowRight size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                      {otpChannel === "sms" ? "Số điện thoại của bạn" : "Địa chỉ Email của bạn"}
                    </label>
                    <div className="relative">
                      {otpChannel === "sms" ? (
                        <Phone size={15} className="absolute left-3 top-3.5 text-[#a9873f]" />
                      ) : (
                        <Mail size={15} className="absolute left-3 top-3.5 text-[#a9873f]" />
                      )}
                      <input
                        required
                        type={otpChannel === "sms" ? "tel" : "text"}
                        inputMode={otpChannel === "sms" ? "tel" : "email"}
                        value={otpTarget}
                        onChange={(e) => {
                          setOtpTarget(e.target.value);
                          if (otpSent) setOtpSent(false);
                          if (policyAlert) setPolicyAlert(null);
                        }}
                        placeholder={otpChannel === "sms" ? "0912345678" : "ten@example.vn"}
                        className="h-11 w-full border border-[#a9873f]/50 bg-[#f6f1e4] pl-10 pr-3 text-sm text-[#24402f] focus:border-[#24402f] focus:outline-none rounded-none"
                      />
                    </div>
                  </div>

                  {/* Live Daily OTP Quota Notice */}
                  {otpChannel === "sms" ? (
                    <div
                      className={`border px-3 py-2.5 text-[11px] leading-relaxed rounded-none ${
                        smsRemaining <= 0
                          ? "border-[#8f2f29]/50 bg-[#f6e8e4] text-[#8f2f29]"
                          : "border-[#a9873f]/45 bg-[#f6f1e4]/90 text-[#24402f]/85"
                      }`}
                    >
                      Hiện tại phiên đăng nhập bằng mã OTP SMS của Shop Hương Ly chỉ còn có thể cấp
                      cho{" "}
                      <strong className="tabular-nums text-[#24402f]">
                        {smsRemaining}/{smsLimit}
                      </strong>{" "}
                      số tài khoản trong ngày của Shop do số lượng có hạn. Quý khách vui lòng thông
                      cảm đăng nhập bằng <strong>MẬT KHẨU</strong> hoặc{" "}
                      <strong>OTP qua Email</strong> nếu đã hết lượt cấp trong ngày của Shop.
                    </div>
                  ) : (
                    <div
                      className={`border px-3 py-2.5 text-[11px] leading-relaxed rounded-none ${
                        emailRemaining <= 0
                          ? "border-[#8f2f29]/50 bg-[#f6e8e4] text-[#8f2f29]"
                          : "border-[#a9873f]/45 bg-[#f6f1e4]/90 text-[#24402f]/85"
                      }`}
                    >
                      Cổng OTP qua Email (luồng bảo mật khách hàng) hôm nay còn{" "}
                      <strong className="tabular-nums text-[#24402f]">
                        {emailRemaining}/{emailLimit}
                      </strong>{" "}
                      lượt gửi miễn phí.
                    </div>
                  )}

                  {otpSent && (
                    <>
                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                          Mã OTP 6 chữ số (Tự động điền từ SMS nếu có)
                        </label>
                        <input
                          required
                          autoComplete="one-time-code"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder={
                            sandboxHint ? `Nhập 6 số (mẫu: ${sandboxHint})` : "Nhập 6 chữ số"
                          }
                          className="h-11 w-full border border-[#24402f] bg-[#f6f1e4] px-3 text-center text-base font-semibold tracking-[0.35em] text-[#24402f] focus:outline-none rounded-none tabular-nums"
                        />
                        <p className="mt-1.5 text-[11px] text-[#24402f]/75">
                          {sandboxHint ? (
                            <span>
                              Chế độ thử nghiệm nội bộ — Mã Sandbox: <strong>{sandboxHint}</strong>
                            </span>
                          ) : (
                            <span>
                              Kiểm tra tin nhắn trên thiết bị{" "}
                              {otpChannel === "sms"
                                ? "(hỗ trợ WebOTP tự động điền)"
                                : "hoặc hộp thư đến"}
                              .
                            </span>
                          )}
                        </p>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] uppercase tracking-wider text-[#24402f]/70">
                          Tên xưng hô (nếu là khách mới)
                        </label>
                        <input
                          value={otpFullName}
                          onChange={(e) => setOtpFullName(e.target.value)}
                          placeholder="Ví dụ: Cô Lan / Anh Minh"
                          className="h-10 w-full border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-xs text-[#24402f] focus:outline-none rounded-none"
                        />
                      </div>
                    </>
                  )}

                  <Button
                    type="submit"
                    disabled={submitting || isCurrentChannelExhausted}
                    className="h-11 w-full bg-[#24402f] text-xs uppercase tracking-[0.18em] text-[#ede4d0] hover:bg-[#1a3023] disabled:opacity-50 rounded-none"
                  >
                    {submitting
                      ? "Đang xử lý..."
                      : isCurrentChannelExhausted
                        ? `Đã hết lượt OTP ${otpChannel === "sms" ? "SMS" : "Email"} hôm nay`
                        : otpSent
                          ? "Xác nhận OTP & Vào Tiệm"
                          : `Nhận mã OTP qua ${otpChannel === "sms" ? "SMS" : "Email"}`}
                    <ArrowRight size={14} className="ml-2" />
                  </Button>
                </form>
                <button
                  type="button"
                  onClick={() => setTab("credentials")}
                  className="w-full border border-[#24402f]/25 bg-[#e3d8c1]/65 py-2.5 text-center text-[11px] font-medium text-[#24402f] transition hover:border-[#24402f] hover:bg-[#e3d8c1] rounded-none"
                >
                  Đã có tài khoản mật khẩu? Đăng nhập bằng Mật khẩu →
                </button>
              </div>
            ) : tab === "credentials" && admin2fa ? (
              /* Step 2 Verification Panel for Super Admin */
              <form onSubmit={handleVerifyAdmin2fa} className="mt-6 space-y-4">
                <div className="border border-[#a9873f] bg-[#f6f1e4] p-4 text-xs text-[#24402f] rounded-none">
                  <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-[11px] text-[#24402f]">
                    <ShieldCheck size={16} className="text-[#a9873f]" />
                    Xác thực 2 lớp · Chủ Sáng Lập
                  </div>
                  <p className="mt-2 leading-relaxed text-[#24402f]/85">
                    Mã OTP xác thực 6 chữ số đã được gửi tới hộp thư quản trị{" "}
                    <strong>{admin2fa.maskedEmail}</strong>. Vui lòng nhập mã để mở Bảng Điều Khiển.
                  </p>
                  {admin2fa.sandboxCodeHint && (
                    <p className="mt-1.5 text-[11px] text-[#8f2f29]">
                      Chế độ thử nghiệm nội bộ — Mã Sandbox:{" "}
                      <strong>{admin2fa.sandboxCodeHint}</strong>
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                    Mã OTP Email Quản Trị (6 chữ số)
                  </label>
                  <input
                    required
                    autoFocus
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    maxLength={6}
                    value={admin2faCode}
                    onChange={(e) => setAdmin2faCode(e.target.value)}
                    placeholder="••••••"
                    className="h-12 w-full border border-[#24402f] bg-[#f6f1e4] px-3 text-center text-lg font-semibold tracking-[0.4em] text-[#24402f] focus:outline-none rounded-none tabular-nums"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={submitting || admin2faCode.trim().length !== 6}
                  className="h-11 w-full bg-[#24402f] text-xs uppercase tracking-[0.18em] text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                >
                  {submitting ? "Đang xác thực 2 lớp..." : "Xác nhận OTP & Vào Quản Trị"}
                  <ArrowRight size={14} className="ml-2" />
                </Button>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setAdmin2fa(null);
                      setAdmin2faCode("");
                    }}
                    className="inline-flex items-center gap-1 text-[#24402f]/80 underline underline-offset-4 hover:text-[#24402f]"
                  >
                    <ArrowLeft size={12} /> Nhập lại mật khẩu
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleResendAdmin2fa()}
                    className="font-medium text-[#24402f] underline underline-offset-4 hover:text-[#a9873f]"
                  >
                    Gửi lại mã OTP mới
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCredentialsSubmit} className="mt-6 space-y-4">
                {tab === "credentials" ? (
                  <>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                        Email, Tên đăng nhập hoặc Số điện thoại
                      </label>
                      <div className="relative">
                        <User size={15} className="absolute left-3 top-3.5 text-[#a9873f]" />
                        <input
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="email@example.vn hoặc tên đăng nhập"
                          className="h-11 w-full border border-[#a9873f]/50 bg-[#f6f1e4] pl-10 pr-3 text-sm text-[#24402f] placeholder:text-[#24402f]/40 focus:border-[#24402f] focus:outline-none rounded-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                        Mật khẩu
                      </label>
                      <div className="relative">
                        <KeyRound size={15} className="absolute left-3 top-3.5 text-[#a9873f]" />
                        <input
                          required
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="h-11 w-full border border-[#a9873f]/50 bg-[#f6f1e4] pl-10 pr-3 text-sm text-[#24402f] placeholder:text-[#24402f]/40 focus:border-[#24402f] focus:outline-none rounded-none"
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                        Họ và tên
                      </label>
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Minh Hằng"
                        className="h-11 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 text-sm text-[#24402f] focus:border-[#24402f] focus:outline-none rounded-none"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                          Email
                        </label>
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="ten@example.vn"
                          className="h-11 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 text-sm text-[#24402f] focus:border-[#24402f] focus:outline-none rounded-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                          Số điện thoại
                        </label>
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="0912345678"
                          className="h-11 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 text-sm text-[#24402f] focus:border-[#24402f] focus:outline-none rounded-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                        Mật khẩu (tối thiểu 6 ký tự)
                      </label>
                      <input
                        required
                        minLength={6}
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-11 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 text-sm text-[#24402f] focus:border-[#24402f] focus:outline-none rounded-none"
                      />
                    </div>
                  </>
                )}

                <Button
                  type="submit"
                  disabled={submitting}
                  className="h-11 w-full bg-[#24402f] text-xs uppercase tracking-[0.2em] text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                >
                  {submitting
                    ? "Đang xác thực..."
                    : tab === "credentials"
                      ? "Đăng Nhập Vào Tiệm"
                      : "Hoàn Tất Đăng Ký"}
                  <ArrowRight size={14} className="ml-2" />
                </Button>
              </form>
            )}

            {/* Social OAuth Buttons */}
            <div className="mt-7 border-t border-[#a9873f]/35 pt-6">
              <p className="mb-3 text-center text-[11px] uppercase tracking-[0.18em] text-[#24402f]/65">
                Hoặc tiếp tục bằng tài khoản
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleOAuthLogin("google")}
                  className="flex items-center justify-center gap-2 border border-[#a9873f]/55 bg-[#f6f1e4] py-2.5 text-xs font-medium text-[#24402f] transition hover:border-[#24402f] disabled:opacity-50 rounded-none"
                >
                  <GoogleLogoSvg /> Google
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleOAuthLogin("facebook")}
                  className="flex items-center justify-center gap-2 border border-[#a9873f]/55 bg-[#f6f1e4] py-2.5 text-xs font-medium text-[#24402f] transition hover:border-[#24402f] disabled:opacity-50 rounded-none"
                >
                  <FacebookLogoSvg /> Facebook
                </button>
              </div>

              {oauthNotice && (
                <div className="mt-3 border border-[#a9873f]/60 bg-[#e3d8c1]/85 p-3.5 text-xs text-[#24402f] rounded-none">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="uppercase tracking-wider text-[10px] text-[#8f2f29]">
                      OAuth {oauthNotice.provider === "google" ? "Google" : "Facebook"} chưa kích
                      hoạt
                    </strong>
                    <button
                      type="button"
                      onClick={() => setOauthNotice(null)}
                      className="text-[11px] underline"
                    >
                      Đóng
                    </button>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[#24402f]/80">{oauthNotice.message}</p>
                </div>
              )}
            </div>

            <div className="mt-6 text-center text-xs text-[#24402f]/70">
              <Link href="/cuahang" className="underline underline-offset-4 hover:text-[#24402f]">
                ← Quay lại dạo tiệm hoa Hương Ly
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default function LoginPage() {
  return (
    <>
      <main>
        <Suspense
          fallback={
            <div className="grid min-h-[70vh] place-items-center bg-[#182c20] text-sm text-[#ede4d0]">
              Đang mở sổ đăng nhập...
            </div>
          }
        >
          <LoginFormContent />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
