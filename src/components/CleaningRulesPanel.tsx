"use client";

import {
  ArrowRight,
  Check,
  Database,
  Download,
  FileCode2,
  FileText,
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
  onExportCsv: () => void;
  onOpenSqlModal: () => void;
  onExportHtml: () => void;
}

export function CleaningRulesPanel({
  rules,
  baselineAudit,
  cleaningOutput,
  onChangeRules,
  onExportExcel,
  onExportCsv,
  onOpenSqlModal,
  onExportHtml,
}: CleaningRulesPanelProps) {
  const activeAudit = cleaningOutput.cleanedAudit;
  const hasTriad = Boolean(baselineAudit.detectedArithmeticTriad);

  const activeCount = [
    rules.removeDuplicates,
    rules.trimAndNormalizeText,
    rules.standardizeDates,
    rules.cleanNumericText,
    rules.replaceNulls,
    hasTriad && rules.recalculateTotals,
  ].filter(Boolean).length;

  const totalRulesAvailable = hasTriad ? 6 : 5;

  const toggleAll = (enabled: boolean) => {
    onChangeRules({
      ...rules,
      removeDuplicates: enabled,
      trimAndNormalizeText: enabled,
      standardizeDates: enabled,
      cleanNumericText: enabled,
      replaceNulls: enabled,
      recalculateTotals: hasTriad ? enabled : false,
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
      | "recalculateTotals"
    >;
    title: string;
    description: string;
    impactLabel: string;
    hidden?: boolean;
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
    {
      key: "recalculateTotals",
      title: "Recalcular totales (Cantidad × Costo)",
      description: baselineAudit.detectedArithmeticTriad
        ? `Corrige descuadres en ${baselineAudit.detectedArithmeticTriad.totalColumn}.`
        : "Corrige descuadres aritméticos detectados.",
      impactLabel: rules.recalculateTotals
        ? `${cleaningOutput.recalculatedTotalCells} totales corregidos`
        : "Coherencia aritmética",
      hidden: !hasTriad,
    },
  ];

  const visibleRules = ruleItems.filter((r) => !r.hidden);

  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-[#424754]/70 dark:bg-[#131B2E] dark:shadow-none">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-4 dark:border-[#424754]/50 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-[#2563EB] dark:text-[#4D8EFF]" />
            <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-white sm:text-lg">
              Reglas de Limpieza Automática
            </h2>
            <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#475569] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#CBD5E1]">
              {activeCount}/{totalRulesAvailable} activas
            </span>
          </div>
          <p className="mt-1 text-xs text-[#475569] dark:text-[#94A3B8]">
            Activa o desactiva transformaciones para simular y revisar el diff Antes vs. Después
            en tiempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs tabular-nums dark:border-[#424754]/80 dark:bg-[#0B1326]">
            <span className="text-[#475569] dark:text-[#94A3B8]">
              {baselineAudit.healthScore.toFixed(1)}%
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#4D8EFF]" />
            <span
              className={`font-semibold ${
                activeAudit.healthScore >= 85
                  ? "text-[#059669] dark:text-[#4EDEA3]"
                  : activeAudit.healthScore >= 65
                    ? "text-[#D97706] dark:text-[#FBBF24]"
                    : "text-[#E11D48] dark:text-[#FB7185]"
              }`}
            >
              {activeAudit.healthScore.toFixed(1)}%
            </span>
          </div>

          <button
            type="button"
            onClick={() => toggleAll(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2563EB]/30 bg-[#EFF6FF] px-3 py-1.5 text-xs font-medium text-[#2563EB] transition hover:bg-[#DBEAFE] dark:border-[#4D8EFF]/40 dark:bg-[#4D8EFF]/15 dark:text-[#93C5FD] dark:hover:bg-[#4D8EFF]/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Activar todas
          </button>

          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => toggleAll(false)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#475569] transition hover:border-[#94A3B8] hover:text-[#0F172A] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#CBD5E1] dark:hover:border-[#94A3B8] dark:hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restablecer
            </button>
          )}
        </div>
      </div>

      {/* Interactive Rule Checkboxes */}
      <div
        className={`mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 ${
          hasTriad ? "xl:grid-cols-3" : "xl:grid-cols-5"
        }`}
      >
        {visibleRules.map((item) => {
          const checked = rules[item.key];
          return (
            <label
              key={item.key}
              className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition ${
                checked
                  ? "border-[#059669]/50 bg-[#ECFDF5] dark:border-[#4EDEA3]/60 dark:bg-[#4EDEA3]/[0.07]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB]/60 hover:bg-white dark:border-[#424754]/60 dark:bg-[#171F33]/80 dark:hover:border-[#4D8EFF]/60"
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
                        ? "border-[#059669] bg-[#059669] text-white dark:border-[#4EDEA3] dark:bg-[#4EDEA3] dark:text-[#0B1326]"
                        : "border-[#CBD5E1] bg-white text-transparent group-hover:border-[#2563EB] dark:border-[#424754] dark:bg-[#0B1326] dark:group-hover:border-[#4D8EFF]"
                    }`}
                  >
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                  <span className="text-xs leading-snug font-semibold text-[#0F172A] dark:text-white">
                    {item.title}
                  </span>
                </div>
                <p className="mt-2 pl-6 text-[11px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
                  {item.description}
                </p>
              </div>

              <div className="mt-3 border-t border-[#E2E8F0] pt-2 pl-6 font-mono text-[11px] tabular-nums dark:border-[#424754]/40">
                <span
                  className={
                    checked
                      ? "font-semibold text-[#059669] dark:text-[#4EDEA3]"
                      : "text-[#64748B]"
                  }
                >
                  {item.impactLabel}
                </span>
              </div>
            </label>
          );
        })}
      </div>

      {/* Null Replacement Config & Export Action Bar */}
      <div className="mt-4 flex flex-col justify-between gap-3 border-t border-[#E2E8F0] pt-4 dark:border-[#424754]/50 xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {rules.replaceNulls ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-[#475569] dark:text-[#94A3B8]">Texto por defecto:</span>
                <input
                  type="text"
                  value={rules.nullReplacementText}
                  onChange={(e) =>
                    onChangeRules({
                      ...rules,
                      nullReplacementText: e.target.value,
                    })
                  }
                  className="w-36 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none dark:border-[#424754] dark:bg-[#0B1326] dark:text-white dark:focus:border-[#4D8EFF]"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[#475569] dark:text-[#94A3B8]">Número:</span>
                <input
                  type="number"
                  value={rules.nullReplacementNumber}
                  onChange={(e) =>
                    onChangeRules({
                      ...rules,
                      nullReplacementNumber: Number(e.target.value) || 0,
                    })
                  }
                  className="w-20 rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#2563EB] focus:outline-none dark:border-[#424754] dark:bg-[#0B1326] dark:text-white dark:focus:border-[#4D8EFF]"
                />
              </div>
            </>
          ) : (
            <span className="text-xs text-[#475569] dark:text-[#94A3B8]">
              Exporta en Excel multi-hoja, CSV UTF-8, SQL DDL o reporte ejecutivo HTML.
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#047857] dark:bg-[#4EDEA3] dark:text-[#0B1326] dark:shadow-[0_0_20px_rgba(78,222,163,0.2)] dark:hover:bg-[#6BE7B4]"
          >
            <Download className="h-3.5 w-3.5" />
            Excel Limpio (.xlsx)
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#059669]/35 bg-[#ECFDF5] px-3.5 py-2 text-xs font-semibold text-[#059669] transition hover:bg-[#D1FAE5] dark:border-[#4EDEA3]/50 dark:bg-[#4EDEA3]/10 dark:text-[#4EDEA3] dark:hover:bg-[#4EDEA3]/20"
          >
            <FileText className="h-3.5 w-3.5" />
            CSV Limpio (.csv)
          </button>

          <button
            type="button"
            onClick={onOpenSqlModal}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#2563EB]/35 bg-[#EFF6FF] px-3.5 py-2 text-xs font-semibold text-[#2563EB] transition hover:bg-[#DBEAFE] dark:border-[#4D8EFF]/60 dark:bg-[#4D8EFF]/10 dark:text-[#93C5FD] dark:hover:bg-[#4D8EFF]/20 dark:hover:text-white"
          >
            <Database className="h-3.5 w-3.5" />
            SQL CREATE TABLE
          </button>

          <button
            type="button"
            onClick={onExportHtml}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:bg-white hover:text-[#2563EB] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#E6ECF8] dark:hover:border-[#4D8EFF] dark:hover:text-white"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Reporte HTML
          </button>
        </div>
      </div>
    </section>
  );
}
