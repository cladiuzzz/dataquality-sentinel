"use client";

import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  Layers,
  TrendingUp,
} from "lucide-react";
import { AuditResult } from "@/lib/auditor";

interface KpiGridProps {
  baselineAudit: AuditResult;
  activeAudit: AuditResult;
  removedDuplicatesCount: number;
}

export function KpiGrid({
  baselineAudit,
  activeAudit,
  removedDuplicatesCount,
}: KpiGridProps) {
  const scoreDelta = Number(
    (activeAudit.healthScore - baselineAudit.healthScore).toFixed(1)
  );
  const anomalyDelta = activeAudit.totalAnomalies - baselineAudit.totalAnomalies;

  const statusStyles =
    activeAudit.healthStatus === "Óptimo"
      ? {
          badge: "border-[#4EDEA3]/40 bg-[#4EDEA3]/15 text-[#4EDEA3]",
          text: "text-[#4EDEA3]",
          bar: "bg-[#4EDEA3]",
        }
      : activeAudit.healthStatus === "Revisión"
        ? {
            badge: "border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FBBF24]",
            text: "text-[#FBBF24]",
            bar: "bg-[#F59E0B]",
          }
        : {
            badge: "border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#FB7185]",
            text: "text-[#FB7185]",
            bar: "bg-[#F43F5E]",
          };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* KPI 1: Health Score */}
      <div className="flex flex-col justify-between rounded-xl border border-[#424754]/70 bg-[#131B2E] p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#94A3B8] uppercase">
            Score de Salud
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyles.badge}`}
          >
            <Activity className="h-3 w-3" />
            {activeAudit.healthStatus}
          </span>
        </div>

        <div className="mt-3 flex items-baseline gap-2.5">
          <span
            className={`font-display tabular-nums text-3xl font-bold tracking-tight sm:text-4xl ${statusStyles.text}`}
          >
            {activeAudit.healthScore.toFixed(1)}%
          </span>
          {scoreDelta > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#4EDEA3]/15 px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#4EDEA3]">
              <TrendingUp className="h-3 w-3" />+{scoreDelta.toFixed(1)}
            </span>
          )}
        </div>

        <div className="mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B1326]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${statusStyles.bar}`}
              style={{ width: `${Math.min(100, Math.max(0, activeAudit.healthScore))}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#94A3B8] tabular-nums">
            <span>Base: {baselineAudit.healthScore.toFixed(1)}%</span>
            <span>Meta BI: ≥85%</span>
          </div>
        </div>
      </div>

      {/* KPI 2: Rows & Columns */}
      <div className="flex flex-col justify-between rounded-xl border border-[#424754]/70 bg-[#131B2E] p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#94A3B8] uppercase">
            Filas y Columnas
          </span>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#171F33] text-[#4D8EFF]">
            <Layers className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-display tabular-nums text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {activeAudit.totalRows.toLocaleString("es-ES")}
          </span>
          <span className="font-mono text-xs text-[#94A3B8]">filas</span>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-1 border-t border-[#424754]/40 pt-2.5 font-mono text-[11px] text-[#94A3B8] tabular-nums">
          <span>
            <strong className="text-[#E6ECF8]">{activeAudit.totalColumns}</strong> cols ·{" "}
            {activeAudit.totalCells.toLocaleString("es-ES")} celdas
          </span>
          {removedDuplicatesCount > 0 && (
            <span className="text-[#4EDEA3]">-{removedDuplicatesCount} dup.</span>
          )}
        </div>
      </div>

      {/* KPI 3: Total Anomalies by Severity */}
      <div className="flex flex-col justify-between rounded-xl border border-[#424754]/70 bg-[#131B2E] p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#94A3B8] uppercase">
            Anomalías Detectadas
          </span>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#171F33] text-[#F59E0B]">
            <AlertOctagon className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="font-display tabular-nums text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {activeAudit.totalAnomalies.toLocaleString("es-ES")}
          </span>
          {anomalyDelta < 0 && (
            <span className="rounded-md bg-[#4EDEA3]/15 px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#4EDEA3]">
              {anomalyDelta.toLocaleString("es-ES")}
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-1.5 font-mono text-[11px] tabular-nums">
          <span className="rounded border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-1.5 py-0.5 text-[#FDA4AF]">
            Crít: {activeAudit.anomaliesBySeverity.critical}
          </span>
          <span className="rounded border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-1.5 py-0.5 text-[#FCD34D]">
            Med: {activeAudit.anomaliesBySeverity.medium}
          </span>
          <span className="rounded border border-[#4D8EFF]/35 bg-[#4D8EFF]/10 px-1.5 py-0.5 text-[#93C5FD]">
            Lev: {activeAudit.anomaliesBySeverity.low}
          </span>
        </div>
      </div>

      {/* KPI 4: % Clean Rows for Power BI */}
      <div className="flex flex-col justify-between rounded-xl border border-[#424754]/70 bg-[#131B2E] p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-[#94A3B8] uppercase">
            Filas Limpias Power BI
          </span>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#171F33] text-[#4EDEA3]">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-2.5">
          <span className="font-display tabular-nums text-3xl font-bold tracking-tight text-[#4EDEA3] sm:text-4xl">
            {activeAudit.cleanRowsPercentage.toFixed(1)}%
          </span>
          {activeAudit.cleanRowsPercentage > baselineAudit.cleanRowsPercentage && (
            <span className="rounded-md bg-[#4EDEA3]/15 px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#4EDEA3]">
              +
              {(
                activeAudit.cleanRowsPercentage - baselineAudit.cleanRowsPercentage
              ).toFixed(1)}
              pp
            </span>
          )}
        </div>

        <div className="mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B1326]">
            <div
              className="h-full rounded-full bg-[#4EDEA3] transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(0, activeAudit.cleanRowsPercentage))}%`,
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#94A3B8] tabular-nums">
            <span>
              {activeAudit.cleanRowsCount.toLocaleString("es-ES")} /{" "}
              {activeAudit.totalRows.toLocaleString("es-ES")} listas
            </span>
            <span>{activeAudit.dirtyRowsCount} con alerta</span>
          </div>
        </div>
      </div>
    </div>
  );
}
