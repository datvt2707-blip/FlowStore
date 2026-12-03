import { NextResponse } from "next/server";
import { getOtpQuotaStatus } from "@/lib/services/auth-otp.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const status = await getOtpQuotaStatus();
    return NextResponse.json(status, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { message: "Không thể đọc hạn mức OTP trong ngày lúc này." },
      { status: 500 },
    );
  }
}
