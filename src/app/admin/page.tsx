"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  CalendarClock,
  ChevronDown,
  ExternalLink,
  FileText,
  Flower2,
  FolderTree,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  Truck,
  User,
  UserCheck,
  Users,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/shop/BrandLogo";
import { AdminDashboardOverview } from "@/components/admin/AdminDashboardOverview";
import {
  AdminCategoriesView,
  AdminOrdersView,
  AdminProductsView,
  AdminShippingView,
} from "@/components/admin/AdminCommerceViews";
import {
  AdminCustomRequestsView,
  AdminInventoryView,
  AdminPaymentsView,
  AdminVouchersView,
} from "@/components/admin/AdminSupplyFinanceViews";
import {
  AdminAuditLogsView,
  AdminChatSessionsView,
  AdminCmsView,
  AdminCustomersView,
  AdminRemindersSecurityView,
  AdminReportsView,
  AdminReviewsView,
  AdminSettingsView,
  AdminStaffView,
} from "@/components/admin/AdminCommunitySystemViews";
import type { AdminOverviewPayload, AdminTab } from "@/components/admin/admin-types";
import { useAuth } from "@/lib/auth-context";
import { canAccessAdminModule, isStaffRole, ROLE_LABELS } from "@/lib/rbac";

type NavGroup = {
  group: string;
  items: { key: AdminTab; label: string; icon: typeof LayoutDashboard }[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    group: "Tổng quan",
    items: [{ key: "dashboard", label: "Dashboard Tổng Quan", icon: LayoutDashboard }],
  },
  {
    group: "Kinh doanh & Giao vận",
    items: [
      { key: "orders", label: "Đơn Hàng (8 bước)", icon: ShoppingCart },
      { key: "products", label: "Sản Phẩm Hoa", icon: Flower2 },
      { key: "categories", label: "Danh Mục", icon: FolderTree },
      { key: "shipping", label: "Vận Chuyển & Shipper", icon: Truck },
      { key: "custom_requests", label: "Đặt Riêng & Liên Hệ", icon: Sparkles },
    ],
  },
  {
    group: "Kho Hoa & Tài Chính",
    items: [
      { key: "inventory", label: "Kho Hàng & Lô Hoa", icon: Warehouse },
      { key: "vouchers", label: "Khuyến Mãi & Voucher", icon: Tag },
      { key: "payments", label: "Thanh Toán & Đối Soát", icon: Receipt },
      { key: "reports", label: "Báo Cáo & Xuất File", icon: BarChart3 },
    ],
  },
  {
    group: "Khách Hàng & Nội Dung",
    items: [
      { key: "customers", label: "Khách Hàng CRM", icon: Users },
      { key: "chat_sessions", label: "Phiên Chat & Bàn Giao", icon: Bot },
      { key: "reviews", label: "Đánh Giá & Phản Hồi", icon: MessageSquareText },
      { key: "cms", label: "Nội Dung Website", icon: FileText },
      { key: "reminders", label: "Nhắc Dịp & Bảo Mật", icon: CalendarClock },
    ],
  },
  {
    group: "Hệ Thống & Phân Quyền",
    items: [
      { key: "staff", label: "Nhân Sự & RBAC", icon: UserCheck },
      { key: "audit_logs", label: "Nhật Ký Hoạt Động", icon: ShieldCheck },
      { key: "settings", label: "Cấu Hình Hệ Thống", icon: Settings },
    ],
  },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading, logout, refreshAuth } = useAuth();

  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [chartMounted, setChartMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Inline Staff Login State when visiting /admin directly (empty defaults, no exposed demo credentials)
  const [loginId, setLoginId] = useState("");
  const [loginPw, setLoginPw] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [adminDeviceId, setAdminDeviceId] = useState("");
  const [adminOtpRequired, setAdminOtpRequired] = useState(false);
  const [adminOtpCode, setAdminOtpCode] = useState("");

  const avatarRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const loadedUserRef = useRef<string | null>(null);
  const inFlightRef = useRef(false);

  const [fetching, setFetching] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [data, setData] = useState<AdminOverviewPayload | null>(null);

  useEffect(() => {
    setChartMounted(true);
    const key = "hl_admin_device_id";
    let deviceId = window.localStorage.getItem(key);
    if (!deviceId) {
      deviceId = crypto.randomUUID();
      window.localStorage.setItem(key, deviceId);
    }
    setAdminDeviceId(deviceId);
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (avatarRef.current && !avatarRef.current.contains(e.target as Node)) {
        setAvatarOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const fetchOverview = useCallback(async (force = false) => {
    if (inFlightRef.current && !force) return;
    inFlightRef.current = true;
    setFetching(true);
    setOverviewError(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch("/api/admin/overview", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setOverviewError(body?.message || `Không thể tải dữ liệu quản trị (HTTP ${res.status}).`);
        return;
      }
      const json: AdminOverviewPayload = await res.json();
      setData(json);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        setOverviewError("Kết nối tải bàn điều hành quá lâu (timeout 15s). Vui lòng thử lại.");
      } else {
        setOverviewError("Lỗi kết nối máy chủ khi tải dữ liệu quản trị.");
      }
    } finally {
      clearTimeout(timer);
      inFlightRef.current = false;
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (isStaffRole(user?.role)) {
      if (user?.role === "shipper") {
        setTab((prev) => (prev === "dashboard" ? "shipping" : prev));
      }
      if (loadedUserRef.current !== user!.id) {
        loadedUserRef.current = user!.id;
        void fetchOverview();
      }
    } else {
      loadedUserRef.current = null;
      setFetching(false);
    }
  }, [user, authLoading, fetchOverview]);

  async function handleInlineStaffLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: loginId.trim(),
          password: loginPw,
          deviceId: adminDeviceId,
        }),
      });
      const json = await res.json();
      if (res.status === 202 && json.requireAdminOtp) {
        setAdminOtpRequired(true);
        setAdminOtpCode("");
        toast.info("Thiết bị mới: vui lòng nhập mã OTP gửi tới email quản trị.");
        return;
      }
      if (!res.ok) {
        toast.error(json.message || "Sai tài khoản hoặc mật khẩu nhân sự.");
        return;
      }
      if (!isStaffRole(json.user?.role)) {
        toast.error("Tài khoản này là Khách hàng, không có quyền vào trang Quản trị.");
        return;
      }
      toast.success(`Chào mừng ${json.user.fullName} vào bàn điều hành Hương Ly.`);
      loadedUserRef.current = json.user.id;
      await refreshAuth();
      await fetchOverview(true);
    } catch {
      toast.error("Lỗi kết nối máy chủ.");
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleAdminOtpVerify(e: React.FormEvent) {
    e.preventDefault();
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/admin/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: adminOtpCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.message || "Mã xác minh chưa chính xác.");
        return;
      }
      if (!isStaffRole(json.user?.role)) {
        toast.error("Tài khoản này không có quyền vào Trang Quản Trị.");
        return;
      }
      setAdminOtpRequired(false);
      toast.success(`Chào mừng ${json.user.fullName} vào bàn điều hành Hương Ly.`);
      loadedUserRef.current = json.user.id;
      await refreshAuth();
      await fetchOverview(true);
    } catch {
      toast.error("Không thể kết nối máy chủ để xác minh OTP.");
    } finally {
      setLoginLoading(false);
    }
  }

  const q = searchQuery.trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    const list = data?.products ?? [];
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q),
    );
  }, [data?.products, q]);

  const filteredOrders = useMemo(() => {
    const list = data?.orders ?? [];
    if (!q) return list;
    return list.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.includes(q) ||
        o.recipientName.toLowerCase().includes(q),
    );
  }, [data?.orders, q]);

  const unreadNotifs = useMemo(
    () => (data?.notifications ?? []).filter((n) => !n.isRead).length,
    [data?.notifications],
  );

  async function markNotifRead(id?: string) {
    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : { markAll: true }),
    });
    await fetchOverview();
  }

  if (authLoading || (fetching && !data)) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#182c20] text-sm text-[#ede4d0]">
        Đang mở bàn điều hành doanh nghiệp Hương Ly...
      </div>
    );
  }

  if (user && isStaffRole(user.role) && overviewError && !data) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#182c20] px-4 text-[#ede4d0]">
        <div className="w-full max-w-md border border-[#a9873f]/55 bg-[#ede4d0] p-7 text-[#24402f] shadow-2xl rounded-none">
          <p className="text-[10px] uppercase tracking-[0.22em] text-[#a9873f]">
            Cảnh báo kết nối dữ liệu
          </p>
          <h1 className="mt-1 font-display text-2xl text-[#24402f]">Chưa tải được Bàn Điều Hành</h1>
          <p className="mt-3 text-xs leading-relaxed text-[#24402f]/80">{overviewError}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void fetchOverview(true)}
              className="bg-[#24402f] px-4 py-2.5 text-xs uppercase tracking-wider text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
            >
              Thử tải lại dữ liệu
            </button>
            <Link
              href="/"
              className="border border-[#24402f]/35 px-4 py-2.5 text-xs uppercase tracking-wider text-[#24402f] transition hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
            >
              Về trang chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user || !isStaffRole(user.role)) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#182c20] px-4 py-10 text-[#ede4d0]">
        <div className="w-full max-w-lg border border-[#a9873f]/55 bg-[#ede4d0] p-8 text-[#24402f] shadow-2xl rounded-none">
          <div className="flex items-center justify-between border-b border-[#24402f]/15 pb-5">
            <div className="flex items-center gap-3">
              <BrandLogo tone="dark" className="h-11 w-11 shrink-0" />
              <div>
                <p className="text-[10px] uppercase tracking-[0.24em] text-[#a9873f]">
                  Cổng Điều Hành Nội Bộ · 18 Module
                </p>
                <h1 className="font-display text-2xl text-[#24402f]">
                  Đăng Nhập Quản Trị Hương Ly
                </h1>
              </div>
            </div>
            <Link
              href="/"
              className="border border-[#24402f]/30 px-3 py-1.5 text-[11px] uppercase tracking-wider text-[#24402f] transition hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
            >
              Về tiệm
            </Link>
          </div>

          {user && !isStaffRole(user.role) && (
            <div className="mt-4 border border-[#8f2f29]/40 bg-[#8f2f29]/10 px-4 py-2.5 text-xs text-[#8f2f29] rounded-none">
              Bạn đang đăng nhập bằng tài khoản khách <strong>{user.fullName}</strong>. Vui lòng
              đăng nhập tài khoản nhân sự bên dưới để mở Trang Quản Trị.
            </div>
          )}

          {adminOtpRequired ? (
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
              <button
                type="submit"
                disabled={loginLoading || adminOtpCode.length !== 6}
                className="h-11 w-full bg-[#24402f] text-xs font-medium uppercase tracking-[0.2em] text-[#ede4d0] transition hover:bg-[#1a3023] disabled:opacity-60 rounded-none"
              >
                {loginLoading ? "Đang xác minh..." : "Xác nhận & Đăng nhập"}
              </button>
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
            <form onSubmit={handleInlineStaffLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                  Tên đăng nhập hoặc Email nhân sự
                </label>
                <input
                  required
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="Nhập tên đăng nhập hoặc email nội bộ"
                  className="h-11 w-full border border-[#a9873f]/55 bg-[#f6f1e4] px-3 text-sm text-[#24402f] focus:border-[#24402f] focus:outline-none rounded-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#24402f]/80">
                  Mật khẩu
                </label>
                <input
                  required
                  type="password"
                  value={loginPw}
                  onChange={(e) => setLoginPw(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full border border-[#a9873f]/55 bg-[#f6f1e4] px-3 text-sm text-[#24402f] focus:border-[#24402f] focus:outline-none rounded-none"
                />
              </div>
              <button
                type="submit"
                disabled={loginLoading}
                className="h-11 w-full bg-[#24402f] text-xs font-medium uppercase tracking-[0.2em] text-[#ede4d0] transition hover:bg-[#1a3023] disabled:opacity-60 rounded-none"
              >
                {loginLoading ? "Đang xác thực..." : "Đăng Nhập Vào Trang Quản Trị"}
              </button>
            </form>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-[#24402f]/15 pt-4 text-xs text-[#24402f]/75">
            <Link
              href="/dangnhap?next=/admin"
              className="underline underline-offset-4 hover:text-[#24402f]"
            >
              Mở trang đăng nhập đầy đủ →
            </Link>
            <span>Chỉ dành cho nhân sự được cấp quyền</span>
          </div>
        </div>
      </div>
    );
  }

  const initials = (user.fullName || user.username || "HL")
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen bg-[#e3d8c1] text-[#24402f] lg:grid lg:grid-cols-[268px_1fr]">
      {/* LEFT SIDEBAR: Deep Phố Cổ Forest Green (strictly rounded-none) */}
      <aside className="flex flex-col justify-between border-b border-[#a9873f]/35 bg-[#182c20] text-[#ede4d0] lg:border-b-0 lg:border-r rounded-none">
        <div>
          <div className="flex items-center gap-3 border-b border-[#a9873f]/30 px-5 py-4">
            <BrandLogo tone="dark" className="h-9 w-9 shrink-0" />
            <div>
              <p className="font-display text-lg leading-none">Hương Ly</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-[#a9873f]">
                Hệ Thống Quản Trị 18 Phân Hệ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 border-b border-[#a9873f]/25 px-5 py-3.5">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-9 w-9 shrink-0 rounded-full border border-[#a9873f] object-cover"
              />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#a9873f] text-xs font-semibold text-[#182c20]">
                {initials}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">{user.fullName}</p>
              <p className="truncate text-[10px] uppercase tracking-wider text-[#a9873f]">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
          </div>

          <nav className="space-y-4 p-3">
            {NAV_GROUPS.map((grp) => {
              const visibleItems = grp.items.filter((item) =>
                canAccessAdminModule(user.role, item.key),
              );
              if (!visibleItems.length) return null;
              return (
                <div key={grp.group}>
                  <p className="mb-1.5 px-3 text-[10px] uppercase tracking-[0.18em] text-[#ede4d0]/45">
                    {grp.group}
                  </p>
                  <div className="space-y-0.5">
                    {visibleItems.map((item) => {
                      const active = tab === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setTab(item.key)}
                          className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition rounded-none ${
                            active
                              ? "border-l-2 border-[#a9873f] bg-[#24402f] font-medium text-[#ede4d0]"
                              : "text-[#ede4d0]/75 hover:bg-[#24402f]/60 hover:text-[#ede4d0]"
                          }`}
                        >
                          <item.icon
                            size={14}
                            className={active ? "text-[#a9873f]" : "opacity-80"}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#a9873f]/25 p-4 text-[11px] text-[#ede4d0]/70">
          <Link href="/" className="flex items-center gap-2 hover:text-[#a9873f]">
            <ExternalLink size={13} /> Xem Cửa Hàng Phố Cổ
          </Link>
        </div>
      </aside>

      {/* MAIN CONTENT SHELL */}
      <div className="flex min-w-0 flex-col">
        {/* Topbar with Global Search, Module 14 Notification Bell, and User Avatar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 border-b border-[#a9873f]/35 bg-[#ede4d0] px-6 py-3.5 rounded-none">
          <div className="flex items-center gap-4">
            <h1 className="font-display text-2xl font-medium text-[#24402f]">
              {NAV_GROUPS.flatMap((g) => g.items).find((i) => i.key === tab)?.label || "Dashboard"}
            </h1>
            <div className="relative hidden sm:block">
              <Search size={14} className="absolute left-3 top-3 text-[#24402f]/50" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã đơn, tên khách, SKU hoa..."
                className="h-9 w-64 border border-[#a9873f]/45 bg-[#f6f1e4] pl-9 pr-3 text-xs text-[#24402f] placeholder:text-[#24402f]/45 focus:border-[#24402f] focus:outline-none rounded-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Module 14: Notification Bell Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-label="Thông báo vận hành"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative grid h-9 w-9 place-items-center border border-[#a9873f]/45 bg-[#f6f1e4] text-[#24402f] hover:border-[#24402f] rounded-none"
              >
                <Bell size={16} />
                {unreadNotifs > 0 && (
                  <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center bg-[#8f2f29] px-1 text-[9px] font-bold text-[#ede4d0] rounded-none tabular-nums">
                    {unreadNotifs}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 border border-[#a9873f]/60 bg-[#ede4d0] shadow-xl rounded-none">
                  <div className="flex items-center justify-between border-b border-[#24402f]/15 px-4 py-2.5 text-xs">
                    <span className="font-semibold">Thông Báo Vận Hành</span>
                    <button
                      type="button"
                      onClick={() => markNotifRead()}
                      className="text-[11px] underline"
                    >
                      Đánh dấu đã đọc hết
                    </button>
                  </div>
                  <div className="max-h-80 divide-y divide-[#a9873f]/25 overflow-y-auto text-xs">
                    {(data?.notifications ?? []).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          void markNotifRead(n.id);
                          setTab((n.linkTab as AdminTab) || "dashboard");
                          setNotifOpen(false);
                        }}
                        className={`block w-full px-4 py-3 text-left transition hover:bg-[#24402f]/5 rounded-none ${
                          n.isRead ? "opacity-65" : "bg-[#f6f1e4]"
                        }`}
                      >
                        <p className="font-semibold text-[#24402f]">{n.title}</p>
                        <p className="mt-0.5 text-[11px] text-[#24402f]/75">{n.message}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Avatar Menu (ONLY Avatar circle permitted rounded-full) */}
            <div ref={avatarRef} className="relative">
              <button
                type="button"
                onClick={() => setAvatarOpen((v) => !v)}
                className="flex items-center gap-2 border border-[#a9873f]/45 bg-[#f6f1e4] px-2.5 py-1.5 text-xs rounded-none"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-[#24402f] text-[10px] font-semibold text-[#ede4d0]">
                    {initials}
                  </span>
                )}
                <span className="hidden sm:inline">{user.fullName}</span>
                <ChevronDown size={13} />
              </button>

              {avatarOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-56 border border-[#a9873f]/50 bg-[#ede4d0] shadow-xl rounded-none">
                  <div className="border-b border-[#24402f]/15 px-4 py-3">
                    <p className="font-semibold text-xs">{user.fullName}</p>
                    <p className="text-[11px] text-[#24402f]/70">{user.email}</p>
                  </div>
                  <div className="py-1 text-xs">
                    <Link
                      href="/taikhoan"
                      className="flex items-center gap-2 px-4 py-2 hover:bg-[#24402f]/10"
                    >
                      <User size={13} /> Hồ sơ của tôi
                    </Link>
                    <Link
                      href="/"
                      className="flex items-center gap-2 px-4 py-2 hover:bg-[#24402f]/10"
                    >
                      <ExternalLink size={13} /> Xem Website
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await logout();
                        toast.success("Đã đăng xuất khỏi khu vực quản trị.");
                        router.push("/");
                      }}
                      className="flex w-full items-center gap-2 border-t border-[#24402f]/15 px-4 py-2 text-left text-[#8f2f29] hover:bg-[#8f2f29]/10"
                    >
                      <LogOut size={13} /> Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Module Workspace */}
        <main className="flex-1 p-5 sm:p-7">
          {tab === "dashboard" && data?.metrics && (
            <AdminDashboardOverview
              metrics={data.metrics}
              orders={data.orders}
              auditLogs={data.auditLogs}
              chartMounted={chartMounted}
              onNavigateTab={(t) => setTab(t)}
            />
          )}

          {tab === "products" && (
            <AdminProductsView
              products={filteredProducts}
              categories={data?.categories ?? []}
              onReload={fetchOverview}
            />
          )}

          {tab === "categories" && (
            <AdminCategoriesView categories={data?.categories ?? []} onReload={fetchOverview} />
          )}

          {tab === "orders" && (
            <AdminOrdersView
              orders={filteredOrders}
              history={data?.orderStatusHistory ?? []}
              onReload={fetchOverview}
            />
          )}

          {tab === "shipping" && (
            <AdminShippingView
              orders={filteredOrders}
              staff={data?.staff ?? []}
              isShipperMode={user.role === "shipper"}
              onReload={fetchOverview}
            />
          )}

          {tab === "inventory" && (
            <AdminInventoryView
              products={data?.products ?? []}
              batches={data?.floralBatches ?? []}
              movements={data?.inventoryMovements ?? []}
              onReload={fetchOverview}
            />
          )}

          {tab === "vouchers" && (
            <AdminVouchersView vouchers={data?.vouchers ?? []} onReload={fetchOverview} />
          )}

          {tab === "payments" && (
            <AdminPaymentsView
              transactions={data?.paymentTransactions ?? []}
              onReload={fetchOverview}
            />
          )}

          {tab === "custom_requests" && (
            <AdminCustomRequestsView
              customRequests={data?.customRequests ?? []}
              contactMessages={data?.contactMessages ?? []}
              onReload={fetchOverview}
            />
          )}

          {tab === "customers" && (
            <AdminCustomersView
              customers={data?.customers ?? []}
              orders={data?.orders ?? []}
              onReload={fetchOverview}
            />
          )}

          {tab === "chat_sessions" && (
            <AdminChatSessionsView sessions={data?.chatSessions ?? []} onReload={fetchOverview} />
          )}

          {tab === "staff" && (
            <AdminStaffView
              staff={data?.staff ?? []}
              canModifyStaffPermissions={Boolean(data?.canModifyStaffPermissions)}
              onReload={fetchOverview}
            />
          )}

          {tab === "reviews" && (
            <AdminReviewsView reviews={data?.reviews ?? []} onReload={fetchOverview} />
          )}

          {tab === "cms" && (
            <AdminCmsView cmsContents={data?.cmsContents ?? []} onReload={fetchOverview} />
          )}

          {tab === "reports" && data?.metrics && (
            <AdminReportsView metrics={data.metrics} orders={data.orders} />
          )}

          {tab === "settings" && (
            <AdminSettingsView settings={data?.settings ?? null} onReload={fetchOverview} />
          )}

          {tab === "audit_logs" && <AdminAuditLogsView auditLogs={data?.auditLogs ?? []} />}

          {tab === "reminders" && (
            <AdminRemindersSecurityView
              reminders={data?.reminders ?? []}
              onReload={fetchOverview}
            />
          )}
        </main>
      </div>
    </div>
  );
}
