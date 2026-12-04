import bcrypt from "bcryptjs";
import { and, desc, eq, gte, ne, or, sql } from "drizzle-orm";
import * as schema from "../../drizzle/schema";
import { getDb } from "./index";
import { products as coreProducts, isFeatured, preorderIds, streets } from "@/lib/data";
import { SHOP_CATEGORIES, shopProducts } from "@/lib/shop-catalog";
import {
  defaultSeedReviews,
  buildFloralSpecs,
  buildProductGallery,
  type SeedReview,
} from "@/lib/product-details";
import { reminderSchema } from "@/lib/reminder-schema";
import { STAFF_ROLES, type RoleName } from "@/lib/rbac";
import { normalizeMediaUrl } from "@/lib/media";
import { DEFAULT_DELIVERY_ZONES } from "@/lib/vn-delivery-zones";
import { DEFAULT_TINHOA_SEEDS } from "@/lib/tinhoa-defaults";

export type { RoleName } from "@/lib/rbac";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "preparing"
  | "shipping"
  | "delivered"
  | "cancelled"
  | "refund_requested"
  | "refunded";

export const VALID_ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "shipping",
  "delivered",
  "cancelled",
  "refund_requested",
  "refunded",
];

export function normalizeOrderStatus(raw: string): OrderStatus {
  if (raw === "wrapping") return "preparing";
  if (raw === "completed") return "delivered";
  if ((VALID_ORDER_STATUSES as string[]).includes(raw)) return raw as OrderStatus;
  return "pending";
}

export type UserRecord = {
  id: string;
  role: RoleName;
  username: string;
  email: string;
  phone: string | null;
  fullName: string;
  passwordHash: string;
  avatarUrl: string | null;
  city: string | null;
  address: string | null;
  authProvider: string;
  isLocked: boolean;
  loyaltyTier: string;
  notes: string | null;
  lastLoginAt: string | null;
  createdAt: string;
};

export type AddressRecord = {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  recipientPhone: string;
  address: string;
  city: string;
  isDefault: boolean;
};

export type CategoryRecord = {
  id: number;
  parentId: number | null;
  slug: string;
  name: string;
  label: string;
  intro: string;
  image: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  isVisible: boolean;
  popout: boolean;
  sortOrder: number;
};

export type ProductRecord = {
  id: string;
  sku: string | null;
  slug: string;
  categorySlug: string;
  categoryName: string;
  name: string;
  costPrice: number;
  price: number;
  originalPrice: number | null;
  stock: number;
  soldCount: number;
  species: string[];
  colors: string[];
  sizes: string[];
  attrs: Record<string, string[]>;
  image: string;
  thumb: string | null;
  gallery: string[];
  videoUrl: string | null;
  tag: string | null;
  desc: string;
  story: string | null;
  careNote: string | null;
  origin: string;
  scentProfile: string;
  freshnessDays: string;
  dimensions: string;
  isVisible: boolean;
  isFeatured: boolean;
  isBestseller: boolean;
  isPreorder: boolean;
  variants: { id: string; groupName: string; label: string; surcharge: number; stock: number }[];
};

export type OrderItemRecord = {
  id: number;
  orderId: string;
  productId: string;
  productName: string;
  variantLabel: string | null;
  unitPrice: number;
  quantity: number;
  productImage: string;
};

export type OrderStatusHistoryRecord = {
  id: number;
  orderId: string;
  fromStatus: string | null;
  toStatus: string;
  changedById: string | null;
  changedByName: string;
  note: string | null;
  createdAt: string;
};

export type OrderRecord = {
  id: string;
  orderCode: string;
  userId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  deliveryDate: string;
  deliverySlot: string;
  deliveryType: string;
  cardMessage: string | null;
  orderNotes: string | null;
  wrappingPaper: string | null;
  voucherCode: string | null;
  paymentMethod: string;
  paymentStatus: string;
  status: OrderStatus;
  shipperId: string | null;
  shipperName: string | null;
  trackingCode: string | null;
  deliveryIssueNote: string | null;
  shipperLat?: number | null;
  shipperLng?: number | null;
  shipperLocationUpdatedAt?: string | null;
  subtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalAmount: number;
  createdAt: string;
  items: OrderItemRecord[];
};

export type FloralBatchRecord = {
  id: string;
  batchCode: string;
  supplierName: string;
  flowerType: string;
  importedQty: number;
  remainingQty: number;
  spoilageQty: number;
  unitCost: number;
  importedAt: string;
  expiresAt: string;
  notes: string | null;
};

export type InventoryMovementRecord = {
  id: string;
  productId: string | null;
  batchId: string | null;
  type: "import" | "export" | "adjustment" | "spoilage";
  quantity: number;
  unitCost: number;
  supplier: string | null;
  note: string | null;
  actorName: string;
  createdAt: string;
};

export type VoucherRecord = {
  id: string;
  code: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number;
  perCustomerLimit: number;
  usedCount: number;
  categoryScope: string | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  createdAt: string;
};

export type PaymentTransactionRecord = {
  id: string;
  orderId: string | null;
  orderCode: string;
  transactionRef: string;
  provider: string;
  method: string;
  amount: number;
  status: "pending" | "paid" | "failed" | "refunded";
  verifiedBy: string | null;
  note: string | null;
  createdAt: string;
};

export type CustomRequestRecord = {
  id: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  budget: number;
  colorPalette: string | null;
  preferredFlowers: string | null;
  description: string;
  referenceImages: string[];
  quotedPrice: number | null;
  status: "new" | "quoted" | "confirmed" | "crafting" | "completed" | "cancelled";
  adminNote: string | null;
  createdAt: string;
};

export type ContactMessageRecord = {
  id: string;
  name: string;
  phone: string;
  topic: string;
  message: string;
  status: "new" | "replied";
  createdAt: string;
};

export type ReviewRecord = SeedReview & {
  userId?: string | null;
  status: "approved" | "pending" | "hidden";
  adminReply?: string | null;
  repliedAt?: string | null;
};

export type CmsContentRecord = {
  id: string;
  key: string;
  sectionType: "banner" | "news" | "guide" | "policy" | "about";
  title: string;
  subtitle: string | null;
  body: string;
  imageUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
  updatedAt: string;
};

export type AdminNotificationRecord = {
  id: string;
  type: string;
  title: string;
  message: string;
  linkTab: string;
  isRead: boolean;
  createdAt: string;
};

export type SiteSettingsRecord = {
  id: number;
  shopName: string;
  hotline: string;
  address: string;
  email: string;
  workingHours: string;
  shippingFee: number;
  freeShippingThreshold: number;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
  seoTitle: string;
  seoDescription: string;
  updatedAt: string;
};

export type AuditLogRecord = {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  targetId: string | null;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  ipAddress: string;
  createdAt: string;
};

export type ReminderRecord = {
  id: string;
  email: string;
  occasion: "sinh-nhat" | "ky-niem" | "ngay-cuoi";
  eventDate: string;
  lastNotifiedAt?: string | null;
  createdAt: string;
};

export type ChatSessionMessage = {
  role: "user" | "bot" | "owner";
  text: string;
  at: string;
};

