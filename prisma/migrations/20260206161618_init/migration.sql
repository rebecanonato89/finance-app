-- CreateTable
CREATE TABLE "titles" (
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
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title_id" TEXT NOT NULL,
    "date_effective" DATETIME NOT NULL,
    "amount" REAL NOT NULL,
    "payment_method" TEXT NOT NULL,
    "bank_account_id" TEXT,
    "bank_account_label_snapshot" TEXT,
    "interest" REAL NOT NULL DEFAULT 0,
    "fine" REAL NOT NULL DEFAULT 0,
    "discount" REAL NOT NULL DEFAULT 0,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ATIVO',
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "entries_title_id_fkey" FOREIGN KEY ("title_id") REFERENCES "titles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "entries_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "bank_accounts" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "bank_accounts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "event_type" TEXT NOT NULL,
    "before_json" TEXT,
    "after_json" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "titles_dedupe_key_key" ON "titles"("dedupe_key");
