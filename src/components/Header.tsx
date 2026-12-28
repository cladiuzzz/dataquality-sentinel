"use client";

import {
  Download,
  FileCode2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { DatasetMetadata } from "@/lib/auditor";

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
  return (
    <header className="sticky top-0 z-30 border-b border-[#424754]/50 bg-[#0B1326]/90 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#4D8EFF]/40 bg-[#131B2E] text-[#4D8EFF] shadow-[0_0_20px_rgba(77,142,255,0.18)]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display truncate text-base font-semibold tracking-tight text-white sm:text-lg">
                DataQuality Sentinel
              </span>
              <span className="hidden rounded border border-[#424754]/70 bg-[#171F33] px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-[#94A3B8] uppercase sm:inline-block">
                v1.0
              </span>
            </div>
            <p className="hidden truncate text-xs text-[#94A3B8] md:block">
              Auditoría preventiva para Power BI, SQL y ERP
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 rounded-full border border-[#4EDEA3]/35 bg-[#4EDEA3]/10 px-2.5 py-1 text-[11px] font-medium text-[#4EDEA3] sm:px-3 sm:text-xs"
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
                className="hidden cursor-pointer items-center gap-1.5 rounded-lg bg-[#4D8EFF] px-3 py-1.5 text-xs font-medium text-[#0B1326] transition hover:bg-[#6AA0FF] lg:inline-flex"
              >
                <Download className="h-3.5 w-3.5" />
                Excel Limpio
              </button>
              <button
                type="button"
                onClick={onExportHtml}
                className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-[#424754] bg-[#171F33] px-3 py-1.5 text-xs font-medium text-[#E6ECF8] transition hover:border-[#4D8EFF]/70 hover:text-white xl:inline-flex"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Reporte HTML
              </button>
              <button
                type="button"
                onClick={onResetToUpload}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#424754] bg-[#131B2E] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] transition hover:border-[#4D8EFF] hover:text-white"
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
              className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-[#424754] bg-[#171F33] px-3 py-1.5 text-xs font-medium text-[#E6ECF8] transition hover:border-[#4D8EFF] hover:text-white sm:inline-flex"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#4D8EFF]" />
              Demo rápida
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
