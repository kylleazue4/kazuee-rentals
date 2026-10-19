import { Badge } from "../../components/Badge";
import { Icon } from "../../components/Icon";
import { peso } from "../../lib/helpers";
import { bookingToRow } from "../../lib/bookings";
import type { BookingData } from "../../types";

export function CustomerTransactions({ bookings }: { bookings: BookingData[] }) {
  const history = bookings.flatMap((b) => b.payments.map((p) => ({ p, b }))).sort((x, y) => y.p.createdAt.localeCompare(x.p.createdAt));
  return <>
    <section className="table-card"><div className="table-title"><div className="display-sm">YOUR RENTAL BALANCES</div></div><div className="table-scroll"><table>
      <thead><tr>{["Booking ID", "Vehicle", "Rental dates", "Total", "Paid", "Balance", "Status"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{bookings.map((b) => { const row = bookingToRow(b); return <tr key={b.code}>
        <td><strong>{b.code}</strong></td><td>{row[2]}</td><td>{row[3]}</td><td>{peso(b.total)}</td><td>{peso(b.paid)}</td><td>{peso(b.balance)}</td>
        <td><Badge>{b.status === "APPROVED" || b.status === "COMPLETED" ? b.paymentStatus : b.status}</Badge></td>
      </tr>; })}</tbody>
    </table></div>{bookings.length === 0 && <div className="record-note">You have no bookings yet.</div>}</section>

    <section className="table-card"><div className="table-title"><div className="display-sm">YOUR PAYMENTS</div></div><div className="table-scroll"><table>
      <thead><tr>{["Payment ID", "Booking ID", "Date", "Amount", "Paid by", "Status"].map((x) => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{history.map(({ p, b }) => <tr key={p.code}>
        <td><strong>{p.code}</strong></td><td>{b.code}</td><td>{p.paidAt ?? "—"}</td><td>{peso(p.amount)}</td><td>{p.notes || "—"}</td><td><Badge>{p.status}</Badge></td>
      </tr>)}</tbody>
    </table></div>{history.length === 0 && <div className="record-note">No payments recorded yet.</div>}
    <div className="record-note"><Icon name="shield" /> Payments are recorded by Kazuee when you pay in person. Online payment is coming soon.</div></section>
  </>;
}
