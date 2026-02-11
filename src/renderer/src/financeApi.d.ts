import type {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  DeactivateBankAccountDto,
  UpdateBankAccountDto,
  TitleFilter,
  Title,
  Entry,
  BankAccount,
  BankBalance,
  AuditLog,
  AuditLogPage,
  AuditLogQuery,
  ImportReport,
  ExportFilters,
  ExportHistoryItem,
  ExportResult,
  ExportPreviewItem,
  ReminderSettings,
  OverdueCounts,
  DueTodayCounts,
  DashboardSummary,
  DashboardSummaryFilter,
  StatementEntry,
  Vendor,
  UpdateVendorDto,
  VendorDetail,
  ImportBatch,
  ImportBatchUndoResult
} from "../../shared/types";

declare global {
  interface Window {
    financeApi: {
      createTitle: (dto: CreateTitleDto) => Promise<Title>;
      listTitles: (filter?: TitleFilter) => Promise<Title[]>;
      cancelTitle: (id: string, reason?: string) => Promise<Title | null>;
      createBankAccount: (dto: CreateBankAccountDto) => Promise<BankAccount>;
      deactivateBankAccount: (dto: DeactivateBankAccountDto) => Promise<BankAccount>;
      updateSystemBankAccount: (dto: UpdateBankAccountDto) => Promise<BankAccount>;
      listBankAccounts: () => Promise<BankAccount[]>;
      getBankBalances: () => Promise<BankBalance[]>;
      addEntry: (dto: CreateEntryDto) => Promise<Entry>;
      cancelEntry: (id: string, reason?: string) => Promise<Entry | null>;
      listEntries: (titleId: string) => Promise<Entry[]>;
      listVendors: () => Promise<Vendor[]>;
      getVendor: (id: string) => Promise<Vendor | null>;
      updateVendor: (id: string, update: UpdateVendorDto) => Promise<Vendor | null>;
      getVendorDetail: (id: string) => Promise<VendorDetail | null>;
      listAudit: (query?: AuditLogQuery) => Promise<AuditLogPage>;
      listTitleHistory: (titleId: string) => Promise<AuditLog[]>;
      selectImportFile: () => Promise<string | null>;
      importExcel: (filePath: string) => Promise<ImportReport>;
      listImportBatches: () => Promise<ImportBatch[]>;
      undoImportBatch: (batchId: string) => Promise<ImportBatchUndoResult>;
      exportExcel: (filters: ExportFilters) => Promise<ExportResult | null>;
      exportPreview: (filters: ExportFilters) => Promise<ExportPreviewItem[]>;
      listExportHistory: (limit?: number) => Promise<ExportHistoryItem[]>;
      openExportFile: (filePath: string) => Promise<boolean>;
      getReminderSettings: () => Promise<ReminderSettings>;
      updateReminderSettings: (update: Partial<ReminderSettings>) => Promise<ReminderSettings>;
      getOverdueCounts: () => Promise<OverdueCounts>;
      getDueTodayCounts: () => Promise<DueTodayCounts>;
      getDashboardSummary: (filter?: DashboardSummaryFilter) => Promise<DashboardSummary>;
      listCompanies: () => Promise<string[]>;
      getStatementEntries: (days: number) => Promise<StatementEntry[]>;
      notifyReminder: (payload: { title: string; body: string }) => Promise<boolean>;
      onDatabaseIssue: (callback: (payload: { message: string }) => void) => void;
      restoreLatestBackup: () => Promise<string | null>;
      exportBackup: () => Promise<string | null>;
      openDataFolder: () => Promise<string>;
      openBackupsFolder: () => Promise<string>;
    };
  }
}

export {};
