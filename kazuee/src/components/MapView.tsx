import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// MapLibre 6 keeps its map-drawing helper (a "worker") in a separate file. Vite needs to be told where it is,
// once, before any map is created. This is the setup recommended in the MapLibre documentation for Vite.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { geoapifyConfigured, mapStyleUrl } from "../lib/geoapify";

maplibregl.setWorkerUrl(workerUrl);

export type MapMarker = { id: string; lng: number; lat: number; color: string; title?: string; draggable?: boolean };

const asGeoJson = (value: unknown) => value as maplibregl.GeoJSONSourceSpecification["data"];

// One map for the whole website: markers, an optional route line, click to place, drag to move.
export function MapView({ markers, route = null, onMapClick, onMarkerMove, fitKey, flyTo, height = 380 }: {
  markers: MapMarker[];
  route?: [number, number][] | null;
  onMapClick?: (lng: number, lat: number) => void;
  onMarkerMove?: (id: string, lng: number, lat: number) => void;
  fitKey?: string;                                          // when this changes, zoom to show every marker
  flyTo?: { lng: number; lat: number; nonce: number } | null; // when nonce changes, fly to this spot
  height?: number;
}) {
  const container = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRefs = useRef(new Map<string, maplibregl.Marker>());
  const [ready, setReady] = useState(false);
  const clickRef = useRef(onMapClick);
  const moveRef = useRef(onMarkerMove);
  clickRef.current = onMapClick;
  moveRef.current = onMarkerMove;
  const markerKey = JSON.stringify(markers);
  const routeKey = route ? `${route.length}:${route[0]?.join(",")}:${route[route.length - 1]?.join(",")}` : "none";

  // Create the map once.
  useEffect(() => {
    if (!geoapifyConfigured || !container.current) return;
    const first = markers[0];
    const map = new maplibregl.Map({
      container: container.current,
      style: mapStyleUrl,
      center: first ? [first.lng, first.lat] : [122.96, 10.73],
      zoom: 11,
      maxBounds: [[121.9, 8.7], [123.8, 11.4]], // keeps the map around Negros
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => setReady(true));
    map.on("click", (e) => clickRef.current?.(e.lngLat.lng, e.lngLat.lat));
    mapRef.current = map;
    const markersMap = markerRefs.current;
    return () => {
      markersMap.forEach((m) => m.remove());
      markersMap.clear();
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // Keep the pins in sync with what the page asks for.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const seen = new Set<string>();
    const valid = (m: MapMarker) => Number.isFinite(m.lat) && Number.isFinite(m.lng) && Math.abs(m.lat) <= 90 && Math.abs(m.lng) <= 180;
    for (const m of markers.filter(valid)) {
      seen.add(m.id);
      let marker = markerRefs.current.get(m.id);
      if (!marker) {
        const created = new maplibregl.Marker({ color: m.color, draggable: Boolean(m.draggable) }).setLngLat([m.lng, m.lat]).addTo(map);
        created.on("dragend", () => { const p = created.getLngLat(); moveRef.current?.(m.id, p.lng, p.lat); });
        markerRefs.current.set(m.id, created);
        marker = created;
      } else {
        marker.setLngLat([m.lng, m.lat]);
        marker.setDraggable(Boolean(m.draggable));
      }
      if (m.title) marker.getElement().title = m.title;
    }
    markerRefs.current.forEach((marker, id) => {
      if (!seen.has(id)) { marker.remove(); markerRefs.current.delete(id); }
    });
  }, [markerKey]);

  // Zoom to show every pin when asked.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || fitKey === undefined || markers.length === 0) return;
    if (markers.length === 1) { map.easeTo({ center: [markers[0].lng, markers[0].lat], duration: 400 }); return; }
    const bounds = new maplibregl.LngLatBounds();
    markers.forEach((m) => bounds.extend([m.lng, m.lat]));
    map.fitBounds(bounds, { padding: 70, maxZoom: 14, duration: 600 });
  }, [fitKey, ready]);

  useEffect(() => {
    if (flyTo && mapRef.current) mapRef.current.flyTo({ center: [flyTo.lng, flyTo.lat], zoom: 15, duration: 800 });
  }, [flyTo?.nonce]);

  // Draw (or clear) the route line.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const data = route && route.length > 1
      ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route } }
      : { type: "FeatureCollection", features: [] };
    const source = map.getSource("route") as maplibregl.GeoJSONSource | undefined;
    if (source) {
      source.setData(asGeoJson(data));
    } else {
      map.addSource("route", { type: "geojson", data: asGeoJson(data) });
      map.addLayer({ id: "route-line", type: "line", source: "route", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#d6b15b", "line-width": 5, "line-opacity": 0.9 } });
    }
  }, [routeKey, ready]);

  if (!geoapifyConfigured) {
    return <div className="real-map map-missing" style={{ height }}>The map is not set up yet. Add VITE_GEOAPIFY_KEY to .env.local, then restart the website.</div>;
  }
  return <div className="real-map" ref={container} style={{ height }} />;
}
