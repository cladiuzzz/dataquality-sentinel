import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import {
  DEFAULT_CLEANING_RULES,
  applyCleaningRules,
  auditDataset,
  generateCleanCsvString,
  generateSampleDataset,
  generateSqlCreateTable,
  isValidCalendarDate,
  parseSpreadsheetBuffer,
  parseStrictDate,
  selectDatasetSheet,
} from "../index";

describe("dateUtils — validación estricta de calendario", () => {
  it("valida fechas reales y años bisiestos correctamente", () => {
    expect(isValidCalendarDate(2024, 2, 29)).toBe(true);
    expect(isValidCalendarDate(2025, 2, 29)).toBe(false);
    expect(isValidCalendarDate(2026, 2, 30)).toBe(false);
    expect(isValidCalendarDate(2026, 4, 31)).toBe(false);
  });

  it("rechaza fechas imposibles sin rollover silencioso", () => {
    expect(parseStrictDate("32/13/2026").valid).toBe(false);
    expect(parseStrictDate("2026-02-30").valid).toBe(false);
    expect(parseStrictDate("fecha_pendiente").valid).toBe(false);
  });

  it("convierte correctamente formatos ISO, DMY y MDY a YYYY-MM-DD", () => {
    expect(parseStrictDate("2026-05-14")).toMatchObject({
      valid: true,
      iso: "2026-05-14",
      format: "ISO",
    });
    expect(parseStrictDate("25/08/2026", false)).toMatchObject({
      valid: true,
      iso: "2026-08-25",
      format: "DMY_SLASH",
    });
    expect(parseStrictDate("08/25/2026", true)).toMatchObject({
      valid: true,
      iso: "2026-08-25",
      format: "MDY_SLASH",
    });
  });
});

describe("sampleGenerator + analyzer — auditoría completa y reglas cruzadas", () => {
  it("genera ~1,500 filas en hoja principal y una segunda hoja de catálogo", () => {
    const sample = generateSampleDataset(1500);
    expect(sample.rows.length).toBe(1500);
    expect(sample.headers.length).toBe(12);
    expect(sample.availableSheets).toEqual([
      "Ordenes_Mantenimiento",
      "Catalogo_Proveedores",
    ]);

    const suppliers = selectDatasetSheet(sample, "Catalogo_Proveedores");
    expect(suppliers.metadata.sheetName).toBe("Catalogo_Proveedores");
    expect(suppliers.rows.length).toBe(42);
  });

  it("detecta las 6 categorías de anomalías incluyendo reglas cruzadas", () => {
    const sample = generateSampleDataset(1500);
    const audit = auditDataset(sample.headers, sample.rows);

    expect(audit.healthScore).toBeGreaterThan(20);
    expect(audit.healthScore).toBeLessThan(85);
    expect(audit.anomaliesByCategory.duplicate).toBeGreaterThan(30);
    expect(audit.anomaliesByCategory.null).toBeGreaterThan(100);
    expect(audit.anomaliesByCategory.invalid_date).toBeGreaterThan(50);
    expect(audit.anomaliesByCategory.outlier).toBeGreaterThan(20);
    expect(audit.anomaliesByCategory.format).toBeGreaterThan(100);
    expect(audit.anomaliesByCategory.cross_column).toBeGreaterThan(10);
    expect(audit.crossColumnChecks.length).toBe(2);
    expect(audit.detectedArithmeticTriad).toEqual({
      qtyColumn: "Cantidad",
      unitCostColumn: "Costo_Unitario_USD",
      totalColumn: "Monto_Total_USD",
    });
  });

  it("detecta inconsistencias cronológicas y aritméticas en dataset controlado", () => {
    const headers = [
      "OC_ID",
      "Fecha_Orden",
      "Fecha_Entrega",
      "Cantidad",
      "Costo_Unitario_USD",
      "Monto_Total_USD",
    ];
    const rows = [
      {
        OC_ID: "OC-1",
        Fecha_Orden: "2026-05-10",
        Fecha_Entrega: "2026-05-05", // entrega antes que orden!
        Cantidad: 4,
        Costo_Unitario_USD: 100,
        Monto_Total_USD: 400,
      },
      {
        OC_ID: "OC-2",
        Fecha_Orden: "2026-05-10",
        Fecha_Entrega: "2026-05-15",
        Cantidad: 5,
        Costo_Unitario_USD: 200,
        Monto_Total_USD: 1500, // debería ser 1000!
      },
      {
        OC_ID: "OC-3",
        Fecha_Orden: "2026-05-10",
        Fecha_Entrega: "2026-05-20",
        Cantidad: 2,
        Costo_Unitario_USD: 50,
        Monto_Total_USD: 100,
      },
    ];

    const audit = auditDataset(headers, rows);
    expect(audit.anomaliesByCategory.cross_column).toBe(2);
    const dateCheck = audit.crossColumnChecks.find((c) => c.type === "date_order");
    const arithCheck = audit.crossColumnChecks.find((c) => c.type === "arithmetic_total");
    expect(dateCheck?.failedRows).toBe(1);
    expect(arithCheck?.failedRows).toBe(1);
  });
});

