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
  | "format";

export type SeverityLevel = "critical" | "medium" | "low";

export type HealthStatus = "Óptimo" | "Revisión" | "Crítico";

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
  totalAnomalies: number;
  numericStats?: NumericStats;
  dominantDateFormat?: string;
  canonicalMap?: Record<string, string>;
  sampleIssues: AnomalyRecord[];
}

export interface CleaningRules {
  removeDuplicates: boolean;
  trimAndNormalizeText: boolean;
  standardizeDates: boolean;
  cleanNumericText: boolean;
  replaceNulls: boolean;
  nullReplacementText: string;
  nullReplacementNumber: number;
}

export const DEFAULT_CLEANING_RULES: CleaningRules = {
  removeDuplicates: false,
  trimAndNormalizeText: false,
  standardizeDates: false,
  cleanNumericText: false,
  replaceNulls: false,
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
  columns: ColumnProfile[];
  anomalies: AnomalyRecord[];
  anomaliesTruncated: boolean;
  dirtyRowIndices: number[];
  auditDurationMs: number;
}

export interface CleaningOutput {
  cleanedRows: DataRow[];
  cleanedAudit: AuditResult;
  removedDuplicatesCount: number;
  normalizedTextCells: number;
  standardizedDateCells: number;
  cleanedNumericCells: number;
  replacedNullCells: number;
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
}

export const ANOMALY_CATEGORY_LABELS: Record<AnomalyCategory, string> = {
  duplicate: "Duplicados",
  null: "Nulos / Vacíos",
  invalid_date: "Fechas Inválidas / Mixtas",
  outlier: "Outliers Estadísticos",
  format: "Formato y Texto",
};

export const COLUMN_TYPE_LABELS: Record<InferredColumnType, string> = {
  id: "ID / Clave",
  date: "Fecha",
  number: "Numérico",
  category: "Categoría",
  text: "Texto",
  boolean: "Booleano",
};
