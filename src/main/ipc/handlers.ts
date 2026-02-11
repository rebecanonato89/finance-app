import fs from "node:fs";
import { IpcMain, Notification, dialog, shell } from "electron";
import {
  CreateBankAccountDto,
  CreateEntryDto,
  CreateTitleDto,
  AuditLogPage,
  AuditLogQuery,
  DueTodayCounts,
  ExportFilters,
  OverdueCounts,
  ReminderSettings,
  TitleFilter,
  DashboardSummaryFilter,
  TitleStatus,
  TitleType,
  UpdateVendorDto
} from "../../shared/types";
import { dateOnly } from "../../shared/rules";
import { AuditService } from "../services/auditService";
import { BankAccountService } from "../services/bankAccountService";
import { EntryService } from "../services/entryService";
import { ExportService } from "../services/exportService";
import { ImportService } from "../services/importService";
import { ImportBatchService } from "../services/importBatchService";
import { SettingsService } from "../services/settingsService";
import { TitleService } from "../services/titleService";
import { VendorService } from "../services/vendorService";

export interface ServiceBundle {
  titleService: TitleService;
  entryService: EntryService;
  bankAccountService: BankAccountService;
  auditService: AuditService;
  importService: ImportService;
  importBatchService: ImportBatchService;
  exportService: ExportService;
  settingsService: SettingsService;
  vendorService: VendorService;
}

