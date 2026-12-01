import {
  pgTable,
  serial,
  uuid,
  text,
  varchar,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
  doublePrecision,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 32 }).notNull().unique(), // 'super_admin' | 'admin' | 'manager' | 'sales' | 'warehouse' | 'shipper' | 'customer'
  description: text("description"),
  permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id),
    username: varchar("username", { length: 64 }).notNull().unique(),
    email: varchar("email", { length: 254 }).notNull().unique(),
    phone: varchar("phone", { length: 32 }),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    avatarUrl: text("avatar_url"),
    city: varchar("city", { length: 120 }).default("Hà Nội"),
    address: text("address"),
    authProvider: varchar("auth_provider", { length: 32 }).notNull().default("credentials"),
    isLocked: boolean("is_locked").notNull().default(false),
    loyaltyTier: varchar("loyalty_tier", { length: 32 }).notNull().default("Khách mới"),
    notes: text("notes"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("users_phone_idx").on(t.phone)],
);

export const otpChallenges = pgTable("otp_challenges", {
  id: uuid("id").defaultRandom().primaryKey(),
  channel: varchar("channel", { length: 16 }).notNull(), // 'sms' | 'email'
  target: varchar("target", { length: 254 }).notNull(),
  code: varchar("code", { length: 12 }).notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const adminTrustedDevices = pgTable(
  "admin_trusted_devices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    deviceFingerprint: varchar("device_fingerprint", { length: 64 }).notNull(),
    deviceName: varchar("device_name", { length: 120 }),
    userAgent: text("user_agent"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("admin_trusted_devices_user_device_idx").on(t.userId, t.deviceFingerprint)],
);

export const userAddresses = pgTable("user_addresses", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  label: varchar("label", { length: 64 }).notNull().default("Nhà riêng"),
  recipientName: varchar("recipient_name", { length: 120 }).notNull(),
  recipientPhone: varchar("recipient_phone", { length: 32 }).notNull(),
  address: text("address").notNull(),
  city: varchar("city", { length: 120 }).notNull().default("Hà Nội"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  parentId: integer("parent_id"),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  label: varchar("label", { length: 80 }).notNull(),
  intro: text("intro").notNull(),
  image: text("image"),
  metaTitle: varchar("meta_title", { length: 160 }),
  metaDescription: text("meta_description"),
  isVisible: boolean("is_visible").notNull().default(true),
  popout: boolean("popout").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const products = pgTable(
  "products",
  {
    id: varchar("id", { length: 80 }).primaryKey(),
    sku: varchar("sku", { length: 64 }),
    slug: varchar("slug", { length: 120 }).notNull().unique(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    name: varchar("name", { length: 180 }).notNull(),
    costPrice: integer("cost_price").notNull().default(0),
    price: integer("price").notNull(),
    originalPrice: integer("original_price"),
    stock: integer("stock").notNull().default(24),
    soldCount: integer("sold_count").notNull().default(0),
    species: jsonb("species").$type<string[]>().notNull().default([]),
    colors: jsonb("colors").$type<string[]>().notNull().default([]),
    sizes: jsonb("sizes").$type<string[]>().notNull().default([]),
    attrs: jsonb("attrs").$type<Record<string, string[]>>().notNull().default({}),
    image: text("image").notNull(),
    thumb: text("thumb"),
    gallery: jsonb("gallery").$type<string[]>().notNull().default([]),
    videoUrl: text("video_url"),
    tag: varchar("tag", { length: 64 }),
    desc: text("desc").notNull(),
    story: text("story"),
    careNote: text("care_note"),
    origin: varchar("origin", { length: 160 }).default("Đà Lạt & Vườn Nhật Tân"),
    scentProfile: varchar("scent_profile", { length: 160 }).default("Thanh khiết tự nhiên"),
    freshnessDays: varchar("freshness_days", { length: 64 }).default("3–5 ngày"),
    dimensions: varchar("dimensions", { length: 80 }).default("Cao 45–55 cm"),
    isVisible: boolean("is_visible").notNull().default(true),
    isFeatured: boolean("is_featured").notNull().default(false),
    isBestseller: boolean("is_bestseller").notNull().default(false),
    isPreorder: boolean("is_preorder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("products_cat_idx").on(t.categoryId)],
);

export const productVariants = pgTable("product_variants", {
  id: serial("id").primaryKey(),
  productId: varchar("product_id", { length: 80 })
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  groupName: varchar("group_name", { length: 80 }).notNull(),
  variantKey: varchar("variant_key", { length: 64 }).notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  surcharge: integer("surcharge").notNull().default(0),
  stock: integer("stock").notNull().default(20),
});

export const userFavorites = pgTable(
  "user_favorites",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    productId: varchar("product_id", { length: 80 })
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_favorites_user_product_idx").on(table.userId, table.productId)],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderCode: varchar("order_code", { length: 32 }).notNull().unique(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    customerName: varchar("customer_name", { length: 120 }).notNull(),
    customerPhone: varchar("customer_phone", { length: 32 }).notNull(),
    customerEmail: varchar("customer_email", { length: 254 }),
    recipientName: varchar("recipient_name", { length: 120 }).notNull(),
    recipientPhone: varchar("recipient_phone", { length: 32 }).notNull(),
    deliveryAddress: text("delivery_address").notNull(),
    deliveryDate: varchar("delivery_date", { length: 32 }).notNull(),
    deliverySlot: varchar("delivery_slot", { length: 40 }).notNull(),
    deliveryType: varchar("delivery_type", { length: 40 }).notNull().default("hỏa tốc"),
    cardMessage: text("card_message"),
    orderNotes: text("order_notes"), // Ghi chú kỹ thuật cho thợ hoa (T5)
    wrappingPaper: varchar("wrapping_paper", { length: 80 }).default("Giấy Kraft mộc"),
    voucherCode: varchar("voucher_code", { length: 40 }),
    paymentMethod: varchar("payment_method", { length: 32 }).notNull().default("cod"),
    paymentStatus: varchar("payment_status", { length: 32 }).notNull().default("unpaid"),
    status: varchar("status", { length: 32 }).notNull().default("pending"), // 8-step lifecycle
    shipperId: uuid("shipper_id"),
    shipperName: varchar("shipper_name", { length: 120 }),
    trackingCode: varchar("tracking_code", { length: 64 }),
    deliveryIssueNote: text("delivery_issue_note"),
    shipperLat: doublePrecision("shipper_lat"),
    shipperLng: doublePrecision("shipper_lng"),
    shipperLocationUpdatedAt: timestamp("shipper_location_updated_at", { withTimezone: true }),
    subtotal: integer("subtotal").notNull(),
    shippingFee: integer("shipping_fee").notNull().default(30000),
    discountAmount: integer("discount_amount").notNull().default(0),
    totalAmount: integer("total_amount").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("orders_status_idx").on(t.status), index("orders_created_idx").on(t.createdAt)],
);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  productId: varchar("product_id", { length: 80 })
    .notNull()
    .references(() => products.id),
  productName: varchar("product_name", { length: 180 }).notNull(),
  variantLabel: varchar("variant_label", { length: 160 }),
  unitPrice: integer("unit_price").notNull(),
  quantity: integer("quantity").notNull().default(1),
  productImage: text("product_image").notNull(),
});

// Immutable order workflow history (Part II Module 4)
export const orderStatusHistory = pgTable("order_status_history", {
  id: serial("id").primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  fromStatus: varchar("from_status", { length: 32 }),
  toStatus: varchar("to_status", { length: 32 }).notNull(),
  changedById: varchar("changed_by_id", { length: 64 }),
  changedByName: varchar("changed_by_name", { length: 120 }).notNull(),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Perishable fresh flower batches (Part II Module 5)
export const floralBatches = pgTable("floral_batches", {
  id: uuid("id").defaultRandom().primaryKey(),
  batchCode: varchar("batch_code", { length: 64 }).notNull().unique(),
  supplierName: varchar("supplier_name", { length: 160 }).notNull(),
  flowerType: varchar("flower_type", { length: 120 }).notNull(),
  importedQty: integer("imported_qty").notNull(),
  remainingQty: integer("remaining_qty").notNull(),
  spoilageQty: integer("spoilage_qty").notNull().default(0),
  unitCost: integer("unit_cost").notNull(),
  importedAt: timestamp("imported_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  notes: text("notes"),
});

export const inventoryMovements = pgTable("inventory_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  productId: varchar("product_id", { length: 80 }),
  batchId: uuid("batch_id"),
  type: varchar("type", { length: 24 }).notNull(), // 'import' | 'export' | 'adjustment' | 'spoilage'
  quantity: integer("quantity").notNull(),
  unitCost: integer("unit_cost").notNull().default(0),
  supplier: varchar("supplier", { length: 160 }),
  note: text("note"),
  actorName: varchar("actor_name", { length: 120 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Vouchers & Promotions (Part II Module 8)
export const vouchers = pgTable("vouchers", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: varchar("code", { length: 40 }).notNull().unique(),
  discountType: varchar("discount_type", { length: 16 }).notNull().default("percent"), // 'percent' | 'fixed'
  discountValue: integer("discount_value").notNull(),
  minOrderAmount: integer("min_order_amount").notNull().default(0),
  maxDiscountAmount: integer("max_discount_amount"),
  usageLimit: integer("usage_limit").notNull().default(100),
  perCustomerLimit: integer("per_customer_limit").notNull().default(1),
  usedCount: integer("used_count").notNull().default(0),
  categoryScope: varchar("category_scope", { length: 80 }).default("all"),
  startsAt: timestamp("starts_at", { withTimezone: true }).defaultNow().notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Payment & Reconciliation Ledger (Part II Module 9)
export const paymentTransactions = pgTable("payment_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "cascade" }),
  orderCode: varchar("order_code", { length: 32 }).notNull(),
  transactionRef: varchar("transaction_ref", { length: 120 }).notNull(),
  provider: varchar("provider", { length: 32 }).notNull(),
  method: varchar("method", { length: 32 }).notNull(),
  amount: integer("amount").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("pending"), // 'pending' | 'paid' | 'failed' | 'refunded'
  verifiedBy: varchar("verified_by", { length: 120 }),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Custom Bespoke Requests (Part II Module 11)
export const customRequests = pgTable("custom_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  customerName: varchar("customer_name", { length: 120 }).notNull(),
  customerPhone: varchar("customer_phone", { length: 32 }).notNull(),
  customerEmail: varchar("customer_email", { length: 254 }),
  budget: integer("budget").notNull().default(1000000),
  colorPalette: varchar("color_palette", { length: 120 }),
  preferredFlowers: text("preferred_flowers"),
  description: text("description").notNull(),
  referenceImages: jsonb("reference_images").$type<string[]>().notNull().default([]),
  quotedPrice: integer("quoted_price"),
  status: varchar("status", { length: 32 }).notNull().default("new"), // 'new' | 'quoted' | 'confirmed' | 'crafting' | 'completed' | 'cancelled'
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Contact Submissions (T6 & Admin Badge)
export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  topic: varchar("topic", { length: 120 }).notNull(),
  message: text("message").notNull(),
  status: varchar("status", { length: 24 }).notNull().default("new"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reviews = pgTable("reviews", {
  id: uuid("id").defaultRandom().primaryKey(),
  productId: varchar("product_id", { length: 80 })
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  authorName: varchar("author_name", { length: 120 }).notNull(),
  authorAvatar: text("author_avatar"),
  rating: integer("rating").notNull().default(5),
  variantSummary: varchar("variant_summary", { length: 160 }),
  comment: text("comment").notNull(),
  media: jsonb("media")
    .$type<{ kind: "image" | "video"; url: string; poster?: string }[]>()
    .notNull()
    .default([]),
  helpfulCount: integer("helpful_count").notNull().default(0),
  status: varchar("status", { length: 32 }).notNull().default("approved"),
  adminReply: text("admin_reply"),
  repliedAt: timestamp("replied_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Website CMS (Part II Module 13)
export const cmsContents = pgTable("cms_contents", {
  id: uuid("id").defaultRandom().primaryKey(),
  key: varchar("key", { length: 80 }).notNull().unique(),
  sectionType: varchar("section_type", { length: 40 }).notNull(), // 'banner' | 'news' | 'guide' | 'policy' | 'about'
  title: varchar("title", { length: 200 }).notNull(),
  subtitle: text("subtitle"),
  body: text("body").notNull(),
  imageUrl: text("image_url"),
  seoTitle: varchar("seo_title", { length: 180 }),
  seoDescription: text("seo_description"),
  isPublished: boolean("is_published").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Admin Notifications (Part II Module 14)
export const adminNotifications = pgTable("admin_notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: varchar("type", { length: 40 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  message: text("message").notNull(),
  linkTab: varchar("link_tab", { length: 40 }).notNull().default("dashboard"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// System Settings (Part II Module 16)
export const siteSettings = pgTable("site_settings", {
  id: integer("id").primaryKey().default(1),
  shopName: varchar("shop_name", { length: 160 }).notNull().default("Hương Ly · Tiệm Hoa Phố Cổ"),
  hotline: varchar("hotline", { length: 32 }).notNull().default("0964 851 720"),
  address: text("address").notNull().default("17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội"),
  email: varchar("email", { length: 160 }).notNull().default("lienhe@huongly.vn"),
  workingHours: varchar("working_hours", { length: 120 })
    .notNull()
    .default("7h00 – 21h00, mỗi ngày"),
  shippingFee: integer("shipping_fee").notNull().default(30000),
  freeShippingThreshold: integer("free_shipping_threshold").notNull().default(1500000),
  bankName: varchar("bank_name", { length: 120 }).notNull().default("MB Bank (Ngân hàng Quân Đội)"),
  bankAccountNo: varchar("bank_account_no", { length: 64 }).notNull().default("0964851720"),
  bankAccountName: varchar("bank_account_name", { length: 120 })
    .notNull()
    .default("TIEM HOA HUONG LY"),
  seoTitle: varchar("seo_title", { length: 180 })
    .notNull()
    .default("Hương Ly — Hoa tươi cắt mỗi sáng, Hà Nội"),
  seoDescription: text("seo_description")
    .notNull()
    .default("Tiệm hoa Hương Ly: hoa bó, lẵng hoa, hoa cưới từ vườn Đà Lạt & Mê Linh."),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Strict Immutable Audit Logs (Part II Module 17 — Append-Only)
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: varchar("actor_id", { length: 64 }).notNull(),
    actorName: varchar("actor_name", { length: 120 }).notNull(),
    actorRole: varchar("actor_role", { length: 32 }).notNull(),
    action: varchar("action", { length: 64 }).notNull(),
    module: varchar("module", { length: 64 }).notNull(),
    targetId: varchar("target_id", { length: 120 }),
    beforeData: jsonb("before_data").$type<Record<string, unknown> | null>(),
    afterData: jsonb("after_data").$type<Record<string, unknown> | null>(),
    ipAddress: varchar("ip_address", { length: 64 }).notNull().default("127.0.0.1"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("audit_logs_module_idx").on(t.module),
    index("audit_logs_created_idx").on(t.createdAt),
  ],
);

export const occasionReminders = pgTable(
  "occasion_reminders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    occasion: text("occasion").notNull(),
    eventDate: date("event_date").notNull(),
    lastNotifiedAt: date("last_notified_at"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("occasion_reminders_unique_idx").on(table.email, table.occasion, table.eventDate),
  ],
);

// Per-customer Chatbot & Human Handover sessions (Zalo C1/C2/C3 & Web AI Escalation)
export const chatSessions = pgTable("chat_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  channel: varchar("channel", { length: 32 }).notNull().default("zalo_cach_1"),
  externalUserId: varchar("external_user_id", { length: 120 }).notNull().unique(),
  customerName: varchar("customer_name", { length: 120 }).notNull().default("Khách Phố Cổ"),
  customerPhone: varchar("customer_phone", { length: 32 }),
  botMode: varchar("bot_mode", { length: 16 }).notNull().default("AUTO"), // 'AUTO' | 'MANUAL'
  muteUntil: timestamp("mute_until", { withTimezone: true }),
  handoverAt: timestamp("handover_at", { withTimezone: true }),
  handoverReason: text("handover_reason"),
  recentMessages: jsonb("recent_messages")
    .$type<{ role: "user" | "bot" | "owner"; text: string; at: string }[]>()
    .notNull()
    .default([]),
  lastSummary: text("last_summary"),
  botMessageIds: jsonb("bot_message_ids").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Customer Notification Inbox (/taikhoan)
export const customerNotifications = pgTable(
  "customer_notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    customerEmail: varchar("customer_email", { length: 254 }),
    customerPhone: varchar("customer_phone", { length: 32 }),
    type: varchar("type", { length: 40 }).notNull().default("order_update"), // 'order_update' | 'custom_quote' | 'promo'
    title: varchar("title", { length: 180 }).notNull(),
    message: text("message").notNull(),
    linkUrl: varchar("link_url", { length: 180 }),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("cust_notif_user_idx").on(t.userId),
    index("cust_notif_email_idx").on(t.customerEmail),
  ],
);

// Tin Hoa (/tinhoa/[slug]) view metrics & verified reader reviews
export const articleMetrics = pgTable("article_metrics", {
  slug: varchar("slug", { length: 120 }).primaryKey(),
  viewCount: integer("view_count").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const articleReviews = pgTable(
  "article_reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    articleSlug: varchar("article_slug", { length: 120 }).notNull(),
    authorName: varchar("author_name", { length: 120 }).notNull(),
    rating: integer("rating").notNull().default(5),
    comment: text("comment").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("article_reviews_slug_idx").on(t.articleSlug)],
);

// Daily email provider send counters for multi-provider quota routing (Resend -> Brevo)
export const emailDailyUsage = pgTable(
  "email_daily_usage",
  {
    id: serial("id").primaryKey(),
    usageDate: date("usage_date").notNull(),
    provider: varchar("provider", { length: 32 }).notNull(),
    sentCount: integer("sent_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("email_daily_usage_date_provider_idx").on(t.usageDate, t.provider)],
);

// Configurable administrative delivery zones (Province -> District -> Wards), editable via /admin
export const deliveryZones = pgTable(
  "delivery_zones",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    province: varchar("province", { length: 120 }).notNull().default("Hà Nội"),
    district: varchar("district", { length: 120 }).notNull(),
    wards: jsonb("wards").$type<string[]>().notNull().default([]),
    shippingFeeOverride: integer("shipping_fee_override"),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex("delivery_zones_prov_dist_idx").on(t.province, t.district)],
);
