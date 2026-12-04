"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ShoppingBag,
  ChevronDown,
  Menu,
  X,
  User,
  Package,
  Heart,
  MessageSquareText,
  LayoutDashboard,
  LogOut,
  LogIn,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SHOP_CATEGORIES } from "@/lib/shop-catalog";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/lib/auth-context";
import { isStaffRole, ROLE_LABELS } from "@/lib/rbac";
import { BrandLockup } from "@/components/shop/BrandLogo";

const navItems = [
  { label: "Câu chuyện", to: "/cauchuyen" },
  { label: "Cửa hàng", to: "/cuahang" },
  { label: "Ý nghĩa hoa", to: "/ynghiahoa" },
  { label: "Tin hoa", to: "/tinhoa" },
  { label: "Tra vận đơn", to: "/tracuu" },
  { label: "Liên hệ", to: "/lienhe" },
] as const;

type HeaderCategory = { slug: string; name: string };

export function SiteHeader({ initialCategories }: { initialCategories?: HeaderCategory[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const { count, setOpen } = useCart();
  const { user, logout, loading } = useAuth();
  const [categories, setCategories] = useState<HeaderCategory[]>(() =>
    initialCategories && initialCategories.length > 0
      ? initialCategories
      : SHOP_CATEGORIES.map((c) => ({ slug: c.slug, name: c.name })),
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shopMenuOpen, setShopMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const shopNavRef = useRef<HTMLDivElement>(null);
  const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (initialCategories && initialCategories.length > 0) {
      setCategories(initialCategories);
    }
  }, [initialCategories]);

  // Close shop dropdown & avatar menu immediately whenever route changes, and refresh live visible categories
  useEffect(() => {
    setShopMenuOpen(false);
    setMenuOpen(false);
    setMobileOpen(false);
    let active = true;
    fetch("/api/categories", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.categories)) return;
        setCategories(
          data.categories.map((c: { slug: string; name: string }) => ({
            slug: c.slug,
            name: c.name,
          })),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (shopNavRef.current && !shopNavRef.current.contains(e.target as Node)) {
        setShopMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    };
  }, []);

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  const handleShopEnter = () => {
    if (leaveTimerRef.current) {
      clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setShopMenuOpen(true);
  };

  const handleShopLeave = () => {
    if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = setTimeout(() => {
      setShopMenuOpen(false);
    }, 150);
  };

  const initials = (user?.fullName || user?.username || "HL")
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const userIsStaff = isStaffRole(user?.role);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="bg-primary/90 px-3 py-1.5 text-center text-[11px] leading-snug text-primary-foreground sm:text-xs">
        <span>Hoa cắt mỗi sáng. Đặt trước 15 giờ, giao nội thành · 0964 851 720</span>
        {!user && (
          <span className="ml-2 inline-flex items-center border-l border-primary-foreground/30 pl-2 sm:hidden">
            <Link href="/dangnhap" className="font-medium underline underline-offset-2">
              Đăng nhập
            </Link>
          </span>
        )}
      </div>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4">
        <Link href="/" aria-label="Hương Ly — Trang chủ" className="min-w-0 shrink-0">
          <BrandLockup tone="dark" />
        </Link>
        <nav className="hidden gap-7 text-sm md:flex">
          {navItems.map((item) => {
            const active = pathname === item.to || pathname?.startsWith(`${item.to}/`);
            return item.to === "/cuahang" ? (
              <div
                key={item.to}
                ref={shopNavRef}
                data-open={shopMenuOpen ? "true" : "false"}
                className="shop-nav-group"
                onMouseEnter={handleShopEnter}
                onMouseLeave={handleShopLeave}
              >
                <Link
                  href="/cuahang"
                  onClick={() => setShopMenuOpen(false)}
                  aria-expanded={shopMenuOpen}
                  className={`flex items-center gap-1 whitespace-nowrap transition hover:text-primary ${active ? "text-primary" : ""}`}
                >
                  Cửa hàng{" "}
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-150 ${shopMenuOpen ? "rotate-180" : ""}`}
                  />
                </Link>
                <div className="shop-nav-menu" aria-label="Danh mục cửa hàng">
                  {categories.map((c) => (
                    <Link
                      key={c.slug}
                      href={`/cuahang/${c.slug}`}
                      onClick={() => setShopMenuOpen(false)}
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <Link
                key={item.to}
                href={item.to}
                className={`whitespace-nowrap transition hover:text-primary ${active ? "text-primary" : ""}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden rounded-none"
            aria-label={mobileOpen ? "Đóng danh mục" : "Mở danh mục"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X /> : <Menu />}
          </Button>

          {/* User Avatar Dropdown (circular avatar ONLY, rectangular Phố Cổ dropdown menu) */}
          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-label="Tài khoản của tôi"
                className="flex items-center gap-2 border border-border bg-card/60 px-2 py-1.5 text-xs text-foreground transition hover:border-primary/70 rounded-none"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.fullName}
                    className="h-6 w-6 rounded-full object-cover border border-primary/60"
                  />
                ) : (
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
                    {initials}
                  </span>
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">{user.fullName}</span>
                <ChevronDown size={12} className="opacity-70" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-50 mt-2 w-64 rounded-none border border-[#a9873f]/50 bg-[#ede4d0] text-[#24402f] shadow-xl"
                >
                  <div className="flex items-center gap-3 border-b border-[#24402f]/15 px-4 py-3.5">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.fullName}
                        className="h-9 w-9 shrink-0 rounded-full object-cover border border-[#a9873f]"
                      />
                    ) : (
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#24402f] text-xs font-semibold text-[#ede4d0]">
                        {initials}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg font-semibold leading-tight text-[#24402f]">
                        {user.fullName}
                      </p>
                      <p className="truncate text-[11px] text-[#24402f]/70">{user.email}</p>
                      {userIsStaff && (
                        <span className="mt-1 inline-block border border-[#a9873f]/60 bg-[#24402f] px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-[#ede4d0] rounded-none">
                          {ROLE_LABELS[user.role]}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="py-1 text-xs">
                    <Link
                      href="/taikhoan?tab=profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 transition hover:bg-[#24402f]/10"
                    >
                      <User size={14} strokeWidth={1.6} />
                      Hồ sơ của tôi
                    </Link>
                    <Link
                      href="/taikhoan?tab=orders"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 transition hover:bg-[#24402f]/10"
                    >
                      <Package size={14} strokeWidth={1.6} />
                      Đơn hàng của tôi
                    </Link>
                    <Link
                      href="/tracuu"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 transition hover:bg-[#24402f]/10"
                    >
                      <Package size={14} strokeWidth={1.6} />
                      Tra cứu vận đơn
                    </Link>
                    <Link
                      href="/taikhoan?tab=favorites"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 transition hover:bg-[#24402f]/10"
                    >
                      <Heart size={14} strokeWidth={1.6} />
                      Sản phẩm yêu thích
                    </Link>
                    <Link
                      href="/taikhoan?tab=reviews"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 transition hover:bg-[#24402f]/10"
                    >
                      <MessageSquareText size={14} strokeWidth={1.6} />
                      Đánh giá của tôi
                    </Link>

                    {userIsStaff && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="mt-1 flex items-center gap-2.5 border-t border-[#24402f]/15 bg-[#24402f]/5 px-4 py-2.5 font-medium text-[#24402f] transition hover:bg-[#24402f] hover:text-[#ede4d0]"
                      >
                        <LayoutDashboard size={14} strokeWidth={1.6} />
                        Trang Quản Trị (Admin Dashboard)
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-[#24402f]/15 py-1">
                    <button
                      type="button"
                      onClick={async () => {
                        setMenuOpen(false);
                        await logout();
                        router.push("/");
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs text-[#8f2f29] transition hover:bg-[#8f2f29]/10"
                    >
                      <LogOut size={14} strokeWidth={1.6} />
                      Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/dangnhap"
              className="flex items-center gap-1.5 whitespace-nowrap rounded-none border border-primary/60 bg-primary/10 px-3 py-2 text-xs font-medium text-foreground transition hover:bg-primary hover:text-primary-foreground"
            >
              <LogIn size={14} />
              <span>{loading ? "Đăng nhập" : "Đăng nhập"}</span>
            </Link>
          )}

          <Button
            variant="outline"
            aria-label="Giỏ hoa"
            onClick={() => setOpen(true)}
            className="relative flex items-center gap-2 rounded-none border border-border px-2 py-2 text-sm hover:bg-foreground/10 sm:px-3"
          >
            <ShoppingBag className="h-4 w-4" /> <span className="hidden sm:inline">Giỏ hoa</span>
            <span className="grid h-5 min-w-5 place-items-center rounded-none bg-accent px-1 text-xs text-accent-foreground">
              {count}
            </span>
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="shop-mobile-menu md:hidden" aria-label="Điều hướng điện thoại">
          {navItems.map((item) => (
            <div key={item.to}>
              <Link href={item.to} onClick={() => setMobileOpen(false)}>
                {item.label}
              </Link>
              {item.to === "/cuahang" && (
                <div>
                  {categories.map((c) => (
                    <Link
                      key={c.slug}
                      href={`/cuahang/${c.slug}`}
                      onClick={() => setMobileOpen(false)}
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div className="mt-2 border-t border-border/40 pt-2">
            {user ? (
              <>
                <Link href="/taikhoan" onClick={() => setMobileOpen(false)}>
                  Tài khoản ({user.fullName})
                </Link>
                {userIsStaff && (
                  <Link href="/admin" onClick={() => setMobileOpen(false)}>
                    Trang Quản Trị (Admin)
                  </Link>
                )}
              </>
            ) : (
              <Link href="/dangnhap" onClick={() => setMobileOpen(false)}>
                Đăng nhập / Đăng ký
              </Link>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
