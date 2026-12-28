"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  GitBranch,
  HardDrive,
  Layers,
  Sparkles,
} from "lucide-react";
import {
  AnomalyCategory,
  CleaningRules,
  DEFAULT_CLEANING_RULES,
  ParsedDataset,
  applyCleaningRules,
  auditDataset,
  exportCleanCsv,
  exportCleanExcelWorkbook,
  exportHtmlAuditReport,
  generateSampleDataset,
  parseSpreadsheetFile,
  selectDatasetSheet,
} from "@/lib/auditor";
import { Header } from "./Header";
import { DropzoneHero } from "./DropzoneHero";
import { KpiGrid } from "./KpiGrid";
import { CleaningRulesPanel } from "./CleaningRulesPanel";
import { BeforeAfterPreview } from "./BeforeAfterPreview";
import { AuditCharts } from "./AuditCharts";
import { ColumnDiagnosticsTable } from "./ColumnDiagnosticsTable";
import { FindingsExplorer } from "./FindingsExplorer";
import { SqlSchemaModal } from "./SqlSchemaModal";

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
  const [isSqlModalOpen, setIsSqlModalOpen] = useState(false);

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
      rules.replaceNulls ||
      rules.recalculateTotals;

    if (!anyRuleActive) {
      return {
        cleanedRows: dataset.rows,
        cleanedAudit: baselineAudit,
        removedDuplicatesCount: 0,
        normalizedTextCells: 0,
        standardizedDateCells: 0,
        cleanedNumericCells: 0,
        replacedNullCells: 0,
        recalculatedTotalCells: 0,
        rowChanges: [],
        totalChangedRows: 0,
        rowChangesTruncated: false,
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

  const handleSelectSheet = (sheetName: string) => {
    if (!dataset || sheetName === dataset.metadata.sheetName) return;
    setDataset(selectDatasetSheet(dataset, sheetName));
    setRules(DEFAULT_CLEANING_RULES);
    setSelectedCategory("all");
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

  const handleExportCsv = () => {
    if (!dataset || !cleaningOutput) return;
    exportCleanCsv({
      headers: dataset.headers,
      rows: cleaningOutput.cleanedRows,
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
          setIsSqlModalOpen(false);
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
            {/* Active File Context Strip + Multi-Sheet Selector */}
            <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs dark:border-[#424754]/60 dark:bg-[#131B2E]/90 dark:shadow-none">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#059669]/25 bg-[#ECFDF5] text-[#059669] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#4EDEA3]">
                    <FileSpreadsheet className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-mono truncate text-sm font-semibold text-[#0F172A] dark:text-white">
                        {dataset.metadata.fileName}
                      </h1>
                      {dataset.metadata.source === "sample" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#2563EB]/25 bg-[#EFF6FF] px-2 py-0.5 text-[10px] font-semibold text-[#2563EB] dark:border-[#4D8EFF]/40 dark:bg-[#4D8EFF]/15 dark:text-[#93C5FD]">
                          <Sparkles className="h-2.5 w-2.5" />
                          Dataset Demo
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-[#475569] tabular-nums dark:text-[#94A3B8]">
                      <span className="inline-flex items-center gap-1">
                        <HardDrive className="h-3 w-3" />
                        {formatFileSize(dataset.metadata.fileSizeBytes)}
                      </span>
                      <span>Hoja activa: {dataset.metadata.sheetName}</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#059669] dark:text-[#4EDEA3]">
                        <Clock className="h-3 w-3" />
                        Auditado en {cleaningOutput.cleanedAudit.auditDurationMs} ms
                      </span>
                    </div>
                  </div>
                </div>

                {/* Score Dimension Pills */}
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] tabular-nums">
                  <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#0B1326] dark:text-[#CBD5E1]">
                    Comp:{" "}
                    <strong className="text-[#0F172A] dark:text-white">
                      {cleaningOutput.cleanedAudit.scoreBreakdown.completeness}%
                    </strong>
                  </span>
                  <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#0B1326] dark:text-[#CBD5E1]">
                    Únic:{" "}
                    <strong className="text-[#0F172A] dark:text-white">
                      {cleaningOutput.cleanedAudit.scoreBreakdown.uniqueness}%
                    </strong>
                  </span>
                  <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#0B1326] dark:text-[#CBD5E1]">
                    Fech:{" "}
                    <strong className="text-[#0F172A] dark:text-white">
                      {cleaningOutput.cleanedAudit.scoreBreakdown.dateValidity}%
                    </strong>
                  </span>
                  <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[#475569] dark:border-[#424754]/70 dark:bg-[#0B1326] dark:text-[#CBD5E1]">
                    Cruz:{" "}
                    <strong className="text-[#0F172A] dark:text-white">
                      {cleaningOutput.cleanedAudit.scoreBreakdown.crossColumnIntegrity}%
                    </strong>
                  </span>
                </div>
              </div>

              {/* Multi-Sheet Tabs */}
              {dataset.availableSheets.length > 1 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E2E8F0] pt-3 dark:border-[#424754]/40">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569] dark:text-[#94A3B8]">
                    <Layers className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#4D8EFF]" />
                    Hojas del libro ({dataset.availableSheets.length}):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {dataset.availableSheets.map((sheetName) => {
                      const isActive = sheetName === dataset.metadata.sheetName;
                      const sheetRowCount =
                        dataset.sheetsByName[sheetName]?.rows.length ?? 0;
                      return (
                        <button
                          key={sheetName}
                          type="button"
                          onClick={() => handleSelectSheet(sheetName)}
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                            isActive
                              ? "border-[#2563EB] bg-[#EFF6FF] font-semibold text-[#1D4ED8] dark:border-[#4D8EFF] dark:bg-[#4D8EFF]/20 dark:text-white"
                              : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#2563EB]/60 hover:text-[#0F172A] dark:border-[#424754]/70 dark:bg-[#0B1326]/70 dark:text-[#94A3B8] dark:hover:border-[#4D8EFF]/60 dark:hover:text-white"
                          }`}
                        >
                          <span>{sheetName}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] tabular-nums ${
                              isActive
                                ? "bg-white text-[#2563EB] dark:bg-[#0B1326]/80 dark:text-[#CBD5E1]"
                                : "bg-white text-[#475569] dark:bg-[#0B1326]/80 dark:text-[#CBD5E1]"
                            }`}
                          >
                            {sheetRowCount.toLocaleString("es-ES")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 4 Primary KPI Cards */}
            <KpiGrid
              baselineAudit={baselineAudit}
              activeAudit={cleaningOutput.cleanedAudit}
              removedDuplicatesCount={cleaningOutput.removedDuplicatesCount}
            />

            {/* Cross-Column Business Logic Checks Strip */}
            {cleaningOutput.cleanedAudit.crossColumnChecks.length > 0 && (
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#424754]/70 dark:bg-[#131B2E] dark:shadow-none">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <GitBranch className="h-4 w-4 text-[#0891B2] dark:text-[#06B6D4]" />
                    <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-white sm:text-base">
                      Validaciones Cruzadas entre Columnas
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("cross_column")}
                    className="cursor-pointer font-mono text-[11px] font-medium text-[#0891B2] hover:underline dark:text-[#06B6D4]"
                  >
                    Ver hallazgos cruzados →
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {cleaningOutput.cleanedAudit.crossColumnChecks.map((chk) => {
                    const isClean = chk.failedRows === 0;
                    return (
                      <div
                        key={chk.id}
                        className={`flex items-start justify-between gap-3 rounded-lg border p-3 ${
                          isClean
                            ? "border-[#059669]/30 bg-[#ECFDF5] dark:border-[#4EDEA3]/40 dark:bg-[#4EDEA3]/[0.06]"
                            : "border-[#E11D48]/30 bg-[#FFF1F2] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/[0.07]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isClean ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669] dark:text-[#4EDEA3]" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 shrink-0 text-[#E11D48] dark:text-[#FB7185]" />
                            )}
                            <span className="font-mono text-xs font-semibold text-[#0F172A] dark:text-white">
                              {chk.label}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[#475569] dark:text-[#94A3B8]">
                            {chk.description}
                          </p>
                        </div>

                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <div
                            className={`text-sm font-bold ${
                              isClean
                                ? "text-[#059669] dark:text-[#4EDEA3]"
                                : "text-[#E11D48] dark:text-[#FB7185]"
                            }`}
                          >
                            {isClean ? "0 errores" : `${chk.failedRows} fallos`}
                          </div>
                          <div className="text-[10px] text-[#475569] dark:text-[#94A3B8]">
                            de {chk.evaluatedRows.toLocaleString("es-ES")} eval.
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Interactive Auto-Cleaning Rules & Export Controls */}
            <CleaningRulesPanel
              rules={rules}
              baselineAudit={baselineAudit}
              cleaningOutput={cleaningOutput}
              onChangeRules={setRules}
              onExportExcel={handleExportExcel}
              onExportCsv={handleExportCsv}
              onOpenSqlModal={() => setIsSqlModalOpen(true)}
              onExportHtml={handleExportHtml}
            />

            {/* Live Before vs. After Preview */}
            <BeforeAfterPreview
              rowChanges={cleaningOutput.rowChanges}
              totalChangedRows={cleaningOutput.totalChangedRows}
              truncated={cleaningOutput.rowChangesTruncated}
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

            {/* SQL CREATE TABLE Modal */}
            <SqlSchemaModal
              key={`${dataset.metadata.fileName}-${dataset.metadata.sheetName}`}
              isOpen={isSqlModalOpen}
              audit={cleaningOutput.cleanedAudit}
              metadata={dataset.metadata}
              onClose={() => setIsSqlModalOpen(false)}
            />
          </div>
        )}
      </main>

      <footer className="mt-10 border-t border-[#E2E8F0] bg-white/80 py-5 dark:border-[#424754]/40 dark:bg-[#0B1326]/90">
        <div className="mx-auto flex w-full max-w-[1400px] flex-col items-center justify-between gap-2 px-4 text-center text-xs text-[#475569] dark:text-[#64748B] sm:flex-row sm:px-6 sm:text-left">
          <span className="font-mono">
            DataQuality Sentinel v1.1 · Auditoría de datos 100% en cliente (Next.js 15 + SheetJS)
          </span>
          <span>Cero servidores · Cero almacenamiento externo</span>
        </div>
      </footer>
    </div>
  );
}
