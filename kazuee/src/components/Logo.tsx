export function Logo({ compact = false }: { compact?: boolean }) {
  return <div className="logo" aria-label="Kazuee Car Rentals">
    <div className="logo-mark">K</div>
    {!compact && <div><div className="logo-name">KAZUEE</div><div className="logo-sub">CAR RENTALS</div></div>}
  </div>;
}
