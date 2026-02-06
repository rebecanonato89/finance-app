import { IpcMain, dialog } from "electron";
import {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  ExportFilters,
  TitleFilter
} from "../../shared/types";
import { AuditService } from "../services/auditService";
import { BankAccountService } from "../services/bankAccountService";
import { EntryService } from "../services/entryService";
import { ExportService } from "../services/exportService";
import { ImportService } from "../services/importService";
import { TitleService } from "../services/titleService";

export interface ServiceBundle {
  titleService: TitleService;
  entryService: EntryService;
  bankAccountService: BankAccountService;
  auditService: AuditService;
  importService: ImportService;
  exportService: ExportService;
}

export function registerIpcHandlers(ipcMain: IpcMain, services: ServiceBundle) {
  ipcMain.handle("title:create", async (_event, dto: CreateTitleDto) => {
    return await services.titleService.create(dto);
  });

  ipcMain.handle("title:list", async (_event, filter?: TitleFilter) => {
    return await services.titleService.list(filter);
  });

  ipcMain.handle("title:cancel", async (_event, id: string, reason?: string) => {
    const before = await services.titleService.getById(id);
    const after = await services.titleService.cancel(id);
    if (after) {
      await services.auditService.log({
        entityType: "TITLE",
        entityId: id,
        eventType: "TITLE_CANCELED",
        beforeJson: before ? JSON.stringify(before) : null,
        afterJson: JSON.stringify({ ...after, reason: reason ?? null })
      });
    }
    return after;
  });

  ipcMain.handle("bankAccount:create", async (_event, dto: CreateBankAccountDto) => {
    return await services.bankAccountService.create(dto);
  });

  ipcMain.handle("bankAccount:list", async () => {
    return await services.bankAccountService.list();
  });

  ipcMain.handle("entry:create", async (_event, dto: CreateEntryDto) => {
    const entry = await services.entryService.create(dto);
    await services.auditService.log({
      entityType: "ENTRY",
      entityId: entry.id,
      eventType: "ENTRY_CREATED",
      afterJson: JSON.stringify(entry)
    });
    return entry;
  });

  ipcMain.handle("entry:cancel", async (_event, id: string, reason?: string) => {
    const before = await services.entryService.getById(id);
    const after = await services.entryService.cancel(id, reason);
    if (before && after) {
      await services.auditService.log({
        entityType: "ENTRY",
        entityId: id,
        eventType: "ENTRY_CANCELED",
        beforeJson: JSON.stringify(before),
        afterJson: JSON.stringify({ ...after, reason: reason ?? null })
      });
    }
    return after;
  });

  ipcMain.handle("entry:list", async (_event, titleId: string) => {
    return await services.entryService.listByTitle(titleId);
  });

  ipcMain.handle("audit:list", async () => {
    return await services.auditService.list();
  });

  ipcMain.handle("audit:titleHistory", async (_event, titleId: string) => {
    const entries = await services.entryService.listByTitle(titleId);
    const ids = [titleId, ...entries.map((entry) => entry.id)];
    return await services.auditService.listByEntityIds(ids);
  });

  ipcMain.handle("import:selectFile", async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openFile"],
      filters: [{ name: "Excel", extensions: ["xlsx"] }]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }

    return result.filePaths[0];
  });

  ipcMain.handle("import:excel", async (_event, filePath: string) => {
    return await services.importService.importFile(filePath);
  });

  ipcMain.handle("export:excel", async (_event, filters: ExportFilters) => {
    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
      now.getDate()
    ).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(
      now.getMinutes()
    ).padStart(2, "0")}`;
    const result = await dialog.showSaveDialog({
      title: "Exportar Excel",
      defaultPath: `financeiro-export-${stamp}.xlsx`,
      filters: [{ name: "Excel", extensions: ["xlsx"] }]
    });

    if (result.canceled || !result.filePath) {
      return null;
    }

    return await services.exportService.exportToFile(filters, result.filePath);
  });
}
