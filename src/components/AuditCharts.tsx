"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowUpDown, BarChart3, PieChart } from "lucide-react";
import {
  ANOMALY_CATEGORY_LABELS,
  AnomalyCategory,
  AuditResult,
  COLUMN_TYPE_LABELS,
} from "@/lib/auditor";
import { useTheme } from "./ThemeProvider";

interface AuditChartsProps {
  audit: AuditResult;
  activeCategoryFilter: AnomalyCategory | "all";
  onSelectCategory: (category: AnomalyCategory | "all") => void;
}

type SortMode = "asc" | "desc" | "original";

const LIGHT_CATEGORY_COLORS: Record<AnomalyCategory, string> = {
  duplicate: "#E11D48",
  null: "#D97706",
  invalid_date: "#7C3AED",
  outlier: "#2563EB",
  format: "#059669",
  cross_column: "#0891B2",
};

const DARK_CATEGORY_COLORS: Record<AnomalyCategory, string> = {
  duplicate: "#F43F5E",
  null: "#F59E0B",
  invalid_date: "#A855F7",
  outlier: "#4D8EFF",
  format: "#4EDEA3",
  cross_column: "#06B6D4",
};

const CATEGORY_SHORT_LABELS: Record<AnomalyCategory, string> = {
  duplicate: "Duplicados",
  null: "Nulos",
  invalid_date: "Fechas",
  outlier: "Outliers",
  format: "Formato",
  cross_column: "Cruzadas",
};

interface CompletenessDatum {
  name: string;
  shortName: string;
  completeness: number;
  nullCount: number;
  typeLabel: string;
}

interface ErrorDistDatum {
  category: AnomalyCategory;
  label: string;
  fullLabel: string;
  count: number;
  percentage: number;
  color: string;
}

