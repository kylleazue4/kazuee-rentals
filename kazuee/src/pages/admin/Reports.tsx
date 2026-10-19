import { useEffect, useState } from "react";
import { Button } from "../../components/Button";
import { Stat } from "../../components/admin/Stat";
import { apiDownload, apiGet } from "../../lib/api";
import { addDays, notify, peso } from "../../lib/helpers";
import { useCars } from "../../lib/vehicles";
import type { IconName, ReportData } from "../../types";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Quick date ranges (the server turns the two dates into Philippine time).
function rangeFor(preset: string): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  if (preset === "lastMonth") return { from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) };
  if (preset === "last30") return { from: addDays(-29), to: addDays(0) };
  if (preset === "thisYear") return { from: iso(new Date(y, 0, 1)), to: addDays(0) };
  return { from: iso(new Date(y, m, 1)), to: addDays(0) }; // this month so far
}

const monthName = (key: string, style: "short" | "long") => new Date(`${key}-01T00:00:00`).toLocaleDateString("en-US", { month: style, year: style === "long" ? "numeric" : undefined });

export function Reports() {
  const cars = useCars();
  const [preset, setPreset] = useState("thisMonth");
  const [custom, setCustom] = useState(rangeFor("thisMonth"));
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const range = preset === "custom" ? custom : rangeFor(preset);
  const rangeOk = Boolean(range.from && range.to && range.to >= range.from);

  useEffect(() => {
    if (!rangeOk) return;
    let cancelled = false;
    setLoading(true);
    setError("");
    apiGet<ReportData>(`/api/admin/reports?from=${range.from}&to=${range.to}`)
      .then((report) => { if (!cancelled) setData(report); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the report."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [range.from, range.to, rangeOk]);

  const exportCsv = async () => {
    if (!rangeOk || exporting) return;
    setExporting(true);
    try {
      await apiDownload(`/api/admin/reports/export?from=${range.from}&to=${range.to}`, `kazuee-bookings-${range.from}-to-${range.to}.csv`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not export the report.");
    } finally {
      setExporting(false);
    }
  };

  const choosePreset = (value: string) => {
    if (value === "custom") setCustom(range); // start from the range being shown
    setPreset(value);
  };

  // Today's fleet status (the donut), from the cars.
  const count = (status: string) => cars.filter((c) => c.status === status).length;
  const pct = (status: string) => (count(status) / (cars.length || 1)) * 100;
  const a = pct("AVAILABLE"), r = pct("RESERVED"), t = pct("RENTED"), u = pct("UNAVAILABLE");
  const donut = `conic-gradient(var(--gold) 0 ${a}%, #777 ${a}% ${a + r}%, var(--red) ${a + r}% ${a + r + t}%, #333 ${a + r + t}% ${a + r + t + u}%, #1b1b1b ${a + r + t + u}%)`;

  const monthly = data?.monthly ?? [];
  const peak = Math.max(1, ...monthly.map((m) => m.count));
  const money = data?.money;
  const b = data?.bookings;

  const stats: [string, string, string][] = [
    ["Revenue received", peso(money?.revenue ?? 0), "Payments received in this period"],
    ["Outstanding", peso(money?.outstanding ?? 0), "Still owed on approved bookings (today)"],
    ["Refunded", peso(money?.refunded ?? 0), "Received in this period, later refunded"],
    ["Booking requests", String(b?.total ?? 0), "Made in this period"],
  ];
  const icons: IconName[] = ["chart", "clock", "x", "calendar"];

  const rows: [string, number][] = b ? [
    ["Pending", b.byStatus.PENDING], ["Approved", b.byStatus.APPROVED], ["Rejected", b.byStatus.REJECTED], ["Cancelled", b.byStatus.CANCELLED], ["Completed", b.byStatus.COMPLETED],
    ["Pickup", b.fulfillment.PICKUP], ["Delivery", b.fulfillment.DELIVERY],
    ["Paid in full (approved & completed)", b.paymentStatus.PAID], ["Partly paid", b.paymentStatus.PARTIAL], ["Unpaid", b.paymentStatus.UNPAID],
  ] : [];

  return <>
    <div className="management-head"><div><div className="display-sm">REPORTS & MONITORING</div><p>Real figures from your bookings and payments. Revenue is counted on the day a payment is received.</p></div>
      <div className="report-actions">
        <select className="report-select" aria-label="Date range" value={preset} onChange={(e) => choosePreset(e.target.value)}>
          <option value="thisMonth">This month so far</option><option value="lastMonth">Last month</option><option value="last30">Last 30 days</option><option value="thisYear">This year so far</option><option value="custom">Custom dates</option>
        </select>
        {preset === "custom" && <>
          <input className="report-select" type="date" aria-label="From" value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          <input className="report-select" type="date" aria-label="To" value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
        </>}
        <Button onClick={exportCsv} disabled={!rangeOk || exporting}>{exporting ? "Exporting..." : "Export report"}</Button>
      </div>
    </div>

    {error && <div className="record-note">{error}</div>}
    {!rangeOk && <div className="record-note">Please choose a valid date range (the end date must not be before the start date).</div>}
    {loading && rangeOk && !error && <div className="record-note">Loading...</div>}

    <div className="stats compact">{stats.map((x, i) => <Stat key={x[0]} label={x[0]} value={x[1]} note={x[2]} icon={icons[i]} />)}</div>

    <div className="report-grid">
      <section className="chart-card wide"><div><div className="eyebrow">Booking requests, last 12 months</div><strong>{monthly.reduce((sum, m) => sum + m.count, 0)} <small>in total</small></strong></div>
        <div className="bar-chart">{monthly.map((m) => <div key={m.month} title={`${monthName(m.month, "long")}: ${m.count} ${m.count === 1 ? "request" : "requests"}`}><span style={{ height: `${(m.count / peak) * 100}%`, minHeight: m.count === 0 ? 2 : undefined, opacity: m.count === 0 ? 0.35 : 1 }} /><small>{monthName(m.month, "short")}</small></div>)}</div>
      </section>
      <section className="chart-card"><div className="eyebrow">Fleet availability today</div><div className="donut" style={{ background: donut }}><div><strong>{Math.round(a)}%</strong><span>Available</span></div></div>
        <div className="legend"><span><i className="gold" />Available {count("AVAILABLE")}</span><span><i />Reserved {count("RESERVED")}</span><span><i className="red" />Rented {count("RENTED")}</span><span><i className="gray" />Unavailable {count("UNAVAILABLE")}</span></div>
      </section>
    </div>

    <section className="table-card"><div className="table-title"><div className="display-sm">BOOKINGS IN THIS PERIOD</div></div><div className="table-scroll"><table>
      <thead><tr><th>Measure</th><th>Bookings</th></tr></thead>
      <tbody>{rows.map(([label, value]) => <tr key={label}><td><strong>{label}</strong></td><td>{value}</td></tr>)}</tbody>
    </table></div></section>

    <section className="table-card"><div className="table-title"><div className="display-sm">MOST RENTED CARS</div></div><div className="table-scroll"><table>
      <thead><tr>{["Rank", "Vehicle", "Bookings", "Days rented"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{(data?.topVehicles ?? []).map((v, i) => <tr key={v.code}><td><strong>{i + 1}</strong></td><td>{v.name} <small>({v.code})</small></td><td>{v.bookings}</td><td>{v.days}</td></tr>)}</tbody>
    </table></div>{data && data.topVehicles.length === 0 && <div className="record-note">No approved or completed bookings were requested in this period.</div>}</section>
  </>;
}
