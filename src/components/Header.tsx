"use client";

import {
  Download,
  FileCode2,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload,
} from "lucide-react";
import { DatasetMetadata } from "@/lib/auditor";
import { useTheme } from "./ThemeProvider";

interface HeaderProps {
  metadata: DatasetMetadata | null;
  onResetToUpload: () => void;
  onExportExcel: () => void;
  onExportHtml: () => void;
  onLoadSample: () => void;
}

export function Header({
  metadata,
  onResetToUpload,
  onExportExcel,
  onExportHtml,
  onLoadSample,
}: HeaderProps) {
  const { theme, mounted, toggleTheme } = useTheme();
  const isDark = mounted && theme === "dark";

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md transition-colors dark:border-[#424754]/50 dark:bg-[#0B1326]/90">
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-2.5 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#2563EB]/25 bg-[#EFF6FF] text-[#2563EB] shadow-xs dark:border-[#4D8EFF]/40 dark:bg-[#131B2E] dark:text-[#4D8EFF] dark:shadow-[0_0_20px_rgba(77,142,255,0.18)]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display truncate text-base font-semibold tracking-tight text-[#0F172A] dark:text-white sm:text-lg">
                DataQuality Sentinel
              </span>
              <span className="hidden rounded border border-[#2563EB]/25 bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#2563EB] uppercase dark:border-[#4D8EFF]/40 dark:bg-[#171F33] dark:text-[#93C5FD] sm:inline-block">
                v1.1
              </span>
            </div>
            <p className="hidden truncate text-xs text-[#475569] dark:text-[#94A3B8] md:block">
              Auditoría preventiva para Power BI, SQL y ERP
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-medium text-[#059669] dark:border-[#4EDEA3]/35 dark:bg-[#4EDEA3]/10 dark:text-[#4EDEA3] sm:px-3 sm:text-xs"
            title="Tus datos se procesan exclusivamente en la memoria del navegador. Ningún registro sale de tu equipo."
          >
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Procesamiento 100% local y privado</span>
            <span className="sm:hidden">100% local</span>
          </div>

          {metadata ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onExportExcel}
                className="hidden cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#1D4ED8] dark:bg-[#4D8EFF] dark:text-[#0B1326] dark:hover:bg-[#6AA0FF] lg:inline-flex"
              >
                <Download className="h-3.5 w-3.5" />
                Excel Limpio
              </button>
              <button
                type="button"
                onClick={onExportHtml}
                className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#E6ECF8] dark:hover:border-[#4D8EFF]/70 dark:hover:text-white xl:inline-flex"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Reporte HTML
              </button>
              <button
                type="button"
                onClick={onResetToUpload}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] transition hover:border-[#2563EB] hover:text-[#0F172A] dark:border-[#424754] dark:bg-[#131B2E] dark:text-[#CBD5E1] dark:hover:border-[#4D8EFF] dark:hover:text-white"
                title="Cargar otro archivo"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Nuevo archivo</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onLoadSample}
              className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#E6ECF8] dark:hover:border-[#4D8EFF] dark:hover:text-white sm:inline-flex"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#4D8EFF]" />
              Demo rápida
            </button>
          )}

          {/* Light / Dark Mode Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            title={isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] transition hover:border-[#2563EB] hover:bg-white dark:border-[#424754] dark:bg-[#171F33] dark:text-[#E6ECF8] dark:hover:border-[#4D8EFF] dark:hover:bg-[#1E2942]"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5 text-[#FBBF24]" />
                <span className="hidden md:inline">Claro</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 text-[#2563EB]" />
                <span className="hidden md:inline">Oscuro</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
