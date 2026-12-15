import { useEffect, useState } from "react";
import { Button } from "../../components/Button";
import { PortalHeader } from "../../components/admin/PortalHeader";
import { Sidebar } from "../../components/admin/Sidebar";
import { SimpleTable } from "../../components/admin/SimpleTable";
import { Stat } from "../../components/admin/Stat";
import { Table } from "../../components/admin/Table";
import { DeliveriesPanel } from "./DeliveriesPanel";
import { PaymentsPanel } from "./PaymentsPanel";
import { SettingsPanel } from "./SettingsPanel";
import { PaymentSettingsPanel } from "./PaymentSettingsPanel";
import { pickupLabel, useSettings } from "../../lib/settings";
import { apiGet, apiPatch } from "../../lib/api";
import { bookingToRow } from "../../lib/bookings";
import { useVehicles } from "../../lib/vehicles";
import { notify } from "../../lib/helpers";
import { AdminDashboard } from "./AdminDashboard";
import { Reports } from "./Reports";
import { VehicleManagement } from "./VehicleManagement";
import { LicenseVerificationPanel } from "./LicenseVerificationPanel";
import { LiveTrackingPanel } from "./LiveTrackingPanel";
import type { BookingData, CustomerData, IconName } from "../../types";

export function Admin({ onLogout }: { onLogout: () => void }) {
  const { reload: reloadCars } = useVehicles();
  const settings = useSettings();
  const [bookings, setBookings] = useState<BookingData[] | null>(null);
  const [customers, setCustomers] = useState<CustomerData[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Real bookings and customers come from the server.
  const load = () => {
    setLoadError(null);
    Promise.all([apiGet<BookingData[]>("/api/admin/bookings"), apiGet<CustomerData[]>("/api/admin/customers")])
      .then(([b, c]) => { setBookings(b); setCustomers(c); })
      .catch((error) => setLoadError(error instanceof Error ? error.message : "Could not load the admin data."));
  };
  useEffect(load, []);
  const replaceBooking = (updated: BookingData) => setBookings((current) => (current ?? []).map((b) => (b.code === updated.code ? updated : b)));
  const list = (bookings ?? []).map((b) => bookingToRow(b, pickupLabel(settings)));
  const dcount = (s: string) => String((bookings ?? []).filter((b) => b.delivery?.status === s).length);

  const [section, setSection] = useState("Dashboard");
  const [tab, setTab] = useState("All");
  const pending = list.filter((r) => r[6] === "PENDING").length;
  const setStatus = async (code: string, status: string) => {
    try {
      const updated = await apiPatch<BookingData>(`/api/admin/bookings/${code}/status`, { status });
      setBookings((current) => (current ?? []).map((b) => (b.code === updated.code ? updated : b)));
      reloadCars(); // car status is worked out from approved bookings, so refresh the cars
      notify(`${code} marked ${status.toLowerCase()}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update the booking.");
    }
  };
  const tabs = ["All", "Pending", "Approved", "Rejected", "Completed", "Cancelled"];
  const count = (t: string) => (t === "All" ? list.length : list.filter((r) => r[6] === t.toUpperCase()).length);
  const rows = tab === "All" ? list : list.filter((r) => r[6] === tab.toUpperCase());
  return <div className="portal admin"><Sidebar section={section} setSection={setSection} onLogout={onLogout} pending={pending} /><main className="portal-main">
    <PortalHeader kicker="Management portal" title={section.toUpperCase()} />
    {loadError && <div className="record-note">{loadError} <Button onClick={load}>Try again</Button></div>}
    {!loadError && bookings === null && <div className="record-note">Loading...</div>}
    {section === "Dashboard" && <AdminDashboard setSection={setSection} list={list} bookings={bookings ?? []} customerCount={customers.length} onStatus={setStatus} />}
    {section === "Vehicle Management" && <VehicleManagement />}
    {section === "Customer Management" && <><div className="management-head"><div><div className="display-sm">CUSTOMER MANAGEMENT</div><p>Registered customers and how many bookings each has made.</p></div></div><SimpleTable head={["Customer ID", "Name", "Email", "Phone", "City", "Bookings", "Status"]} rows={customers.map((c) => [c.code, c.name, c.email, c.phone, c.city, String(c.bookings), "ACTIVE"])} /></>}
    {section === "Booking Management" && <><div className="management-head"><div><div className="display-sm">BOOKING MANAGEMENT</div><p>Review and manage all rental requests.</p></div><Button onClick={() => notify("Exporting needs the backend (Phase 4).")}>Export bookings</Button></div><div className="tab-row">{tabs.map((t) => <button className={t === tab ? "active" : ""} onClick={() => setTab(t)} key={t}>{t === "All" ? t : `${t} ${count(t)}`}</button>)}</div><Table title="Rental requests" rows={rows} onStatus={setStatus} /></>}
    {section === "Delivery Management" && <DeliveriesPanel bookings={bookings ?? []} onChanged={replaceBooking} />}
    {section === "Transaction Management" && <PaymentsPanel bookings={bookings ?? []} onChanged={replaceBooking} />}
    {section === "License Verification" && <LicenseVerificationPanel />}
    {section === "Live Vehicle Tracking" && <LiveTrackingPanel />}
    {section === "Reports" && <Reports />}
    {section === "Settings" && <SettingsPanel />}
    {section === "Payment Settings" && <PaymentSettingsPanel />}
  </main></div>;
}
