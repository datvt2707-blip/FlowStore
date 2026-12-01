import { NextResponse } from "next/server";
import { listDueOccasionReminders, markOccasionReminderNotified } from "@/db/store";
import { buildPhoCoEmailHtml, sendTransactionalEmail } from "@/lib/services/email.service";

const OCCASION_LABELS: Record<string, string> = {
  "sinh-nhat": "Sinh nhật người thương",
  "ky-niem": "Ngày kỷ niệm đặc biệt",
  "ngay-cuoi": "Ngày cưới / Lễ ăn hỏi",
};

function vnDateOffset(days: number): string {
  const dt = new Date(Date.now() + days * 86400000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

async function handleCron(req: Request) {
  const cronSecret = process.env["CRON_SECRET"]?.trim();
  const authHeader = req.headers.get("authorization")?.trim() || "";
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ ok: false, message: "Unauthorized cron token." }, { status: 401 });
  }

  const today = vnDateOffset(0);
  const tomorrow = vnDateOffset(1);
  const due = await listDueOccasionReminders([today, tomorrow], today);

  let sent = 0;
  for (const r of due) {
    const label = OCCASION_LABELS[r.occasion] || r.occasion;
    const isToday = String(r.eventDate) === today;
    const html = buildPhoCoEmailHtml({
      heading: `Nhắc hẹn dịp hoa: ${label}`,
      paragraphs: [
        `Hương Ly · Tiệm Hoa Phố Cổ xin gửi lời nhắc dịu dàng: ${isToday ? "hôm nay" : "ngày mai"} (${r.eventDate}) là dịp "${label}" mà bạn đã lưu lịch.`,
        "Nếu bạn muốn chuẩn bị một bó hoa tươi cắt sáng sớm kèm thiệp viết tay niêm phong sáp ong, tiệm luôn sẵn sàng giao hỏa tốc trong 2 giờ nội thành Hà Nội.",
      ],
      ctaLabel: "Chọn bó hoa tại Hương Ly",
      ctaUrl: `${process.env["NEXT_PUBLIC_SITE_URL"] || "http://localhost:3000"}/cuahang`,
    });
    const res = await sendTransactionalEmail({
      to: r.email,
      subject: `[Hương Ly] Nhắc hẹn ${label} (${r.eventDate})`,
      html,
    });
    if (res.ok) {
      await markOccasionReminderNotified(r.id, today);
      sent += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    checkedDates: [today, tomorrow],
    dueCount: due.length,
    notifiedCount: sent,
  });
}

export async function GET(req: Request) {
  return handleCron(req);
}

export async function POST(req: Request) {
  return handleCron(req);
}
