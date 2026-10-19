import { Icon } from "./Icon";
import type { IconName } from "../types";

export function Button({ children, kind = "primary", icon, onClick, disabled = false }: { children: React.ReactNode; kind?: "primary" | "secondary" | "ghost"; icon?: IconName; onClick?: () => void; disabled?: boolean }) {
  return <button className={`btn btn-${kind}`} onClick={onClick} disabled={disabled}>{children}{icon && <Icon name={icon} />}</button>;
}
