import { inferDateColumnPreference, parseStrictDate } from "./dateUtils";
import {
  AnomalyCategory,
  AnomalyRecord,
  ArithmeticTriad,
  AuditResult,
  CellValue,
  ColumnProfile,
  CrossColumnCheckSummary,
  DataRow,
  DateOrderPair,
  HealthStatus,
  InferredColumnType,
  NumericStats,
  SeverityLevel,
} from "./types";

export const NULL_PLACEHOLDERS = new Set([
  "",
  "n/a",
  "na",
  "n.a.",
  "n.a",
  "-",
  "--",
  "---",
  "null",
  "none",
  "nil",
  "undefined",
  "#n/a",
  "#na",
  "nan",
  "sin dato",
  "sin datos",
  "tbd",
  "s/d",
]);

const ID_HEADER_HINT =
  /(^id$|_id$|^id_|codigo|código|folio|sku|clave|oc_id|order_id|invoice|factura)/i;
const DATE_HEADER_HINT =
  /(fecha|date|fec_|_at$|timestamp|entrega|emision|emisión|vencimiento)/i;
const NON_NEGATIVE_HINT =
  /(costo|cost|precio|price|monto|amount|total|cantidad|qty|quantity|importe|venta|stock|unidades|plazo|calificacion|sla)/i;

const START_DATE_HINT = /(orden|order|inicio|start|emision|emisión|pedido|creacion|creación|alta)/i;
const END_DATE_HINT = /(entrega|delivery|fin|end|cierre|vencimiento|due|pago|recepcion|recepción)/i;

const QTY_HINT = /(cantidad|qty|quantity|unidades|units|piezas)/i;
const UNIT_COST_HINT = /(costo_unit|precio_unit|unit_cost|unit_price|precio_u|costo_u|tarifa)/i;
const TOTAL_HINT = /(monto_total|importe_total|precio_total|costo_total|^total$|_total$|subtotal|monto|importe)/i;

const MAX_STORED_ANOMALIES = 6000;
const MAX_SAMPLE_ISSUES_PER_COLUMN = 15;

export function isNullOrPlaceholder(value: CellValue): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return Number.isNaN(value);
  if (typeof value === "boolean") return false;
  const normalized = value.trim().toLowerCase();
  return NULL_PLACEHOLDERS.has(normalized);
}

export function normalizeTextKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function hasWhitespaceIssue(raw: string): boolean {
  return raw !== raw.trim() || /\s{2,}/.test(raw);
}

export interface NumericParseInfo {
  isNumeric: boolean;
  value: number;
  hasEmbeddedText: boolean;
}

/**
 * Extracts numeric values from both pure numbers and dirty strings
 * such as "$1,250.00", "450 USD", "USD 890.50", "12 uds", "96.5%".
 */
export function parseNumericCandidate(val: CellValue): NumericParseInfo {
  if (typeof val === "number" && Number.isFinite(val)) {
    return { isNumeric: true, value: val, hasEmbeddedText: false };
  }
  if (typeof val !== "string") {
    return { isNumeric: false, value: NaN, hasEmbeddedText: false };
  }

  const trimmed = val.trim();
  if (!trimmed) return { isNumeric: false, value: NaN, hasEmbeddedText: false };

  if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    if (Number.isFinite(n)) {
      return {
        isNumeric: true,
        value: n,
        hasEmbeddedText: val !== trimmed,
      };
    }
  }

  if (/\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/.test(trimmed)) {
    return { isNumeric: false, value: NaN, hasEmbeddedText: false };
  }
  if (/^[A-Za-z]{2,}-\d/.test(trimmed)) {
    return { isNumeric: false, value: NaN, hasEmbeddedText: false };
  }

  const numericTokenMatch = trimmed.match(
    /^(?:[A-Za-z$€£¥₡S/.\s]{0,12})(-?\d{1,3}(?:,\d{3})*(?:\.\d+)?|-?\d+(?:\.\d+)?)(?:[\s%A-Za-z.$€£¥/]{0,16})$/
  );
  if (numericTokenMatch) {
    const rawNum = numericTokenMatch[1].replace(/,/g, "");
    const n = Number(rawNum);
    if (Number.isFinite(n)) {
      return {
        isNumeric: true,
        value: n,
        hasEmbeddedText: true,
      };
    }
  }

  return { isNumeric: false, value: NaN, hasEmbeddedText: false };
}

