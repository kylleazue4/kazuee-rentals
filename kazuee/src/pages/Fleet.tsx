import { useState } from "react";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { Icon } from "../components/Icon";
import { LoginRequired } from "../components/LoginRequired";
import { VehicleCard } from "../components/VehicleCard";
import { useVehicles } from "../lib/vehicles";
import type { Go } from "../types";

export function Fleet({ go, authenticated, onLogout }: { go: Go; authenticated: boolean; onLogout: () => void }) {
  const { cars, loading, error, reload } = useVehicles();
  const [showLoginRequired, setShowLoginRequired] = useState(false);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ type: "", brand: "", price: "", status: "" });
  const setFilter = (key: keyof typeof filters, value: string) => setFilters({ ...filters, [key]: value });
  const priceOk = (rate: number) => filters.price === "" || (filters.price === "low" && rate < 30000) || (filters.price === "mid" && rate >= 30000 && rate <= 35000) || (filters.price === "high" && rate > 35000);
  const shown = cars.filter((c) => `${c.brand} ${c.model}`.toLowerCase().includes(query.trim().toLowerCase()) && (!filters.type || c.type === filters.type) && (!filters.brand || c.brand === filters.brand) && (!filters.status || c.status === filters.status) && priceOk(c.rate));
  const unique = (values: string[]) => [...new Set(values)];
  const filtered = query !== "" || Object.values(filters).some(Boolean);
  const requestRent = (index: number) => {
    if (!authenticated) { setShowLoginRequired(true); return; }
    go("booking", index);
  };
  return <div><Header go={go} dark={false} authenticated={authenticated} onLogout={onLogout} /><main className="page-main">
    <div className="page-hero"><div className="eyebrow">Performance, curated</div><div className="display-lg">OUR FLEET</div><p>Preview our premium fleet freely. Sign in when you're ready to rent.</p></div>
    <div className="filterbar"><div className="search"><Icon name="search" /><input aria-label="Search fleet" placeholder="Search your dream car..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      <select aria-label="Vehicle type" value={filters.type} onChange={(e) => setFilter("type", e.target.value)}><option value="">Vehicle type</option>{unique(cars.map((c) => c.type)).map((t) => <option key={t} value={t}>{t}</option>)}</select>
      <select aria-label="Brand" value={filters.brand} onChange={(e) => setFilter("brand", e.target.value)}><option value="">Brand</option>{unique(cars.map((c) => c.brand)).map((b) => <option key={b} value={b}>{b}</option>)}</select>
      <select aria-label="Price range" value={filters.price} onChange={(e) => setFilter("price", e.target.value)}><option value="">Price range</option><option value="low">Under ₱30,000</option><option value="mid">₱30,000 – ₱35,000</option><option value="high">Over ₱35,000</option></select>
      <select aria-label="Availability" value={filters.status} onChange={(e) => setFilter("status", e.target.value)}><option value="">Availability</option>{["AVAILABLE", "RESERVED", "RENTED"].map((x) => <option key={x} value={x}>{x.charAt(0) + x.slice(1).toLowerCase()}</option>)}</select>
    </div>
    <div className="results-label"><span>{filtered ? "Showing" : "Showing all"}</span><strong>{shown.length} {shown.length === 1 ? "vehicle" : "vehicles"}</strong>{filtered && <button className="row-action" onClick={() => { setQuery(""); setFilters({ type: "", brand: "", price: "", status: "" }); }}>Clear filters</button>}</div>
    {error && <p className="form-error">{error} <button className="row-action" onClick={reload}>Try again</button></p>}
    {loading && <p className="form-error">Loading our cars...</p>}
    {!loading && !error && shown.length === 0 && <p className="form-error">No vehicles match your search. Try clearing a filter.</p>}
    <div className="fleet-grid catalogue">{shown.map((car) => { const i = cars.indexOf(car); return <VehicleCard key={car.model} car={car} onDetails={() => go("details", i)} onRent={() => requestRent(i)} />; })}</div>
  </main><Footer go={go} />{showLoginRequired && <LoginRequired go={go} onClose={() => setShowLoginRequired(false)} />}</div>;
}
