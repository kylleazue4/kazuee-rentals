import { shortCity, useSettings } from "../lib/settings";
import type { ComponentProps } from "react";
import { VehiclesNotice } from "../components/VehiclesNotice";
import { useState } from "react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { Header } from "../components/Header";
import { LoginRequired } from "../components/LoginRequired";
import { useCars } from "../lib/vehicles";
import { addDays, dayCount, peso } from "../lib/helpers";
import type { Dates, Go } from "../types";

function DetailsView({ go, authenticated, onLogout, carIndex, dates, setDates }: { go: Go; authenticated: boolean; onLogout: () => void; carIndex: number; dates: Dates; setDates: (d: Dates) => void }) {
  const settings = useSettings();
  const cars = useCars();
  const [showLoginRequired, setShowLoginRequired] = useState(false);
  const car = cars[carIndex];
  const days = dayCount(dates.start, dates.end);
  const [first, ...rest] = car.model.toUpperCase().split(" ");
  const requestRent = () => {
    if (car.status === "UNAVAILABLE" || days === 0) return;
    if (!authenticated) { setShowLoginRequired(true); return; }
    go("booking");
  };
  return <div><Header go={go} dark={false} authenticated={authenticated} onLogout={onLogout} /><main className="details-page">
    <button className="back" onClick={() => go("fleet")}>← Back to fleet</button>
    <div className="details-grid">
      <div className="details-photo"><img src={car.image} alt={`${car.color} ${car.brand} ${car.model}`} /><div className="photo-count">{String(carIndex + 1).padStart(2, "0")} / {String(cars.length).padStart(2, "0")}</div></div>
      <div className="details-copy">
        <div className="meta">{car.brand} · {car.year}</div><div className="display-lg">{first}{rest.length > 0 && <><br /><em>{rest.join(" ")}</em></>}</div><Badge>{car.status}</Badge>
        <p className="details-desc">{car.description || `Experience the breathtaking performance and sculpted design of the ${car.brand} ${car.model} while exploring Negros Occidental.`}</p>
        <div className="spec-grid">{[["Type", car.type], ["Color", car.color], ["Plate number", car.plate], ["Location", shortCity(settings)]].map((x) => <div key={x[0]}><small>{x[0]}</small><strong>{x[1]}</strong></div>)}</div>
        <div className="booking-box"><div><small>Daily rate</small><div className="big-price">{peso(car.rate)} <span>/ day</span></div></div>
          <div className="date-row"><label>Start date<input type="date" min={addDays(0)} value={dates.start} onChange={(e) => setDates({ start: e.target.value, end: dates.end < e.target.value ? e.target.value : dates.end })} /></label><label>End date<input type="date" min={dates.start} value={dates.end} onChange={(e) => setDates({ ...dates, end: e.target.value })} /></label></div>
          <div className="estimate"><span>{days} rental {days === 1 ? "day" : "days"}</span><strong>Estimated total <b>{peso(days * car.rate)}</b></strong></div>
          {days === 0 && <small className="form-error">Please choose valid start and end dates.</small>}
          <Button onClick={requestRent} disabled={car.status === "UNAVAILABLE" || days === 0} icon="arrow">{authenticated ? "Check availability" : "Rent now"}</Button></div>
      </div>
    </div>
  </main>{showLoginRequired && <LoginRequired go={go} onClose={() => setShowLoginRequired(false)} />}</div>;
}

export function Details(props: ComponentProps<typeof DetailsView>) {
  const cars = useCars();
  if (!cars[props.carIndex]) return <VehiclesNotice go={props.go} authenticated={props.authenticated} onLogout={props.onLogout} />;
  return <DetailsView {...props} />;
}
