import path from "node:path";
import { app, BrowserWindow, ipcMain, Menu, shell } from "electron";
import * as handlers from "./ipc/handlers";
import {
  createBackupIfExists,
  disconnectPrisma,
  getDatabasePaths,
  getPrismaClient,
  restoreLatestBackup
} from "./db/prisma";
import { PrismaAuditService } from "./services/auditService";
import { PrismaBankAccountService } from "./services/bankAccountService";
import { PrismaEntryService } from "./services/entryService";
import { PrismaExportService } from "./services/exportService";
import { PrismaImportService } from "./services/importService";
import { PrismaTitleService } from "./services/titleService";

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
    createMainWindow();
    mainWindow?.webContents.once("did-finish-load", () => {
      mainWindow?.webContents.send("app:db-issue", {
        message: "Banco corrompido ou inacessivel. Restaurar ultimo backup?"
      });
    });
    return;
  }

  const titleService = new PrismaTitleService(prisma);
  const entryService = new PrismaEntryService(prisma);
  const bankAccountService = new PrismaBankAccountService(prisma);
  const auditService = new PrismaAuditService(prisma);
  const importService = new PrismaImportService(prisma);
  const exportService = new PrismaExportService(prisma);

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
    exportService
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
