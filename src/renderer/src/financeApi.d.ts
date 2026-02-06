import type {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  TitleFilter,
  Title,
  Entry,
  BankAccount,
  AuditLog,
  AuditLogPage,
  AuditLogQuery,
  ImportReport,
  ExportFilters,
  ExportResult,
  ReminderSettings,
  OverdueCounts,
  DueTodayCounts
} from "../../shared/types";

declare global {
  interface Window {
    financeApi: {
      createTitle: (dto: CreateTitleDto) => Promise<Title>;
      listTitles: (filter?: TitleFilter) => Promise<Title[]>;
      cancelTitle: (id: string, reason?: string) => Promise<Title | null>;
      createBankAccount: (dto: CreateBankAccountDto) => Promise<BankAccount>;
      listBankAccounts: () => Promise<BankAccount[]>;
      addEntry: (dto: CreateEntryDto) => Promise<Entry>;
      cancelEntry: (id: string, reason?: string) => Promise<Entry | null>;
      listEntries: (titleId: string) => Promise<Entry[]>;
      listAudit: (query?: AuditLogQuery) => Promise<AuditLogPage>;
      listTitleHistory: (titleId: string) => Promise<AuditLog[]>;
      selectImportFile: () => Promise<string | null>;
      importExcel: (filePath: string) => Promise<ImportReport>;
      exportExcel: (filters: ExportFilters) => Promise<ExportResult | null>;
      getReminderSettings: () => Promise<ReminderSettings>;
      updateReminderSettings: (update: Partial<ReminderSettings>) => Promise<ReminderSettings>;
      getOverdueCounts: () => Promise<OverdueCounts>;
      getDueTodayCounts: () => Promise<DueTodayCounts>;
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
