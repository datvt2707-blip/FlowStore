import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-background px-4">
      <div className="max-w-md border border-border bg-card p-10 text-center rounded-none">
        <p className="text-xs uppercase tracking-[0.25em] text-primary">Hương Ly · Phố Cổ</p>
        <h1 className="mt-3 font-display text-7xl text-foreground">404</h1>
        <h2 className="mt-3 font-display text-2xl text-foreground">Không tìm thấy trang hoa này</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Trang bạn tìm có thể đã đổi địa chỉ hoặc tạm khép lại trong mùa hoa trước.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-none bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            Về trang chủ
          </Link>
          <Link
            href="/cuahang"
            className="inline-flex items-center justify-center rounded-none border border-border px-6 py-2.5 text-sm text-foreground transition hover:border-primary"
          >
            Ghé cửa hàng
          </Link>
        </div>
      </div>
    </div>
  );
}
