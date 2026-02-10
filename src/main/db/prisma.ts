import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import prisma from "../lib/prisma";

type PrismaClient = typeof prisma;

let prismaClient: PrismaClient | null = null;

const SQLITE_OPEN_ERROR_TOKENS = [
  "SQLITE_CANTOPEN",
  "SQLITE_CORRUPT",
  "SQLITE_NOTADB",
  "SQLITE_IOERR",
  "SQLITE_READONLY"
];

export interface DatabasePaths {
  userDataPath: string;
  dbFilePath: string;
  backupsPath: string;
}

export function getDatabasePaths(): DatabasePaths {
  const userDataPath = app.getPath("userData");
  fs.mkdirSync(userDataPath, { recursive: true });
  const dbFilePath = path.join(userDataPath, "data.db");
  const backupsPath = path.join(userDataPath, "backups");
  return { userDataPath, dbFilePath, backupsPath };
}

function resolveDatabaseUrl() {
  const { userDataPath, dbFilePath } = getDatabasePaths();
  const normalized = dbFilePath.replace(/\\/g, "/");

  console.log("[DB] userData =", userDataPath);
  console.log("[DB] sqlite file =", dbFilePath);
  console.log("[DB] DATABASE_URL =", `file:${normalized}`);

  return `file:${normalized}`;
}

export function createBackupIfExists() {
  const { dbFilePath, backupsPath } = getDatabasePaths();
  if (!fs.existsSync(dbFilePath)) {
    return;
  }
  fs.mkdirSync(backupsPath, { recursive: true });
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
  const backupFile = path.join(backupsPath, `data-${stamp}.db`);
  fs.copyFileSync(dbFilePath, backupFile);

  const backups = fs
    .readdirSync(backupsPath)
    .filter((file) => file.startsWith("data-") && file.endsWith(".db"))
    .sort()
    .reverse();

  backups.slice(30).forEach((file) => {
    fs.unlinkSync(path.join(backupsPath, file));
  });
}

export function getLatestBackupPath(): string | null {
  const { backupsPath } = getDatabasePaths();
  if (!fs.existsSync(backupsPath)) {
    return null;
  }
  const backups = fs
    .readdirSync(backupsPath)
    .filter((file) => file.startsWith("data-") && file.endsWith(".db"))
    .sort()
    .reverse();
  if (backups.length === 0) {
    return null;
  }
  return path.join(backupsPath, backups[0]);
}

export function restoreLatestBackup(): string | null {
  const { dbFilePath } = getDatabasePaths();
  const latest = getLatestBackupPath();
  if (!latest) {
    return null;
  }
  fs.copyFileSync(latest, dbFilePath);
  return latest;
}

function resolveMigrationsPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "prisma", "migrations");
  }
  return path.join(app.getAppPath(), "prisma", "migrations");
}

async function applyMigrationSql(prisma: PrismaClient, sql: string) {
  const cleaned = sql
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join("\n");

  const statements = cleaned
    .split(";")
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);

  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }
}

async function tableExists(prisma: PrismaClient, table: string): Promise<boolean> {
  const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `SELECT name FROM sqlite_master WHERE type='table' AND name='${table}'`
  );
  return rows.length > 0;
}

async function columnExists(prisma: PrismaClient, table: string, column: string): Promise<boolean> {
  const rows = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("${table}")`
  );
  return rows.some((row) => row.name === column);
}

const MIGRATION_CHECKS: Record<string, (prisma: PrismaClient) => Promise<boolean>> = {
  "20260206161618_init": async (prisma) => !(await tableExists(prisma, "titles")),
  "20260208120000_vendors_bank_accounts": async (prisma) => {
    const hasVendors = await tableExists(prisma, "vendors");
    const hasVendorId = await columnExists(prisma, "titles", "vendor_id");
    return !(hasVendors && hasVendorId);
  },
  "20260208121500_bank_account_fields": async (prisma) => {
    const hasAgency = await columnExists(prisma, "bank_accounts", "agency");
    const hasAccountNumber = await columnExists(prisma, "bank_accounts", "account_number");
    const hasInitialBalance = await columnExists(prisma, "bank_accounts", "initial_balance");
    return !(hasAgency && hasAccountNumber && hasInitialBalance);
  }
};

async function ensureMigrations(prisma: PrismaClient) {
  const migrationsPath = resolveMigrationsPath();
  if (!fs.existsSync(migrationsPath)) {
    throw new Error("Migrations folder not found");
  }

  await prisma.$executeRawUnsafe(
    "CREATE TABLE IF NOT EXISTS _app_migrations (id TEXT PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP)"
  );

  const appliedRows = await prisma.$queryRawUnsafe<Array<{ id: string }>>(
    "SELECT id FROM _app_migrations"
  );
  const applied = new Set(appliedRows.map((row) => row.id));

  const migrationFolders = fs
    .readdirSync(migrationsPath)
    .filter((entry) => fs.statSync(path.join(migrationsPath, entry)).isDirectory())
    .sort();

  for (const folder of migrationFolders) {
    if (applied.has(folder)) {
      continue;
    }

    const shouldApplyCheck = MIGRATION_CHECKS[folder];
    const shouldApply = shouldApplyCheck ? await shouldApplyCheck(prisma) : true;

    if (!shouldApply) {
      await prisma.$executeRawUnsafe(
        `INSERT INTO _app_migrations (id) VALUES ('${folder}')`
      );
      continue;
    }

    const migrationFile = path.join(migrationsPath, folder, "migration.sql");
    if (!fs.existsSync(migrationFile)) {
      throw new Error(`Migration file not found: ${folder}`);
    }
    const sql = fs.readFileSync(migrationFile, "utf8");
    await applyMigrationSql(prisma, sql);
    await prisma.$executeRawUnsafe(
      `INSERT INTO _app_migrations (id) VALUES ('${folder}')`
    );
  }
}

export async function getPrismaClient() {
  if (prismaClient) {
    return prismaClient;
  }

  process.env.DATABASE_URL = resolveDatabaseUrl();
  prismaClient = prisma;
  await ensureMigrations(prismaClient);
  return prismaClient;
}

function collectErrorMessages(error: unknown): string[] {
  if (!error) {
    return [];
  }
  if (error instanceof Error) {
    const messages = [error.message];
    const cause = (error as Error & { cause?: unknown }).cause;
    if (cause instanceof Error) {
      messages.push(...collectErrorMessages(cause));
    }
    return messages;
  }
  if (typeof error === "string") {
    return [error];
  }
  return [];
}

export function isDatabaseOpenOrCorruptionError(error: unknown): boolean {
  const messages = collectErrorMessages(error);
  if (messages.length === 0) {
    return false;
  }
  const joined = messages.join(" ");
  const upper = joined.toUpperCase();
  const lower = joined.toLowerCase();

  if (SQLITE_OPEN_ERROR_TOKENS.some((token) => upper.includes(token))) {
    return true;
  }

  return (
    lower.includes("unable to open database file") ||
    lower.includes("file is not a database") ||
    lower.includes("database disk image is malformed")
  );
}

export async function disconnectPrisma() {
  if (prismaClient) {
    await prismaClient.$disconnect();
    prismaClient = null;
  }
}
