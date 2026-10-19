export function ReviewBlock({ title, rows }: { title: string; rows: string[][] }) {
  return <section className="review-block"><div className="eyebrow">{title}</div>{rows.map(row => <p key={row[0]}><span>{row[0]}</span><strong>{row[1]}</strong></p>)}</section>;
}