export type ChatSessionRecord = {
  id: string;
  channel: string;
  externalUserId: string;
  customerName: string;
  customerPhone: string | null;
  botMode: "AUTO" | "MANUAL";
  muteUntil: string | null;
  handoverAt: string | null;
  handoverReason: string | null;
  recentMessages: ChatSessionMessage[];
  lastSummary: string | null;
  botMessageIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type CustomerNotificationRecord = {
  id: string;
  userId: string | null;
  customerEmail: string | null;
  customerPhone: string | null;
  type: "order_update" | "custom_quote" | "promo";
  title: string;
  message: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
};

export type ArticleMetricRecord = {
  slug: string;
  viewCount: number;
  updatedAt: string;
};

export type ArticleReviewRecord = {
  id: string;
  articleSlug: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
};

export type DeliveryZoneRecord = {
  id: string;
  province: string;
  district: string;
  wards: string[];
  shippingFeeOverride: number | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

type OtpChallengeRecord = {
  id: string;
  channel: "sms" | "email";
  target: string;
  code: string;
  attempts: number;
  expiresAt: string;
  createdAt: string;
};

type MemoryStore = {
  users: UserRecord[];
  otpChallenges: OtpChallengeRecord[];
  addresses: AddressRecord[];
  categories: CategoryRecord[];
  products: ProductRecord[];
  favorites: { userId: string; productId: string }[];
  orders: OrderRecord[];
  orderStatusHistory: OrderStatusHistoryRecord[];
  floralBatches: FloralBatchRecord[];
  inventoryMovements: InventoryMovementRecord[];
  vouchers: VoucherRecord[];
  paymentTransactions: PaymentTransactionRecord[];
  customRequests: CustomRequestRecord[];
  contactMessages: ContactMessageRecord[];
  reviews: ReviewRecord[];
  cmsContents: CmsContentRecord[];
  adminNotifications: AdminNotificationRecord[];
  siteSettings: SiteSettingsRecord;
  auditLogs: AuditLogRecord[];
  reminders: ReminderRecord[];
  chatSessions: ChatSessionRecord[];
  customerNotifications: CustomerNotificationRecord[];
  articleMetrics: ArticleMetricRecord[];
  articleReviews: ArticleReviewRecord[];
  emailDailyUsage: Record<string, number>;
  deliveryZones: DeliveryZoneRecord[];
};

const globalStore = globalThis as unknown as { __huongLyStore?: MemoryStore };

function makeInitialStore(): MemoryStore {
  const adminHash = bcrypt.hashSync("HuongLy@2026", 10);
  const customerHash = bcrypt.hashSync("HoaPhoCo@2026", 10);

  const superAdminId = "00000000-0000-4000-8000-000000000001";
  const customerId = "00000000-0000-4000-8000-000000000002";
  const customer2Id = "00000000-0000-4000-8000-000000000003";
  const customer3Id = "00000000-0000-4000-8000-000000000004";
  const managerId = "00000000-0000-4000-8000-000000000010";
  const salesId = "00000000-0000-4000-8000-000000000011";
  const warehouseId = "00000000-0000-4000-8000-000000000012";
  const shipperId = "00000000-0000-4000-8000-000000000013";

  const categories: CategoryRecord[] = SHOP_CATEGORIES.map((c, idx) => ({
    id: idx + 1,
    parentId: null,
    slug: c.slug,
    name: c.name,
    label: c.label,
    intro: c.intro,
    image: streets[idx % streets.length]!.src,
    metaTitle: `${c.name} — Hương Ly Phố Cổ`,
    metaDescription: c.intro,
    isVisible: true,
    popout: c.popout,
    sortOrder: idx + 1,
  }));

  const seededProducts: ProductRecord[] = shopProducts.map((p, idx) => {
    const cat = categories.find((c) => c.slug === p.shop)!;
    const specs = buildFloralSpecs(p);
    const gallery = buildProductGallery(p)
      .filter((g) => g.kind === "image")
      .map((g) => g.url);
    const video = buildProductGallery(p).find((g) => g.kind === "video")?.url ?? null;
    const stock = idx % 7 === 0 ? 3 : 18 + (idx % 12);
    const costPrice = Math.round((p.price * 0.56) / 1000) * 1000;
    const soldCount = 24 + ((idx * 17) % 140);
    return {
      id: p.id,
      sku: `HL-${String(idx + 1).padStart(3, "0")}`,
      slug: p.id,
      categorySlug: p.shop,
      categoryName: cat.name,
      name: p.name,
      costPrice,
      price: p.price,
      originalPrice: p.price >= 500000 ? Math.round((p.price * 1.12) / 10000) * 10000 : null,
      stock,
      soldCount,
      species: p.species,
      colors: p.attrs["color"] ?? [],
      sizes: ["Tiêu chuẩn", "Cỡ lớn"],
      attrs: p.attrs,
      image: p.image,
      thumb: p.thumb ?? null,
      gallery,
      videoUrl: video,
      tag: p.tag ?? null,
      desc: p.desc,
      story: `Được chọn lọc từ sương sớm chợ hoa đầu mối và vườn hoa Đà Lạt – Nhật Tân, ${p.name} giữ trọn nét thanh tao của tiệm hoa phố cổ số 17 Ngũ Nhạc.`,
      careNote:
        "Cắt gốc xéo 2cm trước khi cắm bình nước sạch, pha gói dưỡng hoa Chrysal tặng kèm và đặt nơi thoáng mát.",
      origin: specs.origin,
      scentProfile: specs.scentProfile,
      freshnessDays: specs.freshnessDays,
      dimensions: specs.dimensions,
      isVisible: true,
      isFeatured: isFeatured(p),
      isBestseller: soldCount >= 110,
      isPreorder: preorderIds.includes(p.id),
      variants: (p.variants ?? []).map((v) => ({
        id: v.id,
        groupName: "Quy cách cành Ly",
        label: v.label,
        surcharge: v.surcharge,
        stock: 15,
      })),
    };
  });

  const coreChuc = coreProducts.find((p) => p.id === "hong-do-chuc");
  if (coreChuc && !seededProducts.some((p) => p.slug === "hong-do-chuc-bo")) {
    const cat = categories.find((c) => c.slug === "hoa-bo-nghe-thuat")!;
    seededProducts.push({
      id: "hong-do-chuc-bo",
      sku: "HL-999",
      slug: "hong-do-chuc-bo",
      categorySlug: cat.slug,
      categoryName: cat.name,
      name: coreChuc.name,
      costPrice: Math.round((coreChuc.price * 0.55) / 1000) * 1000,
      price: coreChuc.price,
      originalPrice: null,
      stock: 14,
      soldCount: 48,
      species: coreChuc.species,
      colors: ["Đỏ"],
      sizes: ["10 cành"],
      attrs: { flower: ["Hoa hồng"], color: ["Đỏ"] },
      image: coreChuc.image,
      thumb: null,
      gallery: [coreChuc.image],
      videoUrl: null,
      tag: coreChuc.tag ?? null,
      desc: coreChuc.desc,
      story: "Mười cành hồng đỏ cuống dài cắt sáng sớm để bạn tự tay cắm bình tại nhà.",
      careNote: "Thay nước sạch mỗi ngày.",
      origin: "Đà Lạt",
      scentProfile: "Hương hồng cổ dịu ngọt",
      freshnessDays: "4–6 ngày",
      dimensions: "Chiều dài cành 55–65 cm",
      isVisible: true,
      isFeatured: false,
      isBestseller: false,
      isPreorder: false,
      variants: [],
    });
  }

  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString();
  const hoursFromNow = (h: number) => new Date(now + h * 3600000).toISOString();

  const orders: OrderRecord[] = [
    {
      id: "ord-1001",
      orderCode: "HL261101",
      userId: customerId,
      customerName: "Nguyễn Minh Hằng",
      customerPhone: "0912345678",
      customerEmail: "khach@huongly.vn",
      recipientName: "Nguyễn Minh Hằng",
      recipientPhone: "0912345678",
      deliveryAddress: "24 Hàng Bạc, Hoàn Kiếm, Hà Nội",
      deliveryDate: "2026-11-16",
      deliverySlot: "8h – 11h",
      deliveryType: "hỏa tốc",
      cardMessage: "Chúc mẹ một buổi sáng bình an và dịu dàng.",
      orderNotes: "Chọn nụ hồng hé vừa phải, gói giấy báo xưa buộc dây gai mộc.",
      wrappingPaper: "Giấy báo xưa Hà Nội",
      voucherCode: null,
      paymentMethod: "payos",
      paymentStatus: "paid",
      status: "delivered",
      shipperId,
      shipperName: "Nguyễn Văn Hùng (Shipper)",
      trackingCode: "HL-HN-8801",
      deliveryIssueNote: null,
      subtotal: 650000,
      shippingFee: 30000,
      discountAmount: 0,
      totalAmount: 680000,
      createdAt: daysAgo(5),
      items: [
        {
          id: 1,
          orderId: "ord-1001",
          productId: "bo-hong-do",
          productName: "Bó Hồng Đỏ Classic",
          variantLabel: "Tiêu chuẩn · Giấy báo xưa Hà Nội",
          unitPrice: 650000,
          quantity: 1,
          productImage: seededProducts.find((p) => p.id === "bo-hong-do")!.image,
        },
      ],
    },
    {
      id: "ord-1002",
      orderCode: "HL261102",
      userId: customer2Id,
      customerName: "Trần Quốc Bảo",
      customerPhone: "0987654321",
      customerEmail: "quocbao@example.vn",
      recipientName: "Lê Thu Thảo",
      recipientPhone: "0988112233",
      deliveryAddress: "12 Phan Đình Phùng, Ba Đình, Hà Nội",
      deliveryDate: "2026-11-16",
      deliverySlot: "14h – 17h",
      deliveryType: "hỏa tốc",
      cardMessage: "Kỷ niệm 5 năm bên nhau, thương em nhiều.",
      orderNotes: "Cắm tròn đều các mặt, kèm ống dưỡng ẩm chân cành khi giao.",
      wrappingPaper: "Lụa tơ tằm & ruy-băng",
      voucherCode: null,
      paymentMethod: "vietqr",
      paymentStatus: "paid",
      status: "shipping",
      shipperId,
      shipperName: "Nguyễn Văn Hùng (Shipper)",
      trackingCode: "HL-HN-8802",
      deliveryIssueNote: null,
      shipperLat: 21.0165,
      shipperLng: 105.8548,
      shipperLocationUpdatedAt: new Date(now - 8 * 60_000).toISOString(),
      subtotal: 1845000,
      shippingFee: 30000,
      discountAmount: 0,
      totalAmount: 1875000,
      createdAt: daysAgo(3),
      items: [
        {
          id: 2,
          orderId: "ord-1002",
          productId: "cuoi-mau-don",
          productName: "Hoa Cưới Mẫu Đơn",
          variantLabel: "Kèm ruy-băng lụa dài",
          unitPrice: 1800000,
          quantity: 1,
          productImage: seededProducts.find((p) => p.id === "cuoi-mau-don")!.image,
        },
      ],
    },
    {
      id: "ord-1003",
      orderCode: "HL261103",
      userId: customer3Id,
      customerName: "Phạm Lan Phương",
      customerPhone: "0904556677",
      customerEmail: "lanphuong@example.vn",
      recipientName: "Phạm Lan Phương",
      recipientPhone: "0904556677",
      deliveryAddress: "88 Xuân Diệu, Tây Hồ, Hà Nội",
      deliveryDate: "2026-11-17",
      deliverySlot: "8h – 11h",
      deliveryType: "hỏa tốc",
      cardMessage: "Gửi chút nắng thu vào phòng khách.",
      orderNotes: "Không dùng giấy bóng nilon, chỉ dùng Kraft mộc.",
      wrappingPaper: "Giấy Kraft mộc dây gai",
      voucherCode: "PHOCO10",
      paymentMethod: "cod",
      paymentStatus: "unpaid",
      status: "preparing",
      shipperId: null,
      shipperName: null,
      trackingCode: null,
      deliveryIssueNote: null,
      subtotal: 890000,
      shippingFee: 30000,
      discountAmount: 89000,
      totalAmount: 831000,
      createdAt: daysAgo(1),
      items: [
        {
          id: 3,
          orderId: "ord-1003",
          productId: "bo-tulip-toi-gian",
          productName: "Bó Tulip Tối Giản",
          variantLabel: "Tiêu chuẩn · Giấy Kraft mộc",
          unitPrice: 890000,
          quantity: 1,
          productImage: seededProducts.find((p) => p.id === "bo-tulip-toi-gian")!.image,
        },
      ],
    },
    {
      id: "ord-1004",
      orderCode: "HL261104",
      userId: customerId,
      customerName: "Nguyễn Minh Hằng",
      customerPhone: "0912345678",
      customerEmail: "khach@huongly.vn",
      recipientName: "Công ty Kiến Trúc Phố Cổ",
      recipientPhone: "0911223344",
      deliveryAddress: "105 Nguyễn Du, Hai Bà Trưng, Hà Nội",
      deliveryDate: "2026-11-18",
      deliverySlot: "8h – 11h",
      deliveryType: "hỏa tốc",
      cardMessage: "Chúc mừng khai trương hồng phát.",
      orderNotes: "Chụp ảnh thành phẩm gửi Zalo 0912345678 trước khi giao.",
      wrappingPaper: "Lẵng tiêu chuẩn",
      voucherCode: null,
      paymentMethod: "payos",
      paymentStatus: "paid",
      status: "pending",
      shipperId: null,
      shipperName: null,
      trackingCode: null,
      deliveryIssueNote: null,
      subtotal: 2500000,
      shippingFee: 0,
      discountAmount: 0,
      totalAmount: 2500000,
      createdAt: daysAgo(0),
      items: [
        {
          id: 4,
          orderId: "ord-1004",
          productId: "chau-lan-ho-diep",
          productName: "Chậu Lan Hồ Điệp 5 Cành",
          variantLabel: "Tiêu chuẩn",
          unitPrice: 2500000,
          quantity: 1,
          productImage: seededProducts.find((p) => p.id === "chau-lan-ho-diep")!.image,
        },
      ],
    },
    {
      id: "ord-1005",
      orderCode: "HL261105",
      userId: customer2Id,
      customerName: "Trần Quốc Bảo",
      customerPhone: "0987654321",
      customerEmail: "quocbao@example.vn",
      recipientName: "Nguyễn Hải Yến",
      recipientPhone: "0933445566",
      deliveryAddress: "17 Ngũ Nhạc, Hoàng Mai, Hà Nội",
      deliveryDate: "2026-11-12",
      deliverySlot: "17h – 20h",
      deliveryType: "nhận tại tiệm",
      cardMessage: "Cảm ơn chị đã luôn đồng hành.",
      orderNotes: null,
      wrappingPaper: "Giấy báo xưa Hà Nội",
      voucherCode: null,
      paymentMethod: "cod",
      paymentStatus: "paid",
      status: "delivered",
      shipperId: null,
      shipperName: "Nhận tại quầy Phố Cổ",
      trackingCode: "PICKUP-1105",
      deliveryIssueNote: null,
      subtotal: 1250000,
      shippingFee: 0,
      discountAmount: 0,
      totalAmount: 1250000,
      createdAt: daysAgo(4),
      items: [
        {
          id: 5,
          orderId: "ord-1005",
          productId: "hop-mica",
          productName: "Hộp Mica Giấu Quà",
          variantLabel: "Tiêu chuẩn",
          unitPrice: 1250000,
          quantity: 1,
          productImage: seededProducts.find((p) => p.id === "hop-mica")!.image,
        },
      ],
    },
    {
      id: "ord-1006",
      orderCode: "HL261106",
      userId: customer3Id,
      customerName: "Phạm Lan Phương",
      customerPhone: "0904556677",
      customerEmail: "lanphuong@example.vn",
      recipientName: "Vũ Hoàng Nam",
      recipientPhone: "0966778899",
      deliveryAddress: "45 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội",
      deliveryDate: "2026-11-14",
      deliverySlot: "11h – 14h",
      deliveryType: "hỏa tốc",
      cardMessage: "Chúc mừng sinh nhật bạn thân!",
      orderNotes: "Chọn bông hướng dương nở to, lá xanh cứng cáp.",
      wrappingPaper: "Giấy Kraft mộc",
      voucherCode: null,
      paymentMethod: "momo",
      paymentStatus: "paid",
      status: "delivered",
      shipperId,
      shipperName: "Nguyễn Văn Hùng (Shipper)",
      trackingCode: "HL-HN-8806",
      deliveryIssueNote: null,
      subtotal: 550000,
      shippingFee: 30000,
      discountAmount: 0,
      totalAmount: 580000,
      createdAt: daysAgo(2),
      items: [
        {
          id: 6,
          orderId: "ord-1006",
          productId: "bo-huong-duong",
          productName: "Bó Hướng Dương Rực Rỡ",
          variantLabel: "Tiêu chuẩn",
          unitPrice: 550000,
          quantity: 1,
          productImage: seededProducts.find((p) => p.id === "bo-huong-duong")!.image,
        },
      ],
    },
    {
      id: "ord-1007",
      orderCode: "HL261107",
      userId: null,
      customerName: "Lê Minh Đức",
      customerPhone: "0977112200",
      customerEmail: "minhduc@example.vn",
      recipientName: "Hoàng Mai",
      recipientPhone: "0977112201",
      deliveryAddress: "14 Tràng Tiền, Hoàn Kiếm, Hà Nội",
      deliveryDate: "2026-11-11",
      deliverySlot: "14h – 17h",
      deliveryType: "hỏa tốc",
      cardMessage: null,
      orderNotes: null,
      wrappingPaper: "Giấy Kraft mộc",
      voucherCode: null,
      paymentMethod: "cod",
      paymentStatus: "unpaid",
      status: "cancelled",
      shipperId: null,
      shipperName: null,
      trackingCode: null,
      deliveryIssueNote: "Khách đổi lịch bay công tác đột xuất.",
      subtotal: 420000,
      shippingFee: 30000,
      discountAmount: 0,
      totalAmount: 450000,
      createdAt: daysAgo(6),
      items: [
        {
          id: 7,
          orderId: "ord-1007",
          productId: "bo-baby-khong-lo",
          productName: "Bó Baby Trắng Khổng Lồ",
          variantLabel: "Tiêu chuẩn",
          unitPrice: 420000,
          quantity: 1,
          productImage: seededProducts.find((p) => p.id === "bo-baby-khong-lo")!.image,
        },
      ],
    },
  ];

  const users: UserRecord[] = [
    {
      id: superAdminId,
      role: "super_admin",
      username: "admin",
      email: "admin@huongly.vn",
      phone: "0964851720",
      fullName: "Hương Ly · Chủ Sáng Lập",
      passwordHash: adminHash,
      avatarUrl: streets[0]!.src,
      city: "Hà Nội",
      address: "17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội",
      authProvider: "credentials",
      isLocked: false,
      loyaltyTier: "VIP Phố Cổ",
      notes: "Tài khoản Super Admin tối cao của tiệm.",
      lastLoginAt: daysAgo(0),
      createdAt: daysAgo(365),
    },
    {
      id: managerId,
      role: "manager",
      username: "quanly",
      email: "quanly@huongly.vn",
      phone: "0964851721",
      fullName: "Phạm Thu Hà · Quản Lý",
      passwordHash: adminHash,
      avatarUrl: streets[1]!.src,
      city: "Hà Nội",
      address: "17 phố Ngũ Nhạc, Hoàng Mai, Hà Nội",
      authProvider: "credentials",
      isLocked: false,
      loyaltyTier: "Nội bộ",
      notes: "Điều phối đơn hàng & thợ cắm hoa chính.",
      lastLoginAt: daysAgo(1),
      createdAt: daysAgo(180),
    },
    {
      id: salesId,
      role: "sales",
      username: "banhang",
      email: "banhang@huongly.vn",
      phone: "0964851722",
      fullName: "Lê Ngọc Mai · Tư Vấn",
      passwordHash: adminHash,
      avatarUrl: streets[2]!.src,
      city: "Hà Nội",
      address: "Hoàn Kiếm, Hà Nội",
      authProvider: "credentials",
      isLocked: false,
      loyaltyTier: "Nội bộ",
      notes: "Chăm sóc khách hàng & tiếp nhận đặt hoa theo yêu cầu.",
      lastLoginAt: daysAgo(1),
      createdAt: daysAgo(120),
    },
    {
      id: warehouseId,
      role: "warehouse",
      username: "khohoa",
      email: "khohoa@huongly.vn",
      phone: "0964851723",
      fullName: "Trần Minh Tuấn · Thủ Kho Hoa",
      passwordHash: adminHash,
      avatarUrl: streets[3]!.src,
      city: "Hà Nội",
      address: "Tây Hồ, Hà Nội",
      authProvider: "credentials",
      isLocked: false,
      loyaltyTier: "Nội bộ",
      notes: "Kiểm soát kho lạnh & lô hoa cắt sáng sớm Đà Lạt/Mê Linh.",
      lastLoginAt: daysAgo(0),
      createdAt: daysAgo(90),
    },
    {
      id: shipperId,
      role: "shipper",
      username: "giaohoa",
      email: "giaohoa@huongly.vn",
      phone: "0964851724",
      fullName: "Nguyễn Văn Hùng · Giao Hoa Hỏa Tốc",
      passwordHash: adminHash,
      avatarUrl: streets[0]!.src,
      city: "Hà Nội",
      address: "Hai Bà Trưng, Hà Nội",
      authProvider: "credentials",
      isLocked: false,
      loyaltyTier: "Nội bộ",
      notes: "Phụ trách giao hoa nội thành xe bảo quản ẩm.",
      lastLoginAt: daysAgo(0),
      createdAt: daysAgo(60),
    },
    {
      id: customerId,
      role: "customer",
      username: "minhhang",
      email: "khach@huongly.vn",
      phone: "0912345678",
      fullName: "Nguyễn Minh Hằng",
      passwordHash: customerHash,
      avatarUrl: streets[3]!.src,
      city: "Hà Nội",
      address: "24 Hàng Bạc, Hoàn Kiếm, Hà Nội",
      authProvider: "credentials",
      isLocked: false,
      loyaltyTier: "VIP Phố Cổ",
      notes: "Ưa chuộng hồng đỏ & giấy báo xưa Hà Nội.",
      lastLoginAt: daysAgo(1),
      createdAt: daysAgo(30),
    },
    {
      id: customer2Id,
      role: "customer",
      username: "quocbao",
      email: "quocbao@example.vn",
      phone: "0987654321",
      fullName: "Trần Quốc Bảo",
      passwordHash: customerHash,
      avatarUrl: streets[1]!.src,
      city: "Hà Nội",
      address: "12 Phan Đình Phùng, Ba Đình, Hà Nội",
      authProvider: "google",
      isLocked: false,
      loyaltyTier: "Thân thiết",
      notes: null,
      lastLoginAt: daysAgo(3),
      createdAt: daysAgo(12),
    },
    {
      id: customer3Id,
      role: "customer",
      username: "lanphuong",
      email: "lanphuong@example.vn",
      phone: "0904556677",
      fullName: "Phạm Lan Phương",
      passwordHash: customerHash,
      avatarUrl: streets[2]!.src,
      city: "Hà Nội",
      address: "88 Xuân Diệu, Tây Hồ, Hà Nội",
      authProvider: "phone",
      isLocked: false,
      loyaltyTier: "Khách mới",
      notes: null,
      lastLoginAt: daysAgo(0),
      createdAt: daysAgo(0),
    },
  ];

  const floralBatches: FloralBatchRecord[] = [
    {
      id: "batch-01",
      batchCode: "DL-2611-HONGDO",
      supplierName: "Vườn Hoa Langbiang Đà Lạt",
      flowerType: "Hoa hồng đỏ Ecuador & Hồng Ohara",
      importedQty: 240,
      remainingQty: 148,
      spoilageQty: 6,
      unitCost: 14000,
      importedAt: daysAgo(1),
      expiresAt: hoursFromNow(30),
      notes: "Lô hồng sương sớm cấp lạnh chuẩn A+, cần ưu tiên xuất trong 30h.",
    },
    {
      id: "batch-02",
      batchCode: "ML-2611-LYKEP",
      supplierName: "HTX Hoa Tươi Mê Linh",
      flowerType: "Hoa Ly Kép Trắng & Cúc Tana",
      importedQty: 180,
      remainingQty: 112,
      spoilageQty: 2,
      unitCost: 22000,
      importedAt: daysAgo(0),
      expiresAt: hoursFromNow(96),
      notes: "Cành ly 5 tai đều đẹp.",
    },
    {
      id: "batch-03",
      batchCode: "NL-2611-TULIP",
      supplierName: "Nhà Nhập Khẩu Hà Lan NorthFlower",
      flowerType: "Tulip Phấn & Mẫu Đơn",
      importedQty: 90,
      remainingQty: 24,
      spoilageQty: 4,
      unitCost: 48000,
      importedAt: daysAgo(2),
      expiresAt: hoursFromNow(18),
      notes: "Cảnh báo sắp hết hạn tươi — ưu tiên dùng cho đơn trong ngày.",
    },
  ];

  const inventoryMovements: InventoryMovementRecord[] = [
    {
      id: "mov-01",
      productId: "bo-hong-do",
      batchId: "batch-01",
      type: "import",
      quantity: 240,
      unitCost: 14000,
      supplier: "Vườn Hoa Langbiang Đà Lạt",
      note: "Nhập lô sáng sớm 5h30",
      actorName: "Trần Minh Tuấn · Thủ Kho Hoa",
      createdAt: daysAgo(1),
    },
    {
      id: "mov-02",
      productId: "bo-hong-do",
      batchId: "batch-01",
      type: "spoilage",
      quantity: 6,
      unitCost: 14000,
      supplier: "Vườn Hoa Langbiang Đà Lạt",
      note: "6 cành dập cánh ngoài khi vận chuyển",
      actorName: "Trần Minh Tuấn · Thủ Kho Hoa",
      createdAt: daysAgo(0),
    },
  ];

  const vouchers: VoucherRecord[] = [
    {
      id: "vch-01",
      code: "PHOCO10",
      discountType: "percent",
      discountValue: 10,
      minOrderAmount: 500000,
      maxDiscountAmount: 200000,
      usageLimit: 200,
      perCustomerLimit: 2,
      usedCount: 14,
      categoryScope: "all",
      startsAt: daysAgo(15),
      endsAt: hoursFromNow(24 * 60),
      isActive: true,
      createdAt: daysAgo(15),
    },
    {
      id: "vch-02",
      code: "HUONGLY50K",
      discountType: "fixed",
      discountValue: 50000,
      minOrderAmount: 350000,
      maxDiscountAmount: 50000,
      usageLimit: 100,
      perCustomerLimit: 1,
      usedCount: 9,
      categoryScope: "all",
      startsAt: daysAgo(10),
      endsAt: hoursFromNow(24 * 45),
      isActive: true,
      createdAt: daysAgo(10),
    },
  ];

  const paymentTransactions: PaymentTransactionRecord[] = [
    {
      id: "pay-01",
      orderId: "ord-1001",
      orderCode: "HL261101",
      transactionRef: "PAYOS-261101-8892",
      provider: "payos",
      method: "payos",
      amount: 680000,
      status: "paid",
      verifiedBy: "Hương Ly · Chủ Sáng Lập",
      note: "Đối soát webhook PayOS tự động khớp.",
      createdAt: daysAgo(5),
    },
    {
      id: "pay-02",
      orderId: "ord-1002",
      orderCode: "HL261102",
      transactionRef: "VIETQR-MB-261102",
      provider: "vietqr",
      method: "vietqr",
      amount: 1875000,
      status: "paid",
      verifiedBy: "Phạm Thu Hà · Quản Lý",
      note: "Đã nhận tiền về MB Bank 0964851720.",
      createdAt: daysAgo(3),
    },
    {
      id: "pay-03",
      orderId: "ord-1003",
      orderCode: "HL261103",
      transactionRef: "COD-HL261103",
      provider: "cod",
      method: "cod",
      amount: 831000,
      status: "pending",
      verifiedBy: null,
      note: "Thu tiền mặt khi giao hàng.",
      createdAt: daysAgo(1),
    },
  ];

  const customRequests: CustomRequestRecord[] = [
    {
      id: "creq-01",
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
      createdAt: daysAgo(1),
    },
  ];

  const contactMessages: ContactMessageRecord[] = [
    {
      id: "cmsg-01",
      name: "Bùi Thu Thủy",
      phone: "0944556611",
      topic: "Lẵng & giỏ hoa",
      message:
        "Nhờ tiệm tư vấn lẵng hoa chúc mừng kỷ niệm 30 năm thành lập văn phòng vào sáng mai.",
      status: "new",
      createdAt: daysAgo(0),
    },
  ];

  const cmsContents: CmsContentRecord[] = [
    {
      id: "cms-01",
      key: "home-seasonal-banner",
      sectionType: "banner",
      title: "Mùa Thu Phố Cổ · Cúc Họa Mi & Hồng Nhung",
      subtitle: "Hoa cắt sương sớm từ Nhật Tân & Đà Lạt, giao hỏa tốc nội thành 2 giờ.",
      body: "Bộ sưu tập hoa theo mùa được tuyển lựa kỹ càng bởi nghệ nhân Hương Ly tại số 17 Ngũ Nhạc.",
      imageUrl: streets[0]!.src,
      seoTitle: "Hương Ly — Tiệm Hoa Tươi Phố Cổ Hà Nội",
      seoDescription: "Hoa bó nghệ thuật, lẵng hoa khai trương và hoa cưới Hà Nội.",
      isPublished: true,
      updatedAt: daysAgo(2),
    },
    {
      id: "cms-02",
      key: "care-guide-default",
      sectionType: "guide",
      title: "Bí quyết giữ hoa tươi 5–7 ngày trong khí hậu Hà Nội",
      subtitle: "Hướng dẫn chăm hoa sau khi nhận từ tiệm Hương Ly",
      body: "Cắt vát gốc hoa góc 45 độ dưới vòi nước sạch, loại bỏ lá ngập nước và thay nước bình mỗi sáng sớm.",
      imageUrl: streets[2]!.src,
      seoTitle: "Hướng dẫn chăm hoa tươi lâu — Hương Ly",
      seoDescription: "Mẹo giữ hoa hồng, hoa ly, tulip tươi bền đẹp tại nhà.",
      isPublished: true,
      updatedAt: daysAgo(5),
    },
    ...DEFAULT_TINHOA_SEEDS.map((item, idx) => ({
      id: item.id,
      key: item.key,
      sectionType: "news" as const,
      title: item.title,
      subtitle: item.subtitle,
      body: item.body,
      imageUrl: item.imageUrl || streets[idx % streets.length]!.src,
      seoTitle: `${item.title} — Tin hoa Hương Ly`,
      seoDescription: item.subtitle,
      isPublished: true,
      updatedAt: daysAgo(3 + idx),
    })),
  ];

  const adminNotifications: AdminNotificationRecord[] = [
    {
      id: "notif-01",
      type: "order",
      title: "Đơn hoa mới HL261104 (2.500.000đ)",
      message: "Khách Nguyễn Minh Hằng đặt Chậu Lan Hồ Điệp 5 Cành giao tại 105 Nguyễn Du.",
      linkTab: "orders",
      isRead: false,
      createdAt: daysAgo(0),
    },
    {
      id: "notif-02",
      type: "inventory",
      title: "Lô Tulip & Mẫu Đơn sắp hết hạn tươi (< 18h)",
      message: "Lô NL-2611-TULIP còn 24 cành cần ưu tiên cắm đơn trong ngày.",
      linkTab: "inventory",
      isRead: false,
      createdAt: daysAgo(0),
    },
    {
      id: "notif-03",
      type: "contact",
      title: "Lời nhắn liên hệ mới từ Bùi Thu Thủy",
      message: "Cần tư vấn lẵng hoa chúc mừng kỷ niệm 30 năm văn phòng.",
      linkTab: "custom_requests",
      isRead: false,
      createdAt: daysAgo(0),
    },
  ];

  const auditLogs: AuditLogRecord[] = [
    {
      id: "aud-01",
      actorId: superAdminId,
      actorName: "Hương Ly · Chủ Sáng Lập",
      actorRole: "super_admin",
      action: "SYSTEM_INIT",
      module: "settings",
      targetId: "site-settings-1",
      beforeData: null,
      afterData: { hotline: "0964 851 720", activePaymentProvider: "payos" },
      ipAddress: "127.0.0.1",
      createdAt: daysAgo(1),
    },
  ];

  const orderStatusHistory: OrderStatusHistoryRecord[] = [
    {
      id: 1,
      orderId: "ord-1001",
      fromStatus: "pending",
      toStatus: "confirmed",
      changedById: managerId,
      changedByName: "Phạm Thu Hà · Quản Lý",
      note: "Đã xác nhận đơn và thanh toán PayOS.",
      createdAt: daysAgo(5),
    },
    {
      id: 2,
      orderId: "ord-1001",
      fromStatus: "shipping",
      toStatus: "delivered",
      changedById: shipperId,
      changedByName: "Nguyễn Văn Hùng · Giao Hoa Hỏa Tốc",
      note: "Khách đã nhận hoa tận tay tại Hàng Bạc.",
      createdAt: daysAgo(5),
    },
    {
      id: 3,
      orderId: "ord-1002",
      fromStatus: "preparing",
      toStatus: "shipping",
      changedById: shipperId,
      changedByName: "Nguyễn Văn Hùng · Giao Hoa Hỏa Tốc",
      note: "Đã chụp ảnh thành phẩm và xuất phát giao Ba Đình.",
      createdAt: daysAgo(3),
    },
  ];

  return {
    users,
    otpChallenges: [],
    addresses: [
      {
        id: "addr-1",
        userId: customerId,
        label: "Nhà riêng phố cổ",
        recipientName: "Nguyễn Minh Hằng",
        recipientPhone: "0912345678",
        address: "24 Hàng Bạc, Hoàn Kiếm",
        city: "Hà Nội",
        isDefault: true,
      },
      {
        id: "addr-2",
        userId: customerId,
        label: "Văn phòng",
        recipientName: "Công ty Kiến Trúc Phố Cổ",
        recipientPhone: "0911223344",
        address: "105 Nguyễn Du, Hai Bà Trưng",
        city: "Hà Nội",
        isDefault: false,
      },
    ],
    categories,
    products: seededProducts,
    favorites: [
      { userId: customerId, productId: "bo-hong-do" },
      { userId: customerId, productId: "bo-tulip-toi-gian" },
      { userId: superAdminId, productId: "bo-ly-kep" },
    ],
    orders,
    orderStatusHistory,
    floralBatches,
    inventoryMovements,
    vouchers,
    paymentTransactions,
    customRequests,
    contactMessages,
    reviews: defaultSeedReviews.map((r) => ({
      ...r,
      userId: customerId,
      status: "approved" as const,
      adminReply: null,
      repliedAt: null,
    })),
    cmsContents,
    adminNotifications,
    siteSettings: {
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
      seoTitle: "Hương Ly — Hoa tươi cắt mỗi sáng, Hà Nội",
      seoDescription:
        "Tiệm hoa Hương Ly: hoa bó, lẵng hoa, hoa cưới từ vườn Đà Lạt & Mê Linh. Hotline 0964 851 720.",
      updatedAt: daysAgo(1),
    },
    auditLogs,
    reminders: [
      {
        id: "rem-1",
        email: "khach@huongly.vn",
        occasion: "ky-niem",
        eventDate: "2026-12-14",
        lastNotifiedAt: null,
        createdAt: daysAgo(2),
      },
      {
        id: "rem-2",
        email: "quocbao@example.vn",
        occasion: "sinh-nhat",
        eventDate: "2026-12-20",
        lastNotifiedAt: null,
        createdAt: daysAgo(1),
      },
    ],
    chatSessions: [
      {
        id: "cs-demo-1",
        channel: "zalo_cach_1",
        externalUserId: "zalo-demo-0912345678",
        customerName: "Nguyễn Minh Hằng",
        customerPhone: "0912345678",
        botMode: "AUTO",
        muteUntil: null,
        handoverAt: null,
        handoverReason: null,
        recentMessages: [
          {
            role: "user",
            text: "Shop ơi bó Hồng Đỏ Classic hôm nay còn không, giá bao nhiêu?",
            at: daysAgo(0),
          },
          {
            role: "bot",
            text: "Dạ Bó Hồng Đỏ Classic hiện đang sẵn hoa cắt sáng nay, giá 650.000đ kèm thiệp sáp ong và giao hỏa tốc 2h nội thành ạ.",
            at: daysAgo(0),
          },
        ],
        lastSummary: "Khách hỏi Bó Hồng Đỏ Classic giao hỏa tốc.",
        botMessageIds: ["bot-msg-demo-1"],
        createdAt: daysAgo(1),
        updatedAt: daysAgo(0),
      },
      {
        id: "cs-demo-2",
        channel: "zalo_cach_2",
        externalUserId: "zalo-demo-0977112200",
        customerName: "Lê Minh Đức",
        customerPhone: "0977112200",
        botMode: "MANUAL",
        muteUntil: new Date(Date.now() + 25 * 60000).toISOString(),
        handoverAt: daysAgo(0),
        handoverReason: "Khách yêu cầu gặp nhân viên điều chỉnh giờ nhận hoa cưới.",
        recentMessages: [
          {
            role: "user",
            text: "Đơn của mình cần gặp nhân viên điều chỉnh giờ nhận hoa gấp.",
            at: daysAgo(0),
          },
        ],
        lastSummary: "Khách yêu cầu gặp nhân viên điều chỉnh giờ giao đơn hoa.",
        botMessageIds: [],
        createdAt: daysAgo(1),
        updatedAt: daysAgo(0),
      },
    ],
    customerNotifications: [
      {
        id: "cnotif-1",
        userId: customerId,
        customerEmail: "khach@huongly.vn",
        customerPhone: "0912345678",
        type: "order_update",
        title: "Đơn HL261101 đã giao hoàn tất",
        message: "Shipper Nguyễn Văn Hùng đã giao bó hoa tận tay tại 24 Hàng Bạc, Hoàn Kiếm.",
        linkUrl: "/taikhoan?tab=orders",
        isRead: false,
        createdAt: daysAgo(1),
      },
      {
        id: "cnotif-2",
        userId: null,
        customerEmail: "thanhtu@example.vn",
        customerPhone: "0913887766",
        type: "custom_quote",
        title: "Tiệm hoa Hương Ly đã báo giá mẫu đặt riêng",
        message:
          "Báo giá 2.150.000 đ cho bó hoa cưới Mẫu đơn trắng + Hồng David Austin (tặng kèm cài áo chú rể).",
        linkUrl: "/taikhoan?tab=notifications",
        isRead: false,
        createdAt: daysAgo(0),
      },
    ],
    articleMetrics: [
      { slug: "mua-cuc-hoa-mi-da-ve-tren-pho", viewCount: 248, updatedAt: daysAgo(0) },
      { slug: "nam-cach-giu-hoa-tuoi-lau-hon-o-nha", viewCount: 312, updatedAt: daysAgo(0) },
      { slug: "xu-huong-bo-hoa-vuon-dai-2026", viewCount: 185, updatedAt: daysAgo(0) },
    ],
    articleReviews: [
      {
        id: "artrev-1",
        articleSlug: "nam-cach-giu-hoa-tuoi-lau-hon-o-nha",
        authorName: "Nguyễn Minh Hằng",
        rating: 5,
        comment: "Mẹo cắt gốc dưới vòi nước giúp bó ly kép nhà mình tươi trọn cả tuần lễ.",
        createdAt: daysAgo(2),
      },
    ],
    emailDailyUsage: {},
    deliveryZones: DEFAULT_DELIVERY_ZONES.map((z) => ({
      ...z,
      createdAt: daysAgo(5),
      updatedAt: daysAgo(1),
    })),
  };
}

function getMemoryStore(): MemoryStore {
  if (!globalStore.__huongLyStore) {
    globalStore.__huongLyStore = makeInitialStore();
  }
  return globalStore.__huongLyStore;
}

async function tryDb<T>(
  fn: (db: NonNullable<ReturnType<typeof getDb>>) => Promise<T>,
): Promise<T | null> {
  const db = getDb();
  if (!db) return null;
  try {
    return await fn(db);
  } catch (err) {
    console.warn("[Drizzle/Supabase fallback]:", err instanceof Error ? err.message : String(err));
    return null;
  }
}

function safeIso(v: unknown, fallback = new Date().toISOString()): string {
  if (v instanceof Date) {
    return Number.isNaN(v.getTime()) ? fallback : v.toISOString();
  }
  if (typeof v === "string" || typeof v === "number") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? fallback : d.toISOString();
  }
  return fallback;
}

function safeNullableIso(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (v instanceof Date) {
    return Number.isNaN(v.getTime()) ? null : v.toISOString();
  }
  if (typeof v === "string" || typeof v === "number") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  return null;
}

function safeArray<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeRoleName(raw: string): RoleName {
  if (raw === "super_admin") return "super_admin";
  if ((STAFF_ROLES as string[]).includes(raw)) return raw as RoleName;
  return "customer";
}

function mapDbUserRow(row: {
  user: typeof schema.users.$inferSelect;
  roleName: string;
}): UserRecord {
  return {
    id: row.user.id,
    role: normalizeRoleName(row.roleName),
    username: row.user.username,
    email: row.user.email,
    phone: row.user.phone,
    fullName: row.user.fullName,
    passwordHash: row.user.passwordHash,
    avatarUrl: row.user.avatarUrl ? normalizeMediaUrl(row.user.avatarUrl) : null,
    city: row.user.city,
    address: row.user.address,
    authProvider: row.user.authProvider,
    isLocked: row.user.isLocked,
    loyaltyTier: row.user.loyaltyTier,
    notes: row.user.notes,
    lastLoginAt: safeNullableIso(row.user.lastLoginAt),
    createdAt: safeIso(row.user.createdAt),
  };
}

export async function authenticateUser(
  identifier: string,
  password: string,
): Promise<UserRecord | null> {
  const clean = identifier.trim().toLowerCase();
  if (!clean || !password) return null;

  const dbUser = await tryDb(async (db) => {
    const rows = await db
      .select({ user: schema.users, roleName: schema.roles.name })
      .from(schema.users)
      .innerJoin(schema.roles, eq(schema.users.roleId, schema.roles.id))
      .where(
        or(
          eq(sql`lower(${schema.users.email})`, clean),
          eq(sql`lower(${schema.users.username})`, clean),
          eq(schema.users.phone, identifier.trim()),
        ),
      )
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const valid = await bcrypt.compare(password, row.user.passwordHash);
    if (!valid) return null;
    await db
      .update(schema.users)
      .set({ lastLoginAt: new Date() })
      .where(eq(schema.users.id, row.user.id));
    return mapDbUserRow(row);
  });
  if (dbUser) return dbUser;

  const store = getMemoryStore();
  const memUser = store.users.find(
    (u) =>
      u.email.toLowerCase() === clean ||
      u.username.toLowerCase() === clean ||
      (u.phone && u.phone === identifier.trim()),
  );
  if (!memUser) return null;
  const ok = await bcrypt.compare(password, memUser.passwordHash);
  if (!ok) return null;
  memUser.lastLoginAt = new Date().toISOString();
  return memUser;
}

export async function registerUser(input: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<{ ok: true; user: UserRecord } | { ok: false; message: string }> {
  const email = input.email.trim().toLowerCase();
  const username =
    email.split("@")[0]!.replace(/[^a-z0-9_]/gi, "") + Math.floor(100 + Math.random() * 900);
  const passwordHash = await bcrypt.hash(input.password, 10);

  const dbResult = await tryDb(async (db) => {
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(sql`lower(${schema.users.email})`, email))
      .limit(1);
    if (existing.length > 0) return { conflict: true as const };

    let customerRole = (
      await db.select().from(schema.roles).where(eq(schema.roles.name, "customer")).limit(1)
    )[0];
    if (!customerRole) {
      [customerRole] = await db
        .insert(schema.roles)
        .values({ name: "customer", description: "Khách hàng" })
        .returning();
    }

    const [created] = await db
      .insert(schema.users)
      .values({
        roleId: customerRole!.id,
        username,
        email,
        phone: input.phone?.trim() || null,
        fullName: input.fullName.trim(),
        passwordHash,
        avatarUrl: null,
        city: "Hà Nội",
        authProvider: "credentials",
      })
      .returning();

    return {
      conflict: false as const,
      user: {
        id: created!.id,
        role: "customer" as RoleName,
        username: created!.username,
        email: created!.email,
        phone: created!.phone,
        fullName: created!.fullName,
        passwordHash: created!.passwordHash,
        avatarUrl: created!.avatarUrl,
        city: created!.city,
        address: created!.address,
        authProvider: created!.authProvider,
        isLocked: created!.isLocked,
        loyaltyTier: created!.loyaltyTier,
        notes: created!.notes,
        lastLoginAt: null,
        createdAt: safeIso(created!.createdAt),
      },
    };
  });

  if (dbResult) {
    if (dbResult.conflict) return { ok: false, message: "Email này đã được đăng ký trước đó." };
    await createAdminNotification({
      type: "customer",
      title: `Khách hàng mới đăng ký: ${dbResult.user.fullName}`,
      message: `${dbResult.user.email} vừa mở sổ khách quen.`,
      linkTab: "customers",
    });
    return { ok: true, user: dbResult.user };
  }

  const store = getMemoryStore();
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    return { ok: false, message: "Email này đã được đăng ký trước đó." };
  }
  const newUser: UserRecord = {
    id: crypto.randomUUID(),
    role: "customer",
    username,
    email,
    phone: input.phone?.trim() || null,
    fullName: input.fullName.trim(),
    passwordHash,
    avatarUrl: null,
    city: "Hà Nội",
    address: null,
    authProvider: "credentials",
    isLocked: false,
    loyaltyTier: "Khách mới",
    notes: null,
    lastLoginAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  store.users.push(newUser);
  await createAdminNotification({
    type: "customer",
    title: `Khách hàng mới đăng ký: ${newUser.fullName}`,
    message: `${newUser.email} vừa mở sổ khách quen.`,
    linkTab: "customers",
  });
  return { ok: true, user: newUser };
}

export function normalizePhoneVariants(raw: string): string[] {
  const compact = raw.trim().replace(/[\s().-]+/g, "");
  if (!compact) return [];
  const digits = compact.replace(/[^0-9]/g, "");
  const variants = new Set<string>([raw.trim(), compact]);
  if (digits.startsWith("84") && digits.length >= 10) {
    const local = `0${digits.slice(2)}`;
    variants.add(local);
    variants.add(`+84${digits.slice(2)}`);
    variants.add(`84${digits.slice(2)}`);
  } else if (digits.startsWith("0") && digits.length >= 9) {
    variants.add(digits);
    variants.add(`+84${digits.slice(1)}`);
    variants.add(`84${digits.slice(1)}`);
  } else if (digits.length >= 9) {
    variants.add(digits);
    variants.add(`0${digits}`);
    variants.add(`+84${digits}`);
  }
  return Array.from(variants);
}

export function normalizeStoredVnPhone(raw: string): string {
  const compact = raw.trim().replace(/[\s().-]+/g, "");
  const digits = compact.replace(/[^0-9]/g, "");
  if (digits.startsWith("84") && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  if (digits.startsWith("0") && digits.length >= 9) {
    return digits;
  }
  return compact;
}

export async function findUserByIdentifier(identifier: string): Promise<UserRecord | null> {
  const trimmed = identifier.trim();
  const clean = trimmed.toLowerCase();
  if (!clean) return null;
  const phoneVariants = normalizePhoneVariants(trimmed);

  const dbUser = await tryDb(async (db) => {
    const phoneChecks = phoneVariants.map((p) => eq(schema.users.phone, p));
    const rows = await db
      .select({ user: schema.users, roleName: schema.roles.name })
      .from(schema.users)
      .innerJoin(schema.roles, eq(schema.users.roleId, schema.roles.id))
      .where(
        or(
          eq(sql`lower(${schema.users.email})`, clean),
          eq(sql`lower(${schema.users.username})`, clean),
          ...phoneChecks,
        ),
      )
      .limit(1);
    return rows[0] ? mapDbUserRow(rows[0]) : null;
  });
  if (dbUser) return dbUser;

  const store = getMemoryStore();
  return (
    store.users.find((u) => {
      if (u.email.toLowerCase() === clean || u.username.toLowerCase() === clean) return true;
      if (!u.phone) return false;
      const uVariants = normalizePhoneVariants(u.phone);
      return phoneVariants.some((p) => uVariants.includes(p));
    }) ?? null
  );
}

export async function oauthOrOtpLogin(input: {
  provider: "google" | "facebook" | "phone" | "email_otp";
  identifier: string;
  fullName?: string;
  avatarUrl?: string | null;
}): Promise<UserRecord> {
  const clean = input.identifier.trim().toLowerCase();
  const isPhone = input.provider === "phone";
  const cleanPhone = isPhone
    ? normalizeStoredVnPhone(input.identifier)
    : input.identifier.trim().replace(/\s+/g, "");
  const phoneVariants = isPhone ? normalizePhoneVariants(input.identifier) : [];
  const email = isPhone ? `${cleanPhone.replace(/[^0-9]/g, "")}@phone.huongly.vn` : clean;
  const fullName =
    input.fullName?.trim() ||
    (isPhone ? `Khách ${cleanPhone.slice(-4)}` : clean.split("@")[0] || "Khách Hương Ly");
  const incomingAvatar = input.avatarUrl?.trim() || null;

  const dbUser = await tryDb(async (db) => {
    const existing = await db
      .select({ user: schema.users, roleName: schema.roles.name })
      .from(schema.users)
      .innerJoin(schema.roles, eq(schema.users.roleId, schema.roles.id))
      .where(
        isPhone
          ? or(...phoneVariants.map((p) => eq(schema.users.phone, p)))
          : eq(sql`lower(${schema.users.email})`, email),
      )
      .limit(1);
    if (existing[0]) {
      const currentAvatar = existing[0].user.avatarUrl || "";
      const hasCustomUploadedAvatar = currentAvatar.startsWith("/uploads/avatars/");
      const nextAvatar =
        incomingAvatar && !hasCustomUploadedAvatar ? incomingAvatar : existing[0].user.avatarUrl;
      await db
        .update(schema.users)
        .set({
          lastLoginAt: new Date(),
          ...(input.fullName?.trim() ? { fullName: input.fullName.trim() } : {}),
          ...(nextAvatar !== existing[0].user.avatarUrl ? { avatarUrl: nextAvatar } : {}),
        })
        .where(eq(schema.users.id, existing[0].user.id));
      return mapDbUserRow({
        ...existing[0],
        user: {
          ...existing[0].user,
          ...(input.fullName?.trim() ? { fullName: input.fullName.trim() } : {}),
          avatarUrl: nextAvatar,
        },
      });
    }

    let customerRole = (
      await db.select().from(schema.roles).where(eq(schema.roles.name, "customer")).limit(1)
    )[0];
    if (!customerRole) {
      [customerRole] = await db
        .insert(schema.roles)
        .values({ name: "customer", description: "Khách hàng" })
        .returning();
    }
    const passwordHash = await bcrypt.hash(crypto.randomUUID(), 10);
    const [created] = await db
      .insert(schema.users)
      .values({
        roleId: customerRole!.id,
        username: `${input.provider}_${Date.now().toString(36)}`,
        email,
        phone: isPhone ? cleanPhone : null,
        fullName,
        passwordHash,
        avatarUrl: incomingAvatar,
        city: "Hà Nội",
        authProvider: input.provider,
        lastLoginAt: new Date(),
      })
      .returning();

    return {
      id: created!.id,
      role: "customer" as RoleName,
      username: created!.username,
      email: created!.email,
      phone: created!.phone,
      fullName: created!.fullName,
      passwordHash: created!.passwordHash,
      avatarUrl: created!.avatarUrl,
      city: created!.city,
      address: created!.address,
      authProvider: created!.authProvider,
      isLocked: created!.isLocked,
      loyaltyTier: created!.loyaltyTier,
      notes: created!.notes,
      lastLoginAt: safeNullableIso(created!.lastLoginAt),
      createdAt: safeIso(created!.createdAt),
    };
  });
  if (dbUser) return dbUser;

  const store = getMemoryStore();
  const found = store.users.find((u) => {
    if (isPhone) {
      if (!u.phone) return false;
      const uVariants = normalizePhoneVariants(u.phone);
      return phoneVariants.some((p) => uVariants.includes(p));
    }
    return u.email.toLowerCase() === email;
  });
  if (found) {
    found.lastLoginAt = new Date().toISOString();
    if (input.fullName?.trim()) found.fullName = input.fullName.trim();
    const hasCustomUploadedAvatar = (found.avatarUrl || "").startsWith("/uploads/avatars/");
    if (incomingAvatar && !hasCustomUploadedAvatar) {
      found.avatarUrl = incomingAvatar;
    }
    return found;
  }

  const created: UserRecord = {
    id: crypto.randomUUID(),
    role: "customer",
    username: `${input.provider}_${Date.now().toString(36)}`,
    email,
    phone: isPhone ? cleanPhone : null,
    fullName,
    passwordHash: await bcrypt.hash(crypto.randomUUID(), 10),
    avatarUrl: incomingAvatar,
    city: "Hà Nội",
    address: null,
    authProvider: input.provider,
    isLocked: false,
    loyaltyTier: "Khách mới",
    notes: null,
    lastLoginAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  store.users.push(created);
  await createAdminNotification({
    type: "customer",
    title: `Khách hàng mới qua ${input.provider.toUpperCase()}`,
    message: `${created.fullName} (${created.phone || created.email}) vừa gia nhập tiệm.`,
    linkTab: "customers",
  });
  return created;
}

export async function createOtpChallenge(input: {
  channel: "sms" | "email";
  target: string;
  code: string;
  ttlMinutes?: number;
}): Promise<OtpChallengeRecord> {
  const target = input.target.trim().toLowerCase();
  const expiresAt = new Date(Date.now() + (input.ttlMinutes ?? 10) * 60000);

  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.otpChallenges)
      .values({
        channel: input.channel,
        target,
        code: input.code,
        attempts: 0,
        expiresAt,
      })
      .returning();
    return {
      id: created!.id,
      channel: created!.channel as "sms" | "email",
      target: created!.target,
      code: created!.code,
      attempts: created!.attempts,
      expiresAt: safeIso(created!.expiresAt),
      createdAt: safeIso(created!.createdAt),
    };
  });
  if (dbRow) return dbRow;

  const rec: OtpChallengeRecord = {
    id: crypto.randomUUID(),
    channel: input.channel,
    target,
    code: input.code,
    attempts: 0,
    expiresAt: expiresAt.toISOString(),
    createdAt: new Date().toISOString(),
  };
  getMemoryStore().otpChallenges.unshift(rec);
  return rec;
}

