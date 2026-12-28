"use client";

import { useMemo, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Terminal } from "lucide-react";
import {
  ANOMALY_CATEGORY_LABELS,
  AnomalyCategory,
  AnomalyRecord,
  SeverityLevel,
} from "@/lib/auditor";

interface FindingsExplorerProps {
  anomalies: AnomalyRecord[];
  totalAnomalies: number;
  truncated: boolean;
  selectedCategory: AnomalyCategory | "all";
  onSelectCategory: (category: AnomalyCategory | "all") => void;
}

const PAGE_SIZE = 12;

export function FindingsExplorer({
  anomalies,
  totalAnomalies,
  truncated,
  selectedCategory,
  onSelectCategory,
}: FindingsExplorerProps) {
  const [severityFilter, setSeverityFilter] = useState<SeverityLevel | "all">("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    return anomalies.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (severityFilter !== "all" && item.severity !== severityFilter) return false;
      return true;
    });
  }, [anomalies, selectedCategory, severityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const categories: Array<{ key: AnomalyCategory | "all"; label: string }> = [
    { key: "all", label: "Todos" },
    { key: "duplicate", label: "Duplicados" },
    { key: "null", label: "Nulos" },
    { key: "invalid_date", label: "Fechas" },
    { key: "outlier", label: "Outliers" },
    { key: "format", label: "Formato" },
    { key: "cross_column", label: "Cruzadas" },
  ];

  return (
    <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#424754]/70 dark:bg-[#131B2E] dark:shadow-none">
      <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#059669] dark:text-[#4EDEA3]" />
            <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-white sm:text-lg">
              Bitácora de Hallazgos Técnicos
            </h2>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#475569] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#CBD5E1]">
              {filtered.length.toLocaleString("es-ES")} mostrados
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#475569] dark:text-[#94A3B8]">
            Inspección fila por fila de registros que afectan la carga a Power BI, SQL o ERP.
            {truncated &&
              ` (Mostrando los primeros ${anomalies.length.toLocaleString("es-ES")} de ${totalAnomalies.toLocaleString("es-ES")})`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1 dark:border-[#424754]/70 dark:bg-[#0B1326]">
            {categories.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.key);
                  setPage(1);
                }}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                  selectedCategory === cat.key
                    ? "bg-[#2563EB] font-semibold text-white dark:bg-[#4D8EFF] dark:text-[#0B1326]"
                    : "text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por severidad"
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value as SeverityLevel | "all");
              setPage(1);
            }}
            className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none dark:border-[#424754] dark:bg-[#0B1326] dark:text-[#E6ECF8] dark:focus:border-[#4D8EFF]"
          >
            <option value="all">Todas las severidades</option>
            <option value="critical">Solo Crítica</option>
            <option value="medium">Solo Media</option>
            <option value="low">Solo Leve</option>
          </select>
        </div>
      </div>

      {pageItems.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-lg border border-[#E2E8F0] dark:border-[#424754]/60">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#475569] uppercase dark:border-[#424754]/70 dark:bg-[#171F33] dark:text-[#94A3B8]">
                  <th className="px-3 py-2.5">Fila</th>
                  <th className="px-3 py-2.5">Columna</th>
                  <th className="px-3 py-2.5">Valor Original</th>
                  <th className="px-3 py-2.5">Tipo</th>
                  <th className="px-3 py-2.5">Severidad</th>
                  <th className="px-3 py-2.5">Hallazgo Técnico</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#424754]/40">
                {pageItems.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-[#F8FAFC] dark:hover:bg-[#171F33]/65"
                  >
                    <td className="px-3 py-2.5 font-mono font-medium tabular-nums text-[#2563EB] dark:text-[#4D8EFF]">
                      #{item.rowIndex}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#0F172A] dark:text-white">
                      {item.column}
                    </td>
                    <td className="max-w-[170px] truncate px-3 py-2.5 font-mono text-[#475569] dark:text-[#CBD5E1]">
                      {item.rawValue}
                    </td>
                    <td className="px-3 py-2.5 text-[#475569] dark:text-[#94A3B8]">
                      {ANOMALY_CATEGORY_LABELS[item.category]}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          item.severity === "critical"
                            ? "border-[#E11D48]/30 bg-[#FFF1F2] text-[#BE123C] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/15 dark:text-[#FDA4AF]"
                            : item.severity === "medium"
                              ? "border-[#D97706]/30 bg-[#FFFBEB] text-[#B45309] dark:border-[#F59E0B]/40 dark:bg-[#F59E0B]/15 dark:text-[#FCD34D]"
                              : "border-[#2563EB]/25 bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#4D8EFF]/40 dark:bg-[#4D8EFF]/15 dark:text-[#93C5FD]"
                        }`}
                      >
                        {item.severity === "critical"
                          ? "Crítica"
                          : item.severity === "medium"
                            ? "Media"
                            : "Leve"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[#0F172A] dark:text-[#E6ECF8]">
                      {item.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 font-mono text-xs text-[#475569] tabular-nums dark:text-[#94A3B8]">
            <span>
              Página {safePage} de {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#0F172A] transition hover:border-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#424754] dark:bg-[#171F33] dark:text-[#E6ECF8] dark:hover:border-[#4D8EFF]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs text-[#0F172A] transition hover:border-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#424754] dark:bg-[#171F33] dark:text-[#E6ECF8] dark:hover:border-[#4D8EFF]"
              >
                Siguiente
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-10 text-center dark:border-[#424754]/50 dark:bg-[#0B1326]/50">
          <AlertCircle className="mb-2 h-6 w-6 text-[#059669] dark:text-[#4EDEA3]" />
          <p className="text-sm font-medium text-[#0F172A] dark:text-white">
            Sin hallazgos para el filtro seleccionado
          </p>
          <p className="mt-1 text-xs text-[#475569] dark:text-[#94A3B8]">
            Las reglas de limpieza aplicadas resolvieron estas anomalías o no existen en el
            archivo.
          </p>
        </div>
      )}
    </section>
  );
}
