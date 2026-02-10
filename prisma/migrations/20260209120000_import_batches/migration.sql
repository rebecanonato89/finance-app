PRAGMA foreign_keys=OFF;

-- CreateTable
CREATE TABLE "import_batches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "file_name" TEXT NOT NULL,
    "note" TEXT,
    "stats_created" INTEGER NOT NULL DEFAULT 0,
    "stats_updated" INTEGER NOT NULL DEFAULT 0,
    "stats_skipped" INTEGER NOT NULL DEFAULT 0
);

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
    "import_batch_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "titles_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "titles_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

INSERT INTO "new_titles" ("id", "type", "company_name", "person_name", "person_doc", "history", "created_date", "due_date", "amount_original", "status", "paid_off_date", "origin", "dedupe_key", "vendor_id", "created_at", "updated_at")
SELECT "id", "type", "company_name", "person_name", "person_doc", "history", "created_date", "due_date", "amount_original", "status", "paid_off_date", "origin", "dedupe_key", "vendor_id", "created_at", "updated_at"
FROM "titles";

DROP TABLE "titles";
ALTER TABLE "new_titles" RENAME TO "titles";

CREATE UNIQUE INDEX "titles_dedupe_key_key" ON "titles"("dedupe_key");

PRAGMA foreign_keys=ON;
