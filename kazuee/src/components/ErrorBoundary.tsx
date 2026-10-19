import { Component, type ReactNode } from "react";
import { Button } from "./Button";

// Catches a crash anywhere in the website, so people see a message instead of an empty black page.
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("The website crashed:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="access-denied">
      <div className="eyebrow">Something went wrong</div>
      <div className="display-sm">PLEASE RELOAD THE PAGE</div>
      <p>An unexpected problem stopped this page. Reloading usually fixes it.</p>
      <div className="confirmation-actions"><Button onClick={() => window.location.reload()}>Reload the page</Button></div>
    </main>;
  }
}
