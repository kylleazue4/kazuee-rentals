import { Icon } from "../Icon";
import type { IconName } from "../../types";

export function Stat({ label, value, note, icon }: { label: string; value: string; note: string; icon: IconName }) {
  return <article className="stat"><div><small>{label}</small><strong>{value}</strong><span>{note}</span></div><div className="stat-icon"><Icon name={icon} /></div></article>;
}
