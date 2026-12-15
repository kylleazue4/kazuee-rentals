import { useEffect, useState } from "react";
import { Badge } from "../../components/Badge";
import { Icon } from "../../components/Icon";
import { MapView, type MapMarker } from "../../components/MapView";
import { pickupLabel, useSettings } from "../../lib/settings";
import { apiGet } from "../../lib/api";
import type { BookingData } from "../../types";

type CustomerTracking = { available: boolean; isLive?: boolean; latitude?: number; longitude?: number; accuracy?: number | null; updatedAt?: string; status: string };

export function DeliveryStatus({ record, booking }: { record: string[]; booking: BookingData | null }) {
  const settings = useSettings();
  const [tracking, setTracking] = useState<CustomerTracking | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  useEffect(() => {
    if (!booking?.delivery || booking.delivery.status !== "IN_PROGRESS") { setTracking(null); return; }
    let active = true;
    const load = () => apiGet<CustomerTracking>(`/api/bookings/${booking.code}/tracking`)
      .then((value) => { if (active) { setTracking(value); setTrackingError(null); } })
      .catch((error) => { if (active) setTrackingError(error instanceof Error ? error.message : "Could not load live tracking."); });
    void load();
    const timer = window.setInterval(load, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [booking?.code, booking?.delivery?.status]);
  const today = new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
  const delivery = booking?.delivery ?? null;
  const markers: MapMarker[] = [{ id: "office", lng: settings.officeLng, lat: settings.officeLat, color: "#f4f2ec", title: "Our office" }];
  if (delivery) markers.push({ id: "pin", lng: delivery.longitude, lat: delivery.latitude, color: "#d6b15b", title: delivery.locationName });
  if (tracking?.available && Number.isFinite(tracking.latitude) && Number.isFinite(tracking.longitude) && !(tracking.latitude === 0 && tracking.longitude === 0)) {
    markers.push({ id: "vehicle-live", lng: tracking.longitude!, lat: tracking.latitude!, color: "#6aa9e9", title: "Your vehicle's latest GPS location" });
  }

  return <>
    <div className="delivery-summary"><div><small>Delivery ID</small><strong>KZD-{record[0].slice(4)}</strong></div><div><small>Booking ID</small><strong>{record[0]}</strong></div><div><small>Vehicle</small><strong>{record[2]}</strong></div><div><small>Request date</small><strong>{today}</strong></div><div><small>Status</small>{delivery ? <Badge>{delivery.status}</Badge> : <strong>Office pickup</strong>}</div></div>
    <div className="picker-wrap">
      <MapView markers={markers} fitKey={`${delivery ? "delivery" : "office"}-${tracking?.updatedAt ?? "none"}`} flyTo={tracking?.available && tracking.latitude && tracking.longitude ? { lng: tracking.longitude, lat: tracking.latitude, nonce: new Date(tracking.updatedAt ?? "").getTime() } : null} height={380} />
      <aside className="location-panel">
        <div className="eyebrow">{delivery ? "Delivery location" : "Pickup location"}</div>
        {delivery ? <>
          <div className="location-heading"><Icon name="location" size={24} /><div><strong>{delivery.locationName}</strong><span>{delivery.city}</span></div></div>
          <div className="distance"><Icon name="route" /><div><small>Road distance</small><strong>{delivery.distanceKm} km</strong></div></div>
          {delivery.status === "IN_PROGRESS" && <div className="demo-note">{trackingError ?? (tracking?.isLive ? `Live vehicle location · updated ${tracking.updatedAt ? new Date(tracking.updatedAt).toLocaleTimeString() : "just now"}${tracking.accuracy ? ` · GPS accuracy ±${Math.round(tracking.accuracy)} m` : ""}` : tracking?.available ? "The latest vehicle location is temporarily stale. Waiting for GPS updates…" : "Delivery is in progress. Waiting for the vehicle's first GPS location…")}</div>}
          {delivery.status === "COMPLETED" && <div className="demo-note">Your vehicle has been marked as delivered{delivery.deliveredAt ? ` on ${new Date(delivery.deliveredAt).toLocaleString()}` : ""}.</div>}
        </> : <>
          <div className="location-heading"><Icon name="location" size={24} /><div><strong>{pickupLabel(settings)}</strong><span>{settings.officeCity}</span></div></div>
          <p className="demo-note">This booking is for pickup at our office.</p>
        </>}
      </aside>
    </div>
  </>;
}
