import type {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  ExportFilters,
  ExportResult,
  ImportReport,
  TitleFilter,
  Title,
  Entry,
  BankAccount,
  AuditLog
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
  listAudit: (): Promise<AuditLog[]> => api.listAudit(),
  listTitleHistory: (titleId: string): Promise<AuditLog[]> => api.listTitleHistory(titleId),
  selectImportFile: (): Promise<string | null> => api.selectImportFile(),
  importExcel: (filePath: string): Promise<ImportReport> => api.importExcel(filePath),
  exportExcel: (filters: ExportFilters): Promise<ExportResult | null> => api.exportExcel(filters),
  onDatabaseIssue: (callback: (payload: { message: string }) => void) => api.onDatabaseIssue(callback),
  restoreLatestBackup: (): Promise<string | null> => api.restoreLatestBackup(),
  openDataFolder: (): Promise<string> => api.openDataFolder(),
  openBackupsFolder: (): Promise<string> => api.openBackupsFolder()
};
