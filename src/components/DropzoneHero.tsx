"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Database,
  FileSpreadsheet,
  Lock,
  Sparkles,
  UploadCloud,
  Zap,
} from "lucide-react";

interface DropzoneHeroProps {
  isLoading: boolean;
  errorMessage: string | null;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
}

export function DropzoneHero({
  isLoading,
  errorMessage,
  onFileSelected,
  onLoadSample,
}: DropzoneHeroProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFileSelected(files[0]);
  };

  return (
    <section className="mx-auto w-full max-w-[1040px] px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white px-3.5 py-1 text-xs font-medium text-[#475569] shadow-xs dark:border-[#424754]/80 dark:bg-[#131B2E] dark:text-[#94A3B8] dark:shadow-none">
          <span className="h-2 w-2 rounded-full bg-[#059669] dark:bg-[#4EDEA3]" />
          Auditoría en memoria · Sin backend · Cero fugas de datos
        </div>

        <h1 className="font-display mx-auto max-w-3xl text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white sm:text-5xl">
          Detecta errores críticos antes de cargar tus datos a{" "}
          <span className="text-[#2563EB] dark:text-[#4D8EFF]">Power BI</span> o{" "}
          <span className="text-[#059669] dark:text-[#4EDEA3]">SQL</span>
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8] sm:text-base">
          Arrastra cualquier archivo{" "}
          <span className="font-mono font-medium text-[#0F172A] dark:text-[#E6ECF8]">
            .csv
          </span>{" "}
          o{" "}
          <span className="font-mono font-medium text-[#0F172A] dark:text-[#E6ECF8]">
            .xlsx
          </span>{" "}
          para auditar duplicados, nulos ocultos, fechas inválidas, outliers IQR/Z-score e
          inconsistencias de formato en segundos.
        </p>
      </div>

      {/* Drag & Drop Surface */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`relative rounded-2xl border-2 border-dashed p-6 transition-all sm:p-10 ${
          isDragging
            ? "border-[#2563EB] bg-[#EFF6FF] shadow-md dark:border-[#4D8EFF] dark:bg-[#4D8EFF]/10 dark:shadow-[0_0_32px_rgba(77,142,255,0.2)]"
            : "border-[#CBD5E1] bg-white shadow-xs hover:border-[#2563EB]/70 dark:border-[#424754] dark:bg-[#131B2E]/95 dark:shadow-none dark:hover:border-[#4D8EFF]/65"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
        />

        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#EFF6FF] text-[#2563EB] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#4D8EFF]">
            <UploadCloud className="h-7 w-7" />
          </div>

          <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-white sm:text-xl">
            {isLoading
              ? "Analizando estructura y anomalías..."
              : "Arrastra y suelta tu archivo .csv o .xlsx aquí"}
          </h2>
          <p className="mt-1.5 text-xs text-[#475569] dark:text-[#94A3B8] sm:text-sm">
            Procesamiento 100% local con SheetJS. Compatible con libros Excel multi-hoja y CSV.
          </p>

          <div className="mt-6 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 text-sm font-medium text-[#0F172A] transition hover:border-[#2563EB] hover:bg-white disabled:opacity-50 dark:border-[#424754] dark:bg-[#171F33] dark:text-white dark:hover:border-[#4D8EFF] dark:hover:bg-[#1E2942] sm:w-auto"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#059669] dark:text-[#4EDEA3]" />
              Seleccionar archivo local
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={onLoadSample}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1D4ED8] disabled:opacity-50 dark:bg-[#4D8EFF] dark:text-[#0B1326] dark:shadow-[0_0_24px_rgba(77,142,255,0.28)] dark:hover:bg-[#6AA0FF] sm:w-auto"
            >
              <Sparkles className="h-4 w-4" />
              Cargar dataset con errores de ejemplo
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-[#475569] dark:text-[#94A3B8]">
            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono dark:border-[#424754]/60 dark:bg-[#0B1326]/70">
              ~1,500 filas realistas
            </span>
            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono dark:border-[#424754]/60 dark:bg-[#0B1326]/70">
              Duplicados exactos y por ID
            </span>
            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono dark:border-[#424754]/60 dark:bg-[#0B1326]/70">
              Fechas mixtas &amp; 32/13/2026
            </span>
            <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono dark:border-[#424754]/60 dark:bg-[#0B1326]/70">
              Outliers IQR / Z-score
            </span>
          </div>

          {errorMessage && (
            <div className="mt-5 flex max-w-xl items-center gap-2 rounded-lg border border-[#E11D48]/30 bg-[#FFF1F2] px-4 py-2.5 text-left text-xs text-[#BE123C] dark:border-[#F43F5E]/40 dark:bg-[#F43F5E]/10 dark:text-[#FDA4AF]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#E11D48] dark:text-[#F43F5E]" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>
      </div>

      {/* Architecture Highlights */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#424754]/60 dark:bg-[#131B2E] dark:shadow-none">
          <div className="mb-2 flex items-center gap-2 text-[#059669] dark:text-[#4EDEA3]">
            <Lock className="h-4 w-4" />
            <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-white">
              Privacidad Corporativa
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
            Ningún dato financiero, de compras o mantenimiento se sube a la nube. Todo corre en
            tu navegador a costo $0.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#424754]/60 dark:bg-[#131B2E] dark:shadow-none">
          <div className="mb-2 flex items-center gap-2 text-[#2563EB] dark:text-[#4D8EFF]">
            <Zap className="h-4 w-4" />
            <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-white">
              Limpieza Interactiva en Vivo
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
            Activa reglas de deduplicación, estandarización ISO y normalización de texto mientras
            ves subir el Score de Salud.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-[#424754]/60 dark:bg-[#131B2E] dark:shadow-none">
          <div className="mb-2 flex items-center gap-2 text-[#059669] dark:text-[#4EDEA3]">
            <Database className="h-4 w-4" />
            <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-white">
              Listo para Power BI y SQL
            </h3>
          </div>
          <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">
            Exporta un Excel multi-hoja, CSV UTF-8, SQL CREATE TABLE inferido y reporte HTML
            ejecutivo imprimible.
          </p>
        </div>
      </div>
    </section>
  );
}
