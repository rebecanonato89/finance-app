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
  vendorId?: string | null;
  totalLancado: number;
  paidAmount: number;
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
  vendorId?: string | null;
}

export interface TitleFilter {
  type?: TitleType;
  status?: TitleStatus;
  companyName?: string | null;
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
  bankAccountId: string;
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
  bankAccountId: string;
  interest?: number;
  fine?: number;
  discount?: number;
  bankAccountLabelSnapshot?: string | null;
  note?: string | null;
}

export interface BankAccount {
  id: string;
  name: string;
  agency?: string | null;
  accountNumber?: string | null;
  initialBalance: number;
  isActive: boolean;
  canEdit?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBankAccountDto {
  name: string;
  agency?: string | null;
  accountNumber?: string | null;
  initialBalance?: number;
  isActive?: boolean;
}

export interface UpdateBankAccountDto {
  bankAccountId: string;
  name: string;
  agency?: string | null;
  accountNumber?: string | null;
}

export interface DeactivateBankAccountDto {
  bankAccountId: string;
  transferToAccountId?: string | null;
}

export interface BankBalance {
  bankAccountId: string;
  name: string;
  balance: number;
}

export interface Vendor {
  id: string;
  name: string;
  doc: string;
  defaultBankAccountId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateVendorDto {
  name: string;
  doc: string;
  defaultBankAccountId?: string | null;
}

export interface UpdateVendorDto {
  name?: string;
  doc?: string;
  defaultBankAccountId?: string | null;
}

export interface VendorDetail {
  vendor: Vendor;
  titles: Title[];
  entries: Entry[];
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
  errors: Array<{ row: number; message: string; fields: string[]; raw?: Record<string, unknown> }>;
  globalError?: string | null;
}

export interface ImportBatch {
  id: string;
  createdAt: string;
  fileName: string;
  note?: string | null;
  stats: {
    created: number;
    updated: number;
    skipped: number;
  };
}

export interface ImportBatchUndoResult {
  batchId: string;
  removed: number;
  keptWithEntries: number;
}

export interface ExportFilters {
  type?: TitleType | null;
  status?: TitleStatus | null;
  companyName?: string | null;
  overdueOnly?: boolean;
  searchText?: string;
  dueDateFrom?: string | null;
  dueDateTo?: string | null;
  createdDateFrom?: string | null;
  createdDateTo?: string | null;
  paidOffDateFrom?: string | null;
  paidOffDateTo?: string | null;
}

export interface ExportPreviewItem {
  id: string;
  type: TitleType;
  companyName: string;
  personName: string;
  personDoc: string;
  history: string;
  createdDate: string;
  dueDate: string;
  amountOriginal: number;
  status: TitleStatus;
  isOverdue: boolean;
  totalLancado: number;
  saldo: number;
  paidOffDate: string;
  origin: TitleOrigin;
  entriesCount: number;
}

export interface ExportResult {
  filePath: string;
}

export interface ExportHistoryItem {
  id: string;
  createdAt: string;
  filePath: string;
  filters?: ExportFilters | null;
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

export interface DashboardSummary {
  saldoEmConta: number;
  recebidoQuitado: number;
  pagoQuitado: number;
  aReceberAberto: number;
  aPagarAberto: number;
  atrasadoPagar: number;
  atrasadoReceber: number;
}

export interface DashboardSummaryFilter {
  companyName?: string | null;
}

export interface StatementEntry {
  id: string;
  titleId: string;
  type: TitleType;
  personName: string;
  history: string;
  dateEffective: string;
  amount: number;
  interest: number;
  fine: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  status: EntryStatus;
  bankAccountLabelSnapshot?: string | null;
  note?: string | null;
  createdAt: string;
}
