"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  CheckCheck,
  Heart,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MapPin,
  MessageSquareText,
  Package,
  Plus,
  Printer,
  ShoppingBag,
  Star,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AddressRecord,
  CustomerNotificationRecord,
  OrderRecord,
  ProductRecord,
} from "@/db/store";
import { formatVnd, type Category, type Species } from "@/lib/data";
import { useAuth } from "@/lib/auth-context";
import { useCart } from "@/lib/cart";
import { InvoiceDocument } from "@/components/shop/InvoiceDocument";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { Button } from "@/components/ui/button";

import { isStaffRole, ROLE_LABELS } from "@/lib/rbac";

type TabKey = "profile" | "orders" | "inbox" | "favorites" | "addresses" | "reviews";

type MyReviewItem = {
  id: string;
  productId: string;
  rating: number;
  variantSummary: string;
  comment: string;
  status: string;
  createdAt: string;
};

const ORDER_STATUS_META: Record<string, { label: string; tone: string }> = {
  pending: { label: "Chờ tiệm nhận đơn", tone: "border-[#a9873f] text-[#8d6b23] bg-[#a9873f]/10" },
  confirmed: { label: "Đã xác nhận", tone: "border-[#24402f] text-[#24402f] bg-[#24402f]/10" },
  preparing: {
    label: "Đang cắm & gói hoa",
    tone: "border-[#24402f] text-[#24402f] bg-[#24402f]/15",
  },
  wrapping: {
    label: "Đang cắm & gói tay",
    tone: "border-[#24402f] text-[#24402f] bg-[#24402f]/15",
  },
  shipping: { label: "Đang giao hỏa tốc", tone: "border-[#355e45] text-[#24402f] bg-[#355e45]/15" },
  delivered: { label: "Đã giao hoàn tất", tone: "border-[#24402f] bg-[#24402f] text-[#ede4d0]" },
  completed: { label: "Đã giao hoàn tất", tone: "border-[#24402f] bg-[#24402f] text-[#ede4d0]" },
  cancelled: { label: "Đã hủy đơn", tone: "border-[#8f2f29] text-[#8f2f29] bg-[#8f2f29]/10" },
  refund_requested: {
    label: "Yêu cầu hoàn tiền",
    tone: "border-[#a9873f] text-[#8f2f29] bg-[#a9873f]/15",
  },
  refunded: { label: "Đã hoàn tiền", tone: "border-[#8f2f29] bg-[#8f2f29] text-[#ede4d0]" },
};

function AccountPortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as TabKey) || "profile";

  const { user, loading, refreshAuth, toggleFavorite, logout } = useAuth();
  const { add } = useCart();

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [notifications, setNotifications] = useState<CustomerNotificationRecord[]>([]);
  const [favorites, setFavorites] = useState<ProductRecord[]>([]);
  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [reviews, setReviews] = useState<MyReviewItem[]>([]);
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);

  // Profile form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Hà Nội");
  const [address, setAddress] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // New address state
  const [addrLabel, setAddrLabel] = useState("Nhà riêng");
  const [addrRecipient, setAddrRecipient] = useState("");
  const [addrPhone, setAddrPhone] = useState("");
  const [addrLine, setAddrLine] = useState("");
  const [addrCity, setAddrCity] = useState("Hà Nội");
  const [addingAddr, setAddingAddr] = useState(false);

  useEffect(() => {
    const paramTab = searchParams.get("tab") as TabKey | null;
    if (
      paramTab &&
      ["profile", "orders", "inbox", "favorites", "addresses", "reviews"].includes(paramTab)
    ) {
      setTab(paramTab);
    }
  }, [searchParams]);

  const loadAccountData = useCallback(async () => {
    if (!user) return;
    const [ordRes, notifRes, favRes, addrRes, revRes] = await Promise.all([
      fetch("/api/orders", { cache: "no-store" }),
      fetch("/api/account/notifications", { cache: "no-store" }),
      fetch("/api/favorites", { cache: "no-store" }),
      fetch("/api/account/addresses", { cache: "no-store" }),
      fetch("/api/reviews?mine=1", { cache: "no-store" }),
    ]);

    if (ordRes.ok) setOrders((await ordRes.json()).orders ?? []);
    if (notifRes.ok) setNotifications((await notifRes.json()).notifications ?? []);
    if (favRes.ok) setFavorites((await favRes.json()).products ?? []);
    if (addrRes.ok) setAddresses((await addrRes.json()).addresses ?? []);
    if (revRes.ok) setReviews((await revRes.json()).reviews ?? []);
  }, [user]);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setEmail(user.email);
      setPhone(user.phone ?? "");
      setCity(user.city ?? "Hà Nội");
      setAddress(user.address ?? "");
      setAvatarUrl(user.avatarUrl ?? "");
      void loadAccountData();
    }
  }, [user, loadAccountData]);

  if (loading) {
    return (
      <div className="shop-surface grid min-h-[70vh] place-items-center text-sm text-[#24402f]">
        Đang mở sổ khách hàng...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="shop-surface min-h-[72vh] px-4 py-20 text-[#24402f]">
        <div className="mx-auto max-w-lg border border-[#a9873f]/50 bg-[#e3d8c1] p-8 text-center rounded-none">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#a9873f]">
            Sổ Khách Hàng Hương Ly
          </p>
          <h1 className="mt-2 font-display text-4xl">Vui lòng đăng nhập</h1>
          <p className="mt-3 text-sm text-[#24402f]/75">
            Đăng nhập để quản lý hồ sơ, đơn hoa đang giao, danh sách yêu thích và sổ địa chỉ phố cổ.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/dangnhap?next=/taikhoan"
              className="border border-[#24402f] bg-[#24402f] px-6 py-3 text-xs uppercase tracking-widest text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
            >
              Đăng nhập ngay
            </Link>
            <Link
              href="/cuahang"
              className="border border-[#24402f]/40 px-6 py-3 text-xs uppercase tracking-widest text-[#24402f] hover:bg-[#24402f]/10 rounded-none"
            >
              Xem cửa hàng
            </Link>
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

  const isPhoneSyntheticEmail = user.email.endsWith("@phone.huongly.vn");
  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  async function handleAvatarUpload(file: File | null) {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "avatars");
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Không tải được ảnh đại diện.");
        return;
      }
      setAvatarUrl(data.url || data.localUrl || "");
      toast.success("Đã tải ảnh đại diện. Hãy bấm Lưu thay đổi hồ sơ để cập nhật.");
    } catch {
      toast.error("Lỗi kết nối khi tải ảnh lên.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleMarkNotificationsRead(notificationId?: string) {
    const res = await fetch("/api/account/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(notificationId ? { notificationId } : {}),
    });
    if (res.ok) {
      setNotifications((prev) =>
        prev.map((n) => (!notificationId || n.id === notificationId ? { ...n, isRead: true } : n)),
      );
      toast.success(notificationId ? "Đã đánh dấu đã đọc." : "Đã đánh dấu tất cả thư là đã đọc.");
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const cleanEmail = email.trim();
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone,
          city,
          address,
          avatarUrl: avatarUrl.trim() || null,
          ...(isPhoneSyntheticEmail && cleanEmail && cleanEmail !== user?.email
            ? { email: cleanEmail }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.message || "Chưa lưu được hồ sơ.");
        return;
      }
      await refreshAuth();
      toast.success("Đã cập nhật thông tin cá nhân.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu xác nhận chưa khớp.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message ?? "Chưa đổi được mật khẩu.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success(data.message ?? "Đã đổi mật khẩu thành công.");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    setAddingAddr(true);
    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: addrLabel,
          recipientName: addrRecipient,
          recipientPhone: addrPhone,
          address: addrLine,
          city: addrCity,
          isDefault: addresses.length === 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message ?? "Chưa thêm được địa chỉ.");
        return;
      }
      setAddresses((prev) => [...prev, data.address]);
      setAddrRecipient("");
      setAddrPhone("");
      setAddrLine("");
      toast.success("Đã lưu vào sổ địa chỉ.");
    } finally {
      setAddingAddr(false);
    }
  }

  async function handleDeleteAddress(id: string) {
    await fetch(`/api/account/addresses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    toast.success("Đã xóa địa chỉ.");
  }

  return (
    <div className="shop-surface min-h-screen text-[#24402f]">
      {/* Heritage Dark Banner */}
      <section className="border-b border-[#a9873f]/40 bg-[#24402f] px-4 py-10 text-[#ede4d0] sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.24em] text-[#a9873f]">
              Hương Ly · Sổ Khách Hàng Phố Cổ
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl">Tài Khoản Của Tôi</h1>
          </div>
          {isStaffRole(user.role) && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 border border-[#a9873f] bg-[#a9873f] px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-[#182c20] transition hover:bg-[#ede4d0] rounded-none"
            >
              <LayoutDashboard size={15} /> Mở Trang Quản Trị (Admin)
            </Link>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12">
        {/* Left Navigation Card (Avatar circular ONLY, panel & menu items strictly rounded-none) */}
        <aside className="lg:col-span-3">
          <div className="border border-[#a9873f]/40 bg-[#e3d8c1] p-6 rounded-none">
            <div className="flex flex-col items-center border-b border-[#a9873f]/30 pb-5 text-center">
              {avatarUrl || user.avatarUrl ? (
                <img
                  src={avatarUrl || user.avatarUrl || ""}
                  alt={user.fullName}
                  className="h-20 w-20 rounded-full border-2 border-[#a9873f] object-cover"
                />
              ) : (
                <span className="grid h-20 w-20 place-items-center rounded-full bg-[#24402f] font-display text-2xl text-[#ede4d0]">
                  {initials}
                </span>
              )}
              <h2 className="mt-3 font-display text-2xl text-[#24402f]">{user.fullName}</h2>
              <p className="text-xs text-[#24402f]/70">{user.email}</p>
              <span className="mt-2 border border-[#a9873f]/60 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-[#24402f] rounded-none">
                {ROLE_LABELS[user.role] || "Khách hàng thân thiết"}
              </span>
            </div>

            <nav className="mt-4 space-y-1 text-xs">
              {[
                { key: "profile", label: "Hồ sơ cá nhân", icon: User },
                { key: "orders", label: `Đơn hàng của tôi (${orders.length})`, icon: Package },
                {
                  key: "inbox",
                  label: `Hộp thư & Báo giá${unreadNotifs > 0 ? ` (${unreadNotifs} mới)` : ` (${notifications.length})`}`,
                  icon: Bell,
                },
                {
                  key: "favorites",
                  label: `Sản phẩm yêu thích (${favorites.length})`,
                  icon: Heart,
                },
                { key: "addresses", label: `Sổ địa chỉ (${addresses.length})`, icon: MapPin },
                {
                  key: "reviews",
                  label: `Đánh giá của tôi (${reviews.length})`,
                  icon: MessageSquareText,
                },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key as TabKey)}
                    className={`flex w-full items-center gap-2.5 border px-3.5 py-2.5 text-left transition rounded-none ${
                      active
                        ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                        : "border-transparent text-[#24402f] hover:border-[#a9873f]/40 hover:bg-[#ede4d0]"
                    }`}
                  >
                    <Icon size={15} />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.push("/");
                }}
                className="mt-3 flex w-full items-center gap-2.5 border border-[#8f2f29]/30 px-3.5 py-2.5 text-left text-[#8f2f29] transition hover:bg-[#8f2f29]/10 rounded-none"
              >
                <LogOut size={15} />
                <span>Đăng xuất</span>
              </button>
            </nav>
          </div>
        </aside>

        {/* Right Main Content */}
        <div className="space-y-6 lg:col-span-9">
          {/* Top Summary Strip */}
          <div className="grid grid-cols-3 gap-4">
            <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
              <p className="text-[10px] uppercase tracking-wider text-[#a9873f]">Đơn đã đặt</p>
              <p className="mt-1 font-display text-3xl text-[#24402f] tabular-nums">
                {orders.length}
              </p>
            </div>
            <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
              <p className="text-[10px] uppercase tracking-wider text-[#a9873f]">Hoa yêu thích</p>
              <p className="mt-1 font-display text-3xl text-[#24402f] tabular-nums">
                {favorites.length}
              </p>
            </div>
            <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
              <p className="text-[10px] uppercase tracking-wider text-[#a9873f]">Cảm nhận đã gửi</p>
              <p className="mt-1 font-display text-3xl text-[#24402f] tabular-nums">
                {reviews.length}
              </p>
            </div>
          </div>

          {tab === "profile" && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveProfile}
                className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 rounded-none"
              >
                <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-3xl">
                  Thông Tin Cá Nhân
                </h2>

                {/* Custom Avatar Upload & Initials Clear */}
                <div className="mt-5 flex flex-wrap items-center gap-4">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={fullName}
                      className="h-16 w-16 rounded-full border border-[#a9873f] object-cover"
                    />
                  ) : (
                    <span className="grid h-16 w-16 place-items-center rounded-full bg-[#24402f] font-display text-xl text-[#ede4d0]">
                      {initials}
                    </span>
                  )}
                  <div>
                    <p className="text-xs font-medium text-[#24402f]">
                      Ảnh đại diện cá nhân (hoặc giữ chữ cái đầu tên)
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#24402f] bg-[#f6f1e4] px-3 py-1.5 text-xs font-medium text-[#24402f] transition hover:bg-[#e3d8c1] rounded-none">
                        <Upload size={13} />
                        <span>{uploadingAvatar ? "Đang tải..." : "Tải ảnh đại diện"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={uploadingAvatar}
                          onChange={(e) => void handleAvatarUpload(e.target.files?.[0] ?? null)}
                          className="sr-only"
                        />
                      </label>
                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setAvatarUrl("")}
                          className="border border-[#8f2f29]/40 px-3 py-1.5 text-xs text-[#8f2f29] hover:bg-[#8f2f29]/10 rounded-none"
                        >
                          Gỡ ảnh (dùng chữ cái đầu)
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#24402f]/75">
                      Họ và tên
                    </label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="h-11 w-full border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm focus:border-[#24402f] focus:outline-none rounded-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#24402f]/75">
                      {isPhoneSyntheticEmail
                        ? "Email liên kết (có thể gắn email thật)"
                        : "Email (cố định)"}
                    </label>
                    <input
                      type="email"
                      disabled={!isPhoneSyntheticEmail}
                      value={isPhoneSyntheticEmail ? email : user.email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        isPhoneSyntheticEmail ? "Gắn email thật để nhận hóa đơn..." : undefined
                      }
                      className={`h-11 w-full border px-3 text-sm rounded-none ${
                        isPhoneSyntheticEmail
                          ? "border-[#a9873f]/65 bg-[#f6f1e4] text-[#24402f] focus:border-[#24402f] focus:outline-none"
                          : "border-[#a9873f]/30 bg-[#e3d8c1] text-[#24402f]/70"
                      }`}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#24402f]/75">
                      Số điện thoại
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="h-11 w-full border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm focus:border-[#24402f] focus:outline-none rounded-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#24402f]/75">
                      Tỉnh / Thành phố
                    </label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-11 w-full border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm focus:border-[#24402f] focus:outline-none rounded-none"
                    >
                      <option value="Hà Nội">Hà Nội</option>
                      <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
                      <option value="Đà Nẵng">Đà Nẵng</option>
                      <option value="Hải Phòng">Hải Phòng</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#24402f]/75">
                      Địa chỉ mặc định
                    </label>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Số nhà, phố, quận..."
                      className="h-11 w-full border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm focus:border-[#24402f] focus:outline-none rounded-none"
                    />
                  </div>
                </div>

                <div className="mt-5 flex justify-end">
                  <Button
                    type="submit"
                    disabled={savingProfile}
                    className="h-10 bg-[#24402f] px-6 text-xs uppercase tracking-wider text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                  >
                    {savingProfile ? "Đang lưu..." : "Lưu thay đổi hồ sơ"}
                  </Button>
                </div>
              </form>

              <form
                onSubmit={handleChangePassword}
                className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 rounded-none"
              >
                <h2 className="flex items-center gap-2 border-b border-[#a9873f]/30 pb-3 font-display text-3xl">
                  <KeyRound size={20} className="text-[#a9873f]" /> Đổi Mật Khẩu Bảo Mật
                </h2>
                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#24402f]/75">
                      Mật khẩu hiện tại
                    </label>
                    <input
                      required
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="h-11 w-full border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm focus:outline-none rounded-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#24402f]/75">
                      Mật khẩu mới
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-11 w-full border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm focus:outline-none rounded-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#24402f]/75">
                      Xác nhận mật khẩu mới
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-11 w-full border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm focus:outline-none rounded-none"
                    />
                  </div>
                </div>
                <div className="mt-5 flex justify-end">
                  <Button
                    type="submit"
                    disabled={savingPassword}
                    className="h-10 bg-[#24402f] px-6 text-xs uppercase tracking-wider text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                  >
                    {savingPassword ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                  </Button>
                </div>
              </form>
            </div>
          )}

          {tab === "orders" && (
            <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 rounded-none">
              <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-3xl">
                Đơn Hàng Của Tôi
              </h2>
              {orders.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#24402f]/70">
                  <p>Bạn chưa có đơn hoa nào tại Hương Ly.</p>
                  <Link href="/cuahang" className="mt-3 inline-block underline">
                    Khám phá hoa tươi hôm nay
                  </Link>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {orders.map((order) => {
                    const meta = ORDER_STATUS_META[order.status] ?? ORDER_STATUS_META["pending"]!;
                    return (
                      <article
                        key={order.id}
                        className="border border-[#a9873f]/35 bg-[#e3d8c1]/55 p-5 rounded-none"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#a9873f]/25 pb-3">
                          <div className="text-xs">
                            <span className="font-semibold text-[#24402f]">
                              Mã đơn {order.orderCode}
                            </span>
                            <span className="mx-2 text-[#24402f]/40">|</span>
                            <span className="text-[#24402f]/75">
                              Giao ngày {order.deliveryDate} ({order.deliverySlot})
                            </span>
                          </div>
                          <span
                            className={`border px-2.5 py-1 text-[11px] font-medium rounded-none ${meta.tone}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="mt-4 space-y-3">
                          {order.items.map((item, idx) => (
                            <div key={idx} className="flex items-center gap-3.5">
                              <img
                                src={item.productImage}
                                alt={item.productName}
                                className="h-14 w-14 border border-[#a9873f]/35 bg-[#ede4d0] object-contain p-1 rounded-none"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="font-display text-xl text-[#24402f]">
                                  {item.productName}
                                </p>
                                <p className="text-xs text-[#24402f]/70">
                                  {item.variantLabel || "Tiêu chuẩn"} × {item.quantity}
                                </p>
                              </div>
                              <p className="text-sm font-medium tabular-nums">
                                {formatVnd(item.unitPrice * item.quantity)}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#a9873f]/25 pt-3 text-xs">
                          <div className="text-[#24402f]/75">
                            Người nhận: <strong>{order.recipientName}</strong> ·{" "}
                            {order.deliveryAddress}
                            {order.cardMessage && (
                              <span className="block italic text-[#24402f]/70">
                                Thiệp: “{order.cardMessage}”
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <div className="text-right">
                              <span className="text-[#24402f]/65">Tổng thanh toán: </span>
                              <strong className="font-display text-2xl text-[#24402f] tabular-nums">
                                {formatVnd(order.totalAmount)}
                              </strong>
                            </div>
                            <Link
                              href={`/tracuu/${encodeURIComponent(order.orderCode)}`}
                              className="inline-flex items-center gap-1.5 border border-[#a9873f] bg-[#ede4d0] px-3 py-1.5 text-[11px] font-medium text-[#24402f] transition hover:bg-[#a9873f] hover:text-[#182c20] rounded-none"
                            >
                              <MapPin size={13} /> Xem hành trình →
                            </Link>
                            <button
                              type="button"
                              onClick={() => setInvoiceOrder(order)}
                              className="inline-flex items-center gap-1.5 border border-[#24402f] bg-[#f6f1e4] px-3 py-1.5 text-[11px] font-medium text-[#24402f] transition hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                            >
                              <Printer size={13} /> Xem / In Hóa Đơn A4
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "inbox" && (
            <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 rounded-none">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#a9873f]/30 pb-3">
                <h2 className="font-display text-3xl">Hộp Thư &amp; Báo Giá</h2>
                {unreadNotifs > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkNotificationsRead()}
                    className="inline-flex items-center gap-1.5 border border-[#24402f] px-3 py-1.5 text-xs text-[#24402f] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                  >
                    <CheckCheck size={14} /> Đánh dấu tất cả đã đọc
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#24402f]/70">
                  Hộp thư hiện chưa có thông báo đơn hoa hay báo giá đặt riêng nào.
                </p>
              ) : (
                <div className="mt-5 space-y-3">
                  {notifications.map((n) => (
                    <article
                      key={n.id}
                      className={`border p-4 rounded-none ${
                        n.isRead
                          ? "border-[#a9873f]/30 bg-[#e3d8c1]/40"
                          : "border-[#24402f] bg-[#f6f1e4]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="border border-[#a9873f]/60 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#24402f] rounded-none">
                            {n.type === "custom_quote"
                              ? "Báo giá thiết kế"
                              : n.type === "order_update"
                                ? "Cập nhật đơn hoa"
                                : "Ưu đãi Hương Ly"}
                          </span>
                          {!n.isRead && (
                            <span className="bg-[#8f2f29] px-1.5 py-0.5 text-[10px] font-medium text-[#ede4d0] rounded-none">
                              Mới
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-[#24402f]/65 tabular-nums">
                          {new Date(n.createdAt).toLocaleString("vi-VN")}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-2xl text-[#24402f]">{n.title}</h3>
                      <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#24402f]/85">
                        {n.message}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        {n.linkUrl && (
                          <Link
                            href={n.linkUrl}
                            className="text-xs font-medium underline underline-offset-4 hover:text-[#a9873f]"
                          >
                            Xem chi tiết →
                          </Link>
                        )}
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => void handleMarkNotificationsRead(n.id)}
                            className="text-xs text-[#24402f]/75 underline underline-offset-4 hover:text-[#24402f]"
                          >
                            Đánh dấu đã đọc
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "favorites" && (
            <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 rounded-none">
              <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-3xl">
                Bó Hoa & Cành Hoa Yêu Thích
              </h2>
              {favorites.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#24402f]/70">
                  Danh sách yêu thích đang trống. Hãy nhấn biểu tượng trái tim trên mẫu hoa bạn ưng
                  ý.
                </p>
              ) : (
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {favorites.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col border border-[#a9873f]/35 bg-[#e3d8c1]/65 p-3.5 rounded-none"
                    >
                      <Link
                        href={`/sanpham/${p.slug}`}
                        className="aspect-square overflow-hidden border border-[#a9873f]/25 bg-[#ede4d0] p-3 rounded-none"
                      >
                        <img src={p.image} alt={p.name} className="h-full w-full object-contain" />
                      </Link>
                      <p className="mt-3 text-[10px] uppercase text-[#a9873f]">{p.categoryName}</p>
                      <Link
                        href={`/sanpham/${p.slug}`}
                        className="font-display text-2xl hover:underline"
                      >
                        {p.name}
                      </Link>
                      <p className="mt-1 text-sm font-medium tabular-nums">{formatVnd(p.price)}</p>
                      <div className="mt-auto flex gap-2 pt-3">
                        <Button
                          type="button"
                          onClick={() =>
                            add(
                              {
                                id: p.id,
                                name: p.name,
                                price: p.price,
                                category: p.categoryName as Category,
                                species: p.species as Species[],
                                image: p.image,
                                desc: p.desc,
                              },
                              1,
                            )
                          }
                          className="h-9 flex-1 bg-[#24402f] text-xs text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                        >
                          <ShoppingBag size={13} className="mr-1.5" /> Thêm vào giỏ
                        </Button>
                        <button
                          type="button"
                          aria-label="Bỏ yêu thích"
                          onClick={async () => {
                            await toggleFavorite(p.id);
                            setFavorites((prev) => prev.filter((item) => item.id !== p.id));
                          }}
                          className="grid h-9 w-9 place-items-center border border-[#8f2f29]/40 text-[#8f2f29] hover:bg-[#8f2f29]/10 rounded-none"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "addresses" && (
            <div className="space-y-6">
              <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 rounded-none">
                <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-3xl">
                  Sổ Địa Chỉ Giao Hoa
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="flex items-start justify-between gap-3 border border-[#a9873f]/40 bg-[#e3d8c1]/65 p-4 rounded-none"
                    >
                      <div className="text-xs space-y-1">
                        <span className="inline-block border border-[#24402f]/40 px-2 py-0.5 text-[10px] uppercase tracking-wider rounded-none">
                          {addr.label}
                        </span>
                        <p className="pt-1 text-sm font-semibold text-[#24402f]">
                          {addr.recipientName} · {addr.recipientPhone}
                        </p>
                        <p className="text-[#24402f]/80">
                          {addr.address}, {addr.city}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="Xóa địa chỉ"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="p-1.5 text-[#8f2f29] hover:bg-[#8f2f29]/10 rounded-none"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleAddAddress}
                className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 rounded-none"
              >
                <h3 className="flex items-center gap-2 font-display text-2xl">
                  <Plus size={18} className="text-[#a9873f]" /> Thêm Địa Chỉ Mới
                </h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <input
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Nhãn (VD: Nhà riêng, Văn phòng...)"
                    className="h-11 border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm rounded-none"
                  />
                  <input
                    required
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    placeholder="Thành phố"
                    className="h-11 border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm rounded-none"
                  />
                  <input
                    required
                    value={addrRecipient}
                    onChange={(e) => setAddrRecipient(e.target.value)}
                    placeholder="Tên người nhận hoa"
                    className="h-11 border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm rounded-none"
                  />
                  <input
                    required
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    placeholder="Số điện thoại người nhận"
                    className="h-11 border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm rounded-none"
                  />
                  <input
                    required
                    value={addrLine}
                    onChange={(e) => setAddrLine(e.target.value)}
                    placeholder="Địa chỉ chi tiết (số nhà, tên phố, phường/quận)"
                    className="h-11 border border-[#a9873f]/45 bg-[#f6f1e4] px-3 text-sm sm:col-span-2 rounded-none"
                  />
                </div>
                <div className="mt-4 flex justify-end">
                  <Button
                    type="submit"
                    disabled={addingAddr}
                    className="h-10 bg-[#24402f] px-5 text-xs uppercase tracking-wider text-[#ede4d0] hover:bg-[#1a3023] rounded-none"
                  >
                    {addingAddr ? "Đang lưu..." : "Lưu địa chỉ"}
                  </Button>
                </div>
              </form>
            </div>
          )}

          {tab === "reviews" && (
            <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 rounded-none">
              <h2 className="border-b border-[#a9873f]/30 pb-3 font-display text-3xl">
                Nhật Ký Đánh Giá Của Tôi
              </h2>
              {reviews.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#24402f]/70">
                  Bạn chưa gửi nhận xét nào. Hãy mở một mẫu hoa để chia sẻ cảm nhận cùng tiệm.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[#a9873f]/25">
                  {reviews.map((rev) => (
                    <article key={rev.id} className="py-4 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href={`/sanpham/${rev.productId}`}
                          className="font-display text-2xl text-[#24402f] hover:underline"
                        >
                          Mẫu hoa: {rev.productId}
                        </Link>
                        <span className="text-xs text-[#24402f]/65 tabular-nums">
                          {new Date(rev.createdAt).toLocaleDateString("vi-VN")}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs text-[#a9873f]">
                        <span className="flex">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              size={12}
                              fill={i < rev.rating ? "currentColor" : "none"}
                            />
                          ))}
                        </span>
                        <span className="text-[#24402f]/65">Phân loại: {rev.variantSummary}</span>
                      </div>
                      <p className="mt-2 text-[#24402f]/90">{rev.comment}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {invoiceOrder && (
        <InvoiceDocument order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <>
      <main>
        <Suspense
          fallback={
            <div className="shop-surface grid min-h-[70vh] place-items-center text-sm text-[#24402f]">
              Đang tải thông tin tài khoản...
            </div>
          }
        >
          <AccountPortalContent />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
