"use client";

import {
  ArrowRight,
  Check,
  Download,
  FileCode2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { AuditResult, CleaningOutput, CleaningRules } from "@/lib/auditor";

interface CleaningRulesPanelProps {
  rules: CleaningRules;
  baselineAudit: AuditResult;
  cleaningOutput: CleaningOutput;
  onChangeRules: (next: CleaningRules) => void;
  onExportExcel: () => void;
  onExportHtml: () => void;
}

export function CleaningRulesPanel({
  rules,
  baselineAudit,
  cleaningOutput,
  onChangeRules,
  onExportExcel,
  onExportHtml,
}: CleaningRulesPanelProps) {
  const activeAudit = cleaningOutput.cleanedAudit;
  const activeCount = [
    rules.removeDuplicates,
    rules.trimAndNormalizeText,
    rules.standardizeDates,
    rules.cleanNumericText,
    rules.replaceNulls,
  ].filter(Boolean).length;

  const toggleAll = (enabled: boolean) => {
    onChangeRules({
      ...rules,
      removeDuplicates: enabled,
      trimAndNormalizeText: enabled,
      standardizeDates: enabled,
      cleanNumericText: enabled,
      replaceNulls: enabled,
    });
  };

  const ruleItems: Array<{
    key: keyof Pick<
      CleaningRules,
      | "removeDuplicates"
      | "trimAndNormalizeText"
      | "standardizeDates"
      | "cleanNumericText"
      | "replaceNulls"
    >;
    title: string;
    description: string;
    impactLabel: string;
  }> = [
    {
      key: "removeDuplicates",
      title: "Eliminar duplicados exactos y por ID",
      description: "Conserva la primera ocurrencia y purga claves repetidas.",
      impactLabel: rules.removeDuplicates
        ? `${cleaningOutput.removedDuplicatesCount} filas eliminadas`
        : `${baselineAudit.exactDuplicateRows + baselineAudit.duplicateIdRows} detectados`,
    },
    {
      key: "trimAndNormalizeText",
      title: "Recortar espacios y normalizar texto",
      description: 'Unifica variaciones como "Mecanica", "mecánica " y "MECANICA".',
      impactLabel: rules.trimAndNormalizeText
        ? `${cleaningOutput.normalizedTextCells} celdas normalizadas`
        : "Texto y categorías",
    },
    {
      key: "standardizeDates",
      title: "Estandarizar fechas a ISO YYYY-MM-DD",
      description: "Convierte DD/MM/YYYY y MM/DD/YYYY válidos a estándar ISO.",
      impactLabel: rules.standardizeDates
        ? `${cleaningOutput.standardizedDateCells} fechas estandarizadas`
        : "Formato mixto → ISO",
    },
    {
      key: "cleanNumericText",
      title: "Extraer números con texto incrustado",
      description: 'Limpia "$1,250.00", "450 USD" o "12 uds" a tipo numérico.',
      impactLabel: rules.cleanNumericText
        ? `${cleaningOutput.cleanedNumericCells} valores limpiados`
        : "Moneda y unidades",
    },
    {
      key: "replaceNulls",
      title: "Reemplazar nulos y placeholders",
      description: 'Imputa vacíos, "N/A", "-" y "null" con valor por defecto.',
      impactLabel: rules.replaceNulls
        ? `${cleaningOutput.replacedNullCells} celdas imputadas`
        : `${baselineAudit.anomaliesByCategory.null} nulos/placeholders`,
    },
  ];

  return (
    <section className="rounded-xl border border-[#424754]/70 bg-[#131B2E] p-5">
      <div className="flex flex-col justify-between gap-4 border-b border-[#424754]/50 pb-4 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#4D8EFF]" />
            <h2 className="font-display text-base font-semibold text-white sm:text-lg">
              Reglas de Limpieza Automática
            </h2>
            <span className="rounded-full border border-[#424754] bg-[#171F33] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#CBD5E1]">
              {activeCount}/5 activas
            </span>
          </div>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Activa o desactiva transformaciones para simular y preparar la exportación en tiempo
            real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Live Score Transition Pill */}
          <div className="flex items-center gap-2 rounded-lg border border-[#424754]/80 bg-[#0B1326] px-3 py-1.5 font-mono text-xs tabular-nums">
            <span className="text-[#94A3B8]">{baselineAudit.healthScore.toFixed(1)}%</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#4D8EFF]" />
            <span
              className={`font-semibold ${
                activeAudit.healthScore >= 85
                  ? "text-[#4EDEA3]"
                  : activeAudit.healthScore >= 65
                    ? "text-[#FBBF24]"
                    : "text-[#FB7185]"
              }`}
            >
              {activeAudit.healthScore.toFixed(1)}%
            </span>
          </div>

          <button
            type="button"
            onClick={() => toggleAll(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#4D8EFF]/40 bg-[#4D8EFF]/15 px-3 py-1.5 text-xs font-medium text-[#93C5FD] transition hover:bg-[#4D8EFF]/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Activar todas
          </button>

          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => toggleAll(false)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#424754] bg-[#171F33] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition hover:border-[#94A3B8] hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restablecer
            </button>
          )}
        </div>
      </div>

      {/* Interactive Rule Checkboxes */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
        {ruleItems.map((item) => {
          const checked = rules[item.key];
          return (
            <label
              key={item.key}
              className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition ${
                checked
                  ? "border-[#4EDEA3]/60 bg-[#4EDEA3]/[0.07]"
                  : "border-[#424754]/60 bg-[#171F33]/80 hover:border-[#4D8EFF]/60"
              }`}
            >
              <div>
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      onChangeRules({
                        ...rules,
                        [item.key]: e.target.checked,
                      })
                    }
                    className="sr-only"
                  />
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                      checked
                        ? "border-[#4EDEA3] bg-[#4EDEA3] text-[#0B1326]"
                        : "border-[#424754] bg-[#0B1326] text-transparent group-hover:border-[#4D8EFF]"
                    }`}
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                  <span className="text-xs leading-snug font-semibold text-white">
                    {item.title}
                  </span>
                </div>
                <p className="mt-2 pl-6 text-[11px] leading-relaxed text-[#94A3B8]">
                  {item.description}
                </p>
              </div>

              <div className="mt-3 border-t border-[#424754]/40 pt-2 pl-6 font-mono text-[11px] tabular-nums">
                <span className={checked ? "text-[#4EDEA3]" : "text-[#64748B]"}>
                  {item.impactLabel}
                </span>
              </div>
            </label>
          );
        })}
      </div>

      {/* Optional Null Replacement Config & Export Action Bar */}
      <div className="mt-4 flex flex-col justify-between gap-3 border-t border-[#424754]/50 pt-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {rules.replaceNulls ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-[#94A3B8]">Texto por defecto:</span>
                <input
                  type="text"
                  value={rules.nullReplacementText}
                  onChange={(e) =>
                    onChangeRules({
                      ...rules,
                      nullReplacementText: e.target.value,
                    })
                  }
                  className="w-36 rounded-md border border-[#424754] bg-[#0B1326] px-2.5 py-1 font-mono text-xs text-white focus:border-[#4D8EFF] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#94A3B8]">Número:</span>
                <input
                  type="number"
                  value={rules.nullReplacementNumber}
                  onChange={(e) =>
                    onChangeRules({
                      ...rules,
                      nullReplacementNumber: Number(e.target.value) || 0,
                    })
                  }
                  className="w-20 rounded-md border border-[#424754] bg-[#0B1326] px-2.5 py-1 font-mono text-xs tabular-nums text-white focus:border-[#4D8EFF] focus:outline-none"
                />
              </div>
            </>
          ) : (
            <span className="text-xs text-[#94A3B8]">
              Las exportaciones incluyen{" "}
              <span className="font-mono text-[#E6ECF8]">Datos_Limpios</span>,{" "}
              <span className="font-mono text-[#E6ECF8]">Filas_Con_Errores</span> y{" "}
              <span className="font-mono text-[#E6ECF8]">Resumen_Auditoria</span>.
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#4EDEA3] px-4 py-2.5 text-xs font-semibold text-[#0B1326] shadow-[0_0_20px_rgba(78,222,163,0.2)] transition hover:bg-[#6BE7B4]"
          >
            <Download className="h-4 w-4" />
            Descargar Excel Limpio (.xlsx)
          </button>

          <button
            type="button"
            onClick={onExportHtml}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#4D8EFF]/60 bg-[#4D8EFF]/10 px-4 py-2.5 text-xs font-semibold text-[#93C5FD] transition hover:bg-[#4D8EFF]/20 hover:text-white"
          >
            <FileCode2 className="h-4 w-4" />
            Descargar Reporte HTML
          </button>
        </div>
      </div>
    </section>
  );
}
