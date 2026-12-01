import { describe, expect, it } from "vitest";
import { canAccessAdminModule, canModifyStaffPermissions, isStaffRole } from "@/lib/rbac";
import {
  sendAdminOtpChallenge,
  sendOtpChallenge,
  verifyOtpChallenge,
} from "@/lib/services/auth-otp.service";
import { createDynamicPaymentQr, getActivePaymentProvider } from "@/lib/services/payment.service";
import { handleZaloBotQuery } from "@/lib/services/zalo-bot.service";
import {
  DELETE as deleteAuditLog,
  PATCH as patchAuditLog,
  PUT as putAuditLog,
} from "@/app/api/admin/audit-logs/route";
import { appendAuditLog, listAuditLogs } from "@/db/store";
import { normalizeMediaUrl } from "@/lib/media";

describe("RBAC 7 vai trò & Phân quyền 18 Module", () => {
  it("nhận diện đúng nhân sự nội bộ và khách hàng", () => {
    expect(isStaffRole("super_admin")).toBe(true);
    expect(isStaffRole("admin")).toBe(true);
    expect(isStaffRole("manager")).toBe(true);
    expect(isStaffRole("sales")).toBe(true);
    expect(isStaffRole("warehouse")).toBe(true);
    expect(isStaffRole("shipper")).toBe(true);
    expect(isStaffRole("customer")).toBe(false);
    expect(isStaffRole(null)).toBe(false);
  });

  it("chỉ Super Admin được quyền chỉnh sửa phân quyền nhân sự", () => {
    expect(canModifyStaffPermissions("super_admin")).toBe(true);
    expect(canModifyStaffPermissions("admin")).toBe(false);
    expect(canModifyStaffPermissions("manager")).toBe(false);
    expect(canModifyStaffPermissions("sales")).toBe(false);
  });

  it("phân quyền đúng theo nghiệp vụ Kho / Shipper / Bán hàng", () => {
    expect(canAccessAdminModule("warehouse", "inventory")).toBe(true);
    expect(canAccessAdminModule("warehouse", "payments")).toBe(false);
    expect(canAccessAdminModule("shipper", "shipping")).toBe(true);
    expect(canAccessAdminModule("shipper", "vouchers")).toBe(false);
    expect(canAccessAdminModule("sales", "orders")).toBe(true);
    expect(canAccessAdminModule("sales", "settings")).toBe(false);
    expect(canAccessAdminModule("customer", "dashboard")).toBe(false);
  });
});

describe("Dual-OTP Authentication & WebOTP Format", () => {
  it("tạo mã OTP Sandbox 170603 kèm định dạng chuẩn WebOTP SMS và xác thực thành công", async () => {
    const res = await sendOtpChallenge({ channel: "sms", target: "0964851720" });
    expect(res.ok).toBe(true);
    expect(res.mode).toBe("sandbox");
    expect(res.sandboxCodeHint).toBe("170603");
    expect(res.webOtpFormat).toContain("@huongly.vn #170603");

    const bad = await verifyOtpChallenge({
      channel: "sms",
      target: "0964851720",
      code: "000000",
    });
    expect(bad.ok).toBe(false);

    const good = await verifyOtpChallenge({
      channel: "sms",
      target: "0964851720",
      code: "170603",
    });
    expect(good.ok).toBe(true);
  });
});

