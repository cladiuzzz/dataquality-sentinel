import {
  auditDataset,
  hasWhitespaceIssue,
  isNullOrPlaceholder,
  normalizeTextKey,
  parseNumericCandidate,
} from "./analyzer";
import { inferDateColumnPreference, parseStrictDate } from "./dateUtils";
import {
  AuditResult,
  CellDiff,
  CellValue,
  CleaningOutput,
  CleaningRules,
  ColumnProfile,
  DataRow,
  RowChangePreview,
} from "./types";

const MAX_ROW_CHANGES_PREVIEW = 400;

function formatCellForDiff(val: CellValue): string {
  if (val === null || val === undefined || val === "") return "(vacío)";
  return String(val);
}

/**
 * Applies interactive cleaning rules on a copy of the dataset, records exact
 * before/after cell diffs & removed rows for live preview, and re-audits the result.
 */
export function applyCleaningRules(
  headers: string[],
  rawRows: DataRow[],
  baselineAudit: AuditResult,
  rules: CleaningRules
): CleaningOutput {
  const profileByCol = new Map<string, ColumnProfile>();
  for (const col of baselineAudit.columns) {
    profileByCol.set(col.name, col);
  }

  const idColumns = baselineAudit.columns
    .filter((c) => c.inferredType === "id")
    .map((c) => c.name);
  const labelCol = idColumns[0] ?? headers[0] ?? "";

  const datePreferences = new Map<string, boolean>();
  for (const col of baselineAudit.columns) {
    if (col.inferredType === "date") {
      const vals = rawRows
        .map((r) => r[col.name])
        .filter((v) => !isNullOrPlaceholder(v))
        .map((v) => String(v));
      datePreferences.set(col.name, inferDateColumnPreference(vals).preferMDY);
    }
  }

  let removedDuplicatesCount = 0;
  let normalizedTextCells = 0;
  let standardizedDateCells = 0;
  let cleanedNumericCells = 0;
  let replacedNullCells = 0;
  let recalculatedTotalCells = 0;

  const rowChanges: RowChangePreview[] = [];
  let totalChangedRows = 0;
  let rowChangesTruncated = false;

  const recordChange = (change: RowChangePreview) => {
    totalChangedRows++;
    if (rowChanges.length < MAX_ROW_CHANGES_PREVIEW) {
      rowChanges.push(change);
    } else {
      rowChangesTruncated = true;
    }
  };

  const triad = baselineAudit.detectedArithmeticTriad;

  const workingEntries: Array<{
    originalRowIndex: number;
    row: DataRow;
    diffs: CellDiff[];
    rowLabel: string;
  }> = rawRows.map((row, idx) => {
    const nextRow: DataRow = { ...row };
    const diffs: CellDiff[] = [];

    for (const colName of headers) {
      const profile = profileByCol.get(colName);
      if (!profile) continue;
      let val: CellValue = nextRow[colName];

      // 1. Replace nulls / placeholders
      if (rules.replaceNulls && isNullOrPlaceholder(val)) {
        if (profile.inferredType === "number") {
          const beforeStr = formatCellForDiff(val);
          nextRow[colName] = rules.nullReplacementNumber;
          replacedNullCells++;
          diffs.push({
            column: colName,
            before: beforeStr,
            after: String(rules.nullReplacementNumber),
            rule: "Imputación nulo",
          });
          continue;
        }
        if (
          profile.inferredType === "category" ||
          profile.inferredType === "text" ||
          profile.inferredType === "boolean"
        ) {
          const fallback = rules.nullReplacementText.trim() || "Sin especificar";
          const beforeStr = formatCellForDiff(val);
          nextRow[colName] = fallback;
          replacedNullCells++;
          diffs.push({
            column: colName,
            before: beforeStr,
            after: fallback,
            rule: "Imputación nulo",
          });
          continue;
        }
        if (val !== "") {
          nextRow[colName] = "";
        }
        continue;
      }

      if (isNullOrPlaceholder(val)) continue;

      // 2. Clean numeric values with embedded text / currency
      if (rules.cleanNumericText && profile.inferredType === "number") {
        const parsed = parseNumericCandidate(val);
        if (parsed.isNumeric && parsed.hasEmbeddedText) {
          const beforeStr = formatCellForDiff(val);
          nextRow[colName] = parsed.value;
          cleanedNumericCells++;
          diffs.push({
            column: colName,
            before: beforeStr,
            after: String(parsed.value),
            rule: "Número limpio",
          });
          val = parsed.value;
        }
      }

      // 3. Standardize valid mixed dates to ISO YYYY-MM-DD
      if (rules.standardizeDates && profile.inferredType === "date") {
        const strVal = String(val);
        const preferMDY = datePreferences.get(colName) ?? false;
        const parsedDate = parseStrictDate(strVal, preferMDY);
        if (parsedDate.valid && parsedDate.iso && strVal !== parsedDate.iso) {
          nextRow[colName] = parsedDate.iso;
          standardizedDateCells++;
          diffs.push({
            column: colName,
            before: strVal,
            after: parsedDate.iso,
            rule: "Fecha ISO",
          });
          val = parsedDate.iso;
        }
      }

      // 4. Trim whitespace & normalize text/category casing & accents
      if (rules.trimAndNormalizeText && typeof val === "string") {
        if (profile.inferredType === "category" && profile.canonicalMap) {
          const key = normalizeTextKey(val);
          const canonical = profile.canonicalMap[key];
          if (canonical && val !== canonical) {
            nextRow[colName] = canonical;
            normalizedTextCells++;
            diffs.push({
              column: colName,
              before: val,
              after: canonical,
              rule: "Normalización texto",
            });
          } else if (hasWhitespaceIssue(val)) {
            const trimmed = val.replace(/\s+/g, " ").trim();
            nextRow[colName] = trimmed;
            normalizedTextCells++;
            diffs.push({
              column: colName,
              before: val,
              after: trimmed,
              rule: "Recorte espacios",
            });
          }
        } else if (hasWhitespaceIssue(val)) {
          const trimmed = val.replace(/\s+/g, " ").trim();
          nextRow[colName] = trimmed;
          normalizedTextCells++;
          diffs.push({
            column: colName,
            before: val,
            after: trimmed,
            rule: "Recorte espacios",
          });
        }
      }
    }

    // 5. Recalculate inconsistent arithmetic totals (Qty * UnitCost = Total)
    if (rules.recalculateTotals && triad) {
      const q = parseNumericCandidate(nextRow[triad.qtyColumn]);
      const u = parseNumericCandidate(nextRow[triad.unitCostColumn]);
      const t = parseNumericCandidate(nextRow[triad.totalColumn]);

      if (q.isNumeric && u.isNumeric && q.value > 0 && u.value > 0) {
        const expected = Math.round(q.value * u.value * 100) / 100;
        const tolerance = Math.max(0.05, Math.abs(expected) * 0.01);
        if (!t.isNumeric || Math.abs(t.value - expected) > tolerance) {
          const beforeStr = formatCellForDiff(nextRow[triad.totalColumn]);
          nextRow[triad.totalColumn] = expected;
          recalculatedTotalCells++;
          diffs.push({
            column: triad.totalColumn,
            before: beforeStr,
            after: String(expected),
            rule: "Recálculo aritmético",
          });
        }
      }
    }

    const rowLabel = labelCol
      ? formatCellForDiff(nextRow[labelCol])
      : `Fila #${idx + 1}`;

    return {
      originalRowIndex: idx + 1,
      row: nextRow,
      diffs,
      rowLabel,
    };
  });

  // 6. Remove exact duplicates and duplicate IDs (keeping first occurrence)
  const finalRows: DataRow[] = [];
  if (rules.removeDuplicates) {
    const seenRowSigs = new Set<string>();
    const seenIdSets = new Map<string, Set<string>>();
    for (const idCol of idColumns) {
      seenIdSets.set(idCol, new Set<string>());
    }

    for (const entry of workingEntries) {
      const sig = headers
        .map((h) => {
          const v = entry.row[h];
          return v === null || v === undefined ? "" : String(v);
        })
        .join("\u001F");

      if (seenRowSigs.has(sig)) {
        removedDuplicatesCount++;
        recordChange({
          originalRowIndex: entry.originalRowIndex,
          status: "removed",
          rowLabel: entry.rowLabel,
          diffs: [],
          removalReason: "Registro duplicado exacto eliminado",
        });
        continue;
      }

      let dupIdCol: string | null = null;
      for (const idCol of idColumns) {
        const idVal = entry.row[idCol];
        if (!isNullOrPlaceholder(idVal)) {
          const trimmedId = String(idVal).trim();
          const seenIds = seenIdSets.get(idCol);
          if (seenIds?.has(trimmedId)) {
            dupIdCol = idCol;
            break;
          }
        }
      }

      if (dupIdCol) {
        removedDuplicatesCount++;
        recordChange({
          originalRowIndex: entry.originalRowIndex,
          status: "removed",
          rowLabel: entry.rowLabel,
          diffs: [],
          removalReason: `Clave repetida en ${dupIdCol} eliminada`,
        });
        continue;
      }

      seenRowSigs.add(sig);
      for (const idCol of idColumns) {
        const idVal = entry.row[idCol];
        if (!isNullOrPlaceholder(idVal)) {
          seenIdSets.get(idCol)?.add(String(idVal).trim());
        }
      }

      if (entry.diffs.length > 0) {
        recordChange({
          originalRowIndex: entry.originalRowIndex,
          status: "modified",
          rowLabel: entry.rowLabel,
          diffs: entry.diffs,
        });
      }
      finalRows.push(entry.row);
    }
  } else {
    for (const entry of workingEntries) {
      if (entry.diffs.length > 0) {
        recordChange({
          originalRowIndex: entry.originalRowIndex,
          status: "modified",
          rowLabel: entry.rowLabel,
          diffs: entry.diffs,
        });
      }
      finalRows.push(entry.row);
    }
  }

  const cleanedAudit = auditDataset(headers, finalRows);

  return {
    cleanedRows: finalRows,
    cleanedAudit,
    removedDuplicatesCount,
    normalizedTextCells,
    standardizedDateCells,
    cleanedNumericCells,
    replacedNullCells,
    recalculatedTotalCells,
    rowChanges,
    totalChangedRows,
    rowChangesTruncated,
  };
}
