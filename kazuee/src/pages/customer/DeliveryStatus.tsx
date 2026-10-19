import { Badge } from "../../components/Badge";
import { Icon } from "../../components/Icon";
import { MapView, type MapMarker } from "../../components/MapView";
import { pickupLabel, useSettings } from "../../lib/settings";
import type { BookingData } from "../../types";

export function DeliveryStatus({ record, booking }: { record: string[]; booking: BookingData | null }) {
  const settings = useSettings();
  const today = new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
  const delivery = booking?.delivery ?? null;
  const markers: MapMarker[] = [{ id: "office", lng: settings.officeLng, lat: settings.officeLat, color: "#f4f2ec", title: "Our office" }];
  if (delivery) markers.push({ id: "pin", lng: delivery.longitude, lat: delivery.latitude, color: "#d6b15b", title: delivery.locationName });

  return <>
    <div className="delivery-summary"><div><small>Delivery ID</small><strong>KZD-{record[0].slice(4)}</strong></div><div><small>Booking ID</small><strong>{record[0]}</strong></div><div><small>Vehicle</small><strong>{record[2]}</strong></div><div><small>Request date</small><strong>{today}</strong></div><div><small>Status</small>{delivery ? <Badge>{delivery.status}</Badge> : <strong>Office pickup</strong>}</div></div>
    <div className="picker-wrap">
      <MapView markers={markers} fitKey={delivery ? "both" : "office"} height={380} />
      <aside className="location-panel">
        <div className="eyebrow">{delivery ? "Delivery location" : "Pickup location"}</div>
        {delivery ? <>
          <div className="location-heading"><Icon name="location" size={24} /><div><strong>{delivery.locationName}</strong><span>{delivery.city}</span></div></div>
          <div className="distance"><Icon name="route" /><div><small>Road distance</small><strong>{delivery.distanceKm} km</strong></div></div>
        </> : <>
          <div className="location-heading"><Icon name="location" size={24} /><div><strong>{pickupLabel(settings)}</strong><span>{settings.officeCity}</span></div></div>
          <p className="demo-note">This booking is for pickup at our office.</p>
        </>}
      </aside>
    </div>
  </>;
}
