"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { RoleName } from "@/lib/rbac";

export type AuthUser = {
  id: string;
  role: RoleName;
  username: string;
  email: string;
  phone: string | null;
  fullName: string;
  avatarUrl: string | null;
  city: string | null;
  address: string | null;
  authProvider: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  favoriteIds: string[];
  refreshAuth: () => Promise<void>;
  toggleFavorite: (productId: string) => Promise<boolean>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) {
        setUser(null);
        setFavoriteIds([]);
        return;
      }
      const data = await res.json();
      setUser(data.user ?? null);
      if (data.user) {
        const favRes = await fetch("/api/favorites", { cache: "no-store" });
        if (favRes.ok) {
          const favData = await favRes.json();
          setFavoriteIds(Array.isArray(favData.ids) ? favData.ids : []);
        }
      } else {
        setFavoriteIds([]);
      }
    } catch {
      setUser(null);
      setFavoriteIds([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const toggleFavorite = useCallback(
    async (productId: string) => {
      if (!user) {
        toast.info("Vui lòng đăng nhập để lưu bó hoa yêu thích.");
        return false;
      }
      const baseId = productId.split("::")[0]!;
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: baseId }),
      });
      if (!res.ok) {
        toast.error("Chưa lưu được mục yêu thích.");
        return false;
      }
      const data = await res.json();
      setFavoriteIds(Array.isArray(data.ids) ? data.ids : []);
      toast.success(
        data.favorited ? "Đã thêm vào danh sách yêu thích" : "Đã bỏ khỏi danh sách yêu thích",
      );
      return Boolean(data.favorited);
    },
    [user],
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setFavoriteIds([]);
    toast.success("Đã đăng xuất khỏi tài khoản.");
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, favoriteIds, refreshAuth, toggleFavorite, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải nằm trong AuthProvider");
  return ctx;
}