describe("Admin Email OTP bảo mật đăng nhập", () => {
  it("không dùng mã Sandbox admin và trả lỗi rõ ràng khi email chưa cấu hình", async () => {
    const previous = {
      brevo: process.env["BREVO_API_KEY"],
      resend: process.env["RESEND_API_KEY"],
      smtpHost: process.env["SMTP_HOST"],
      smtpUser: process.env["SMTP_USER"],
      smtpPass: process.env["SMTP_PASS"],
    };
    delete process.env["BREVO_API_KEY"];
    delete process.env["RESEND_API_KEY"];
    delete process.env["SMTP_HOST"];
    delete process.env["SMTP_USER"];
    delete process.env["SMTP_PASS"];

    try {
      const result = await sendAdminOtpChallenge({ email: "admin@huongly.vn" });
      expect(result.ok).toBe(false);
      expect(result.message.toLowerCase()).toContain("chưa cấu hình dịch vụ gửi email");
    } finally {
      if (previous.brevo !== undefined) process.env["BREVO_API_KEY"] = previous.brevo;
      if (previous.resend !== undefined) process.env["RESEND_API_KEY"] = previous.resend;
      if (previous.smtpHost !== undefined) process.env["SMTP_HOST"] = previous.smtpHost;
      if (previous.smtpUser !== undefined) process.env["SMTP_USER"] = previous.smtpUser;
      if (previous.smtpPass !== undefined) process.env["SMTP_PASS"] = previous.smtpPass;
    }
  });
});

describe("Multi-Provider Payment Adapter & Dynamic QR", () => {
  it("hỗ trợ chuyển đổi cổng thanh toán linh hoạt và tạo QR có thời hạn 15 phút", async () => {
    expect(getActivePaymentProvider("vietqr")).toBe("vietqr");
    expect(getActivePaymentProvider("sepay")).toBe("sepay");
    expect(getActivePaymentProvider("unknown")).toBe("payos");

    const qr = await createDynamicPaymentQr({
      orderCode: "HLTEST01",
      amount: 680000,
      preferredProvider: "vietqr",
    });
    expect(qr.provider).toBe("vietqr");
    expect(qr.transferNote).toBe("HL HLTEST01");
    expect(qr.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    const diffMinutes = (new Date(qr.expiresAt).getTime() - Date.now()) / 60000;
    expect(diffMinutes).toBeGreaterThan(13);
    expect(diffMinutes).toBeLessThanOrEqual(16);
  });
});

describe("Immutable Audit Logs & Zalo Assistant", () => {
  it("trả về HTTP 405 khi cố gắng sửa hoặc xóa nhật ký bất biến", async () => {
    const putRes = await putAuditLog();
    const patchRes = await patchAuditLog();
    const delRes = await deleteAuditLog();
    expect(putRes.status).toBe(405);
    expect(patchRes.status).toBe(405);
    expect(delRes.status).toBe(405);
  });

  it("chỉ ghi nối thêm nhật ký và giữ nguyên bản ghi trước đó", async () => {
    const before = await listAuditLogs();
    await appendAuditLog({
      actorId: "test-admin",
      actorName: "Kiểm Thử Viên",
      actorRole: "super_admin",
      action: "TEST_AUDIT_APPEND",
      module: "settings",
      targetId: "test-1",
    });
    const after = await listAuditLogs();
    expect(after.length).toBe(before.length + 1);
    expect(after[0]?.action).toBe("TEST_AUDIT_APPEND");
  });

  it("Zalo Bot phản hồi đúng hotline 0964 851 720 khi hỏi liên hệ", async () => {
    const res = await handleZaloBotQuery("Cho hỏi số hotline và địa chỉ tiệm hoa");
    expect(res.reply).toContain("0964 851 720");
    expect(res.zaloLink).toContain("0964851720");
  });

  it("chuẩn hóa đường dẫn file:// ổ cứng Windows/Linux về /assets/ hợp lệ", () => {
    expect(
      normalizeMediaUrl(
        "file:///C:/Users/vutie/Downloads/shophoafull/src/assets/catalog-stems-1.webp",
      ),
    ).toBe("/assets/catalog-stems-1.webp");
    expect(normalizeMediaUrl("C:\\shop\\src\\assets\\delivery\\delivery-55.webp")).toBe(
      "/assets/delivery/delivery-55.webp",
    );
    expect(normalizeMediaUrl("/assets/b-rose.png")).toBe("/assets/b-rose.png");
    expect(normalizeMediaUrl("/_next/static/media/street-1.jpg")).toBe(
      "/_next/static/media/street-1.jpg",
    );
  });
});