export function AuditCharts({
  audit,
  activeCategoryFilter,
  onSelectCategory,
}: AuditChartsProps) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [sortMode, setSortMode] = useState<SortMode>("asc");

  const chartPalette = useMemo(
    () => ({
      grid: isDark ? "#424754" : "#CBD5E1",
      gridOpacity: isDark ? 0.35 : 0.65,
      axisLine: isDark ? "#424754" : "#CBD5E1",
      tickMuted: isDark ? "#94A3B8" : "#475569",
      tickLabel: isDark ? "#CBD5E1" : "#0F172A",
      cursorFill: isDark ? "rgba(77, 142, 255, 0.08)" : "rgba(37, 99, 235, 0.07)",
      highBar: isDark ? "#4EDEA3" : "#059669",
      midBar: isDark ? "#4D8EFF" : "#2563EB",
      lowBar: isDark ? "#F59E0B" : "#D97706",
      categoryColors: isDark ? DARK_CATEGORY_COLORS : LIGHT_CATEGORY_COLORS,
    }),
    [isDark]
  );

  const completenessData = useMemo<CompletenessDatum[]>(() => {
    const items = audit.columns.map((col) => ({
      name: col.name,
      shortName: col.name.length > 18 ? `${col.name.slice(0, 16)}…` : col.name,
      completeness: col.completeness,
      nullCount: col.nullCount,
      typeLabel: COLUMN_TYPE_LABELS[col.inferredType],
    }));

    if (sortMode === "asc") {
      return [...items].sort((a, b) => a.completeness - b.completeness);
    }
    if (sortMode === "desc") {
      return [...items].sort((a, b) => b.completeness - a.completeness);
    }
    return items;
  }, [audit.columns, sortMode]);

  const errorDistData = useMemo<ErrorDistDatum[]>(() => {
    const categories: AnomalyCategory[] = [
      "duplicate",
      "null",
      "invalid_date",
      "outlier",
      "format",
      "cross_column",
    ];
    const total = Math.max(1, audit.totalAnomalies);
    return categories.map((cat) => {
      const count = audit.anomaliesByCategory[cat];
      return {
        category: cat,
        label: CATEGORY_SHORT_LABELS[cat],
        fullLabel: ANOMALY_CATEGORY_LABELS[cat],
        count,
        percentage: Math.round((count / total) * 1000) / 10,
        color: chartPalette.categoryColors[cat],
      };
    });
  }, [audit.anomaliesByCategory, audit.totalAnomalies, chartPalette.categoryColors]);

  const cycleSort = () => {
    setSortMode((prev) =>
      prev === "asc" ? "desc" : prev === "desc" ? "original" : "asc"
    );
  };

  const sortLabel =
    sortMode === "asc"
      ? "Menor a mayor"
      : sortMode === "desc"
        ? "Mayor a menor"
        : "Orden original";

  const completenessHeight = Math.max(260, Math.min(460, completenessData.length * 30 + 36));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Chart 1: Column Completeness */}
      <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#424754]/70 dark:bg-[#131B2E] dark:shadow-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#059669] dark:text-[#4EDEA3]" />
              <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-white sm:text-base">
                Completitud por Columna
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#475569] dark:text-[#94A3B8]">
              Porcentaje de celdas válidas sin nulos ni placeholders
            </p>
          </div>

          <button
            type="button"
            onClick={cycleSort}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#CBD5E1] dark:hover:border-[#4D8EFF] dark:hover:text-white"
          >
            <ArrowUpDown className="h-3 w-3 text-[#2563EB] dark:text-[#4D8EFF]" />
            {sortLabel}
          </button>
        </div>

        <div className="w-full" style={{ height: completenessHeight }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={completenessData}
              layout="vertical"
              margin={{ top: 4, right: 18, left: 6, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={chartPalette.grid}
                strokeOpacity={chartPalette.gridOpacity}
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{
                  fill: chartPalette.tickMuted,
                  fontSize: 11,
                  fontFamily: "var(--font-geist-mono)",
                }}
                axisLine={{ stroke: chartPalette.axisLine }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="shortName"
                width={118}
                tick={{
                  fill: chartPalette.tickLabel,
                  fontSize: 11,
                  fontFamily: "var(--font-geist-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: chartPalette.cursorFill }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0].payload as CompletenessDatum;
                  return (
                    <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs shadow-lg dark:border-[#424754] dark:bg-[#0B1326]/95">
                      <p className="font-mono font-semibold text-[#0F172A] dark:text-white">
                        {item.name}
                      </p>
                      <p className="mt-1 font-mono font-medium tabular-nums text-[#059669] dark:text-[#4EDEA3]">
                        Completitud: {item.completeness.toFixed(1)}%
                      </p>
                      <p className="font-mono tabular-nums text-[#475569] dark:text-[#94A3B8]">
                        Nulos / Placeholders: {item.nullCount.toLocaleString("es-ES")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        Tipo inferido: {item.typeLabel}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="completeness" radius={[0, 5, 5, 0]} maxBarSize={18}>
                {completenessData.map((entry) => (
                  <Cell
                    key={entry.name}
                    fill={
                      entry.completeness >= 96
                        ? chartPalette.highBar
                        : entry.completeness >= 88
                          ? chartPalette.midBar
                          : chartPalette.lowBar
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Chart 2: Error Type Distribution */}
      <div className="flex min-w-0 flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#424754]/70 dark:bg-[#131B2E] dark:shadow-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <PieChart className="h-4 w-4 text-[#2563EB] dark:text-[#4D8EFF]" />
              <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-white sm:text-base">
                Distribución de Tipos de Error
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-[#475569] dark:text-[#94A3B8]">
              Haz clic en una barra para filtrar los hallazgos técnicos
            </p>
          </div>

          {activeCategoryFilter !== "all" && (
            <button
              type="button"
              onClick={() => onSelectCategory("all")}
              className="cursor-pointer rounded-lg border border-[#2563EB]/35 bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-medium text-[#2563EB] hover:bg-[#DBEAFE] dark:border-[#4D8EFF]/50 dark:bg-[#4D8EFF]/15 dark:text-[#93C5FD] dark:hover:bg-[#4D8EFF]/25"
            >
              Ver todos
            </button>
          )}
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={errorDistData}
              margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={chartPalette.grid}
                strokeOpacity={chartPalette.gridOpacity}
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: chartPalette.tickLabel, fontSize: 11 }}
                axisLine={{ stroke: chartPalette.axisLine }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{
                  fill: chartPalette.tickMuted,
                  fontSize: 11,
                  fontFamily: "var(--font-geist-mono)",
                }}
                axisLine={false}
                tickLine={false}
                width={42}
              />
              <Tooltip
                cursor={{ fill: chartPalette.cursorFill }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0].payload as ErrorDistDatum;
                  return (
                    <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs shadow-lg dark:border-[#424754] dark:bg-[#0B1326]/95">
                      <p className="font-semibold text-[#0F172A] dark:text-white">
                        {item.fullLabel}
                      </p>
                      <p className="mt-1 font-mono tabular-nums text-[#475569] dark:text-[#E6ECF8]">
                        Hallazgos: {item.count.toLocaleString("es-ES")} ({item.percentage}%)
                      </p>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="count"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
                className="cursor-pointer"
                onClick={(barData) => {
                  const cat = (barData as unknown as { category?: AnomalyCategory })
                    ?.category;
                  if (!cat) return;
                  onSelectCategory(activeCategoryFilter === cat ? "all" : cat);
                }}
              >
                {errorDistData.map((entry) => {
                  const isDimmed =
                    activeCategoryFilter !== "all" &&
                    activeCategoryFilter !== entry.category;
                  return (
                    <Cell
                      key={entry.category}
                      fill={entry.color}
                      fillOpacity={isDimmed ? 0.28 : 0.92}
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Compact Legend Pills */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#424754]/40 sm:grid-cols-3 xl:grid-cols-6">
          {errorDistData.map((item) => {
            const isSelected = activeCategoryFilter === item.category;
            return (
              <button
                key={item.category}
                type="button"
                onClick={() =>
                  onSelectCategory(isSelected ? "all" : item.category)
                }
                className={`flex cursor-pointer flex-col rounded-lg border px-2.5 py-1.5 text-left transition ${
                  isSelected
                    ? "border-[#2563EB] bg-[#EFF6FF] dark:border-[#4D8EFF] dark:bg-[#171F33]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1] dark:border-[#424754]/50 dark:bg-[#0B1326]/60 dark:hover:border-[#424754]"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    {item.label}
                  </span>
                </div>
                <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#0F172A] dark:text-white">
                  {item.count.toLocaleString("es-ES")}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
