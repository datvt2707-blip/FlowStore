import type {
  AdminNotificationRecord,
  AuditLogRecord,
  CategoryRecord,
  ChatSessionRecord,
  CmsContentRecord,
  ContactMessageRecord,
  CustomRequestRecord,
  FloralBatchRecord,
  InventoryMovementRecord,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentTransactionRecord,
  ProductRecord,
  ReminderRecord,
  SiteSettingsRecord,
  VoucherRecord,
} from "@/db/store";
import type { AdminModuleKey, RoleName } from "@/lib/rbac";

export type AdminTab = AdminModuleKey;

export type RevenuePoint = {
  date: string;
  label: string;
  revenue: number;
  orders: number;
  profit: number;
};

export type AdminMetrics = {
  kpis: {
    totalRevenue: number;
    netProfit: number;
    totalCogs: number;
    totalSpoilageLoss: number;
    totalImportCost: number;
    totalOrders: number;
    totalCustomers: number;
    newCustomersToday: number;
    totalProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
    expiringBatchesCount: number;
    todayRevenue: number;
    todayOrdersCount: number;
    pendingOrdersCount: number;
    activeVouchersCount: number;
    openCustomRequestsCount: number;
    unreadContactsCount: number;
  };
  revenue7d: RevenuePoint[];
  revenue30d: RevenuePoint[];
  revenueMonthly: RevenuePoint[];
  revenueYearly: RevenuePoint[];
  statusBreakdown: { name: string; value: number; color: string }[];
  onTimeRate: number;
  completedCount: number;
  cancelledCount: number;
  paymentMethods: { key: string; label: string; count: number }[];
  aov: number;
  topBestsellers: {
    id: string;
    name: string;
    categoryName: string;
    soldCount: number;
    price: number;
    stock: number;
    revenue: number;
  }[];
  slowMovingProducts: {
    id: string;
    name: string;
    soldCount: number;
    stock: number;
    price: number;
  }[];
  urgentActions: {
    pendingOrders: number;
    lowStock: number;
    expiringBatches: number;
    remindersCount: number;
    pendingReviews: number;
  };
};

export type CustomerRow = {
  id: string;
  username: string;
  email: string;
  phone: string | null;
  fullName: string;
  avatarUrl: string | null;
  city: string | null;
  address: string | null;
  role: RoleName;
  authProvider: string;
  isLocked: boolean;
  loyaltyTier: string;
  notes: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
};

export type AdminReviewRow = {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  variantSummary: string;
  comment: string;
  status: "approved" | "pending" | "hidden";
  adminReply?: string | null;
  repliedAt?: string | null;
  createdAt: string;
};

export type AdminOverviewPayload = {
  role: RoleName;
  canModifyStaffPermissions: boolean;
  metrics: AdminMetrics | null;
  products: ProductRecord[];
  categories: CategoryRecord[];
  orders: OrderRecord[];
  orderStatusHistory: OrderStatusHistoryRecord[];
  customers: CustomerRow[];
  staff: CustomerRow[];
  floralBatches: FloralBatchRecord[];
  inventoryMovements: InventoryMovementRecord[];
  vouchers: VoucherRecord[];
  paymentTransactions: PaymentTransactionRecord[];
  customRequests: CustomRequestRecord[];
  contactMessages: ContactMessageRecord[];
  reviews: AdminReviewRow[];
  cmsContents: CmsContentRecord[];
  notifications: AdminNotificationRecord[];
  settings: SiteSettingsRecord | null;
  auditLogs: AuditLogRecord[];
  chatSessions: ChatSessionRecord[];
  reminders: ReminderRecord[];
};

export const ORDER_STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: "pending", label: "Chờ xử lý" },
  { value: "confirmed", label: "Đã xác nhận" },
  { value: "preparing", label: "Đang cắm & gói hoa" },
  { value: "shipping", label: "Đang giao hỏa tốc" },
  { value: "delivered", label: "Đã giao hoàn tất" },
  { value: "cancelled", label: "Đã hủy" },
  { value: "refund_requested", label: "Yêu cầu hoàn tiền" },
  { value: "refunded", label: "Đã hoàn tiền" },
];

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  preparing: "Đang cắm hoa",
  wrapping: "Đang cắm hoa",
  shipping: "Đang giao",
  delivered: "Đã giao",
  completed: "Đã giao",
  cancelled: "Đã hủy",
  refund_requested: "Chờ hoàn tiền",
  refunded: "Đã hoàn tiền",
};

export const OCCASION_LABELS: Record<string, string> = {
  "sinh-nhat": "Sinh nhật",
  "ky-niem": "Kỷ niệm",
  "ngay-cuoi": "Ngày cưới",
};

export function downloadCsvUtf8Bom(
  filename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][],
) {
  const escape = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? "" : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
    "\r\n",
  );
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
