export type RoleName =
  "super_admin" | "admin" | "manager" | "sales" | "warehouse" | "shipper" | "customer";

export type AdminModuleKey =
  | "dashboard"
  | "products"
  | "categories"
  | "orders"
  | "inventory"
  | "customers"
  | "staff"
  | "vouchers"
  | "payments"
  | "shipping"
  | "custom_requests"
  | "reviews"
  | "cms"
  | "notifications"
  | "reports"
  | "settings"
  | "audit_logs"
  | "reminders"
  | "chat_sessions";

export const ROLE_LABELS: Record<RoleName, string> = {
  super_admin: "Super Admin (Chủ sáng lập)",
  admin: "Admin (Quản trị viên)",
  manager: "Manager (Quản lý cửa hàng)",
  sales: "Nhân viên bán hàng",
  warehouse: "Nhân viên kho hoa",
  shipper: "Nhân viên giao hàng",
  customer: "Khách hàng",
};

export const STAFF_ROLES: RoleName[] = [
  "super_admin",
  "admin",
  "manager",
  "sales",
  "warehouse",
  "shipper",
];

const ALL_MODULES: AdminModuleKey[] = [
  "dashboard",
  "products",
  "categories",
  "orders",
  "inventory",
  "customers",
  "staff",
  "vouchers",
  "payments",
  "shipping",
  "custom_requests",
  "reviews",
  "cms",
  "notifications",
  "reports",
  "settings",
  "audit_logs",
  "reminders",
  "chat_sessions",
];

const ROLE_MODULES: Record<RoleName, AdminModuleKey[]> = {
  super_admin: ALL_MODULES,
  admin: ALL_MODULES.filter((m) => m !== "staff"), // Super Admin controls high-level staff RBAC
  manager: [
    "dashboard",
    "products",
    "categories",
    "orders",
    "inventory",
    "customers",
    "vouchers",
    "payments",
    "shipping",
    "custom_requests",
    "reviews",
    "cms",
    "notifications",
    "reports",
    "reminders",
    "chat_sessions",
  ],
  sales: [
    "dashboard",
    "products",
    "orders",
    "customers",
    "vouchers",
    "custom_requests",
    "reviews",
    "notifications",
    "reminders",
    "chat_sessions",
  ],
  warehouse: ["dashboard", "products", "categories", "inventory", "notifications"],
  shipper: ["dashboard", "orders", "shipping", "notifications"],
  customer: [],
};

export function isStaffRole(role: string | undefined | null): role is RoleName {
  if (!role) return false;
  return (STAFF_ROLES as string[]).includes(role);
}

export function canAccessAdminModule(
  role: string | undefined | null,
  moduleKey: AdminModuleKey,
): boolean {
  if (!isStaffRole(role)) return false;
  if (role === "admin" && moduleKey === "staff") return true; // Admin can view staff roster, only Super Admin edits high-level RBAC
  return ROLE_MODULES[role].includes(moduleKey);
}

export function canModifyStaffPermissions(role: string | undefined | null): boolean {
  return role === "super_admin";
}
