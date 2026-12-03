import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PartInputs, PartResult } from "@/lib/sparesModel";

type PartId = "drives" | "psus" | "optics" | "gpus";
type Measure = "failures" | "spares" | "capital" | "fillRate" | "afr";

export interface AnalyticsPart {
  id: PartId;
  name: string;
  input: PartInputs;
  result: PartResult;
}

const MEASURES: { id: Measure; label: string }[] = [
  { id: "failures", label: "Expected failures / year" },
  { id: "spares", label: "Recommended spares" },
  { id: "capital", label: "Reserve capital" },
  { id: "fillRate", label: "Achieved fill rate" },
  { id: "afr", label: "Annual failure rate" },
];

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function measureValue(part: AnalyticsPart, measure: Measure): number {
  switch (measure) {
    case "failures":
      return part.result.expectedFailuresPerYear;
    case "spares":
      return part.result.stock ?? 0;
    case "capital":
      return part.result.capital ?? 0;
    case "fillRate":
      return (part.result.achievedFillRate ?? 0) * 100;
    case "afr":
      return part.input.afr * 100;
  }
}

function formatValue(value: number, measure: Measure): string {
  switch (measure) {
    case "failures":
      return value.toLocaleString("en-US", { maximumFractionDigits: 1 });
    case "spares":
      return value.toLocaleString("en-US", { maximumFractionDigits: 0 });
    case "capital":
      return currency.format(value);
    case "fillRate":
      return `${value.toFixed(2)}%`;
    case "afr":
      return `${value.toFixed(2)}%`;
  }
}

function formatAxisValue(value: number, measure: Measure): string {
  if (measure === "capital") {
    return value >= 1000 ? `$${Math.round(value / 1000)}k` : `$${value}`;
  }
  if (measure === "fillRate" || measure === "afr") return `${value.toFixed(1)}%`;
  return value.toLocaleString("en-US", {
    maximumFractionDigits: measure === "failures" ? 1 : 0,
  });
}

function isMeasure(value: string): value is Measure {
  return MEASURES.some((option) => option.id === value);
}

const TOOLTIP_STYLE = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
};

export function PortfolioAnalytics({ parts }: { parts: AnalyticsPart[] }) {
  const [measure, setMeasure] = useState<Measure>("spares");
  const [selectedIds, setSelectedIds] = useState<PartId[]>([
    "drives",
    "psus",
    "optics",
    "gpus",
  ]);
  const visibleParts = parts.filter((part) => selectedIds.includes(part.id));
  const chartData = visibleParts.map((part) => ({
    id: part.id,
    name: part.name,
    value: measureValue(part, measure),
  }));
  const allocationData = visibleParts.map((part) => ({
    id: part.id,
    name: part.name,
    value: part.result.capital ?? 0,
  }));

  const togglePart = (id: PartId) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );
  };

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Portfolio analytics
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Compare model outputs by asset class. Charts update as you change assumptions.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-medium text-muted-foreground">Asset classes</span>
        {parts.map((part, index) => {
          const selected = selectedIds.includes(part.id);
          return (
            <button
              type="button"
              key={part.id}
              aria-pressed={selected}
              onClick={() => togglePart(part.id)}
              className={
                "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors " +
                (selected
                  ? "border-primary/30 bg-accent text-accent-foreground"
                  : "border-input bg-background text-muted-foreground hover:bg-accent")
              }
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
                aria-hidden="true"
              />
              {part.name}
            </button>
          );
        })}
      </div>

      {visibleParts.length === 0 ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          Select an asset class to display its analytics.
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">
          <div className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">Model comparison</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Select a measure to compare across selected classes.
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                Measure
                <select
                  value={measure}
                  onChange={(event) => {
                    if (isMeasure(event.target.value)) setMeasure(event.target.value);
                  }}
                  className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  {MEASURES.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, bottom: 18, left: 8 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    stroke="var(--muted-foreground)"
                    tick={{ fontSize: 11 }}
                    interval={0}
                    angle={-10}
                    textAnchor="end"
                    height={48}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(value: number) => formatAxisValue(value, measure)}
                    width={72}
                  />
                  <Tooltip
                    formatter={(value) => [formatValue(Number(value), measure), ""]}
                    contentStyle={TOOLTIP_STYLE}
                  />
                  <Bar dataKey="value" name={MEASURES.find((option) => option.id === measure)?.label}>
                    {chartData.map((part, index) => (
                      <Cell
                        key={part.id}
                        fill={COLORS[parts.findIndex((item) => item.id === part.id) % COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="min-w-0 rounded-lg border border-border bg-card p-5 shadow-sm">
            <h3 className="font-semibold">Reserve capital allocation</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Share of modeled inventory investment by selected class.
            </p>
            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={allocationData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="58%"
                    outerRadius="82%"
                    paddingAngle={3}
                    stroke="var(--card)"
                  >
                    {allocationData.map((part) => (
                      <Cell
                        key={part.id}
                        fill={COLORS[parts.findIndex((item) => item.id === part.id) % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => [currency.format(Number(value)), "Reserve capital"]}
                    contentStyle={TOOLTIP_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {allocationData.map((part) => (
                <li className="flex min-w-0 items-center justify-between gap-3 text-xs" key={part.id}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          COLORS[parts.findIndex((item) => item.id === part.id) % COLORS.length],
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-muted-foreground">{part.name}</span>
                  </span>
                  <span className="shrink-0 font-mono font-medium text-foreground">
                    {currency.format(part.value)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
