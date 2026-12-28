export type CellValue = string | number | boolean | null | undefined;

export type DataRow = Record<string, CellValue>;

export type InferredColumnType =
  | "id"
  | "date"
  | "number"
  | "category"
  | "text"
  | "boolean";

export type AnomalyCategory =
  | "duplicate"
  | "null"
  | "invalid_date"
  | "outlier"
  | "format"
  | "cross_column";

export type SeverityLevel = "critical" | "medium" | "low";

export type HealthStatus = "Óptimo" | "Revisión" | "Crítico";

export type SqlDialect = "postgresql" | "sqlserver" | "mysql";

export interface AnomalyRecord {
  id: string;
  rowIndex: number; // 1-based data row index
  column: string;
  rawValue: string;
  category: AnomalyCategory;
  severity: SeverityLevel;
  message: string;
  suggestion?: string;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  stdDev: number;
  lowerFence: number;
  upperFence: number;
}

export interface ColumnProfile {
  name: string;
  inferredType: InferredColumnType;
  totalCount: number;
  nonNullCount: number;
  nullCount: number;
  nullRate: number; // 0-100
  completeness: number; // 0-100
  uniqueCount: number;
  duplicateCount: number;
  outlierCount: number;
  invalidDateCount: number;
  formatIssueCount: number;
  crossColumnIssueCount: number;
  totalAnomalies: number;
  maxStringLength: number;
  isIntegerOnly?: boolean;
  numericStats?: NumericStats;
  dominantDateFormat?: string;
  canonicalMap?: Record<string, string>;
  sampleIssues: AnomalyRecord[];
}

export interface CrossColumnCheckSummary {
  id: string;
  type: "date_order" | "arithmetic_total";
  label: string;
  description: string;
  columns: string[];
  evaluatedRows: number;
  failedRows: number;
}

export interface ArithmeticTriad {
  qtyColumn: string;
  unitCostColumn: string;
  totalColumn: string;
}

export interface DateOrderPair {
  startColumn: string;
  endColumn: string;
}

export interface CleaningRules {
  removeDuplicates: boolean;
  trimAndNormalizeText: boolean;
  standardizeDates: boolean;
  cleanNumericText: boolean;
  replaceNulls: boolean;
  recalculateTotals: boolean;
  nullReplacementText: string;
  nullReplacementNumber: number;
}

export const DEFAULT_CLEANING_RULES: CleaningRules = {
  removeDuplicates: false,
  trimAndNormalizeText: false,
  standardizeDates: false,
  cleanNumericText: false,
  replaceNulls: false,
  recalculateTotals: false,
  nullReplacementText: "Sin especificar",
  nullReplacementNumber: 0,
};

export interface AuditResult {
  healthScore: number; // 0 - 100
  healthStatus: HealthStatus;
  scoreBreakdown: {
    completeness: number;
    uniqueness: number;
    dateValidity: number;
    numericIntegrity: number;
    formatConsistency: number;
    crossColumnIntegrity: number;
  };
  totalRows: number;
  totalColumns: number;
  totalCells: number;
  totalAnomalies: number;
  anomaliesBySeverity: {
    critical: number;
    medium: number;
    low: number;
  };
  anomaliesByCategory: Record<AnomalyCategory, number>;
  cleanRowsCount: number;
  dirtyRowsCount: number;
  cleanRowsPercentage: number;
  exactDuplicateRows: number;
  duplicateIdRows: number;
  crossColumnChecks: CrossColumnCheckSummary[];
  detectedArithmeticTriad: ArithmeticTriad | null;
  detectedDatePairs: DateOrderPair[];
  columns: ColumnProfile[];
  anomalies: AnomalyRecord[];
  anomaliesTruncated: boolean;
  dirtyRowIndices: number[];
  auditDurationMs: number;
}

export interface CellDiff {
  column: string;
  before: string;
  after: string;
  rule: string;
}

export interface RowChangePreview {
  originalRowIndex: number; // 1-based row index in original dataset
  status: "modified" | "removed";
  rowLabel: string;
  diffs: CellDiff[];
  removalReason?: string;
}

export interface CleaningOutput {
  cleanedRows: DataRow[];
  cleanedAudit: AuditResult;
  removedDuplicatesCount: number;
  normalizedTextCells: number;
  standardizedDateCells: number;
  cleanedNumericCells: number;
  replacedNullCells: number;
  recalculatedTotalCells: number;
  rowChanges: RowChangePreview[];
  totalChangedRows: number;
  rowChangesTruncated: boolean;
}

export interface SheetContent {
  name: string;
  headers: string[];
  rows: DataRow[];
}

export interface DatasetMetadata {
  fileName: string;
  fileSizeBytes: number;
  sheetName: string;
  loadedAt: string;
  source: "sample" | "upload";
}

export interface ParsedDataset {
  headers: string[];
  rows: DataRow[];
  metadata: DatasetMetadata;
  availableSheets: string[];
  sheetsByName: Record<string, SheetContent>;
}

export const ANOMALY_CATEGORY_LABELS: Record<AnomalyCategory, string> = {
  duplicate: "Duplicados",
  null: "Nulos / Vacíos",
  invalid_date: "Fechas Inválidas / Mixtas",
  outlier: "Outliers Estadísticos",
  format: "Formato y Texto",
  cross_column: "Reglas Cruzadas",
};

export const COLUMN_TYPE_LABELS: Record<InferredColumnType, string> = {
  id: "ID / Clave",
  date: "Fecha",
  number: "Numérico",
  category: "Categoría",
  text: "Texto",
  boolean: "Booleano",
};
