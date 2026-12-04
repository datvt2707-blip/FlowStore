import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/auth";
import { isStaffRole } from "@/lib/rbac";

const ALLOWED_FOLDERS = ["products", "avatars", "cms"] as const;
type UploadFolder = (typeof ALLOWED_FOLDERS)[number];

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB

function detectImageExtension(buf: Buffer, mimeType: string): "jpg" | "png" | "webp" | null {
  if (buf.length < 12) return null;
  // JPEG magic bytes FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff && mimeType === "image/jpeg") {
    return "jpg";
  }
  // PNG magic bytes 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    mimeType === "image/png"
  ) {
    return "png";
  }
  // WebP magic bytes RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP" &&
    mimeType === "image/webp"
  ) {
    return "webp";
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json({ message: "Vui lòng đăng nhập để tải ảnh lên." }, { status: 401 });
    }

    const formData = await req.formData();
    const rawFolder = String(formData.get("folder") || "products")
      .trim()
      .toLowerCase();
    const folder: UploadFolder = (ALLOWED_FOLDERS as readonly string[]).includes(rawFolder)
      ? (rawFolder as UploadFolder)
      : "products";

    if (folder !== "avatars" && !isStaffRole(session.role)) {
      return NextResponse.json(
        { message: "Chỉ nhân sự cửa hàng mới có quyền tải ảnh sản phẩm hoặc bài viết." },
        { status: 403 },
      );
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ message: "Chưa chọn tệp ảnh hợp lệ." }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { message: "Dung lượng ảnh vượt quá giới hạn 5MB." },
        { status: 400 },
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const ext = detectImageExtension(buf, file.type);
    if (!ext) {
      return NextResponse.json(
        { message: "Chỉ hỗ trợ định dạng ảnh JPG, PNG hoặc WebP." },
        { status: 400 },
      );
    }

    const fileName = `${folder}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
    let cloudUrl: string | null = null;
    let localUrl: string | null = null;

    // 1. Prioritize Supabase Storage (persistent across serverless deployments like Vercel)
    const supaUrl = (
      process.env["SUPABASE_URL"] ||
      process.env["NEXT_PUBLIC_SUPABASE_URL"] ||
      ""
    ).trim();
    const supaServiceKey = (process.env["SUPABASE_SERVICE_ROLE_KEY"] || "").trim();
    const bucket = (process.env["SUPABASE_STORAGE_BUCKET"] || "huongly-media").trim();

    if (supaUrl && supaServiceKey) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const objectPath = `${folder}/${fileName}`;
        let uploadRes = await supabaseAdmin.storage.from(bucket).upload(objectPath, buf, {
          contentType: file.type,
          upsert: true,
        });

        if (uploadRes.error) {
          const msg = uploadRes.error.message?.toLowerCase() || "";
          if (msg.includes("not found") || msg.includes("bucket")) {
            await supabaseAdmin.storage.createBucket(bucket, { public: true }).catch(() => null);
            uploadRes = await supabaseAdmin.storage.from(bucket).upload(objectPath, buf, {
              contentType: file.type,
              upsert: true,
            });
          }
        }

        if (!uploadRes.error) {
          const { data } = supabaseAdmin.storage.from(bucket).getPublicUrl(objectPath);
          if (data?.publicUrl) cloudUrl = data.publicUrl;
        } else {
          console.warn("[Supabase Storage upload error]:", uploadRes.error.message);
        }
      } catch (err) {
        console.warn(
          "[Supabase Storage fallback]:",
          err instanceof Error ? err.message : String(err),
        );
      }
    }

    // 2. Try local disk (dev/VPS) inside try/catch so read-only serverless (Vercel EROFS) never returns 500
    try {
      const baseRoot = path.resolve(process.cwd(), "public", "uploads");
      const targetDir = path.resolve(baseRoot, folder);
      if (targetDir.startsWith(baseRoot + path.sep)) {
        fs.mkdirSync(targetDir, { recursive: true });
        const targetFile = path.resolve(targetDir, fileName);
        if (targetFile.startsWith(targetDir + path.sep)) {
          fs.writeFileSync(targetFile, buf);
          localUrl = `/uploads/${folder}/${fileName}`;
        }
      }
    } catch (diskErr) {
      console.warn(
        "[Local disk upload skipped (serverless/ROFS)]:",
        diskErr instanceof Error ? diskErr.message : String(diskErr),
      );
    }

    // 3. Safe inline Data URL fallback if neither Supabase Storage nor writable disk is available
    const dataUrl =
      !cloudUrl && !localUrl ? `data:${file.type};base64,${buf.toString("base64")}` : null;
    const finalUrl = cloudUrl || localUrl || dataUrl;

    if (!finalUrl) {
      return NextResponse.json({ message: "Không thể lưu ảnh tải lên lúc này." }, { status: 500 });
    }

    return NextResponse.json(
      {
        ok: true,
        url: finalUrl,
        localUrl,
        cloudUrl,
        storageMode: cloudUrl ? "supabase" : localUrl ? "local" : "data_url",
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("[Upload route error]:", err instanceof Error ? err.message : String(err));
    return NextResponse.json({ message: "Không thể lưu ảnh tải lên lúc này." }, { status: 500 });
  }
}