function computeNumericStats(values: number[]): NumericStats | undefined {
  if (values.length < 4) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;

  const percentile = (p: number): number => {
    const idx = (n - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  };

  const q1 = percentile(0.25);
  const median = percentile(0.5);
  const q3 = percentile(0.75);
  const iqr = q3 - q1;

  let sum = 0;
  for (const v of sorted) sum += v;
  const mean = sum / n;

  let varianceSum = 0;
  for (const v of sorted) {
    const diff = v - mean;
    varianceSum += diff * diff;
  }
  const stdDev = Math.sqrt(varianceSum / n);

  return {
    min: sorted[0],
    max: sorted[n - 1],
    mean,
    median,
    q1,
    q3,
    iqr,
    stdDev,
    lowerFence: q1 - 1.5 * iqr,
    upperFence: q3 + 1.5 * iqr,
  };
}

function chooseCanonicalVariant(variants: Map<string, number>): string {
  const entries = Array.from(variants.entries());
  entries.sort((a, b) => {
    const [valA, countA] = a;
    const [valB, countB] = b;
    if (countB !== countA) return countB - countA;
    const scoreStr = (s: string): number => {
      let score = 0;
      if (/[áéíóúüñÁÉÍÓÚÜÑ]/.test(s)) score += 3;
      if (s !== s.toUpperCase() && s !== s.toLowerCase()) score += 2;
      return score;
    };
    return scoreStr(valB) - scoreStr(valA);
  });
  return entries[0][0];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Runs a full analytical data quality audit in browser memory, including
 * cross-column temporal and arithmetic consistency checks.
 */
export function auditDataset(headers: string[], rows: DataRow[]): AuditResult {
  const startMs = performance.now();

  const totalRows = rows.length;
  const totalColumns = headers.length;
  const totalCells = totalRows * totalColumns;

  const anomalies: AnomalyRecord[] = [];
  let anomaliesTruncated = false;
  let anomalySeq = 0;

  const anomaliesBySeverity: Record<SeverityLevel, number> = {
    critical: 0,
    medium: 0,
    low: 0,
  };
  const anomaliesByCategory: Record<AnomalyCategory, number> = {
    duplicate: 0,
    null: 0,
    invalid_date: 0,
    outlier: 0,
    format: 0,
    cross_column: 0,
  };

  const dirtyRowSet = new Set<number>();

  const pushAnomaly = (
    profile: ColumnProfile | null,
    rowIndex: number,
    column: string,
    rawValue: string,
    category: AnomalyCategory,
    severity: SeverityLevel,
    message: string,
    suggestion?: string
  ) => {
    anomaliesBySeverity[severity]++;
    anomaliesByCategory[category]++;
    dirtyRowSet.add(rowIndex);

    const record: AnomalyRecord = {
      id: `an-${++anomalySeq}`,
      rowIndex,
      column,
      rawValue,
      category,
      severity,
      message,
      suggestion,
    };

    if (profile) {
      profile.totalAnomalies++;
      if (profile.sampleIssues.length < MAX_SAMPLE_ISSUES_PER_COLUMN) {
        profile.sampleIssues.push(record);
      }
    }

    if (anomalies.length < MAX_STORED_ANOMALIES) {
      anomalies.push(record);
    } else {
      anomaliesTruncated = true;
    }
  };

  // 1. Exact duplicate row detection
  const seenRowSignatures = new Map<string, number>();
  const exactDuplicateRowIndices = new Set<number>();

  for (let i = 0; i < totalRows; i++) {
    const row = rows[i];
    const sig = headers
      .map((h) => {
        const v = row[h];
        return v === null || v === undefined ? "" : String(v);
      })
      .join("\u001F");

    const firstIdx = seenRowSignatures.get(sig);
    if (firstIdx !== undefined) {
      exactDuplicateRowIndices.add(i + 1);
      pushAnomaly(
        null,
        i + 1,
        headers[0] ?? "Fila completa",
        String(row[headers[0]] ?? "(fila duplicada)"),
        "duplicate",
        "critical",
        `Registro duplicado exacto de la fila #${firstIdx}`,
        "Eliminar registro duplicado"
      );
    } else {
      seenRowSignatures.set(sig, i + 1);
    }
  }

  // 2. Column-by-column profiling and anomaly detection
  const columnProfiles: ColumnProfile[] = [];
  const profileByName = new Map<string, ColumnProfile>();
  const datePreferMdyByCol = new Map<string, boolean>();
  let duplicateIdRows = 0;
  let totalDateCells = 0;
  let totalDateAnomalies = 0;
  let totalNumericCells = 0;
  let totalOutlierAnomalies = 0;
  let totalNonNullCells = 0;

  for (const colName of headers) {
    let nullCount = 0;
    let maxStringLength = 0;
    const nonNullValues: Array<{ rowIndex: number; val: CellValue; str: string }> = [];
    const exactUnique = new Set<string>();

    for (let i = 0; i < totalRows; i++) {
      const val = rows[i][colName];
      if (isNullOrPlaceholder(val)) {
        nullCount++;
      } else {
        const str = String(val);
        if (str.length > maxStringLength) maxStringLength = str.length;
        nonNullValues.push({ rowIndex: i + 1, val, str });
        exactUnique.add(str);
      }
    }

    const nonNullCount = nonNullValues.length;
    totalNonNullCells += nonNullCount;

    const sampleStrings = nonNullValues.map((item) => item.str);
    const datePref = inferDateColumnPreference(sampleStrings);

    let numericMatchCount = 0;
    let booleanMatchCount = 0;
    for (const item of nonNullValues) {
      if (parseNumericCandidate(item.val).isNumeric) {
        numericMatchCount++;
      }
      const low = item.str.trim().toLowerCase();
      if (["true", "false", "sí", "si", "no", "1", "0"].includes(low)) {
        booleanMatchCount++;
      }
    }

    const numericRatio = nonNullCount > 0 ? numericMatchCount / nonNullCount : 0;
    const uniqueRatio = nonNullCount > 0 ? exactUnique.size / nonNullCount : 0;

    let inferredType: InferredColumnType = "text";
    if (
      ID_HEADER_HINT.test(colName) &&
      uniqueRatio >= 0.7 &&
      !datePref.looksLikeDateColumn
    ) {
      inferredType = "id";
    } else if (
      datePref.looksLikeDateColumn ||
      (DATE_HEADER_HINT.test(colName) && numericRatio < 0.5)
    ) {
      inferredType = "date";
    } else if (numericRatio >= 0.72) {
      inferredType = "number";
    } else if (
      nonNullCount > 0 &&
      booleanMatchCount / nonNullCount >= 0.92 &&
      exactUnique.size <= 4
    ) {
      inferredType = "boolean";
    } else if (
      nonNullCount > 0 &&
      exactUnique.size <= Math.min(45, Math.max(8, nonNullCount * 0.25))
    ) {
      inferredType = "category";
    } else {
      inferredType = "text";
    }

    const profile: ColumnProfile = {
      name: colName,
      inferredType,
      totalCount: totalRows,
      nonNullCount,
      nullCount,
      nullRate: totalRows > 0 ? round1((nullCount / totalRows) * 100) : 0,
      completeness: totalRows > 0 ? round1(((totalRows - nullCount) / totalRows) * 100) : 100,
      uniqueCount: exactUnique.size,
      duplicateCount: 0,
      outlierCount: 0,
      invalidDateCount: 0,
      formatIssueCount: 0,
      crossColumnIssueCount: 0,
      totalAnomalies: 0,
      maxStringLength,
      sampleIssues: [],
    };

    // Flag nulls & placeholders
    for (let i = 0; i < totalRows; i++) {
      const val = rows[i][colName];
      if (isNullOrPlaceholder(val)) {
        const displayRaw =
          val === null || val === undefined || val === ""
            ? "(vacío)"
            : String(val);
        const severity: SeverityLevel =
          inferredType === "id" || inferredType === "date" ? "critical" : "medium";
        pushAnomaly(
          profile,
          i + 1,
          colName,
          displayRaw,
          "null",
          severity,
          displayRaw === "(vacío)"
            ? "Valor nulo o celda vacía"
            : `Placeholder detectado ("${displayRaw}") tratado como nulo`,
          inferredType === "number"
            ? "Imputar con valor numérico por defecto (0)"
            : "Imputar con valor por defecto"
        );
      }
    }

    // Type-specific checks
    if (inferredType === "id") {
      const seenIds = new Map<string, number>();
      for (const item of nonNullValues) {
        const trimmed = item.str.trim();
        if (hasWhitespaceIssue(item.str)) {
          profile.formatIssueCount++;
          pushAnomaly(
            profile,
            item.rowIndex,
            colName,
            item.str,
            "format",
            "low",
            "Espacios extra en identificador clave",
            `Recortar a "${trimmed}"`
          );
        }
        const prevRow = seenIds.get(trimmed);
        if (prevRow !== undefined) {
          profile.duplicateCount++;
          if (!exactDuplicateRowIndices.has(item.rowIndex)) {
            duplicateIdRows++;
            pushAnomaly(
              profile,
              item.rowIndex,
              colName,
              trimmed,
              "duplicate",
              "critical",
              `ID duplicado (ya existe en fila #${prevRow})`,
              "Consolidar o eliminar registro con clave repetida"
            );
          } else if (profile.sampleIssues.length < MAX_SAMPLE_ISSUES_PER_COLUMN) {
            profile.sampleIssues.push({
              id: `id-dup-${item.rowIndex}-${colName}`,
              rowIndex: item.rowIndex,
              column: colName,
              rawValue: trimmed,
              category: "duplicate",
              severity: "critical",
              message: `ID repetido por fila duplicada exacta (fila #${prevRow})`,
              suggestion: "Eliminar duplicado",
            });
          }
        } else {
          seenIds.set(trimmed, item.rowIndex);
        }
      }
    } else if (inferredType === "date") {
      totalDateCells += nonNullCount;
      profile.dominantDateFormat = datePref.dominantFormat;
      datePreferMdyByCol.set(colName, datePref.preferMDY);
      const validFormatsSeen = new Set<string>();

      const parsedItems = nonNullValues.map((item) => {
        const res = parseStrictDate(item.str, datePref.preferMDY);
        if (res.valid) validFormatsSeen.add(res.format);
        return { item, res };
      });

      const hasMixedFormats = validFormatsSeen.size > 1;

      for (const { item, res } of parsedItems) {
        if (!res.valid) {
          profile.invalidDateCount++;
          totalDateAnomalies++;
          pushAnomaly(
            profile,
            item.rowIndex,
            colName,
            item.str,
            "invalid_date",
            "critical",
            res.reason ?? `Fecha inválida ("${item.str}")`,
            "Revisar y corregir fecha en origen"
          );
        } else if (
          res.format !== "ISO" &&
          (hasMixedFormats || res.format !== datePref.dominantFormat)
        ) {
          profile.invalidDateCount++;
          totalDateAnomalies++;
          pushAnomaly(
            profile,
            item.rowIndex,
            colName,
            item.str,
            "invalid_date",
            "medium",
            `Formato de fecha mixto (${res.format}); se recomienda ISO YYYY-MM-DD`,
            `Estandarizar a ${res.iso}`
          );
        } else if (hasWhitespaceIssue(item.str)) {
          profile.formatIssueCount++;
          pushAnomaly(
            profile,
            item.rowIndex,
            colName,
            item.str,
            "format",
            "low",
            "Espacios extra alrededor de la fecha",
            `Recortar a "${item.str.trim()}"`
          );
        }
      }
    } else if (inferredType === "number") {
      totalNumericCells += nonNullCount;
      const numericEntries: Array<{ rowIndex: number; raw: string; value: number }> = [];
      let allIntegers = true;

      for (const item of nonNullValues) {
        const parsed = parseNumericCandidate(item.val);
        if (!parsed.isNumeric) {
          profile.formatIssueCount++;
          pushAnomaly(
            profile,
            item.rowIndex,
            colName,
            item.str,
            "format",
            "critical",
            `Texto no numérico en columna numérica ("${item.str}")`,
            "Corregir valor o convertir a número"
          );
        } else {
          if (!Number.isInteger(parsed.value)) allIntegers = false;
          numericEntries.push({
            rowIndex: item.rowIndex,
            raw: item.str,
            value: parsed.value,
          });
          if (parsed.hasEmbeddedText) {
            profile.formatIssueCount++;
            pushAnomaly(
              profile,
              item.rowIndex,
              colName,
              item.str,
              "format",
              "medium",
              `Número con texto/moneda incrustado ("${item.str}")`,
              `Convertir a ${parsed.value}`
            );
          }
        }
      }

      profile.isIntegerOnly = numericEntries.length > 0 && allIntegers;
      const stats = computeNumericStats(numericEntries.map((e) => e.value));
      profile.numericStats = stats;

      if (stats && numericEntries.length >= 8) {
        const enforceNonNegative = NON_NEGATIVE_HINT.test(colName);
        for (const entry of numericEntries) {
          const zScore =
            stats.stdDev > 0 ? Math.abs((entry.value - stats.mean) / stats.stdDev) : 0;
          const outsideIqr =
            stats.iqr > 0 &&
            (entry.value < stats.lowerFence || entry.value > stats.upperFence);
          const isExtremeOutlier =
            (outsideIqr && (zScore >= 2.2 || entry.value > stats.q3 + 3 * stats.iqr)) ||
            zScore > 3.0;
          const isInvalidNegative = enforceNonNegative && entry.value < 0;

          if (isInvalidNegative || isExtremeOutlier) {
            profile.outlierCount++;
            totalOutlierAnomalies++;
            const reason = isInvalidNegative
              ? `Valor negativo atípico (${entry.value}) en métrica positiva`
              : `Outlier estadístico (${entry.value.toLocaleString("en-US")}; rango IQR [${round1(stats.lowerFence)}, ${round1(stats.upperFence)}], Z=${zScore.toFixed(1)})`;
            pushAnomaly(
              profile,
              entry.rowIndex,
              colName,
              entry.raw,
              "outlier",
              isInvalidNegative || zScore > 4 ? "critical" : "medium",
              reason,
              "Validar cifra con área responsable antes de cargar a BI"
            );
          }
        }
      }
    } else if (inferredType === "category") {
      const groups = new Map<string, Map<string, number>>();
      for (const item of nonNullValues) {
        const key = normalizeTextKey(item.str);
        const trimmed = item.str.replace(/\s+/g, " ").trim();
        let variantMap = groups.get(key);
        if (!variantMap) {
          variantMap = new Map<string, number>();
          groups.set(key, variantMap);
        }
        variantMap.set(trimmed, (variantMap.get(trimmed) ?? 0) + 1);
      }

      const canonicalMap: Record<string, string> = {};
      for (const [key, variantMap] of groups.entries()) {
        canonicalMap[key] = chooseCanonicalVariant(variantMap);
      }
      profile.canonicalMap = canonicalMap;

      for (const item of nonNullValues) {
        const key = normalizeTextKey(item.str);
        const canonical = canonicalMap[key];
        const wsIssue = hasWhitespaceIssue(item.str);
        const caseOrAccentIssue = item.str.trim().replace(/\s+/g, " ") !== canonical;

        if (wsIssue || caseOrAccentIssue) {
          profile.formatIssueCount++;
          const detail =
            wsIssue && caseOrAccentIssue
              ? `Espacios extra y variación de formato ("${item.str}" vs "${canonical}")`
              : wsIssue
                ? `Espacios extra en categoría ("${item.str}")`
                : `Inconsistencia de mayúsculas/acentos ("${item.str}" vs "${canonical}")`;

          pushAnomaly(
            profile,
            item.rowIndex,
            colName,
            item.str,
            "format",
            "low",
            detail,
            `Normalizar a "${canonical}"`
          );
        }
      }
    } else {
      for (const item of nonNullValues) {
        if (hasWhitespaceIssue(item.str)) {
          profile.formatIssueCount++;
          pushAnomaly(
            profile,
            item.rowIndex,
            colName,
            item.str,
            "format",
            "low",
            `Espacios extra al inicio, fin o duplicados ("${item.str}")`,
            `Recortar a "${item.str.replace(/\s+/g, " ").trim()}"`
          );
        }
      }
    }

    columnProfiles.push(profile);
    profileByName.set(colName, profile);
  }

  // 3. Cross-column validations (Temporal order & Arithmetic consistency)
  const crossColumnChecks: CrossColumnCheckSummary[] = [];
  const detectedDatePairs: DateOrderPair[] = [];
  let crossEvaluatedTotal = 0;
  let crossFailedTotal = 0;

  // 3a. Temporal consistency: start date <= end date
  const dateCols = columnProfiles.filter((c) => c.inferredType === "date");
  if (dateCols.length >= 2) {
    const startCol = dateCols.find((c) => START_DATE_HINT.test(c.name));
    const endCol = dateCols.find(
      (c) => END_DATE_HINT.test(c.name) && c.name !== startCol?.name
    );

    if (startCol && endCol) {
      detectedDatePairs.push({ startColumn: startCol.name, endColumn: endCol.name });
      const startPreferMDY = datePreferMdyByCol.get(startCol.name) ?? false;
      const endPreferMDY = datePreferMdyByCol.get(endCol.name) ?? false;
      let evaluated = 0;
      let failed = 0;

      for (let i = 0; i < totalRows; i++) {
        const sRaw = rows[i][startCol.name];
        const eRaw = rows[i][endCol.name];
        if (isNullOrPlaceholder(sRaw) || isNullOrPlaceholder(eRaw)) continue;

        const sParsed = parseStrictDate(String(sRaw), startPreferMDY);
        const eParsed = parseStrictDate(String(eRaw), endPreferMDY);
        if (!sParsed.valid || !eParsed.valid || !sParsed.iso || !eParsed.iso) continue;

        evaluated++;
        if (eParsed.iso < sParsed.iso) {
          failed++;
          endCol.crossColumnIssueCount++;
          pushAnomaly(
            endCol,
            i + 1,
            endCol.name,
            `${String(eRaw)} (< ${String(sRaw)})`,
            "cross_column",
            "critical",
            `Inconsistencia cronológica: ${endCol.name} (${eParsed.iso}) es anterior a ${startCol.name} (${sParsed.iso})`,
            `Verificar fechas entre ${startCol.name} y ${endCol.name}`
          );
        }
      }

      crossEvaluatedTotal += evaluated;
      crossFailedTotal += failed;
      crossColumnChecks.push({
        id: `date-order-${startCol.name}-${endCol.name}`,
        type: "date_order",
        label: `${endCol.name} ≥ ${startCol.name}`,
        description: `Verifica que la fecha de entrega/fin no ocurra antes de la fecha de orden/inicio.`,
        columns: [startCol.name, endCol.name],
        evaluatedRows: evaluated,
        failedRows: failed,
      });
    }
  }

  // 3b. Arithmetic consistency: Quantity * Unit Cost ≈ Total Amount
  let detectedArithmeticTriad: ArithmeticTriad | null = null;
  const numericCols = columnProfiles.filter((c) => c.inferredType === "number");
  if (numericCols.length >= 3) {
    const qtyCol = numericCols.find((c) => QTY_HINT.test(c.name));
    const unitCol = numericCols.find(
      (c) => UNIT_COST_HINT.test(c.name) && c.name !== qtyCol?.name
    );
    const totalCol = numericCols.find(
      (c) =>
        TOTAL_HINT.test(c.name) &&
        c.name !== qtyCol?.name &&
        c.name !== unitCol?.name
    );

    if (qtyCol && unitCol && totalCol) {
      detectedArithmeticTriad = {
        qtyColumn: qtyCol.name,
        unitCostColumn: unitCol.name,
        totalColumn: totalCol.name,
      };
      let evaluated = 0;
      let failed = 0;

      for (let i = 0; i < totalRows; i++) {
        const qRaw = rows[i][qtyCol.name];
        const uRaw = rows[i][unitCol.name];
        const tRaw = rows[i][totalCol.name];
        if (
          isNullOrPlaceholder(qRaw) ||
          isNullOrPlaceholder(uRaw) ||
          isNullOrPlaceholder(tRaw)
        ) {
          continue;
        }

        const q = parseNumericCandidate(qRaw);
        const u = parseNumericCandidate(uRaw);
        const t = parseNumericCandidate(tRaw);
        if (!q.isNumeric || !u.isNumeric || !t.isNumeric) continue;
        if (q.value <= 0 || u.value <= 0) continue;

        evaluated++;
        const expected = Math.round(q.value * u.value * 100) / 100;
        const tolerance = Math.max(0.05, Math.abs(expected) * 0.01);

        if (Math.abs(t.value - expected) > tolerance) {
          failed++;
          totalCol.crossColumnIssueCount++;
          pushAnomaly(
            totalCol,
            i + 1,
            totalCol.name,
            String(tRaw),
            "cross_column",
            "critical",
            `Descuadre aritmético: ${totalCol.name} (${t.value.toLocaleString("en-US")}) ≠ ${qtyCol.name} × ${unitCol.name} (${expected.toLocaleString("en-US")})`,
            `Recalcular a ${expected.toFixed(2)}`
          );
        }
      }

      crossEvaluatedTotal += evaluated;
      crossFailedTotal += failed;
      crossColumnChecks.push({
        id: `arith-${qtyCol.name}-${unitCol.name}-${totalCol.name}`,
        type: "arithmetic_total",
        label: `${totalCol.name} ≈ ${qtyCol.name} × ${unitCol.name}`,
        description: `Valida coherencia aritmética con tolerancia del 1% para evitar descuadres en Power BI.`,
        columns: [qtyCol.name, unitCol.name, totalCol.name],
        evaluatedRows: evaluated,
        failedRows: failed,
      });
    }
  }

  // 4. Compute composite Health Score (0-100%)
  const nullRatePct = totalCells > 0 ? (anomaliesByCategory.null / totalCells) * 100 : 0;
  const dupTotal = exactDuplicateRowIndices.size + duplicateIdRows;
  const dupRatePct = totalRows > 0 ? (dupTotal / totalRows) * 100 : 0;
  const dateIssueRatePct =
    totalDateCells > 0 ? (totalDateAnomalies / totalDateCells) * 100 : 0;
  const outlierRatePct =
    totalNumericCells > 0 ? (totalOutlierAnomalies / totalNumericCells) * 100 : 0;
  const formatRatePct =
    totalNonNullCells > 0 ? (anomaliesByCategory.format / totalNonNullCells) * 100 : 0;
  const crossRatePct =
    crossEvaluatedTotal > 0 ? (crossFailedTotal / crossEvaluatedTotal) * 100 : 0;

  const completenessScore = round1(clamp(100 - nullRatePct * 4.8, 0, 100));
  const uniquenessScore = round1(clamp(100 - dupRatePct * 9.5, 0, 100));
  const dateValidityScore = round1(clamp(100 - dateIssueRatePct * 5.2, 0, 100));
  const numericIntegrityScore = round1(clamp(100 - outlierRatePct * 7.5, 0, 100));
  const formatConsistencyScore = round1(clamp(100 - formatRatePct * 6.5, 0, 100));
  const crossColumnScore = round1(clamp(100 - crossRatePct * 8.5, 0, 100));

  const healthScore = round1(
    completenessScore * 0.22 +
      uniquenessScore * 0.18 +
      dateValidityScore * 0.18 +
      numericIntegrityScore * 0.14 +
      formatConsistencyScore * 0.18 +
      crossColumnScore * 0.1
  );

  const healthStatus: HealthStatus =
    healthScore >= 85 ? "Óptimo" : healthScore >= 65 ? "Revisión" : "Crítico";

  const dirtyRowsCount = dirtyRowSet.size;
  const cleanRowsCount = Math.max(0, totalRows - dirtyRowsCount);
  const cleanRowsPercentage =
    totalRows > 0 ? round1((cleanRowsCount / totalRows) * 100) : 100;

  const totalAnomalies =
    anomaliesBySeverity.critical +
    anomaliesBySeverity.medium +
    anomaliesBySeverity.low;

  const auditDurationMs = Math.max(1, Math.round(performance.now() - startMs));

  return {
    healthScore,
    healthStatus,
    scoreBreakdown: {
      completeness: completenessScore,
      uniqueness: uniquenessScore,
      dateValidity: dateValidityScore,
      numericIntegrity: numericIntegrityScore,
      formatConsistency: formatConsistencyScore,
      crossColumnIntegrity: crossColumnScore,
    },
    totalRows,
    totalColumns,
    totalCells,
    totalAnomalies,
    anomaliesBySeverity,
    anomaliesByCategory,
    cleanRowsCount,
    dirtyRowsCount,
    cleanRowsPercentage,
    exactDuplicateRows: exactDuplicateRowIndices.size,
    duplicateIdRows,
    crossColumnChecks,
    detectedArithmeticTriad,
    detectedDatePairs,
    columns: columnProfiles,
    anomalies,
    anomaliesTruncated,
    dirtyRowIndices: Array.from(dirtyRowSet).sort((a, b) => a - b),
    auditDurationMs,
  };
}
