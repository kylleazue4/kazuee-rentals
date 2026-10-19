import { Icon } from "../../components/Icon";
import { Stat } from "../../components/admin/Stat";
import { Table } from "../../components/admin/Table";
import { useCars } from "../../lib/vehicles";
import { timeAgo } from "../../lib/helpers";
import type { BookingData, IconName } from "../../types";

export function AdminDashboard({ setSection, list, bookings, customerCount, onStatus }: { setSection: (x: string) => void; list: string[][]; bookings: BookingData[]; customerCount: number; onStatus: (id: string, status: string) => void }) {
  const cars = useCars();
  const n = (status: string) => String(cars.filter((c) => c.status === status).length);
  const pendingRows = list.filter((r) => r[6] === "PENDING");
  const pendingDeliveries = pendingRows.filter((r) => r[8] === "DELIVERY").length;
  const titles: Record<string, string> = { PENDING: "New booking request", APPROVED: "Booking approved", REJECTED: "Booking rejected", CANCELLED: "Booking cancelled", COMPLETED: "Rental completed" };
  const activity = [...bookings].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4).map((b) => [titles[b.status] ?? "Booking update", `${b.customerName} · ${b.vehicle.brand} ${b.vehicle.model}`, timeAgo(b.updatedAt)]);
  const stats = [["Total vehicles", String(cars.length), "Premium fleet"], ["Available", n("AVAILABLE"), "Ready to rent"], ["Reserved", n("RESERVED"), "Upcoming"], ["Rented", n("RENTED"), "Currently active"], ["Pending bookings", String(pendingRows.length), "Needs action"], ["Pending deliveries", String(pendingDeliveries), "Needs confirmation"], ["Total customers", String(customerCount), "Registered"]];
  return <><div className="stats">{stats.map((x, i) => <Stat key={x[0]} label={x[0]} value={x[1]} note={x[2]} icon={["car", "check", "calendar", "route", "clock", "location", "users"][i] as IconName} />)}</div><div className="dashboard-grid"><Table title="Pending requests" rows={pendingRows.slice(0, 3)} onStatus={onStatus} onViewAll={() => setSection("Booking Management")} /><aside className="activity"><div className="display-sm">LIVE ACTIVITY</div>{activity.map((x, i) => <div key={i}><span /><p><strong>{x[0]}</strong><small>{x[1]}</small></p><time>{x[2]}</time></div>)}</aside></div><button className="admin-map-cta" onClick={() => setSection("Delivery Management")}><div><div className="eyebrow">Geospatial overview</div><strong>VIEW ACTIVE DELIVERY REQUESTS</strong><span>{pendingDeliveries} pending {pendingDeliveries === 1 ? "location" : "locations"} across Negros Occidental</span></div><Icon name="arrow" size={26} /></button></>;
}
