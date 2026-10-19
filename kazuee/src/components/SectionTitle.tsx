export function SectionTitle({ eyebrow, title, body, action }: { eyebrow: string; title: string; body?: string; action?: React.ReactNode }) {
  return <div className="section-title"><div><div className="eyebrow">{eyebrow}</div><div className="display-md">{title}</div>{body && <p>{body}</p>}</div>{action}</div>;
}
