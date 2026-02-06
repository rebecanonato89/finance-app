export enum TitleType {
  PAGAR = "PAGAR",
  RECEBER = "RECEBER"
}

export enum TitleStatus {
  ABERTO = "ABERTO",
  PARCIAL = "PARCIAL",
  QUITADO = "QUITADO",
  CANCELADO = "CANCELADO"
}

export enum EntryStatus {
  ATIVO = "ATIVO",
  CANCELADO = "CANCELADO"
}

export enum PaymentMethod {
  BOLETO = "BOLETO",
  PIX = "PIX",
  TRANSACAO_ONLINE = "TRANSACAO_ONLINE",
  CHEQUE = "CHEQUE",
  CARTAO = "CARTAO",
  DINHEIRO = "DINHEIRO",
  TRANSFERENCIA_DEPOSITO = "TRANSFERENCIA_DEPOSITO"
}

export type TitleOrigin = "IMPORT" | "MANUAL";

export interface Title {
  id: string;
  type: TitleType;
  companyName?: string | null;
  personName: string;
  personDoc: string;
  history: string;
  createdDate?: string | null;
  dueDate: string;
  amountOriginal: number;
  status: TitleStatus;
  paidOffDate?: string | null;
  origin: TitleOrigin;
  dedupeKey: string;
  totalLancado: number;
  saldo: number;
  isOverdue: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTitleDto {
  type: TitleType;
  companyName?: string | null;
  personName: string;
  personDoc: string;
  history: string;
  createdDate?: string | null;
  dueDate: string;
  amountOriginal: number;
  origin?: TitleOrigin;
  paidOffDate?: string | null;
  dedupeKey?: string;
}

export interface TitleFilter {
  type?: TitleType;
  status?: TitleStatus;
}

export interface Entry {
  id: string;
  titleId: string;
  dateEffective: string;
  amount: number;
  paymentMethod: PaymentMethod;
  status: EntryStatus;
  interest: number;
  fine: number;
  discount: number;
  bankAccountId?: string | null;
  bankAccountLabelSnapshot?: string | null;
  note?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEntryDto {
  titleId: string;
  dateEffective: string;
  amount: number;
  paymentMethod: PaymentMethod;
  interest?: number;
  fine?: number;
  discount?: number;
  bankAccountId?: string | null;
  bankAccountLabelSnapshot?: string | null;
  note?: string | null;
}

export interface BankAccount {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBankAccountDto {
  name: string;
  isActive?: boolean;
}

export type AuditEntityType = "TITLE" | "ENTRY" | "IMPORT" | "BANK_ACCOUNT";

export interface AuditLog {
  id: string;
  entityType: AuditEntityType;
  entityId?: string | null;
  eventType: string;
  beforeJson?: string | null;
  afterJson?: string | null;
  createdAt: string;
}

export interface AuditLogQuery {
  limit?: number;
  offset?: number;
}

export interface AuditLogPage {
  items: AuditLog[];
  total: number;
}

export interface ImportReport {
  created: number;
  updated: number;
  skipped: number;
  blockedFields: Array<{ titleId: string; fields: string[] }>;
  errors: Array<{ row: number; message: string }>;
}

export interface ExportFilters {
  type?: TitleType | null;
  status?: TitleStatus | null;
  overdueOnly?: boolean;
  searchText?: string;
  dueDateFrom?: string | null;
  dueDateTo?: string | null;
}

export interface ExportResult {
  filePath: string;
}

export interface ReminderSettings {
  lastBackupReminderAt: string | null;
  lastOverdueReminderAt: string | null;
  snoozeBackupUntil?: string | null;
}

export interface OverdueCounts {
  pagar: number;
  receber: number;
  total: number;
}

export interface DueTodayCounts {
  pagar: number;
  receber: number;
  total: number;
}
