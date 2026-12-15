import { useState } from "react";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { Stat } from "../../components/admin/Stat";
import { apiPatch, apiPost } from "../../lib/api";
import { addDays, notify, peso } from "../../lib/helpers";
import type { BookingData, IconName } from "../../types";

const money = (n: number) => Math.round(n * 100) / 100;

function RecordPaymentModal({ booking, onClose, onSaved }: { booking: BookingData; onClose: () => void; onSaved: (b: BookingData) => void }) {
  const [amount, setAmount] = useState(String(booking.balance));
  const [method, setMethod] = useState("Cash");
  const [date, setDate] = useState(addDays(0));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      onSaved(await apiPost<BookingData>(`/api/admin/bookings/${booking.code}/payments`, { amount: Number(amount), notes: method, paidAt: date }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not record the payment.");
    } finally {
      setSaving(false);
    }
  };

  return <div className="modal-backdrop" role="dialog" aria-modal="true"><div className="login-required-modal">
    <button className="modal-close" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
    <div className="eyebrow">{booking.code} · {booking.customerName}</div>
    <div className="display-sm">RECORD PAYMENT</div>
    <p>Total {peso(booking.total)} · Paid {peso(booking.paid)} · Balance {peso(booking.balance)}</p>
    <div className="auth-fields">
      <label>Amount received (₱)<input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <label>Paid by<select value={method} onChange={(e) => setMethod(e.target.value)}><option>Cash</option><option>Bank transfer</option><option>Other</option></select></label>
      <label>Date received<input type="date" max={addDays(0)} value={date} onChange={(e) => setDate(e.target.value)} /></label>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="modal-actions"><Button onClick={save} disabled={saving} icon="arrow">{saving ? "Saving..." : "Record payment"}</Button><Button kind="ghost" onClick={onClose}>Cancel</Button></div>
  </div></div>;
}

export function PaymentsPanel({ bookings, onChanged }: { bookings: BookingData[]; onChanged: (b: BookingData) => void }) {
  const [target, setTarget] = useState<BookingData | null>(null);
  // Only approved or completed bookings can receive payments.
  const eligible = bookings.filter((b) => b.status === "APPROVED" || b.status === "COMPLETED");
  const due = money(eligible.reduce((sum, b) => sum + b.total, 0));
  const received = money(eligible.reduce((sum, b) => sum + b.paid, 0));
  const history = bookings.flatMap((b) => b.payments.map((p) => ({ p, b }))).sort((x, y) => y.p.createdAt.localeCompare(x.p.createdAt));

  const refund = async (code: string) => {
    if (!window.confirm(`Mark ${code} as refunded? This cannot be undone.`)) return;
    try {
      onChanged(await apiPatch<BookingData>(`/api/admin/payments/${code}/refund`, {}));
      notify(`${code} marked as refunded.`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Could not refund the payment.");
    }
  };

  const stats: [string, string, string][] = [
    ["Total due", peso(due), "Approved & completed"],
    ["Received", peso(received), "Payments recorded"],
    ["Outstanding", peso(money(due - received)), "Still to collect"],
    ["Fully paid", String(eligible.filter((b) => b.paymentStatus === "PAID").length), "Bookings"],
  ];
  const icons: IconName[] = ["chart", "check", "clock", "shield"];

  return <>
    <div className="management-head"><div><div className="display-sm">TRANSACTION MANAGEMENT</div><p>Review simulated online payments and record payments received in person.</p></div></div>
    <div className="stats compact">{stats.map((x, i) => <Stat key={x[0]} label={x[0]} value={x[1]} note={x[2]} icon={icons[i]} />)}</div>

    <section className="table-card"><div className="table-title"><div className="display-sm">BOOKINGS & BALANCES</div></div><div className="table-scroll"><table>
      <thead><tr>{["Booking ID", "Customer", "Vehicle", "Total", "Paid", "Balance", "Payment status", "Action"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{eligible.map((b) => <tr key={b.code}>
        <td><strong>{b.code}</strong></td><td>{b.customerName}</td><td>{b.vehicle.brand} {b.vehicle.model}</td>
        <td>{peso(b.total)}</td><td>{peso(b.paid)}</td><td>{peso(b.balance)}</td><td><Badge>{b.paymentStatus}</Badge></td>
        <td>{b.balance > 0 ? <button className="row-action" onClick={() => setTarget(b)}>Record payment</button> : "—"}</td>
      </tr>)}</tbody>
    </table></div>{eligible.length === 0 && <div className="record-note">No approved bookings yet. Payments can be recorded once a booking is approved.</div>}</section>

    <section className="table-card"><div className="table-title"><div className="display-sm">PAYMENT HISTORY</div></div><div className="table-scroll"><table>
      <thead><tr>{["Payment ID", "Booking ID", "Customer", "Date", "Amount", "Method", "Reference", "Status", "Action"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{history.map(({ p, b }) => <tr key={p.code}>
        <td><strong>{p.code}</strong></td><td>{b.code}</td><td>{b.customerName}</td><td>{p.paidAt ?? "—"}</td><td>{peso(p.amount)}</td><td>{p.notes || (p.method === "ONLINE" ? "Online" : "In person")}</td><td>{p.providerReference || "—"}</td><td><Badge>{p.status}</Badge></td>
        <td>{p.status === "PAID" && !p.notes?.includes("DEMO") ? <button className="row-action" onClick={() => refund(p.code)}>Refund</button> : p.notes?.includes("DEMO") ? "Demo" : "—"}</td>
      </tr>)}</tbody>
    </table></div>{history.length === 0 && <div className="record-note">No payments recorded yet.</div>}</section>

    {target && <RecordPaymentModal booking={target} onClose={() => setTarget(null)} onSaved={(updated) => { onChanged(updated); setTarget(null); notify(`Payment recorded for ${updated.code}.`); }} />}
  </>;
}
