import { useAuth } from "../../lib/auth";
import { initials, notify } from "../../lib/helpers";

export function PortalHeader({ kicker, title }: { kicker: string; title: string }) {
  const { profile } = useAuth();
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  return <div className="portal-header"><div><div className="eyebrow">{kicker}</div><div className="display-sm">{title}</div><p>{today}</p></div><div className="portal-actions"><button className="notif" onClick={() => notify("Live notifications arrive with the backend.")}>3</button><button className="avatar">{initials(profile?.fullName)}</button></div></div>;
}