export async function verifyOtpChallengeRecord(input: {
  channel: "sms" | "email";
  target: string;
  code: string;
}): Promise<{ ok: boolean; reason?: string }> {
  const target = input.target.trim().toLowerCase();
  const cleanCode = input.code.trim();

  // Always accept standard Demo Sandbox OTP when external provider keys are empty
  const hasRealSmsKeys = Boolean(process.env["NEXT_PUBLIC_FIREBASE_API_KEY"]?.trim());
  const hasRealEmailKeys = Boolean(
    process.env["BREVO_API_KEY"]?.trim() ||
    process.env["RESEND_API_KEY"]?.trim() ||
    (process.env["MAILJET_API_KEY"]?.trim() && process.env["MAILJET_SECRET_KEY"]?.trim()) ||
    process.env["MAILERSEND_API_KEY"]?.trim() ||
    process.env["SMTP2GO_API_KEY"]?.trim() ||
    process.env["POSTMARK_SERVER_TOKEN"]?.trim() ||
    (process.env["MAILGUN_API_KEY"]?.trim() && process.env["MAILGUN_DOMAIN"]?.trim()) ||
    process.env["SMTP_HOST"]?.trim(),
  );
  const allowSandboxFallback =
    (input.channel === "sms" && !hasRealSmsKeys) ||
    (input.channel === "email" && !hasRealEmailKeys);
  if (allowSandboxFallback && cleanCode === "170603") {
    return { ok: true };
  }

  const dbRes = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.otpChallenges)
      .where(
        and(
          eq(schema.otpChallenges.channel, input.channel),
          eq(schema.otpChallenges.target, target),
        ),
      )
      .orderBy(desc(schema.otpChallenges.createdAt))
      .limit(1);
    const row = rows[0];
    if (!row) return { ok: false, reason: "Chưa có mã OTP cho thông tin này." };
    if (row.expiresAt.getTime() < Date.now()) {
      return { ok: false, reason: "Mã OTP đã hết hạn, vui lòng yêu cầu gửi lại." };
    }
    if (row.attempts >= 5) {
      return { ok: false, reason: "Bạn đã nhập sai quá 5 lần, vui lòng gửi mã mới." };
    }
    if (row.code !== cleanCode) {
      await db
        .update(schema.otpChallenges)
        .set({ attempts: row.attempts + 1 })
        .where(eq(schema.otpChallenges.id, row.id));
      return { ok: false, reason: "Mã OTP 6 chữ số chưa chính xác." };
    }
    await db.delete(schema.otpChallenges).where(eq(schema.otpChallenges.id, row.id));
    return { ok: true };
  });
  if (dbRes) return dbRes;

  const store = getMemoryStore();
  const match = store.otpChallenges.find((c) => c.channel === input.channel && c.target === target);
  if (!match) return { ok: false, reason: "Chưa có mã OTP cho thông tin này." };
  if (new Date(match.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "Mã OTP đã hết hạn, vui lòng gửi lại mã." };
  }
  if (match.attempts >= 5) {
    return { ok: false, reason: "Bạn đã thử quá 5 lần, vui lòng yêu cầu mã mới." };
  }
  if (match.code !== cleanCode) {
    match.attempts += 1;
    return { ok: false, reason: "Mã OTP 6 chữ số chưa chính xác." };
  }
  store.otpChallenges = store.otpChallenges.filter((c) => c.id !== match.id);
  return { ok: true };
}

export async function getUserById(userId: string): Promise<UserRecord | null> {
  const dbUser = await tryDb(async (db) => {
    const rows = await db
      .select({ user: schema.users, roleName: schema.roles.name })
      .from(schema.users)
      .innerJoin(schema.roles, eq(schema.users.roleId, schema.roles.id))
      .where(eq(schema.users.id, userId))
      .limit(1);
    const row = rows[0];
    return row ? mapDbUserRow(row) : null;
  });
  if (dbUser) return dbUser;
  return getMemoryStore().users.find((u) => u.id === userId) ?? null;
}

export async function updateUserProfile(
  userId: string,
  patch: {
    fullName?: string;
    email?: string;
    phone?: string;
    city?: string;
    address?: string;
    avatarUrl?: string | null;
  },
): Promise<UserRecord | null> {
  const cleanEmail = patch.email !== undefined ? patch.email.trim().toLowerCase() : undefined;
  if (cleanEmail !== undefined && !cleanEmail.includes("@")) {
    throw new Error("INVALID_EMAIL");
  }

  const dbUpdated = await tryDb(async (db) => {
    if (cleanEmail) {
      const conflict = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(and(eq(sql`lower(${schema.users.email})`, cleanEmail), ne(schema.users.id, userId)))
        .limit(1);
      if (conflict.length > 0) {
        throw new Error("EMAIL_CONFLICT");
      }
    }
    await db
      .update(schema.users)
      .set({
        ...(patch.fullName !== undefined ? { fullName: patch.fullName.trim() } : {}),
        ...(cleanEmail !== undefined ? { email: cleanEmail } : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone.trim() || null } : {}),
        ...(patch.city !== undefined ? { city: patch.city.trim() || "Hà Nội" } : {}),
        ...(patch.address !== undefined ? { address: patch.address.trim() || null } : {}),
        ...(patch.avatarUrl !== undefined
          ? { avatarUrl: patch.avatarUrl ? patch.avatarUrl.trim() : null }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));
    return getUserById(userId);
  });
  if (dbUpdated) return dbUpdated;

  const store = getMemoryStore();
  if (cleanEmail) {
    const conflict = store.users.find(
      (x) => x.id !== userId && x.email.toLowerCase() === cleanEmail,
    );
    if (conflict) {
      throw new Error("EMAIL_CONFLICT");
    }
  }
  const u = store.users.find((x) => x.id === userId);
  if (!u) return null;
  if (patch.fullName !== undefined) u.fullName = patch.fullName.trim();
  if (cleanEmail !== undefined) u.email = cleanEmail;
  if (patch.phone !== undefined) u.phone = patch.phone.trim() || null;
  if (patch.city !== undefined) u.city = patch.city.trim() || "Hà Nội";
  if (patch.address !== undefined) u.address = patch.address.trim() || null;
  if (patch.avatarUrl !== undefined) u.avatarUrl = patch.avatarUrl ? patch.avatarUrl.trim() : null;
  return u;
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: boolean; message: string }> {
  const user = await getUserById(userId);
  if (!user) return { ok: false, message: "Không tìm thấy tài khoản." };
  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) return { ok: false, message: "Mật khẩu hiện tại chưa chính xác." };
  const nextHash = await bcrypt.hash(newPassword, 10);

  const dbDone = await tryDb(async (db) => {
    await db
      .update(schema.users)
      .set({ passwordHash: nextHash, updatedAt: new Date() })
      .where(eq(schema.users.id, userId));
    return true;
  });
  if (!dbDone) {
    const u = getMemoryStore().users.find((x) => x.id === userId);
    if (u) u.passwordHash = nextHash;
  }
  return { ok: true, message: "Đã cập nhật mật khẩu thành công." };
}

export async function getUserAddresses(userId: string): Promise<AddressRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.userAddresses)
      .where(eq(schema.userAddresses.userId, userId))
      .orderBy(desc(schema.userAddresses.isDefault));
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      label: r.label,
      recipientName: r.recipientName,
      recipientPhone: r.recipientPhone,
      address: r.address,
      city: r.city,
      isDefault: r.isDefault,
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().addresses.filter((a) => a.userId === userId);
}

export async function addUserAddress(
  userId: string,
  input: Omit<AddressRecord, "id" | "userId">,
): Promise<AddressRecord> {
  const dbRow = await tryDb(async (db) => {
    if (input.isDefault) {
      await db
        .update(schema.userAddresses)
        .set({ isDefault: false })
        .where(eq(schema.userAddresses.userId, userId));
    }
    const [created] = await db
      .insert(schema.userAddresses)
      .values({ userId, ...input })
      .returning();
    return {
      id: created!.id,
      userId: created!.userId,
      label: created!.label,
      recipientName: created!.recipientName,
      recipientPhone: created!.recipientPhone,
      address: created!.address,
      city: created!.city,
      isDefault: created!.isDefault,
    };
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  if (input.isDefault) {
    store.addresses.filter((a) => a.userId === userId).forEach((a) => (a.isDefault = false));
  }
  const created: AddressRecord = { id: `addr-${Date.now()}`, userId, ...input };
  store.addresses.push(created);
  return created;
}

export async function deleteUserAddress(userId: string, addressId: string): Promise<void> {
  const done = await tryDb(async (db) => {
    await db
      .delete(schema.userAddresses)
      .where(and(eq(schema.userAddresses.id, addressId), eq(schema.userAddresses.userId, userId)));
    return true;
  });
  if (!done) {
    const store = getMemoryStore();
    store.addresses = store.addresses.filter((a) => !(a.id === addressId && a.userId === userId));
  }
}

export async function getUserFavorites(userId: string): Promise<ProductRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const favs = await db
      .select({ productId: schema.userFavorites.productId })
      .from(schema.userFavorites)
      .where(eq(schema.userFavorites.userId, userId));
    const ids = new Set(favs.map((f) => f.productId));
    const all = await listProducts({ includeHidden: true });
    return all.filter((p) => ids.has(p.id));
  });
  if (dbRows) return dbRows;

  const store = getMemoryStore();
  const ids = new Set(store.favorites.filter((f) => f.userId === userId).map((f) => f.productId));
  return store.products.filter((p) => ids.has(p.id));
}

export async function toggleUserFavorite(
  userId: string,
  productId: string,
): Promise<{ favorited: boolean; ids: string[] }> {
  const dbRes = await tryDb(async (db) => {
    const existing = await db
      .select()
      .from(schema.userFavorites)
      .where(
        and(eq(schema.userFavorites.userId, userId), eq(schema.userFavorites.productId, productId)),
      )
      .limit(1);
    let favorited = false;
    if (existing.length > 0) {
      await db
        .delete(schema.userFavorites)
        .where(
          and(
            eq(schema.userFavorites.userId, userId),
            eq(schema.userFavorites.productId, productId),
          ),
        );
    } else {
      await db.insert(schema.userFavorites).values({ userId, productId }).onConflictDoNothing();
      favorited = true;
    }
    const allFavs = await db
      .select({ productId: schema.userFavorites.productId })
      .from(schema.userFavorites)
      .where(eq(schema.userFavorites.userId, userId));
    return { favorited, ids: allFavs.map((f) => f.productId) };
  });
  if (dbRes) return dbRes;

  const store = getMemoryStore();
  const idx = store.favorites.findIndex((f) => f.userId === userId && f.productId === productId);
  let favorited = false;
  if (idx >= 0) {
    store.favorites.splice(idx, 1);
  } else {
    store.favorites.push({ userId, productId });
    favorited = true;
  }
  return {
    favorited,
    ids: store.favorites.filter((f) => f.userId === userId).map((f) => f.productId),
  };
}

export async function listCategories(includeHidden = true): Promise<CategoryRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db.select().from(schema.categories).orderBy(schema.categories.sortOrder);
    if (!rows.length) return null;
    return rows.map((c) => ({
      ...c,
      image: c.image ? normalizeMediaUrl(c.image) : null,
    }));
  });
  const list = dbRows ?? getMemoryStore().categories;
  return includeHidden ? list : list.filter((c) => c.isVisible);
}

export async function createCategory(
  input: Omit<
    CategoryRecord,
    "id" | "parentId" | "image" | "metaTitle" | "metaDescription" | "isVisible"
  > &
    Partial<
      Pick<CategoryRecord, "parentId" | "image" | "metaTitle" | "metaDescription" | "isVisible">
    >,
): Promise<CategoryRecord> {
  const payload = {
    parentId: input.parentId ?? null,
    slug: input.slug,
    name: input.name,
    label: input.label,
    intro: input.intro,
    image: input.image ?? streets[0]!.src,
    metaTitle: input.metaTitle ?? `${input.name} — Hương Ly`,
    metaDescription: input.metaDescription ?? input.intro,
    isVisible: input.isVisible ?? true,
    popout: input.popout,
    sortOrder: input.sortOrder,
  };
  const dbRow = await tryDb(async (db) => {
    const [created] = await db.insert(schema.categories).values(payload).returning();
    return created!;
  });
  if (dbRow) return dbRow;
  const store = getMemoryStore();
  const created: CategoryRecord = { id: store.categories.length + 1, ...payload };
  store.categories.push(created);
  return created;
}

export async function updateCategory(
  id: number,
  patch: Partial<Omit<CategoryRecord, "id">>,
): Promise<CategoryRecord | null> {
  const dbRow = await tryDb(async (db) => {
    const [updated] = await db
      .update(schema.categories)
      .set(patch)
      .where(eq(schema.categories.id, id))
      .returning();
    return updated ?? null;
  });
  if (dbRow) return dbRow;
  const store = getMemoryStore();
  const found = store.categories.find((c) => c.id === id);
  if (!found) return null;
  Object.assign(found, patch);
  return found;
}

export async function deleteCategory(id: number): Promise<void> {
  const done = await tryDb(async (db) => {
    await db.delete(schema.categories).where(eq(schema.categories.id, id));
    return true;
  });
  if (!done) {
    const store = getMemoryStore();
    store.categories = store.categories.filter((c) => c.id !== id);
  }
}