describe("cleaner — reglas de limpieza automática y vista Antes vs. Después", () => {
  it("mejora significativamente el Score de Salud y registra diffs exactos", () => {
    const sample = generateSampleDataset(1500);
    const baseline = auditDataset(sample.headers, sample.rows);

    const cleaned = applyCleaningRules(sample.headers, sample.rows, baseline, {
      ...DEFAULT_CLEANING_RULES,
      removeDuplicates: true,
      trimAndNormalizeText: true,
      standardizeDates: true,
      cleanNumericText: true,
      replaceNulls: true,
      recalculateTotals: true,
    });

    expect(cleaned.removedDuplicatesCount).toBeGreaterThan(30);
    expect(cleaned.normalizedTextCells).toBeGreaterThan(100);
    expect(cleaned.standardizedDateCells).toBeGreaterThan(50);
    expect(cleaned.cleanedNumericCells).toBeGreaterThan(50);
    expect(cleaned.replacedNullCells).toBeGreaterThan(100);
    expect(cleaned.recalculatedTotalCells).toBeGreaterThan(5);

    expect(cleaned.cleanedAudit.healthScore).toBeGreaterThan(baseline.healthScore + 15);
    expect(cleaned.cleanedAudit.healthStatus).toBe("Óptimo");
    expect(cleaned.cleanedAudit.anomaliesByCategory.duplicate).toBe(0);
    expect(cleaned.cleanedAudit.anomaliesByCategory.format).toBe(0);

    // Before/After diff tracking
    expect(cleaned.totalChangedRows).toBeGreaterThan(100);
    expect(cleaned.rowChanges.some((c) => c.status === "removed")).toBe(true);
    expect(cleaned.rowChanges.some((c) => c.status === "modified" && c.diffs.length > 0)).toBe(
      true
    );
  });
});

describe("parser — lectura multi-hoja de libros .xlsx", () => {
  it("extrae múltiples hojas no vacías y permite alternar entre ellas", () => {
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet([
      { ID: "A-1", Valor: 10 },
      { ID: "A-2", Valor: 20 },
    ]);
    const ws2 = XLSX.utils.json_to_sheet([
      { Codigo: "P-1", Nombre: "Sensor" },
      { Codigo: "P-2", Nombre: "Válvula" },
      { Codigo: "P-3", Nombre: "Bomba" },
    ]);
    XLSX.utils.book_append_sheet(wb, ws1, "Ventas");
    XLSX.utils.book_append_sheet(wb, ws2, "Productos");

    const arr = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const parsed = parseSpreadsheetBuffer(arr, "multi.xlsx", arr.byteLength);

    expect(parsed.availableSheets).toEqual(["Ventas", "Productos"]);
    expect(parsed.metadata.sheetName).toBe("Ventas");
    expect(parsed.rows.length).toBe(2);

    const switched = selectDatasetSheet(parsed, "Productos");
    expect(switched.metadata.sheetName).toBe("Productos");
    expect(switched.headers).toEqual(["Codigo", "Nombre"]);
    expect(switched.rows.length).toBe(3);
  });
});

describe("exporter — CSV RFC-4180 y SQL CREATE TABLE", () => {
  it("genera CSV con BOM UTF-8 y escapa comas y comillas", () => {
    const csv = generateCleanCsvString(
      ["ID", "Descripcion", "Monto"],
      [
        { ID: "1", Descripcion: 'Válvula "A", 2"', Monto: 120.5 },
        { ID: "2", Descripcion: "Motor Eléctrico", Monto: 950 },
      ]
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Válvula ""A"", 2"""');
    expect(csv).toContain("2,Motor Eléctrico,950");
  });

  it("genera SQL CREATE TABLE válido para PostgreSQL, SQL Server y MySQL", () => {
    const headers = ["OC_ID", "Fecha_Orden", "Cantidad", "Costo_Unitario", "Planta"];
    const rows = [
      {
        OC_ID: "OC-1",
        Fecha_Orden: "2026-01-10",
        Cantidad: 4,
        Costo_Unitario: 125.5,
        Planta: "Planta Norte",
      },
      {
        OC_ID: "OC-2",
        Fecha_Orden: "2026-01-11",
        Cantidad: 8,
        Costo_Unitario: 90.0,
        Planta: "Planta Sur",
      },
    ];
    const audit = auditDataset(headers, rows);

    const pg = generateSqlCreateTable({
      audit,
      tableName: "ordenes_limpias",
      dialect: "postgresql",
      sourceFileName: "ordenes.xlsx",
    });
    expect(pg).toContain('CREATE TABLE IF NOT EXISTS "ordenes_limpias"');
    expect(pg).toContain('"oc_id" VARCHAR(');
    expect(pg).toContain('"fecha_orden" DATE NOT NULL');
    expect(pg).toContain('"cantidad" INTEGER NOT NULL');
    expect(pg).toContain('"costo_unitario" DECIMAL(18, 2) NOT NULL');
    expect(pg).toContain('PRIMARY KEY ("oc_id")');

    const tsql = generateSqlCreateTable({
      audit,
      tableName: "ordenes_limpias",
      dialect: "sqlserver",
      sourceFileName: "ordenes.xlsx",
    });
    expect(tsql).toContain("CREATE TABLE [ordenes_limpias]");
    expect(tsql).toContain("[planta] NVARCHAR(");

    const mysql = generateSqlCreateTable({
      audit,
      tableName: "ordenes_limpias",
      dialect: "mysql",
      sourceFileName: "ordenes.xlsx",
    });
    expect(mysql).toContain("CREATE TABLE IF NOT EXISTS `ordenes_limpias`");
    expect(mysql).toContain("PRIMARY KEY (`oc_id`)");
  });
});
