const SPACE_REGEX = /\s+/g;

export function normalizeDoc(value: unknown): string {
  const text = String(value ?? "");
  return text.replace(/\D/g, "");
}

export function normalizeName(value: unknown): string {
  const text = String(value ?? "").trim().replace(SPACE_REGEX, " ");
  return text.toUpperCase();
}

export function normalizeHistory(value: unknown): string {
  return String(value ?? "").trim().replace(SPACE_REGEX, " ");
}

export function normalizeDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const days = Math.floor(value);
    const date = new Date(excelEpoch.getTime() + days * 24 * 60 * 60 * 1000);
    return date.toISOString().slice(0, 10);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    const match = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (match) {
      const [, day, month, year] = match;
      return `${year}-${month}-${day}`;
    }
  }

  return null;
}

export function normalizeAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Number(value.toFixed(2));
  }

  if (typeof value === "string") {
    const cleaned = value.replace(/\./g, "").replace(/,/g, ".").trim();
    const parsed = Number(cleaned);
    if (!Number.isNaN(parsed)) {
      return Number(parsed.toFixed(2));
    }
  }

  return null;
}

export function buildDedupeKey(params: {
  doc: string;
  name: string;
  history: string;
  dueDate: string;
  amount: number;
}): string {
  const amountText = params.amount.toFixed(2);
  return `${params.doc}|${params.name}|${params.history}|${params.dueDate}|${amountText}`;
}

export function normalizeBankName(value: unknown): string {
  return String(value ?? "").trim().replace(SPACE_REGEX, " ").toUpperCase();
}
