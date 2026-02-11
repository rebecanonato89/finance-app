import type {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  DeactivateBankAccountDto,
  UpdateBankAccountDto,
  AuditLogPage,
  AuditLogQuery,
  ExportFilters,
  ExportHistoryItem,
  ExportResult,
  ImportReport,
  TitleFilter,
  Title,
  Entry,
  BankAccount,
  BankBalance,
  AuditLog,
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
  ImportBatchUndoResult,
  ExportPreviewItem
} from "../types";

const api = window.financeApi;

export const financeApi = {
  createTitle: (dto: CreateTitleDto): Promise<Title> => api.createTitle(dto),
  listTitles: (filter?: TitleFilter): Promise<Title[]> => api.listTitles(filter),
  cancelTitle: (id: string, reason?: string): Promise<Title | null> => api.cancelTitle(id, reason),
  createBankAccount: (dto: CreateBankAccountDto): Promise<BankAccount> => api.createBankAccount(dto),
  deactivateBankAccount: (dto: DeactivateBankAccountDto): Promise<BankAccount> => {
    if (typeof api.deactivateBankAccount !== "function") {
      return Promise.reject(new Error("Inativacao indisponivel. Reinicie o app para carregar a nova versao."));
    }
    return api.deactivateBankAccount(dto);
  },
  updateSystemBankAccount: (dto: UpdateBankAccountDto): Promise<BankAccount> => api.updateSystemBankAccount(dto),
  listBankAccounts: (): Promise<BankAccount[]> => api.listBankAccounts(),
  getBankBalances: (): Promise<BankBalance[]> => api.getBankBalances(),
  addEntry: (dto: CreateEntryDto): Promise<Entry> => api.addEntry(dto),
  cancelEntry: (id: string, reason?: string): Promise<Entry | null> => api.cancelEntry(id, reason),
  listEntries: (titleId: string): Promise<Entry[]> => api.listEntries(titleId),
  listVendors: (): Promise<Vendor[]> => api.listVendors(),
  getVendor: (id: string): Promise<Vendor | null> => api.getVendor(id),
  updateVendor: (id: string, update: UpdateVendorDto): Promise<Vendor | null> => api.updateVendor(id, update),
  getVendorDetail: (id: string): Promise<VendorDetail | null> => api.getVendorDetail(id),
  listAudit: (query?: AuditLogQuery): Promise<AuditLogPage> => api.listAudit(query),
  listTitleHistory: (titleId: string): Promise<AuditLog[]> => api.listTitleHistory(titleId),
  selectImportFile: (): Promise<string | null> => api.selectImportFile(),
  importExcel: (filePath: string): Promise<ImportReport> => api.importExcel(filePath),
  listImportBatches: (): Promise<ImportBatch[]> => api.listImportBatches(),
  undoImportBatch: (batchId: string): Promise<ImportBatchUndoResult> => api.undoImportBatch(batchId),
  exportExcel: (filters: ExportFilters): Promise<ExportResult | null> => api.exportExcel(filters),
  exportPreview: (filters: ExportFilters): Promise<ExportPreviewItem[]> => {
    if (typeof api.exportPreview !== "function") {
      return Promise.reject(new Error("Previa indisponivel. Reinicie o app para carregar a nova versao."));
    }
    return api.exportPreview(filters);
  },
  listExportHistory: (limit?: number): Promise<ExportHistoryItem[]> => api.listExportHistory(limit),
  openExportFile: (filePath: string): Promise<boolean> => api.openExportFile(filePath),
  getReminderSettings: (): Promise<ReminderSettings> => api.getReminderSettings(),
  updateReminderSettings: (update: Partial<ReminderSettings>): Promise<ReminderSettings> =>
    api.updateReminderSettings(update),
  getOverdueCounts: (): Promise<OverdueCounts> => api.getOverdueCounts(),
  getDueTodayCounts: (): Promise<DueTodayCounts> => api.getDueTodayCounts(),
  getDashboardSummary: (filter?: DashboardSummaryFilter): Promise<DashboardSummary> => api.getDashboardSummary(filter),
  listCompanies: (): Promise<string[]> => api.listCompanies(),
  getStatementEntries: (days: number): Promise<StatementEntry[]> => api.getStatementEntries(days),
  notifyReminder: (payload: { title: string; body: string }): Promise<boolean> => api.notifyReminder(payload),
  onDatabaseIssue: (callback: (payload: { message: string }) => void) => api.onDatabaseIssue(callback),
  restoreLatestBackup: (): Promise<string | null> => api.restoreLatestBackup(),
  exportBackup: (): Promise<string | null> => api.exportBackup(),
  openDataFolder: (): Promise<string> => api.openDataFolder(),
  openBackupsFolder: (): Promise<string> => api.openBackupsFolder()
};
