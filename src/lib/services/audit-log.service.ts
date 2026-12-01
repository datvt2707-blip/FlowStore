import { appendAuditLog, createAdminNotification } from "@/db/store";
import { getRequestIp, type SessionPayload } from "@/lib/auth";

/**
 * DỊCH VỤ NHẬT KÝ BẤT BIẾN (IMMUTABLE AUDIT LOGS) & THÔNG BÁO QUẢN TRỊ
 * - Ghi vết tự động mọi thao tác tạo / sửa / xóa của nhân sự trong /admin.
 * - Tuyệt đối chỉ cho phép ghi nối thêm (append-only); không có hàm sửa hoặc xóa nhật ký.
 */
export async function recordAuditLog(input: {
  actor: SessionPayload;
  action: string;
  module: string;
  targetId?: string | null;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
}) {
  const ipAddress = await getRequestIp();
  return appendAuditLog({
    actorId: input.actor.userId,
    actorName: input.actor.fullName || input.actor.username,
    actorRole: input.actor.role,
    action: input.action,
    module: input.module,
    targetId: input.targetId ?? null,
    beforeData: input.beforeData ?? null,
    afterData: input.afterData ?? null,
    ipAddress,
  });
}

export async function notifyAdmin(input: {
  type: string;
  title: string;
  message: string;
  linkTab?: string;
}) {
  return createAdminNotification(input);
}