export async function listProducts(filters?: {
  category?: string;
  q?: string;
  includeHidden?: boolean;
}): Promise<ProductRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select({ product: schema.products, cat: schema.categories })
      .from(schema.products)
      .innerJoin(schema.categories, eq(schema.products.categoryId, schema.categories.id));
    if (!rows.length) return null;
    const variants = await db.select().from(schema.productVariants);
    return rows.map((r) => ({
      id: r.product.id,
      sku: r.product.sku,
      slug: r.product.slug,
      categorySlug: r.cat.slug,
      categoryName: r.cat.name,
      name: r.product.name,
      costPrice: r.product.costPrice,
      price: r.product.price,
      originalPrice: r.product.originalPrice,
      stock: r.product.stock,
      soldCount: r.product.soldCount,
      species: safeArray<string>(r.product.species),
      colors: safeArray<string>(r.product.colors),
      sizes: safeArray<string>(r.product.sizes),
      attrs:
        r.product.attrs && typeof r.product.attrs === "object" && !Array.isArray(r.product.attrs)
          ? r.product.attrs
          : {},
      image: normalizeMediaUrl(r.product.image),
      thumb: r.product.thumb ? normalizeMediaUrl(r.product.thumb) : null,
      gallery: safeArray<string>(r.product.gallery)
        .map((g) => normalizeMediaUrl(g))
        .filter(Boolean),
      videoUrl: r.product.videoUrl ? normalizeMediaUrl(r.product.videoUrl) : null,
      tag: r.product.tag,
      desc: r.product.desc,
      story: r.product.story,
      careNote: r.product.careNote,
      origin: r.product.origin ?? "Đà Lạt & Nhật Tân",
      scentProfile: r.product.scentProfile ?? "Thanh khiết tự nhiên",
      freshnessDays: r.product.freshnessDays ?? "3–5 ngày",
      dimensions: r.product.dimensions ?? "Cao 45–55 cm",
      isVisible: r.product.isVisible,
      isFeatured: r.product.isFeatured,
      isBestseller: r.product.isBestseller,
      isPreorder: r.product.isPreorder,
      variants: variants
        .filter((v) => v.productId === r.product.id)
        .map((v) => ({
          id: v.variantKey,
          groupName: v.groupName,
          label: v.label,
          surcharge: v.surcharge,
          stock: v.stock,
        })),
    }));
  });

  let list = dbRows ?? getMemoryStore().products;
  if (!filters?.includeHidden) {
    list = list.filter((p) => p.isVisible);
  }
  if (filters?.category) {
    list = list.filter((p) => p.categorySlug === filters.category);
  }
  if (filters?.q) {
    const foldVi = (val: string) =>
      val
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d");
    const q = filters.q.trim().toLowerCase();
    const qFold = foldVi(q);
    const buildHaystack = (p: ProductRecord) => {
      const attrValues = Object.values(p.attrs ?? {}).flat();
      return [
        p.name,
        p.id,
        p.sku ?? "",
        p.categoryName,
        p.categorySlug,
        p.desc,
        p.scentProfile,
        ...p.species,
        ...p.colors,
        ...attrValues,
      ]
        .join(" ")
        .toLowerCase();
    };
    const scoreProduct = (p: ProductRecord) => {
      const nameFold = foldVi(p.name);
      const specAttrsFold = foldVi(
        [...p.species, ...p.colors, ...Object.values(p.attrs ?? {}).flat()].join(" "),
      );
      if (
        nameFold.includes(qFold) ||
        p.id.toLowerCase().includes(q) ||
        (p.sku?.toLowerCase().includes(q) ?? false)
      ) {
        return 3;
      }
      if (specAttrsFold.includes(qFold)) return 2;
      return 1;
    };
    const exactMatches = list
      .filter((p) => {
        const hay = buildHaystack(p);
        return hay.includes(q) || foldVi(hay).includes(qFold);
      })
      .sort((a, b) => scoreProduct(b) - scoreProduct(a));
    if (exactMatches.length > 0) {
      list = exactMatches;
    } else {
      const tokens = qFold
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2);
      if (tokens.length > 0) {
        list = list
          .map((p) => {
            const hayFold = foldVi(buildHaystack(p));
            const nameFold = foldVi(p.name);
            const hits = tokens.filter((t) => hayFold.includes(t)).length;
            const nameHits = tokens.filter((t) => nameFold.includes(t)).length;
            return { p, hits, score: hits * 2 + nameHits * 3 };
          })
          .filter(
            (entry) =>
              entry.hits >= Math.min(tokens.length, 2) || (tokens.length === 1 && entry.hits === 1),
          )
          .sort((a, b) => b.score - a.score)
          .map((entry) => entry.p);
      } else {
        list = [];
      }
    }
  }
  return list;
}

export async function getProductBySlug(slug: string): Promise<ProductRecord | null> {
  const all = await listProducts({ includeHidden: true });
  return all.find((p) => p.slug === slug || p.id === slug) ?? null;
}

function buildProductAttrs(params: {
  existingAttrs?: Record<string, string[]> | undefined;
  species: string[];
  colors: string[];
  categorySlug: string;
  scentProfile?: string | undefined;
}): Record<string, string[]> {
  const next: Record<string, string[]> = { ...(params.existingAttrs ?? {}) };
  if (params.species.length > 0) {
    next["flower"] = params.species;
    if (params.categorySlug === "hoa-kho-hoai-niem") {
      next["dried"] = params.species;
    }
  }
  if (params.colors.length > 0) {
    next["color"] = params.colors;
  }
  if (params.categorySlug === "nen-sap-thom-phu-kien" && params.scentProfile?.trim()) {
    next["scent"] = [params.scentProfile.trim()];
  }
  return next;
}

export async function createProduct(input: {
  id?: string;
  sku?: string;
  name: string;
  categorySlug: string;
  costPrice?: number;
  price: number;
  originalPrice?: number | null;
  stock: number;
  desc: string;
  species?: string[];
  colors?: string[];
  sizes?: string[];
  scentProfile?: string;
  tag?: string | null;
  image?: string;
  isVisible?: boolean;
  isFeatured?: boolean;
  isBestseller?: boolean;
}): Promise<ProductRecord> {
  const slug =
    input.id?.trim() ||
    input.name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") +
      "-" +
      Date.now().toString(36).slice(-4);
  const categories = await listCategories(true);
  const cat = categories.find((c) => c.slug === input.categorySlug) ?? categories[0]!;
  const fallbackImage = input.image?.trim() || getMemoryStore().products[0]!.image;
  const sku = input.sku?.trim() || `HL-${Date.now().toString().slice(-4)}`;
  const costPrice = input.costPrice ?? Math.round((input.price * 0.56) / 1000) * 1000;
  const normalizedOriginal =
    input.originalPrice && input.originalPrice > input.price ? input.originalPrice : null;
  const speciesList = (input.species ?? []).map((s) => s.trim()).filter(Boolean);
  const colorsList = (input.colors ?? []).map((c) => c.trim()).filter(Boolean);
  const sizesList = input.sizes && input.sizes.length > 0 ? input.sizes : ["Tiêu chuẩn"];
  const scent = input.scentProfile?.trim() || "Thanh khiết tự nhiên";
  const attrs = buildProductAttrs({
    species: speciesList,
    colors: colorsList,
    categorySlug: cat.slug,
    scentProfile: input.scentProfile,
  });

  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.products)
      .values({
        id: slug,
        sku,
        slug,
        categoryId: cat.id,
        name: input.name.trim(),
        costPrice,
        price: input.price,
        originalPrice: normalizedOriginal,
        stock: input.stock,
        desc: input.desc.trim(),
        species: speciesList,
        colors: colorsList,
        sizes: sizesList,
        attrs,
        scentProfile: scent,
        image: fallbackImage,
        gallery: [fallbackImage],
        tag: input.tag ?? null,
        isVisible: input.isVisible ?? true,
        isFeatured: input.isFeatured ?? false,
        isBestseller: input.isBestseller ?? false,
      })
      .returning();
    return {
      id: created!.id,
      sku: created!.sku,
      slug: created!.slug,
      categorySlug: cat.slug,
      categoryName: cat.name,
      name: created!.name,
      costPrice: created!.costPrice,
      price: created!.price,
      originalPrice: created!.originalPrice,
      stock: created!.stock,
      soldCount: 0,
      species: created!.species ?? [],
      colors: created!.colors ?? [],
      sizes: created!.sizes ?? [],
      attrs,
      image: created!.image,
      thumb: null,
      gallery: [created!.image],
      videoUrl: null,
      tag: created!.tag,
      desc: created!.desc,
      story: null,
      careNote: null,
      origin: "Đà Lạt & Vườn Nhật Tân",
      scentProfile: created!.scentProfile ?? scent,
      freshnessDays: "3–5 ngày",
      dimensions: "Cao 45–55 cm",
      isVisible: created!.isVisible,
      isFeatured: created!.isFeatured,
      isBestseller: created!.isBestseller,
      isPreorder: false,
      variants: [],
    };
  });
  if (dbRow) return dbRow;

  const record: ProductRecord = {
    id: slug,
    sku,
    slug,
    categorySlug: cat.slug,
    categoryName: cat.name,
    name: input.name.trim(),
    costPrice,
    price: input.price,
    originalPrice: normalizedOriginal,
    stock: input.stock,
    soldCount: 0,
    species: speciesList,
    colors: colorsList,
    sizes: sizesList,
    attrs,
    image: fallbackImage,
    thumb: null,
    gallery: [fallbackImage],
    videoUrl: null,
    tag: input.tag ?? null,
    desc: input.desc.trim(),
    story: null,
    careNote: null,
    origin: "Đà Lạt & Vườn Nhật Tân",
    scentProfile: scent,
    freshnessDays: "3–5 ngày",
    dimensions: "Cao 45–55 cm",
    isVisible: input.isVisible ?? true,
    isFeatured: input.isFeatured ?? false,
    isBestseller: input.isBestseller ?? false,
    isPreorder: false,
    variants: [],
  };
  getMemoryStore().products.unshift(record);
  return record;
}

export async function updateProduct(
  id: string,
  patch: Partial<{
    sku: string;
    name: string;
    costPrice: number;
    price: number;
    originalPrice: number | null;
    stock: number;
    tag: string | null;
    desc: string;
    categorySlug: string;
    image: string;
    thumb: string | null;
    gallery: string[];
    species: string[];
    colors: string[];
    sizes: string[];
    scentProfile: string;
    isVisible: boolean;
    isFeatured: boolean;
    isBestseller: boolean;
  }>,
): Promise<ProductRecord | null> {
  const existing = await getProductBySlug(id);
  if (!existing) return null;

  const categories = await listCategories(true);
  const cat = patch.categorySlug
    ? categories.find((c) => c.slug === patch.categorySlug)
    : undefined;
  const effectiveCategorySlug = cat?.slug ?? existing.categorySlug;
  const effectivePrice = patch.price !== undefined ? patch.price : existing.price;
  const normalizedOriginal =
    patch.originalPrice !== undefined
      ? patch.originalPrice && patch.originalPrice > effectivePrice
        ? patch.originalPrice
        : null
      : existing.originalPrice && existing.originalPrice <= effectivePrice
        ? null
        : undefined;
  const cleanSpecies =
    patch.species !== undefined
      ? patch.species.map((s) => s.trim()).filter(Boolean)
      : existing.species;
  const cleanColors =
    patch.colors !== undefined
      ? patch.colors.map((c) => c.trim()).filter(Boolean)
      : existing.colors;
  const cleanScent =
    patch.scentProfile !== undefined ? patch.scentProfile.trim() : existing.scentProfile;
  const shouldRebuildAttrs =
    patch.species !== undefined ||
    patch.colors !== undefined ||
    patch.categorySlug !== undefined ||
    patch.scentProfile !== undefined;
  const nextAttrs = shouldRebuildAttrs
    ? buildProductAttrs({
        existingAttrs: existing.attrs,
        species: cleanSpecies,
        colors: cleanColors,
        categorySlug: effectiveCategorySlug,
        scentProfile: cleanScent,
      })
    : existing.attrs;

  const cleanImage = patch.image !== undefined ? normalizeMediaUrl(patch.image) : undefined;
  const cleanThumb =
    patch.thumb !== undefined ? (patch.thumb ? normalizeMediaUrl(patch.thumb) : null) : undefined;
  const cleanGallery =
    patch.gallery !== undefined
      ? patch.gallery.map((g) => normalizeMediaUrl(g)).filter(Boolean)
      : undefined;

  const dbRow = await tryDb(async (db) => {
    await db
      .update(schema.products)
      .set({
        ...(patch.sku !== undefined ? { sku: patch.sku.trim() } : {}),
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.costPrice !== undefined ? { costPrice: patch.costPrice } : {}),
        ...(patch.price !== undefined ? { price: patch.price } : {}),
        ...(normalizedOriginal !== undefined ? { originalPrice: normalizedOriginal } : {}),
        ...(patch.stock !== undefined ? { stock: patch.stock } : {}),
        ...(patch.tag !== undefined ? { tag: patch.tag } : {}),
        ...(patch.desc !== undefined ? { desc: patch.desc.trim() } : {}),
        ...(cleanImage !== undefined && cleanImage ? { image: cleanImage } : {}),
        ...(cleanThumb !== undefined ? { thumb: cleanThumb } : {}),
        ...(cleanGallery !== undefined ? { gallery: cleanGallery } : {}),
        ...(patch.species !== undefined ? { species: cleanSpecies } : {}),
        ...(patch.colors !== undefined ? { colors: cleanColors } : {}),
        ...(patch.sizes !== undefined ? { sizes: patch.sizes } : {}),
        ...(patch.scentProfile !== undefined
          ? { scentProfile: cleanScent || "Thanh khiết tự nhiên" }
          : {}),
        ...(shouldRebuildAttrs ? { attrs: nextAttrs } : {}),
        ...(patch.isVisible !== undefined ? { isVisible: patch.isVisible } : {}),
        ...(patch.isFeatured !== undefined ? { isFeatured: patch.isFeatured } : {}),
        ...(patch.isBestseller !== undefined ? { isBestseller: patch.isBestseller } : {}),
        ...(cat ? { categoryId: cat.id } : {}),
        updatedAt: new Date(),
      })
      .where(or(eq(schema.products.id, existing.id), eq(schema.products.slug, existing.slug)));
    return getProductBySlug(existing.id);
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  const found = store.products.find((p) => p.id === existing.id || p.slug === existing.slug);
  if (!found) return null;
  if (patch.sku !== undefined) found.sku = patch.sku.trim();
  if (patch.name !== undefined) found.name = patch.name.trim();
  if (patch.costPrice !== undefined) found.costPrice = patch.costPrice;
  if (patch.price !== undefined) found.price = patch.price;
  if (normalizedOriginal !== undefined) found.originalPrice = normalizedOriginal;
  if (patch.stock !== undefined) found.stock = patch.stock;
  if (patch.tag !== undefined) found.tag = patch.tag;
  if (patch.desc !== undefined) found.desc = patch.desc.trim();
  if (cleanImage !== undefined && cleanImage) found.image = cleanImage;
  if (cleanThumb !== undefined) found.thumb = cleanThumb;
  if (cleanGallery !== undefined) found.gallery = cleanGallery;
  if (patch.species !== undefined) found.species = cleanSpecies;
  if (patch.colors !== undefined) found.colors = cleanColors;
  if (patch.sizes !== undefined) found.sizes = patch.sizes;
  if (patch.scentProfile !== undefined) found.scentProfile = cleanScent || "Thanh khiết tự nhiên";
  if (shouldRebuildAttrs) found.attrs = nextAttrs;
  if (patch.isVisible !== undefined) found.isVisible = patch.isVisible;
  if (patch.isFeatured !== undefined) found.isFeatured = patch.isFeatured;
  if (patch.isBestseller !== undefined) found.isBestseller = patch.isBestseller;
  if (cat) {
    found.categorySlug = cat.slug;
    found.categoryName = cat.name;
  }
  return found;
}

export async function deleteProduct(id: string): Promise<void> {
  const done = await tryDb(async (db) => {
    await db.delete(schema.products).where(eq(schema.products.id, id));
    return true;
  });
  if (!done) {
    const store = getMemoryStore();
    store.products = store.products.filter((p) => p.id !== id);
  }
}

let orderGpsColumnsReady = false;

async function ensureOrderGpsColumns(db: NonNullable<ReturnType<typeof getDb>>) {
  if (orderGpsColumnsReady) return;
  await db.execute(sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipper_lat DOUBLE PRECISION`);
  await db.execute(sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipper_lng DOUBLE PRECISION`);
  await db.execute(
    sql`ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipper_location_updated_at TIMESTAMPTZ`,
  );
  orderGpsColumnsReady = true;
}

export async function listOrders(userId?: string): Promise<OrderRecord[]> {
  const dbRows = await tryDb(async (db) => {
    await ensureOrderGpsColumns(db);
    const orderRows = userId
      ? await db
          .select()
          .from(schema.orders)
          .where(eq(schema.orders.userId, userId))
          .orderBy(desc(schema.orders.createdAt))
      : await db.select().from(schema.orders).orderBy(desc(schema.orders.createdAt));
    if (!orderRows.length && !userId) return null;
    const allItems = await db.select().from(schema.orderItems);
    return orderRows.map((o) => ({
      id: o.id,
      orderCode: o.orderCode,
      userId: o.userId,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerEmail: o.customerEmail,
      recipientName: o.recipientName,
      recipientPhone: o.recipientPhone,
      deliveryAddress: o.deliveryAddress,
      deliveryDate: o.deliveryDate,
      deliverySlot: o.deliverySlot,
      deliveryType: o.deliveryType,
      cardMessage: o.cardMessage,
      orderNotes: o.orderNotes,
      wrappingPaper: o.wrappingPaper,
      voucherCode: o.voucherCode,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      status: normalizeOrderStatus(o.status),
      shipperId: o.shipperId,
      shipperName: o.shipperName,
      trackingCode: o.trackingCode,
      deliveryIssueNote: o.deliveryIssueNote,
      shipperLat: o.shipperLat ?? null,
      shipperLng: o.shipperLng ?? null,
      shipperLocationUpdatedAt: safeNullableIso(o.shipperLocationUpdatedAt),
      subtotal: o.subtotal,
      shippingFee: o.shippingFee,
      discountAmount: o.discountAmount,
      totalAmount: o.totalAmount,
      createdAt: safeIso(o.createdAt),
      items: allItems
        .filter((i) => i.orderId === o.id)
        .map((i) => ({ ...i, productImage: normalizeMediaUrl(i.productImage) })),
    }));
  });
  if (dbRows) return dbRows;

  const store = getMemoryStore();
  const list = userId ? store.orders.filter((o) => o.userId === userId) : store.orders;
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function findOrderByCodeOrPhone(query: string): Promise<OrderRecord | null> {
  const clean = query.trim().toUpperCase();
  if (!clean) return null;
  const phoneClean = query.replace(/\s+/g, "");
  const all = await listOrders();
  return (
    all.find(
      (o) =>
        o.orderCode.toUpperCase() === clean ||
        (o.trackingCode ? o.trackingCode.toUpperCase() === clean : false) ||
        (phoneClean.length >= 6 &&
          (o.customerPhone.replace(/\s+/g, "") === phoneClean ||
            o.recipientPhone.replace(/\s+/g, "") === phoneClean)),
    ) ?? null
  );
}

export async function listOrderStatusHistory(
  orderId?: string,
): Promise<OrderStatusHistoryRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = orderId
      ? await db
          .select()
          .from(schema.orderStatusHistory)
          .where(eq(schema.orderStatusHistory.orderId, orderId))
          .orderBy(desc(schema.orderStatusHistory.createdAt))
      : await db
          .select()
          .from(schema.orderStatusHistory)
          .orderBy(desc(schema.orderStatusHistory.createdAt));
    return rows.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      fromStatus: r.fromStatus,
      toStatus: r.toStatus,
      changedById: r.changedById,
      changedByName: r.changedByName,
      note: r.note,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  const list = getMemoryStore().orderStatusHistory;
  const filtered = orderId ? list.filter((h) => h.orderId === orderId) : list;
  return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createOrder(input: {
  orderCode?: string;
  userId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  deliveryProvince?: string;
  deliveryDistrict?: string;
  deliveryDate: string;
  deliverySlot: string;
  deliveryType?: string;
  cardMessage?: string;
  orderNotes?: string;
  wrappingPaper?: string;
  voucherCode?: string | null;
  discountAmount?: number;
  paymentMethod: string;
  paymentStatus?: string;
  items: {
    productId: string;
    productName: string;
    variantLabel?: string;
    unitPrice: number;
    quantity: number;
    productImage: string;
  }[];
}): Promise<OrderRecord> {
  const orderCode = input.orderCode || "HL" + Math.floor(100000 + Math.random() * 900000);
  const subtotal = input.items.reduce((s, item) => s + item.unitPrice * item.quantity, 0);
  const settings = await getSiteSettings();
  let effectiveBaseFee = settings.shippingFee;
  if (input.deliveryDistrict) {
    const zones = await listDeliveryZones({ includeInactive: false });
    const distNorm = input.deliveryDistrict.trim().toLowerCase();
    const provNorm = input.deliveryProvince?.trim().toLowerCase();
    const matchedZone = zones.find(
      (z) =>
        z.district.trim().toLowerCase() === distNorm &&
        (!provNorm || z.province.trim().toLowerCase() === provNorm),
    );
    if (
      matchedZone?.shippingFeeOverride !== null &&
      matchedZone?.shippingFeeOverride !== undefined
    ) {
      effectiveBaseFee = matchedZone.shippingFeeOverride;
    }
  }
  const baseShip = subtotal >= settings.freeShippingThreshold ? 0 : effectiveBaseFee;
  const shippingFee = input.deliveryType === "nhận tại tiệm" ? 0 : baseShip;
  const discountAmount = Math.max(0, Number(input.discountAmount ?? 0));
  const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount);
  const paymentStatus =
    input.paymentStatus || (input.paymentMethod === "cod" ? "unpaid" : "pending_verify");

  let createdOrder: OrderRecord | null = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.orders)
      .values({
        orderCode,
        userId: input.userId || null,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        customerEmail: input.customerEmail || null,
        recipientName: input.recipientName,
        recipientPhone: input.recipientPhone,
        deliveryAddress: input.deliveryAddress,
        deliveryDate: input.deliveryDate,
        deliverySlot: input.deliverySlot,
        deliveryType: input.deliveryType || "hỏa tốc",
        cardMessage: input.cardMessage || null,
        orderNotes: input.orderNotes || null,
        wrappingPaper: input.wrappingPaper || "Giấy Kraft mộc",
        voucherCode: input.voucherCode || null,
        paymentMethod: input.paymentMethod,
        paymentStatus,
        status: "pending",
        subtotal,
        shippingFee,
        discountAmount,
        totalAmount,
      })
      .returning();

    const insertedItems: OrderItemRecord[] = [];
    for (const item of input.items) {
      const baseId = item.productId.split("::")[0]!;
      const [oi] = await db
        .insert(schema.orderItems)
        .values({
          orderId: created!.id,
          productId: baseId,
          productName: item.productName,
          variantLabel: item.variantLabel || null,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          productImage: item.productImage,
        })
        .returning();
      if (oi) insertedItems.push(oi);

      // Decrement product stock
      const [prod] = await db
        .select()
        .from(schema.products)
        .where(eq(schema.products.id, baseId))
        .limit(1);
      if (prod) {
        await db
          .update(schema.products)
          .set({
            stock: Math.max(0, prod.stock - item.quantity),
            soldCount: prod.soldCount + item.quantity,
          })
          .where(eq(schema.products.id, baseId));
      }
    }

    await db.insert(schema.orderStatusHistory).values({
      orderId: created!.id,
      fromStatus: null,
      toStatus: "pending",
      changedById: input.userId || "guest",
      changedByName: input.customerName,
      note: "Khách vừa tạo đơn hoa từ cửa hàng trực tuyến.",
    });

    await db.insert(schema.paymentTransactions).values({
      orderId: created!.id,
      orderCode: created!.orderCode,
      transactionRef: `${input.paymentMethod.toUpperCase()}-${created!.orderCode}`,
      provider: input.paymentMethod,
      method: input.paymentMethod,
      amount: totalAmount,
      status: paymentStatus === "paid" ? "paid" : "pending",
      note: input.paymentMethod === "cod" ? "Thanh toán khi nhận hoa" : "Khởi tạo QR thanh toán",
    });

    return {
      id: created!.id,
      orderCode: created!.orderCode,
      userId: created!.userId,
      customerName: created!.customerName,
      customerPhone: created!.customerPhone,
      customerEmail: created!.customerEmail,
      recipientName: created!.recipientName,
      recipientPhone: created!.recipientPhone,
      deliveryAddress: created!.deliveryAddress,
      deliveryDate: created!.deliveryDate,
      deliverySlot: created!.deliverySlot,
      deliveryType: created!.deliveryType,
      cardMessage: created!.cardMessage,
      orderNotes: created!.orderNotes,
      wrappingPaper: created!.wrappingPaper,
      voucherCode: created!.voucherCode,
      paymentMethod: created!.paymentMethod,
      paymentStatus: created!.paymentStatus,
      status: normalizeOrderStatus(created!.status),
      shipperId: created!.shipperId,
      shipperName: created!.shipperName,
      trackingCode: created!.trackingCode,
      deliveryIssueNote: created!.deliveryIssueNote,
      shipperLat: created!.shipperLat ?? null,
      shipperLng: created!.shipperLng ?? null,
      shipperLocationUpdatedAt: safeNullableIso(created!.shipperLocationUpdatedAt),
      subtotal: created!.subtotal,
      shippingFee: created!.shippingFee,
      discountAmount: created!.discountAmount,
      totalAmount: created!.totalAmount,
      createdAt: safeIso(created!.createdAt),
      items: insertedItems,
    };
  });

  if (!createdOrder) {
    const store = getMemoryStore();
    const orderId = `ord-${Date.now()}`;
    createdOrder = {
      id: orderId,
      orderCode,
      userId: input.userId || null,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      customerEmail: input.customerEmail || null,
      recipientName: input.recipientName,
      recipientPhone: input.recipientPhone,
      deliveryAddress: input.deliveryAddress,
      deliveryDate: input.deliveryDate,
      deliverySlot: input.deliverySlot,
      deliveryType: input.deliveryType || "hỏa tốc",
      cardMessage: input.cardMessage || null,
      orderNotes: input.orderNotes || null,
      wrappingPaper: input.wrappingPaper || "Giấy Kraft mộc",
      voucherCode: input.voucherCode || null,
      paymentMethod: input.paymentMethod,
      paymentStatus,
      status: "pending",
      shipperId: null,
      shipperName: null,
      trackingCode: null,
      deliveryIssueNote: null,
      shipperLat: null,
      shipperLng: null,
      shipperLocationUpdatedAt: null,
      subtotal,
      shippingFee,
      discountAmount,
      totalAmount,
      createdAt: new Date().toISOString(),
      items: input.items.map((item, idx) => ({
        id: idx + 1,
        orderId,
        productId: item.productId.split("::")[0]!,
        productName: item.productName,
        variantLabel: item.variantLabel || null,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        productImage: item.productImage,
      })),
    };
    store.orders.unshift(createdOrder);

    for (const item of input.items) {
      const baseId = item.productId.split("::")[0]!;
      const p = store.products.find((x) => x.id === baseId);
      if (p) {
        p.stock = Math.max(0, p.stock - item.quantity);
        p.soldCount += item.quantity;
      }
    }

    store.orderStatusHistory.unshift({
      id: store.orderStatusHistory.length + 1,
      orderId,
      fromStatus: null,
      toStatus: "pending",
      changedById: input.userId || "guest",
      changedByName: input.customerName,
      note: "Khách vừa tạo đơn hoa từ cửa hàng trực tuyến.",
      createdAt: new Date().toISOString(),
    });

    store.paymentTransactions.unshift({
      id: `pay-${Date.now()}`,
      orderId,
      orderCode,
      transactionRef: `${input.paymentMethod.toUpperCase()}-${orderCode}`,
      provider: input.paymentMethod,
      method: input.paymentMethod,
      amount: totalAmount,
      status: paymentStatus === "paid" ? "paid" : "pending",
      verifiedBy: null,
      note: input.paymentMethod === "cod" ? "Thanh toán khi nhận hoa" : "Khởi tạo QR thanh toán",
      createdAt: new Date().toISOString(),
    });
  }

  // Increment voucher usage if applied
  if (input.voucherCode) {
    const cleanVoucher = input.voucherCode.trim().toUpperCase();
    const dbDone = await tryDb(async (db) => {
      const [v] = await db
        .select()
        .from(schema.vouchers)
        .where(eq(schema.vouchers.code, cleanVoucher))
        .limit(1);
      if (v) {
        await db
          .update(schema.vouchers)
          .set({ usedCount: v.usedCount + 1 })
          .where(eq(schema.vouchers.id, v.id));
      }
      return true;
    });
    if (!dbDone) {
      const v = getMemoryStore().vouchers.find((x) => x.code.toUpperCase() === cleanVoucher);
      if (v) v.usedCount += 1;
    }
  }

  await createAdminNotification({
    type: "order",
    title: `Đơn hoa mới ${createdOrder.orderCode}`,
    message: `${createdOrder.customerName} · Tổng ${createdOrder.totalAmount.toLocaleString("vi-VN")}đ (${createdOrder.paymentMethod.toUpperCase()})`,
    linkTab: "orders",
  });

  await createCustomerNotification({
    userId: createdOrder.userId,
    customerEmail: createdOrder.customerEmail,
    customerPhone: createdOrder.customerPhone,
    type: "order_update",
    title: `Đặt thành công đơn ${createdOrder.orderCode}`,
    message: `Tiệm đã nhận đơn tổng ${createdOrder.totalAmount.toLocaleString("vi-VN")}đ (${createdOrder.deliveryDate} · ${createdOrder.deliverySlot}).`,
    linkUrl: "/taikhoan?tab=orders",
  });

  return createdOrder;
}

