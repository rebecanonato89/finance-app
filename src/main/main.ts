import fs from "node:fs";
import path from "node:path";
import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from "electron";
import * as handlers from "./ipc/handlers";
import {
  createBackupIfExists,
  disconnectPrisma,
  getDatabasePaths,
  getLatestBackupPath,
  getPrismaClient,
  isDatabaseOpenOrCorruptionError,
  restoreLatestBackup
} from "./db/prisma";
import { PrismaAuditService } from "./services/auditService";
import { PrismaBankAccountService } from "./services/bankAccountService";
import { PrismaEntryService } from "./services/entryService";
import { PrismaExportService } from "./services/exportService";
import { PrismaImportBatchService } from "./services/importBatchService";
import { PrismaImportService } from "./services/importService";
import { SettingsService } from "./services/settingsService";
import { PrismaTitleService } from "./services/titleService";
import { PrismaVendorService } from "./services/vendorService";

let mainWindow: BrowserWindow | null = null;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js")
    }
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    const indexPath = path.join(__dirname, "..", "renderer", "index.html");
    mainWindow.loadFile(indexPath);
  }
}

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  createBackupIfExists();

  ipcMain.handle("app:openDataFolder", async () => {
    const { userDataPath } = getDatabasePaths();
    await shell.openPath(userDataPath);
    return userDataPath;
  });

  ipcMain.handle("app:openBackupsFolder", async () => {
    const { backupsPath } = getDatabasePaths();
    await shell.openPath(backupsPath);
    return backupsPath;
  });

  ipcMain.handle("app:exportBackup", async () => {
    createBackupIfExists();
    const latest = getLatestBackupPath();
    if (!latest) {
      return null;
    }
    const result = await dialog.showSaveDialog({
      title: "Exportar backup",
      defaultPath: path.basename(latest),
      filters: [{ name: "SQLite", extensions: ["db"] }]
    });

    if (result.canceled || !result.filePath) {
      return null;
    }

    fs.copyFileSync(latest, result.filePath);
    return result.filePath;
  });

  ipcMain.handle("app:restoreLatestBackup", async () => {
    const restored = restoreLatestBackup();
    if (restored) {
      app.relaunch();
      app.exit(0);
    }
    return restored;
  });

  let prisma;
  try {
    prisma = await getPrismaClient();
  } catch (error) {
    if (isDatabaseOpenOrCorruptionError(error)) {
      createMainWindow();
      mainWindow?.webContents.once("did-finish-load", () => {
        mainWindow?.webContents.send("DB_CORRUPTED", {
          message: "Banco corrompido ou inacessivel. Restaurar ultimo backup?"
        });
      });
      return;
    }
    throw error;
  }

  const titleService = new PrismaTitleService(prisma);
  const entryService = new PrismaEntryService(prisma);
  const bankAccountService = new PrismaBankAccountService(prisma);
  const auditService = new PrismaAuditService(prisma);
  const importService = new PrismaImportService(prisma);
  const importBatchService = new PrismaImportBatchService(prisma);
  const exportService = new PrismaExportService(prisma);
  const vendorService = new PrismaVendorService(prisma);
  const settingsService = new SettingsService();

  const registerIpcHandlers =
    handlers.registerIpcHandlers ?? (handlers as { default?: typeof handlers.registerIpcHandlers }).default;
  if (typeof registerIpcHandlers !== "function") {
    throw new Error("registerIpcHandlers not found");
  }

  registerIpcHandlers(ipcMain, {
    titleService,
    entryService,
    bankAccountService,
    auditService,
    importService,
    importBatchService,
    exportService,
    settingsService,
    vendorService
  });

  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  void disconnectPrisma();
});
