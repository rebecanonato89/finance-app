PRAGMA foreign_keys=OFF;

ALTER TABLE "bank_accounts" ADD COLUMN "agency" TEXT;
ALTER TABLE "bank_accounts" ADD COLUMN "account_number" TEXT;
ALTER TABLE "bank_accounts" ADD COLUMN "initial_balance" REAL NOT NULL DEFAULT 0;

PRAGMA foreign_keys=ON;
