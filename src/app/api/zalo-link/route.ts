import { NextResponse } from "next/server";
import { getActiveZaloConfig } from "@/lib/services/zalo-bot.service";

export async function GET() {
  const config = await getActiveZaloConfig();
  return NextResponse.json(config);
}
