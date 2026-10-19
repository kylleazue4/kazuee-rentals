import { shortCity, useSettings } from "../lib/settings";
import { Button } from "../components/Button";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { Icon } from "../components/Icon";
import type { Go, IconName } from "../types";

export function About({ go, authenticated, onLogout }: { go: Go; authenticated: boolean; onLogout: () => void }) {
  const settings = useSettings();
  const features: [IconName, string, string][] = [
    ["spark", "Premium vehicles", "High-performance and luxury, impeccably presented."],
    ["calendar", "Easy booking", "A clear, guided process from selection to approval."],
    ["location", "Flexible delivery", `Pickup in ${shortCity(settings)} or delivery across the province.`],
    ["shield", "Trusted service", "Professional support throughout your rental."],
  ];
  return <div><Header go={go} dark={false} authenticated={authenticated} onLogout={onLogout} /><main className="page-main about-page">
    <div className="page-hero"><div className="eyebrow">Who we are</div><div className="display-lg">ABOUT US</div><p>{settings.businessName} is a premium vehicle rental service based in {shortCity(settings)}, offering high-performance and luxury cars across Negros Occidental.</p></div>
    <section className="about-story"><div className="eyebrow">The Kazuee standard</div><div className="display-md">MORE THAN A DRIVE.<br /><em>AN EXPERIENCE.</em></div><p>From your first enquiry to the moment we hand over the keys, every detail is considered. Collect your car from our {shortCity(settings)} office, or have it delivered to you anywhere in the province.</p></section>
    <div className="features about-features">{features.map(([icon, title, text]) => <div className="feature" key={title}><div className="feature-icon"><Icon name={icon} /></div><div><strong>{title}</strong><p>{text}</p></div></div>)}</div>
    <section className="about-visit"><div><div className="eyebrow">Visit us</div><strong>{settings.officeCity}</strong></div><Button onClick={() => go("fleet")} icon="arrow">Explore our cars</Button></section>
  </main><Footer go={go} /></div>;
}
