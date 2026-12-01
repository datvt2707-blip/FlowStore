"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ExternalLink, MapPin, Navigation, Store } from "lucide-react";

export type LeafletRouteMapProps = {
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
  authFallback?: boolean;
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function LeafletRouteMap({
  status,
  deliveryAddress,
  shipperName,
  shipperLat,
  shipperLng,
  shipperLocationUpdatedAt,
  originLat,
  originLng,
  originAddress,
  authFallback = false,
}: LeafletRouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const originMarkerRef = useRef<L.Marker | null>(null);
  const shipperMarkerRef = useRef<L.Marker | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);

  const hasGps =
    typeof shipperLat === "number" &&
    typeof shipperLng === "number" &&
    Number.isFinite(shipperLat) &&
    Number.isFinite(shipperLng);

  const externalMapHref = hasGps
    ? `https://www.google.com/maps/search/?api=1&query=${shipperLat},${shipperLng}`
    : `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originAddress)}&destination=${encodeURIComponent(deliveryAddress)}`;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [originLat, originLng],
      zoom: 14,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      originMarkerRef.current = null;
      shipperMarkerRef.current = null;
      routeLineRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, [originLat, originLng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const originIcon = L.divIcon({
      className: "",
      iconSize: [148, 34],
      iconAnchor: [74, 34],
      html: `<div style="display:flex;flex-direction:column;align-items:center;">
        <div style="border:2px solid #a9873f;background:#24402f;color:#ede4d0;padding:3px 8px;font-size:10px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.28);">
          Tiệm 17 Ngũ Nhạc
        </div>
        <div style="width:8px;height:8px;background:#24402f;border-right:2px solid #a9873f;border-bottom:2px solid #a9873f;transform:rotate(45deg);margin-top:-5px;"></div>
      </div>`,
    });

    if (!originMarkerRef.current) {
      originMarkerRef.current = L.marker([originLat, originLng], { icon: originIcon })
        .addTo(map)
        .bindPopup(
          `<div style="font-size:12px;color:#24402f;"><strong>Hương Ly · Tiệm Hoa Phố Cổ</strong><br/>${escapeHtml(originAddress)}</div>`,
        );
    } else {
      originMarkerRef.current.setLatLng([originLat, originLng]);
    }

    if (hasGps && shipperLat !== null && shipperLng !== null) {
      const shipperIcon = L.divIcon({
        className: "",
        iconSize: [124, 34],
        iconAnchor: [62, 34],
        html: `<div style="display:flex;flex-direction:column;align-items:center;">
          <div style="border:2px solid #ede4d0;background:#a9873f;color:#182c20;padding:3px 8px;font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,0.3);">
            Shipper · GPS
          </div>
          <div style="width:8px;height:8px;background:#a9873f;border-right:2px solid #ede4d0;border-bottom:2px solid #ede4d0;transform:rotate(45deg);margin-top:-5px;"></div>
        </div>`,
      });

      const popupText = `<div style="font-size:12px;color:#24402f;">
        <strong>${escapeHtml(shipperName || "Shipper Hương Ly")}</strong><br/>
        <span style="font-family:monospace;font-size:11px;">${shipperLat.toFixed(5)}, ${shipperLng.toFixed(5)}</span>
        ${
          shipperLocationUpdatedAt
            ? `<br/><span style="font-size:10px;opacity:0.75;">Cập nhật: ${new Date(shipperLocationUpdatedAt).toLocaleTimeString("vi-VN")}</span>`
            : ""
        }
      </div>`;

      if (!shipperMarkerRef.current) {
        shipperMarkerRef.current = L.marker([shipperLat, shipperLng], { icon: shipperIcon })
          .addTo(map)
          .bindPopup(popupText)
          .openPopup();
      } else {
        shipperMarkerRef.current.setLatLng([shipperLat, shipperLng]).setPopupContent(popupText);
      }

      const routePoints: L.LatLngExpression[] = [
        [originLat, originLng],
        [shipperLat, shipperLng],
      ];
      if (!routeLineRef.current) {
        routeLineRef.current = L.polyline(routePoints, {
          color: "#24402f",
          weight: 3,
          dashArray: "6 6",
          opacity: 0.85,
        }).addTo(map);
      } else {
        routeLineRef.current.setLatLngs(routePoints);
      }

      map.fitBounds(L.latLngBounds(routePoints), { padding: [52, 52], maxZoom: 15 });
    } else {
      if (shipperMarkerRef.current) {
        shipperMarkerRef.current.remove();
        shipperMarkerRef.current = null;
      }
      if (routeLineRef.current) {
        routeLineRef.current.remove();
        routeLineRef.current = null;
      }
      map.setView([originLat, originLng], 15);
    }
  }, [
    hasGps,
    originAddress,
    originLat,
    originLng,
    shipperLat,
    shipperLng,
    shipperLocationUpdatedAt,
    shipperName,
  ]);

  return (
    <div className="border border-[#a9873f]/50 bg-[#f6f1e4] p-4 text-[#24402f] rounded-none">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#a9873f]/30 pb-2.5">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
          <Navigation size={14} className="text-[#a9873f]" />
          Bản đồ giao hoa đường phố (OpenStreetMap)
        </p>
        <a
          href={externalMapHref}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 border border-[#24402f] bg-[#24402f] px-2.5 py-1 text-[11px] font-medium text-[#ede4d0] transition hover:bg-[#1a3023] rounded-none"
        >
          Mở trên Google Maps <ExternalLink size={11} />
        </a>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 border border-[#24402f] bg-[#24402f] px-2 py-1 text-[#ede4d0] rounded-none">
          <Store size={12} className="text-[#a9873f]" />
          17 Ngũ Nhạc (Xuất phát)
        </span>
        <span className="inline-flex max-w-full items-center gap-1 truncate border border-[#a9873f] bg-[#ede4d0] px-2 py-1 font-medium text-[#24402f] rounded-none sm:max-w-[60%]">
          <MapPin size={12} className="shrink-0 text-[#8f2f29]" />
          <span className="truncate">{deliveryAddress}</span>
        </span>
      </div>

      <div
        ref={containerRef}
        className="relative z-0 mt-2.5 h-[290px] w-full overflow-hidden border border-[#a9873f]/45 bg-[#e3d8c1] rounded-none [&_.leaflet-control-attribution]:text-[10px]"
      />

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#a9873f]/30 pt-2 text-[11px] text-[#24402f]/80">
        <span>
          Shipper: <strong>{shipperName || "Đang điều phối nội bộ"}</strong> ·{" "}
          {status === "delivered"
            ? "Đã giao tận tay"
            : status === "shipping"
              ? "Đang di chuyển"
              : "Chuẩn bị tại tiệm"}
        </span>
        {hasGps && shipperLat !== null && shipperLng !== null ? (
          <span className="font-mono text-[10px] tabular-nums">
            GPS: {shipperLat.toFixed(5)}, {shipperLng.toFixed(5)}
            {shipperLocationUpdatedAt
              ? ` · ${new Date(shipperLocationUpdatedAt).toLocaleTimeString("vi-VN")}`
              : ""}
          </span>
        ) : (
          <span className="text-[10px] italic">
            {authFallback
              ? "Khóa Google Maps chưa hợp lệ — đã tự chuyển sang OpenStreetMap."
              : "Đang hiển thị vị trí xuất phát tại 17 Ngũ Nhạc; ghim Shipper tự cập nhật khi xuất phát."}
          </span>
        )}
      </div>
    </div>
  );
}
