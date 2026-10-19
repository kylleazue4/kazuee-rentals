import { Badge } from "../../components/Badge";
import { Stat } from "../../components/admin/Stat";
import { MapView, type MapMarker } from "../../components/MapView";
import { apiPatch } from "../../lib/api";
import { fmtRange, notify } from "../../lib/helpers";
import { useSettings } from "../../lib/settings";
import type { BookingData, IconName } from "../../types";

const NEXT: Record<string, { status: string; label: string }> = {
  PENDING: { status: "CONFIRMED", label: "Confirm" },
  CONFIRMED: { status: "IN_PROGRESS", label: "Start delivery" },
  IN_PROGRESS: { status: "COMPLETED", label: "Mark delivered" },
};
const PIN_COLOR: Record<string, string> = { PENDING: "#d6b15b", CONFIRMED: "#73c28d", IN_PROGRESS: "#6aa9e9" };

export function DeliveriesPanel({ bookings, onChanged }: { bookings: BookingData[]; onChanged: (b: BookingData) => void }) {
  const settings = useSettings();
  // Bookings that were rejected or cancelled have no delivery to manage.
  const rows = bookings.filter((b) => b.delivery && b.status !== "REJECTED" && b.status !== "CANCELLED");
  const active = rows.filter((b) => b.delivery && b.delivery.status !== "COMPLETED");
  const count = (s: string) => String(rows.filter((b) => b.delivery?.status === s).length);

  const markers: MapMarker[] = [{ id: "office", lng: settings.officeLng, lat: settings.officeLat, color: "#f4f2ec", title: "Our office" }];
  for (const b of active) {
    markers.push({ id: b.code, lng: b.delivery!.longitude, lat: b.delivery!.latitude, color: PIN_COLOR[b.delivery!.status] ?? "#d6b15b", title: `${b.code} · ${b.customerName} · ${b.delivery!.locationName}` });
  }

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
    <div className="management-head"><div><div className="display-sm">DELIVERY MANAGEMENT</div><p>Delivery locations across Negros. Gold = pending, green = confirmed, blue = on the way. The white pin is your office.</p></div></div>
    <div className="stats compact">{stats.map((x, i) => <Stat key={x[0]} label={x[0]} value={x[1]} note={x[2]} icon={icons[i]} />)}</div>
    <MapView markers={markers} fitKey={`d${active.length}`} height={420} />
    <section className="table-card"><div className="table-title"><div className="display-sm">DELIVERIES</div></div><div className="table-scroll"><table>
      <thead><tr>{["Booking ID", "Customer", "Vehicle", "Dates", "Location", "Distance", "Status", "Action"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{rows.map((b) => { const d = b.delivery!; const next = NEXT[d.status]; const approved = b.status === "APPROVED" || b.status === "COMPLETED"; return <tr key={b.code}>
        <td><strong>{b.code}</strong></td><td>{b.customerName}</td><td>{b.vehicle.brand} {b.vehicle.model}</td><td>{fmtRange(b.startDate, b.endDate)}</td>
        <td>{d.locationName}</td><td>{d.distanceKm} km</td><td><Badge>{d.status}</Badge></td>
        <td>{next ? (approved ? <button className="row-action" onClick={() => advance(b)}>{next.label}</button> : <small>Approve the booking first</small>) : "—"}</td>
      </tr>; })}</tbody>
    </table></div>{rows.length === 0 && <div className="record-note">No deliveries yet. They appear here when a customer requests delivery.</div>}</section>
  </>;
}
