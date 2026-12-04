import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../styles.css";
import { AuthProvider } from "@/lib/auth-context";
import { CartProvider } from "@/lib/cart";
import { SiteHeader } from "@/components/shop/SiteHeader";
import { CartSheet } from "@/components/shop/CartSheet";
import { FloatingChatWidget } from "@/components/shop/FloatingChatWidget";
import { Toaster } from "@/components/ui/sonner";
import { listCategories } from "@/db/store";
import { SHOP_CATEGORIES } from "@/lib/shop-catalog";

export const metadata: Metadata = {
  title: "Hương Ly — Hoa tươi cắt mỗi sáng, Hà Nội",
  description:
    "Tiệm hoa Hương Ly: hoa bó, lẵng hoa, hoa cưới, hoa cành lẻ gói tay mỗi sáng. Giao trong ngày nội thành Hà Nội. Hotline 0964 851 720.",
  openGraph: {
    type: "website",
    title: "Hương Ly — Hoa tươi cắt mỗi sáng",
    description: "Hoa tươi từ vườn, gói tay cho người mình thương. Giao trong ngày tại Hà Nội.",
  },
  twitter: {
    card: "summary_large_image",
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", type: "image/x-icon" },
    ],
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  let headerCategories: { slug: string; name: string }[] = SHOP_CATEGORIES.map((c) => ({
    slug: c.slug,
    name: c.name,
  }));
  try {
    const liveCats = await listCategories(false);
    if (liveCats.length > 0) {
      headerCategories = liveCats.map((c) => ({ slug: c.slug, name: c.name }));
    }
  } catch {
    // Keep fallback categories if DB is temporarily unreachable
  }

  return (
    <html lang="vi" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Dancing+Script:wght@500&display=swap&subset=vietnamese"
        />
      </head>
      <body>
        <AuthProvider>
          <CartProvider>
            <SiteHeader initialCategories={headerCategories} />
            {children}
            <CartSheet />
            <FloatingChatWidget />
            <Toaster />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
