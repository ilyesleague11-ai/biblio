import type { LoanStatus } from "@/lib/loan-status";

const mono = (t: string) => {
  const w = t.split(/[\s’']+/).filter((x) => x.length > 2);
  return (w.slice(0, 2).map((x) => x[0]).join("") || t[0] || "?").toUpperCase();
};

export function Cover({ title, category }: { title: string; category: string }) {
  const h = [...title].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div className="cv" style={{ background: `linear-gradient(145deg,hsl(${h} 55% 36%),hsl(${(h + 55) % 360} 65% 20%))` }}>
      <small>{category}</small>
      <b className="mg">{mono(title)}</b>
    </div>
  );
}

export function Kpi({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className={`c kp${warn && value > 0 ? " w" : ""}`}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

export function StatusBadge({ s }: { s: LoanStatus }) {
  const cls = { returned: "g", overdue: "r", soon: "a", active: "" }[s.kind];
  return <span className={`bg ${cls}`}>{s.label}</span>;
}

export const Empty = ({ children = "Rien à afficher pour le moment." }: { children?: React.ReactNode }) => (
  <div className="em">{children}</div>
);

export function Bars({ rows }: { rows: { label: string; value: number }[] }) {
  if (!rows.length) return <Empty>Aucune donnée.</Empty>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <>
      {rows.map((r) => (
        <div className="bar" key={r.label}>
          <span title={r.label}>{r.label}</span>
          <div style={{ width: `${(r.value / max) * 60}%`, minWidth: r.value ? undefined : 0 }} />
          <b>{r.value}</b>
        </div>
      ))}
    </>
  );
}
