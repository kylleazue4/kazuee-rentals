import { Button } from "../../components/Button";
import { useAuth } from "../../lib/auth";
import { Footer } from "../../components/Footer";
import { Header } from "../../components/Header";
import { Icon } from "../../components/Icon";
import { BookingStatus } from "./BookingStatus";
import { CustomerTransactions } from "./CustomerTransactions";
import { DeliveryStatus } from "./DeliveryStatus";
import { Profile } from "./Profile";
import type { BookingData, Go } from "../../types";

export function CustomerPage({ type, go, onLogout, authenticated, record, bookings, bookingsLoading, bookingsError }: { type: "booking" | "delivery" | "transactions" | "profile"; go: Go; onLogout: () => void; authenticated: boolean; record: string[] | null; bookings: BookingData[]; bookingsLoading: boolean; bookingsError: string | null }) {
  const { profile } = useAuth();
  const titles = { booking: "BOOKING STATUS", delivery: "MY DELIVERY", transactions: "MY TRANSACTIONS", profile: "MY PROFILE" };
  if (!authenticated) {
    return <div><Header go={go} dark={false} authenticated={false} onLogout={onLogout} /><main className="access-denied"><div className="modal-icon"><Icon name="shield" size={28} /></div><div className="eyebrow">Customer access</div><div className="display-sm">LOGIN REQUIRED</div><p>Please sign in to view your personal Kazuee booking information.</p><div className="confirmation-actions"><Button onClick={() => go("login")} icon="arrow">Login</Button><Button kind="secondary" onClick={() => go("register")}>Create account</Button><Button kind="ghost" onClick={() => go("fleet")}>Back to our cars</Button></div></main></div>;
  }
  return <div><Header go={go} dark={false} authenticated onLogout={onLogout} /><main className="self-service">
    <div className="self-hero"><div className="eyebrow">{profile?.fullName} · Customer account</div><div className="display-md">{titles[type]}</div><p>Private information associated with your Kazuee account.</p></div>
    {(type === "booking" || type === "delivery") && (record
      ? (type === "booking" ? <BookingStatus record={record} /> : <DeliveryStatus record={record} booking={bookings.find((b) => b.code === record[0]) ?? null} />)
      : <div className="record-note">{bookingsError ?? (bookingsLoading ? "Loading your bookings..." : "You have no bookings yet.")}{!bookingsLoading && !bookingsError && <> <Button onClick={() => go("fleet")}>Browse our cars</Button></>}</div>)}
    {type === "transactions" && <CustomerTransactions bookings={bookings} />}
    {type === "profile" && <Profile />}
  </main><Footer go={go} /></div>;
}
