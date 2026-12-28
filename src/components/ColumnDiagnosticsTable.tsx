"use client";

import { Fragment, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Filter,
  Search,
  Table2,
} from "lucide-react";
import {
  ANOMALY_CATEGORY_LABELS,
  COLUMN_TYPE_LABELS,
  ColumnProfile,
} from "@/lib/auditor";

interface ColumnDiagnosticsTableProps {
  columns: ColumnProfile[];
}

export function ColumnDiagnosticsTable({ columns }: ColumnDiagnosticsTableProps) {
  const [search, setSearch] = useState("");
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [expandedCol, setExpandedCol] = useState<string | null>(
    () => columns.find((c) => c.sampleIssues.length > 0)?.name ?? null
  );

  const filteredColumns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return columns.filter((col) => {
      if (onlyIssues && col.totalAnomalies === 0) return false;
      if (q && !col.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [columns, search, onlyIssues]);

  return (
    <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#424754]/70 dark:bg-[#131B2E] dark:shadow-none">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-[#2563EB] dark:text-[#4D8EFF]" />
            <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-white sm:text-lg">
              Diagnóstico por Columna
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#475569] dark:text-[#94A3B8]">
            Haz clic en cualquier columna para desplegar estadísticas y ejemplos reales de filas
            con error.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar columna..."
              className="w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] py-1.5 pr-3 pl-8 font-mono text-xs text-[#0F172A] placeholder-[#64748B] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-[#424754] dark:bg-[#0B1326] dark:text-white dark:focus:border-[#4D8EFF] sm:w-48"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyIssues((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              onlyIssues
                ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] dark:border-[#4D8EFF] dark:bg-[#4D8EFF]/15 dark:text-[#93C5FD]"
                : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#94A3B8] hover:text-[#0F172A] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#CBD5E1] dark:hover:border-[#94A3B8]"
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            Solo con alertas
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] dark:border-[#424754]/60">
        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#475569] uppercase dark:border-[#424754]/70 dark:bg-[#171F33] dark:text-[#94A3B8]">
              <th className="w-8 px-3 py-3" aria-label="Expandir" />
              <th className="px-3 py-3">Columna</th>
              <th className="px-3 py-3">Tipo Inferido</th>
              <th className="px-3 py-3 text-right">% Nulos</th>
              <th className="px-3 py-3 text-right">Únicos</th>
              <th className="px-3 py-3 text-right">Duplicados</th>
              <th className="px-3 py-3 text-right">Outliers</th>
              <th className="px-3 py-3 text-right">Fechas / Fmt</th>
              <th className="px-3 py-3">Ejemplo de Hallazgo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#424754]/40">
            {filteredColumns.map((col) => {
              const isExpanded = expandedCol === col.name;
              const firstExample = col.sampleIssues[0];
              const fmtAndDates =
                col.invalidDateCount +
                col.formatIssueCount +
                col.crossColumnIssueCount;

              return (
                <Fragment key={col.name}>
                  <tr
                    onClick={() =>
                      setExpandedCol(isExpanded ? null : col.name)
                    }
                    className={`cursor-pointer transition hover:bg-[#F8FAFC] dark:hover:bg-[#171F33]/80 ${
                      isExpanded ? "bg-[#F8FAFC] dark:bg-[#171F33]/90" : ""
                    }`}
                  >
                    <td className="px-3 py-3 text-[#64748B]">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-[#2563EB] dark:text-[#4D8EFF]" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono font-semibold text-[#0F172A] dark:text-white">
                      {col.name}
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] text-[#475569] dark:border-[#424754]/80 dark:bg-[#0B1326] dark:text-[#CBD5E1]">
                        {COLUMN_TYPE_LABELS[col.inferredType]}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          col.nullRate > 5
                            ? "font-semibold text-[#D97706] dark:text-[#FBBF24]"
                            : col.nullRate > 0
                              ? "text-[#475569] dark:text-[#CBD5E1]"
                              : "font-medium text-[#059669] dark:text-[#4EDEA3]"
                        }
                      >
                        {col.nullRate.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-[#0F172A] dark:text-[#E6ECF8]">
                      {col.uniqueCount.toLocaleString("es-ES")}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          col.duplicateCount > 0
                            ? "font-semibold text-[#E11D48] dark:text-[#FB7185]"
                            : "text-[#94A3B8] dark:text-[#64748B]"
                        }
                      >
                        {col.duplicateCount}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          col.outlierCount > 0
                            ? "font-semibold text-[#2563EB] dark:text-[#4D8EFF]"
                            : "text-[#94A3B8] dark:text-[#64748B]"
                        }
                      >
                        {col.outlierCount}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      <span
                        className={
                          fmtAndDates > 0
                            ? "font-semibold text-[#D97706] dark:text-[#FBBF24]"
                            : "text-[#94A3B8] dark:text-[#64748B]"
                        }
                      >
                        {fmtAndDates}
                      </span>
                    </td>
                    <td className="max-w-[260px] truncate px-3 py-3 font-mono text-[11px] text-[#475569] dark:text-[#94A3B8]">
                      {firstExample ? (
                        <span>
                          <span className="font-semibold text-[#2563EB] dark:text-[#4D8EFF]">
                            #{firstExample.rowIndex}
                          </span>{" "}
                          <span className="font-medium text-[#0F172A] dark:text-[#E6ECF8]">
                            &quot;{firstExample.rawValue}&quot;
                          </span>{" "}
                          — {firstExample.message}
                        </span>
                      ) : (
                        <span className="font-medium text-[#059669] dark:text-[#4EDEA3]">
                          Sin anomalías
                        </span>
                      )}
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className="bg-[#F8FAFC] dark:bg-[#0B1326]/75">
                      <td colSpan={9} className="px-4 py-4">
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
                            <span className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#131B2E] dark:text-[#CBD5E1]">
                              Completitud:{" "}
                              <strong className="text-[#059669] dark:text-[#4EDEA3]">
                                {col.completeness.toFixed(1)}%
                              </strong>
                            </span>
                            <span className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#131B2E] dark:text-[#CBD5E1]">
                              Total alertas:{" "}
                              <strong className="text-[#0F172A] dark:text-white">
                                {col.totalAnomalies}
                              </strong>
                            </span>
                            {col.dominantDateFormat && (
                              <span className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#131B2E] dark:text-[#CBD5E1]">
                                Formato dominante:{" "}
                                <strong className="text-[#2563EB] dark:text-[#4D8EFF]">
                                  {col.dominantDateFormat}
                                </strong>
                              </span>
                            )}
                            {col.numericStats && (
                              <>
                                <span className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#131B2E] dark:text-[#CBD5E1]">
                                  Min / Mediana / Máx:{" "}
                                  <strong className="text-[#0F172A] dark:text-white">
                                    {col.numericStats.min.toLocaleString("en-US")} /{" "}
                                    {col.numericStats.median.toLocaleString("en-US")} /{" "}
                                    {col.numericStats.max.toLocaleString("en-US")}
                                  </strong>
                                </span>
                                <span className="rounded border border-[#E2E8F0] bg-white px-2.5 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#131B2E] dark:text-[#CBD5E1]">
                                  IQR:{" "}
                                  <strong className="text-[#2563EB] dark:text-[#4D8EFF]">
                                    [{col.numericStats.lowerFence.toFixed(1)},{" "}
                                    {col.numericStats.upperFence.toFixed(1)}]
                                  </strong>
                                </span>
                              </>
                            )}
                          </div>

                          {col.sampleIssues.length > 0 ? (
                            <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white dark:border-[#424754]/60 dark:bg-[#131B2E]">
                              <table className="w-full min-w-[600px] border-collapse text-left text-[11px]">
                                <thead>
                                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] dark:border-[#424754]/60 dark:bg-[#171F33] dark:text-[#94A3B8]">
                                    <th className="px-3 py-2">Fila</th>
                                    <th className="px-3 py-2">Valor Detectado</th>
                                    <th className="px-3 py-2">Categoría</th>
                                    <th className="px-3 py-2">Detalle Técnico</th>
                                    <th className="px-3 py-2">Sugerencia</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#424754]/35">
                                  {col.sampleIssues.slice(0, 6).map((issue) => (
                                    <tr key={issue.id}>
                                      <td className="px-3 py-2 font-mono font-medium tabular-nums text-[#2563EB] dark:text-[#4D8EFF]">
                                        #{issue.rowIndex}
                                      </td>
                                      <td className="px-3 py-2 font-mono font-medium text-[#0F172A] dark:text-white">
                                        {issue.rawValue}
                                      </td>
                                      <td className="px-3 py-2 text-[#475569] dark:text-[#CBD5E1]">
                                        {ANOMALY_CATEGORY_LABELS[issue.category]}
                                      </td>
                                      <td className="px-3 py-2 text-[#0F172A] dark:text-[#E6ECF8]">
                                        {issue.message}
                                      </td>
                                      <td className="px-3 py-2 font-mono font-medium text-[#059669] dark:text-[#4EDEA3]">
                                        {issue.suggestion ?? "—"}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p className="font-mono text-xs font-medium text-[#059669] dark:text-[#4EDEA3]">
                              ✓ Esta columna cumple las reglas de calidad y no presenta anomalías.
                            </p>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}

            {filteredColumns.length === 0 && (
              <tr>
                <td
                  colSpan={9}
                  className="px-4 py-8 text-center text-xs text-[#475569] dark:text-[#94A3B8]"
                >
                  No hay columnas que coincidan con el filtro actual.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
