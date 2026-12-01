import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffSession } from "@/lib/auth";
import { canAccessAdminModule } from "@/lib/rbac";
import {
  createFloralBatch,
  listFloralBatches,
  listInventoryMovements,
  recordBatchSpoilage,
  recordProductStockMovement,
} from "@/db/store";
import { recordAuditLog } from "@/lib/services/audit-log.service";

const createBatchSchema = z.object({
  action: z.literal("create_batch"),
  batchCode: z.string().min(2),
  supplierName: z.string().min(2),
  flowerType: z.string().min(2),
  importedQty: z.number().int().positive(),
  unitCost: z.number().int().nonnegative(),
  expiresInHours: z.number().int().positive().default(72),
  notes: z.string().optional(),
});

const spoilageSchema = z.object({
  action: z.literal("record_spoilage"),
  batchId: z.string().min(1),
  spoilageQty: z.number().int().positive(),
  note: z.string().optional(),
});

const movementSchema = z.object({
  action: z.literal("stock_movement"),
  productId: z.string().min(1),
  type: z.enum(["import", "export", "adjustment"]),
  quantity: z.number().int().positive(),
  unitCost: z.number().int().nonnegative().optional(),
  supplier: z.string().optional(),
  note: z.string().optional(),
});

export async function GET() {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "inventory")) {
    return NextResponse.json({ message: "Không có quyền truy cập kho." }, { status: 403 });
  }
  const [batches, movements] = await Promise.all([listFloralBatches(), listInventoryMovements()]);
  return NextResponse.json({ floralBatches: batches, inventoryMovements: movements });
}

export async function POST(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "inventory")) {
    return NextResponse.json({ message: "Không có quyền nhập kho hoa." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const actorName = session.fullName || session.username;

    if (body?.action === "create_batch") {
      const parsed = createBatchSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { message: parsed.error.issues[0]?.message || "Thông tin lô hoa chưa hợp lệ." },
          { status: 400 },
        );
      }
      const batch = await createFloralBatch({
        batchCode: parsed.data.batchCode,
        supplierName: parsed.data.supplierName,
        flowerType: parsed.data.flowerType,
        importedQty: parsed.data.importedQty,
        unitCost: parsed.data.unitCost,
        expiresInHours: parsed.data.expiresInHours,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
        actorName,
      });
      await recordAuditLog({
        actor: session,
        action: "FLORAL_BATCH_CREATE",
        module: "inventory",
        targetId: batch.id,
        afterData: {
          batchCode: batch.batchCode,
          importedQty: batch.importedQty,
          unitCost: batch.unitCost,
        },
      });
      return NextResponse.json({ batch }, { status: 201 });
    }

    if (body?.action === "stock_movement") {
      const parsed = movementSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { message: "Thông tin biến động kho chưa hợp lệ." },
          { status: 400 },
        );
      }
      const product = await recordProductStockMovement({
        productId: parsed.data.productId,
        type: parsed.data.type,
        quantity: parsed.data.quantity,
        ...(parsed.data.unitCost !== undefined ? { unitCost: parsed.data.unitCost } : {}),
        ...(parsed.data.supplier ? { supplier: parsed.data.supplier } : {}),
        ...(parsed.data.note ? { note: parsed.data.note } : {}),
        actorName,
      });
      if (!product) {
        return NextResponse.json({ message: "Không tìm thấy sản phẩm." }, { status: 404 });
      }
      await recordAuditLog({
        actor: session,
        action: "STOCK_MOVEMENT",
        module: "inventory",
        targetId: product.id,
        afterData: {
          type: parsed.data.type,
          quantity: parsed.data.quantity,
          newStock: product.stock,
        },
      });
      return NextResponse.json({ product });
    }

    return NextResponse.json({ message: "Hành động kho không hợp lệ." }, { status: 400 });
  } catch {
    return NextResponse.json({ message: "Lỗi xử lý kho hàng." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await requireStaffSession();
  if (!session || !canAccessAdminModule(session.role, "inventory")) {
    return NextResponse.json({ message: "Không có quyền ghi nhận hao hụt." }, { status: 403 });
  }
  const body = await req.json();
  const parsed = spoilageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Số lượng hoa héo chưa hợp lệ." }, { status: 400 });
  }
  const updated = await recordBatchSpoilage({
    batchId: parsed.data.batchId,
    spoilageQty: parsed.data.spoilageQty,
    ...(parsed.data.note ? { note: parsed.data.note } : {}),
    actorName: session.fullName || session.username,
  });
  if (!updated) return NextResponse.json({ message: "Không tìm thấy lô hoa." }, { status: 404 });

  await recordAuditLog({
    actor: session,
    action: "FLORAL_SPOILAGE_RECORD",
    module: "inventory",
    targetId: updated.id,
    afterData: { spoilageQty: parsed.data.spoilageQty, remainingQty: updated.remainingQty },
  });

  return NextResponse.json({ batch: updated });
}
