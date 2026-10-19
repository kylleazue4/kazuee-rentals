import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { MapView, type MapMarker } from "./MapView";
import { apiPost } from "../lib/api";
import { reverseGeocode, searchPlaces, type Place } from "../lib/geoapify";
import { peso } from "../lib/helpers";
import { useSettings } from "../lib/settings";
import type { DeliveryQuote } from "../types";

export type DeliveryChoice = { lat: number; lng: number; label: string; city: string; distanceKm: number; minutes: number; fee: number };

// The customer searches an address or places a pin. The server works out the road distance and the fee.
export function DeliveryPicker({ onChange }: { onChange: (choice: DeliveryChoice | null) => void }) {
  const settings = useSettings();
  const office = { lat: settings.officeLat, lng: settings.officeLng };
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searchMessage, setSearchMessage] = useState("");
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [label, setLabel] = useState("");
  const [city, setCity] = useState("");
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [loading, setLoading] = useState(false);
  const [flyTo, setFlyTo] = useState<{ lng: number; lat: number; nonce: number } | null>(null);
  const needsAddress = useRef(false); // true when the pin came from the map (so we look up its address)

  // Address suggestions: wait until the person pauses typing, to save free daily credits.
  useEffect(() => {
    const text = query.trim();
    if (text.length < 3) { setResults([]); setSearchMessage(""); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const found = await searchPlaces(text, office, controller.signal);
        setResults(found);
        setSearchMessage(found.length ? "" : "No places found. Try a landmark, or click the map.");
      } catch {
        if (!controller.signal.aborted) setSearchMessage("Address search is unavailable right now. You can still click the map.");
      }
    }, 450);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  // Whenever the pin moves: look up its address (if needed) and ask the server for the price.
  useEffect(() => {
    if (!pin) { setQuote(null); setQuoteError(""); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    setQuote(null);
    setQuoteError("");
    const timer = window.setTimeout(async () => {
      const lookup = needsAddress.current;
      const [place, priced] = await Promise.allSettled([
        lookup ? reverseGeocode(pin.lat, pin.lng) : Promise.resolve(null),
        apiPost<DeliveryQuote>("/api/delivery/quote", { lat: pin.lat, lng: pin.lng }),
      ]);
      if (cancelled) return;
      if (lookup) {
        needsAddress.current = false;
        setLabel(place.status === "fulfilled" && place.value ? place.value.label : "");
        setCity(place.status === "fulfilled" && place.value ? place.value.city : "");
      }
      if (priced.status === "fulfilled") setQuote(priced.value);
      else setQuoteError(priced.reason instanceof Error ? priced.reason.message : "Could not work out the delivery price.");
      setLoading(false);
    }, 500);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [pin]);

  // Tell the booking page what was chosen (or that nothing valid is chosen).
  useEffect(() => {
    if (pin && quote && label.trim()) onChange({ lat: quote.lat, lng: quote.lng, label: label.trim().slice(0, 120), city, distanceKm: quote.distanceKm, minutes: quote.minutes, fee: quote.fee });
    else onChange(null);
  }, [pin, quote, label, city]);

  const placePin = (lat: number, lng: number) => {
    needsAddress.current = true;
    setLabel("");
    setCity("");
    setPin({ lat, lng });
  };
  const choose = (place: Place) => {
    needsAddress.current = false;
    setLabel(place.label);
    setCity(place.city);
    setPin({ lat: place.lat, lng: place.lng });
    setFlyTo({ lng: place.lng, lat: place.lat, nonce: Date.now() });
    setQuery("");
    setResults([]);
  };

  const markers: MapMarker[] = [{ id: "office", lng: office.lng, lat: office.lat, color: "#f4f2ec", title: "Our office" }];
  if (pin) markers.push({ id: "pin", lng: pin.lng, lat: pin.lat, color: "#d6b15b", draggable: true, title: "Delivery location (drag to adjust)" });

  return <div className="picker-wrap">
    <div>
      <div className="place-search">
        <input aria-label="Search for an address" placeholder="Search an address or landmark in Negros Occidental..." value={query} onChange={(e) => setQuery(e.target.value)} />
        {results.length > 0 && <div className="place-results">{results.map((p, i) => <button key={i} onClick={() => choose(p)}>{p.label}</button>)}</div>}
      </div>
      {searchMessage && <p className="demo-note">{searchMessage}</p>}
      <MapView markers={markers} route={quote?.route ?? null} onMapClick={(lng, lat) => placePin(lat, lng)} onMarkerMove={(id, lng, lat) => { if (id === "pin") placePin(lat, lng); }} fitKey={pin ? "pin" : "office"} flyTo={flyTo} height={420} />
    </div>
    <aside className="location-panel">
      <div className="eyebrow">Delivery location</div>
      {!pin ? <p className="demo-note">Search for an address, or click the map to place the pin. You can drag the pin to fine-tune it.</p> : <>
        <label className="picker-label">Address or landmark<input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={120} placeholder="Describe the spot, for example a landmark or gate color" /></label>
        {loading && <p className="demo-note">Working out the price...</p>}
        {quoteError && <p className="form-error" role="alert">{quoteError}</p>}
        {quote && <>
          <div className="distance"><Icon name="route" /><div><small>Road distance</small><strong>{quote.distanceKm} km · about {quote.minutes} min</strong></div></div>
          <div className="distance"><Icon name="check" /><div><small>Delivery fee</small><strong>{peso(quote.fee)}</strong></div></div>
        </>}
      </>}
      <p className="demo-note">We deliver within {settings.maxDeliveryKm} km of our office. The fee is {peso(settings.deliveryRatePerKm)} per km, rounded up. The final price is confirmed by our server when you submit.</p>
    </aside>
  </div>;
}
