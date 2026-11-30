"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useI18n } from "@/i18n/client";
import { formatMoney } from "@/lib/format";

type Point = { label: string; gross_minor: number; collected_minor: number; orders: number };

const axis = { fontSize: 11, fill: "var(--muted-foreground)" };

export function SalesChart({ data, currency = "SAR" }: { data: Point[]; currency?: string }) {
  const { d, locale } = useI18n();
  return (
    <div className="h-64 w-full" dir="ltr" role="img" aria-label={d.dashboard.salesTrend}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="gGross" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={56}
            tickFormatter={(v: number) => new Intl.NumberFormat("en", { notation: "compact" }).format(v / 100)} />
          <Tooltip
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }}
            formatter={(v, name) => [formatMoney(Number(v), currency, locale), name === "gross_minor" ? d.reports.gross : d.reports.collected]}
          />
          <Area type="monotone" dataKey="gross_minor" stroke="var(--primary)" strokeWidth={2} fill="url(#gGross)" />
          <Area type="monotone" dataKey="collected_minor" stroke="var(--brand-900)" strokeWidth={1.5} strokeDasharray="4 3" fill="transparent" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleBarChart({ data, dataKey, labelKey, money = false, currency = "SAR", label }: {
  data: Record<string, string | number>[]; dataKey: string; labelKey: string; money?: boolean; currency?: string; label: string;
}) {
  const { locale } = useI18n();
  return (
    <div className="h-64 w-full" dir="ltr" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey={labelKey} tick={axis} tickLine={false} axisLine={false} interval={0} minTickGap={4} />
          <YAxis tick={axis} tickLine={false} axisLine={false} width={48} allowDecimals={false}
            tickFormatter={(v: number) => (money ? new Intl.NumberFormat("en", { notation: "compact" }).format(v / 100) : String(v))} />
          <Tooltip
            cursor={{ fill: "var(--surface-muted)" }}
            contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, fontSize: 12 }}
            formatter={(v) => [money ? formatMoney(Number(v), currency, locale) : String(v), label]}
          />
          <Bar dataKey={dataKey} fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