const ORDER_STATUS_CUSTOMER_LABEL: Record<string, string> = {
  pending: "Chờ tiếp nhận",
  confirmed: "Đã xác nhận",
  preparing: "Thợ hoa đang cắm & gói tay",
  ready_to_ship: "Đã hoàn thành bó hoa, chờ xuất giao",
  shipping: "Shipper đang giao hỏa tốc",
  delivered: "Đã giao hoa hoàn tất",
  cancelled: "Đã hủy đơn",
  refund_requested: "Đang xử lý yêu cầu hoàn tiền",
  refunded: "Đã hoàn tiền thành công",
};

export async function updateOrderStatusWithHistory(input: {
  orderId: string;
  status: OrderStatus;
  actorId: string;
  actorName: string;
  note?: string;
}): Promise<{ order: OrderRecord; previousStatus: OrderStatus } | null> {
  const allOrders = await listOrders();
  const current = allOrders.find((o) => o.id === input.orderId);
  if (!current) return null;
  const previousStatus = current.status;

  const dbRow = await tryDb(async (db) => {
    await db
      .update(schema.orders)
      .set({
        status: input.status,
        ...(input.status === "delivered" ? { paymentStatus: "paid" } : {}),
        ...(input.status === "refunded" ? { paymentStatus: "refunded" } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.orders.id, input.orderId));

    await db.insert(schema.orderStatusHistory).values({
      orderId: input.orderId,
      fromStatus: previousStatus,
      toStatus: input.status,
      changedById: input.actorId,
      changedByName: input.actorName,
      note: input.note || null,
    });

    const refreshed = await listOrders();
    return refreshed.find((o) => o.id === input.orderId) ?? null;
  });

  if (dbRow) {
    if (input.status === "cancelled") {
      await createAdminNotification({
        type: "order_cancelled",
        title: `Đơn ${dbRow.orderCode} đã hủy`,
        message: `${input.actorName}: ${input.note || "Hủy đơn hàng."}`,
        linkTab: "orders",
      });
    }
    const label = ORDER_STATUS_CUSTOMER_LABEL[input.status] || input.status;
    await createCustomerNotification({
      userId: dbRow.userId,
      customerEmail: dbRow.customerEmail,
      customerPhone: dbRow.customerPhone,
      type: "order_update",
      title: `Đơn ${dbRow.orderCode}: ${label}`,
      message: input.note
        ? `${input.actorName}: ${input.note}`
        : `Trạng thái đơn của bạn vừa được cập nhật sang "${label}".`,
      linkUrl: "/taikhoan?tab=orders",
    });
    return { order: dbRow, previousStatus };
  }

  const store = getMemoryStore();
  const found = store.orders.find((o) => o.id === input.orderId);
  if (!found) return null;
  found.status = input.status;
  if (input.status === "delivered") found.paymentStatus = "paid";
  if (input.status === "refunded") found.paymentStatus = "refunded";
  store.orderStatusHistory.unshift({
    id: store.orderStatusHistory.length + 1,
    orderId: found.id,
    fromStatus: previousStatus,
    toStatus: input.status,
    changedById: input.actorId,
    changedByName: input.actorName,
    note: input.note || null,
    createdAt: new Date().toISOString(),
  });
  if (input.status === "cancelled") {
    await createAdminNotification({
      type: "order_cancelled",
      title: `Đơn ${found.orderCode} đã hủy`,
      message: `${input.actorName}: ${input.note || "Hủy đơn hàng."}`,
      linkTab: "orders",
    });
  }
  const label = ORDER_STATUS_CUSTOMER_LABEL[input.status] || input.status;
  await createCustomerNotification({
    userId: found.userId,
    customerEmail: found.customerEmail,
    customerPhone: found.customerPhone,
    type: "order_update",
    title: `Đơn ${found.orderCode}: ${label}`,
    message: input.note
      ? `${input.actorName}: ${input.note}`
      : `Trạng thái đơn của bạn vừa được cập nhật sang "${label}".`,
    linkUrl: "/taikhoan?tab=orders",
  });
  return { order: found, previousStatus };
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<OrderRecord | null> {
  const res = await updateOrderStatusWithHistory({
    orderId,
    status: normalizeOrderStatus(status),
    actorId: "system",
    actorName: "Quản trị viên",
  });
  return res?.order ?? null;
}

export async function assignOrderShipping(
  orderId: string,
  patch: {
    shipperId?: string | null;
    shipperName?: string | null;
    trackingCode?: string | null;
    deliveryIssueNote?: string | null;
    shippingFee?: number;
  },
): Promise<OrderRecord | null> {
  const dbRow = await tryDb(async (db) => {
    await db
      .update(schema.orders)
      .set({
        ...(patch.shipperId !== undefined ? { shipperId: patch.shipperId } : {}),
        ...(patch.shipperName !== undefined ? { shipperName: patch.shipperName } : {}),
        ...(patch.trackingCode !== undefined ? { trackingCode: patch.trackingCode } : {}),
        ...(patch.deliveryIssueNote !== undefined
          ? { deliveryIssueNote: patch.deliveryIssueNote }
          : {}),
        ...(patch.shippingFee !== undefined ? { shippingFee: patch.shippingFee } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.orders.id, orderId));
    const all = await listOrders();
    return all.find((o) => o.id === orderId) ?? null;
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  const found = store.orders.find((o) => o.id === orderId);
  if (!found) return null;
  if (patch.shipperId !== undefined) found.shipperId = patch.shipperId;
  if (patch.shipperName !== undefined) found.shipperName = patch.shipperName;
  if (patch.trackingCode !== undefined) found.trackingCode = patch.trackingCode;
  if (patch.deliveryIssueNote !== undefined) found.deliveryIssueNote = patch.deliveryIssueNote;
  if (patch.shippingFee !== undefined) {
    found.shippingFee = patch.shippingFee;
    found.totalAmount = Math.max(0, found.subtotal + patch.shippingFee - found.discountAmount);
  }
  return found;
}

export async function updateOrderShipperLocation(input: {
  orderId: string;
  lat: number;
  lng: number;
  shipperId?: string | null;
  shipperName?: string | null;
}): Promise<OrderRecord | null> {
  const now = new Date();
  const dbRow = await tryDb(async (db) => {
    await ensureOrderGpsColumns(db);
    await db
      .update(schema.orders)
      .set({
        shipperLat: input.lat,
        shipperLng: input.lng,
        shipperLocationUpdatedAt: now,
        ...(input.shipperId ? { shipperId: input.shipperId } : {}),
        ...(input.shipperName ? { shipperName: input.shipperName } : {}),
        updatedAt: now,
      })
      .where(eq(schema.orders.id, input.orderId));
    const all = await listOrders();
    return all.find((o) => o.id === input.orderId) ?? null;
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  const found = store.orders.find((o) => o.id === input.orderId);
  if (!found) return null;
  found.shipperLat = input.lat;
  found.shipperLng = input.lng;
  found.shipperLocationUpdatedAt = now.toISOString();
  if (input.shipperId) found.shipperId = input.shipperId;
  if (input.shipperName) found.shipperName = input.shipperName;
  return found;
}

// =========================================================================
// PERISHABLE FLORAL INVENTORY & MOVEMENTS (Module 5)
// =========================================================================
export async function listFloralBatches(): Promise<FloralBatchRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.floralBatches)
      .orderBy(schema.floralBatches.expiresAt);
    return rows.map((r) => ({
      id: r.id,
      batchCode: r.batchCode,
      supplierName: r.supplierName,
      flowerType: r.flowerType,
      importedQty: r.importedQty,
      remainingQty: r.remainingQty,
      spoilageQty: r.spoilageQty,
      unitCost: r.unitCost,
      importedAt: safeIso(r.importedAt),
      expiresAt: safeIso(r.expiresAt),
      notes: r.notes,
    }));
  });
  if (dbRows) return dbRows;
  return [...getMemoryStore().floralBatches].sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
}

export async function createFloralBatch(input: {
  batchCode: string;
  supplierName: string;
  flowerType: string;
  importedQty: number;
  unitCost: number;
  expiresInHours: number;
  notes?: string;
  actorName: string;
}): Promise<FloralBatchRecord> {
  const expiresAt = new Date(Date.now() + Math.max(6, input.expiresInHours) * 3600000);
  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.floralBatches)
      .values({
        batchCode: input.batchCode.trim().toUpperCase(),
        supplierName: input.supplierName.trim(),
        flowerType: input.flowerType.trim(),
        importedQty: input.importedQty,
        remainingQty: input.importedQty,
        spoilageQty: 0,
        unitCost: input.unitCost,
        expiresAt,
        notes: input.notes?.trim() || null,
      })
      .returning();

    await db.insert(schema.inventoryMovements).values({
      batchId: created!.id,
      type: "import",
      quantity: input.importedQty,
      unitCost: input.unitCost,
      supplier: input.supplierName.trim(),
      note: `Nhập lô hoa tươi ${created!.batchCode}: ${input.flowerType}`,
      actorName: input.actorName,
    });

    return {
      id: created!.id,
      batchCode: created!.batchCode,
      supplierName: created!.supplierName,
      flowerType: created!.flowerType,
      importedQty: created!.importedQty,
      remainingQty: created!.remainingQty,
      spoilageQty: created!.spoilageQty,
      unitCost: created!.unitCost,
      importedAt: safeIso(created!.importedAt),
      expiresAt: safeIso(created!.expiresAt),
      notes: created!.notes,
    };
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  const created: FloralBatchRecord = {
    id: `batch-${Date.now()}`,
    batchCode: input.batchCode.trim().toUpperCase(),
    supplierName: input.supplierName.trim(),
    flowerType: input.flowerType.trim(),
    importedQty: input.importedQty,
    remainingQty: input.importedQty,
    spoilageQty: 0,
    unitCost: input.unitCost,
    importedAt: new Date().toISOString(),
    expiresAt: expiresAt.toISOString(),
    notes: input.notes?.trim() || null,
  };
  store.floralBatches.unshift(created);
  store.inventoryMovements.unshift({
    id: `mov-${Date.now()}`,
    productId: null,
    batchId: created.id,
    type: "import",
    quantity: input.importedQty,
    unitCost: input.unitCost,
    supplier: input.supplierName.trim(),
    note: `Nhập lô hoa tươi ${created.batchCode}: ${input.flowerType}`,
    actorName: input.actorName,
    createdAt: new Date().toISOString(),
  });
  return created;
}

export async function recordBatchSpoilage(input: {
  batchId: string;
  spoilageQty: number;
  note?: string;
  actorName: string;
}): Promise<FloralBatchRecord | null> {
  const qty = Math.max(1, input.spoilageQty);
  const dbRow = await tryDb(async (db) => {
    const [b] = await db
      .select()
      .from(schema.floralBatches)
      .where(eq(schema.floralBatches.id, input.batchId))
      .limit(1);
    if (!b) return null;
    const actualSpoiled = Math.min(b.remainingQty, qty);
    const [updated] = await db
      .update(schema.floralBatches)
      .set({
        remainingQty: Math.max(0, b.remainingQty - actualSpoiled),
        spoilageQty: b.spoilageQty + actualSpoiled,
      })
      .where(eq(schema.floralBatches.id, input.batchId))
      .returning();

    await db.insert(schema.inventoryMovements).values({
      batchId: b.id,
      type: "spoilage",
      quantity: actualSpoiled,
      unitCost: b.unitCost,
      supplier: b.supplierName,
      note: input.note || `Ghi nhận hoa héo/hao hụt lô ${b.batchCode}`,
      actorName: input.actorName,
    });

    return {
      id: updated!.id,
      batchCode: updated!.batchCode,
      supplierName: updated!.supplierName,
      flowerType: updated!.flowerType,
      importedQty: updated!.importedQty,
      remainingQty: updated!.remainingQty,
      spoilageQty: updated!.spoilageQty,
      unitCost: updated!.unitCost,
      importedAt: safeIso(updated!.importedAt),
      expiresAt: safeIso(updated!.expiresAt),
      notes: updated!.notes,
    };
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  const found = store.floralBatches.find((b) => b.id === input.batchId);
  if (!found) return null;
  const actualSpoiled = Math.min(found.remainingQty, qty);
  found.remainingQty = Math.max(0, found.remainingQty - actualSpoiled);
  found.spoilageQty += actualSpoiled;
  store.inventoryMovements.unshift({
    id: `mov-${Date.now()}`,
    productId: null,
    batchId: found.id,
    type: "spoilage",
    quantity: actualSpoiled,
    unitCost: found.unitCost,
    supplier: found.supplierName,
    note: input.note || `Ghi nhận hoa héo/hao hụt lô ${found.batchCode}`,
    actorName: input.actorName,
    createdAt: new Date().toISOString(),
  });
  return found;
}

export async function listInventoryMovements(): Promise<InventoryMovementRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.inventoryMovements)
      .orderBy(desc(schema.inventoryMovements.createdAt))
      .limit(100);
    return rows.map((r) => ({
      id: r.id,
      productId: r.productId,
      batchId: r.batchId,
      type: r.type as InventoryMovementRecord["type"],
      quantity: r.quantity,
      unitCost: r.unitCost,
      supplier: r.supplier,
      note: r.note,
      actorName: r.actorName,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().inventoryMovements;
}

export async function recordProductStockMovement(input: {
  productId: string;
  type: "import" | "export" | "adjustment";
  quantity: number;
  unitCost?: number;
  supplier?: string;
  note?: string;
  actorName: string;
}): Promise<ProductRecord | null> {
  const product = await getProductBySlug(input.productId);
  if (!product) return null;
  const delta =
    input.type === "import"
      ? Math.abs(input.quantity)
      : input.type === "export"
        ? -Math.abs(input.quantity)
        : input.quantity;
  const nextStock = Math.max(0, product.stock + delta);
  const updated = await updateProduct(product.id, { stock: nextStock });

  const dbDone = await tryDb(async (db) => {
    await db.insert(schema.inventoryMovements).values({
      productId: product.id,
      type: input.type,
      quantity: Math.abs(input.quantity),
      unitCost: input.unitCost ?? product.costPrice,
      supplier: input.supplier ?? null,
      note: input.note ?? null,
      actorName: input.actorName,
    });
    return true;
  });
  if (!dbDone) {
    getMemoryStore().inventoryMovements.unshift({
      id: `mov-${Date.now()}`,
      productId: product.id,
      batchId: null,
      type: input.type,
      quantity: Math.abs(input.quantity),
      unitCost: input.unitCost ?? product.costPrice,
      supplier: input.supplier ?? null,
      note: input.note ?? null,
      actorName: input.actorName,
      createdAt: new Date().toISOString(),
    });
  }
  return updated;
}

// =========================================================================
// VOUCHERS & PROMOTIONS (Module 8)
// =========================================================================
export async function listVouchers(): Promise<VoucherRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db.select().from(schema.vouchers).orderBy(desc(schema.vouchers.createdAt));
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      discountType: r.discountType as "percent" | "fixed",
      discountValue: r.discountValue,
      minOrderAmount: r.minOrderAmount,
      maxDiscountAmount: r.maxDiscountAmount,
      usageLimit: r.usageLimit,
      perCustomerLimit: r.perCustomerLimit,
      usedCount: r.usedCount,
      categoryScope: r.categoryScope,
      startsAt: safeIso(r.startsAt),
      endsAt: safeIso(r.endsAt),
      isActive: r.isActive,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().vouchers;
}

export async function createVoucher(input: {
  code: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number | null;
  usageLimit: number;
  perCustomerLimit?: number;
  categoryScope?: string;
  endsAt: string;
}): Promise<VoucherRecord> {
  const code = input.code.trim().toUpperCase();
  const endsDate = new Date(input.endsAt);
  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.vouchers)
      .values({
        code,
        discountType: input.discountType,
        discountValue: input.discountValue,
        minOrderAmount: input.minOrderAmount,
        maxDiscountAmount: input.maxDiscountAmount ?? null,
        usageLimit: input.usageLimit,
        perCustomerLimit: input.perCustomerLimit ?? 1,
        categoryScope: input.categoryScope || "all",
        endsAt: endsDate,
        isActive: true,
      })
      .returning();
    return {
      id: created!.id,
      code: created!.code,
      discountType: created!.discountType as "percent" | "fixed",
      discountValue: created!.discountValue,
      minOrderAmount: created!.minOrderAmount,
      maxDiscountAmount: created!.maxDiscountAmount,
      usageLimit: created!.usageLimit,
      perCustomerLimit: created!.perCustomerLimit,
      usedCount: created!.usedCount,
      categoryScope: created!.categoryScope,
      startsAt: safeIso(created!.startsAt),
      endsAt: safeIso(created!.endsAt),
      isActive: created!.isActive,
      createdAt: safeIso(created!.createdAt),
    };
  });
  if (dbRow) return dbRow;

  const created: VoucherRecord = {
    id: `vch-${Date.now()}`,
    code,
    discountType: input.discountType,
    discountValue: input.discountValue,
    minOrderAmount: input.minOrderAmount,
    maxDiscountAmount: input.maxDiscountAmount ?? null,
    usageLimit: input.usageLimit,
    perCustomerLimit: input.perCustomerLimit ?? 1,
    usedCount: 0,
    categoryScope: input.categoryScope || "all",
    startsAt: new Date().toISOString(),
    endsAt: endsDate.toISOString(),
    isActive: true,
    createdAt: new Date().toISOString(),
  };
  getMemoryStore().vouchers.unshift(created);
  return created;
}

export async function updateVoucher(
  id: string,
  patch: Partial<{ isActive: boolean; usageLimit: number; endsAt: string }>,
): Promise<VoucherRecord | null> {
  const dbRow = await tryDb(async (db) => {
    const [updated] = await db
      .update(schema.vouchers)
      .set({
        ...(patch.isActive !== undefined ? { isActive: patch.isActive } : {}),
        ...(patch.usageLimit !== undefined ? { usageLimit: patch.usageLimit } : {}),
        ...(patch.endsAt !== undefined ? { endsAt: new Date(patch.endsAt) } : {}),
      })
      .where(eq(schema.vouchers.id, id))
      .returning();
    if (!updated) return null;
    return {
      id: updated.id,
      code: updated.code,
      discountType: updated.discountType as "percent" | "fixed",
      discountValue: updated.discountValue,
      minOrderAmount: updated.minOrderAmount,
      maxDiscountAmount: updated.maxDiscountAmount,
      usageLimit: updated.usageLimit,
      perCustomerLimit: updated.perCustomerLimit,
      usedCount: updated.usedCount,
      categoryScope: updated.categoryScope,
      startsAt: safeIso(updated.startsAt),
      endsAt: safeIso(updated.endsAt),
      isActive: updated.isActive,
      createdAt: safeIso(updated.createdAt),
    };
  });
  if (dbRow) return dbRow;
  const found = getMemoryStore().vouchers.find((v) => v.id === id);
  if (!found) return null;
  if (patch.isActive !== undefined) found.isActive = patch.isActive;
  if (patch.usageLimit !== undefined) found.usageLimit = patch.usageLimit;
  if (patch.endsAt !== undefined) found.endsAt = patch.endsAt;
  return found;
}

export async function deleteVoucher(id: string): Promise<void> {
  const done = await tryDb(async (db) => {
    await db.delete(schema.vouchers).where(eq(schema.vouchers.id, id));
    return true;
  });
  if (!done) {
    const store = getMemoryStore();
    store.vouchers = store.vouchers.filter((v) => v.id !== id);
  }
}

export async function validateVoucherCode(
  rawCode: string,
  subtotal: number,
): Promise<{
  valid: boolean;
  message: string;
  discountAmount: number;
  voucher?: VoucherRecord;
}> {
  const clean = rawCode.trim().toUpperCase();
  if (!clean) return { valid: false, message: "Vui lòng nhập mã ưu đãi.", discountAmount: 0 };
  const all = await listVouchers();
  const v = all.find((x) => x.code.toUpperCase() === clean);
  if (!v || !v.isActive) {
    return {
      valid: false,
      message: "Mã ưu đãi không tồn tại hoặc đã tạm dừng.",
      discountAmount: 0,
    };
  }
  const now = Date.now();
  if (now < new Date(v.startsAt).getTime() || now > new Date(v.endsAt).getTime()) {
    return { valid: false, message: "Mã ưu đãi đã hết thời gian áp dụng.", discountAmount: 0 };
  }
  if (v.usedCount >= v.usageLimit) {
    return { valid: false, message: "Mã ưu đãi đã hết lượt sử dụng.", discountAmount: 0 };
  }
  if (subtotal < v.minOrderAmount) {
    return {
      valid: false,
      message: `Đơn tối thiểu ${v.minOrderAmount.toLocaleString("vi-VN")}đ để dùng mã ${v.code}.`,
      discountAmount: 0,
    };
  }
  let discount =
    v.discountType === "percent" ? Math.round((subtotal * v.discountValue) / 100) : v.discountValue;
  if (v.maxDiscountAmount && discount > v.maxDiscountAmount) {
    discount = v.maxDiscountAmount;
  }
  discount = Math.min(subtotal, discount);
  return {
    valid: true,
    message: `Áp dụng mã ${v.code}: giảm ${discount.toLocaleString("vi-VN")}đ`,
    discountAmount: discount,
    voucher: v,
  };
}

// =========================================================================
// PAYMENT TRANSACTIONS & RECONCILIATION (Module 9)
// =========================================================================
export async function listPaymentTransactions(): Promise<PaymentTransactionRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.paymentTransactions)
      .orderBy(desc(schema.paymentTransactions.createdAt));
    return rows.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      orderCode: r.orderCode,
      transactionRef: r.transactionRef,
      provider: r.provider,
      method: r.method,
      amount: r.amount,
      status: r.status as PaymentTransactionRecord["status"],
      verifiedBy: r.verifiedBy,
      note: r.note,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().paymentTransactions;
}

