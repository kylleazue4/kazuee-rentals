import { Badge } from "../../components/Badge";
import { Icon } from "../../components/Icon";
import { useCars } from "../../lib/vehicles";

export function BookingStatus({ record }: { record: string[] }) {
  const cars = useCars();
  const stages = ["Request submitted", "Under review", "Approved", "Rental active", "Completed"];
  const car = cars.find((c) => `${c.brand} ${c.model}` === record[2]) ?? cars[0];
  const progress = ({ PENDING: 2, APPROVED: 3, RESERVED: 3, COMPLETED: 5 } as Record<string, number>)[record[6]] ?? 1;
  const submitted = new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" });
  return <div className="status-layout"><section className="status-card"><div className="status-card-head"><div><small>Booking ID</small><strong>{record[0]}</strong></div><Badge>{record[6]}</Badge></div><div className="status-car"><img src={car?.image} alt={record[2]} /><div><small>Reserved vehicle</small><strong>{record[2]}</strong><span>{car ? `${car.type} · ${car.year} · ${car.color}` : ""}</span></div></div><div className="status-details">{[["Rental dates", `${record[3]}, 2026`], ["Pickup / Delivery", record[8] === "PICKUP" ? "Office pickup" : "Vehicle delivery"], ["Location", record[4]], ["Total amount", record[5]], ["Payment method", record[7] ?? "Pay in person"]].map((x) => <div key={x[0]}><small>{x[0]}</small><strong>{x[1]}</strong></div>)}</div></section><aside className="timeline-card"><div className="eyebrow">Current progress</div>{stages.map((stage, i) => <div className={`timeline-item ${i < progress ? "active" : ""}`} key={stage}><span>{i < progress ? <Icon name={i < progress - 1 || progress === 5 ? "check" : "clock"} /> : i + 1}</span><div><strong>{stage}</strong><small>{i === 0 ? submitted : i === progress - 1 && record[6] === "PENDING" ? "Management review in progress" : i < progress ? "Completed" : "Pending"}</small></div></div>)}</aside></div>;
}
