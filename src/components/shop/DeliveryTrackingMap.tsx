"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
} from "@vis.gl/react-google-maps";
import { Truck } from "lucide-react";
import { resolveMapProvider } from "./map-provider";

const LeafletRouteMap = dynamic(() => import("./LeafletRouteMap").then((m) => m.LeafletRouteMap), {
  ssr: false,
  loading: () => (
    <div className="grid h-[290px] w-full place-items-center border border-[#a9873f]/50 bg-[#e3d8c1] text-xs text-[#24402f]/75 rounded-none">
      Đang tải bản đồ đường phố OpenStreetMap...
    </div>
  ),
});

type DeliveryTrackingMapProps = {
  orderCode: string;
  status: string;
  deliveryAddress: string;
  shipperName: string | null;
  shipperLat: number | null;
  shipperLng: number | null;
  shipperLocationUpdatedAt: string | null;
  originLat: number;
  originLng: number;
  originAddress: string;
};

function ShipperAdvancedMarker({
  position,
  shipperName,
  updatedAt,
}: {
  position: { lat: number; lng: number };
  shipperName: string | null;
  updatedAt: string | null;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        onClick={() => setInfoOpen((prev) => !prev)}
        title={shipperName || "Shipper Hương Ly"}
      >
        <div className="flex flex-col items-center">
          <div className="border-2 border-[#ede4d0] bg-[#a9873f] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#182c20] shadow-md rounded-none">
            <Truck size={12} className="mr-1 inline" />
            Shipper
          </div>
          <div className="h-2.5 w-2.5 -mt-1 rotate-45 border-b-2 border-r-2 border-[#ede4d0] bg-[#a9873f]" />
        </div>
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={230} onCloseClick={() => setInfoOpen(false)}>
          <div className="p-1 text-xs text-[#24402f]">
            <p className="font-semibold">{shipperName || "Shipper Hương Ly"}</p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums">
              {position.lat.toFixed(5)}, {position.lng.toFixed(5)}
            </p>
            {updatedAt && (
              <p className="mt-0.5 text-[10px] text-[#24402f]/70">
                Cập nhật: {new Date(updatedAt).toLocaleTimeString("vi-VN")}
              </p>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function InteractiveGoogleMapInner(props: DeliveryTrackingMapProps) {
  const loadingStatus = useApiLoadingStatus();
  const hasShipperPos =
    typeof props.shipperLat === "number" &&
    typeof props.shipperLng === "number" &&
    Number.isFinite(props.shipperLat) &&
    Number.isFinite(props.shipperLng);

  const center = hasShipperPos
    ? { lat: props.shipperLat!, lng: props.shipperLng! }
    : { lat: props.originLat, lng: props.originLng };

  if (
    loadingStatus === APILoadingStatus.FAILED ||
    loadingStatus === APILoadingStatus.AUTH_FAILURE
  ) {
    return <LeafletRouteMap {...props} authFallback />;
  }

  return (
    <div className="h-[280px] w-full overflow-hidden border border-[#a9873f]/50 bg-[#e3d8c1] rounded-none">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        center={center}
        defaultZoom={14}
        gestureHandling="greedy"
        disableDefaultUI={false}
        internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
        style={{ width: "100%", height: "100%" }}
      >
        <AdvancedMarker
          position={{ lat: props.originLat, lng: props.originLng }}
          title="Tiệm hoa Hương Ly · 17 Ngũ Nhạc"
        >
          <Pin background="#24402f" borderColor="#a9873f" glyphColor="#ede4d0" scale={1.1} />
        </AdvancedMarker>

        {hasShipperPos && (
          <ShipperAdvancedMarker
            position={{ lat: props.shipperLat!, lng: props.shipperLng! }}
            shipperName={props.shipperName}
            updatedAt={props.shipperLocationUpdatedAt}
          />
        )}
      </GoogleMap>
    </div>
  );
}

export function DeliveryTrackingMap(props: DeliveryTrackingMapProps) {
  const apiKey = (process.env["NEXT_PUBLIC_GOOGLE_MAPS_API_KEY"] ?? "").trim();
  const envProvider = process.env["NEXT_PUBLIC_MAP_PROVIDER"] ?? "auto";
  const provider = resolveMapProvider(envProvider, apiKey);

  if (provider === "leaflet") {
    return <LeafletRouteMap {...props} />;
  }

  return (
    <div className="space-y-2">
      <APIProvider apiKey={apiKey} language="vi" region="VN" libraries={["marker"]}>
        <InteractiveGoogleMapInner {...props} />
      </APIProvider>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#24402f]/75">
        <span>
          {typeof props.shipperLat === "number" && typeof props.shipperLng === "number"
            ? `Vị trí Shipper gần nhất: ${props.shipperLat.toFixed(5)}, ${props.shipperLng.toFixed(5)}`
            : "Đang hiển thị vị trí xuất phát từ tiệm 17 Ngũ Nhạc"}
        </span>
        {props.shipperLocationUpdatedAt && (
          <span className="tabular-nums">
            Cập nhật lúc {new Date(props.shipperLocationUpdatedAt).toLocaleTimeString("vi-VN")}
          </span>
        )}
      </div>
    </div>
  );
}
