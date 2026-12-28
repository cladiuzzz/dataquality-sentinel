"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  GitCompare,
  Trash2,
} from "lucide-react";
import { RowChangePreview } from "@/lib/auditor";

interface BeforeAfterPreviewProps {
  rowChanges: RowChangePreview[];
  totalChangedRows: number;
  truncated: boolean;
}

const PAGE_SIZE = 10;

export function BeforeAfterPreview({
  rowChanges,
  totalChangedRows,
  truncated,
}: BeforeAfterPreviewProps) {
  const [filter, setFilter] = useState<"all" | "modified" | "removed">("all");
  const [page, setPage] = useState(1);

  const modifiedCount = useMemo(
    () => rowChanges.filter((r) => r.status === "modified").length,
    [rowChanges]
  );
  const removedCount = useMemo(
    () => rowChanges.filter((r) => r.status === "removed").length,
    [rowChanges]
  );

  const filtered = useMemo(() => {
    if (filter === "all") return rowChanges;
    return rowChanges.filter((r) => r.status === filter);
  }, [rowChanges, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const items = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (totalChangedRows === 0) return null;

  return (
    <section className="min-w-0 rounded-xl border border-[#4EDEA3]/40 bg-[#131B2E] p-5">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <GitCompare className="h-4 w-4 text-[#4EDEA3]" />
            <h2 className="font-display text-base font-semibold text-white sm:text-lg">
              Vista Previa: Antes vs. Después
            </h2>
            <span className="rounded-full border border-[#4EDEA3]/40 bg-[#4EDEA3]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#4EDEA3]">
              {totalChangedRows.toLocaleString("es-ES")} filas impactadas
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Audita los cambios exactos que se aplicarán antes de exportar el dataset limpio.
            {truncated &&
              ` (Mostrando las primeras ${rowChanges.length.toLocaleString("es-ES")} filas impactadas)`}
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-[#424754]/70 bg-[#0B1326] p-1">
          {(
            [
              { key: "all", label: `Todos (${rowChanges.length})` },
              { key: "modified", label: `Modificadas (${modifiedCount})` },
              { key: "removed", label: `Eliminadas (${removedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setFilter(tab.key);
                setPage(1);
              }}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                filter === tab.key
                  ? "bg-[#4EDEA3] font-semibold text-[#0B1326]"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[#424754]/60">
        <table className="w-full min-w-[700px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#424754]/70 bg-[#171F33] text-[11px] font-semibold tracking-wider text-[#94A3B8] uppercase">
              <th className="w-20 px-3 py-2.5">Fila Orig.</th>
              <th className="w-36 px-3 py-2.5">Registro</th>
              <th className="w-28 px-3 py-2.5">Acción</th>
              <th className="px-3 py-2.5">Transformaciones (Antes → Después)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#424754]/40">
            {items.map((row) => (
              <tr
                key={`${row.status}-${row.originalRowIndex}`}
                className="hover:bg-[#171F33]/65"
              >
                <td className="px-3 py-2.5 font-mono tabular-nums text-[#4D8EFF]">
                  #{row.originalRowIndex}
                </td>
                <td className="max-w-[150px] truncate px-3 py-2.5 font-mono font-medium text-white">
                  {row.rowLabel}
                </td>
                <td className="px-3 py-2.5">
                  {row.status === "removed" ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#F43F5E]/40 bg-[#F43F5E]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#FDA4AF]">
                      <Trash2 className="h-3 w-3" />
                      Eliminada
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full border border-[#4EDEA3]/40 bg-[#4EDEA3]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4EDEA3]">
                      Modificada ({row.diffs.length})
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  {row.status === "removed" ? (
                    <span className="font-mono text-[11px] text-[#FDA4AF]">
                      {row.removalReason}
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {row.diffs.map((d, idx) => (
                        <div
                          key={`${row.originalRowIndex}-${d.column}-${idx}`}
                          className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-[#424754]/70 bg-[#0B1326] px-2 py-1 font-mono text-[11px]"
                        >
                          <span className="text-[#94A3B8]">{d.column}:</span>
                          <span className="rounded bg-[#F43F5E]/15 px-1.5 py-0.5 text-[#FDA4AF] line-through">
                            {d.before}
                          </span>
                          <ArrowRight className="h-3 w-3 shrink-0 text-[#4D8EFF]" />
                          <span className="rounded bg-[#4EDEA3]/15 px-1.5 py-0.5 font-semibold text-[#4EDEA3]">
                            {d.after}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2 font-mono text-xs text-[#94A3B8] tabular-nums">
          <span>
            Página {safePage} de {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#424754] bg-[#171F33] px-2.5 py-1 text-xs text-[#E6ECF8] transition hover:border-[#4D8EFF] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Anterior
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#424754] bg-[#171F33] px-2.5 py-1 text-xs text-[#E6ECF8] transition hover:border-[#4D8EFF] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Siguiente
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