export function registerIpcHandlers(ipcMain: IpcMain, services: ServiceBundle) {
  ipcMain.handle("title:create", async (_event, dto: CreateTitleDto) => {
    const created = await services.titleService.create(dto);
    await services.auditService.log({
      entityType: "TITLE",
      entityId: created.id,
      eventType: "TITLE_CREATED",
      afterJson: JSON.stringify(created)
    });
    return created;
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

  ipcMain.handle(
    "bankAccount:updateSystem",
    async (_event, dto: { bankAccountId: string; name: string; agency?: string | null; accountNumber?: string | null }) => {
      const before = await services.bankAccountService.list();
      const targetBefore = before.find((account) => account.id === dto.bankAccountId) ?? null;
      const updated = await services.bankAccountService.updateSystem(dto);
      await services.auditService.log({
        entityType: "BANK_ACCOUNT",
        entityId: updated.id,
        eventType: "BANK_ACCOUNT_SYSTEM_EDITED",
        beforeJson: targetBefore
          ? JSON.stringify({
              bankAccountId: targetBefore.id,
              bankAccountName: targetBefore.name,
              agency: targetBefore.agency ?? null,
              accountNumber: targetBefore.accountNumber ?? null
            })
          : null,
        afterJson: JSON.stringify({
          bankAccountId: updated.id,
          bankAccountName: updated.name,
          agency: updated.agency ?? null,
          accountNumber: updated.accountNumber ?? null
        })
      });
      return updated;
    }
  );

  ipcMain.handle("bankAccount:deactivate", async (_event, dto: { bankAccountId: string; transferToAccountId?: string | null }) => {
    const [accounts, balances] = await Promise.all([
      services.bankAccountService.list(),
      services.bankAccountService.getBalances()
    ]);
    const balanceMap = new Map(balances.map((item) => [item.bankAccountId, item.balance]));
    const source = accounts.find((account) => account.id === dto.bankAccountId) ?? null;
    const target = dto.transferToAccountId
      ? accounts.find((account) => account.id === dto.transferToAccountId) ?? null
      : null;
    const balance = balanceMap.get(dto.bankAccountId) ?? 0;

    const updated = await services.bankAccountService.deactivate(dto.bankAccountId, dto.transferToAccountId ?? null);

    await services.auditService.log({
      entityType: "BANK_ACCOUNT",
      entityId: dto.bankAccountId,
      eventType: Math.abs(balance) > 0.005 ? "BANK_ACCOUNT_TRANSFERRED" : "BANK_ACCOUNT_DEACTIVATED",
      beforeJson: source
        ? JSON.stringify({
            bankAccountId: source.id,
            bankAccountName: source.name,
            balance,
            transferToAccountId: target?.id ?? null,
            transferToAccountName: target?.name ?? null
          })
        : null,
      afterJson: JSON.stringify({
        bankAccountId: updated.id,
        bankAccountName: updated.name,
        balanceTransferred: Math.abs(balance) > 0.005 ? balance : 0,
        transferToAccountId: target?.id ?? null,
        transferToAccountName: target?.name ?? null
      })
    });

    return updated;
  });

  ipcMain.handle("bankAccount:list", async () => {
    return await services.bankAccountService.list();
  });

  ipcMain.handle("bankAccount:balances", async () => {
    return await services.bankAccountService.getBalances();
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

  ipcMain.handle("entry:recent", async (_event, days: number) => {
    return await services.entryService.listRecent(days);
  });

  ipcMain.handle("vendor:list", async () => {
    return await services.vendorService.list();
  });

  ipcMain.handle("vendor:get", async (_event, id: string) => {
    return await services.vendorService.getById(id);
  });

  ipcMain.handle("vendor:update", async (_event, id: string, update: UpdateVendorDto) => {
    return await services.vendorService.update(id, update);
  });

  ipcMain.handle("vendor:detail", async (_event, id: string) => {
    return await services.vendorService.getDetail(id);
  });

  ipcMain.handle("audit:list", async (_event, query?: AuditLogQuery) => {
    const result = await services.auditService.list(query);
    if (query) {
      return result as AuditLogPage;
    }
    return result;
  });

  ipcMain.handle("audit:titleHistory", async (_event, titleId: string) => {
    const entries = await services.entryService.listByTitle(titleId);
    const entityIds = [titleId, ...entries.map((entry) => entry.id)];
    return await services.auditService.listByEntityIds(entityIds);
  });

  ipcMain.handle("settings:reminders:get", async () => {
    return services.settingsService.getReminderSettings();
  });

  ipcMain.handle("settings:reminders:update", async (_event, update: Partial<ReminderSettings>) => {
    return services.settingsService.updateReminderSettings(update);
  });

  ipcMain.handle("reminders:overdueCounts", async () => {
    const pagar = (await services.titleService.list({ type: TitleType.PAGAR })).filter((t) => t.isOverdue).length;
    const receber = (await services.titleService.list({ type: TitleType.RECEBER })).filter((t) => t.isOverdue).length;
    const result: OverdueCounts = { pagar, receber, total: pagar + receber };
    return result;
  });

  ipcMain.handle("reminders:dueTodayCounts", async () => {
    const today = dateOnly(new Date());
    const pagar = (await services.titleService.list({ type: TitleType.PAGAR }))
      .filter((t) => [TitleStatus.ABERTO, TitleStatus.PARCIAL].includes(t.status))
      .filter((t) => dateOnly(t.dueDate) === today).length;
    const receber = (await services.titleService.list({ type: TitleType.RECEBER }))
      .filter((t) => [TitleStatus.ABERTO, TitleStatus.PARCIAL].includes(t.status))
      .filter((t) => dateOnly(t.dueDate) === today).length;
    const result: DueTodayCounts = { pagar, receber, total: pagar + receber };
    return result;
  });

  ipcMain.handle("dashboard:summary", async (_event, filter?: DashboardSummaryFilter) => {
    return await services.titleService.getDashboardSummary(filter);
  });

  ipcMain.handle("company:list", async () => {
    return await services.titleService.listCompanies();
  });

  ipcMain.handle("reminders:notify", async (_event, payload: { title: string; body: string }) => {
    if (!Notification.isSupported()) {
      return false;
    }
    const notification = new Notification({ title: payload.title, body: payload.body });
    notification.show();
    return true;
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

  ipcMain.handle("import:batch:list", async () => {
    return await services.importBatchService.list(100);
  });

  ipcMain.handle("import:batch:undo", async (_event, batchId: string) => {
    return await services.importBatchService.undo(batchId);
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

  ipcMain.handle("export:recent", async (_event, limit?: number) => {
    const logs = await services.auditService.listByEventType("EXPORT_EXECUTED", limit ?? 10);
    return logs
      .map((log) => {
        const payload = log.afterJson ? (JSON.parse(log.afterJson) as { filePath?: string; filters?: ExportFilters }) : null;
        const filePath = payload?.filePath ?? "";
        return {
          id: log.id,
          createdAt: log.createdAt,
          filePath,
          filters: payload?.filters ?? null
        };
      })
      .filter((item) => item.filePath);
  });

  ipcMain.handle("export:openFile", async (_event, filePath: string) => {
    if (!filePath || !fs.existsSync(filePath)) {
      return false;
    }
    await shell.openPath(filePath);
    return true;
  });

  ipcMain.handle("export:preview", async (_event, filters: ExportFilters) => {
    return await services.exportService.getPreview(filters);
  });
}
