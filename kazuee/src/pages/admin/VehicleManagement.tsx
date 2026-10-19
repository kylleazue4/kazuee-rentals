import { shortCity, useSettings } from "../../lib/settings";
import { useState } from "react";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { apiDelete, apiPatch } from "../../lib/api";
import { notify, peso } from "../../lib/helpers";
import { useVehicles } from "../../lib/vehicles";
import { VehicleFormModal } from "./VehicleFormModal";
import type { Vehicle } from "../../types";

export function VehicleManagement() {
  const settings = useSettings();
  const { cars, reload } = useVehicles();
  const [form, setForm] = useState<{ vehicle: Vehicle | null } | null>(null);

  // Only "Unavailable" is set by hand. Available / Reserved / Rented come from bookings.
  const toggleAvailability = async (car: Vehicle) => {
    const makeUnavailable = car.status !== "UNAVAILABLE";
    try {
      await apiPatch(`/api/admin/vehicles/${car.id}/availability`, { unavailable: makeUnavailable });
      reload();
      notify(`${car.brand} ${car.model} is now ${makeUnavailable ? "unavailable" : "available for booking again"}.`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not change availability.");
    }
  };

  const remove = async (car: Vehicle) => {
    if (!window.confirm(`Delete ${car.brand} ${car.model} (${car.plate})? This cannot be undone.`)) return;
    try {
      await apiDelete(`/api/admin/vehicles/${car.id}`);
      reload();
      notify(`${car.brand} ${car.model} was deleted.`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not delete the car.");
    }
  };

  return <>
    <div className="management-head"><div><div className="display-sm">VEHICLE MANAGEMENT</div><p>Manage your fleet of {cars.length} {cars.length === 1 ? "vehicle" : "vehicles"}.</p></div><Button onClick={() => setForm({ vehicle: null })}>+ Add vehicle</Button></div>
    <section className="table-card"><div className="table-scroll"><table>
      <thead><tr>{["Vehicle ID", "Vehicle", "Type", "Plate number", "Rental rate", "Availability", "Location", "Actions"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{cars.map((car) => <tr key={car.id}>
        <td><strong>{car.code}</strong></td>
        <td><div className="table-car"><img src={car.image} alt="" /><span><strong>{car.brand}</strong>{car.model}</span></div></td>
        <td>{car.type}</td><td>{car.plate}</td><td>{peso(car.rate)}/day</td><td><Badge>{car.status}</Badge></td><td>{shortCity(settings)}</td>
        <td><div className="row-actions">
          <button className="row-action" onClick={() => setForm({ vehicle: car })}>Edit</button>
          <button className="row-action" onClick={() => toggleAvailability(car)}>{car.status === "UNAVAILABLE" ? "Make available" : "Make unavailable"}</button>
          <button className="row-action" onClick={() => remove(car)}>Delete</button>
        </div></td>
      </tr>)}</tbody>
    </table></div>{cars.length === 0 && <div className="record-note">No vehicles yet. Click "+ Add vehicle" to add your first car.</div>}</section>
    {form && <VehicleFormModal vehicle={form.vehicle} onClose={() => setForm(null)} onSaved={() => { setForm(null); reload(); notify("Vehicle saved."); }} />}
  </>;
}
