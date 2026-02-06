import { contextBridge, ipcRenderer } from "electron";
import type {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  AuditLogPage,
  AuditLogQuery,
  ExportFilters,
  ReminderSettings,
  DueTodayCounts,
  OverdueCounts,
  TitleFilter
} from "../shared/types";

const financeApi = {
  createTitle: (dto: CreateTitleDto) => ipcRenderer.invoke("title:create", dto),
  listTitles: (filter?: TitleFilter) => ipcRenderer.invoke("title:list", filter),
  cancelTitle: (id: string, reason?: string) => ipcRenderer.invoke("title:cancel", id, reason),
  createBankAccount: (dto: CreateBankAccountDto) => ipcRenderer.invoke("bankAccount:create", dto),
  listBankAccounts: () => ipcRenderer.invoke("bankAccount:list"),
  addEntry: (dto: CreateEntryDto) => ipcRenderer.invoke("entry:create", dto),
  cancelEntry: (id: string, reason?: string) => ipcRenderer.invoke("entry:cancel", id, reason),
  listEntries: (titleId: string) => ipcRenderer.invoke("entry:list", titleId),
  listAudit: (query?: AuditLogQuery): Promise<AuditLogPage> => ipcRenderer.invoke("audit:list", query),
  listTitleHistory: (titleId: string) => ipcRenderer.invoke("audit:titleHistory", titleId),
  selectImportFile: () => ipcRenderer.invoke("import:selectFile"),
  importExcel: (filePath: string) => ipcRenderer.invoke("import:excel", filePath),
  exportExcel: (filters: ExportFilters) => ipcRenderer.invoke("export:excel", filters),
  getReminderSettings: (): Promise<ReminderSettings> => ipcRenderer.invoke("settings:reminders:get"),
  updateReminderSettings: (update: Partial<ReminderSettings>) =>
    ipcRenderer.invoke("settings:reminders:update", update),
  getOverdueCounts: (): Promise<OverdueCounts> => ipcRenderer.invoke("reminders:overdueCounts"),
  getDueTodayCounts: (): Promise<DueTodayCounts> => ipcRenderer.invoke("reminders:dueTodayCounts"),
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