export async function reconcilePaymentTransaction(input: {
  id: string;
  status: "paid" | "failed" | "refunded";
  transactionRef: string;
  verifiedBy: string;
  note: string;
}): Promise<PaymentTransactionRecord | null> {
  if (!input.transactionRef.trim() || !input.note.trim()) {
    throw new Error("Bắt buộc nhập mã tham chiếu giao dịch và ghi chú đối soát.");
  }

  const dbRow = await tryDb(async (db) => {
    const [updated] = await db
      .update(schema.paymentTransactions)
      .set({
        status: input.status,
        transactionRef: input.transactionRef.trim(),
        verifiedBy: input.verifiedBy,
        note: input.note.trim(),
      })
      .where(eq(schema.paymentTransactions.id, input.id))
      .returning();
    if (!updated) return null;

    if (updated.orderId) {
      await db
        .update(schema.orders)
        .set({
          paymentStatus: input.status === "paid" ? "paid" : input.status,
          updatedAt: new Date(),
        })
        .where(eq(schema.orders.id, updated.orderId));
    }
    return {
      id: updated.id,
      orderId: updated.orderId,
      orderCode: updated.orderCode,
      transactionRef: updated.transactionRef,
      provider: updated.provider,
      method: updated.method,
      amount: updated.amount,
      status: updated.status as PaymentTransactionRecord["status"],
      verifiedBy: updated.verifiedBy,
      note: updated.note,
      createdAt: safeIso(updated.createdAt),
    };
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  const found = store.paymentTransactions.find((p) => p.id === input.id);
  if (!found) return null;
  found.status = input.status;
  found.transactionRef = input.transactionRef.trim();
  found.verifiedBy = input.verifiedBy;
  found.note = input.note.trim();
  if (found.orderId) {
    const ord = store.orders.find((o) => o.id === found.orderId);
    if (ord) ord.paymentStatus = input.status === "paid" ? "paid" : input.status;
  }
  return found;
}

// =========================================================================
// CUSTOM BESPOKE REQUESTS & CONTACT MESSAGES (Module 11 & T6)
// =========================================================================
export async function listCustomRequests(): Promise<CustomRequestRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.customRequests)
      .orderBy(desc(schema.customRequests.createdAt));
    return rows.map((r) => ({
      id: r.id,
      customerName: r.customerName,
      customerPhone: r.customerPhone,
      customerEmail: r.customerEmail,
      budget: r.budget,
      colorPalette: r.colorPalette,
      preferredFlowers: r.preferredFlowers,
      description: r.description,
      referenceImages: safeArray<string>(r.referenceImages)
        .map((u) => normalizeMediaUrl(u))
        .filter(Boolean),
      quotedPrice: r.quotedPrice,
      status: r.status as CustomRequestRecord["status"],
      adminNote: r.adminNote,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().customRequests;
}

export async function createCustomRequest(input: {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  budget: number;
  colorPalette?: string;
  preferredFlowers?: string;
  description: string;
  referenceImages?: string[];
}): Promise<CustomRequestRecord> {
  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.customRequests)
      .values({
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        customerEmail: input.customerEmail?.trim() || null,
        budget: input.budget || 1000000,
        colorPalette: input.colorPalette?.trim() || null,
        preferredFlowers: input.preferredFlowers?.trim() || null,
        description: input.description.trim(),
        referenceImages: input.referenceImages ?? [],
        status: "new",
      })
      .returning();
    return {
      id: created!.id,
      customerName: created!.customerName,
      customerPhone: created!.customerPhone,
      customerEmail: created!.customerEmail,
      budget: created!.budget,
      colorPalette: created!.colorPalette,
      preferredFlowers: created!.preferredFlowers,
      description: created!.description,
      referenceImages: safeArray<string>(created!.referenceImages),
      quotedPrice: created!.quotedPrice,
      status: created!.status as CustomRequestRecord["status"],
      adminNote: created!.adminNote,
      createdAt: safeIso(created!.createdAt),
    };
  });
  const record: CustomRequestRecord = dbRow ?? {
    id: `creq-${Date.now()}`,
    customerName: input.customerName.trim(),
    customerPhone: input.customerPhone.trim(),
    customerEmail: input.customerEmail?.trim() || null,
    budget: input.budget || 1000000,
    colorPalette: input.colorPalette?.trim() || null,
    preferredFlowers: input.preferredFlowers?.trim() || null,
    description: input.description.trim(),
    referenceImages: input.referenceImages ?? [],
    quotedPrice: null,
    status: "new",
    adminNote: null,
    createdAt: new Date().toISOString(),
  };
  if (!dbRow) {
    getMemoryStore().customRequests.unshift(record);
  }
  await createAdminNotification({
    type: "custom_request",
    title: `Yêu cầu thiết kế hoa riêng từ ${record.customerName}`,
    message: `Ngân sách ${record.budget.toLocaleString("vi-VN")}đ — ${record.description.slice(0, 90)}`,
    linkTab: "custom_requests",
  });
  return record;
}

const CUSTOM_REQ_STATUS_VI: Record<CustomRequestRecord["status"], string> = {
  new: "Mới tiếp nhận",
  quoted: "Đã báo giá",
  confirmed: "Khách đã chốt mẫu",
  crafting: "Nghệ nhân đang cắm",
  completed: "Đã hoàn thành",
  cancelled: "Đã hủy yêu cầu",
};

export async function updateCustomRequest(
  id: string,
  patch: Partial<{
    quotedPrice: number | null;
    status: CustomRequestRecord["status"];
    adminNote: string;
  }>,
): Promise<CustomRequestRecord | null> {
  let updatedRecord: CustomRequestRecord | null = null;
  const dbRow = await tryDb(async (db) => {
    const [updated] = await db
      .update(schema.customRequests)
      .set(patch)
      .where(eq(schema.customRequests.id, id))
      .returning();
    if (!updated) return null;
    return {
      id: updated.id,
      customerName: updated.customerName,
      customerPhone: updated.customerPhone,
      customerEmail: updated.customerEmail,
      budget: updated.budget,
      colorPalette: updated.colorPalette,
      preferredFlowers: updated.preferredFlowers,
      description: updated.description,
      referenceImages: safeArray<string>(updated.referenceImages),
      quotedPrice: updated.quotedPrice,
      status: updated.status as CustomRequestRecord["status"],
      adminNote: updated.adminNote,
      createdAt: safeIso(updated.createdAt),
    };
  });
  if (dbRow) {
    updatedRecord = dbRow;
  } else {
    const found = getMemoryStore().customRequests.find((c) => c.id === id);
    if (!found) return null;
    Object.assign(found, patch);
    updatedRecord = found;
  }

  if (updatedRecord && (patch.quotedPrice !== undefined || patch.status !== undefined)) {
    const stLabel = CUSTOM_REQ_STATUS_VI[updatedRecord.status] || updatedRecord.status;
    const priceText = updatedRecord.quotedPrice
      ? `Báo giá: ${updatedRecord.quotedPrice.toLocaleString("vi-VN")} đ. `
      : "";
    await createCustomerNotification({
      customerEmail: updatedRecord.customerEmail,
      customerPhone: updatedRecord.customerPhone,
      type: "custom_quote",
      title: `Yêu cầu hoa thiết kế riêng: ${stLabel}`,
      message: `${priceText}${updatedRecord.adminNote || updatedRecord.description.slice(0, 100)}`,
      linkUrl: "/taikhoan?tab=notifications",
    });
  }

  return updatedRecord;
}

export async function deleteCustomRequest(id: string): Promise<boolean> {
  const dbRes = await tryDb(async (db) => {
    await db.delete(schema.customRequests).where(eq(schema.customRequests.id, id));
    return true;
  });
  if (dbRes) return true;
  const store = getMemoryStore();
  const prevLen = store.customRequests.length;
  store.customRequests = store.customRequests.filter((c) => c.id !== id);
  return store.customRequests.length < prevLen;
}

export async function listContactMessages(): Promise<ContactMessageRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.contactMessages)
      .orderBy(desc(schema.contactMessages.createdAt));
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      topic: r.topic,
      message: r.message,
      status: r.status as "new" | "replied",
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().contactMessages;
}

export async function createContactMessage(input: {
  name: string;
  phone: string;
  topic: string;
  message: string;
}): Promise<ContactMessageRecord> {
  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.contactMessages)
      .values({
        name: input.name.trim(),
        phone: input.phone.trim(),
        topic: input.topic.trim(),
        message: input.message.trim(),
        status: "new",
      })
      .returning();
    return {
      id: created!.id,
      name: created!.name,
      phone: created!.phone,
      topic: created!.topic,
      message: created!.message,
      status: created!.status as "new" | "replied",
      createdAt: safeIso(created!.createdAt),
    };
  });
  const record: ContactMessageRecord = dbRow ?? {
    id: `cmsg-${Date.now()}`,
    name: input.name.trim(),
    phone: input.phone.trim(),
    topic: input.topic.trim(),
    message: input.message.trim(),
    status: "new",
    createdAt: new Date().toISOString(),
  };
  if (!dbRow) getMemoryStore().contactMessages.unshift(record);

  await createAdminNotification({
    type: "contact",
    title: `Lời nhắn mới từ ${record.name} (${record.phone})`,
    message: `[${record.topic}] ${record.message.slice(0, 100)}`,
    linkTab: "custom_requests",
  });
  return record;
}

export async function markContactMessageReplied(id: string): Promise<void> {
  const done = await tryDb(async (db) => {
    await db
      .update(schema.contactMessages)
      .set({ status: "replied" })
      .where(eq(schema.contactMessages.id, id));
    return true;
  });
  if (!done) {
    const found = getMemoryStore().contactMessages.find((c) => c.id === id);
    if (found) found.status = "replied";
  }
}

// =========================================================================
// REVIEWS (Module 12)
// =========================================================================
export async function listReviews(filters?: {
  productId?: string;
  userId?: string;
  includeHidden?: boolean;
}): Promise<ReviewRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db.select().from(schema.reviews).orderBy(desc(schema.reviews.createdAt));
    if (!rows.length) return null;
    return rows.map((r) => ({
      id: r.id,
      productId: r.productId,
      userId: r.userId,
      authorName: r.authorName,
      authorAvatar: normalizeMediaUrl(r.authorAvatar) || streets[0]!.src,
      rating: r.rating,
      variantSummary: r.variantSummary || "Tiêu chuẩn",
      comment: r.comment,
      media: safeArray<{ kind: "image" | "video"; url: string; poster?: string }>(r.media).map(
        (m) => ({
          ...m,
          url: normalizeMediaUrl(m?.url),
          ...(m?.poster ? { poster: normalizeMediaUrl(m.poster) } : {}),
        }),
      ),
      helpfulCount: r.helpfulCount,
      status: r.status as "approved" | "pending" | "hidden",
      adminReply: r.adminReply,
      repliedAt: safeNullableIso(r.repliedAt),
      createdAt: safeIso(r.createdAt),
    }));
  });

  let list = dbRows ?? getMemoryStore().reviews;
  if (!filters?.includeHidden) list = list.filter((r) => r.status === "approved");
  if (filters?.productId) list = list.filter((r) => r.productId === filters.productId);
  if (filters?.userId) list = list.filter((r) => r.userId === filters.userId);
  return list;
}

export async function createReview(input: {
  productId: string;
  userId?: string | null;
  authorName: string;
  authorAvatar?: string | null;
  rating: number;
  variantSummary: string;
  comment: string;
}) {
  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.reviews)
      .values({
        productId: input.productId,
        userId: input.userId || null,
        authorName: input.authorName,
        authorAvatar: input.authorAvatar || streets[3]!.src,
        rating: Math.min(5, Math.max(1, input.rating)),
        variantSummary: input.variantSummary,
        comment: input.comment.trim(),
        media: [],
        helpfulCount: 0,
        status: "approved",
      })
      .returning();
    return {
      id: created!.id,
      productId: created!.productId,
      userId: created!.userId,
      authorName: created!.authorName,
      authorAvatar: created!.authorAvatar || streets[3]!.src,
      rating: created!.rating,
      variantSummary: created!.variantSummary || "Tiêu chuẩn",
      comment: created!.comment,
      media: [],
      helpfulCount: 0,
      status: "approved" as const,
      adminReply: null,
      repliedAt: null,
      createdAt: safeIso(created!.createdAt),
    };
  });
  if (dbRow) return dbRow;

  const created: ReviewRecord = {
    id: `rev-${Date.now()}`,
    productId: input.productId,
    userId: input.userId || null,
    authorName: input.authorName,
    authorAvatar: input.authorAvatar || streets[3]!.src,
    rating: Math.min(5, Math.max(1, input.rating)),
    variantSummary: input.variantSummary,
    comment: input.comment.trim(),
    media: [],
    helpfulCount: 0,
    status: "approved",
    adminReply: null,
    repliedAt: null,
    createdAt: new Date().toISOString(),
  };
  getMemoryStore().reviews.unshift(created);
  return created;
}

export async function updateReviewStatus(id: string, status: "approved" | "pending" | "hidden") {
  const done = await tryDb(async (db) => {
    await db.update(schema.reviews).set({ status }).where(eq(schema.reviews.id, id));
    return true;
  });
  if (!done) {
    const found = getMemoryStore().reviews.find((r) => r.id === id);
    if (found) found.status = status;
  }
}

export async function replyToReview(id: string, adminReply: string) {
  const now = new Date();
  const done = await tryDb(async (db) => {
    await db
      .update(schema.reviews)
      .set({ adminReply: adminReply.trim(), repliedAt: now, status: "approved" })
      .where(eq(schema.reviews.id, id));
    return true;
  });
  if (!done) {
    const found = getMemoryStore().reviews.find((r) => r.id === id);
    if (found) {
      found.adminReply = adminReply.trim();
      found.repliedAt = now.toISOString();
      found.status = "approved";
    }
  }
}

export async function deleteReview(id: string) {
  const done = await tryDb(async (db) => {
    await db.delete(schema.reviews).where(eq(schema.reviews.id, id));
    return true;
  });
  if (!done) {
    const store = getMemoryStore();
    store.reviews = store.reviews.filter((r) => r.id !== id);
  }
}

// =========================================================================
// WEBSITE CMS (Module 13)
// =========================================================================
let tinhoaBootstrapDone = false;

export async function listCmsContents(): Promise<CmsContentRecord[]> {
  const dbRows = await tryDb(async (db) => {
    let rows = await db
      .select()
      .from(schema.cmsContents)
      .orderBy(desc(schema.cmsContents.updatedAt));
    if (!rows.some((r) => r.sectionType === "news") && !tinhoaBootstrapDone) {
      tinhoaBootstrapDone = true;
      await db
        .insert(schema.cmsContents)
        .values(
          DEFAULT_TINHOA_SEEDS.map((item) => ({
            key: item.key,
            sectionType: "news",
            title: item.title,
            subtitle: item.subtitle,
            body: item.body,
            imageUrl: item.imageUrl || null,
            seoTitle: `${item.title} — Tin hoa Hương Ly`,
            seoDescription: item.subtitle,
            isPublished: true,
          })),
        )
        .onConflictDoNothing();
      rows = await db.select().from(schema.cmsContents).orderBy(desc(schema.cmsContents.updatedAt));
    } else if (rows.some((r) => r.sectionType === "news")) {
      tinhoaBootstrapDone = true;
    }
    return rows.map((r) => ({
      id: r.id,
      key: r.key,
      sectionType: r.sectionType as CmsContentRecord["sectionType"],
      title: r.title,
      subtitle: r.subtitle,
      body: r.body,
      imageUrl: r.imageUrl ? normalizeMediaUrl(r.imageUrl) : null,
      seoTitle: r.seoTitle,
      seoDescription: r.seoDescription,
      isPublished: r.isPublished,
      updatedAt: safeIso(r.updatedAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().cmsContents;
}

export async function upsertCmsContent(input: {
  id?: string;
  key: string;
  sectionType: CmsContentRecord["sectionType"];
  title: string;
  subtitle?: string;
  body: string;
  imageUrl?: string;
  seoTitle?: string;
  seoDescription?: string;
  isPublished?: boolean;
}): Promise<CmsContentRecord> {
  const cleanKey = input.key.trim().toLowerCase();
  if (input.sectionType === "news") tinhoaBootstrapDone = true;
  const dbRow = await tryDb(async (db) => {
    const existing = input.id
      ? await db
          .select()
          .from(schema.cmsContents)
          .where(eq(schema.cmsContents.id, input.id))
          .limit(1)
      : await db
          .select()
          .from(schema.cmsContents)
          .where(eq(schema.cmsContents.key, cleanKey))
          .limit(1);
    if (existing[0]) {
      const [updated] = await db
        .update(schema.cmsContents)
        .set({
          key: cleanKey,
          sectionType: input.sectionType,
          title: input.title.trim(),
          subtitle: input.subtitle?.trim() || null,
          body: input.body.trim(),
          imageUrl: input.imageUrl?.trim() || null,
          seoTitle: input.seoTitle?.trim() || null,
          seoDescription: input.seoDescription?.trim() || null,
          isPublished: input.isPublished ?? true,
          updatedAt: new Date(),
        })
        .where(eq(schema.cmsContents.id, existing[0].id))
        .returning();
      return {
        id: updated!.id,
        key: updated!.key,
        sectionType: updated!.sectionType as CmsContentRecord["sectionType"],
        title: updated!.title,
        subtitle: updated!.subtitle,
        body: updated!.body,
        imageUrl: updated!.imageUrl ? normalizeMediaUrl(updated!.imageUrl) : null,
        seoTitle: updated!.seoTitle,
        seoDescription: updated!.seoDescription,
        isPublished: updated!.isPublished,
        updatedAt: safeIso(updated!.updatedAt),
      };
    }
    const [created] = await db
      .insert(schema.cmsContents)
      .values({
        key: cleanKey,
        sectionType: input.sectionType,
        title: input.title.trim(),
        subtitle: input.subtitle?.trim() || null,
        body: input.body.trim(),
        imageUrl: input.imageUrl?.trim() || null,
        seoTitle: input.seoTitle?.trim() || null,
        seoDescription: input.seoDescription?.trim() || null,
        isPublished: input.isPublished ?? true,
      })
      .returning();
    return {
      id: created!.id,
      key: created!.key,
      sectionType: created!.sectionType as CmsContentRecord["sectionType"],
      title: created!.title,
      subtitle: created!.subtitle,
      body: created!.body,
      imageUrl: created!.imageUrl ? normalizeMediaUrl(created!.imageUrl) : null,
      seoTitle: created!.seoTitle,
      seoDescription: created!.seoDescription,
      isPublished: created!.isPublished,
      updatedAt: safeIso(created!.updatedAt),
    };
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  const existing = input.id
    ? store.cmsContents.find((c) => c.id === input.id)
    : store.cmsContents.find((c) => c.key === cleanKey);
  if (existing) {
    existing.key = cleanKey;
    existing.title = input.title.trim();
    existing.sectionType = input.sectionType;
    existing.subtitle = input.subtitle?.trim() || null;
    existing.body = input.body.trim();
    existing.imageUrl = input.imageUrl?.trim() ? normalizeMediaUrl(input.imageUrl.trim()) : null;
    existing.seoTitle = input.seoTitle?.trim() || null;
    existing.seoDescription = input.seoDescription?.trim() || null;
    existing.isPublished = input.isPublished ?? true;
    existing.updatedAt = new Date().toISOString();
    return existing;
  }
  const created: CmsContentRecord = {
    id: `cms-${Date.now()}`,
    key: cleanKey,
    sectionType: input.sectionType,
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || null,
    body: input.body.trim(),
    imageUrl: input.imageUrl?.trim() ? normalizeMediaUrl(input.imageUrl.trim()) : null,
    seoTitle: input.seoTitle?.trim() || null,
    seoDescription: input.seoDescription?.trim() || null,
    isPublished: input.isPublished ?? true,
    updatedAt: new Date().toISOString(),
  };
  store.cmsContents.unshift(created);
  return created;
}

export async function deleteCmsContent(id: string): Promise<void> {
  tinhoaBootstrapDone = true;
  const done = await tryDb(async (db) => {
    await db.delete(schema.cmsContents).where(eq(schema.cmsContents.id, id));
    return true;
  });
  if (!done) {
    const store = getMemoryStore();
    store.cmsContents = store.cmsContents.filter((c) => c.id !== id);
  }
}

// =========================================================================
// ADMIN NOTIFICATIONS (Module 14)
// =========================================================================
export async function listAdminNotifications(): Promise<AdminNotificationRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.adminNotifications)
      .orderBy(desc(schema.adminNotifications.createdAt))
      .limit(50);
    return rows.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      message: r.message,
      linkTab: r.linkTab,
      isRead: r.isRead,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().adminNotifications;
}

export async function createAdminNotification(input: {
  type: string;
  title: string;
  message: string;
  linkTab?: string;
}): Promise<AdminNotificationRecord> {
  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.adminNotifications)
      .values({
        type: input.type,
        title: input.title,
        message: input.message,
        linkTab: input.linkTab || "dashboard",
        isRead: false,
      })
      .returning();
    return {
      id: created!.id,
      type: created!.type,
      title: created!.title,
      message: created!.message,
      linkTab: created!.linkTab,
      isRead: created!.isRead,
      createdAt: safeIso(created!.createdAt),
    };
  });
  if (dbRow) return dbRow;
  const created: AdminNotificationRecord = {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    type: input.type,
    title: input.title,
    message: input.message,
    linkTab: input.linkTab || "dashboard",
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  getMemoryStore().adminNotifications.unshift(created);
  return created;
}

export async function markNotificationRead(id: string): Promise<void> {
  const done = await tryDb(async (db) => {
    await db
      .update(schema.adminNotifications)
      .set({ isRead: true })
      .where(eq(schema.adminNotifications.id, id));
    return true;
  });
  if (!done) {
    const found = getMemoryStore().adminNotifications.find((n) => n.id === id);
    if (found) found.isRead = true;
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  const done = await tryDb(async (db) => {
    await db.update(schema.adminNotifications).set({ isRead: true });
    return true;
  });
  if (!done) {
    getMemoryStore().adminNotifications.forEach((n) => {
      n.isRead = true;
    });
  }
}

// =========================================================================
// SYSTEM SETTINGS (Module 16)
// =========================================================================
export async function getSiteSettings(): Promise<SiteSettingsRecord> {
  const dbRow = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.siteSettings)
      .where(eq(schema.siteSettings.id, 1))
      .limit(1);
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      shopName: r.shopName,
      hotline: r.hotline,
      address: r.address,
      email: r.email,
      workingHours: r.workingHours,
      shippingFee: r.shippingFee,
      freeShippingThreshold: r.freeShippingThreshold,
      bankName: r.bankName,
      bankAccountNo: r.bankAccountNo,
      bankAccountName: r.bankAccountName,
      seoTitle: r.seoTitle,
      seoDescription: r.seoDescription,
      updatedAt: safeIso(r.updatedAt),
    };
  });
  if (dbRow) return dbRow;
  return getMemoryStore().siteSettings;
}

export async function updateSiteSettings(
  patch: Partial<Omit<SiteSettingsRecord, "id" | "updatedAt">>,
): Promise<SiteSettingsRecord> {
  const dbRow = await tryDb(async (db) => {
    const existing = await db
      .select()
      .from(schema.siteSettings)
      .where(eq(schema.siteSettings.id, 1))
      .limit(1);
    if (!existing[0]) {
      await db.insert(schema.siteSettings).values({ id: 1, ...patch });
    } else {
      await db
        .update(schema.siteSettings)
        .set({ ...patch, updatedAt: new Date() })
        .where(eq(schema.siteSettings.id, 1));
    }
    return getSiteSettings();
  });
  if (dbRow) return dbRow;
  const store = getMemoryStore();
  Object.assign(store.siteSettings, patch, { updatedAt: new Date().toISOString() });
  return store.siteSettings;
}

// =========================================================================
// STRICT IMMUTABLE AUDIT LOGS (Module 17 — Append-Only)
// =========================================================================
export async function appendAuditLog(input: {
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  module: string;
  targetId?: string | null;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
  ipAddress?: string;
}): Promise<AuditLogRecord> {
  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.auditLogs)
      .values({
        actorId: input.actorId,
        actorName: input.actorName,
        actorRole: input.actorRole,
        action: input.action,
        module: input.module,
        targetId: input.targetId ?? null,
        beforeData: input.beforeData ?? null,
        afterData: input.afterData ?? null,
        ipAddress: input.ipAddress || "127.0.0.1",
      })
      .returning();
    return {
      id: created!.id,
      actorId: created!.actorId,
      actorName: created!.actorName,
      actorRole: created!.actorRole,
      action: created!.action,
      module: created!.module,
      targetId: created!.targetId,
      beforeData: created!.beforeData,
      afterData: created!.afterData,
      ipAddress: created!.ipAddress,
      createdAt: safeIso(created!.createdAt),
    };
  });
  if (dbRow) return dbRow;
  const created: AuditLogRecord = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: input.actorRole,
    action: input.action,
    module: input.module,
    targetId: input.targetId ?? null,
    beforeData: input.beforeData ?? null,
    afterData: input.afterData ?? null,
    ipAddress: input.ipAddress || "127.0.0.1",
    createdAt: new Date().toISOString(),
  };
  getMemoryStore().auditLogs.unshift(created);
  return created;
}

