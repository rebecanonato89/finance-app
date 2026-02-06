-- SQLite schema (financeiro local)
-- Obs: "ATRASADO" é derivado e NÃO é gravado; calcule via query (due_date < date('now') e status in ABERTO|PARCIAL).

PRAGMA foreign_keys = ON;

-- =========================
-- Bank Accounts
-- =========================
CREATE TABLE IF NOT EXISTS bank_accounts (
  id                  TEXT PRIMARY KEY,
  name                TEXT NOT NULL,                 -- label cadastrado (ex: "Itaú 1234-5 / 67890-1")
  is_active           INTEGER NOT NULL DEFAULT 1,    -- 1=true, 0=false
  created_at          TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bank_accounts_active
  ON bank_accounts(is_active);

-- =========================
-- Titles
-- =========================
CREATE TABLE IF NOT EXISTS titles (
  id                  TEXT PRIMARY KEY,
  type                TEXT NOT NULL CHECK (type IN ('PAGAR','RECEBER')),

  company_name        TEXT,                          -- "Nome nossa empresa"
  person_name         TEXT NOT NULL,                 -- "Nome"
  person_doc          TEXT NOT NULL,                 -- "CNPJ/CPF" (normalizado: só dígitos)
  history             TEXT NOT NULL,                 -- "Histórico"

  created_date        TEXT,                          -- YYYY-MM-DD (pode vir do excel)
  due_date            TEXT NOT NULL,                 -- YYYY-MM-DD
  amount_original     REAL NOT NULL CHECK (amount_original >= 0),

  status              TEXT NOT NULL CHECK (status IN ('ABERTO','PARCIAL','QUITADO','CANCELADO')),
  paid_off_date       TEXT,                          -- YYYY-MM-DD (opcional: data do último lançamento que quitou)
  origin              TEXT NOT NULL CHECK (origin IN ('IMPORT','MANUAL')),

  dedupe_key          TEXT NOT NULL UNIQUE,          -- doc|nome|historico|vencimento|valor (normalizado)
  created_at          TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_titles_type
  ON titles(type);

CREATE INDEX IF NOT EXISTS idx_titles_status
  ON titles(status);

CREATE INDEX IF NOT EXISTS idx_titles_due_date
  ON titles(due_date);

CREATE INDEX IF NOT EXISTS idx_titles_person_doc
  ON titles(person_doc);

-- =========================
-- Entries (payments/receipts)
-- =========================
CREATE TABLE IF NOT EXISTS entries (
  id                          TEXT PRIMARY KEY,
  title_id                    TEXT NOT NULL,

  date_effective              TEXT NOT NULL,         -- YYYY-MM-DD (data da efetivação)
  amount                      REAL NOT NULL CHECK (amount >= 0),

  payment_method              TEXT NOT NULL CHECK (
                                payment_method IN (
                                  'Boleto','Pix','Transação Online','Cheque','Cartão','Dinheiro','Transferência/Depósito'
                                )
                              ),

  bank_account_id             TEXT,                  -- FK opcional (quando casar com cadastro)
  bank_account_label_snapshot TEXT,                  -- texto congelado no lançamento (quando seleciona/casa)

  interest                    REAL NOT NULL DEFAULT 0 CHECK (interest >= 0),
  fine                        REAL NOT NULL DEFAULT 0 CHECK (fine >= 0),
  discount                    REAL NOT NULL DEFAULT 0 CHECK (discount >= 0),

  note                        TEXT,
  status                      TEXT NOT NULL DEFAULT 'ATIVO' CHECK (status IN ('ATIVO','CANCELADO')),

  created_at                  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at                  TEXT NOT NULL DEFAULT (datetime('now')),

  CONSTRAINT fk_entries_title
    FOREIGN KEY (title_id) REFERENCES titles(id) ON DELETE RESTRICT ON UPDATE CASCADE,

  CONSTRAINT fk_entries_bank_account
    FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(id) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_entries_title_id
  ON entries(title_id);

CREATE INDEX IF NOT EXISTS idx_entries_title_status
  ON entries(title_id, status);

CREATE INDEX IF NOT EXISTS idx_entries_date_effective
  ON entries(date_effective);

-- =========================
-- Audit log (immutable)
-- =========================
CREATE TABLE IF NOT EXISTS audit_log (
  id                  TEXT PRIMARY KEY,
  entity_type         TEXT NOT NULL CHECK (entity_type IN ('TITLE','ENTRY','IMPORT','BANK_ACCOUNT')),
  entity_id           TEXT,                          -- pode ser NULL para eventos globais do import
  event_type          TEXT NOT NULL,                 -- string livre controlada pelo app
  before_json         TEXT,                          -- JSON string
  after_json          TEXT,                          -- JSON string
  created_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_entity
  ON audit_log(entity_type, entity_id);

CREATE INDEX IF NOT EXISTS idx_audit_created_at
  ON audit_log(created_at);

-- =========================
-- Helpful VIEW: title totals (computed)
-- =========================
CREATE VIEW IF NOT EXISTS v_title_totals AS
SELECT
  t.id AS title_id,
  COALESCE(SUM(
    CASE WHEN e.status = 'ATIVO'
      THEN (e.amount + e.interest + e.fine - e.discount)
      ELSE 0
    END
  ), 0) AS total_lancado
FROM titles t
LEFT JOIN entries e ON e.title_id = t.id
GROUP BY t.id;

-- Helpful VIEW: title balance & overdue (computed)
CREATE VIEW IF NOT EXISTS v_title_balance AS
SELECT
  t.*,
  vt.total_lancado,
  (t.amount_original - vt.total_lancado) AS saldo,
  CASE
    WHEN t.status IN ('ABERTO','PARCIAL') AND date(t.due_date) < date('now') THEN 1
    ELSE 0
  END AS is_overdue
FROM titles t
JOIN v_title_totals vt ON vt.title_id = t.id;
