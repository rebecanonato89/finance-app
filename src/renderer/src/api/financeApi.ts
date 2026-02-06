import type {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  AuditLogPage,
  AuditLogQuery,
  ExportFilters,
  ExportResult,
  ImportReport,
  TitleFilter,
  Title,
  Entry,
  BankAccount,
  AuditLog,
  ReminderSettings,
  OverdueCounts,
  DueTodayCounts
} from "../types";

const api = window.financeApi;

export const financeApi = {
  createTitle: (dto: CreateTitleDto): Promise<Title> => api.createTitle(dto),
  listTitles: (filter?: TitleFilter): Promise<Title[]> => api.listTitles(filter),
  cancelTitle: (id: string, reason?: string): Promise<Title | null> => api.cancelTitle(id, reason),
  createBankAccount: (dto: CreateBankAccountDto): Promise<BankAccount> => api.createBankAccount(dto),
  listBankAccounts: (): Promise<BankAccount[]> => api.listBankAccounts(),
  addEntry: (dto: CreateEntryDto): Promise<Entry> => api.addEntry(dto),
  cancelEntry: (id: string, reason?: string): Promise<Entry | null> => api.cancelEntry(id, reason),
  listEntries: (titleId: string): Promise<Entry[]> => api.listEntries(titleId),
  listAudit: (query?: AuditLogQuery): Promise<AuditLogPage> => api.listAudit(query),
  listTitleHistory: (titleId: string): Promise<AuditLog[]> => api.listTitleHistory(titleId),
  selectImportFile: (): Promise<string | null> => api.selectImportFile(),
  importExcel: (filePath: string): Promise<ImportReport> => api.importExcel(filePath),
  exportExcel: (filters: ExportFilters): Promise<ExportResult | null> => api.exportExcel(filters),
  getReminderSettings: (): Promise<ReminderSettings> => api.getReminderSettings(),
  updateReminderSettings: (update: Partial<ReminderSettings>): Promise<ReminderSettings> =>
    api.updateReminderSettings(update),
  getOverdueCounts: (): Promise<OverdueCounts> => api.getOverdueCounts(),
  getDueTodayCounts: (): Promise<DueTodayCounts> => api.getDueTodayCounts(),
  notifyReminder: (payload: { title: string; body: string }): Promise<boolean> => api.notifyReminder(payload),
  onDatabaseIssue: (callback: (payload: { message: string }) => void) => api.onDatabaseIssue(callback),
  restoreLatestBackup: (): Promise<string | null> => api.restoreLatestBackup(),
  exportBackup: (): Promise<string | null> => api.exportBackup(),
  openDataFolder: (): Promise<string> => api.openDataFolder(),
  openBackupsFolder: (): Promise<string> => api.openBackupsFolder()
};
