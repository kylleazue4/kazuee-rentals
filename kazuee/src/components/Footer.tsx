import { Logo } from "./Logo";
import { addressLines, useSettings } from "../lib/settings";
import type { Go } from "../types";

export function Footer({ go }: { go: Go }) {
  const s = useSettings();
  const lines = addressLines(s);
  return <footer id="contact"><div className="footer-main"><div><Logo /><p>Drive your dream.<br />Explore Negros.</p></div><div><strong>Account</strong><button onClick={() => go("login")}>Customer login</button><button onClick={() => go("bookingStatus")}>Booking status</button><button onClick={() => go("adminLogin")}>Administrator login</button></div><div><strong>Visit us</strong><span>{lines.map((line, i) => <span key={i}>{i > 0 && <br />}{line}</span>)}</span></div><div><strong>Contact</strong><a href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a><a href={`tel:${s.supportPhone.replace(/[^\d+]/g, "")}`}>{s.supportPhone}</a></div></div><div className="footer-bottom">© {new Date().getFullYear()} {s.businessName} <span>Premium journeys, made in Negros.</span></div></footer>;
}
