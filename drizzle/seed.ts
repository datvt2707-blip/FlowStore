import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";
import { products as coreProducts, isFeatured, preorderIds, streets } from "../src/lib/data";
import { SHOP_CATEGORIES, shopProducts } from "../src/lib/shop-catalog";
import {
  buildFloralSpecs,
  buildProductGallery,
  defaultSeedReviews,
} from "../src/lib/product-details";
import { DEFAULT_TINHOA_SEEDS } from "../src/lib/tinhoa-defaults";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = val;
  }
}

async function main() {
  loadEnvLocal();
  const url = process.env["DATABASE_URL"]?.trim();
  if (!url) {
    console.error("Missing DATABASE_URL in .env. Please add your Supabase PostgreSQL URI first.");
    process.exit(1);
  }

  const isLocal =
    url.includes("localhost") || url.includes("127.0.0.1") || url.includes("sslmode=disable");
  const pool = new Pool({
    connectionString: url,
    max: 1,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
  });
  const db = drizzle(pool, { schema });

  console.log("Seeding Hương Ly — Tiệm Hoa Phố Cổ (18-Module Enterprise Schema)...");

  // 1. Seed 7 RBAC Roles
  await db
    .insert(schema.roles)
    .values([
      { name: "super_admin", description: "Super Admin — Chủ sáng lập toàn quyền RBAC" },
      { name: "admin", description: "Admin — Quản trị viên vận hành" },
      { name: "manager", description: "Manager — Quản lý cửa hàng & điều phối" },
      { name: "sales", description: "Sales — Nhân viên tư vấn & đơn hàng" },
      { name: "warehouse", description: "Warehouse — Thủ kho hoa tươi & vật tư" },
      { name: "shipper", description: "Shipper — Giao hoa hỏa tốc nội thành" },
      { name: "customer", description: "Khách hàng thân thiết" },
    ])
    .onConflictDoNothing();

  const allRoles = await db.select().from(schema.roles);
  const roleId = (name: string) => allRoles.find((r) => r.name === name)!.id;

  // 2. Seed Super Admin, Staff Roster & Sample Customer
  const adminHash = await bcrypt.hash("HuongLy@2026", 10);
  const customerHash = await bcrypt.hash("HoaPhoCo@2026", 10);

  const superAdminId = "00000000-0000-4000-8000-000000000001";
  const customerId = "00000000-0000-4000-8000-000000000002";
  const managerId = "00000000-0000-4000-8000-000000000010";
  const salesId = "00000000-0000-4000-8000-000000000011";
  const warehouseId = "00000000-0000-4000-8000-000000000012";
  const shipperId = "00000000-0000-4000-8000-000000000013";

  await db
    .insert(schema.users)
    .values([
      {
        id: superAdminId,
        roleId: roleId("super_admin"),
        username: "admin",
        email: "admin@huongly.vn",
        phone: "0964851720",
        fullName: "Hương Ly · Chủ Sáng Lập",
        passwordHash: adminHash,
        avatarUrl: streets[0]!.src,
        city: "Hà Nội",
        address: "17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội",
        authProvider: "credentials",
        loyaltyTier: "VIP Phố Cổ",
      },
      {
        id: managerId,
        roleId: roleId("manager"),
        username: "quanly",
        email: "quanly@huongly.vn",
        phone: "0964851721",
        fullName: "Phạm Thu Hà · Quản Lý",
        passwordHash: adminHash,
        avatarUrl: streets[1]!.src,
        city: "Hà Nội",
        address: "17 phố Ngũ Nhạc, Hoàng Mai, Hà Nội",
        authProvider: "credentials",
        loyaltyTier: "Nội bộ",
      },
      {
        id: salesId,
        roleId: roleId("sales"),
        username: "banhang",
        email: "banhang@huongly.vn",
        phone: "0964851722",
        fullName: "Lê Ngọc Mai · Tư Vấn",
        passwordHash: adminHash,
        avatarUrl: streets[2]!.src,
        city: "Hà Nội",
        address: "Hoàn Kiếm, Hà Nội",
        authProvider: "credentials",
        loyaltyTier: "Nội bộ",
      },
      {
        id: warehouseId,
        roleId: roleId("warehouse"),
        username: "khohoa",
        email: "khohoa@huongly.vn",
        phone: "0964851723",
        fullName: "Trần Minh Tuấn · Thủ Kho Hoa",
        passwordHash: adminHash,
        avatarUrl: streets[3]!.src,
        city: "Hà Nội",
        address: "Tây Hồ, Hà Nội",
        authProvider: "credentials",
        loyaltyTier: "Nội bộ",
      },
      {
        id: shipperId,
        roleId: roleId("shipper"),
        username: "giaohoa",
        email: "giaohoa@huongly.vn",
        phone: "0964851724",
        fullName: "Nguyễn Văn Hùng · Giao Hoa Hỏa Tốc",
        passwordHash: adminHash,
        avatarUrl: streets[0]!.src,
        city: "Hà Nội",
        address: "Hai Bà Trưng, Hà Nội",
        authProvider: "credentials",
        loyaltyTier: "Nội bộ",
      },
      {
        id: customerId,
        roleId: roleId("customer"),
        username: "minhhang",
        email: "khach@huongly.vn",
        phone: "0912345678",
        fullName: "Nguyễn Minh Hằng",
        passwordHash: customerHash,
        avatarUrl: streets[3]!.src,
        city: "Hà Nội",
        address: "24 Hàng Bạc, Hoàn Kiếm, Hà Nội",
        authProvider: "credentials",
        loyaltyTier: "VIP Phố Cổ",
      },
    ])
    .onConflictDoNothing();

  // 3. Seed Categories
  for (let i = 0; i < SHOP_CATEGORIES.length; i++) {
    const c = SHOP_CATEGORIES[i]!;
    await db
      .insert(schema.categories)
      .values({
        slug: c.slug,
        name: c.name,
        label: c.label,
        intro: c.intro,
        image: streets[i % streets.length]!.src,
        metaTitle: `${c.name} — Hương Ly Phố Cổ`,
        metaDescription: c.intro,
        isVisible: true,
        popout: c.popout,
        sortOrder: i + 1,
      })
      .onConflictDoNothing();
  }

  const dbCats = await db.select().from(schema.categories);

  // 4. Seed Products & Variants
  for (let idx = 0; idx < shopProducts.length; idx++) {
    const p = shopProducts[idx]!;
    const cat = dbCats.find((c) => c.slug === p.shop)!;
    const specs = buildFloralSpecs(p);
    const gallery = buildProductGallery(p)
      .filter((g) => g.kind === "image")
      .map((g) => g.url);
    const videoUrl = buildProductGallery(p).find((g) => g.kind === "video")?.url ?? null;
    const soldCount = 24 + ((idx * 17) % 140);

    await db
      .insert(schema.products)
      .values({
        id: p.id,
        sku: `HL-${String(idx + 1).padStart(3, "0")}`,
        slug: p.id,
        categoryId: cat.id,
        name: p.name,
        costPrice: Math.round((p.price * 0.56) / 1000) * 1000,
        price: p.price,
        originalPrice: p.price >= 500000 ? Math.round((p.price * 1.12) / 10000) * 10000 : null,
        stock: idx % 7 === 0 ? 3 : 18 + (idx % 12),
        soldCount,
        species: p.species,
        colors: p.attrs["color"] ?? [],
        sizes: ["Tiêu chuẩn", "Cỡ lớn"],
        attrs: p.attrs,
        image: p.image,
        thumb: p.thumb ?? null,
        gallery,
        videoUrl,
        tag: p.tag ?? null,
        desc: p.desc,
        story: `Được chọn lọc từ sương sớm chợ hoa đầu mối và vườn hoa Đà Lạt – Nhật Tân, ${p.name} giữ trọn nét thanh tao của tiệm hoa phố cổ số 17 Ngũ Nhạc.`,
        careNote:
          "Cắt gốc xéo 2cm trước khi cắm bình nước sạch, pha gói dưỡng hoa Chrysal tặng kèm.",
        origin: specs.origin,
        scentProfile: specs.scentProfile,
        freshnessDays: specs.freshnessDays,
        dimensions: specs.dimensions,
        isVisible: true,
        isFeatured: isFeatured(p),
        isBestseller: soldCount >= 110,
        isPreorder: preorderIds.includes(p.id),
      })
      .onConflictDoNothing();

    if ((p.variants ?? []).length > 0) {
      const existingVariants = await db
        .select({ id: schema.productVariants.id })
        .from(schema.productVariants)
        .where(eq(schema.productVariants.productId, p.id))
        .limit(1);
      if (existingVariants.length === 0) {
        for (const v of p.variants ?? []) {
          await db.insert(schema.productVariants).values({
            productId: p.id,
            groupName: "Quy cách cành Ly",
            variantKey: v.id,
            label: v.label,
            surcharge: v.surcharge,
            stock: 15,
          });
        }
      }
    }
  }

  // 5. Seed Perishable Floral Batches & Vouchers
  await db
    .insert(schema.floralBatches)
    .values([
      {
        batchCode: "DL-2611-HONGDO",
        supplierName: "Vườn Hoa Langbiang Đà Lạt",
        flowerType: "Hoa hồng đỏ Ecuador & Hồng Ohara",
        importedQty: 240,
        remainingQty: 148,
        spoilageQty: 6,
        unitCost: 14000,
        expiresAt: new Date(Date.now() + 30 * 3600000),
        notes: "Lô hồng sương sớm cấp lạnh chuẩn A+.",
      },
      {
        batchCode: "ML-2611-LYKEP",
        supplierName: "HTX Hoa Tươi Mê Linh",
        flowerType: "Hoa Ly Kép Trắng & Cúc Tana",
        importedQty: 180,
        remainingQty: 112,
        spoilageQty: 2,
        unitCost: 22000,
        expiresAt: new Date(Date.now() + 96 * 3600000),
        notes: "Cành ly 5 tai đều đẹp.",
      },
    ])
    .onConflictDoNothing();

  await db
    .insert(schema.vouchers)
    .values([
      {
        code: "PHOCO10",
        discountType: "percent",
        discountValue: 10,
        minOrderAmount: 500000,
        maxDiscountAmount: 200000,
        usageLimit: 200,
        perCustomerLimit: 2,
        usedCount: 14,
        categoryScope: "all",
        endsAt: new Date(Date.now() + 60 * 86400000),
        isActive: true,
      },
      {
        code: "HUONGLY50K",
        discountType: "fixed",
        discountValue: 50000,
        minOrderAmount: 350000,
        maxDiscountAmount: 50000,
        usageLimit: 100,
        perCustomerLimit: 1,
        usedCount: 9,
        categoryScope: "all",
        endsAt: new Date(Date.now() + 45 * 86400000),
        isActive: true,
      },
    ])
    .onConflictDoNothing();

  // 6. Seed Site Settings, CMS & Audit Log
  await db
    .insert(schema.siteSettings)
    .values({
      id: 1,
      shopName: "Hương Ly · Tiệm Hoa Phố Cổ",
      hotline: "0964 851 720",
      address: "17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội",
      email: "lienhe@huongly.vn",
      workingHours: "7h00 – 21h00, mỗi ngày",
      shippingFee: 30000,
      freeShippingThreshold: 1500000,
      bankName: "MB Bank (Ngân hàng Quân Đội)",
      bankAccountNo: "0964851720",
      bankAccountName: "TIEM HOA HUONG LY",
    })
    .onConflictDoNothing();

  await db
    .insert(schema.cmsContents)
    .values([
      {
        key: "home-seasonal-banner",
        sectionType: "banner",
        title: "Mùa Thu Phố Cổ · Cúc Họa Mi & Hồng Nhung",
        subtitle: "Hoa cắt sương sớm từ Nhật Tân & Đà Lạt, giao hỏa tốc nội thành 2 giờ.",
        body: "Bộ sưu tập hoa theo mùa được tuyển lựa kỹ càng bởi nghệ nhân Hương Ly tại số 17 Ngũ Nhạc.",
        imageUrl: streets[0]!.src,
        seoTitle: "Hương Ly — Tiệm Hoa Tươi Phố Cổ Hà Nội",
        seoDescription: "Hoa bó nghệ thuật, lẵng hoa khai trương và hoa cưới Hà Nội.",
        isPublished: true,
      },
      {
        key: "mua-sen-bach-diep-ha-noi",
        sectionType: "news",
        title: "Mùa sen bách diệp Tây Hồ và thú chơi hoa ướp trà",
        subtitle:
          "Những bó sen trăm cánh cắt lúc 4 giờ sáng từ đầm Quảng An mang hương thanh khiết phố cổ.",
        body: "Giữa tháng Năm đến cuối tháng Bảy âm lịch, sen bách diệp Hồ Tây nở rộ từng lớp cánh hồng phấn dày dặn. Tại Hương Ly, thợ hoa luôn tuốt nhẹ lớp lá già bên ngoài, cắt xéo gốc dưới nước sạch và gói bằng lá sen tươi buộc dây cói mộc để giữ trọn hương thơm suốt nhiều ngày.",
        imageUrl: streets[2]!.src,
        seoTitle: "Mùa sen bách diệp Tây Hồ — Nhật ký Hương Ly",
        seoDescription: "Cách chọn sen bách diệp tươi lâu và nghệ thuật gói sen giấy mộc Hà Nội.",
        isPublished: true,
      },
      ...DEFAULT_TINHOA_SEEDS.map((item) => ({
        key: item.key,
        sectionType: "news" as const,
        title: item.title,
        subtitle: item.subtitle,
        body: item.body,
        imageUrl: item.imageUrl || null,
        seoTitle: `${item.title} — Tin hoa Hương Ly`,
        seoDescription: item.subtitle,
        isPublished: true,
      })),
    ])
    .onConflictDoNothing();

  const existingLogs = await db.select({ id: schema.auditLogs.id }).from(schema.auditLogs).limit(1);
  if (existingLogs.length === 0) {
    await db.insert(schema.auditLogs).values({
      actorId: superAdminId,
      actorName: "Hương Ly · Chủ Sáng Lập",
      actorRole: "super_admin",
      action: "SEED_DATABASE",
      module: "settings",
      targetId: "site-settings-1",
      afterData: { hotline: "0964 851 720" },
      ipAddress: "127.0.0.1",
    });
  }

  // 7. Seed Favorites, Reviews, Sample Order, Custom Request & Reminders
  await db
    .insert(schema.userFavorites)
    .values([
      { userId: customerId, productId: "bo-hong-do" },
      { userId: customerId, productId: "bo-tulip-toi-gian" },
    ])
    .onConflictDoNothing();

  const existingReviews = await db.select({ id: schema.reviews.id }).from(schema.reviews).limit(1);
  if (existingReviews.length === 0) {
    for (const r of defaultSeedReviews) {
      await db.insert(schema.reviews).values({
        productId: r.productId,
        userId: customerId,
        authorName: r.authorName,
        authorAvatar: r.authorAvatar,
        rating: r.rating,
        variantSummary: r.variantSummary,
        comment: r.comment,
        media: r.media,
        helpfulCount: r.helpfulCount,
        status: "approved",
      });
    }
  }

  const [ord] = await db
    .insert(schema.orders)
    .values({
      orderCode: "HL261101",
      userId: customerId,
      customerName: "Nguyễn Minh Hằng",
      customerPhone: "0912345678",
      customerEmail: "khach@huongly.vn",
      recipientName: "Nguyễn Minh Hằng",
      recipientPhone: "0912345678",
      deliveryAddress: "24 Hàng Bạc, Hoàn Kiếm, Hà Nội",
      deliveryDate: "2026-11-20",
      deliverySlot: "8h – 11h",
      deliveryType: "hỏa tốc",
      cardMessage: "Chúc mẹ một buổi sáng bình an.",
      orderNotes: "Chọn nụ hồng hé vừa phải, gói giấy báo xưa buộc dây gai mộc.",
      wrappingPaper: "Giấy báo xưa Hà Nội",
      paymentMethod: "payos",
      paymentStatus: "paid",
      status: "delivered",
      shipperId,
      shipperName: "Nguyễn Văn Hùng · Giao Hoa Hỏa Tốc",
      trackingCode: "HL-HN-8801",
      subtotal: 650000,
      shippingFee: 30000,
      discountAmount: 0,
      totalAmount: 680000,
    })
    .onConflictDoNothing()
    .returning();

  if (ord) {
    const rose = coreProducts.find((p) => p.id === "bo-hong-do")!;
    await db.insert(schema.orderItems).values({
      orderId: ord.id,
      productId: "bo-hong-do",
      productName: rose.name,
      variantLabel: "Tiêu chuẩn · Giấy báo xưa Hà Nội",
      unitPrice: rose.price,
      quantity: 1,
      productImage: rose.image,
    });
    await db.insert(schema.orderStatusHistory).values({
      orderId: ord.id,
      fromStatus: "pending",
      toStatus: "delivered",
      changedById: superAdminId,
      changedByName: "Hương Ly · Chủ Sáng Lập",
      note: "Đã giao hoa tận tay khách hàng tại phố Hàng Bạc.",
    });
    await db.insert(schema.paymentTransactions).values({
      orderId: ord.id,
      orderCode: ord.orderCode,
      transactionRef: "PAYOS-261101-8892",
      provider: "payos",
      method: "payos",
      amount: ord.totalAmount,
      status: "paid",
      verifiedBy: "Hương Ly · Chủ Sáng Lập",
      note: "Thanh toán qua PayOS thành công.",
    });
  }

  const existingCustomReq = await db
    .select({ id: schema.customRequests.id })
    .from(schema.customRequests)
    .where(eq(schema.customRequests.customerPhone, "0913887766"))
    .limit(1);

  if (existingCustomReq.length === 0) {
    await db.insert(schema.customRequests).values({
      customerName: "Đoàn Thanh Tú",
      customerPhone: "0913887766",
      customerEmail: "thanhtu@example.vn",
      budget: 2200000,
      colorPalette: "Trắng kem, Vàng bơ & Xanh lá bạc",
      preferredFlowers: "Hoa cưới Mẫu đơn trắng + Hồng David Austin",
      description:
        "Đặt bó hoa cầm tay cô dâu phong cách cổ điển phố cổ cho lễ ăn hỏi sáng thứ 7 tại phố Hàng Đào.",
      referenceImages: [streets[1]!.src],
      quotedPrice: 2150000,
      status: "quoted",
      adminNote: "Đã báo giá 2.150.000đ kèm cài áo chú rể miễn phí.",
    });
  }

  await db
    .insert(schema.occasionReminders)
    .values([
      { email: "khach@huongly.vn", occasion: "ky-niem", eventDate: "2026-12-14" },
      { email: "quocbao@example.vn", occasion: "sinh-nhat", eventDate: "2026-12-20" },
    ])
    .onConflictDoNothing();

  await db
    .insert(schema.chatSessions)
    .values([
      {
        channel: "zalo_cach_1",
        externalUserId: "zalo-demo-0912345678",
        customerName: "Nguyễn Minh Hằng",
        customerPhone: "0912345678",
        botMode: "AUTO",
        recentMessages: [
          {
            role: "user",
            text: "Shop ơi bó Hồng Đỏ Classic hôm nay còn không, giá bao nhiêu?",
            at: new Date(Date.now() - 3600000).toISOString(),
          },
          {
            role: "bot",
            text: "Dạ Bó Hồng Đỏ Classic hiện đang sẵn hoa cắt sáng nay, giá 650.000đ kèm thiệp sáp ong và giao hỏa tốc 2h nội thành ạ.",
            at: new Date(Date.now() - 3540000).toISOString(),
          },
        ],
        lastSummary: "Khách hỏi Bó Hồng Đỏ Classic giao hỏa tốc.",
      },
      {
        channel: "zalo_cach_2",
        externalUserId: "zalo-demo-0977112200",
        customerName: "Lê Minh Đức",
        customerPhone: "0977112200",
        botMode: "MANUAL",
        handoverAt: new Date(Date.now() - 1800000),
        handoverReason: "Khách cần gặp nhân viên tư vấn đổi lịch giao hoa cưới.",
        recentMessages: [
          {
            role: "user",
            text: "Đơn của mình cần gặp nhân viên điều chỉnh giờ nhận hoa gấp.",
            at: new Date(Date.now() - 1860000).toISOString(),
          },
        ],
        lastSummary: "Khách yêu cầu gặp nhân viên điều chỉnh giờ giao đơn hoa.",
      },
    ])
    .onConflictDoNothing();

  console.log("Seed completed! Super Admin login: admin / HuongLy@2026");
  await pool.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
