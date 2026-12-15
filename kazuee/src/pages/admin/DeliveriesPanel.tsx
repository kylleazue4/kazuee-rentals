import { useEffect, useState } from "react";
import { Badge } from "../../components/Badge";
import { Stat } from "../../components/admin/Stat";
import { MapView, type MapMarker } from "../../components/MapView";
import { apiGet, apiPatch } from "../../lib/api";
import { fmtRange, notify } from "../../lib/helpers";
import { useSettings } from "../../lib/settings";
import type { BookingData, IconName } from "../../types";

const NEXT: Record<string, { status: string; label: string }> = {
  PENDING: { status: "CONFIRMED", label: "Confirm" },
  CONFIRMED: { status: "IN_PROGRESS", label: "Start delivery" },
  IN_PROGRESS: { status: "COMPLETED", label: "Mark delivered" },
};
type AdminTracking = { vehicleId: string; latitude: number; longitude: number; updatedAt: string; isTracking: boolean; vehicle: { code: string; name: string } } | null;

const PIN_COLOR: Record<string, string> = { PENDING: "#d6b15b", CONFIRMED: "#73c28d", IN_PROGRESS: "#6aa9e9" };

export function DeliveriesPanel({ bookings, onChanged }: { bookings: BookingData[]; onChanged: (b: BookingData) => void }) {
  const settings = useSettings();
  const [live, setLive] = useState<AdminTracking>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const load = () => apiGet<AdminTracking>("/api/admin/tracking").then((value) => { if (active) setLive(value); }).catch(() => { if (active) setLive(null); });
    void load(); const timer = window.setInterval(load, 4000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  // Bookings that were rejected or cancelled have no delivery to manage.
  const rows = bookings.filter((b) => b.delivery && b.status !== "REJECTED" && b.status !== "CANCELLED");
  const active = rows.filter((b) => b.delivery && b.delivery.status !== "COMPLETED");
  const count = (s: string) => String(rows.filter((b) => b.delivery?.status === s).length);

  const markers: MapMarker[] = [{ id: "office", lng: settings.officeLng, lat: settings.officeLat, color: "#f4f2ec", title: "Our office" }];
  for (const b of active) {
    markers.push({ id: b.code, lng: b.delivery!.longitude, lat: b.delivery!.latitude, color: PIN_COLOR[b.delivery!.status] ?? "#d6b15b", title: `${b.code} · ${b.customerName} · ${b.delivery!.locationName}` });
  }
  const liveBooking = live && active.find((b) => b.vehicle.id === live.vehicleId && b.delivery?.status === "IN_PROGRESS");
  const liveFresh = live ? Date.now() - new Date(live.updatedAt).getTime() < 30000 : false;
  if (live && liveFresh && liveBooking) markers.push({ id: "live-vehicle", lng: live.longitude, lat: live.latitude, color: "#6aa9e9", title: `LIVE · ${live.vehicle.name} · ${liveBooking.code}` });

  const advance = async (b: BookingData) => {
    const next = b.delivery ? NEXT[b.delivery.status] : undefined;
    if (!next) return;
    try {
      onChanged(await apiPatch<BookingData>(`/api/admin/bookings/${b.code}/delivery`, { status: next.status }));
      notify(`${b.code}: delivery ${next.status.toLowerCase().replace("_", " ")}.`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not update the delivery.");
    }
  };

  const stats: [string, string, string][] = [["Pending", count("PENDING"), "Needs review"], ["Confirmed", count("CONFIRMED"), "Scheduled"], ["In progress", count("IN_PROGRESS"), "On delivery"], ["Completed", count("COMPLETED"), "Delivered"]];
  const icons: IconName[] = ["clock", "check", "route", "shield"];

  return <>
    <div className="management-head"><div><div className="display-sm">DELIVERY MANAGEMENT</div><p>Delivery locations across Negros. Gold = pending, green = confirmed, blue = on the way. A blue vehicle pin shows the selected phone GPS for its active delivery.</p></div></div>
    <div className="stats compact">{stats.map((x, i) => <Stat key={x[0]} label={x[0]} value={x[1]} note={x[2]} icon={icons[i]} />)}</div>
    <MapView markers={markers} fitKey={`d${active.length}`} height={420} />
    <section className="table-card"><div className="table-title"><div className="display-sm">DELIVERIES</div></div><div className="table-scroll"><table>
      <thead><tr>{["Booking ID", "Customer", "Vehicle", "Dates", "Location", "Distance", "Status", "Action"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{rows.map((b) => { const d = b.delivery!; const next = NEXT[d.status]; const approved = b.status === "APPROVED" || b.status === "COMPLETED"; return <tr key={b.code}>
        <td><strong>{b.code}</strong></td><td>{b.customerName}<br/><small>{b.customerPhone || "No phone"}</small></td><td>{b.vehicle.brand} {b.vehicle.model}</td><td>{fmtRange(b.startDate, b.endDate)}</td>
        <td>{d.locationName}<br/><small>{d.city}</small></td><td>{d.distanceKm} km</td><td><Badge>{d.status}</Badge>{d.deliveredAt && <small>Delivered {new Date(d.deliveredAt).toLocaleString()}</small>}</td>
        <td><button className="row-action" onClick={() => setExpanded(expanded === b.code ? null : b.code)}>{expanded === b.code ? "Hide details" : "View details"}</button>{next ? (approved ? <button className="row-action" onClick={() => advance(b)}>{next.label}</button> : <small>Approve the booking first</small>) : ""}</td>
      </tr>; })}</tbody>
    </table></div>
    {expanded && (() => { const b = rows.find((item) => item.code === expanded); if (!b || !b.delivery) return null; return <div className="record-note"><strong>DELIVERY DETAILS · {b.code}</strong><p>Customer: {b.customerName}</p><p>Email: {b.customerEmail || "Not provided"}</p><p>Phone: {b.customerPhone || "Not provided"}</p><p>Address: {b.customerAddress || "Not provided"} · {b.customerCity || b.delivery.city}</p><p>Vehicle: {b.vehicle.brand} {b.vehicle.model}</p><p>Delivery destination: {b.delivery.locationName}, {b.delivery.city}</p><p>Schedule: {fmtRange(b.startDate, b.endDate)}</p><p>Delivery fee: ₱{b.deliveryFee.toLocaleString("en-PH", { minimumFractionDigits: 2 })}</p>{liveBooking?.code === b.code && live && liveFresh && <p>Live GPS: {live.latitude.toFixed(6)}, {live.longitude.toFixed(6)} · updated {new Date(live.updatedAt).toLocaleTimeString()}</p>}</div>; })()}
    {rows.length === 0 && <div className="record-note">No deliveries yet. They appear here when a customer requests delivery.</div>}</section>
  </>;
}
