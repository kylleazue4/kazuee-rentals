import type { Vehicle } from "../types";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { useCars } from "../lib/vehicles";

export function VehicleCard({ car, onDetails, onRent }: { car: Vehicle; onDetails: () => void; onRent: () => void }) {
  const cars = useCars();
  return <article className="vehicle-card">
    <div className="vehicle-image"><img src={car.image} alt={`${car.brand} ${car.model}`} /><Badge>{car.status}</Badge><div className="image-index">0{cars.indexOf(car) + 1}</div></div>
    <div className="vehicle-copy">
      <div className="meta">{car.type} <span /> {car.year}</div>
      <div className="vehicle-name"><div>{car.brand}</div><strong>{car.model}</strong></div>
      <div className="vehicle-rate"><strong>₱{car.rate.toLocaleString()}</strong><span>/ day</span></div>
      <div className="vehicle-actions"><Button kind="secondary" onClick={onDetails}>View details</Button><Button onClick={onRent} disabled={car.status === "UNAVAILABLE"}>Rent now</Button></div>
    </div>
  </article>;
}
