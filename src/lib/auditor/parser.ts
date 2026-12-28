import * as XLSX from "xlsx";
import { CellValue, DataRow, ParsedDataset, SheetContent } from "./types";

function formatExcelDateSerial(serial: number): string {
  const utcDays = Math.floor(serial - 25569);
  const utcMs = utcDays * 86400 * 1000;
  const date = new Date(utcMs);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalizeHeaderName(raw: unknown, idx: number, seen: Set<string>): string {
  const base = String(raw ?? "").trim() || `Columna_${idx + 1}`;
  let candidate = base;
  let suffix = 2;
  while (seen.has(candidate)) {
    candidate = `${base}_${suffix++}`;
  }
  seen.add(candidate);
  return candidate;
}

function extractSheetContent(
  sheetName: string,
  sheet: XLSX.WorkSheet | undefined
): SheetContent | null {
  if (!sheet || !sheet["!ref"]) return null;

  const range = XLSX.utils.decode_range(sheet["!ref"]);
  const totalCols = range.e.c - range.s.c + 1;
  const totalRows = range.e.r - range.s.r + 1;
  if (totalRows < 2 || totalCols < 1) return null;

  const seenHeaders = new Set<string>();
  const headers: string[] = [];

  for (let c = range.s.c; c <= range.e.c; c++) {
    const addr = XLSX.utils.encode_cell({ r: range.s.r, c });
    const cell = sheet[addr];
    headers.push(normalizeHeaderName(cell?.w ?? cell?.v, c - range.s.c, seenHeaders));
  }

  const rows: DataRow[] = [];

  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const row: DataRow = {};
    let hasAnyValue = false;

    for (let c = range.s.c; c <= range.e.c; c++) {
      const header = headers[c - range.s.c];
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr] as XLSX.CellObject | undefined;

      let value: CellValue = "";
      if (cell) {
        if (cell.t === "n" && typeof cell.v === "number") {
          const fmt = typeof cell.z === "string" ? cell.z.toLowerCase() : "";
          const isDateFormat =
            fmt.includes("yy") && (fmt.includes("mm") || fmt.includes("dd"));
          if (isDateFormat && cell.v > 20000 && cell.v < 80000) {
            value = cell.w ? cell.w : formatExcelDateSerial(cell.v);
          } else {
            value = cell.v;
          }
        } else if (cell.t === "b") {
          value = Boolean(cell.v);
        } else if (cell.t === "e") {
          value = cell.w ?? "#ERROR";
        } else if (cell.v !== undefined && cell.v !== null) {
          value = String(cell.v);
        }
      }

      if (value !== "" && value !== null && value !== undefined) {
        hasAnyValue = true;
      }
      row[header] = value;
    }

    if (hasAnyValue) {
      rows.push(row);
    }
  }

  if (rows.length === 0) return null;

  return { name: sheetName, headers, rows };
}

/**
 * Parses an ArrayBuffer representing a .csv, .xlsx, or .xls workbook,
 * extracting all non-empty sheets so the user can switch sheets instantaneously.
 */
export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  fileSizeBytes: number
): ParsedDataset {
  const workbook = XLSX.read(buffer, {
    type: "array",
    raw: true,
    cellDates: false,
    cellNF: true,
    cellText: true,
  });

  if (workbook.SheetNames.length === 0) {
    throw new Error("El archivo no contiene hojas válidas para auditar.");
  }

  const sheetsByName: Record<string, SheetContent> = {};
  const availableSheets: string[] = [];

  for (const name of workbook.SheetNames) {
    const content = extractSheetContent(name, workbook.Sheets[name]);
    if (content) {
      sheetsByName[name] = content;
      availableSheets.push(name);
    }
  }

  if (availableSheets.length === 0) {
    throw new Error(
      "El archivo debe incluir al menos una hoja con encabezados y filas de datos."
    );
  }

  const activeSheet = sheetsByName[availableSheets[0]];

  return {
    headers: activeSheet.headers,
    rows: activeSheet.rows,
    availableSheets,
    sheetsByName,
    metadata: {
      fileName,
      fileSizeBytes,
      sheetName: activeSheet.name,
      loadedAt: new Date().toISOString(),
      source: "upload",
    },
  };
}

/**
 * Parses a local .csv, .xlsx, or .xls File completely inside browser memory via SheetJS.
 */
export async function parseSpreadsheetFile(file: File): Promise<ParsedDataset> {
  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name, file.size);
}

/**
 * Returns a new ParsedDataset view focused on another sheet from the same workbook.
 */
export function selectDatasetSheet(
  dataset: ParsedDataset,
  sheetName: string
): ParsedDataset {
  const target = dataset.sheetsByName[sheetName];
  if (!target) return dataset;
  return {
    ...dataset,
    headers: target.headers,
    rows: target.rows,
    metadata: {
      ...dataset.metadata,
      sheetName: target.name,
    },
  };
}
