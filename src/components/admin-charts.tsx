"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = { label: string; value: number };
const tick = { fill: "var(--mu)", fontSize: 12 };

function Chart({ rows, vertical }: { rows: Row[]; vertical?: boolean }) {
  if (!rows.length) return <div className="em">Aucune donnée.</div>;
  return (
    <div style={{ width: "100%", height: vertical ? Math.max(180, rows.length * 38) : 220 }}>
      <ResponsiveContainer>
        <BarChart data={rows} layout={vertical ? "vertical" : "horizontal"} margin={{ left: vertical ? 10 : 0, right: 16, top: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--bd)" horizontal={!vertical} vertical={!!vertical} />
          {vertical ? (
            <>
              <XAxis type="number" allowDecimals={false} tick={tick} />
              <YAxis type="category" dataKey="label" width={150} tick={tick} />
            </>
          ) : (
            <>
              <XAxis dataKey="label" tick={tick} />
              <YAxis allowDecimals={false} tick={tick} />
            </>
          )}
          <Tooltip cursor={{ fill: "color-mix(in srgb, var(--ac) 8%, transparent)" }} contentStyle={{ background: "var(--sf)", border: "1px solid var(--bd)", borderRadius: 10 }} />
          <Bar dataKey="value" name="Emprunts" fill="#2563eb" radius={[4, 4, 4, 4]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function AdminCharts({ byCategory, weeks, popular }: { byCategory: Row[]; weeks: Row[]; popular: Row[] }) {
  return (
    <div className="g k2" style={{ marginTop: 14 }}>
      <div className="c"><h3>Emprunts par catégorie</h3><Chart rows={byCategory} vertical /></div>
      <div className="c"><h3>Activité : emprunts par semaine</h3><Chart rows={weeks} /></div>
      <div className="c"><h3>Livres populaires</h3><Chart rows={popular} vertical /></div>
    </div>
  );
}
