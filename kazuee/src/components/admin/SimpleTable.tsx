import { Badge } from "../Badge";

export function SimpleTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return <section className="table-card"><div className="table-scroll"><table><thead><tr>{head.map((x) => <th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row[0]}>{row.map((cell, i) => <td key={i}>{i === row.length - 1 ? <Badge>{cell}</Badge> : i === 0 ? <strong>{cell}</strong> : cell}</td>)}</tr>)}</tbody></table></div></section>;
}
