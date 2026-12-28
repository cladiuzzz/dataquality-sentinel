"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Database, Download, X } from "lucide-react";
import {
  AuditResult,
  DatasetMetadata,
  SqlDialect,
  exportSqlCreateTable,
  generateSqlCreateTable,
} from "@/lib/auditor";

interface SqlSchemaModalProps {
  isOpen: boolean;
  audit: AuditResult;
  metadata: DatasetMetadata;
  onClose: () => void;
}

export function SqlSchemaModal({
  isOpen,
  audit,
  metadata,
  onClose,
}: SqlSchemaModalProps) {
  const defaultTableName =
    metadata.sheetName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "staging_datos";

  const [dialect, setDialect] = useState<SqlDialect>("postgresql");
  const [tableName, setTableName] = useState<string>(defaultTableName);
  const [copied, setCopied] = useState(false);

  const sqlScript = useMemo(() => {
    return generateSqlCreateTable({
      audit,
      tableName,
      dialect,
      sourceFileName: metadata.fileName,
    });
  }, [audit, tableName, dialect, metadata.fileName]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sqlScript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore if clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-sm dark:bg-[#060A15]/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sql-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl dark:border-[#424754] dark:bg-[#131B2E]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4 dark:border-[#424754]/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2563EB]/25 bg-[#EFF6FF] text-[#2563EB] dark:border-[#4D8EFF]/40 dark:bg-[#171F33] dark:text-[#4D8EFF]">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="sql-modal-title"
                className="font-display text-base font-semibold text-[#0F172A] dark:text-white"
              >
                Generador SQL CREATE TABLE
              </h2>
              <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                Esquema inferido con tipos, longitudes, NOT NULL y clave primaria sugerida
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1.5 text-[#475569] transition hover:border-[#2563EB] hover:text-[#0F172A] dark:border-[#424754] dark:bg-[#171F33] dark:text-[#94A3B8] dark:hover:border-[#4D8EFF] dark:hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Controls */}
        <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3 dark:border-[#424754]/50 dark:bg-[#171F33]/60 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1 rounded-lg border border-[#E2E8F0] bg-white p-1 dark:border-[#424754]/70 dark:bg-[#0B1326]">
            {(
              [
                { id: "postgresql", label: "PostgreSQL" },
                { id: "sqlserver", label: "SQL Server (T-SQL)" },
                { id: "mysql", label: "MySQL 8+" },
              ] as const
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDialect(d.id)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  dialect === d.id
                    ? "bg-[#2563EB] font-semibold text-white dark:bg-[#4D8EFF] dark:text-[#0B1326]"
                    : "text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="sql-table-name" className="text-[#475569] dark:text-[#94A3B8]">
              Tabla:
            </label>
            <input
              id="sql-table-name"
              type="text"
              value={tableName}
              onChange={(e) => setTableName(e.target.value)}
              className="w-44 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:outline-none dark:border-[#424754] dark:bg-[#0B1326] dark:text-white dark:focus:border-[#4D8EFF]"
            />
          </div>
        </div>

        {/* SQL Code Block */}
        <div className="flex-1 overflow-auto bg-[#0F172A] p-5 dark:bg-[#0B1326]">
          <pre className="font-mono text-xs leading-relaxed whitespace-pre text-[#E2E8F0] dark:text-[#E6ECF8]">
            <code>{sqlScript}</code>
          </pre>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E2E8F0] bg-white px-5 py-3.5 dark:border-[#424754]/60 dark:bg-[#131B2E]">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#0F172A] transition hover:border-[#2563EB] hover:bg-white dark:border-[#424754] dark:bg-[#171F33] dark:text-[#E6ECF8] dark:hover:border-[#4D8EFF] dark:hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#059669] dark:text-[#4EDEA3]" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copiar SQL
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              exportSqlCreateTable({
                audit,
                tableName,
                dialect,
                metadata,
              })
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#047857] dark:bg-[#4EDEA3] dark:text-[#0B1326] dark:hover:bg-[#6BE7B4]"
          >
            <Download className="h-3.5 w-3.5" />
            Descargar .sql
          </button>
        </div>
      </div>
    </div>
  );
}
