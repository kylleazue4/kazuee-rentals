import { Button } from "./Button";
import { Icon } from "./Icon";
import type { Go } from "../types";

export function LoginRequired({ go, onClose }: { go: Go; onClose: () => void }) {
  return <div className="modal-backdrop" role="dialog" aria-modal="true">
    <div className="login-required-modal">
      <button className="modal-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
      <div className="modal-icon"><Icon name="shield" size={24} /></div>
      <div className="eyebrow">Kazuee customer access</div>
      <div className="display-sm">LOGIN REQUIRED</div>
      <p>Please log in to your Kazuee Car Rentals account before renting a vehicle.</p>
      <div className="modal-actions">
        <Button onClick={() => go("login")} icon="arrow">Login</Button>
        <Button kind="secondary" onClick={() => go("register")}>Create account</Button>
        <Button kind="ghost" onClick={onClose}>Continue browsing</Button>
      </div>
    </div>
  </div>;
}
