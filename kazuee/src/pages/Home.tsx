import { shortAddress, useSettings } from "../lib/settings";
import { Button } from "../components/Button";
import { Footer } from "../components/Footer";
import { Header } from "../components/Header";
import { Icon } from "../components/Icon";
import { SectionTitle } from "../components/SectionTitle";
import { VehicleCard } from "../components/VehicleCard";
import { useVehicles } from "../lib/vehicles";
import { locations } from "../data/locations";
import { notify } from "../lib/helpers";
import type { Go } from "../types";

export function Home({ go, authenticated, onLogout }: { go: Go; authenticated: boolean; onLogout: () => void }) {
  const settings = useSettings();
  const { cars, error } = useVehicles();
  return <div>
    <section className="hero">
      <Header go={go} authenticated={authenticated} onLogout={onLogout} />
      <div className="hero-noise" />
      <div className="hero-content">
        <div className="hero-kicker"><span /> Premium car rental · Negros Occidental</div>
        <div className="display-xl">DRIVE YOUR DREAM.<br /><em>EXPLORE NEGROS.</em></div>
        <p>Experience a curated collection of the world’s most desirable performance cars, delivered anywhere across Negros Occidental.</p>
        <div className="hero-actions"><Button onClick={() => go("fleet")} icon="arrow">Explore our cars</Button><Button kind="secondary" onClick={() => go("booking")}>Book your ride</Button></div>
      </div>
      <div className="hero-location"><Icon name="location" /><div><small>Our home</small><strong>{shortAddress(settings)}</strong></div></div>
      <div className="hero-stat"><strong>8</strong><span>Exceptional<br />vehicles</span></div>
      <div className="scroll-label">SCROLL TO DISCOVER <span /></div>
    </section>

    <main>
      <section className="fleet-section">
        <SectionTitle eyebrow="The collection" title="OUR PREMIUM FLEET" body="Built for the roads you’ll remember. Every vehicle is meticulously selected and prepared." action={<Button kind="secondary" onClick={() => go("fleet")} icon="arrow">View all cars</Button>} />
        {error && <p className="form-error">{error}</p>}<div className="fleet-grid">{cars.map((car, i) => <VehicleCard key={car.model} car={car} onDetails={() => go("details", i)} onRent={() => go("booking", i)} />)}</div>
      </section>

      <section className="locations-section" id="locations">
        <SectionTitle eyebrow="Your next destination" title="EXPLORE NEGROS WITH KAZUEE" body="Open roads, heritage cities, mountain air. Choose where the journey begins." />
        <div className="location-slider"><div className="location-track">{[...locations, ...locations].map(([name, description, image], i) => { const index = i % locations.length; const copy = i >= locations.length; return <article className="location-card" key={`${name}-${i}`} aria-hidden={copy || undefined} style={{ backgroundImage: `linear-gradient(180deg, transparent 20%, rgba(6,6,6,.88)), url(${image})` }}><span>0{index + 1}</span><div><small>Negros Occidental</small><strong>{name}</strong><p>{description}</p><button tabIndex={copy ? -1 : 0} onClick={() => notify("Location pages arrive with the live map integration (Phase 5).")}>View location <Icon name="arrow" /></button></div></article>; })}</div></div>
      </section>

      <section className="process" id="how-it-works">
        <SectionTitle eyebrow="Effortless by design" title="YOUR JOURNEY, IN FOUR STEPS" />
        <div className="steps">{["Choose your car", "Select your dates", "Choose your location", "Drive & explore"].map((step, i) => <div className="step" key={step}><span>0{i + 1}</span><div className="step-line" /><strong>{step}</strong><p>{["Explore our curated fleet.", "Check real-time availability.", "Pickup or request delivery.", "Your Negros story begins."][i]}</p></div>)}</div>
      </section>
    </main>
    <Footer go={go} />
  </div>;
}
