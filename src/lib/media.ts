export type MediaAsset = string | { src: string };

/**
 * Chuẩn hóa mọi đường dẫn media (bao gồm đường dẫn nội bộ `/_next/static/...`,
 * `/assets/...`, hoặc đường dẫn ổ cứng `file:///C:/.../src/assets/...` từng lưu trong DB)
 * thành URL web hợp lệ có thể hiển thị trên mọi trình duyệt.
 */
export function normalizeMediaUrl(raw: string | null | undefined): string {
  if (typeof raw !== "string" || !raw) return "";
  const clean = raw.trim();
  if (!clean) return "";

  if (
    clean.startsWith("https://") ||
    clean.startsWith("http://") ||
    clean.startsWith("data:") ||
    clean.startsWith("blob:") ||
    clean.startsWith("/_next/") ||
    clean.startsWith("/assets/") ||
    clean.startsWith("/uploads/")
  ) {
    return clean;
  }

  const normalizedSlashes = clean.replace(/\\/g, "/");
  const publicUploadsMarker = "/public/uploads/";
  const pubUpIdx = normalizedSlashes.indexOf(publicUploadsMarker);
  if (pubUpIdx !== -1) {
    return `/uploads/${normalizedSlashes.slice(pubUpIdx + publicUploadsMarker.length)}`;
  }

  if (normalizedSlashes.startsWith("uploads/")) {
    return `/${normalizedSlashes}`;
  }

  const assetsMarker = "/src/assets/";
  const idx = normalizedSlashes.indexOf(assetsMarker);
  if (idx !== -1) {
    return `/assets/${normalizedSlashes.slice(idx + assetsMarker.length)}`;
  }

  const publicAssetsMarker = "/public/assets/";
  const pubIdx = normalizedSlashes.indexOf(publicAssetsMarker);
  if (pubIdx !== -1) {
    return `/assets/${normalizedSlashes.slice(pubIdx + publicAssetsMarker.length)}`;
  }

  if (normalizedSlashes.startsWith("assets/")) {
    return `/${normalizedSlashes}`;
  }

  // Fallback for bare file:/// paths without /src/assets/
  if (normalizedSlashes.startsWith("file:///")) {
    const fileName = normalizedSlashes.split("/").pop();
    return fileName ? `/assets/${fileName}` : "";
  }

  return clean;
}

/**
 * Chuẩn hóa tài nguyên ảnh/video tĩnh cho cả Next.js (StaticImageData) và Node/Vitest.
 */
export function assetUrl(asset: MediaAsset): string {
  const raw = typeof asset === "string" ? asset : asset.src;
  return normalizeMediaUrl(raw);
}
