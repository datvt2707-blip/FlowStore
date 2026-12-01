import { NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule, canModifyStaffPermissions } from "@/lib/rbac";
import {
  getAdminDashboardMetrics,
  getSiteSettings,
  listAdminNotifications,
  listAuditLogs,
  listCategories,
  listChatSessions,
  listCmsContents,
  listContactMessages,
  listCustomRequests,
  listCustomers,
  listFloralBatches,
  listInventoryMovements,
  listOccasionReminders,
  listOrders,
  listOrderStatusHistory,
  listPaymentTransactions,
  listProducts,
  listReviews,
  listVouchers,
} from "@/db/store";

export async function GET() {
  const session = await requireStaffSession();
  if (!session) {
    return NextResponse.json(
      { message: "Khu vực này chỉ dành cho nhân sự quản trị Hương Ly." },
      { status: 403 },
    );
  }

  const role = session.role;
  const needOrders =
    canAccessAdminModule(role, "orders") ||
    canAccessAdminModule(role, "shipping") ||
    canAccessAdminModule(role, "customers") ||
    canAccessAdminModule(role, "staff");
  const needProducts =
    canAccessAdminModule(role, "products") || canAccessAdminModule(role, "inventory");

  const [
    ordersAll,
    productsAll,
    categories,
    orderStatusHistory,
    floralBatchesAll,
    vouchersAll,
    customRequestsAll,
    contactMessagesAll,
    reviewsAll,
    remindersAll,
    paymentTransactions,
    inventoryMovements,
    cmsContents,
    notifications,
    settings,
    auditLogs,
    chatSessions,
  ] = await Promise.all([
    listOrders(),
    listProducts({ includeHidden: true }),
    canAccessAdminModule(role, "categories") || canAccessAdminModule(role, "products")
      ? listCategories(true)
      : Promise.resolve([]),
    canAccessAdminModule(role, "orders") || canAccessAdminModule(role, "shipping")
      ? listOrderStatusHistory()
      : Promise.resolve([]),
    listFloralBatches(),
    listVouchers(),
    listCustomRequests(),
    listContactMessages(),
    listReviews({ includeHidden: true }),
    listOccasionReminders(),
    canAccessAdminModule(role, "payments") ? listPaymentTransactions() : Promise.resolve([]),
    canAccessAdminModule(role, "inventory") ? listInventoryMovements() : Promise.resolve([]),
    canAccessAdminModule(role, "cms") ? listCmsContents() : Promise.resolve([]),
    listAdminNotifications(),
    canAccessAdminModule(role, "settings") ? getSiteSettings() : Promise.resolve(null),
    canAccessAdminModule(role, "audit_logs") ? listAuditLogs() : Promise.resolve([]),
    canAccessAdminModule(role, "chat_sessions") ? listChatSessions() : Promise.resolve([]),
  ]);

  const allUsers = await listCustomers(ordersAll);
  const metrics = await getAdminDashboardMetrics({
    orders: ordersAll,
    products: productsAll,
    customers: allUsers,
    reviews: reviewsAll,
    reminders: remindersAll,
    batches: floralBatchesAll,
    vouchers: vouchersAll,
    customRequests: customRequestsAll,
    contacts: contactMessagesAll,
  });

  const canUsers =
    canAccessAdminModule(role, "customers") ||
    canAccessAdminModule(role, "staff") ||
    canAccessAdminModule(role, "shipping");
  const customers = canUsers ? allUsers.filter((u) => u.role === "customer") : [];
  const staff = canUsers ? allUsers.filter((u) => u.role !== "customer") : [];

  return NextResponse.json({
    role,
    canModifyStaffPermissions: canModifyStaffPermissions(role),
    metrics,
    products: needProducts ? productsAll : [],
    categories,
    orders: needOrders ? ordersAll : [],
    orderStatusHistory,
    customers,
    staff,
    floralBatches: canAccessAdminModule(role, "inventory") ? floralBatchesAll : [],
    inventoryMovements,
    vouchers: canAccessAdminModule(role, "vouchers") ? vouchersAll : [],
    paymentTransactions,
    customRequests: canAccessAdminModule(role, "custom_requests") ? customRequestsAll : [],
    contactMessages: canAccessAdminModule(role, "custom_requests") ? contactMessagesAll : [],
    reviews: canAccessAdminModule(role, "reviews") ? reviewsAll : [],
    cmsContents,
    notifications,
    settings,
    auditLogs,
    chatSessions,
    reminders: canAccessAdminModule(role, "reminders") ? remindersAll : [],
  });
}
