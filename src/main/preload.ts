import { contextBridge, ipcRenderer } from "electron";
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
  ReminderSettings,
  DueTodayCounts,
  OverdueCounts,
  TitleFilter,
  DashboardSummaryFilter,
  ImportBatchUndoResult,
  ImportBatch
} from "../shared/types";

const financeApi = {
  createTitle: (dto: CreateTitleDto) => ipcRenderer.invoke("title:create", dto),
  listTitles: (filter?: TitleFilter) => ipcRenderer.invoke("title:list", filter),
  cancelTitle: (id: string, reason?: string) => ipcRenderer.invoke("title:cancel", id, reason),
  createBankAccount: (dto: CreateBankAccountDto) => ipcRenderer.invoke("bankAccount:create", dto),
  deactivateBankAccount: (dto: DeactivateBankAccountDto) => ipcRenderer.invoke("bankAccount:deactivate", dto),
  updateSystemBankAccount: (dto: UpdateBankAccountDto) => ipcRenderer.invoke("bankAccount:updateSystem", dto),
  listBankAccounts: () => ipcRenderer.invoke("bankAccount:list"),
  getBankBalances: () => ipcRenderer.invoke("bankAccount:balances"),
  addEntry: (dto: CreateEntryDto) => ipcRenderer.invoke("entry:create", dto),
  cancelEntry: (id: string, reason?: string) => ipcRenderer.invoke("entry:cancel", id, reason),
  listEntries: (titleId: string) => ipcRenderer.invoke("entry:list", titleId),
  listVendors: () => ipcRenderer.invoke("vendor:list"),
  getVendor: (id: string) => ipcRenderer.invoke("vendor:get", id),
  updateVendor: (id: string, update: { name?: string; doc?: string; defaultBankAccountId?: string | null }) =>
    ipcRenderer.invoke("vendor:update", id, update),
  getVendorDetail: (id: string) => ipcRenderer.invoke("vendor:detail", id),
  listAudit: (query?: AuditLogQuery): Promise<AuditLogPage> => ipcRenderer.invoke("audit:list", query),
  listTitleHistory: (titleId: string) => ipcRenderer.invoke("audit:titleHistory", titleId),
  selectImportFile: () => ipcRenderer.invoke("import:selectFile"),
  importExcel: (filePath: string) => ipcRenderer.invoke("import:excel", filePath),
  listImportBatches: (): Promise<ImportBatch[]> => ipcRenderer.invoke("import:batch:list"),
  undoImportBatch: (batchId: string): Promise<ImportBatchUndoResult> =>
    ipcRenderer.invoke("import:batch:undo", batchId),
  exportExcel: (filters: ExportFilters) => ipcRenderer.invoke("export:excel", filters),
  exportPreview: (filters: ExportFilters) => ipcRenderer.invoke("export:preview", filters),
  listExportHistory: (limit?: number): Promise<ExportHistoryItem[]> => ipcRenderer.invoke("export:recent", limit),
  openExportFile: (filePath: string): Promise<boolean> => ipcRenderer.invoke("export:openFile", filePath),
  getReminderSettings: (): Promise<ReminderSettings> => ipcRenderer.invoke("settings:reminders:get"),
  updateReminderSettings: (update: Partial<ReminderSettings>) =>
    ipcRenderer.invoke("settings:reminders:update", update),
  getOverdueCounts: (): Promise<OverdueCounts> => ipcRenderer.invoke("reminders:overdueCounts"),
  getDueTodayCounts: (): Promise<DueTodayCounts> => ipcRenderer.invoke("reminders:dueTodayCounts"),
  getDashboardSummary: (filter?: DashboardSummaryFilter) => ipcRenderer.invoke("dashboard:summary", filter),
  listCompanies: () => ipcRenderer.invoke("company:list"),
  getStatementEntries: (days: number) => ipcRenderer.invoke("entry:recent", days),
  notifyReminder: (payload: { title: string; body: string }) =>
    ipcRenderer.invoke("reminders:notify", payload),
  onDatabaseIssue: (callback: (payload: { message: string }) => void) => {
    ipcRenderer.on("DB_CORRUPTED", (_event, payload) => callback(payload));
  },
  restoreLatestBackup: () => ipcRenderer.invoke("app:restoreLatestBackup"),
  exportBackup: () => ipcRenderer.invoke("app:exportBackup"),
  openDataFolder: () => ipcRenderer.invoke("app:openDataFolder"),
  openBackupsFolder: () => ipcRenderer.invoke("app:openBackupsFolder")
};

contextBridge.exposeInMainWorld("financeApi", financeApi);
