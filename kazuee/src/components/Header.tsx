import { useState } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import type { Go, Page, Section } from "../types";

export function Header({ go, dark = true, authenticated = false, onLogout }: { go: Go; dark?: boolean; authenticated?: boolean; onLogout?: () => void }) {
  const [open, setOpen] = useState(false);
  const to = (target: Page | Section) => { setOpen(false); go(target); };
  const links: [string, Page | Section][] = [["Our Cars", "fleet"], ["About Us", "about"], ["Contact", "contact"]];
  const account: [string, Page][] = [["My Booking", "bookingStatus"], ["My Delivery", "deliveryStatus"], ["Transactions", "transactions"], ["Profile", "profile"], ["My License", "license"]];
  return <header className={`header ${dark ? "" : "header-solid"}`}>
    <button className="logo-button" onClick={() => go("home")} aria-label="Kazuee Car Rentals home"><Logo /></button>
    <nav className="nav">{links.map(([label, target]) => <button key={label} onClick={() => go(target)}>{label}</button>)}</nav>
    <div className="header-actions">{authenticated ? <div className="account-menu">{account.map(([label, target]) => <button key={label} onClick={() => go(target)}>{label}</button>)}<button onClick={onLogout}>Logout</button></div> : <button className="login-link" onClick={() => go("login")}>Login</button>}<Button onClick={() => go("fleet")}>Book now</Button></div>
    <button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? "x" : "menu"} /></button>
    {open && <div className="mobile-drawer">
      {links.map(([label, target]) => <button key={label} onClick={() => to(target)}>{label}</button>)}
      {authenticated ? <>{account.map(([label, target]) => <button key={label} onClick={() => to(target)}>{label}</button>)}<button onClick={() => { setOpen(false); onLogout?.(); }}>Logout</button></> : <button onClick={() => to("login")}>Login</button>}
      <Button onClick={() => to("fleet")}>Book now</Button>
    </div>}
  </header>;
}
