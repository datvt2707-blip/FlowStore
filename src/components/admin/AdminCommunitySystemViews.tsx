"use client";

import { useState } from "react";
import {
  Bot,
  CheckCircle2,
  Download,
  Hand,
  Lock,
  MessageSquareText,
  Pencil,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AuditLogRecord,
  ChatSessionRecord,
  CmsContentRecord,
  OrderRecord,
  ReminderRecord,
  SiteSettingsRecord,
} from "@/db/store";
import { formatVnd } from "@/lib/data";
import { ROLE_LABELS, STAFF_ROLES, type RoleName } from "@/lib/rbac";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import type { AdminMetrics, AdminReviewRow, CustomerRow } from "./admin-types";
import { downloadCsvUtf8Bom, OCCASION_LABELS, ORDER_STATUS_LABELS } from "./admin-types";

// =========================================================================
// MODULE 6: QUẢN LÝ KHÁCH HÀNG (Customer CRM, Order History, Lock/Unlock)
// =========================================================================
export function AdminCustomersView({
  customers,
  orders,
  onReload,
}: {
  customers: CustomerRow[];
  orders: OrderRecord[];
  onReload: () => Promise<void>;
}) {
  const [inspectCustomer, setInspectCustomer] = useState<CustomerRow | null>(null);

  async function toggleLock(c: CustomerRow) {
    const res = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: c.id, isLocked: !c.isLocked }),
    });
    if (!res.ok) {
      toast.error("Không đổi được trạng thái khóa tài khoản.");
      return;
    }
    toast.success(c.isLocked ? `Đã mở khóa ${c.fullName}.` : `Đã khóa tài khoản ${c.fullName}.`);
    await onReload();
  }

  async function changeTier(userId: string, loyaltyTier: string) {
    await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, loyaltyTier }),
    });
    toast.success("Đã cập nhật hạng khách hàng.");
    await onReload();
  }

  return (
    <div className="space-y-4">
      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
        <h2 className="font-display text-2xl text-[#24402f]">
          Sổ Khách Hàng Thân Thiết ({customers.length})
        </h2>
        <p className="text-xs text-[#24402f]/70">
          Theo dõi lịch sử mua hoa, tổng chi tiêu, phân hạng VIP Phố Cổ và khóa/mở khóa tài khoản vi
          phạm.
        </p>
      </div>

      <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase">
            <tr>
              <th className="p-3">Khách hàng</th>
              <th className="p-3">SĐT / Email</th>
              <th className="p-3">Hạng</th>
              <th className="p-3 text-right">Đơn hàng</th>
              <th className="p-3 text-right">Tổng chi tiêu</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a9873f]/20">
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="p-3 font-medium">{c.fullName}</td>
                <td className="p-3">
                  <p>{c.phone || "Chưa có SĐT"}</p>
                  <p className="text-[11px] text-[#24402f]/70">{c.email}</p>
                </td>
                <td className="p-3">
                  <select
                    value={c.loyaltyTier}
                    onChange={(e) => changeTier(c.id, e.target.value)}
                    className="h-8 border border-[#a9873f]/50 bg-[#f6f1e4] px-2 text-xs rounded-none"
                  >
                    <option value="Khách mới">Khách mới</option>
                    <option value="Thân thiết">Thân thiết</option>
                    <option value="VIP Phố Cổ">VIP Phố Cổ</option>
                  </select>
                </td>
                <td className="p-3 text-right tabular-nums">{c.orderCount}</td>
                <td className="p-3 text-right font-semibold tabular-nums">
                  {formatVnd(c.totalSpent)}
                </td>
                <td className="p-3">
                  <span
                    className={`border px-2 py-0.5 text-[10px] uppercase rounded-none ${
                      c.isLocked
                        ? "border-[#8f2f29] bg-[#8f2f29]/10 text-[#8f2f29]"
                        : "border-[#24402f] text-[#24402f]"
                    }`}
                  >
                    {c.isLocked ? "Đang khóa" : "Hoạt động"}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInspectCustomer(c)}
                      className="border border-[#24402f]/40 px-2 py-1 text-[11px] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
                    >
                      Lịch sử mua
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLock(c)}
                      className={`border px-2 py-1 text-[11px] rounded-none ${
                        c.isLocked
                          ? "border-[#24402f] text-[#24402f]"
                          : "border-[#8f2f29] text-[#8f2f29]"
                      }`}
                    >
                      {c.isLocked ? <Unlock size={12} /> : <Lock size={12} />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {inspectCustomer && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto border border-[#a9873f] bg-[#ede4d0] p-6 text-xs text-[#24402f] rounded-none">
            <div className="flex items-center justify-between border-b border-[#a9873f]/35 pb-3">
              <h3 className="font-display text-2xl">Đơn Hoa Của {inspectCustomer.fullName}</h3>
              <button type="button" onClick={() => setInspectCustomer(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {orders.filter((o) => o.userId === inspectCustomer.id).length === 0 ? (
                <p className="text-[#24402f]/70">Khách chưa có đơn hoa nào.</p>
              ) : (
                orders
                  .filter((o) => o.userId === inspectCustomer.id)
                  .map((o) => (
                    <div
                      key={o.id}
                      className="flex justify-between border border-[#a9873f]/35 bg-[#f6f1e4] p-3 rounded-none"
                    >
                      <div>
                        <p className="font-semibold">{o.orderCode}</p>
                        <p className="text-[11px]">{o.deliveryDate}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">{formatVnd(o.totalAmount)}</p>
                        <p className="text-[10px] uppercase">{ORDER_STATUS_LABELS[o.status]}</p>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// MODULE 7: NHÂN VIÊN & PHÂN QUYỀN RBAC (Super Admin Only Permissions)
// =========================================================================
export function AdminStaffView({
  staff,
  canModifyStaffPermissions,
  onReload,
}: {
  staff: CustomerRow[];
  canModifyStaffPermissions: boolean;
  onReload: () => Promise<void>;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<RoleName>("sales");
  const [password, setPassword] = useState("HuongLy@2026");

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName, email, phone, role, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.message || "Không thể thêm nhân sự.");
      return;
    }
    toast.success("Đã tạo tài khoản nhân sự.");
    setFullName("");
    setEmail("");
    setPhone("");
    await onReload();
  }

  async function handleUpdateRoleOrLock(
    s: CustomerRow,
    patch: { role?: RoleName; isLocked?: boolean },
  ) {
    const res = await fetch("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: s.id,
        fullName: s.fullName,
        email: s.email,
        role: patch.role ?? s.role,
        isLocked: patch.isLocked ?? s.isLocked,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.message || "Không đủ quyền thay đổi phân quyền.");
      return;
    }
    toast.success(`Đã cập nhật quyền nhân sự ${s.fullName}.`);
    await onReload();
  }

  return (
    <div className="space-y-6">
      {!canModifyStaffPermissions && (
        <div className="border border-[#a9873f] bg-[#a9873f]/15 p-4 text-xs text-[#24402f] rounded-none">
          <p className="flex items-center gap-2 font-semibold">
            <ShieldAlert size={15} /> Chế độ chỉ xem: Chỉ tài khoản Super Admin mới được thay đổi
            vai trò hoặc thêm/khóa nhân viên.
          </p>
        </div>
      )}

      {canModifyStaffPermissions && (
        <form
          onSubmit={handleCreateStaff}
          className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 text-xs rounded-none"
        >
          <h2 className="flex items-center gap-2 font-display text-2xl text-[#24402f]">
            <UserPlus size={18} /> Cấp Tài Khoản Nhân Sự Mới
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-5">
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Họ và tên *"
              className="h-10 border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email công việc *"
              className="h-10 border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="SĐT"
              className="h-10 border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as RoleName)}
              className="h-10 border border-[#a9873f]/50 bg-[#f6f1e4] px-2 rounded-none"
            >
              {STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            <Button type="submit" className="h-10 bg-[#24402f] text-[#ede4d0] rounded-none">
              Cấp quyền
            </Button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase">
            <tr>
              <th className="p-3">Nhân sự</th>
              <th className="p-3">Email / SĐT</th>
              <th className="p-3">Vai trò RBAC</th>
              <th className="p-3">Trạng thái</th>
              <th className="p-3 text-right">Khóa / Mở</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a9873f]/20">
            {staff.map((s) => (
              <tr key={s.id}>
                <td className="p-3 font-medium">{s.fullName}</td>
                <td className="p-3">
                  <p>{s.email}</p>
                  <p className="text-[11px] text-[#24402f]/65">{s.phone}</p>
                </td>
                <td className="p-3">
                  <select
                    disabled={!canModifyStaffPermissions}
                    value={s.role}
                    onChange={(e) =>
                      handleUpdateRoleOrLock(s, { role: e.target.value as RoleName })
                    }
                    className="h-8 border border-[#a9873f]/50 bg-[#f6f1e4] px-2 text-xs disabled:opacity-60 rounded-none"
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="p-3">
                  <span className="border border-[#24402f]/40 px-2 py-0.5 text-[10px] uppercase rounded-none">
                    {s.isLocked ? "Đã khóa" : "Đang làm việc"}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    disabled={!canModifyStaffPermissions}
                    onClick={() => handleUpdateRoleOrLock(s, { isLocked: !s.isLocked })}
                    className="border border-[#24402f]/40 px-2.5 py-1 text-[11px] disabled:opacity-40 rounded-none"
                  >
                    {s.isLocked ? "Mở khóa" : "Khóa"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =========================================================================
// MODULE 12: ĐÁNH GIÁ & PHẢN HỒI CHÍNH THỨC
// =========================================================================
export function AdminReviewsView({
  reviews,
  onReload,
}: {
  reviews: AdminReviewRow[];
  onReload: () => Promise<void>;
}) {
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  async function moderate(id: string, status: "approved" | "hidden") {
    await fetch(`/api/reviews/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    toast.success("Đã cập nhật trạng thái đánh giá.");
    await onReload();
  }

  async function submitReply(id: string) {
    const text = (replyDrafts[id] || "").trim();
    if (!text) return;
    await fetch(`/api/reviews/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminReply: text }),
    });
    toast.success("Đã đăng phản hồi chính thức của Tiệm Hoa Hương Ly.");
    setReplyDrafts((prev) => ({ ...prev, [id]: "" }));
    await onReload();
  }

  return (
    <div className="space-y-3">
      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
        <h2 className="font-display text-2xl text-[#24402f]">
          Kiểm Duyệt & Trả Lời Đánh Giá ({reviews.length})
        </h2>
      </div>

      {reviews.map((r) => (
        <div
          key={r.id}
          className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 text-xs rounded-none"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-sm">
                {r.authorName} · {r.rating}★ ·{" "}
                <span className="font-normal text-[#a9873f]">{r.productId}</span>
              </p>
              <p className="mt-1 text-[#24402f]/90">{r.comment}</p>
              {r.adminReply && (
                <p className="mt-2 border-l-2 border-[#a9873f] pl-2.5 italic text-[#24402f]">
                  <strong>Tiệm đã trả lời:</strong> {r.adminReply}
                </p>
              )}
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => moderate(r.id, r.status === "approved" ? "hidden" : "approved")}
                className="border border-[#24402f]/40 px-2.5 py-1 text-[11px] rounded-none"
              >
                {r.status === "approved" ? "Ẩn" : "Duyệt hiện"}
              </button>
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              value={replyDrafts[r.id] || ""}
              onChange={(e) => setReplyDrafts((p) => ({ ...p, [r.id]: e.target.value }))}
              placeholder="Viết lời cảm ơn / phản hồi chính thức từ Hương Ly..."
              className="h-9 flex-1 border border-[#a9873f]/45 bg-[#f6f1e4] px-3 rounded-none"
            />
            <button
              type="button"
              onClick={() => submitReply(r.id)}
              className="border border-[#24402f] bg-[#24402f] px-3 text-[11px] text-[#ede4d0] rounded-none"
            >
              <MessageSquareText size={12} className="inline mr-1" /> Trả lời
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// =========================================================================
// MODULE 13: QUẢN LÝ NỘI DUNG WEBSITE (CMS Banners / Guides / News)
// =========================================================================
export function AdminCmsView({
  cmsContents,
  onReload,
}: {
  cmsContents: CmsContentRecord[];
  onReload: () => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [key, setKey] = useState("");
  const [sectionType, setSectionType] = useState<CmsContentRecord["sectionType"]>("news");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [body, setBody] = useState("");

  function startEdit(c: CmsContentRecord) {
    setEditingId(c.id);
    setKey(c.key);
    setSectionType(c.sectionType);
    setTitle(c.title);
    setSubtitle(c.subtitle || "");
    setImageUrl(c.imageUrl || "");
    setBody(c.body);
  }

  function resetForm() {
    setEditingId(null);
    setKey("");
    setSectionType("news");
    setTitle("");
    setSubtitle("");
    setImageUrl("");
    setBody("");
  }

  async function handleCoverUpload(file: File | null) {
    if (!file) return;
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "cms");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Chưa tải được ảnh bìa.");
        return;
      }
      setImageUrl(data.url);
      toast.success("Đã tải ảnh bìa bài viết lên máy chủ.");
    } catch {
      toast.error("Lỗi kết nối khi tải ảnh.");
    } finally {
      setUploadingCover(false);
    }
  }

  async function saveCms(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/cms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(editingId ? { id: editingId } : {}),
        key,
        sectionType,
        title,
        subtitle,
        body,
        imageUrl: imageUrl.trim() || null,
        isPublished: true,
      }),
    });
    if (!res.ok) {
      toast.error("Chưa lưu được bài viết CMS.");
      return;
    }
    toast.success(editingId ? "Đã cập nhật bài viết CMS." : "Đã xuất bản nội dung CMS.");
    resetForm();
    await onReload();
  }

  async function removeCms(id: string) {
    await fetch(`/api/admin/cms?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (editingId === id) resetForm();
    toast.success("Đã xóa bài viết CMS.");
    await onReload();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={saveCms}
        className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 text-xs lg:col-span-5 space-y-3 rounded-none"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-[#24402f]">
            {editingId ? "Chỉnh Sửa Nội Dung" : "Biên Tập Nội Dung Website"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="border border-[#24402f]/40 px-2 py-1 text-[11px] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
            >
              Hủy sửa
            </button>
          )}
        </div>
        <input
          required
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Mã định danh / slug (vd: cam-nang-hoa-tet) *"
          className="h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
        />
        <select
          value={sectionType}
          onChange={(e) => setSectionType(e.target.value as CmsContentRecord["sectionType"])}
          className="h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
        >
          <option value="news">Tin Hoa / Nhật Ký Mùa Hoa (/tinhoa)</option>
          <option value="guide">Hướng Dẫn Chăm Hoa</option>
          <option value="banner">Banner Trang Chủ</option>
          <option value="policy">Chính Sách</option>
        </select>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Tiêu đề *"
          className="h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
        />
        <input
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Mô tả ngắn"
          className="h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
        />
        <div className="space-y-2 border border-[#a9873f]/35 bg-[#f6f1e4] p-3 rounded-none">
          <p className="text-[11px] uppercase text-[#24402f]/70">Ảnh bìa bài viết</p>
          <div className="flex items-center gap-3">
            {imageUrl ? (
              <img
                src={imageUrl}
                alt="Preview ảnh bìa"
                className="h-12 w-16 border border-[#a9873f]/40 object-cover rounded-none"
              />
            ) : null}
            <div className="flex-1 space-y-1.5">
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/uploads/cms/... hoặc URL ảnh"
                className="h-9 w-full border border-[#a9873f]/50 bg-[#ede4d0]/50 px-2.5 rounded-none"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#24402f] px-2.5 py-1 text-[11px] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none">
                <Upload size={12} />
                {uploadingCover ? "Đang tải lên..." : "Tải ảnh bìa từ máy"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  disabled={uploadingCover}
                  onChange={(e) => void handleCoverUpload(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
          </div>
        </div>
        <textarea
          required
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Nội dung chi tiết *"
          className="w-full border border-[#a9873f]/50 bg-[#f6f1e4] p-3 rounded-none"
        />
        <Button type="submit" className="w-full bg-[#24402f] text-[#ede4d0] rounded-none">
          {editingId ? "Lưu cập nhật bài viết" : "Xuất bản nội dung"}
        </Button>
      </form>

      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 lg:col-span-7 space-y-3 rounded-none">
        <h2 className="font-display text-2xl text-[#24402f]">
          Danh Sách Nội Dung ({cmsContents.length})
        </h2>
        {cmsContents.map((c) => (
          <div
            key={c.id}
            className={`flex items-start justify-between gap-3 border p-4 text-xs rounded-none ${
              editingId === c.id
                ? "border-[#24402f] bg-[#e3d8c1]"
                : "border-[#a9873f]/35 bg-[#f6f1e4]"
            }`}
          >
            <div className="flex items-start gap-3">
              {c.imageUrl ? (
                <img
                  src={c.imageUrl}
                  alt={c.title}
                  className="h-14 w-16 shrink-0 border border-[#a9873f]/40 object-cover rounded-none"
                />
              ) : null}
              <div>
                <span className="border border-[#24402f]/40 px-1.5 py-0.5 text-[10px] uppercase rounded-none">
                  {c.sectionType} · {c.key}
                </span>
                <h3 className="mt-1 font-display text-xl text-[#24402f]">{c.title}</h3>
                <p className="mt-1 line-clamp-3 text-[#24402f]/75">{c.body}</p>
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                aria-label="Chỉnh sửa nội dung"
                onClick={() => startEdit(c)}
                className="border border-[#24402f]/40 p-1.5 text-[#24402f] hover:bg-[#24402f] hover:text-[#ede4d0] rounded-none"
              >
                <Pencil size={13} />
              </button>
              <button
                type="button"
                aria-label="Xóa nội dung"
                onClick={() => removeCms(c.id)}
                className="border border-[#8f2f29]/40 p-1.5 text-[#8f2f29] hover:bg-[#8f2f29] hover:text-[#ede4d0] rounded-none"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// =========================================================================
// MODULE 15: BÁO CÁO TÀI CHÍNH & XUẤT FILE CSV (UTF-8 BOM) / IN PDF
// =========================================================================
export function AdminReportsView({
  metrics,
  orders,
}: {
  metrics: AdminMetrics;
  orders: OrderRecord[];
}) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filteredOrders = orders.filter((o) => {
    const day = o.createdAt.slice(0, 10);
    if (fromDate && day < fromDate) return false;
    if (toDate && day > toDate) return false;
    return true;
  });

  const periodRevenue = filteredOrders
    .filter((o) => o.status !== "cancelled" && o.status !== "refunded")
    .reduce((s, o) => s + o.totalAmount, 0);

  function exportOrdersCsv() {
    downloadCsvUtf8Bom(
      `BaoCao-DonHoa-HuongLy-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Mã Đơn", "Ngày Tạo", "Khách Hàng", "SĐT", "Thanh Toán", "Trạng Thái", "Tổng Tiền (VNĐ)"],
      filteredOrders.map((o) => [
        o.orderCode,
        o.createdAt.slice(0, 10),
        o.customerName,
        o.customerPhone,
        o.paymentMethod,
        ORDER_STATUS_LABELS[o.status] || o.status,
        o.totalAmount,
      ]),
    );
    toast.success("Đã xuất báo cáo CSV (chuẩn UTF-8 Excel Tiếng Việt).");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border border-[#a9873f]/40 bg-[#ede4d0] p-5 text-xs rounded-none">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block uppercase text-[#24402f]/70">Từ ngày</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1 h-9 border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
          </div>
          <div>
            <label className="block uppercase text-[#24402f]/70">Đến ngày</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1 h-9 border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={exportOrdersCsv} className="bg-[#24402f] text-[#ede4d0] rounded-none">
            <Download size={14} className="mr-1.5" /> Xuất Báo Cáo CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="border-[#24402f] rounded-none"
          >
            <Printer size={14} className="mr-1.5" /> In / Xuất PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <p className="text-[10px] uppercase text-[#24402f]/70">Doanh thu kỳ lọc</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
            {formatVnd(periodRevenue)}
          </p>
        </div>
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <p className="text-[10px] uppercase text-[#24402f]/70">Giá vốn hoa đã xuất</p>
          <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
            {formatVnd(metrics.kpis.totalCogs)}
          </p>
        </div>
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <p className="text-[10px] uppercase text-[#8f2f29]">Thiệt hại hoa héo/hủy</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#8f2f29] tabular-nums">
            {formatVnd(metrics.kpis.totalSpoilageLoss)}
          </p>
        </div>
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <p className="text-[10px] uppercase text-[#24402f]/70">Lợi nhuận ròng thực</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#24402f] tabular-nums">
            {formatVnd(metrics.kpis.netProfit)}
          </p>
        </div>
      </div>

      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
        <h3 className="mb-3 font-display text-2xl text-[#24402f]">
          Cảnh Báo Mẫu Hoa Bán Chậm Cần Xả Kho / Khuyến Mãi
        </h3>
        <div className="grid gap-3 sm:grid-cols-5 text-xs">
          {metrics.slowMovingProducts.map((p) => (
            <div key={p.id} className="border border-[#a9873f]/40 bg-[#f6f1e4] p-3 rounded-none">
              <p className="font-medium truncate">{p.name}</p>
              <p className="mt-1 text-[#8f2f29] tabular-nums">Đã bán: {p.soldCount}</p>
              <p className="text-[#24402f]/70 tabular-nums">Tồn: {p.stock}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// MODULE 16: CẤU HÌNH HỆ THỐNG (Site Settings)
// =========================================================================
export function AdminSettingsView({
  settings,
  onReload,
}: {
  settings: SiteSettingsRecord | null;
  onReload: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    shopName: settings?.shopName || "Hương Ly · Tiệm Hoa Phố Cổ",
    hotline: settings?.hotline || "0964 851 720",
    address: settings?.address || "17 phố Ngũ Nhạc, Vĩnh Hưng, Hoàng Mai, Hà Nội",
    email: settings?.email || "lienhe@huongly.vn",
    workingHours: settings?.workingHours || "7h00 – 21h00, mỗi ngày",
    shippingFee: String(settings?.shippingFee ?? 30000),
    freeShippingThreshold: String(settings?.freeShippingThreshold ?? 1500000),
    bankName: settings?.bankName || "MB Bank",
    bankAccountNo: settings?.bankAccountNo || "0964851720",
    bankAccountName: settings?.bankAccountName || "TIEM HOA HUONG LY",
    seoTitle: settings?.seoTitle || "",
    seoDescription: settings?.seoDescription || "",
  });

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        shippingFee: Number(form.shippingFee),
        freeShippingThreshold: Number(form.freeShippingThreshold),
      }),
    });
    if (!res.ok) {
      toast.error("Không lưu được cấu hình.");
      return;
    }
    toast.success("Đã lưu cấu hình hệ thống & thông tin chuyển khoản.");
    await onReload();
  }

  return (
    <form
      onSubmit={saveSettings}
      className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 text-xs space-y-4 rounded-none"
    >
      <h2 className="font-display text-2xl text-[#24402f]">Cấu Hình Cửa Hàng & Vận Hành</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block uppercase">Tên thương hiệu</label>
          <input
            value={form.shopName}
            onChange={(e) => setForm({ ...form, shopName: e.target.value })}
            className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
          />
        </div>
        <div>
          <label className="block uppercase">Hotline & Zalo</label>
          <input
            value={form.hotline}
            onChange={(e) => setForm({ ...form, hotline: e.target.value })}
            className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block uppercase">Địa chỉ tiệm</label>
          <input
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
          />
        </div>
        <div>
          <label className="block uppercase">Phí ship nội thành (VNĐ)</label>
          <CurrencyInput
            value={form.shippingFee}
            onValueChange={(clean) => setForm({ ...form, shippingFee: clean })}
            className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
          />
        </div>
        <div>
          <label className="block uppercase">Ngưỡng miễn phí ship (VNĐ)</label>
          <CurrencyInput
            value={form.freeShippingThreshold}
            onValueChange={(clean) => setForm({ ...form, freeShippingThreshold: clean })}
            className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
          />
        </div>
        <div>
          <label className="block uppercase">Ngân hàng nhận VietQR</label>
          <input
            value={form.bankName}
            onChange={(e) => setForm({ ...form, bankName: e.target.value })}
            className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
          />
        </div>
        <div>
          <label className="block uppercase">Số tài khoản</label>
          <input
            value={form.bankAccountNo}
            onChange={(e) => setForm({ ...form, bankAccountNo: e.target.value })}
            className="mt-1 h-10 w-full border border-[#a9873f]/50 bg-[#f6f1e4] px-3 rounded-none"
          />
        </div>
      </div>
      <Button type="submit" className="bg-[#24402f] text-[#ede4d0] rounded-none">
        Lưu Cấu Hình Hệ Thống
      </Button>
    </form>
  );
}

// =========================================================================
// MODULE 17: NHẬT KÝ HOẠT ĐỘNG BẤT BIẾN (Immutable Audit Logs)
// =========================================================================
export function AdminAuditLogsView({ auditLogs }: { auditLogs: AuditLogRecord[] }) {
  return (
    <div className="space-y-4">
      <div className="border border-[#24402f] bg-[#24402f] p-4 text-xs text-[#ede4d0] rounded-none">
        <p className="flex items-center gap-2 font-semibold uppercase tracking-wider text-[#a9873f]">
          <ShieldCheck size={15} /> Nhật Ký Hệ Thống Bất Biến (Append-Only Audit Trail)
        </p>
        <p className="mt-1 opacity-85">
          Ghi nhận tự động mọi thao tác tạo/sửa/xóa. Dữ liệu chỉ có thể đọc — tuyệt đối không tồn
          tại tính năng chỉnh sửa hay xóa nhật ký.
        </p>
      </div>

      <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase">
            <tr>
              <th className="p-3">Thời gian</th>
              <th className="p-3">Nhân sự</th>
              <th className="p-3">Phân hệ</th>
              <th className="p-3">Hành động</th>
              <th className="p-3">Đối tượng</th>
              <th className="p-3">Dữ liệu thay đổi</th>
              <th className="p-3">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a9873f]/20">
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="p-3 whitespace-nowrap tabular-nums">
                  {new Date(log.createdAt).toLocaleString("vi-VN")}
                </td>
                <td className="p-3">
                  <p className="font-medium">{log.actorName}</p>
                  <p className="text-[10px] uppercase text-[#a9873f]">{log.actorRole}</p>
                </td>
                <td className="p-3 uppercase">{log.module}</td>
                <td className="p-3 font-mono font-semibold">{log.action}</td>
                <td className="p-3 font-mono">{log.targetId || "—"}</td>
                <td className="p-3 max-w-xs truncate font-mono text-[10px]">
                  {log.afterData ? JSON.stringify(log.afterData) : "—"}
                </td>
                <td className="p-3 font-mono">{log.ipAddress}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =========================================================================
// MODULE 18: NHẮC DỊP QUAN TRỌNG & BẢO MẬT KỸ THUẬT
// =========================================================================
export function AdminRemindersSecurityView({
  reminders,
  onReload,
}: {
  reminders: ReminderRecord[];
  onReload: () => Promise<void>;
}) {
  async function deleteReminder(id: string) {
    await fetch(`/api/reminders?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    toast.success("Đã xóa lời nhắc.");
    await onReload();
  }

  return (
    <div className="space-y-6">
      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
        <h2 className="mb-3 flex items-center gap-2 font-display text-2xl text-[#24402f]">
          <ShieldCheck size={18} /> Trạng Thái Bảo Mật & Chuẩn Kỹ Thuật (Module 18)
        </h2>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          {[
            "Xác thực JWT HttpOnly + RBAC 7 vai trò",
            "Băm mật khẩu Bcrypt & kiểm soát khóa tài khoản",
            "Kiểm tra dữ liệu đầu vào Zod ở mọi API",
            "Nhật ký Audit Log bất biến (405 Method Not Allowed)",
            "Đối soát thanh toán bắt buộc Transaction Ref + Note",
            "Chuyển đổi đa cổng PayOS / VietQR / SePay qua .env",
          ].map((item) => (
            <div
              key={item}
              className="flex items-center gap-2 border border-[#24402f]/25 bg-[#f6f1e4] p-3 rounded-none"
            >
              <CheckCircle2 size={14} className="shrink-0 text-[#24402f]" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
        <h3 className="mb-3 font-display text-2xl text-[#24402f]">
          Danh Sách Khách Đăng Ký Nhắc Dịp ({reminders.length})
        </h3>
        <div className="divide-y divide-[#a9873f]/25 text-xs">
          {reminders.map((r) => (
            <div key={r.id} className="flex items-center justify-between py-2.5">
              <div>
                <p className="font-medium">{r.email}</p>
                <p className="text-[#24402f]/75">
                  Dịp: {OCCASION_LABELS[r.occasion] || r.occasion} · Ngày: {r.eventDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteReminder(r.id)}
                className="border border-[#8f2f29]/40 p-1.5 text-[#8f2f29] rounded-none"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// MODULE 19: PHIÊN CHAT & BÀN GIAO NHÂN VIÊN (PER-USER HANDOVER TABLE)
// (Không có nút chuyển kênh Zalo toàn cục — cấu hình toàn cục chỉ qua .env)
// =========================================================================
export function AdminChatSessionsView({
  sessions,
  onReload,
}: {
  sessions: ChatSessionRecord[];
  onReload: () => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggleSessionMode(session: ChatSessionRecord, botMode: "AUTO" | "MANUAL") {
    setBusyId(session.externalUserId);
    try {
      const res = await fetch("/api/admin/chat-sessions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          externalUserId: session.externalUserId,
          botMode,
          reason:
            botMode === "AUTO"
              ? "Nhân sự tiệm bật lại Bot tự động từ bảng điều phối phiên."
              : "Nhân sự tiệm tạm tiếp quản chat thủ công.",
        }),
      });
      if (!res.ok) {
        toast.error("Chưa cập nhật được chế độ phiên chat.");
        return;
      }
      toast.success(
        botMode === "AUTO"
          ? `Đã bật lại Bot (AUTO) cho ${session.customerName}.`
          : `Đã chuyển ${session.customerName} sang chế độ Người thật (MANUAL).`,
      );
      await onReload();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
        <div>
          <h2 className="font-display text-2xl text-[#24402f]">
            Phiên Chat &amp; Bàn Giao Nhân Viên ({sessions.length})
          </h2>
          <p className="text-xs text-[#24402f]/75">
            Theo dõi từng khách hàng đang chat tự động (AUTO) hay đã chuyển cho chủ tiệm (MANUAL qua
            lệnh <code className="bg-[#f6f1e4] px-1">/pause</code>, nhắn tay{" "}
            <code className="bg-[#f6f1e4] px-1">isSelf</code> hoặc từ khóa nhạy cảm). Kênh Zalo toàn
            cục được cố định qua biến môi trường <code className="bg-[#f6f1e4] px-1">.env</code>.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto border border-[#a9873f]/40 bg-[#ede4d0] rounded-none">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#24402f]/20 bg-[#e3d8c1] text-[10px] uppercase tracking-wider">
            <tr>
              <th className="p-3">Khách hàng</th>
              <th className="p-3">Kênh</th>
              <th className="p-3">Ngữ cảnh gần nhất</th>
              <th className="p-3">Trạng thái Bot</th>
              <th className="p-3">Lý do / Hạn tạm tắt</th>
              <th className="p-3 text-right">Điều khiển phiên</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a9873f]/20">
            {sessions.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#24402f]/65">
                  Chưa có phiên hội thoại nào được ghi nhận.
                </td>
              </tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.id} className="hover:bg-[#e3d8c1]/40">
                  <td className="p-3">
                    <p className="font-semibold text-[#24402f]">{s.customerName}</p>
                    <p className="font-mono text-[11px] text-[#24402f]/70">
                      {s.customerPhone || s.externalUserId}
                    </p>
                  </td>
                  <td className="p-3 uppercase font-mono text-[11px]">{s.channel}</td>
                  <td className="p-3 max-w-xs">
                    <p className="line-clamp-2 text-[#24402f]/85">
                      {s.lastSummary || s.recentMessages[s.recentMessages.length - 1]?.text || "—"}
                    </p>
                  </td>
                  <td className="p-3">
                    <span
                      className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[10px] font-semibold uppercase rounded-none ${
                        s.botMode === "AUTO"
                          ? "border-[#24402f] bg-[#24402f] text-[#ede4d0]"
                          : "border-[#8f2f29] bg-[#8f2f29]/10 text-[#8f2f29]"
                      }`}
                    >
                      {s.botMode === "AUTO" ? <Bot size={11} /> : <Hand size={11} />}
                      {s.botMode === "AUTO" ? "AUTO (AI)" : "MANUAL (Người thật)"}
                    </span>
                  </td>
                  <td className="p-3 max-w-xs text-[11px] text-[#24402f]/75">
                    <p>{s.handoverReason || "Hoạt động bình thường"}</p>
                    {s.muteUntil ? (
                      <p className="mt-0.5 font-mono text-[10px]">
                        Tạm tắt đến: {new Date(s.muteUntil).toLocaleString("vi-VN")}
                      </p>
                    ) : null}
                  </td>
                  <td className="p-3 text-right">
                    {s.botMode === "MANUAL" ? (
                      <button
                        type="button"
                        disabled={busyId === s.externalUserId}
                        onClick={() => void toggleSessionMode(s, "AUTO")}
                        className="border border-[#24402f] bg-[#24402f] px-3 py-1.5 text-[11px] text-[#ede4d0] hover:bg-[#1a3023] disabled:opacity-50 rounded-none"
                      >
                        Bật Bot ngay (AUTO)
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === s.externalUserId}
                        onClick={() => void toggleSessionMode(s, "MANUAL")}
                        className="border border-[#8f2f29] px-3 py-1.5 text-[11px] text-[#8f2f29] hover:bg-[#8f2f29] hover:text-[#ede4d0] disabled:opacity-50 rounded-none"
                      >
                        Chuyển người thật
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
