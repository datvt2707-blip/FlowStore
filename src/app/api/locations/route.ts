import { NextResponse } from "next/server";
import { getSiteSettings, listDeliveryZones } from "@/db/store";

export async function GET() {
  const [zones, settings] = await Promise.all([
    listDeliveryZones({ includeInactive: false }),
    getSiteSettings(),
  ]);
  return NextResponse.json({
    zones,
    defaultShippingFee: settings.shippingFee,
    freeShippingThreshold: settings.freeShippingThreshold,
  });
}
