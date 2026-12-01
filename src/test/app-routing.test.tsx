import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { shopProducts, SHOP_CATEGORIES } from "@/lib/shop-catalog";
import { reminderSchema } from "@/lib/reminder-schema";

describe("Next.js App Router routes & catalog integrity", () => {
  const appDir = path.resolve(process.cwd(), "src/app");

  it("includes all preserved storefront routes and new e-commerce/admin routes", () => {
    const requiredPages = [
      "page.tsx",
      "cauchuyen/page.tsx",
      "cuahang/page.tsx",
      "cuahang/[category]/page.tsx",
      "ynghiahoa/page.tsx",
      "tinhoa/page.tsx",
      "lienhe/page.tsx",
      "thanh-toan/page.tsx",
      "chinh-sach/[slug]/page.tsx",
      "ho-tro/[slug]/page.tsx",
      "sanpham/[slug]/page.tsx",
      "dangnhap/page.tsx",
      "taikhoan/page.tsx",
      "admin/page.tsx",
    ];

    for (const rel of requiredPages) {
      expect(fs.existsSync(path.join(appDir, rel)), `Missing route ${rel}`).toBe(true);
    }
  });

  it("exposes valid product slugs and shop categories", () => {
    expect(SHOP_CATEGORIES.length).toBeGreaterThanOrEqual(5);
    expect(shopProducts.some((p) => p.id === "bo-hong-do")).toBe(true);
  });

  it("validates occasion reminders schema strictly", () => {
    expect(
      reminderSchema.safeParse({
        email: "khach@huongly.vn",
        occasion: "sinh-nhat",
        date: "2026-12-20",
      }).success,
    ).toBe(true);

    expect(
      reminderSchema.safeParse({
        email: "invalid-email",
        occasion: "sinh-nhat",
        date: "2026-12-20",
      }).success,
    ).toBe(false);
  });
});
