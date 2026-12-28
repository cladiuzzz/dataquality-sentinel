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
  CellValue,
  CleaningOutput,
  CleaningRules,
  ColumnProfile,
  DataRow,
} from "./types";

/**
 * Applies interactive cleaning rules on a copy of the dataset and re-audits it
 * so the dashboard reflects real-time Health Score improvements.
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

  // Precompute date column preferences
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

  const workingRows: DataRow[] = rawRows.map((row) => {
    const nextRow: DataRow = { ...row };

    for (const colName of headers) {
      const profile = profileByCol.get(colName);
      if (!profile) continue;
      let val: CellValue = nextRow[colName];

      // 1. Replace nulls / placeholders
      if (rules.replaceNulls && isNullOrPlaceholder(val)) {
        if (profile.inferredType === "number") {
          nextRow[colName] = rules.nullReplacementNumber;
          replacedNullCells++;
          continue;
        }
        if (
          profile.inferredType === "category" ||
          profile.inferredType === "text" ||
          profile.inferredType === "boolean"
        ) {
          const fallback = rules.nullReplacementText.trim() || "Sin especificar";
          nextRow[colName] = fallback;
          replacedNullCells++;
          continue;
        }
        // For dates & IDs, do not fabricate arbitrary IDs/dates — leave null cleanly normalized to empty string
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
          nextRow[colName] = parsed.value;
          cleanedNumericCells++;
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
          } else if (hasWhitespaceIssue(val)) {
            nextRow[colName] = val.replace(/\s+/g, " ").trim();
            normalizedTextCells++;
          }
        } else if (hasWhitespaceIssue(val)) {
          nextRow[colName] = val.replace(/\s+/g, " ").trim();
          normalizedTextCells++;
        }
      }
    }

    return nextRow;
  });

  // 5. Remove exact duplicates and duplicate IDs (keeping first occurrence)
  let finalRows = workingRows;
  if (rules.removeDuplicates) {
    const seenRowSigs = new Set<string>();
    const seenIdSets = new Map<string, Set<string>>();
    for (const idCol of idColumns) {
      seenIdSets.set(idCol, new Set<string>());
    }

    const deduped: DataRow[] = [];
    for (const row of workingRows) {
      const sig = headers
        .map((h) => {
          const v = row[h];
          return v === null || v === undefined ? "" : String(v);
        })
        .join("\u001F");

      if (seenRowSigs.has(sig)) {
        removedDuplicatesCount++;
        continue;
      }

      let hasDupId = false;
      for (const idCol of idColumns) {
        const idVal = row[idCol];
        if (!isNullOrPlaceholder(idVal)) {
          const trimmedId = String(idVal).trim();
          const seenIds = seenIdSets.get(idCol);
          if (seenIds?.has(trimmedId)) {
            hasDupId = true;
            break;
          }
        }
      }

      if (hasDupId) {
        removedDuplicatesCount++;
        continue;
      }

      seenRowSigs.add(sig);
      for (const idCol of idColumns) {
        const idVal = row[idCol];
        if (!isNullOrPlaceholder(idVal)) {
          seenIdSets.get(idCol)?.add(String(idVal).trim());
        }
      }
      deduped.push(row);
    }

    finalRows = deduped;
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
  };
}
