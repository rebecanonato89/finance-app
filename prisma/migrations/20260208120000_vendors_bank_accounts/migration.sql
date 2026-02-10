PRAGMA foreign_keys=OFF;

-- CreateTable
CREATE TABLE "vendors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "doc" TEXT NOT NULL,
    "default_bank_account_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "vendors_default_bank_account_id_fkey" FOREIGN KEY ("default_bank_account_id") REFERENCES "bank_accounts" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "vendors_doc_name_key" ON "vendors"("doc", "name");

-- Ensure default bank account for existing entries
INSERT INTO "bank_accounts" ("id", "name", "is_active", "created_at", "updated_at")
SELECT '00000000-0000-0000-0000-000000000000', 'NAO INFORMADO', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "bank_accounts" WHERE "name" = 'NAO INFORMADO');

-- RedefineTable: titles
CREATE TABLE "new_titles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "company_name" TEXT,
    "person_name" TEXT NOT NULL,
    "person_doc" TEXT NOT NULL,
    "history" TEXT NOT NULL,
    "created_date" DATETIME,
    "due_date" DATETIME NOT NULL,
    "amount_original" REAL NOT NULL,
    "status" TEXT NOT NULL,
    "paid_off_date" DATETIME,
    "origin" TEXT NOT NULL,
    "dedupe_key" TEXT NOT NULL,
    "vendor_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "titles_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_titles" ("id", "type", "company_name", "person_name", "person_doc", "history", "created_date", "due_date", "amount_original", "status", "paid_off_date", "origin", "dedupe_key", "created_at", "updated_at")
SELECT "id", "type", "company_name", "person_name", "person_doc", "history", "created_date", "due_date", "amount_original", "status", "paid_off_date", "origin", "dedupe_key", "created_at", "updated_at"
FROM "titles";

DROP TABLE "titles";
ALTER TABLE "new_titles" RENAME TO "titles";

CREATE UNIQUE INDEX "titles_dedupe_key_key" ON "titles"("dedupe_key");

-- RedefineTable: entries
CREATE TABLE "new_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title_id" TEXT NOT NULL,
    "date_effective" DATETIME NOT NULL,
    "amount" REAL NOT NULL,
    "payment_method" TEXT NOT NULL,
    "bank_account_id" TEXT NOT NULL,
    "bank_account_label_snapshot" TEXT,
    "interest" REAL NOT NULL DEFAULT 0,
    "fine" REAL NOT NULL DEFAULT 0,
    "discount" REAL NOT NULL DEFAULT 0,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ATIVO',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "entries_title_id_fkey" FOREIGN KEY ("title_id") REFERENCES "titles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "entries_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "bank_accounts" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_entries" ("id", "title_id", "date_effective", "amount", "payment_method", "bank_account_id", "bank_account_label_snapshot", "interest", "fine", "discount", "note", "status", "created_at", "updated_at")
SELECT "id", "title_id", "date_effective", "amount", "payment_method",
  COALESCE("bank_account_id", (SELECT "id" FROM "bank_accounts" WHERE "name" = 'NAO INFORMADO' LIMIT 1)),
  "bank_account_label_snapshot", "interest", "fine", "discount", "note", "status", "created_at", "updated_at"
FROM "entries";

DROP TABLE "entries";
ALTER TABLE "new_entries" RENAME TO "entries";

PRAGMA foreign_keys=ON;
