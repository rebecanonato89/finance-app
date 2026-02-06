import type {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  TitleFilter,
  Title,
  Entry,
  BankAccount,
  AuditLog,
  ImportReport,
  ExportFilters,
  ExportResult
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
      listAudit: () => Promise<AuditLog[]>;
      listTitleHistory: (titleId: string) => Promise<AuditLog[]>;
      selectImportFile: () => Promise<string | null>;
      importExcel: (filePath: string) => Promise<ImportReport>;
      exportExcel: (filters: ExportFilters) => Promise<ExportResult | null>;
      onDatabaseIssue: (callback: (payload: { message: string }) => void) => void;
      restoreLatestBackup: () => Promise<string | null>;
      openDataFolder: () => Promise<string>;
      openBackupsFolder: () => Promise<string>;
    };
  }
}

export {};
