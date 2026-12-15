import { useAuth } from "../../lib/auth";
import { initials } from "../../lib/helpers";
import { Icon } from "../Icon";
import { Logo } from "../Logo";
import type { IconName } from "../../types";

export function Sidebar({ section, setSection, onLogout, pending }: { section: string; setSection: (x: string) => void; onLogout: () => void; pending: number }) {
  const { profile } = useAuth();
  const items = ["Dashboard", "Vehicle Management", "Customer Management", "Booking Management", "Delivery Management", "Transaction Management", "License Verification", "Live Vehicle Tracking", "Reports", "Settings", "Payment Settings"];
  const icons: IconName[] = ["dashboard", "car", "users", "calendar", "route", "chart", "shield", "location", "chart", "shield", "shield"];
  return <aside className="sidebar"><Logo /><div className="sidebar-label">Management portal</div><nav>{items.map((item, i) => <button className={section === item ? "active" : ""} onClick={() => setSection(item)} key={item}><Icon name={icons[i]} />{item}{item === "Booking Management" && pending > 0 && <span>{pending}</span>}</button>)}<button onClick={onLogout}><Icon name="arrow" />Logout</button></nav><div className="sidebar-foot"><div className="avatar">{initials(profile?.fullName)}</div><div><strong>{profile?.fullName ?? "Administrator"}</strong><small>Administrator</small></div><button onClick={onLogout}>↗</button></div></aside>;
}
