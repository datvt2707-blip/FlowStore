"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CalendarClock,
  CheckCircle2,
  Flower2,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AuditLogRecord, OrderRecord } from "@/db/store";
import { formatVnd } from "@/lib/data";
import type { AdminMetrics, AdminTab } from "./admin-types";
import { ORDER_STATUS_LABELS } from "./admin-types";

export function AdminDashboardOverview({
  metrics,
  orders,
  auditLogs,
  chartMounted,
  onNavigateTab,
}: {
  metrics: AdminMetrics;
  orders: OrderRecord[];
  auditLogs: AuditLogRecord[];
  chartMounted: boolean;
  onNavigateTab: (tab: AdminTab) => void;
}) {
  const [granularity, setGranularity] = useState<"7d" | "30d" | "month" | "year">("7d");

  const activeSeries =
    granularity === "7d"
      ? metrics.revenue7d
      : granularity === "30d"
        ? metrics.revenue30d
        : granularity === "month"
          ? metrics.revenueMonthly
          : metrics.revenueYearly;

  const granularityLabel =
    granularity === "7d"
      ? "7 ngày gần nhất"
      : granularity === "30d"
        ? "30 ngày gần nhất"
        : granularity === "month"
          ? "6 tháng gần nhất"
          : "Theo năm";

  return (
    <div className="space-y-6">
      {/* KPI Row 1: Core Business Metrics (Strict rounded-none) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#24402f]/70">
            <span>Tổng Doanh Thu</span>
            <TrendingUp size={15} className="text-[#a9873f]" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-[#24402f] tabular-nums">
            {formatVnd(metrics.kpis.totalRevenue)}
          </p>
          <p className="mt-1 text-[11px] text-[#24402f]/70">
            Hôm nay: {formatVnd(metrics.kpis.todayRevenue)}
          </p>
        </div>

        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#24402f]/70">
            <span>Lợi Nhuận Ròng</span>
            <Banknote size={15} className="text-[#24402f]" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-[#24402f] tabular-nums">
            {formatVnd(metrics.kpis.netProfit)}
          </p>
          <p className="mt-1 text-[11px] text-[#8f2f29]">
            Hao hụt hoa: -{formatVnd(metrics.kpis.totalSpoilageLoss)}
          </p>
        </div>

        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#24402f]/70">
            <span>Tổng Đơn Hàng</span>
            <ShoppingCart size={15} className="text-[#24402f]" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-[#24402f] tabular-nums">
            {metrics.kpis.totalOrders}
          </p>
          <p className="mt-1 text-[11px] text-[#a9873f]">
            {metrics.kpis.pendingOrdersCount} đơn chờ xử lý
          </p>
        </div>

        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#24402f]/70">
            <span>Khách Hàng</span>
            <Users size={15} className="text-[#24402f]" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-[#24402f] tabular-nums">
            {metrics.kpis.totalCustomers}
          </p>
          <p className="mt-1 text-[11px] text-[#24402f]/75">
            +{metrics.kpis.newCustomersToday} khách mới hôm nay
          </p>
        </div>

        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-4 rounded-none">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#24402f]/70">
            <span>Sản Phẩm & Tồn Kho</span>
            <Flower2 size={15} className="text-[#a9873f]" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-[#24402f] tabular-nums">
            {metrics.kpis.totalProducts}
          </p>
          <p className="mt-1 text-[11px] text-[#8f2f29]">
            {metrics.kpis.lowStockCount} sắp hết · {metrics.kpis.outOfStockCount} hết hàng
          </p>
        </div>

        <div className="border border-[#8f2f29]/45 bg-[#ede4d0] p-4 rounded-none">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#8f2f29]">
            <span>Lô Hoa Sắp Héo</span>
            <AlertTriangle size={15} className="text-[#8f2f29]" />
          </div>
          <p className="mt-2 font-display text-2xl font-semibold text-[#8f2f29] tabular-nums">
            {metrics.kpis.expiringBatchesCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab("inventory")}
            className="mt-1 text-[11px] font-medium underline underline-offset-4 hover:text-[#24402f]"
          >
            Kiểm tra kho lạnh →
          </button>
        </div>
      </div>

      {/* Charts Row: Revenue Time-Series (Ngày/Tháng/Năm) + Status Donut (ONLY circular exception) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 lg:col-span-8 rounded-none">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[#24402f]">
                Biểu Đồ Doanh Thu & Lợi Nhuận ({granularityLabel})
              </h2>
              <p className="text-xs text-[#24402f]/70">
                Tổng vốn nhập lô hoa: {formatVnd(metrics.kpis.totalImportCost)} · Giá vốn đã xuất:{" "}
                {formatVnd(metrics.kpis.totalCogs)}
              </p>
            </div>
            <div className="flex border border-[#24402f]/30 text-xs rounded-none">
              {(
                [
                  ["7d", "7 ngày"],
                  ["30d", "30 ngày"],
                  ["month", "Tháng"],
                  ["year", "Năm"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGranularity(key)}
                  className={`px-3 py-1.5 transition rounded-none ${
                    granularity === key ? "bg-[#24402f] text-[#ede4d0]" : "hover:bg-[#24402f]/10"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            {chartMounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={activeSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#a9873f" strokeOpacity={0.25} />
                  <XAxis dataKey="label" tick={{ fill: "#24402f", fontSize: 11 }} />
                  <YAxis
                    tick={{ fill: "#24402f", fontSize: 11 }}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value) => formatVnd(Number(value))}
                    contentStyle={{
                      backgroundColor: "#ede4d0",
                      borderColor: "#a9873f",
                      borderRadius: 0,
                      color: "#24402f",
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    name="Doanh thu"
                    stroke="#24402f"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#a9873f" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="profit"
                    name="Lợi nhuận ước tính"
                    stroke="#a9873f"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center text-xs text-[#24402f]/60">
                Đang tải biểu đồ...
              </div>
            )}
          </div>
        </div>

        {/* Status Donut Chart (Circular explicitly approved in spec) */}
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-6 lg:col-span-4 rounded-none">
          <h2 className="font-display text-2xl text-[#24402f]">Tỷ Lệ Trạng Thái Đơn Hàng</h2>
          <div className="h-56 w-full">
            {chartMounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.statusBreakdown}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {metrics.statusBreakdown.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : null}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {metrics.statusBreakdown.map((item) => (
              <div key={item.name} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0" style={{ backgroundColor: item.color }} />
                <span className="truncate text-[#24402f]/80">{item.name}</span>
                <strong className="ml-auto tabular-nums">{item.value}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Order Volume Chart + Operational Cards */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 lg:col-span-5 rounded-none">
          <h3 className="font-display text-xl text-[#24402f]">
            Số Lượng Đơn Theo Kỳ ({granularityLabel})
          </h3>
          <div className="mt-3 h-48 w-full">
            {chartMounted && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activeSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#a9873f" strokeOpacity={0.2} />
                  <XAxis dataKey="label" tick={{ fill: "#24402f", fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fill: "#24402f", fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ede4d0",
                      borderColor: "#a9873f",
                      borderRadius: 0,
                      color: "#24402f",
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="orders" name="Số đơn" fill="#24402f" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
          <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#24402f]">
              <CheckCircle2 size={15} className="text-[#24402f]" /> Tỷ Lệ Giao Thành Công
            </p>
            <p className="mt-3 font-display text-4xl font-semibold text-[#24402f] tabular-nums">
              {metrics.onTimeRate}%
            </p>
            <div className="mt-3 space-y-1 text-xs">
              <p className="flex justify-between">
                <span>Đã giao hoàn tất:</span>
                <strong className="tabular-nums">{metrics.completedCount} đơn</strong>
              </p>
              <p className="flex justify-between text-[#8f2f29]">
                <span>Đã hủy / hoàn:</span>
                <strong className="tabular-nums">{metrics.cancelledCount} đơn</strong>
              </p>
              <p className="flex justify-between pt-1 border-t border-[#a9873f]/25">
                <span>Giá trị đơn TB (AOV):</span>
                <strong className="tabular-nums">{formatVnd(metrics.aov)}</strong>
              </p>
            </div>
          </div>

          <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8f2f29]">
              <CalendarClock size={15} /> Việc Cần Xử Lý Ngay
            </p>
            <div className="mt-3 space-y-2 text-xs">
              <button
                type="button"
                onClick={() => onNavigateTab("orders")}
                className="flex w-full items-center justify-between border border-[#a9873f]/40 bg-[#e3d8c1] px-3 py-2 text-left hover:border-[#24402f] rounded-none"
              >
                <span>Đơn hoa chờ cắm / duyệt</span>
                <strong className="text-[#8f2f29] tabular-nums">
                  {metrics.urgentActions.pendingOrders}
                </strong>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab("inventory")}
                className="flex w-full items-center justify-between border border-[#a9873f]/40 bg-[#e3d8c1] px-3 py-2 text-left hover:border-[#24402f] rounded-none"
              >
                <span>Lô hoa sắp hết hạn (&lt;24h)</span>
                <strong className="text-[#8f2f29] tabular-nums">
                  {metrics.urgentActions.expiringBatches}
                </strong>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab("custom_requests")}
                className="flex w-full items-center justify-between border border-[#a9873f]/40 bg-[#e3d8c1] px-3 py-2 text-left hover:border-[#24402f] rounded-none"
              >
                <span>Đặt riêng & Liên hệ mới</span>
                <strong className="tabular-nums">
                  {metrics.kpis.openCustomRequestsCount + metrics.kpis.unreadContactsCount}
                </strong>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab("reviews")}
                className="flex w-full items-center justify-between border border-[#a9873f]/40 bg-[#e3d8c1] px-3 py-2 text-left hover:border-[#24402f] rounded-none"
              >
                <span>Đánh giá chờ duyệt</span>
                <strong className="tabular-nums">{metrics.urgentActions.pendingReviews}</strong>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Top 10 Bestsellers + Recent Orders & Recent Audit Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 lg:col-span-6 rounded-none">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-2xl text-[#24402f]">Top 10 Sản Phẩm Bán Chạy</h3>
            <span className="text-[11px] uppercase tracking-wider text-[#a9873f]">
              Hiệu suất kinh doanh
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#24402f]/20 text-[10px] uppercase text-[#24402f]/65">
                <tr>
                  <th className="py-2">#</th>
                  <th className="py-2">Mẫu hoa</th>
                  <th className="py-2 text-right">Đã bán</th>
                  <th className="py-2 text-right">Tồn</th>
                  <th className="py-2 text-right">Doanh thu ước tính</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#a9873f]/20">
                {metrics.topBestsellers.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="py-2 font-medium tabular-nums">{idx + 1}</td>
                    <td className="py-2 font-medium">{item.name}</td>
                    <td className="py-2 text-right tabular-nums">{item.soldCount}</td>
                    <td className="py-2 text-right tabular-nums">{item.stock}</td>
                    <td className="py-2 text-right font-medium tabular-nums">
                      {formatVnd(item.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-6">
          <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-2xl text-[#24402f]">Đơn Hàng Mới Nhất</h3>
              <button
                type="button"
                onClick={() => onNavigateTab("orders")}
                className="text-xs underline"
              >
                Xem tất cả →
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {orders.slice(0, 4).map((o) => (
                <div
                  key={o.id}
                  className="flex items-center justify-between border border-[#a9873f]/30 bg-[#f6f1e4] px-3 py-2 rounded-none"
                >
                  <div>
                    <p className="font-semibold">
                      {o.orderCode} · {o.customerName}
                    </p>
                    <p className="text-[11px] text-[#24402f]/70">
                      {o.deliveryDate} ({o.deliverySlot})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium tabular-nums">{formatVnd(o.totalAmount)}</p>
                    <span className="text-[10px] uppercase tracking-wider text-[#a9873f]">
                      {ORDER_STATUS_LABELS[o.status] || o.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[#a9873f]/40 bg-[#ede4d0] p-5 rounded-none">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-2xl text-[#24402f]">Hoạt Động Hệ Thống Gần Đây</h3>
              <Package size={15} className="text-[#a9873f]" />
            </div>
            <div className="space-y-2 text-xs">
              {auditLogs.slice(0, 4).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between border-b border-[#a9873f]/20 pb-2 last:border-b-0"
                >
                  <div>
                    <p className="font-medium text-[#24402f]">
                      [{log.module.toUpperCase()}] {log.action}
                    </p>
                    <p className="text-[11px] text-[#24402f]/70">
                      {log.actorName} ({log.actorRole}) · ID: {log.targetId || "—"}
                    </p>
                  </div>
                  <span className="text-[10px] text-[#24402f]/60 tabular-nums">
                    {new Date(log.createdAt).toLocaleTimeString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
