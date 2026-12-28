export type DateFormatTag =
  | "ISO"
  | "DMY_SLASH"
  | "MDY_SLASH"
  | "DMY_DASH"
  | "YMD_SLASH"
  | "INVALID"
  | "NON_DATE";

export interface ParsedDateResult {
  valid: boolean;
  iso?: string;
  format: DateFormatTag;
  reason?: string;
}

export function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

export function formatIsoDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const ISO_REGEX = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/;
const YMD_SLASH_REGEX = /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/;
const SLASH_DATE_REGEX = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const DASH_DMY_REGEX = /^(\d{1,2})-(\d{1,2})-(\d{4})$/;

/**
 * Inspects a column's string values to infer whether slash dates lean DMY or MDY,
 * and what the dominant valid date format is.
 */
export function inferDateColumnPreference(values: string[]): {
  preferMDY: boolean;
  dominantFormat: DateFormatTag;
  looksLikeDateColumn: boolean;
} {
  let dmyEvidence = 0;
  let mdyEvidence = 0;
  let isoCount = 0;
  let slashCount = 0;
  let dashDmyCount = 0;
  let ymdSlashCount = 0;
  let dateLikeCount = 0;

  for (const raw of values) {
    const s = raw.trim();
    if (!s) continue;

    if (ISO_REGEX.test(s)) {
      isoCount++;
      dateLikeCount++;
      continue;
    }
    if (YMD_SLASH_REGEX.test(s)) {
      ymdSlashCount++;
      dateLikeCount++;
      continue;
    }
    const slashMatch = s.match(SLASH_DATE_REGEX);
    if (slashMatch) {
      slashCount++;
      dateLikeCount++;
      const a = Number(slashMatch[1]);
      const b = Number(slashMatch[2]);
      if (a > 12 && b <= 12) dmyEvidence++;
      else if (b > 12 && a <= 12) mdyEvidence++;
      continue;
    }
    const dashMatch = s.match(DASH_DMY_REGEX);
    if (dashMatch) {
      dashDmyCount++;
      dateLikeCount++;
      const a = Number(dashMatch[1]);
      const b = Number(dashMatch[2]);
      if (a > 12 && b <= 12) dmyEvidence++;
      else if (b > 12 && a <= 12) mdyEvidence++;
    }
  }

  const preferMDY = mdyEvidence > dmyEvidence;
  const counts: Array<[DateFormatTag, number]> = [
    ["ISO", isoCount],
    [preferMDY ? "MDY_SLASH" : "DMY_SLASH", slashCount],
    ["DMY_DASH", dashDmyCount],
    ["YMD_SLASH", ymdSlashCount],
  ];
  counts.sort((a, b) => b[1] - a[1]);

  const dominantFormat = counts[0][1] > 0 ? counts[0][0] : "ISO";
  const looksLikeDateColumn = values.length > 0 && dateLikeCount / values.length >= 0.45;

  return { preferMDY, dominantFormat, looksLikeDateColumn };
}

/**
 * Strictly parses a date string without silent JS Date rollovers (e.g., 2026-02-30 fails).
 */
export function parseStrictDate(raw: string, preferMDY = false): ParsedDateResult {
  const s = raw.trim();
  if (!s) {
    return { valid: false, format: "NON_DATE", reason: "Valor vacío" };
  }

  // ISO: YYYY-MM-DD
  const isoMatch = s.match(ISO_REGEX);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return { valid: true, iso: formatIsoDate(year, month, day), format: "ISO" };
    }
    return {
      valid: false,
      format: "INVALID",
      reason: `Fecha inexistente en calendario (${s})`,
    };
  }

  // YYYY/MM/DD
  const ymdSlashMatch = s.match(YMD_SLASH_REGEX);
  if (ymdSlashMatch) {
    const year = Number(ymdSlashMatch[1]);
    const month = Number(ymdSlashMatch[2]);
    const day = Number(ymdSlashMatch[3]);
    if (isValidCalendarDate(year, month, day)) {
      return { valid: true, iso: formatIsoDate(year, month, day), format: "YMD_SLASH" };
    }
    return {
      valid: false,
      format: "INVALID",
      reason: `Fecha inexistente en calendario (${s})`,
    };
  }

  // DD/MM/YYYY or MM/DD/YYYY
  const slashMatch = s.match(SLASH_DATE_REGEX);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);

    if (a > 12 && b > 12) {
      return {
        valid: false,
        format: "INVALID",
        reason: `Día y mes fuera de rango (${s})`,
      };
    }

    if (a > 12 && b <= 12) {
      if (isValidCalendarDate(year, b, a)) {
        return { valid: true, iso: formatIsoDate(year, b, a), format: "DMY_SLASH" };
      }
      return {
        valid: false,
        format: "INVALID",
        reason: `Fecha inexistente en calendario (${s})`,
      };
    }

    if (b > 12 && a <= 12) {
      if (isValidCalendarDate(year, a, b)) {
        return { valid: true, iso: formatIsoDate(year, a, b), format: "MDY_SLASH" };
      }
      return {
        valid: false,
        format: "INVALID",
        reason: `Fecha inexistente en calendario (${s})`,
      };
    }

    // Ambiguous (both <= 12)
    const month = preferMDY ? a : b;
    const day = preferMDY ? b : a;
    if (isValidCalendarDate(year, month, day)) {
      return {
        valid: true,
        iso: formatIsoDate(year, month, day),
        format: preferMDY ? "MDY_SLASH" : "DMY_SLASH",
      };
    }
    return {
      valid: false,
      format: "INVALID",
      reason: `Fecha inexistente en calendario (${s})`,
    };
  }

  // DD-MM-YYYY
  const dashMatch = s.match(DASH_DMY_REGEX);
  if (dashMatch) {
    const a = Number(dashMatch[1]);
    const b = Number(dashMatch[2]);
    const year = Number(dashMatch[3]);
    if (a > 12 && b > 12) {
      return { valid: false, format: "INVALID", reason: `Día y mes fuera de rango (${s})` };
    }
    const month = b <= 12 ? b : a;
    const day = b <= 12 ? a : b;
    if (isValidCalendarDate(year, month, day)) {
      return { valid: true, iso: formatIsoDate(year, month, day), format: "DMY_DASH" };
    }
    return {
      valid: false,
      format: "INVALID",
      reason: `Fecha inexistente en calendario (${s})`,
    };
  }

  return {
    valid: false,
    format: "INVALID",
    reason: `Formato de fecha no reconocido ("${s}")`,
  };
}
