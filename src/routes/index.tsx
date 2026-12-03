import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Activity, Boxes, CircleDollarSign, Moon, RotateCcw, ShieldCheck, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SplashScreen } from "@/components/SplashScreen";
import { NumberField } from "@/components/spares/NumberField";
import { ResultsTable, type NamedResult } from "@/components/spares/ResultsTable";
import { PortfolioAnalytics } from "@/components/spares/PortfolioAnalytics";
import {
  GpuSparingUnitComparison,
  OpticsPriceComparison,
  OpticsSensitivity,
  PoissonVsNormal,
} from "@/components/spares/Comparisons";
import { SimulationPanel } from "@/components/spares/SimulationPanel";
import { SelfCheckPanel } from "@/components/spares/SelfCheckPanel";
import { DEFAULTS, GPU_AFR, OPTICS_PRICES, gpuClassName, gpuParams, psuAfr, type FormState } from "@/lib/defaults";
import { boardAfr, computePart, gpuPartInputs, validatePart, type PartInputs } from "@/lib/sparesModel";
import panthalassaLogo from "@/components/logo.png";

const META_DESCRIPTION =
  "Panthalassa Spares Intelligence helps operations teams size critical data center spares with transparent failure-rate assumptions, reserve capital estimates, and scenario simulation.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Panthalassa | Spares Intelligence" },
      {
        name: "description",
        content: META_DESCRIPTION,
      },
      { property: "og:title", content: "Panthalassa | Spares Intelligence" },
      { property: "og:description", content: META_DESCRIPTION },
      { name: "twitter:description", content: META_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const CARD_CLASS = "rounded-lg border border-border bg-card p-5 shadow-sm";

function Index() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [rawForm, setForm] = useState<FormState>(DEFAULTS);
  // Fill any section missing from older saved state (e.g. after a live reload) with defaults.
  const form: FormState = { ...DEFAULTS, ...rawForm };

  const psuAfrValue = psuAfr(form.psus.mtbfHours);
  const opticsCost = OPTICS_PRICES[form.optics.pricing];

  const gpuP = gpuParams(form.gpus);
  const gpuName = gpuClassName(form.gpus);
  const isCustom = form.gpus.model === "custom";
  const inputs: { Drives: PartInputs; PSUs: PartInputs; Optics: PartInputs; GPUs: PartInputs } = useMemo(
    () => ({
      Drives: {
        fleetSize: form.drives.fleetSize,
        afr: form.drives.afrPct / 100,
        leadTimeWeeks: form.drives.leadTimeWeeks,
        targetFillRate: form.drives.targetFillPct / 100,
        unitCost: form.drives.unitCost,
      },
      PSUs: {
        fleetSize: form.psus.fleetSize,
        afr: psuAfrValue,
        leadTimeWeeks: form.psus.leadTimeWeeks,
        targetFillRate: form.psus.targetFillPct / 100,
        unitCost: form.psus.unitCost,
      },
      Optics: {
        fleetSize: form.optics.fleetSize,
        afr: form.optics.afrPct / 100,
        leadTimeWeeks: form.optics.leadTimeWeeks,
        targetFillRate: form.optics.targetFillPct / 100,
        unitCost: opticsCost,
      },
      GPUs: gpuPartInputs(gpuParams(form.gpus), form.gpus.unit),
    }),
    [form, psuAfrValue, opticsCost],
  );

  const issues = {
    Drives: validatePart(inputs.Drives),
    PSUs: validatePart({ ...inputs.PSUs, mtbfHours: form.psus.mtbfHours }),
    Optics: validatePart(inputs.Optics),
    GPUs: [
      ...validatePart(inputs.GPUs),
      ...(gpuP.gpusPerBoard >= 1 ? [] : [{ field: "gpusPerBoard", message: "GPUs per board must be at least 1" }]),
      ...(isCustom && !(form.gpus.customAfrPct >= 0.01 && form.gpus.customAfrPct <= 100)
        ? [{ field: "customAfr", message: "Per-GPU AFR must be between 0.01% and 100%" }]
        : []),
      ...(isCustom && !(form.gpus.customBoardPrice > 0)
        ? [{ field: "customBoardPrice", message: "Board price must be greater than 0" }]
        : []),
    ],
  };
  const err = (cls: keyof typeof issues, field: string) =>
    issues[cls].find((i) => i.field === field)?.message;
  const valid = Object.values(issues).every((l) => l.length === 0);

  const drivesResult = computePart(inputs.Drives);
  const psusResult = computePart(inputs.PSUs);
  const opticsResult = computePart(inputs.Optics);
  const gpusResult = computePart(inputs.GPUs);
  const rows: NamedResult[] = [
    { name: "Drives (HDD)", result: drivesResult },
    { name: "PSUs", result: psusResult },
    { name: "Optics (800G)", result: opticsResult },
    { name: gpuName, result: gpusResult },
  ];

  const costs = {
    "Drives (HDD)": form.drives.unitCost,
    PSUs: form.psus.unitCost,
    "Optics (800G)": opticsCost,
    [gpuName]: inputs.GPUs.unitCost,
  };
  const targets = {
    "Drives (HDD)": form.drives.targetFillPct / 100,
    PSUs: form.psus.targetFillPct / 100,
    "Optics (800G)": form.optics.targetFillPct / 100,
    [gpuName]: form.gpus.targetFillPct / 100,
  };

  const set = <K extends keyof FormState>(key: K, patch: Partial<FormState[K]>) =>
    setForm((f) => ({ ...DEFAULTS, ...f, [key]: { ...DEFAULTS[key], ...f[key], ...patch } }));

  const managedComponents =
    form.drives.fleetSize + form.psus.fleetSize + form.optics.fleetSize + form.gpus.gpusInstalled;
  const expectedFailures = rows.reduce((sum, row) => sum + row.result.expectedFailuresPerYear, 0);
  const recommendedSpares = rows.reduce((sum, row) => sum + (row.result.stock ?? 0), 0);
  const reserveCapital = rows.some((row) => row.result.capital === null)
    ? null
    : rows.reduce((sum, row) => sum + (row.result.capital ?? 0), 0);
  const summaryMetrics = [
    {
      label: "Managed components",
      value: managedComponents.toLocaleString("en-US"),
      note: "Across four critical classes",
      icon: Boxes,
    },
    {
      label: "Expected failures / year",
      value: expectedFailures.toLocaleString("en-US", { maximumFractionDigits: 1 }),
      note: "Annualized from current assumptions",
      icon: Activity,
    },
    {
      label: "Recommended spares",
      value: recommendedSpares.toLocaleString("en-US"),
      note: "Poisson base-stock recommendation",
      icon: ShieldCheck,
    },
    {
      label: "Reserve capital",
      value:
        reserveCapital === null
          ? "—"
          : reserveCapital.toLocaleString("en-US", {
              style: "currency",
              currency: "USD",
              maximumFractionDigits: 0,
            }),
      note: "Estimated inventory investment",
      icon: CircleDollarSign,
    },
  ];

  return (
    <div
      className={`min-h-screen bg-background text-foreground ${theme === "dark" ? "dark" : ""}`}
    >
      <SplashScreen />
      <header className="border-b border-border bg-card">
        <div className="relative mx-auto flex max-w-7xl flex-col items-center px-6 py-4">
          <img
            src={panthalassaLogo}
            alt="Panthalassa"
            className="brand-logo h-auto w-44 sm:w-52"
          />
          <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            OPERATIONS INTELLIGENCE
          </div>
          <Button
            variant="outline"
            size="sm"
            className="absolute right-6 top-1/2 -translate-y-1/2 gap-2"
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            aria-pressed={theme === "dark"}
            onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
          >
            {theme === "light" ? (
              <Moon aria-hidden="true" />
            ) : (
              <Sun aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {theme === "light" ? "Dark" : "Light"} mode
            </span>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-10 px-6 py-10">
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">
                Inventory planning · Data center operations
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                Spares intelligence
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                Plan resilient inventory across Panthalassa infrastructure. Model critical
                components, balance service levels with reserve capital, and validate decisions
                with scenario simulation.
              </p>
            </div>
            <div
              className={
                "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium " +
                (valid
                  ? "border-success/20 bg-success/5 text-success"
                  : "border-warning/30 bg-warning/10 text-warning")
              }
            >
              <span
                className={"h-1.5 w-1.5 rounded-full " + (valid ? "bg-success" : "bg-warning")}
              />
              Model {valid ? "ready" : "needs attention"}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {summaryMetrics.map(({ label, value, note, icon: Icon }) => (
              <div
                className="rounded-lg border border-border bg-card p-4 shadow-sm"
                key={label}
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">{label}</p>
                  <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                </div>
                <p className="mt-3 font-mono text-2xl font-semibold tracking-tight">
                  {valid ? value : "—"}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Inputs
            </h2>
            <Button variant="outline" size="sm" onClick={() => setForm(DEFAULTS)}>
              <RotateCcw /> Reset to defaults
            </Button>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            <div className={CARD_CLASS}>
              <h3 className="mb-4 font-semibold">Drives (HDD)</h3>
              <div className="space-y-3">
                <NumberField
                  label="Fleet size"
                  value={form.drives.fleetSize}
                  onChange={(v) => set("drives", { fleetSize: v })}
                  error={err("Drives", "fleetSize")}
                />
                <NumberField
                  label="Annual failure rate"
                  suffix="%"
                  step={0.01}
                  value={form.drives.afrPct}
                  onChange={(v) => set("drives", { afrPct: v })}
                  source="Backblaze Drive Stats 2025"
                  error={err("Drives", "afr")}
                />
                <NumberField
                  label="Lead time"
                  suffix="weeks"
                  value={form.drives.leadTimeWeeks}
                  onChange={(v) => set("drives", { leadTimeWeeks: v })}
                  error={err("Drives", "leadTimeWeeks")}
                />
                <NumberField
                  label="Target fill rate"
                  suffix="%"
                  step={0.1}
                  value={form.drives.targetFillPct}
                  onChange={(v) => set("drives", { targetFillPct: v })}
                  error={err("Drives", "targetFillRate")}
                />
                <NumberField
                  label="Unit cost"
                  suffix="$"
                  step={0.01}
                  value={form.drives.unitCost}
                  onChange={(v) => set("drives", { unitCost: v })}
                  error={err("Drives", "unitCost")}
                />
              </div>
            </div>

            <div className={CARD_CLASS}>
              <h3 className="mb-4 font-semibold">PSUs</h3>
              <div className="space-y-3">
                <NumberField
                  label="Fleet size"
                  value={form.psus.fleetSize}
                  onChange={(v) => set("psus", { fleetSize: v })}
                  error={err("PSUs", "fleetSize")}
                />
                <NumberField
                  label="MTBF"
                  suffix="hours"
                  step={1000}
                  value={form.psus.mtbfHours}
                  onChange={(v) => set("psus", { mtbfHours: v })}
                  source="Artesyn CSU2000AP datasheet"
                  error={err("PSUs", "mtbfHours")}
                />
                <div className="space-y-1">
                  <label className="flex items-baseline justify-between text-xs font-medium">
                    <span>Annual failure rate</span>
                    <span className="text-muted-foreground">computed</span>
                  </label>
                  <div className="flex h-9 items-center rounded-md border border-input bg-muted px-3 font-mono text-sm text-muted-foreground">
                    {Number.isFinite(psuAfrValue) ? (psuAfrValue * 100).toFixed(2) + "%" : "—"}
                  </div>
                  <p className="text-[11px] leading-tight text-muted-foreground">
                    Derived from MTBF: 1 − e^(−8760 / MTBF)
                  </p>
                </div>
                <NumberField
                  label="Lead time"
                  suffix="weeks"
                  value={form.psus.leadTimeWeeks}
                  onChange={(v) => set("psus", { leadTimeWeeks: v })}
                  error={err("PSUs", "leadTimeWeeks")}
                />
                <NumberField
                  label="Target fill rate"
                  suffix="%"
                  step={0.1}
                  value={form.psus.targetFillPct}
                  onChange={(v) => set("psus", { targetFillPct: v })}
                  error={err("PSUs", "targetFillRate")}
                />
                <NumberField
                  label="Unit cost"
                  suffix="$"
                  step={0.01}
                  value={form.psus.unitCost}
                  onChange={(v) => set("psus", { unitCost: v })}
                  error={err("PSUs", "unitCost")}
                />
              </div>
            </div>

            <div className={CARD_CLASS}>
              <h3 className="mb-4 font-semibold">Optics (800G transceivers)</h3>
              <div className="space-y-3">
                <NumberField
                  label="Fleet size"
                  value={form.optics.fleetSize}
                  onChange={(v) => set("optics", { fleetSize: v })}
                  error={err("Optics", "fleetSize")}
                />
                <NumberField
                  label="Annual failure rate"
                  suffix="%"
                  step={0.1}
                  value={form.optics.afrPct}
                  onChange={(v) => set("optics", { afrPct: v })}
                  source="Planner assumption (unsourced)"
                  sourceTone="warning"
                  error={err("Optics", "afr")}
                />
                <NumberField
                  label="Lead time"
                  suffix="weeks"
                  value={form.optics.leadTimeWeeks}
                  onChange={(v) => set("optics", { leadTimeWeeks: v })}
                  error={err("Optics", "leadTimeWeeks")}
                />
                <NumberField
                  label="Target fill rate"
                  suffix="%"
                  step={0.1}
                  value={form.optics.targetFillPct}
                  onChange={(v) => set("optics", { targetFillPct: v })}
                  error={err("Optics", "targetFillRate")}
                />
                <div className="space-y-1">
                  <label className="block text-xs font-medium">Unit cost</label>
                  <div className="flex gap-2">
                    {(["generic", "branded"] as const).map((k) => (
                      <button
                        key={k}
                        onClick={() => set("optics", { pricing: k })}
                        className={
                          "flex-1 rounded-md border px-3 py-2 text-xs font-medium transition-colors " +
                          (form.optics.pricing === k
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-card hover:bg-accent")
                        }
                      >
                        {k === "generic" ? "Generic" : "Branded"}
                        <span className="ml-1 font-mono">
                          ${OPTICS_PRICES[k].toLocaleString("en-US", { minimumFractionDigits: 2 })}
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] leading-tight text-muted-foreground">
                    Prices checked 2026-09-24
                  </p>
                </div>
              </div>
            </div>


            <div className={CARD_CLASS}>
              <h3 className="mb-4 font-semibold">{gpuName}</h3>
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium" htmlFor="gpu-model">GPU model</label>
                  <select
                    id="gpu-model"
                    value={form.gpus.model}
                    onChange={(e) => set("gpus", { model: e.target.value === "custom" ? "custom" : "h100" })}
                    className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                  >
                    <option value="h100">NVIDIA H100 SXM (sourced)</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <NumberField
                  label="GPUs installed"
                  value={form.gpus.gpusInstalled}
                  onChange={(v) => set("gpus", { gpusInstalled: v })}
                  source={`= ${(form.gpus.gpusInstalled / (gpuP.gpusPerBoard || 1)).toLocaleString("en-US", { maximumFractionDigits: 2 })} HGX boards`}
                  error={err("GPUs", "fleetSize")}
                />
                <div className="space-y-1">
                  <label className="block text-xs font-medium">Sparing unit</label>
                  <div className="flex gap-2">
                    {(["module", "board"] as const).map((k) => (
                      <button
                        key={k}
                        onClick={() => set("gpus", { unit: k })}
                        className={
                          "flex-1 rounded-md border px-3 py-2 text-xs font-medium transition-colors " +
                          (form.gpus.unit === k
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-card hover:bg-accent")
                        }
                      >
                        {k === "module" ? "Module" : "Board"}
                      </button>
                    ))}
                  </div>
                  <p className="font-mono text-[11px] leading-tight text-muted-foreground">
                    Unit cost{" "}
                    {"$" + inputs.GPUs.unitCost.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                    {form.gpus.unit === "module" ? ` (board price / ${gpuP.gpusPerBoard} - proxy)` : ""}
                  </p>
                  {form.gpus.unit === "board" && (
                    <p className="font-mono text-[11px] leading-tight text-muted-foreground">
                      {(boardAfr(gpuP.gpuAfr, gpuP.gpusPerBoard) * 100).toFixed(2)}% per board per year
                    </p>
                  )}
                </div>
                {isCustom ? (
                  <>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium" htmlFor="gpu-name">GPU model name</label>
                      <input
                        id="gpu-name"
                        type="text"
                        maxLength={40}
                        value={form.gpus.customName}
                        onChange={(e) => set("gpus", { customName: e.target.value })}
                        className="h-9 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground shadow-sm focus:border-ring focus:outline-none focus:ring-1 focus:ring-ring"
                      />
                    </div>
                    <NumberField
                      label="Per-GPU AFR"
                      suffix="%"
                      step={0.01}
                      value={form.gpus.customAfrPct}
                      onChange={(v) => set("gpus", { customAfrPct: v })}
                      error={err("GPUs", "customAfr") ?? err("GPUs", "afr")}
                    />
                    <NumberField
                      label="GPUs per board"
                      value={form.gpus.customGpusPerBoard}
                      onChange={(v) => set("gpus", { customGpusPerBoard: v })}
                      error={err("GPUs", "gpusPerBoard")}
                    />
                    <NumberField
                      label="Board price"
                      suffix="$"
                      step={100}
                      value={form.gpus.customBoardPrice}
                      onChange={(v) => set("gpus", { customBoardPrice: v })}
                      error={err("GPUs", "customBoardPrice") ?? err("GPUs", "unitCost")}
                    />
                    <p className="text-[11px] leading-tight text-warning">User-entered values - not sourced.</p>
                  </>
                ) : (
                  <>
                <NumberField
                  label="GPUs per HGX board"
                  value={form.gpus.gpusPerBoard}
                  onChange={(v) => set("gpus", { gpusPerBoard: v })}
                  error={err("GPUs", "gpusPerBoard")}
                />
                <NumberField
                  label="HGX H100 8-GPU board price"
                  suffix="$"
                  step={100}
                  value={form.gpus.boardPrice}
                  onChange={(v) => set("gpus", { boardPrice: v })}
                  source="Network Outlet list price, checked 2026-09-25"
                  error={err("GPUs", "unitCost")}
                />
                <div className="space-y-1">
                  <label className="flex items-baseline justify-between text-xs font-medium">
                    <span>Per-GPU AFR</span>
                    <span className="text-muted-foreground">computed</span>
                  </label>
                  <div className="flex h-9 items-center rounded-md border border-input bg-muted px-3 font-mono text-sm text-muted-foreground">
                    {(GPU_AFR * 100).toFixed(2)}%
                  </div>
                  <p className="text-[11px] leading-tight text-warning">
                    Derived from Meta Llama 3 run: (148 + 72) / 16,384 GPUs × 365 / 54 days. Interruption rate - likely an upper bound for physical replacements.
                  </p>
                </div>
                  </>
                )}
                <NumberField
                  label="Lead time"
                  suffix="weeks"
                  value={form.gpus.leadTimeWeeks}
                  onChange={(v) => set("gpus", { leadTimeWeeks: v })}
                  error={err("GPUs", "leadTimeWeeks")}
                />
                <NumberField
                  label="Target fill rate"
                  suffix="%"
                  step={0.1}
                  value={form.gpus.targetFillPct}
                  onChange={(v) => set("gpus", { targetFillPct: v })}
                  error={err("GPUs", "targetFillRate")}
                />
              </div>
            </div>
          </div>
        </section>

        {!valid ? (
          <div className="rounded-lg border border-destructive bg-destructive/5 p-5">
            <p className="text-sm font-semibold text-destructive">
              Fix the highlighted inputs to see results
            </p>
            <ul className="mt-2 space-y-1 text-sm text-destructive">
              {Object.entries(issues).flatMap(([cls, list]) =>
                list.map((i) => (
                  <li key={cls + i.field}>
                    {cls}: {i.message}
                  </li>
                )),
              )}
            </ul>
          </div>
        ) : (
          <>
            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Results
              </h2>
              <ResultsTable rows={rows} />
            </section>

            <PortfolioAnalytics
              parts={[
                { id: "drives", name: "Drives (HDD)", input: inputs.Drives, result: drivesResult },
                { id: "psus", name: "PSUs", input: inputs.PSUs, result: psusResult },
                { id: "optics", name: "Optics (800G)", input: inputs.Optics, result: opticsResult },
                { id: "gpus", name: gpuName, input: inputs.GPUs, result: gpusResult },
              ]}
            />

            <PoissonVsNormal rows={rows} costs={costs} targets={targets} />

            <OpticsPriceComparison
              drives={drivesResult}
              psus={psusResult}
              gpus={gpusResult}
              opticsStock={opticsResult.stock}
            />

            <OpticsSensitivity optics={inputs.Optics} />

            <GpuSparingUnitComparison params={gpuP} custom={isCustom} />

            <section>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Simulation
              </h2>
              <SimulationPanel
                classes={[
                  { name: "Drives (HDD)", input: inputs.Drives, result: drivesResult },
                  { name: "PSUs", input: inputs.PSUs, result: psusResult },
                  { name: "Optics (800G)", input: inputs.Optics, result: opticsResult },
                  { name: gpuName, input: inputs.GPUs, result: gpusResult },
                ]}
              />
            </section>

            <SelfCheckPanel />
          </>
        )}
      </main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          Fleet sizes and lead times are sample values. Prices checked 2026-09-24/25. Optics AFR is an
          unsourced planner assumption. GPU AFR (H100) is derived from interruption data and is likely an upper bound; Custom GPU values are user-entered.
          <span className="shrink-0 font-mono uppercase tracking-wider">
            Panthalassa · Operations intelligence
          </span>
        </div>
      </footer>
    </div>
  );
}
