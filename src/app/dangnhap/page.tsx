"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, KeyRound, Mail, Phone, Smartphone, User } from "lucide-react";
import { toast } from "sonner";
import { BrandLockup } from "@/components/shop/BrandLogo";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { streets } from "@/lib/data";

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

  // Credentials & Register State
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [adminDeviceId, setAdminDeviceId] = useState("");
  const [adminOtpRequired, setAdminOtpRequired] = useState(false);
  const [adminOtpCode, setAdminOtpCode] = useState("");

  // Real OAuth 2.0 popup / redirect status
  const [oauthNotice, setOauthNotice] = useState<{
    provider: "google" | "facebook";
    message: string;
  } | null>(null);

  useEffect(() => {
    const key = "hl_admin_device_id";
    let deviceId = window.localStorage.getItem(key);
    if (!deviceId) {
      deviceId = crypto.randomUUID();
      window.localStorage.setItem(key, deviceId);
    }
    setAdminDeviceId(deviceId);
  }, []);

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
    if (!otpTarget.trim()) {
      toast.error("Vui lòng nhập số điện thoại hoặc email.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: otpChannel,
          target: otpTarget.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Chưa gửi được mã OTP.");
        return;
      }
      setOtpSent(true);
      setSandboxHint(data.sandboxCodeHint || data.sandboxCode || null);
      toast.success(data.message);
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: otpChannel,
          target: otpTarget.trim(),
          code: otpCode.trim(),
          ...(otpFullName.trim() ? { fullName: otpFullName.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Mã OTP không hợp lệ.");
        return;
      }
      toast.success(`Chào mừng ${data.user.fullName} đến với Tiệm Hoa Hương Ly.`);
      await redirectAfterLogin();
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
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
        tab === "credentials"
          ? { identifier, password, deviceId: adminDeviceId }
          : { fullName, email, phone, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (tab === "credentials" && res.status === 202 && data.requireAdminOtp) {
        setAdminOtpRequired(true);
        setAdminOtpCode("");
        toast.info("Thiết bị mới: vui lòng nhập mã OTP gửi tới email quản trị.");
        return;
      }
      if (!res.ok) {
        toast.error(data.message ?? "Thông tin chưa hợp lệ.");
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

  async function handleAdminOtpVerify(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/admin/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: adminOtpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Mã xác minh chưa chính xác.");
        return;
      }
      setAdminOtpRequired(false);
      toast.success(`Chào mừng ${data.user.fullName} quay lại tiệm.`);
      await redirectAfterLogin();
    } catch {
      toast.error("Không thể kết nối máy chủ để xác minh OTP.");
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

  return (
    <div className="grid min-h-[calc(100vh-88px)] bg-[#182c20] lg:grid-cols-2 rounded-none">
      {/* LEFT COLUMN (50%): Sunlit Old Quarter Hanoi Flower Shop + Warm Golden Sunbeams & Light Motes */}
      <div className="relative flex min-h-[420px] flex-col justify-between overflow-hidden border-b border-[#a9873f]/40 bg-[#232018] p-8 text-[#fdf8ee] lg:border-b-0 lg:border-r lg:p-12 rounded-none">
        {/* Crisp sunlit Old Quarter flower corner photograph — natural warm tone, never obscured */}
        <img
          src={streets[0]!.src}
          alt="Góc tiệm hoa cửa chớp Phố Cổ Hà Nội dưới nắng mai"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-100 brightness-[1.04] contrast-[1.06] saturate-[1.08]"
        />

        {/* Localized directional contrast scrim so Old Quarter shutters & flowers remain vivid and clear */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_24%_22%,rgba(22,30,22,0.72)_0%,rgba(24,33,24,0.34)_48%,rgba(22,26,18,0.16)_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#161c15]/80 via-transparent to-[#161c15]/45"
        />

        {/* Luminous Amber-Gold Morning Sunlight Bloom (#f6d38b / #ffdf9e) */}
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

        {/* Diagonal Morning Sunbeams (Vệt nắng mai) filtering cleanly across the wooden shutters */}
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

        {/* Drifting Golden Light Motes (Chấm sáng lấp lánh trong nắng mai) */}
        {!prefersReducedMotion && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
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
          <p className="mt-8 text-[10px] font-medium uppercase tracking-[0.26em] text-[#ffdf9e] drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
            Nắng Sớm Phố Cổ · 17 Phố Ngũ Nhạc · Từ 2003
          </p>
          <h1 className="mt-3 font-display text-4xl font-medium leading-[1.12] text-[#fdf8ee] drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] sm:text-5xl">
            Ánh nắng qua khung cửa chớp, lưu giữ từng hẹn ước hoa
          </h1>
          <p className="mt-4 max-w-md text-xs leading-relaxed text-[#fdf8ee]/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
            Đăng nhập nhanh chỉ bằng Số điện thoại hoặc Email (OTP tự động điền trên điện thoại —
            không cần nhớ mật khẩu), thuận tiện cho cả cô bác lớn tuổi và khách quen lâu năm.
          </p>
        </div>

        {/* Understated Old Quarter architectural caption (No demo/RBAC credential exposure) */}
        <div className="relative z-10 mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#f6d38b]/40 pt-4 text-[11px] text-[#fdf8ee]/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
          <span className="uppercase tracking-[0.18em] text-[#ffdf9e]">
            Góc Hoa Phố Cổ · Nắng Mai 07:30
          </span>
          <span>17 Phố Ngũ Nhạc, Hà Nội · Hotline 0964 851 720</span>
        </div>
      </div>

      {/* RIGHT COLUMN (50%): Minimalist Aged Parchment Login Panel */}
      <div className="flex flex-col justify-center bg-[#ede4d0] px-6 py-10 text-[#24402f] sm:px-12 lg:px-16 rounded-none">
        <div className="mx-auto w-full max-w-md">
          <p className="text-[10px] uppercase tracking-[0.24em] text-[#a9873f]">
            Sổ Khách Quen & Điều Hành
          </p>
          <h2 className="mt-1 font-display text-3xl text-[#24402f]">Mở Sổ Hương Ly</h2>

          {/* Mode Selector Tabs (Strict rounded-none) */}
          <div className="mt-6 grid grid-cols-3 border border-[#24402f]/30 bg-[#e3d8c1] rounded-none">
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
                  }}
                  className={`flex items-center justify-center gap-2 border py-2.5 text-xs transition rounded-none ${
                    otpChannel === "sms"
                      ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                      : "border-[#a9873f]/50 bg-[#e3d8c1]/60 text-[#24402f]"
                  }`}
                >
                  <Smartphone size={14} /> OTP Điện thoại (SMS)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOtpChannel("email");
                    setOtpTarget("");
                    setOtpSent(false);
                    setOtpCode("");
                  }}
                  className={`flex items-center justify-center gap-2 border py-2.5 text-xs transition rounded-none ${
                    otpChannel === "email"
                      ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                      : "border-[#a9873f]/50 bg-[#e3d8c1]/60 text-[#24402f]"
                  }`}
                >
                  <Mail size={14} /> OTP qua Email
                </button>
              </div>
              {otpChannel === "email" && (
                <p className="text-[11px] leading-relaxed text-[#24402f]/70">
                  Hệ thống tự gửi mã qua Brevo / Resend / SMTP nếu đã cấu hình, hoặc cấp mã Sandbox
                  khi chạy thử nội bộ.
                </p>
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
                      type={otpChannel === "sms" ? "tel" : "email"}
                      value={otpTarget}
                      onChange={(e) => {
                        setOtpTarget(e.target.value);
                        if (otpSent) setOtpSent(false);
                      }}
                      placeholder={otpChannel === "sms" ? "0912345678" : "ten@example.vn"}
                      className="h-11 w-full border border-[#a9873f]/50 bg-[#f6f1e4] pl-10 pr-3 text-sm text-[#24402f] focus:border-[#24402f] focus:outline-none rounded-none"
                    />
                  </div>
                </div>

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
                        placeholder="Nhập 6 số (mẫu: 170603)"
                        className="h-11 w-full border border-[#24402f] bg-[#f6f1e4] px-3 text-center text-base font-semibold tracking-[0.35em] text-[#24402f] focus:outline-none rounded-none tabular-nums"
                      />
                      <p className="mt-1.5 text-[11px] text-[#24402f]/75">
                        Định dạng WebOTP: <code>@huongly.vn #123456</code> ·{" "}
                        {sandboxHint ? (
                          <span>
                            Mã Sandbox thử nghiệm: <strong>{sandboxHint}</strong>
                          </span>
                        ) : (
                          <span>Mã mặc định nếu chưa cấu hình SMTP/Firebase: 170603</span>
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
                  disabled={submitting}
                  className="h-11 w-full bg-[#24402f] text-xs uppercase tracking-[0.2em] text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                >
                  {submitting
                    ? "Đang xử lý..."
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
          ) : adminOtpRequired ? (
            <form onSubmit={handleAdminOtpVerify} className="mt-6 space-y-4">
              <div className="border border-[#a9873f]/55 bg-[#f6f1e4] px-4 py-4">
                <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#a9873f]">
                  Thiết bị mới
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#24402f]">
                  Nhập mã xác minh 6 số đã gửi tới email quản trị để tiếp tục đăng nhập.
                </p>
              </div>
              <input
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={6}
                value={adminOtpCode}
                onChange={(e) => setAdminOtpCode(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder="000000"
                className="h-12 w-full border border-[#24402f] bg-[#f6f1e4] px-3 text-center text-lg font-semibold tracking-[0.35em] text-[#24402f] focus:outline-none rounded-none tabular-nums"
              />
              <Button
                type="submit"
                disabled={submitting || adminOtpCode.length !== 6}
                className="h-11 w-full bg-[#24402f] text-xs uppercase tracking-[0.2em] text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
              >
                {submitting ? "Đang xác minh..." : "Xác nhận & Đăng nhập"}
                <ArrowRight size={14} className="ml-2" />
              </Button>
              <button
                type="button"
                onClick={() => {
                  setAdminOtpRequired(false);
                  setAdminOtpCode("");
                }}
                className="h-10 w-full border border-[#24402f]/30 text-xs text-[#24402f] hover:bg-[#24402f]/5 rounded-none"
              >
                Hủy và quay lại đăng nhập
              </button>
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

          {/* Social OAuth Buttons with Official Google & Facebook SVG Logos */}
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
                    OAuth {oauthNotice.provider === "google" ? "Google" : "Facebook"} chưa kích hoạt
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
