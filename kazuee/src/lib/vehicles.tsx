import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiGet } from "./api";
import type { Vehicle } from "../types";

type VehiclesState = { cars: Vehicle[]; loading: boolean; error: string | null; reload: () => void };

const VehiclesContext = createContext<VehiclesState>({ cars: [], loading: true, error: null, reload: () => {} });

// Loads the cars from the server once and shares them with every page.
export function VehiclesProvider({ children }: { children: ReactNode }) {
  const [cars, setCars] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiGet<Vehicle[]>("/api/vehicles")
      .then((data) => { if (!cancelled) setCars(data); })
      .catch(() => { if (!cancelled) setError("Could not load the cars. Is the Kazuee server running?"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  return <VehiclesContext.Provider value={{ cars, loading, error, reload: () => setAttempt(attempt + 1) }}>{children}</VehiclesContext.Provider>;
}

export const useVehicles = () => useContext(VehiclesContext);
export const useCars = () => useContext(VehiclesContext).cars;
