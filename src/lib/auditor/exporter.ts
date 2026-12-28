import * as XLSX from "xlsx";
import {
  ANOMALY_CATEGORY_LABELS,
  AuditResult,
  COLUMN_TYPE_LABELS,
  CleaningOutput,
  CleaningRules,
  ColumnProfile,
  DataRow,
  DatasetMetadata,
  SqlDialect,
} from "./types";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getBaseFileName(fileName: string): string {
  return fileName.replace(/\.(csv|xlsx|xls)$/i, "") || "dataset";
}

function autoFitColumnWidths(rows: Record<string, unknown>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    const sampleLimit = Math.min(rows.length, 250);
    for (let i = 0; i < sampleLimit; i++) {
      const val = rows[i][key];
      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(48, Math.max(12, maxLen + 3)) };
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Generates an RFC-4180 compliant CSV string with UTF-8 BOM so Excel and Power BI
 * preserve accented characters seamlessly.
 */
export function generateCleanCsvString(headers: string[], rows: DataRow[]): string {
  const escapeCell = (val: unknown): string => {
    if (val === null || val === undefined) return "";
    const str = String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines: string[] = [headers.map(escapeCell).join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => escapeCell(row[h])).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}`;
}

export function exportCleanCsv(params: {
  headers: string[];
  rows: DataRow[];
  metadata: DatasetMetadata;
}): void {
  const csv = generateCleanCsvString(params.headers, params.rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const base = getBaseFileName(params.metadata.fileName);
  triggerBlobDownload(blob, `${base}_${params.metadata.sheetName}_Limpio.csv`);
}

function sanitizeSqlIdentifier(raw: string): string {
  const normalized = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  const safe = normalized || "col";
  return /^\d/.test(safe) ? `c_${safe}` : safe;
}

function quoteSqlIdentifier(ident: string, dialect: SqlDialect): string {
  if (dialect === "sqlserver") return `[${ident}]`;
  if (dialect === "mysql") return `\`${ident}\``;
  return `"${ident}"`;
}

function inferSqlColumnType(col: ColumnProfile, dialect: SqlDialect): string {
  const paddedLen = Math.min(
    1000,
    Math.max(32, Math.ceil((col.maxStringLength * 1.4) / 16) * 16)
  );

  if (col.inferredType === "date") {
    return "DATE";
  }
  if (col.inferredType === "boolean") {
    return dialect === "sqlserver" ? "BIT" : "BOOLEAN";
  }
  if (col.inferredType === "number") {
    if (col.isIntegerOnly) {
      const maxAbs = col.numericStats
        ? Math.max(Math.abs(col.numericStats.min), Math.abs(col.numericStats.max))
        : 0;
      return maxAbs > 2_000_000_000 ? "BIGINT" : "INTEGER";
    }
    return "DECIMAL(18, 2)";
  }
  if (col.inferredType === "id") {
    return dialect === "sqlserver"
      ? `NVARCHAR(${Math.min(128, paddedLen)})`
      : `VARCHAR(${Math.min(128, paddedLen)})`;
  }
  if (col.maxStringLength > 255) {
    return dialect === "sqlserver" ? "NVARCHAR(MAX)" : "TEXT";
  }
  return dialect === "sqlserver" ? `NVARCHAR(${paddedLen})` : `VARCHAR(${paddedLen})`;
}

/**
 * Generates a production-ready SQL CREATE TABLE script inferred from the audited
 * column profiles (types, lengths, NOT NULL constraints, and primary key suggestion).
 */
export function generateSqlCreateTable(params: {
  audit: AuditResult;
  tableName: string;
  dialect: SqlDialect;
  sourceFileName: string;
}): string {
  const { audit, tableName, dialect, sourceFileName } = params;
  const cleanTable = sanitizeSqlIdentifier(tableName || "staging_datos_limpios");
  const quotedTable = quoteSqlIdentifier(cleanTable, dialect);

  const primaryKeyCol = audit.columns.find(
    (c) => c.inferredType === "id" && c.nullCount === 0 && c.duplicateCount === 0
  );

  const colDefs = audit.columns.map((col) => {
    const ident = quoteSqlIdentifier(sanitizeSqlIdentifier(col.name), dialect);
    const sqlType = inferSqlColumnType(col, dialect);
    const nullability = col.nullCount === 0 ? "NOT NULL" : "NULL";
    const comment =
      col.inferredType === "id" && primaryKeyCol?.name === col.name
        ? " -- Clave primaria sugerida"
        : "";
    return `  ${ident} ${sqlType} ${nullability}${comment}`;
  });

  if (primaryKeyCol) {
    const pkIdent = quoteSqlIdentifier(sanitizeSqlIdentifier(primaryKeyCol.name), dialect);
    const pkName = quoteSqlIdentifier(`pk_${cleanTable}`, dialect);
    colDefs.push(`  CONSTRAINT ${pkName} PRIMARY KEY (${pkIdent})`);
  }

  const dialectTitle =
    dialect === "postgresql"
      ? "PostgreSQL"
      : dialect === "sqlserver"
        ? "SQL Server (T-SQL)"
        : "MySQL 8+";

  const lines = [
    `-- =============================================================================`,
    `-- DataQuality Sentinel — DDL inferido automáticamente (${dialectTitle})`,
    `-- Origen: ${sourceFileName}`,
    `-- Filas auditadas: ${audit.totalRows.toLocaleString("es-ES")} | Score de Salud: ${audit.healthScore.toFixed(1)}% (${audit.healthStatus})`,
    `-- =============================================================================`,
    ``,
    dialect === "sqlserver"
      ? `CREATE TABLE ${quotedTable} (`
      : `CREATE TABLE IF NOT EXISTS ${quotedTable} (`,
    colDefs.join(",\n"),
    `);`,
  ];

  return lines.join("\n");
}

export function exportSqlCreateTable(params: {
  audit: AuditResult;
  tableName: string;
  dialect: SqlDialect;
  metadata: DatasetMetadata;
}): void {
  const sql = generateSqlCreateTable({
    audit: params.audit,
    tableName: params.tableName,
    dialect: params.dialect,
    sourceFileName: params.metadata.fileName,
  });
  const blob = new Blob([sql], { type: "application/sql;charset=utf-8;" });
  const safeTable = sanitizeSqlIdentifier(params.tableName || "staging_datos");
  triggerBlobDownload(blob, `${safeTable}_${params.dialect}.sql`);
}

/**
 * Generates and downloads a multi-sheet .xlsx workbook via SheetJS:
 *  - Datos_Limpios
 *  - Filas_Con_Errores
 *  - Resumen_Auditoria
 */
export function exportCleanExcelWorkbook(params: {
  headers: string[];
  originalRows: DataRow[];
  baselineAudit: AuditResult;
  cleaningOutput: CleaningOutput;
  rules: CleaningRules;
  metadata: DatasetMetadata;
}): void {
  const { headers, originalRows, baselineAudit, cleaningOutput, rules, metadata } = params;
  const activeAudit = cleaningOutput.cleanedAudit;
  const workbook = XLSX.utils.book_new();

  // 1. Sheet: Datos_Limpios
  const cleanSheetData = cleaningOutput.cleanedRows.map((row) => {
    const ordered: Record<string, unknown> = {};
    for (const h of headers) {
      ordered[h] = row[h] ?? "";
    }
    return ordered;
  });
  const wsClean = XLSX.utils.json_to_sheet(cleanSheetData, { header: headers });
  wsClean["!cols"] = autoFitColumnWidths(cleanSheetData);
  XLSX.utils.book_append_sheet(workbook, wsClean, "Datos_Limpios");

  // 2. Sheet: Filas_Con_Errores
  const anomaliesSource =
    activeAudit.anomalies.length > 0 ? activeAudit.anomalies : baselineAudit.anomalies;
  const rowsSource =
    activeAudit.anomalies.length > 0 ? cleaningOutput.cleanedRows : originalRows;
  const statusTag =
    activeAudit.anomalies.length > 0
      ? "Pendiente de revisión"
      : "Resuelto por limpieza automática";

  const errorRowsFormatted = anomaliesSource.map((an) => {
    const sourceRow = rowsSource[an.rowIndex - 1] ?? {};
    const record: Record<string, unknown> = {
      Fila_Nro: an.rowIndex,
      Estado: statusTag,
      Severidad:
        an.severity === "critical"
          ? "Crítica"
          : an.severity === "medium"
            ? "Media"
            : "Leve",
      Tipo_Anomalia: ANOMALY_CATEGORY_LABELS[an.category],
      Columna_Afectada: an.column,
      Valor_Detectado: an.rawValue,
      Detalle_Hallazgo: an.message,
      Accion_Sugerida: an.suggestion ?? "",
    };
    for (const h of headers) {
      record[`Orig_${h}`] = sourceRow[h] ?? "";
    }
    return record;
  });

  const wsErrors =
    errorRowsFormatted.length > 0
      ? XLSX.utils.json_to_sheet(errorRowsFormatted)
      : XLSX.utils.aoa_to_sheet([
          ["Estado", "Mensaje"],
          ["Limpio", "No se detectaron filas con anomalías en este conjunto de datos."],
        ]);
  if (errorRowsFormatted.length > 0) {
    wsErrors["!cols"] = autoFitColumnWidths(errorRowsFormatted);
  }
  XLSX.utils.book_append_sheet(workbook, wsErrors, "Filas_Con_Errores");

  // 3. Sheet: Resumen_Auditoria
  const summaryRows: Array<Array<string | number>> = [
    ["DATAQUALITY SENTINEL — RESUMEN DE AUDITORÍA"],
    ["Archivo auditado", metadata.fileName],
    ["Hoja de origen", metadata.sheetName],
    ["Fecha de exportación", new Date().toLocaleString("es-ES")],
    ["Procesamiento", "100% local en navegador (cero transmisión a servidores)"],
    [],
    ["INDICADORES CLAVE (KPI)", "Original", "Post-Limpieza", "Variación"],
    [
      "Score de Salud de Datos (%)",
      baselineAudit.healthScore,
      activeAudit.healthScore,
      Number((activeAudit.healthScore - baselineAudit.healthScore).toFixed(1)),
    ],
    ["Estado de Salud", baselineAudit.healthStatus, activeAudit.healthStatus, ""],
    [
      "Total de Filas",
      baselineAudit.totalRows,
      activeAudit.totalRows,
      activeAudit.totalRows - baselineAudit.totalRows,
    ],
    ["Total de Columnas", baselineAudit.totalColumns, activeAudit.totalColumns, 0],
    [
      "Total de Anomalías",
      baselineAudit.totalAnomalies,
      activeAudit.totalAnomalies,
      activeAudit.totalAnomalies - baselineAudit.totalAnomalies,
    ],
    [
      "% Filas Limpias para Power BI",
      `${baselineAudit.cleanRowsPercentage}%`,
      `${activeAudit.cleanRowsPercentage}%`,
      `${(activeAudit.cleanRowsPercentage - baselineAudit.cleanRowsPercentage).toFixed(1)} pp`,
    ],
    [],
    ["REGLAS DE LIMPIEZA APLICADAS", "Estado", "Impacto"],
    [
      "Eliminar duplicados exactos y por ID",
      rules.removeDuplicates ? "Activada" : "Desactivada",
      `${cleaningOutput.removedDuplicatesCount} filas eliminadas`,
    ],
    [
      "Recortar espacios y normalizar texto/categorías",
      rules.trimAndNormalizeText ? "Activada" : "Desactivada",
      `${cleaningOutput.normalizedTextCells} celdas normalizadas`,
    ],
    [
      "Estandarizar fechas a ISO (YYYY-MM-DD)",
      rules.standardizeDates ? "Activada" : "Desactivada",
      `${cleaningOutput.standardizedDateCells} fechas estandarizadas`,
    ],
    [
      "Extraer números con texto/moneda incrustado",
      rules.cleanNumericText ? "Activada" : "Desactivada",
      `${cleaningOutput.cleanedNumericCells} celdas numéricas corregidas`,
    ],
    [
      "Reemplazar nulos y placeholders",
      rules.replaceNulls ? "Activada" : "Desactivada",
      `${cleaningOutput.replacedNullCells} celdas imputadas`,
    ],
    [
      "Recalcular totales aritméticos (Cantidad × Costo)",
      rules.recalculateTotals ? "Activada" : "Desactivada",
      `${cleaningOutput.recalculatedTotalCells} totales recalculados`,
    ],
    [],
    ["DISTRIBUCIÓN DE ANOMALÍAS (POST-LIMPIEZA)", "Cantidad"],
    ["Duplicados", activeAudit.anomaliesByCategory.duplicate],
    ["Nulos / Vacíos", activeAudit.anomaliesByCategory.null],
    ["Fechas Inválidas / Mixtas", activeAudit.anomaliesByCategory.invalid_date],
    ["Outliers Estadísticos", activeAudit.anomaliesByCategory.outlier],
    ["Formato y Texto", activeAudit.anomaliesByCategory.format],
    ["Reglas Cruzadas", activeAudit.anomaliesByCategory.cross_column],
    [],
    [
      "DIAGNÓSTICO POR COLUMNA",
      "Tipo Inferido",
      "Completitud (%)",
      "% Nulos",
      "Únicos",
      "Duplicados",
      "Outliers",
      "Fechas Inv.",
      "Formato",
      "Reglas Cruzadas",
      "Total Anomalías",
    ],
    ...activeAudit.columns.map((col) => [
      col.name,
      COLUMN_TYPE_LABELS[col.inferredType],
      col.completeness,
      col.nullRate,
      col.uniqueCount,
      col.duplicateCount,
      col.outlierCount,
      col.invalidDateCount,
      col.formatIssueCount,
      col.crossColumnIssueCount,
      col.totalAnomalies,
    ]),
  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary["!cols"] = [
    { wch: 40 },
    { wch: 20 },
    { wch: 18 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 15 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(workbook, wsSummary, "Resumen_Auditoria");

  const wbout = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
  const blob = new Blob([wbout], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const base = getBaseFileName(metadata.fileName);
  triggerBlobDownload(blob, `${base}_DataQuality_Limpio.xlsx`);
}

/**
 * Generates and downloads a self-contained, styled executive HTML audit report
 * ready to print to PDF or email to a client / BI manager.
 */
export function exportHtmlAuditReport(params: {
  baselineAudit: AuditResult;
  cleaningOutput: CleaningOutput;
  rules: CleaningRules;
  metadata: DatasetMetadata;
}): void {
  const { baselineAudit, cleaningOutput, rules, metadata } = params;
  const activeAudit = cleaningOutput.cleanedAudit;
  const deltaScore = Number(
    (activeAudit.healthScore - baselineAudit.healthScore).toFixed(1)
  );
  const deltaLabel =
    deltaScore > 0 ? `+${deltaScore} pts tras limpieza` : "Sin cambios aplicados";

  const statusColor =
    activeAudit.healthStatus === "Óptimo"
      ? "#4EDEA3"
      : activeAudit.healthStatus === "Revisión"
        ? "#F59E0B"
        : "#F43F5E";

  const colRowsHtml = activeAudit.columns
    .map(
      (col) => `
      <tr>
        <td class="mono strong">${escapeHtml(col.name)}</td>
        <td><span class="pill">${escapeHtml(COLUMN_TYPE_LABELS[col.inferredType])}</span></td>
        <td class="mono">
          <div class="bar-wrap">
            <div class="bar-track"><div class="bar-fill" style="width:${col.completeness}%;background:${col.completeness >= 95 ? "#4EDEA3" : col.completeness >= 85 ? "#4D8EFF" : "#F59E0B"}"></div></div>
            <span>${col.completeness.toFixed(1)}%</span>
          </div>
        </td>
        <td class="mono num">${col.nullRate.toFixed(1)}%</td>
        <td class="mono num">${col.uniqueCount.toLocaleString("es-ES")}</td>
        <td class="mono num">${col.duplicateCount}</td>
        <td class="mono num">${col.outlierCount}</td>
        <td class="mono num">${col.invalidDateCount}</td>
        <td class="mono num">${col.formatIssueCount + col.crossColumnIssueCount}</td>
      </tr>`
    )
    .join("");

  const sampleFindings = activeAudit.anomalies.slice(0, 35);
  const findingsHtml =
    sampleFindings.length > 0
      ? sampleFindings
          .map(
            (an) => `
      <tr>
        <td class="mono num">#${an.rowIndex}</td>
        <td class="mono">${escapeHtml(an.column)}</td>
        <td class="mono muted">${escapeHtml(an.rawValue)}</td>
        <td>${escapeHtml(ANOMALY_CATEGORY_LABELS[an.category])}</td>
        <td><span class="sev sev-${an.severity}">${an.severity === "critical" ? "Crítica" : an.severity === "medium" ? "Media" : "Leve"}</span></td>
        <td>${escapeHtml(an.message)}</td>
      </tr>`
          )
          .join("")
      : `<tr><td colspan="6" style="text-align:center;color:#4EDEA3;padding:18px;">Sin anomalías pendientes tras aplicar las reglas de limpieza.</td></tr>`;

  const rulesList = [
    {
      label: "Eliminar duplicados exactos y por ID",
      active: rules.removeDuplicates,
      impact: `${cleaningOutput.removedDuplicatesCount} filas removidas`,
    },
    {
      label: "Recortar espacios y normalizar categorías",
      active: rules.trimAndNormalizeText,
      impact: `${cleaningOutput.normalizedTextCells} celdas normalizadas`,
    },
    {
      label: "Estandarizar fechas a ISO (YYYY-MM-DD)",
      active: rules.standardizeDates,
      impact: `${cleaningOutput.standardizedDateCells} fechas convertidas`,
    },
    {
      label: "Limpiar números con texto incrustado",
      active: rules.cleanNumericText,
      impact: `${cleaningOutput.cleanedNumericCells} valores extraídos`,
    },
    {
      label: "Reemplazar nulos y placeholders",
      active: rules.replaceNulls,
      impact: `${cleaningOutput.replacedNullCells} celdas imputadas`,
    },
    {
      label: "Recalcular totales aritméticos",
      active: rules.recalculateTotals,
      impact: `${cleaningOutput.recalculatedTotalCells} totales recalculados`,
    },
  ];

  const rulesHtml = rulesList
    .map(
      (r) => `
      <div class="rule-item ${r.active ? "rule-on" : ""}">
        <span>${r.active ? "✓" : "○"} ${escapeHtml(r.label)}</span>
        <span class="mono muted">${r.active ? escapeHtml(r.impact) : "No aplicada"}</span>
      </div>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Reporte de Calidad de Datos — ${escapeHtml(metadata.fileName)}</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 32px 24px;
    background: #0B1326;
    color: #E6ECF8;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.5;
  }
  .container { max-width: 1080px; margin: 0 auto; }
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    padding-bottom: 20px;
    border-bottom: 1px solid #424754;
    margin-bottom: 24px;
    flex-wrap: wrap;
  }
  .brand { font-size: 13px; letter-spacing: 0.12em; text-transform: uppercase; color: #4D8EFF; font-weight: 700; }
  h1 { margin: 6px 0 4px; font-size: 26px; letter-spacing: -0.02em; }
  .meta { font-size: 13px; color: #94A3B8; }
  .badge-priv {
    background: rgba(78,222,163,0.12);
    color: #4EDEA3;
    border: 1px solid rgba(78,222,163,0.35);
    padding: 6px 12px;
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
  }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 24px;
  }
  .card {
    background: #131B2E;
    border: 1px solid #424754;
    border-radius: 12px;
    padding: 18px;
  }
  .kpi-label { font-size: 12px; color: #94A3B8; text-transform: uppercase; letter-spacing: 0.06em; }
  .kpi-value { font-size: 30px; font-weight: 700; margin: 8px 0 4px; font-variant-numeric: tabular-nums; }
  .kpi-sub { font-size: 12px; color: #94A3B8; }
  .section { margin-bottom: 26px; }
  .section h2 { font-size: 16px; margin: 0 0 12px; color: #E6ECF8; letter-spacing: -0.01em; }
  .rules-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .rule-item {
    background: #171F33;
    border: 1px solid #424754;
    border-radius: 8px;
    padding: 10px 14px;
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 13px;
  }
  .rule-on { border-color: rgba(78,222,163,0.5); background: rgba(78,222,163,0.06); }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; background: #131B2E; border-radius: 10px; overflow: hidden; border: 1px solid #424754; }
  th { text-align: left; background: #171F33; color: #94A3B8; font-weight: 600; padding: 10px 12px; border-bottom: 1px solid #424754; }
  td { padding: 9px 12px; border-bottom: 1px solid rgba(66,71,84,0.45); vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-variant-numeric: tabular-nums; }
  .strong { font-weight: 600; color: #FFFFFF; }
  .muted { color: #94A3B8; }
  .num { text-align: right; }
  .pill { background: #171F33; border: 1px solid #424754; padding: 2px 8px; border-radius: 999px; font-size: 11px; color: #CBD5E1; }
  .bar-wrap { display: flex; align-items: center; gap: 8px; }
  .bar-track { flex: 1; height: 6px; background: #0B1326; border-radius: 999px; overflow: hidden; min-width: 60px; }
  .bar-fill { height: 100%; border-radius: 999px; }
  .sev { padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  .sev-critical { background: rgba(244,63,94,0.16); color: #FB7185; border: 1px solid rgba(244,63,94,0.4); }
  .sev-medium { background: rgba(245,158,11,0.16); color: #FBBF24; border: 1px solid rgba(245,158,11,0.4); }
  .sev-low { background: rgba(77,142,255,0.16); color: #7AAEFF; border: 1px solid rgba(77,142,255,0.4); }
  .footer { text-align: center; font-size: 12px; color: #64748B; margin-top: 28px; padding-top: 16px; border-top: 1px solid #424754; }
  @media (max-width: 820px) {
    .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .rules-grid { grid-template-columns: 1fr; }
  }
  @media print {
    body { background: #FFFFFF; color: #0F172A; padding: 12px; }
    .card, table, .rule-item { background: #FFFFFF; border-color: #CBD5E1; color: #0F172A; }
    th { background: #F1F5F9; color: #334155; }
    .strong { color: #0F172A; }
    .muted, .meta, .kpi-label, .kpi-sub { color: #475569; }
    .bar-track { background: #E2E8F0; }
    .pill { background: #F8FAFC; color: #1E293B; border-color: #CBD5E1; }
  }
</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="brand">DataQuality Sentinel — Reporte Ejecutivo de Auditoría</div>
        <h1>${escapeHtml(metadata.fileName)}</h1>
        <div class="meta">Hoja: ${escapeHtml(metadata.sheetName)} · Generado: ${escapeHtml(new Date().toLocaleString("es-ES"))} · Duración análisis: ${activeAudit.auditDurationMs} ms</div>
      </div>
      <div class="badge-priv">Procesamiento 100% local y privado</div>
    </div>

    <div class="kpi-grid">
      <div class="card">
        <div class="kpi-label">Score de Salud</div>
        <div class="kpi-value" style="color:${statusColor}">${activeAudit.healthScore.toFixed(1)}%</div>
        <div class="kpi-sub">Estado: <strong>${activeAudit.healthStatus}</strong> · ${escapeHtml(deltaLabel)}</div>
      </div>
      <div class="card">
        <div class="kpi-label">Volumen Auditado</div>
        <div class="kpi-value">${activeAudit.totalRows.toLocaleString("es-ES")}</div>
        <div class="kpi-sub">${activeAudit.totalColumns} columnas · ${activeAudit.totalCells.toLocaleString("es-ES")} celdas</div>
      </div>
      <div class="card">
        <div class="kpi-label">Anomalías Detectadas</div>
        <div class="kpi-value" style="color:#4D8EFF">${activeAudit.totalAnomalies.toLocaleString("es-ES")}</div>
        <div class="kpi-sub">Críticas: ${activeAudit.anomaliesBySeverity.critical} · Medias: ${activeAudit.anomaliesBySeverity.medium} · Leves: ${activeAudit.anomaliesBySeverity.low}</div>
      </div>
      <div class="card">
        <div class="kpi-label">Filas Limpias Power BI</div>
        <div class="kpi-value" style="color:#4EDEA3">${activeAudit.cleanRowsPercentage.toFixed(1)}%</div>
        <div class="kpi-sub">${activeAudit.cleanRowsCount.toLocaleString("es-ES")} de ${activeAudit.totalRows.toLocaleString("es-ES")} filas listas</div>
      </div>
    </div>

    <div class="section">
      <h2>Reglas de Limpieza Automática Configuradas</h2>
      <div class="rules-grid">${rulesHtml}</div>
    </div>

    <div class="section">
      <h2>Diagnóstico por Columna</h2>
      <table>
        <thead>
          <tr>
            <th>Columna</th>
            <th>Tipo</th>
            <th>Completitud</th>
            <th class="num">% Nulos</th>
            <th class="num">Únicos</th>
            <th class="num">Duplicados</th>
            <th class="num">Outliers</th>
            <th class="num">Fechas Inv.</th>
            <th class="num">Fmt / Cruzadas</th>
          </tr>
        </thead>
        <tbody>${colRowsHtml}</tbody>
      </table>
    </div>

    <div class="section">
      <h2>Muestra de Hallazgos Técnicos (${sampleFindings.length} de ${activeAudit.totalAnomalies.toLocaleString("es-ES")})</h2>
      <table>
        <thead>
          <tr>
            <th class="num">Fila</th>
            <th>Columna</th>
            <th>Valor</th>
            <th>Categoría</th>
            <th>Severidad</th>
            <th>Hallazgo</th>
          </tr>
        </thead>
        <tbody>${findingsHtml}</tbody>
      </table>
    </div>

    <div class="footer">
      Generado con DataQuality Sentinel · Auditoría de calidad de datos previa a carga en Power BI, SQL o ERP.
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const base = getBaseFileName(metadata.fileName);
  triggerBlobDownload(blob, `${base}_Reporte_Auditoria.html`);
}