export async function listAuditLogs(moduleFilter?: string): Promise<AuditLogRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = moduleFilter
      ? await db
          .select()
          .from(schema.auditLogs)
          .where(eq(schema.auditLogs.module, moduleFilter))
          .orderBy(desc(schema.auditLogs.createdAt))
          .limit(200)
      : await db
          .select()
          .from(schema.auditLogs)
          .orderBy(desc(schema.auditLogs.createdAt))
          .limit(200);
    return rows.map((r) => ({
      id: r.id,
      actorId: r.actorId,
      actorName: r.actorName,
      actorRole: r.actorRole,
      action: r.action,
      module: r.module,
      targetId: r.targetId,
      beforeData: r.beforeData,
      afterData: r.afterData,
      ipAddress: r.ipAddress,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  const all = getMemoryStore().auditLogs;
  return moduleFilter ? all.filter((a) => a.module === moduleFilter) : [...all];
}

// =========================================================================
// CUSTOMERS & STAFF RBAC (Modules 6 & 7)
// =========================================================================
export async function listCustomers(preloadedOrders?: OrderRecord[]) {
  const orders = preloadedOrders ?? (await listOrders());
  const dbUsers = await tryDb(async (db) => {
    const rows = await db
      .select({ user: schema.users, roleName: schema.roles.name })
      .from(schema.users)
      .innerJoin(schema.roles, eq(schema.users.roleId, schema.roles.id))
      .orderBy(desc(schema.users.createdAt));
    return rows.map((r) => mapDbUserRow(r));
  });

  const usersList = dbUsers ?? getMemoryStore().users;

  return usersList.map((u) => {
    const userOrders = orders.filter((o) => o.userId === u.id && o.status !== "cancelled");
    return {
      id: u.id,
      username: u.username,
      email: u.email,
      phone: u.phone,
      fullName: u.fullName,
      avatarUrl: u.avatarUrl,
      city: u.city,
      address: u.address,
      role: u.role,
      authProvider: u.authProvider,
      isLocked: u.isLocked,
      loyaltyTier: u.loyaltyTier,
      notes: u.notes,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      orderCount: userOrders.length,
      totalSpent: userOrders.reduce((s, o) => s + o.totalAmount, 0),
    };
  });
}

export async function updateCustomerByAdmin(
  userId: string,
  patch: Partial<{
    fullName: string;
    phone: string | null;
    city: string | null;
    address: string | null;
    isLocked: boolean;
    loyaltyTier: string;
    notes: string | null;
  }>,
): Promise<UserRecord | null> {
  const dbRow = await tryDb(async (db) => {
    await db
      .update(schema.users)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(schema.users.id, userId));
    return getUserById(userId);
  });
  if (dbRow) return dbRow;
  const u = getMemoryStore().users.find((x) => x.id === userId);
  if (!u) return null;
  Object.assign(u, patch);
  return u;
}

export async function upsertStaffMember(input: {
  id?: string;
  username?: string;
  email: string;
  phone?: string;
  fullName: string;
  role: RoleName;
  password?: string;
  isLocked?: boolean;
}): Promise<UserRecord> {
  const email = input.email.trim().toLowerCase();
  const passwordHash = input.password ? await bcrypt.hash(input.password, 10) : undefined;

  const dbRow = await tryDb(async (db) => {
    let roleRow = (
      await db.select().from(schema.roles).where(eq(schema.roles.name, input.role)).limit(1)
    )[0];
    if (!roleRow) {
      [roleRow] = await db
        .insert(schema.roles)
        .values({ name: input.role, description: input.role })
        .returning();
    }

    if (input.id) {
      await db
        .update(schema.users)
        .set({
          roleId: roleRow!.id,
          fullName: input.fullName.trim(),
          email,
          phone: input.phone?.trim() || null,
          ...(passwordHash ? { passwordHash } : {}),
          ...(input.isLocked !== undefined ? { isLocked: input.isLocked } : {}),
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, input.id));
      const updated = await getUserById(input.id);
      if (updated) return updated;
    }

    const username =
      input.username?.trim() ||
      email.split("@")[0]!.replace(/[^a-z0-9_]/gi, "") + Math.floor(10 + Math.random() * 90);
    const [created] = await db
      .insert(schema.users)
      .values({
        roleId: roleRow!.id,
        username,
        email,
        phone: input.phone?.trim() || null,
        fullName: input.fullName.trim(),
        passwordHash: passwordHash || (await bcrypt.hash("HuongLy@2026", 10)),
        avatarUrl: streets[0]!.src,
        city: "Hà Nội",
        authProvider: "credentials",
        loyaltyTier: "Nội bộ",
        isLocked: input.isLocked ?? false,
      })
      .returning();
    return (await getUserById(created!.id))!;
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  if (input.id) {
    const existing = store.users.find((u) => u.id === input.id);
    if (existing) {
      existing.role = input.role;
      existing.fullName = input.fullName.trim();
      existing.email = email;
      if (input.phone !== undefined) existing.phone = input.phone.trim() || null;
      if (passwordHash) existing.passwordHash = passwordHash;
      if (input.isLocked !== undefined) existing.isLocked = input.isLocked;
      return existing;
    }
  }
  const username =
    input.username?.trim() ||
    email.split("@")[0]!.replace(/[^a-z0-9_]/gi, "") + Math.floor(10 + Math.random() * 90);
  const created: UserRecord = {
    id: crypto.randomUUID(),
    role: input.role,
    username,
    email,
    phone: input.phone?.trim() || null,
    fullName: input.fullName.trim(),
    passwordHash: passwordHash || (await bcrypt.hash("HuongLy@2026", 10)),
    avatarUrl: streets[0]!.src,
    city: "Hà Nội",
    address: "17 phố Ngũ Nhạc, Hoàng Mai, Hà Nội",
    authProvider: "credentials",
    isLocked: input.isLocked ?? false,
    loyaltyTier: "Nội bộ",
    notes: "Nhân sự tiệm hoa Hương Ly",
    lastLoginAt: null,
    createdAt: new Date().toISOString(),
  };
  store.users.unshift(created);
  return created;
}

// =========================================================================
// OCCASION REMINDERS (Preserved Public Write-Only Contract)
// =========================================================================
export async function submitOccasionReminder(
  rawInput: unknown,
): Promise<{ ok: boolean; message: string }> {
  const parsed = reminderSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Bạn kiểm tra lại email và ngày nhé.",
    };
  }

  const data = parsed.data;
  const email = data.email.trim().toLowerCase();
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  if (data.date < today) {
    return { ok: false, message: "Chọn hôm nay hoặc một ngày sắp tới nhé." };
  }

  const dbResult = await tryDb(async (db) => {
    const oneHourAgo = new Date(Date.now() - 3600 * 1000);
    const recent = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.occasionReminders)
      .where(
        and(
          eq(schema.occasionReminders.email, email),
          gte(schema.occasionReminders.createdAt, oneHourAgo),
        ),
      );

    if ((recent[0]?.count ?? 0) >= 5) {
      return { ok: false, message: "Chưa lưu được; thử lại sau hoặc giảm số lời nhắc." };
    }

    await db
      .insert(schema.occasionReminders)
      .values({ email, occasion: data.occasion, eventDate: data.date })
      .onConflictDoNothing();

    return {
      ok: true,
      message: "Đã lưu ngày của bạn. Email nhắc dịp chưa được kích hoạt tại tiệm.",
    };
  });
  if (dbResult) return dbResult;

  if (process.env["SUPABASE_URL"] && process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error } = await supabaseAdmin.rpc("save_occasion_reminder", {
        p_email: email,
        p_occasion: data.occasion,
        p_date: data.date,
      });
      if (error) {
        return { ok: false, message: "Chưa lưu được; thử lại sau hoặc giảm số lời nhắc." };
      }
      return {
        ok: true,
        message: "Đã lưu ngày của bạn. Email nhắc dịp chưa được kích hoạt tại tiệm.",
      };
    } catch {
      // Fallback to memory store
    }
  }

  const store = getMemoryStore();
  const oneHourAgoMs = Date.now() - 3600 * 1000;
  const recentCount = store.reminders.filter(
    (r) => r.email === email && new Date(r.createdAt).getTime() > oneHourAgoMs,
  ).length;

  if (recentCount >= 5) {
    return { ok: false, message: "Chưa lưu được; thử lại sau hoặc giảm số lời nhắc." };
  }

  const exists = store.reminders.some(
    (r) => r.email === email && r.occasion === data.occasion && r.eventDate === data.date,
  );
  if (!exists) {
    store.reminders.unshift({
      id: `rem-${Date.now()}`,
      email,
      occasion: data.occasion,
      eventDate: data.date,
      createdAt: new Date().toISOString(),
    });
  }

  return { ok: true, message: "Đã lưu ngày của bạn. Email nhắc dịp chưa được kích hoạt tại tiệm." };
}

export async function listOccasionReminders(): Promise<ReminderRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.occasionReminders)
      .orderBy(desc(schema.occasionReminders.createdAt));
    return rows.map((r) => ({
      id: r.id,
      email: r.email,
      occasion: r.occasion as ReminderRecord["occasion"],
      eventDate: String(r.eventDate),
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().reminders;
}

export async function deleteOccasionReminder(id: string): Promise<void> {
  const done = await tryDb(async (db) => {
    await db.delete(schema.occasionReminders).where(eq(schema.occasionReminders.id, id));
    return true;
  });
  if (!done) {
    const store = getMemoryStore();
    store.reminders = store.reminders.filter((r) => r.id !== id);
  }
}

// =========================================================================
// ENTERPRISE ADMIN METRICS & ANALYTICS (Modules 1 & 15)
// =========================================================================
export type CustomerWithStats = Awaited<ReturnType<typeof listCustomers>>[number];

export async function getAdminDashboardMetrics(preloaded?: {
  orders?: OrderRecord[];
  products?: ProductRecord[];
  customers?: CustomerWithStats[];
  reviews?: ReviewRecord[];
  reminders?: ReminderRecord[];
  batches?: FloralBatchRecord[];
  vouchers?: VoucherRecord[];
  customRequests?: CustomRequestRecord[];
  contacts?: ContactMessageRecord[];
}) {
  const orders = preloaded?.orders ?? (await listOrders());
  const [
    allProducts,
    allCustomers,
    allReviews,
    allReminders,
    batches,
    vouchers,
    customRequests,
    contacts,
  ] = await Promise.all([
    preloaded?.products
      ? Promise.resolve(preloaded.products)
      : listProducts({ includeHidden: true }),
    preloaded?.customers ? Promise.resolve(preloaded.customers) : listCustomers(orders),
    preloaded?.reviews ? Promise.resolve(preloaded.reviews) : listReviews({ includeHidden: true }),
    preloaded?.reminders ? Promise.resolve(preloaded.reminders) : listOccasionReminders(),
    preloaded?.batches ? Promise.resolve(preloaded.batches) : listFloralBatches(),
    preloaded?.vouchers ? Promise.resolve(preloaded.vouchers) : listVouchers(),
    preloaded?.customRequests ? Promise.resolve(preloaded.customRequests) : listCustomRequests(),
    preloaded?.contacts ? Promise.resolve(preloaded.contacts) : listContactMessages(),
  ]);
  const allOrders = orders;

  const nonCancelled = allOrders.filter((o) => o.status !== "cancelled" && o.status !== "refunded");
  const totalRevenue = nonCancelled.reduce((sum, o) => sum + o.totalAmount, 0);

  // Calculate COGS + Floral Spoilage for true net profit
  const productCostMap = new Map(allProducts.map((p) => [p.id, p.costPrice]));
  const totalCogs = nonCancelled.reduce(
    (sum, o) =>
      sum +
      o.items.reduce((itemSum, item) => {
        const unitCost = productCostMap.get(item.productId) ?? Math.round(item.unitPrice * 0.56);
        return itemSum + unitCost * item.quantity;
      }, 0),
    0,
  );
  const totalSpoilageLoss = batches.reduce((sum, b) => sum + b.spoilageQty * b.unitCost, 0);
  const totalImportCost = batches.reduce((sum, b) => sum + b.importedQty * b.unitCost, 0);
  const netProfit = Math.max(0, totalRevenue - totalCogs - totalSpoilageLoss);

  const todayStr = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(
    new Date(),
  );
  const todayOrders = nonCancelled.filter((o) => o.createdAt.slice(0, 10) === todayStr);
  const todayRevenue = todayOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const pendingOrdersCount = allOrders.filter(
    (o) => o.status === "pending" || o.status === "confirmed" || o.status === "preparing",
  ).length;
  const lowStockProducts = allProducts.filter((p) => p.stock <= 5);
  const outOfStockCount = allProducts.filter((p) => p.stock === 0).length;
  const expiringBatches = batches.filter(
    (b) => b.remainingQty > 0 && new Date(b.expiresAt).getTime() - Date.now() <= 24 * 3600000,
  );
  const customerAccounts = allCustomers.filter((c) => c.role === "customer");
  const newCustomersToday = customerAccounts.filter(
    (c) => c.createdAt.slice(0, 10) === todayStr,
  ).length;

  const buildDaySeries = (days: number) => {
    const series: {
      date: string;
      label: string;
      revenue: number;
      orders: number;
      profit: number;
    }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(d);
      const label = `${d.getDate()}/${d.getMonth() + 1}`;
      const matched = nonCancelled.filter((o) => o.createdAt.slice(0, 10) === iso);
      const rev = matched.reduce((s, o) => s + o.totalAmount, 0);
      series.push({
        date: iso,
        label,
        revenue: rev,
        orders: matched.length,
        profit: Math.round(rev * 0.42),
      });
    }
    return series;
  };

  // Monthly series (last 6 months)
  const buildMonthSeries = () => {
    const series: {
      date: string;
      label: string;
      revenue: number;
      orders: number;
      profit: number;
    }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const m = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
      const matched = nonCancelled.filter((o) => o.createdAt.slice(0, 7) === ym);
      const rev = matched.reduce((s, o) => s + o.totalAmount, 0);
      series.push({
        date: ym,
        label: `Th${m.getMonth() + 1}`,
        revenue: rev,
        orders: matched.length,
        profit: Math.round(rev * 0.42),
      });
    }
    return series;
  };

  // Yearly series (last 3 years)
  const buildYearSeries = () => {
    const nowYear = new Date().getFullYear();
    return [nowYear - 2, nowYear - 1, nowYear].map((yr) => {
      const matched = nonCancelled.filter((o) => o.createdAt.startsWith(String(yr)));
      const rev = matched.reduce((s, o) => s + o.totalAmount, 0);
      return {
        date: String(yr),
        label: String(yr),
        revenue: rev,
        orders: matched.length,
        profit: Math.round(rev * 0.42),
      };
    });
  };

  const statusCounts = {
    pending: allOrders.filter((o) => o.status === "pending" || o.status === "confirmed").length,
    preparing: allOrders.filter((o) => o.status === "preparing").length,
    shipping: allOrders.filter((o) => o.status === "shipping").length,
    delivered: allOrders.filter((o) => o.status === "delivered").length,
    cancelled: allOrders.filter(
      (o) => o.status === "cancelled" || o.status === "refund_requested" || o.status === "refunded",
    ).length,
  };

  const paymentMethods = [
    {
      key: "payos",
      label: "PayOS / VietQR",
      count: allOrders.filter(
        (o) =>
          o.paymentMethod === "payos" || o.paymentMethod === "vietqr" || o.paymentMethod === "bank",
      ).length,
    },
    {
      key: "cod",
      label: "Tiền mặt khi nhận (COD)",
      count: allOrders.filter((o) => o.paymentMethod === "cod").length,
    },
    {
      key: "vnpay",
      label: "Cổng VNPAY / Thẻ",
      count: allOrders.filter((o) => o.paymentMethod === "vnpay").length,
    },
    {
      key: "momo",
      label: "Ví MoMo",
      count: allOrders.filter((o) => o.paymentMethod === "momo" || o.paymentMethod === "sepay")
        .length,
    },
  ];

  const topBestsellers = [...allProducts]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 10)
    .map((p) => ({
      id: p.id,
      name: p.name,
      categoryName: p.categoryName,
      soldCount: p.soldCount,
      price: p.price,
      stock: p.stock,
      revenue: p.soldCount * p.price,
    }));

  const slowMovingProducts = [...allProducts]
    .sort((a, b) => a.soldCount - b.soldCount)
    .slice(0, 5)
    .map((p) => ({
      id: p.id,
      name: p.name,
      soldCount: p.soldCount,
      stock: p.stock,
      price: p.price,
    }));

  const deliveredCount = statusCounts.delivered;
  const deliveredDenominator = Math.max(1, deliveredCount + statusCounts.cancelled);
  const onTimeRate = Math.round((deliveredCount / deliveredDenominator) * 1000) / 10;
  const aov = nonCancelled.length ? Math.round(totalRevenue / nonCancelled.length) : 0;

  return {
    kpis: {
      totalRevenue,
      netProfit,
      totalCogs,
      totalSpoilageLoss,
      totalImportCost,
      totalOrders: allOrders.length,
      totalCustomers: customerAccounts.length,
      newCustomersToday,
      totalProducts: allProducts.length,
      lowStockCount: lowStockProducts.length,
      outOfStockCount,
      expiringBatchesCount: expiringBatches.length,
      todayRevenue,
      todayOrdersCount: todayOrders.length,
      pendingOrdersCount,
      activeVouchersCount: vouchers.filter((v) => v.isActive).length,
      openCustomRequestsCount: customRequests.filter(
        (c) => c.status === "new" || c.status === "quoted",
      ).length,
      unreadContactsCount: contacts.filter((c) => c.status === "new").length,
    },
    revenue7d: buildDaySeries(7),
    revenue30d: buildDaySeries(30),
    revenueMonthly: buildMonthSeries(),
    revenueYearly: buildYearSeries(),
    statusBreakdown: [
      {
        name: "Chờ xử lý / Cắm hoa",
        value: statusCounts.pending + statusCounts.preparing,
        color: "#a9873f",
      },
      { name: "Đang giao hỏa tốc", value: statusCounts.shipping, color: "#5c7a67" },
      { name: "Đã giao hoàn tất", value: statusCounts.delivered, color: "#24402f" },
      { name: "Đã hủy / Hoàn tiền", value: statusCounts.cancelled, color: "#9e4f49" },
    ],
    onTimeRate,
    completedCount: deliveredCount,
    cancelledCount: statusCounts.cancelled,
    paymentMethods,
    aov,
    topBestsellers,
    slowMovingProducts,
    urgentActions: {
      pendingOrders: pendingOrdersCount,
      lowStock: lowStockProducts.length,
      expiringBatches: expiringBatches.length,
      remindersCount: allReminders.length,
      pendingReviews: allReviews.filter((r) => r.status === "pending").length,
    },
  };
}

