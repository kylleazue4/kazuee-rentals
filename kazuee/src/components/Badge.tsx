export function Badge({ children }: { children: string }) {
  return <span className={`badge badge-${children.toLowerCase().replace(" ", "-")}`}><i />{children}</span>;
}
