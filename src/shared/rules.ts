import { Entry, EntryStatus, TitleStatus } from "./types";

export function dateOnly(value: Date | string | null): string {
  if (!value) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

export function computeEntryTotal(entry: Entry): number {
  if (entry.status === EntryStatus.CANCELADO) {
    return 0;
  }
  return entry.amount + entry.interest + entry.fine - entry.discount;
}

export function computeTotalLancado(entries: Entry[]): number {
  return entries.reduce((total, entry) => total + computeEntryTotal(entry), 0);
}

export function computeSaldo(amountOriginal: number, totalLancado: number): number {
  return amountOriginal - totalLancado;
}

export function computeTitleStatus(
  currentStatus: TitleStatus,
  saldo: number,
  totalLancado: number
): TitleStatus {
  if (currentStatus === TitleStatus.CANCELADO) {
    return TitleStatus.CANCELADO;
  }
  if (saldo <= 0) {
    return TitleStatus.QUITADO;
  }
  if (totalLancado > 0 && saldo > 0) {
    return TitleStatus.PARCIAL;
  }
  return TitleStatus.ABERTO;
}

export function computeIsOverdue(
  dueDate: string,
  status: TitleStatus,
  today: Date | string
): boolean {
  if (!(status === TitleStatus.ABERTO || status === TitleStatus.PARCIAL)) {
    return false;
  }
  const due = dateOnly(dueDate);
  const now = dateOnly(today);
  return due < now;
}
