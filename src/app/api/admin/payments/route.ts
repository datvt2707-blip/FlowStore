import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import { listPaymentTransactions, reconcilePaymentTransaction } from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

const reconcileSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["paid", "failed", "refunded"]),
  transactionRef: z.string().trim().min(3, "Bắt buộc nhập mã tham chiếu ngân hàng / giao dịch."),
  note: z.string().trim().min(3, "Bắt buộc nhập ghi chú đối soát."),
});

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "payments")) {
    return NextResponse.json({ message: "Không có quyền xem đối soát." }, { status: 403 });
  }
  const transactions = await listPaymentTransactions();
  return NextResponse.json({ paymentTransactions: transactions });
}

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "payments")) {
    return NextResponse.json({ message: "Không có quyền đối soát thanh toán." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = reconcileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          message: parsed.error.issues[0]?.message || "Thiếu mã tham chiếu hoặc ghi chú đối soát.",
        },
        { status: 400 },
      );
    }

    const updated = await reconcilePaymentTransaction({
      id: parsed.data.id,
      status: parsed.data.status,
      transactionRef: parsed.data.transactionRef,
      verifiedBy: session.fullName || session.username,
      note: parsed.data.note,
    });

    if (!updated) {
      return NextResponse.json({ message: "Không tìm thấy giao dịch." }, { status: 404 });
    }

    await recordAuditLog({
      actor: session,
      action: "PAYMENT_RECONCILE",
      module: "payments",
      targetId: updated.id,
      afterData: {
        orderCode: updated.orderCode,
        status: updated.status,
        transactionRef: updated.transactionRef,
        note: updated.note,
      },
    });

    return NextResponse.json({ transaction: updated });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Đối soát giao dịch thất bại." },
      { status: 400 },
    );
  }
}
