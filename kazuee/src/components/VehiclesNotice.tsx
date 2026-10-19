import { Header } from "./Header";
import { Button } from "./Button";
import { useVehicles } from "../lib/vehicles";
import type { Go } from "../types";

// Shown on a car page while the cars are loading, or if they could not be loaded.
export function VehiclesNotice({ go, authenticated, onLogout }: { go: Go; authenticated: boolean; onLogout: () => void }) {
  const { loading, error, reload } = useVehicles();
  return <div><Header go={go} dark={false} authenticated={authenticated} onLogout={onLogout} /><main className="access-denied"><div className="eyebrow">{loading ? "One moment" : "Our cars"}</div><div className="display-sm">{loading ? "LOADING OUR CARS" : "CAR NOT AVAILABLE"}</div><p>{loading ? "Please wait a moment." : error ?? "We could not find that car."}</p>{!loading && <div className="confirmation-actions"><Button onClick={reload}>Try again</Button><Button kind="secondary" onClick={() => go("fleet")}>Back to our cars</Button></div>}</main></div>;
}
