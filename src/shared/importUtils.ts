const SPACE_REGEX = /\s+/g;

export function normalizeDoc(value: unknown): string {
  const text = String(value ?? "");
  return text.replace(/\D/g, "");
}

export function normalizeName(value: unknown): string {
  const text = String(value ?? "").trim().replace(SPACE_REGEX, " ");
  return text.toUpperCase();
}

export function normalizeCompanyName(value: unknown): string {
  return normalizeName(value);
}

export function normalizeHistory(value: unknown): string {
  return String(value ?? "").trim().replace(SPACE_REGEX, " ");
}

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const US_DATE_REGEX = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/;

function toDateOnlyUtc(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildUtcDateOnly(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return toDateOnlyUtc(date);
}

export function normalizeDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return toDateOnlyUtc(value);
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    const excelEpoch = Date.UTC(1899, 11, 30);
    const days = Math.floor(value);
    const date = new Date(excelEpoch + days * 24 * 60 * 60 * 1000);
    return toDateOnlyUtc(date);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    if (/^\d+(\.\d+)?$/.test(trimmed)) {
      const numeric = Number(trimmed);
      if (Number.isFinite(numeric)) {
        const excelEpoch = Date.UTC(1899, 11, 30);
        const days = Math.floor(numeric);
        const date = new Date(excelEpoch + days * 24 * 60 * 60 * 1000);
        return toDateOnlyUtc(date);
      }
    }

    const isoMatch = trimmed.match(ISO_DATE_REGEX);
    if (isoMatch) {
      const [, year, month, day] = isoMatch;
      return buildUtcDateOnly(Number(year), Number(month), Number(day));
    }

    const usMatch = trimmed.match(US_DATE_REGEX);
    if (usMatch) {
      const [, month, day, yearRaw] = usMatch;
      const yearNumber = yearRaw.length === 2 ? 2000 + Number(yearRaw) : Number(yearRaw);
      return buildUtcDateOnly(yearNumber, Number(month), Number(day));
    }
  }

  return null;
}

export function normalizeAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Number(value.toFixed(2));
  }

  if (typeof value === "string") {
    let cleaned = value.replace(/R\$/gi, "").replace(/\s+/g, "").trim();
    if (!cleaned) {
      return null;
    }

    const hasComma = cleaned.includes(",");
    const hasDot = cleaned.includes(".");

    if (hasComma && hasDot) {
      const lastComma = cleaned.lastIndexOf(",");
      const lastDot = cleaned.lastIndexOf(".");
      if (lastComma > lastDot) {
        cleaned = cleaned.replace(/\./g, "").replace(/,/g, ".");
      } else {
        cleaned = cleaned.replace(/,/g, "");
      }
    } else if (hasComma) {
      cleaned = cleaned.replace(/,/g, ".");
    }

    cleaned = cleaned.replace(/[^0-9.-]/g, "");
    if (!cleaned) {
      return null;
    }

    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
      return Number(parsed.toFixed(2));
    }
  }

  return null;
}

export function buildDedupeKey(params: {
  companyName: string;
  doc: string;
  name: string;
  history: string;
  dueDate: string;
  amount: number;
}): string {
  const amountText = params.amount.toFixed(2);
  return `${params.companyName}|${params.doc}|${params.name}|${params.history}|${params.dueDate}|${amountText}`;
}

export function normalizeBankName(value: unknown): string {
  return String(value ?? "").trim().replace(SPACE_REGEX, " ").toUpperCase();
}