// =========================================================================
// CUSTOMER NOTIFICATION INBOX (/taikhoan)
// =========================================================================
export async function createCustomerNotification(input: {
  userId?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  type: CustomerNotificationRecord["type"];
  title: string;
  message: string;
  linkUrl?: string | null;
}): Promise<CustomerNotificationRecord> {
  const cleanEmail = input.customerEmail?.trim().toLowerCase() || null;
  const cleanPhone = input.customerPhone?.trim() || null;
  let resolvedUserId = input.userId || null;

  if (!resolvedUserId && (cleanEmail || cleanPhone)) {
    const matchedUser = await tryDb(async (db) => {
      const conds = [];
      if (cleanEmail) conds.push(eq(sql`lower(${schema.users.email})`, cleanEmail));
      if (cleanPhone) conds.push(eq(schema.users.phone, cleanPhone));
      const rows = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(conds.length > 1 ? or(...conds) : conds[0]!)
        .limit(1);
      return rows[0]?.id ?? null;
    });
    if (matchedUser) {
      resolvedUserId = matchedUser;
    } else if (!resolvedUserId) {
      const memMatch = getMemoryStore().users.find(
        (u) =>
          (cleanEmail && u.email.toLowerCase() === cleanEmail) ||
          (cleanPhone && u.phone === cleanPhone),
      );
      if (memMatch) resolvedUserId = memMatch.id;
    }
  }

  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.customerNotifications)
      .values({
        userId: resolvedUserId,
        customerEmail: cleanEmail,
        customerPhone: cleanPhone,
        type: input.type,
        title: input.title,
        message: input.message,
        linkUrl: input.linkUrl ?? null,
        isRead: false,
      })
      .returning();
    return {
      id: created!.id,
      userId: created!.userId,
      customerEmail: created!.customerEmail,
      customerPhone: created!.customerPhone,
      type: created!.type as CustomerNotificationRecord["type"],
      title: created!.title,
      message: created!.message,
      linkUrl: created!.linkUrl,
      isRead: created!.isRead,
      createdAt: safeIso(created!.createdAt),
    };
  });
  if (dbRow) return dbRow;

  const rec: CustomerNotificationRecord = {
    id: `cnotif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: resolvedUserId,
    customerEmail: cleanEmail,
    customerPhone: cleanPhone,
    type: input.type,
    title: input.title,
    message: input.message,
    linkUrl: input.linkUrl ?? null,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  getMemoryStore().customerNotifications.unshift(rec);
  return rec;
}

export async function listCustomerNotifications(filter: {
  userId?: string | null;
  email?: string | null;
  phone?: string | null;
}): Promise<CustomerNotificationRecord[]> {
  const cleanEmail = filter.email?.trim().toLowerCase() || null;
  const cleanPhone = filter.phone?.trim() || null;
  const cleanUserId = filter.userId?.trim() || null;
  if (!cleanUserId && !cleanEmail && !cleanPhone) return [];

  const dbRows = await tryDb(async (db) => {
    const conds = [];
    if (cleanUserId) conds.push(eq(schema.customerNotifications.userId, cleanUserId));
    if (cleanEmail) {
      conds.push(eq(sql`lower(${schema.customerNotifications.customerEmail})`, cleanEmail));
    }
    if (cleanPhone) conds.push(eq(schema.customerNotifications.customerPhone, cleanPhone));
    const rows = await db
      .select()
      .from(schema.customerNotifications)
      .where(conds.length > 1 ? or(...conds) : conds[0]!)
      .orderBy(desc(schema.customerNotifications.createdAt));
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      customerEmail: r.customerEmail,
      customerPhone: r.customerPhone,
      type: r.type as CustomerNotificationRecord["type"],
      title: r.title,
      message: r.message,
      linkUrl: r.linkUrl,
      isRead: r.isRead,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;

  return getMemoryStore().customerNotifications.filter(
    (n) =>
      (cleanUserId && n.userId === cleanUserId) ||
      (cleanEmail && n.customerEmail?.toLowerCase() === cleanEmail) ||
      (cleanPhone && n.customerPhone === cleanPhone),
  );
}

export async function markCustomerNotificationsRead(filter: {
  userId?: string | null;
  email?: string | null;
  phone?: string | null;
  notificationId?: string;
}): Promise<void> {
  const cleanEmail = filter.email?.trim().toLowerCase() || null;
  const cleanPhone = filter.phone?.trim() || null;
  const cleanUserId = filter.userId?.trim() || null;

  const done = await tryDb(async (db) => {
    if (filter.notificationId) {
      await db
        .update(schema.customerNotifications)
        .set({ isRead: true })
        .where(eq(schema.customerNotifications.id, filter.notificationId));
      return true;
    }
    const conds = [];
    if (cleanUserId) conds.push(eq(schema.customerNotifications.userId, cleanUserId));
    if (cleanEmail) {
      conds.push(eq(sql`lower(${schema.customerNotifications.customerEmail})`, cleanEmail));
    }
    if (cleanPhone) conds.push(eq(schema.customerNotifications.customerPhone, cleanPhone));
    if (conds.length > 0) {
      await db
        .update(schema.customerNotifications)
        .set({ isRead: true })
        .where(conds.length > 1 ? or(...conds) : conds[0]!);
    }
    return true;
  });
  if (done) return;

  for (const n of getMemoryStore().customerNotifications) {
    if (filter.notificationId) {
      if (n.id === filter.notificationId) n.isRead = true;
    } else if (
      (cleanUserId && n.userId === cleanUserId) ||
      (cleanEmail && n.customerEmail?.toLowerCase() === cleanEmail) ||
      (cleanPhone && n.customerPhone === cleanPhone)
    ) {
      n.isRead = true;
    }
  }
}

// =========================================================================
// ZALO & CHATBOT HUMAN HANDOVER SESSIONS (chat_sessions)
// =========================================================================
function mapDbChatSession(r: typeof schema.chatSessions.$inferSelect): ChatSessionRecord {
  return {
    id: r.id,
    channel: r.channel,
    externalUserId: r.externalUserId,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    botMode: r.botMode === "MANUAL" ? "MANUAL" : "AUTO",
    muteUntil: safeNullableIso(r.muteUntil),
    handoverAt: safeNullableIso(r.handoverAt),
    handoverReason: r.handoverReason,
    recentMessages: safeArray<ChatSessionMessage>(r.recentMessages),
    lastSummary: r.lastSummary,
    botMessageIds: safeArray<string>(r.botMessageIds),
    createdAt: safeIso(r.createdAt),
    updatedAt: safeIso(r.updatedAt),
  };
}

export async function listChatSessions(): Promise<ChatSessionRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.chatSessions)
      .orderBy(desc(schema.chatSessions.updatedAt));
    return rows.map((r) => {
      const mapped = mapDbChatSession(r);
      if (
        mapped.botMode === "MANUAL" &&
        mapped.muteUntil &&
        new Date(mapped.muteUntil).getTime() <= Date.now()
      ) {
        return { ...mapped, botMode: "AUTO" as const, muteUntil: null };
      }
      return mapped;
    });
  });
  if (dbRows) return dbRows;

  return getMemoryStore()
    .chatSessions.map((s) => {
      if (s.botMode === "MANUAL" && s.muteUntil && new Date(s.muteUntil).getTime() <= Date.now()) {
        s.botMode = "AUTO";
        s.muteUntil = null;
      }
      return s;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getChatSessionByExternalId(
  externalUserId: string,
): Promise<ChatSessionRecord | null> {
  const cleanId = externalUserId.trim();
  const dbRow = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.chatSessions)
      .where(eq(schema.chatSessions.externalUserId, cleanId))
      .limit(1);
    const row = rows[0];
    if (!row) return null;
    const mapped = mapDbChatSession(row);
    if (
      mapped.botMode === "MANUAL" &&
      mapped.muteUntil &&
      new Date(mapped.muteUntil).getTime() <= Date.now()
    ) {
      await db
        .update(schema.chatSessions)
        .set({ botMode: "AUTO", muteUntil: null, updatedAt: new Date() })
        .where(eq(schema.chatSessions.id, row.id));
      return { ...mapped, botMode: "AUTO" as const, muteUntil: null };
    }
    return mapped;
  });
  if (dbRow !== null) return dbRow;

  const found = getMemoryStore().chatSessions.find((s) => s.externalUserId === cleanId) ?? null;
  if (
    found &&
    found.botMode === "MANUAL" &&
    found.muteUntil &&
    new Date(found.muteUntil).getTime() <= Date.now()
  ) {
    found.botMode = "AUTO";
    found.muteUntil = null;
  }
  return found;
}

export async function upsertChatSession(input: {
  externalUserId: string;
  channel?: string;
  customerName?: string;
  customerPhone?: string | null;
  botMode?: "AUTO" | "MANUAL";
  muteUntil?: string | null;
  handoverAt?: string | null;
  handoverReason?: string | null;
  appendMessage?: ChatSessionMessage;
  appendBotMessageId?: string;
  lastSummary?: string | null;
}): Promise<ChatSessionRecord> {
  const existing = await getChatSessionByExternalId(input.externalUserId);
  const nextMessages = [...(existing?.recentMessages ?? [])];
  if (input.appendMessage) {
    nextMessages.push(input.appendMessage);
  }
  const trimmedMessages = nextMessages.slice(-12);

  const nextBotIds = [...(existing?.botMessageIds ?? [])];
  if (input.appendBotMessageId && !nextBotIds.includes(input.appendBotMessageId)) {
    nextBotIds.push(input.appendBotMessageId);
  }
  const trimmedBotIds = nextBotIds.slice(-30);

  const dbRow = await tryDb(async (db) => {
    if (existing) {
      const [updated] = await db
        .update(schema.chatSessions)
        .set({
          ...(input.channel ? { channel: input.channel } : {}),
          ...(input.customerName ? { customerName: input.customerName } : {}),
          ...(input.customerPhone !== undefined ? { customerPhone: input.customerPhone } : {}),
          ...(input.botMode !== undefined ? { botMode: input.botMode } : {}),
          ...(input.muteUntil !== undefined
            ? { muteUntil: input.muteUntil ? new Date(input.muteUntil) : null }
            : {}),
          ...(input.handoverAt !== undefined
            ? { handoverAt: input.handoverAt ? new Date(input.handoverAt) : null }
            : {}),
          ...(input.handoverReason !== undefined ? { handoverReason: input.handoverReason } : {}),
          ...(input.lastSummary !== undefined ? { lastSummary: input.lastSummary } : {}),
          recentMessages: trimmedMessages,
          botMessageIds: trimmedBotIds,
          updatedAt: new Date(),
        })
        .where(eq(schema.chatSessions.externalUserId, input.externalUserId.trim()))
        .returning();
      return mapDbChatSession(updated!);
    }

    const [created] = await db
      .insert(schema.chatSessions)
      .values({
        externalUserId: input.externalUserId.trim(),
        channel: input.channel || "zalo_cach_1",
        customerName: input.customerName || "Khách Phố Cổ",
        customerPhone: input.customerPhone ?? null,
        botMode: input.botMode || "AUTO",
        muteUntil: input.muteUntil ? new Date(input.muteUntil) : null,
        handoverAt: input.handoverAt ? new Date(input.handoverAt) : null,
        handoverReason: input.handoverReason ?? null,
        recentMessages: trimmedMessages,
        botMessageIds: trimmedBotIds,
        lastSummary: input.lastSummary ?? null,
      })
      .returning();
    return mapDbChatSession(created!);
  });
  if (dbRow) return dbRow;

  const store = getMemoryStore();
  if (existing) {
    if (input.channel) existing.channel = input.channel;
    if (input.customerName) existing.customerName = input.customerName;
    if (input.customerPhone !== undefined) existing.customerPhone = input.customerPhone;
    if (input.botMode !== undefined) existing.botMode = input.botMode;
    if (input.muteUntil !== undefined) existing.muteUntil = input.muteUntil;
    if (input.handoverAt !== undefined) existing.handoverAt = input.handoverAt;
    if (input.handoverReason !== undefined) existing.handoverReason = input.handoverReason;
    if (input.lastSummary !== undefined) existing.lastSummary = input.lastSummary;
    existing.recentMessages = trimmedMessages;
    existing.botMessageIds = trimmedBotIds;
    existing.updatedAt = new Date().toISOString();
    return existing;
  }

  const created: ChatSessionRecord = {
    id: `cs-${Date.now()}`,
    channel: input.channel || "zalo_cach_1",
    externalUserId: input.externalUserId.trim(),
    customerName: input.customerName || "Khách Phố Cổ",
    customerPhone: input.customerPhone ?? null,
    botMode: input.botMode || "AUTO",
    muteUntil: input.muteUntil ?? null,
    handoverAt: input.handoverAt ?? null,
    handoverReason: input.handoverReason ?? null,
    recentMessages: trimmedMessages,
    lastSummary: input.lastSummary ?? null,
    botMessageIds: trimmedBotIds,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.chatSessions.unshift(created);
  return created;
}

export async function setChatSessionMode(
  idOrExternalId: string,
  botMode: "AUTO" | "MANUAL",
  options?: { muteMinutes?: number | null; reason?: string | null },
): Promise<ChatSessionRecord | null> {
  const isManual = botMode === "MANUAL";
  const muteUntil =
    isManual && options?.muteMinutes
      ? new Date(Date.now() + options.muteMinutes * 60000).toISOString()
      : null;
  const handoverAt = isManual ? new Date().toISOString() : null;

  const dbRow = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.chatSessions)
      .where(
        or(
          eq(schema.chatSessions.externalUserId, idOrExternalId),
          eq(sql`${schema.chatSessions.id}::text`, idOrExternalId),
        ),
      )
      .limit(1);
    if (!rows[0]) return null;
    const [updated] = await db
      .update(schema.chatSessions)
      .set({
        botMode,
        muteUntil: muteUntil ? new Date(muteUntil) : null,
        handoverAt: handoverAt ? new Date(handoverAt) : null,
        ...(options?.reason !== undefined
          ? { handoverReason: options.reason }
          : isManual
            ? {}
            : { handoverReason: null }),
        updatedAt: new Date(),
      })
      .where(eq(schema.chatSessions.id, rows[0].id))
      .returning();
    return mapDbChatSession(updated!);
  });
  if (dbRow) return dbRow;

  const found = getMemoryStore().chatSessions.find(
    (s) => s.id === idOrExternalId || s.externalUserId === idOrExternalId,
  );
  if (!found) return null;
  found.botMode = botMode;
  found.muteUntil = muteUntil;
  found.handoverAt = handoverAt;
  if (options?.reason !== undefined) {
    found.handoverReason = options.reason;
  } else if (!isManual) {
    found.handoverReason = null;
  }
  found.updatedAt = new Date().toISOString();
  return found;
}

// =========================================================================
// TIN HOA (/tinhoa & /tinhoa/[slug]) METRICS & REVIEWS
// =========================================================================
export async function listArticleMetrics(): Promise<ArticleMetricRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db.select().from(schema.articleMetrics);
    return rows.map((r) => ({
      slug: r.slug,
      viewCount: r.viewCount,
      updatedAt: safeIso(r.updatedAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().articleMetrics;
}

export async function listAllArticleReviews(): Promise<ArticleReviewRecord[]> {
  const dbRows = await tryDb(async (db) => {
    const rows = await db
      .select()
      .from(schema.articleReviews)
      .orderBy(desc(schema.articleReviews.createdAt));
    return rows.map((r) => ({
      id: r.id,
      articleSlug: r.articleSlug,
      authorName: r.authorName,
      rating: r.rating,
      comment: r.comment,
      createdAt: safeIso(r.createdAt),
    }));
  });
  if (dbRows) return dbRows;
  return getMemoryStore().articleReviews;
}

export async function incrementArticleView(slug: string): Promise<number> {
  const cleanSlug = slug.trim().toLowerCase();
  const dbCount = await tryDb(async (db) => {
    const existing = await db
      .select()
      .from(schema.articleMetrics)
      .where(eq(schema.articleMetrics.slug, cleanSlug))
      .limit(1);
    if (existing[0]) {
      const next = existing[0].viewCount + 1;
      await db
        .update(schema.articleMetrics)
        .set({ viewCount: next, updatedAt: new Date() })
        .where(eq(schema.articleMetrics.slug, cleanSlug));
      return next;
    }
    await db
      .insert(schema.articleMetrics)
      .values({ slug: cleanSlug, viewCount: 1 })
      .onConflictDoNothing();
    return 1;
  });
  if (dbCount !== null) return dbCount;

  const store = getMemoryStore();
  const found = store.articleMetrics.find((m) => m.slug === cleanSlug);
  if (found) {
    found.viewCount += 1;
    found.updatedAt = new Date().toISOString();
    return found.viewCount;
  }
  store.articleMetrics.push({
    slug: cleanSlug,
    viewCount: 1,
    updatedAt: new Date().toISOString(),
  });
  return 1;
}

export async function addArticleReview(input: {
  slug: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<ArticleReviewRecord> {
  const cleanSlug = input.slug.trim().toLowerCase();
  const safeRating = Math.min(5, Math.max(1, Math.round(input.rating)));
  const dbRow = await tryDb(async (db) => {
    const [created] = await db
      .insert(schema.articleReviews)
      .values({
        articleSlug: cleanSlug,
        authorName: input.authorName.trim(),
        rating: safeRating,
        comment: input.comment.trim(),
      })
      .returning();
    return {
      id: created!.id,
      articleSlug: created!.articleSlug,
      authorName: created!.authorName,
      rating: created!.rating,
      comment: created!.comment,
      createdAt: safeIso(created!.createdAt),
    };
  });
  if (dbRow) return dbRow;

  const rec: ArticleReviewRecord = {
    id: `artrev-${Date.now()}`,
    articleSlug: cleanSlug,
    authorName: input.authorName.trim(),
    rating: safeRating,
    comment: input.comment.trim(),
    createdAt: new Date().toISOString(),
  };
  getMemoryStore().articleReviews.unshift(rec);
  return rec;
}

// =========================================================================
// PAYMENT WEBHOOK RECONCILIATION & DUE OCCASION REMINDERS
// =========================================================================
export async function updatePaymentByWebhook(input: {
  orderCode: string;
  transactionRef?: string;
  provider: string;
  status: "paid" | "failed";
  amount?: number;
  note?: string;
}): Promise<{ ok: boolean; orderCode: string; updated: boolean }> {
  const cleanCode = input.orderCode.trim().toUpperCase();
  const order = await findOrderByCodeOrPhone(cleanCode);
  if (!order) return { ok: false, orderCode: cleanCode, updated: false };

  const dbDone = await tryDb(async (db) => {
    await db
      .update(schema.orders)
      .set({
        paymentStatus: input.status,
        ...(input.status === "paid" && order.status === "pending" ? { status: "confirmed" } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.orders.id, order.id));

    await db.insert(schema.paymentTransactions).values({
      orderId: order.id,
      orderCode: order.orderCode,
      transactionRef: input.transactionRef || `${input.provider.toUpperCase()}-${order.orderCode}`,
      provider: input.provider,
      method: input.provider,
      amount: input.amount || order.totalAmount,
      status: input.status,
      verifiedBy: `Webhook ${input.provider.toUpperCase()}`,
      note: input.note || "Đối soát tự động từ cổng thanh toán.",
    });
    return true;
  });

  if (!dbDone) {
    const store = getMemoryStore();
    const memOrder = store.orders.find((o) => o.id === order.id);
    if (memOrder) {
      memOrder.paymentStatus = input.status;
      if (input.status === "paid" && memOrder.status === "pending") {
        memOrder.status = "confirmed";
      }
    }
    store.paymentTransactions.unshift({
      id: `pay-${Date.now()}`,
      orderId: order.id,
      orderCode: order.orderCode,
      transactionRef: input.transactionRef || `${input.provider.toUpperCase()}-${order.orderCode}`,
      provider: input.provider,
      method: input.provider,
      amount: input.amount || order.totalAmount,
      status: input.status,
      verifiedBy: `Webhook ${input.provider.toUpperCase()}`,
      note: input.note || "Đối soát tự động từ cổng thanh toán.",
      createdAt: new Date().toISOString(),
    });
  }

  if (input.status === "paid") {
    await createAdminNotification({
      type: "payment",
      title: `Đã thu ${order.totalAmount.toLocaleString("vi-VN")}đ · Đơn ${order.orderCode}`,
      message: `Cổng ${input.provider.toUpperCase()} vừa xác nhận thanh toán thành công.`,
      linkTab: "payments",
    });
    await createCustomerNotification({
      userId: order.userId,
      customerEmail: order.customerEmail,
      customerPhone: order.customerPhone,
      type: "order_update",
      title: `Thanh toán đơn ${order.orderCode} đã xác nhận`,
      message: `Hương Ly đã nhận thanh toán qua ${input.provider.toUpperCase()} và đang chuẩn bị hoa.`,
      linkUrl: "/taikhoan?tab=orders",
    });
  }

  return { ok: true, orderCode: order.orderCode, updated: true };
}

export async function listDueOccasionReminders(
  targetDates: string[],
  todayStr: string,
): Promise<ReminderRecord[]> {
  if (targetDates.length === 0) return [];
  const all = await listOccasionReminders();
  return all.filter(
    (r) => targetDates.includes(String(r.eventDate)) && r.lastNotifiedAt !== todayStr,
  );
}

export async function markOccasionReminderNotified(
  id: string,
  notifiedDate: string,
): Promise<void> {
  const done = await tryDb(async (db) => {
    await db
      .update(schema.occasionReminders)
      .set({ lastNotifiedAt: notifiedDate })
      .where(eq(schema.occasionReminders.id, id));
    return true;
  });
  if (!done) {
    const found = getMemoryStore().reminders.find((r) => r.id === id);
    if (found) found.lastNotifiedAt = notifiedDate;
  }
}

// =========================================================================
// EMAIL DAILY QUOTA TRACKING (RESEND + BREVO MULTI-PROVIDER FAILOVER)
// =========================================================================
let emailUsageTableReady = false;

async function ensureEmailUsageTable(db: NonNullable<ReturnType<typeof getDb>>) {
  if (emailUsageTableReady) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS email_daily_usage (
      id SERIAL PRIMARY KEY,
      usage_date DATE NOT NULL,
      provider VARCHAR(32) NOT NULL,
      sent_count INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS email_daily_usage_date_provider_idx
    ON email_daily_usage (usage_date, provider)
  `);
  emailUsageTableReady = true;
}

export function getVietnamDateKey(now: Date = new Date()): string {
  // UTC+7 (Asia/Ho_Chi_Minh) date string in YYYY-MM-DD
  return new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

export async function getEmailDailySentCount(
  provider: string,
  dateKey: string = getVietnamDateKey(),
): Promise<number> {
  const cleanProvider = provider.trim().toLowerCase();
  const dbCount = await tryDb(async (db) => {
    await ensureEmailUsageTable(db);
    const [row] = await db
      .select({ sentCount: schema.emailDailyUsage.sentCount })
      .from(schema.emailDailyUsage)
      .where(
        and(
          eq(schema.emailDailyUsage.usageDate, dateKey),
          eq(schema.emailDailyUsage.provider, cleanProvider),
        ),
      )
      .limit(1);
    return row?.sentCount ?? 0;
  });
  if (dbCount !== null) return dbCount;

  const memKey = `${dateKey}:${cleanProvider}`;
  return getMemoryStore().emailDailyUsage[memKey] ?? 0;
}

export async function incrementEmailDailySentCount(
  provider: string,
  dateKey: string = getVietnamDateKey(),
): Promise<number> {
  const cleanProvider = provider.trim().toLowerCase();
  const dbCount = await tryDb(async (db) => {
    await ensureEmailUsageTable(db);
    const [row] = await db
      .insert(schema.emailDailyUsage)
      .values({
        usageDate: dateKey,
        provider: cleanProvider,
        sentCount: 1,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [schema.emailDailyUsage.usageDate, schema.emailDailyUsage.provider],
        set: {
          sentCount: sql`${schema.emailDailyUsage.sentCount} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning({ sentCount: schema.emailDailyUsage.sentCount });
    return row?.sentCount ?? 1;
  });
  if (dbCount !== null) return dbCount;

  const store = getMemoryStore();
  const memKey = `${dateKey}:${cleanProvider}`;
  const next = (store.emailDailyUsage[memKey] ?? 0) + 1;
  store.emailDailyUsage[memKey] = next;
  return next;
}

export function resetEmailDailyUsageMemory(): void {
  getMemoryStore().emailDailyUsage = {};
}

// =========================================================================
// CONFIGURABLE DELIVERY ZONES (PROVINCE -> DISTRICT -> WARDS IN DB)
// =========================================================================
let deliveryZonesTableReady = false;

async function ensureDeliveryZonesTable(db: NonNullable<ReturnType<typeof getDb>>) {
  if (deliveryZonesTableReady) return;
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS delivery_zones (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      province VARCHAR(120) NOT NULL DEFAULT 'Hà Nội',
      district VARCHAR(120) NOT NULL,
      wards JSONB NOT NULL DEFAULT '[]'::jsonb,
      shipping_fee_override INTEGER,
      is_active BOOLEAN NOT NULL DEFAULT true,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS delivery_zones_prov_dist_idx
    ON delivery_zones (province, district)
  `);
  const existing = await db
    .select({ id: schema.deliveryZones.id })
    .from(schema.deliveryZones)
    .limit(1);
  if (existing.length === 0) {
    for (const z of DEFAULT_DELIVERY_ZONES) {
      await db
        .insert(schema.deliveryZones)
        .values({
          province: z.province,
          district: z.district,
          wards: z.wards,
          shippingFeeOverride: z.shippingFeeOverride,
          isActive: z.isActive,
          sortOrder: z.sortOrder,
        })
        .onConflictDoNothing();
    }
  }
  deliveryZonesTableReady = true;
}

function mapDbDeliveryZone(r: typeof schema.deliveryZones.$inferSelect): DeliveryZoneRecord {
  return {
    id: r.id,
    province: r.province,
    district: r.district,
    wards: safeArray<string>(r.wards),
    shippingFeeOverride: r.shippingFeeOverride ?? null,
    isActive: Boolean(r.isActive),
    sortOrder: Number(r.sortOrder ?? 0),
    createdAt: safeIso(r.createdAt),
    updatedAt: safeIso(r.updatedAt),
  };
}

export async function listDeliveryZones(options?: {
  includeInactive?: boolean;
}): Promise<DeliveryZoneRecord[]> {
  const includeInactive = Boolean(options?.includeInactive);
  const dbRows = await tryDb(async (db) => {
    await ensureDeliveryZonesTable(db);
    const rows = await db
      .select()
      .from(schema.deliveryZones)
      .orderBy(
        schema.deliveryZones.sortOrder,
        schema.deliveryZones.province,
        schema.deliveryZones.district,
      );
    return rows.map(mapDbDeliveryZone);
  });

  const rows =
    dbRows ?? [...getMemoryStore().deliveryZones].sort((a, b) => a.sortOrder - b.sortOrder);
  return includeInactive ? rows : rows.filter((z) => z.isActive);
}

export async function upsertDeliveryZone(input: {
  id?: string;
  province: string;
  district: string;
  wards: string[];
  shippingFeeOverride?: number | null;
  isActive?: boolean;
  sortOrder?: number;
}): Promise<DeliveryZoneRecord> {
  const province = input.province.trim();
  const district = input.district.trim();
  const wards = Array.from(new Set(input.wards.map((w) => w.trim()).filter(Boolean)));
  const shippingFeeOverride =
    input.shippingFeeOverride !== undefined && input.shippingFeeOverride !== null
      ? Math.max(0, Math.round(Number(input.shippingFeeOverride)))
      : null;
  const isActive = input.isActive ?? true;
  const sortOrder = Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 50;

  const dbRow = await tryDb(async (db) => {
    await ensureDeliveryZonesTable(db);
    if (input.id) {
      const [updated] = await db
        .update(schema.deliveryZones)
        .set({
          province,
          district,
          wards,
          shippingFeeOverride,
          isActive,
          sortOrder,
          updatedAt: new Date(),
        })
        .where(eq(schema.deliveryZones.id, input.id))
        .returning();
      if (updated) return mapDbDeliveryZone(updated);
    }

    const [upserted] = await db
      .insert(schema.deliveryZones)
      .values({
        province,
        district,
        wards,
        shippingFeeOverride,
        isActive,
        sortOrder,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [schema.deliveryZones.province, schema.deliveryZones.district],
        set: {
          wards,
          shippingFeeOverride,
          isActive,
          sortOrder,
          updatedAt: new Date(),
        },
      })
      .returning();
    return mapDbDeliveryZone(upserted!);
  });

  if (dbRow) return dbRow;

  const store = getMemoryStore();
  const now = new Date().toISOString();
  const existingIdx = store.deliveryZones.findIndex(
    (z) =>
      (input.id && z.id === input.id) ||
      (z.province.toLowerCase() === province.toLowerCase() &&
        z.district.toLowerCase() === district.toLowerCase()),
  );
  if (existingIdx >= 0) {
    const updated: DeliveryZoneRecord = {
      ...store.deliveryZones[existingIdx]!,
      province,
      district,
      wards,
      shippingFeeOverride,
      isActive,
      sortOrder,
      updatedAt: now,
    };
    store.deliveryZones[existingIdx] = updated;
    return updated;
  }

  const created: DeliveryZoneRecord = {
    id: `zone-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    province,
    district,
    wards,
    shippingFeeOverride,
    isActive,
    sortOrder,
    createdAt: now,
    updatedAt: now,
  };
  store.deliveryZones.push(created);
  return created;
}

export async function deleteDeliveryZone(id: string): Promise<boolean> {
  const dbDone = await tryDb(async (db) => {
    await ensureDeliveryZonesTable(db);
    const deleted = await db
      .delete(schema.deliveryZones)
      .where(eq(schema.deliveryZones.id, id))
      .returning({ id: schema.deliveryZones.id });
    return deleted.length > 0;
  });
  if (dbDone !== null) return dbDone;

  const store = getMemoryStore();
  const before = store.deliveryZones.length;
  store.deliveryZones = store.deliveryZones.filter((z) => z.id !== id);
  return store.deliveryZones.length < before;
}
