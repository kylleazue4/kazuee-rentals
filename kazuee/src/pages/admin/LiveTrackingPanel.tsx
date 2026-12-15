import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../../components/Button";
import { MapView } from "../../components/MapView";
import { apiGet, apiPost } from "../../lib/api";
import type { Vehicle } from "../../types";

type TrackingState = {
  vehicleId: string; latitude: number; longitude: number; accuracy: number | null; heading: number | null; speed: number | null;
  isTracking: boolean; startedAt: string | null; updatedAt: string;
  vehicle: { id: string; code: string; name: string; plate: string };
};

const ageLabel = (value: string) => {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  return seconds < 5 ? "Just now" : `${seconds}s ago`;
};

export function LiveTrackingPanel() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [tracking, setTracking] = useState<TrackingState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("Choose a vehicle, then start GPS tracking on the phone.");
  const watchId = useRef<number | null>(null);
  const activeId = useRef<string | null>(null);

  const stopWatch = useCallback(() => {
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    activeId.current = null;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [state, cars] = await Promise.all([apiGet<TrackingState | null>("/api/admin/tracking"), apiGet<Vehicle[]>("/api/vehicles")]);
      setTracking(state); setVehicles(cars);
      if (state && !selectedId) setSelectedId(state.vehicleId);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load tracking information."); }
  }, [selectedId]);

  useEffect(() => { void refresh(); const timer = window.setInterval(() => void refresh(), 3000); return () => window.clearInterval(timer); }, [refresh]);
  useEffect(() => () => stopWatch(), [stopWatch]);

  const sendPosition = useCallback(async (vehicleId: string, position: GeolocationPosition) => {
    try {
      await apiPost("/api/admin/tracking/location", {
        vehicleId, latitude: position.coords.latitude, longitude: position.coords.longitude,
        accuracy: position.coords.accuracy, heading: position.coords.heading, speed: position.coords.speed,
      });
      setMessage(`GPS signal received. Accuracy ±${Math.round(position.coords.accuracy)} m.`);
      setError(null);
      void refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send the GPS location."); }
  }, [refresh]);

  const start = async () => {
    if (!selectedId) { setError("Please choose a vehicle first."); return; }
    if (!navigator.geolocation) { setError("This browser does not support GPS location."); return; }
    setBusy(true); setError(null); stopWatch();
    try {
      await apiPost("/api/admin/tracking/start", { vehicleId: selectedId });
      activeId.current = selectedId;
      setMessage("Requesting phone GPS permission… Keep this page open while tracking.");
      watchId.current = navigator.geolocation.watchPosition(
        (position) => { const id = activeId.current; if (id) void sendPosition(id, position); },
        (geoError) => { setError(geoError.code === 1 ? "Location permission was denied. Allow location access in your phone browser and try again." : geoError.code === 2 ? "Your phone could not determine its location. Move near a window and try again." : "GPS timed out. Keep the page open and try again."); },
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
      );
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not start tracking."); }
    finally { setBusy(false); }
  };

  const stop = async () => {
    const id = tracking?.vehicleId ?? activeId.current;
    stopWatch();
    if (!id) return;
    setBusy(true);
    try { await apiPost("/api/admin/tracking/stop", { vehicleId: id }); setMessage("Tracking stopped."); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not stop tracking."); }
    finally { setBusy(false); }
  };

  const isFresh = tracking ? Date.now() - new Date(tracking.updatedAt).getTime() < 20000 : false;
  const hasCoordinates = tracking && !(tracking.latitude === 0 && tracking.longitude === 0);
  const markers = hasCoordinates ? [{ id: tracking.vehicleId, lng: tracking.longitude, lat: tracking.latitude, color: "#d6b15b", title: `${tracking.vehicle.code} · ${tracking.vehicle.name}` }] : [];

  return <section className="live-tracking">
    <div className="management-head"><div><div className="display-sm">LIVE VEHICLE TRACKING</div><p>Use one phone to track one selected vehicle at a time. Keep the tracking page open while sharing GPS.</p></div></div>
    <div className="tracking-layout">
      <div className="tracking-control table-card">
        <div className="table-title"><div className="display-sm">PHONE GPS CONTROLS</div><span className={`tracking-pill ${tracking?.isTracking && isFresh ? "online" : "offline"}`}>{tracking?.isTracking && isFresh ? "LIVE" : tracking?.isTracking ? "NO RECENT GPS" : "STOPPED"}</span></div>
        <div className="tracking-control-body">
          <label className="tracking-label" htmlFor="tracking-vehicle">Select vehicle</label>
          <select id="tracking-vehicle" value={selectedId} onChange={(e) => setSelectedId(e.target.value)} disabled={busy || Boolean(activeId.current)}><option value="">Choose a vehicle</option>{vehicles.map((v) => <option key={v.id} value={v.id}>{v.code} — {v.brand} {v.model} ({v.plate})</option>)}</select>
          {tracking && <div className="tracking-selected"><small>CURRENTLY SELECTED</small><strong>{tracking.vehicle.code} · {tracking.vehicle.name}</strong><span>{tracking.vehicle.plate}</span></div>}
          <div className="tracking-actions"><Button onClick={start} disabled={busy || !selectedId || Boolean(activeId.current) || Boolean(tracking?.isTracking && isFresh)}>Start Tracking</Button><Button kind="secondary" onClick={stop} disabled={busy || !tracking?.isTracking}>Stop Tracking</Button></div>
          <p className="tracking-message">{message}</p>
          {error && <p className="tracking-error">{error}</p>}
          <div className="tracking-help"><strong>Phone instructions</strong><ol><li>Open this Admin page on your phone and sign in.</li><li>Choose the car you want to demonstrate.</li><li>Tap Start Tracking and allow location access.</li><li>Keep the browser page open while the car moves.</li><li>Tap Stop Tracking before selecting another car.</li></ol></div>
        </div>
      </div>
      <div className="tracking-map-card table-card"><div className="table-title"><div className="display-sm">VEHICLE LOCATION</div><span className="tracking-updated">{tracking ? `Updated ${ageLabel(tracking.updatedAt)}` : "Waiting for a phone"}</span></div>
        {markers.length ? <MapView markers={markers} fitKey={tracking?.vehicleId} flyTo={{ lng: tracking!.longitude, lat: tracking!.latitude, nonce: new Date(tracking!.updatedAt).getTime() }} height={430} /> : <div className="tracking-map-empty">{tracking ? "Waiting for the phone's first GPS coordinates…" : "No vehicle is currently being tracked."}</div>}
        {tracking && hasCoordinates && <div className="tracking-coordinate-row"><span><small>LATITUDE</small>{tracking.latitude.toFixed(6)}</span><span><small>LONGITUDE</small>{tracking.longitude.toFixed(6)}</span><span><small>GPS ACCURACY</small>{tracking.accuracy ? `±${Math.round(tracking.accuracy)} m` : "—"}</span></div>}
      </div>
    </div>
    <p className="tracking-footnote">Demo note: one phone can report only its own location. Switching vehicles changes which car receives the phone's GPS updates; it does not provide simultaneous real-world tracking for every car.</p>
  </section>;
}
