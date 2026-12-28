"use client";

import { useMemo, useState } from "react";
import { Clock, FileSpreadsheet, HardDrive, Sparkles } from "lucide-react";
import {
  AnomalyCategory,
  CleaningRules,
  DEFAULT_CLEANING_RULES,
  ParsedDataset,
  applyCleaningRules,
  auditDataset,
  exportCleanExcelWorkbook,
  exportHtmlAuditReport,
  generateSampleDataset,
  parseSpreadsheetFile,
} from "@/lib/auditor";
import { Header } from "./Header";
import { DropzoneHero } from "./DropzoneHero";
import { KpiGrid } from "./KpiGrid";
import { CleaningRulesPanel } from "./CleaningRulesPanel";
import { AuditCharts } from "./AuditCharts";
import { ColumnDiagnosticsTable } from "./ColumnDiagnosticsTable";
import { FindingsExplorer } from "./FindingsExplorer";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SentinelDashboard() {
  const [dataset, setDataset] = useState<ParsedDataset | null>(null);
  const [rules, setRules] = useState<CleaningRules>(DEFAULT_CLEANING_RULES);
  const [selectedCategory, setSelectedCategory] = useState<AnomalyCategory | "all">("all");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const baselineAudit = useMemo(() => {
    if (!dataset) return null;
    return auditDataset(dataset.headers, dataset.rows);
  }, [dataset]);

  const cleaningOutput = useMemo(() => {
    if (!dataset || !baselineAudit) return null;
    const anyRuleActive =
      rules.removeDuplicates ||
      rules.trimAndNormalizeText ||
      rules.standardizeDates ||
      rules.cleanNumericText ||
      rules.replaceNulls;

    if (!anyRuleActive) {
      return {
        cleanedRows: dataset.rows,
        cleanedAudit: baselineAudit,
        removedDuplicatesCount: 0,
        normalizedTextCells: 0,
        standardizedDateCells: 0,
        cleanedNumericCells: 0,
        replacedNullCells: 0,
      };
    }

    return applyCleaningRules(dataset.headers, dataset.rows, baselineAudit, rules);
  }, [dataset, baselineAudit, rules]);

  const handleLoadSample = () => {
    setErrorMessage(null);
    setIsLoading(true);
    setTimeout(() => {
      try {
        const sample = generateSampleDataset(1500);
        setDataset(sample);
        setRules(DEFAULT_CLEANING_RULES);
        setSelectedCategory("all");
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : "Error generando dataset de ejemplo."
        );
      } finally {
        setIsLoading(false);
      }
    }, 30);
  };

  const handleFileSelected = async (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!ext || !["csv", "xlsx", "xls"].includes(ext)) {
      setErrorMessage(
        "Formato no soportado. Por favor selecciona un archivo .csv, .xlsx o .xls."
      );
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);
    try {
      const parsed = await parseSpreadsheetFile(file);
      setDataset(parsed);
      setRules(DEFAULT_CLEANING_RULES);
      setSelectedCategory("all");
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "No se pudo leer el archivo. Verifica que no esté corrupto ni protegido con contraseña."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportExcel = () => {
    if (!dataset || !baselineAudit || !cleaningOutput) return;
    exportCleanExcelWorkbook({
      headers: dataset.headers,
      originalRows: dataset.rows,
      baselineAudit,
      cleaningOutput,
      rules,
      metadata: dataset.metadata,
    });
  };

  const handleExportHtml = () => {
    if (!dataset || !baselineAudit || !cleaningOutput) return;
    exportHtmlAuditReport({
      baselineAudit,
      cleaningOutput,
      rules,
      metadata: dataset.metadata,
    });
  };

  return (
    <div className="aether-backdrop flex min-h-screen flex-col">
      <Header
        metadata={dataset?.metadata ?? null}
        onResetToUpload={() => {
          setDataset(null);
          setRules(DEFAULT_CLEANING_RULES);
          setSelectedCategory("all");
          setErrorMessage(null);
        }}
        onExportExcel={handleExportExcel}
        onExportHtml={handleExportHtml}
        onLoadSample={handleLoadSample}
      />

      <main className="flex-1">
        {!dataset || !baselineAudit || !cleaningOutput ? (
          <DropzoneHero
            isLoading={isLoading}
            errorMessage={errorMessage}
            onFileSelected={handleFileSelected}
            onLoadSample={handleLoadSample}
          />
        ) : (
          <div className="mx-auto w-full max-w-[1400px] space-y-5 px-4 py-6 sm:px-6">
            {/* Active File Context Strip */}
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#424754]/60 bg-[#131B2E]/90 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#424754] bg-[#171F33] text-[#4EDEA3]">
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-mono truncate text-sm font-semibold text-white">
                      {dataset.metadata.fileName}
                    </h1>
                    {dataset.metadata.source === "sample" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#4D8EFF]/40 bg-[#4D8EFF]/15 px-2 py-0.5 text-[10px] font-semibold text-[#93C5FD]">
                        <Sparkles className="h-2.5 w-2.5" />
                        Dataset Demo
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-[#94A3B8] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <HardDrive className="h-3 w-3" />
                      {formatFileSize(dataset.metadata.fileSizeBytes)}
                    </span>
                    <span>Hoja: {dataset.metadata.sheetName}</span>
                    <span className="inline-flex items-center gap-1 text-[#4EDEA3]">
                      <Clock className="h-3 w-3" />
                      Auditado en {cleaningOutput.cleanedAudit.auditDurationMs} ms
                    </span>
                  </div>
                </div>
              </div>

              {/* Score Dimension Pills */}
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] tabular-nums">
                <span className="rounded-md border border-[#424754]/70 bg-[#0B1326] px-2 py-1 text-[#CBD5E1]">
                  Comp:{" "}
                  <strong className="text-white">
                    {cleaningOutput.cleanedAudit.scoreBreakdown.completeness}%
                  </strong>
                </span>
                <span className="rounded-md border border-[#424754]/70 bg-[#0B1326] px-2 py-1 text-[#CBD5E1]">
                  Únic:{" "}
                  <strong className="text-white">
                    {cleaningOutput.cleanedAudit.scoreBreakdown.uniqueness}%
                  </strong>
                </span>
                <span className="rounded-md border border-[#424754]/70 bg-[#0B1326] px-2 py-1 text-[#CBD5E1]">
                  Fech:{" "}
                  <strong className="text-white">
                    {cleaningOutput.cleanedAudit.scoreBreakdown.dateValidity}%
                  </strong>
                </span>
                <span className="rounded-md border border-[#424754]/70 bg-[#0B1326] px-2 py-1 text-[#CBD5E1]">
                  Fmt:{" "}
                  <strong className="text-white">
                    {cleaningOutput.cleanedAudit.scoreBreakdown.formatConsistency}%
                  </strong>
                </span>
              </div>
            </div>

            {/* 4 Primary KPI Cards */}
            <KpiGrid
              baselineAudit={baselineAudit}
              activeAudit={cleaningOutput.cleanedAudit}
              removedDuplicatesCount={cleaningOutput.removedDuplicatesCount}
            />

            {/* Interactive Auto-Cleaning Rules & Export Controls */}
            <CleaningRulesPanel
              rules={rules}
              baselineAudit={baselineAudit}
              cleaningOutput={cleaningOutput}
              onChangeRules={setRules}
              onExportExcel={handleExportExcel}
              onExportHtml={handleExportHtml}
            />

            {/* Interactive Recharts Visualizations */}
            <AuditCharts
              audit={cleaningOutput.cleanedAudit}
              activeCategoryFilter={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />

            {/* Per-Column Diagnostics Table */}
            <ColumnDiagnosticsTable columns={cleaningOutput.cleanedAudit.columns} />

            {/* Row-Level Technical Findings Explorer */}
            <FindingsExplorer
              anomalies={cleaningOutput.cleanedAudit.anomalies}
              totalAnomalies={cleaningOutput.cleanedAudit.totalAnomalies}
              truncated={cleaningOutput.cleanedAudit.anomaliesTruncated}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />
          </div>
        )}
      </main>

      <footer className="mt-10 border-t border-[#424754]/40 bg-[#0B1326]/90 py-5">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col items-center justify-between gap-2 px-4 text-center text-xs text-[#64748B] sm:flex-row sm:px-6 sm:text-left">
          <span className="font-mono">
            DataQuality Sentinel · Auditoría de datos 100% en cliente (Next.js 15 + SheetJS)
          </span>
          <span>Cero servidores · Cero almacenamiento externo</span>
        </div>
      </footer>
    </div>
  );
}
