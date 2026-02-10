import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import xlsx from "xlsx";
import prisma from "../lib/prisma";
import {
  buildDedupeKey,
  normalizeAmount,
  normalizeDate,
  normalizeDoc,
  normalizeHistory,
  normalizeName
} from "../../shared/importUtils";
import { computeSaldo, computeTitleStatus, computeTotalLancado } from "../../shared/rules";
import {
  Entry,
  EntryStatus,
  ImportReport,
  PaymentMethod,
  TitleType,
  TitleStatus
} from "../../shared/types";

type PrismaClient = typeof prisma;

const REQUIRED_HEADERS = [
  "Imagem - Natureza",
  "Coligada do Cli/For",
  "Data da emissão",
  "CNPJ/CPF",
  "Nome",
  "Histórico",
  "Data de Vencimento",
  "Valor Original",
  "Data de Baixa",
  "Original Baixado"
];

const SPACE_REGEX = /\s+/g;

export interface ImportService {
  importFile(filePath: string): Promise<ImportReport>;
}

function buildColumnMap(headerRow: unknown[]): Map<string, number> {
  const map = new Map<string, number>();
  headerRow.forEach((cell, index) => {
    const header = String(cell ?? "").trim();
    if (!header) {
      return;
    }
    if (REQUIRED_HEADERS.includes(header)) {
      map.set(header, index);
    }
  });

  return map;
}

function getCell(row: unknown[], index: number | undefined): unknown {
  if (index === undefined) {
    return null;
  }
  return row[index];
}

function cleanText(value: unknown): string {
  return String(value ?? "").trim().replace(SPACE_REGEX, " ");
}

function hasValue(value: unknown): boolean {
  if (value instanceof Date) {
    return !Number.isNaN(value.getTime());
  }
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  return String(value ?? "").trim() !== "";
}

function normalizeTitleType(value: unknown): TitleType | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value === 1) {
      return TitleType.RECEBER;
    }
    if (value === 2) {
      return TitleType.PAGAR;
    }
    return null;
  }

  const text = cleanText(value);
  if (!text) {
    return null;
  }

  const numeric = Number(text);
  if (Number.isFinite(numeric)) {
    if (numeric === 1) {
      return TitleType.RECEBER;
    }
    if (numeric === 2) {
      return TitleType.PAGAR;
    }
  }

  return null;
}

async function findOrCreateImportBankAccount(tx: Pick<PrismaClient, "bankAccount">) {
  const existing = await tx.bankAccount.findFirst({ where: { name: "IMPORT" } });
  if (existing) {
    return existing;
  }
  return tx.bankAccount.create({
    data: {
      name: "IMPORT",
      isActive: true
    }
  });
}

function toEntryForRules(record: {
  id: string;
  titleId: string;
  dateEffective: Date;
  amount: number;
  paymentMethod: string;
  status: string;
  interest: number;
  fine: number;
  discount: number;
  bankAccountId: string;
  bankAccountLabelSnapshot: string | null;
  note: string | null;
  createdAt: Date;
  updatedAt: Date;
}): Entry {
  return {
    id: record.id,
    titleId: record.titleId,
    dateEffective: record.dateEffective.toISOString(),
    amount: record.amount,
    paymentMethod: record.paymentMethod as Entry["paymentMethod"],
    status: record.status as EntryStatus,
    interest: record.interest,
    fine: record.fine,
    discount: record.discount,
    bankAccountId: record.bankAccountId,
    bankAccountLabelSnapshot: record.bankAccountLabelSnapshot,
    note: record.note,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

export class PrismaImportService implements ImportService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  private async ensureDefaultBankAccount(tx: Pick<PrismaClient, "bankAccount">) {
    const existing = await tx.bankAccount.findFirst({ where: { name: "NAO INFORMADO" } });
    if (existing) {
      return existing;
    }
    return tx.bankAccount.create({
      data: {
        name: "NAO INFORMADO",
        isActive: true
      }
    });
  }

  async importFile(filePath: string): Promise<ImportReport> {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Arquivo não encontrado: ${filePath}`);
    }

    const batchId = randomUUID();
    const fileName = path.basename(filePath);
    await this.prisma.$executeRaw`
      INSERT INTO import_batches (id, file_name, stats_created, stats_updated, stats_skipped)
      VALUES (${batchId}, ${fileName}, 0, 0, 0)
    `;

    const workbook = xlsx.readFile(filePath, { cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return {
        created: 0,
        updated: 0,
        skipped: 0,
        blockedFields: [],
        errors: []
      };
    }

    const sheet = workbook.Sheets[sheetName];
    const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false }) as unknown[][];
    if (rows.length <= 1) {
      return {
        created: 0,
        updated: 0,
        skipped: 0,
        blockedFields: [],
        errors: []
      };
    }

    const headerRow = rows[0];
    const columnMap = buildColumnMap(headerRow);
    const report: ImportReport = {
      created: 0,
      updated: 0,
      skipped: 0,
      blockedFields: [],
      errors: []
    };

    const missingHeaders = REQUIRED_HEADERS.filter((header) => !columnMap.has(header));
    const formatError =
      missingHeaders.length > 0
        ? `Formato inválido. Faltam: ${missingHeaders.join(", ")}. Use o modelo oficial com colunas: Imagem - Natureza, Coligada do Cli/For, Data da emissão, CNPJ/CPF, Nome, Histórico, Data de Vencimento, Valor Original, Data de Baixa, Original Baixado`
        : null;
    if (formatError) {
      report.globalError = formatError;
    }

    try {
      if (!formatError) {
        await this.prisma.$transaction(async (tx) => {
          const defaultBank = await this.ensureDefaultBankAccount(tx);
          const importBank = await findOrCreateImportBankAccount(tx);
          for (let index = 1; index < rows.length; index += 1) {
            const row = rows[index];
            const rowNumber = index + 1;

            if (row.every((cell) => String(cell ?? "").trim() === "")) {
              continue;
            }

            try {
              const companyNameRaw = getCell(row, columnMap.get("Coligada do Cli/For"));
              const typeRaw = getCell(row, columnMap.get("Imagem - Natureza"));
              const personDocRaw = getCell(row, columnMap.get("CNPJ/CPF"));
              const personNameRaw = getCell(row, columnMap.get("Nome"));
              const historyRaw = getCell(row, columnMap.get("Histórico"));
              const createdDateRaw = getCell(row, columnMap.get("Data da emissão"));
              const dueDateRaw = getCell(row, columnMap.get("Data de Vencimento"));
              const amountRaw = getCell(row, columnMap.get("Valor Original"));
              const paymentDateRaw = getCell(row, columnMap.get("Data de Baixa"));
              const paidAmountRaw = getCell(row, columnMap.get("Original Baixado"));

              const type = normalizeTitleType(typeRaw);
              const personDoc = normalizeDoc(personDocRaw);
              const personNameClean = cleanText(personNameRaw);
              const personNameNormalized = normalizeName(personNameRaw);
              const historyClean = normalizeHistory(historyRaw);
              const dueDate = normalizeDate(dueDateRaw);
              const createdDate = normalizeDate(createdDateRaw);
              const amountOriginal = normalizeAmount(amountRaw);
              const paymentDate = normalizeDate(paymentDateRaw);
              const paidAmount = normalizeAmount(paidAmountRaw);
              const companyName = cleanText(companyNameRaw);
              const companyNameKey = companyName || "SEM_COLIGADA";

              const fields: string[] = [];
              const hasTypeValue = hasValue(typeRaw);
              if (hasTypeValue && !type) {
                report.errors.push({
                  row: rowNumber,
                  message: "Tipo inválido, esperado 1 ou 2",
                  fields: ["type"],
                  raw: {
                    type: typeRaw
                  }
                });
                continue;
              }
              if (hasValue(paidAmountRaw) && paidAmount === null) {
                report.errors.push({
                  row: rowNumber,
                  message: "Valor inválido",
                  fields: ["paidAmount"],
                  raw: {
                    paidAmount: paidAmountRaw
                  }
                });
                continue;
              }
              if (!type) {
                fields.push("type");
              }
              if (!companyName) {
                fields.push("companyName");
              }
              if (!personNameClean) {
                fields.push("personName");
              }
              if (!historyClean) {
                fields.push("history");
              }
              if (!dueDate) {
                fields.push("dueDate");
              }
              if (amountOriginal === null) {
                fields.push("amountOriginal");
              }
              if (hasValue(createdDateRaw) && !createdDate) {
                fields.push("createdDate");
              }
              if (hasValue(paymentDateRaw) && !paymentDate) {
                fields.push("paymentDate");
              }
              if (paidAmount && paidAmount > 0 && !paymentDate) {
                fields.push("paymentDate");
              }

              if (fields.length > 0) {
                report.errors.push({
                  row: rowNumber,
                  message: "Campos obrigatorios ausentes ou invalidos",
                  fields,
                  raw: {
                    type: typeRaw,
                    personName: personNameRaw,
                    dueDate: dueDateRaw,
                    amountOriginal: amountRaw,
                    createdDate: createdDateRaw,
                    paymentDate: paymentDateRaw,
                    paidAmount: paidAmountRaw,
                    companyName: companyNameRaw
                  }
                });
                continue;
              }

              const safeDueDate = dueDate as string;
              const safeAmountOriginal = amountOriginal as number;

              const dedupeKey = buildDedupeKey({
                companyName: companyNameKey,
                doc: personDoc,
                name: personNameNormalized,
                history: historyClean,
                dueDate: safeDueDate,
                amount: safeAmountOriginal
              });

              const existing = await tx.title.findUnique({ where: { dedupeKey } });
              if (!existing) {
                const vendor = await tx.vendor.upsert({
                  where: {
                    doc_name: {
                      doc: personDoc,
                      name: personNameClean
                    }
                  },
                  update: {
                    name: personNameClean,
                    doc: personDoc
                  },
                  create: {
                    name: personNameClean,
                    doc: personDoc
                  }
                });

                const createdTitle = await tx.title.create({
                  data: {
                    type: type ?? TitleType.PAGAR,
                    companyName: companyName || null,
                    personName: personNameClean,
                    personDoc,
                    history: historyClean,
                    createdDate: createdDate ? new Date(createdDate) : null,
                    dueDate: new Date(safeDueDate),
                    amountOriginal: safeAmountOriginal,
                    status: TitleStatus.ABERTO,
                    origin: "IMPORT",
                    dedupeKey,
                    vendorId: vendor.id
                  }
                });

                await tx.$executeRaw`
                  UPDATE titles
                  SET import_batch_id = ${batchId}
                  WHERE id = ${createdTitle.id}
                `;

                await tx.auditLog.create({
                  data: {
                    entityType: "TITLE",
                    entityId: createdTitle.id,
                    eventType: "TITLE_CREATED",
                    afterJson: JSON.stringify(createdTitle)
                  }
                });

                if (paymentDate && paidAmount && paidAmount > 0) {
                  const entry = await tx.entry.create({
                    data: {
                      titleId: createdTitle.id,
                      dateEffective: new Date(paymentDate),
                      amount: paidAmount,
                      paymentMethod: PaymentMethod.TRANSFERENCIA_DEPOSITO,
                      status: EntryStatus.ATIVO,
                      bankAccountId: importBank?.id ?? defaultBank.id,
                      bankAccountLabelSnapshot: "IMPORT",
                      note: "IMPORT: baixa automática do Excel",
                      interest: 0,
                      fine: 0,
                      discount: 0
                    }
                  });

                  await tx.auditLog.create({
                    data: {
                      entityType: "ENTRY",
                      entityId: entry.id,
                      eventType: "ENTRY_CREATED",
                      afterJson: JSON.stringify(entry)
                    }
                  });

                  const entries = [toEntryForRules(entry)];
                  const totalLancado = computeTotalLancado(entries);
                  const saldo = computeSaldo(createdTitle.amountOriginal, totalLancado);
                  const nextStatus = computeTitleStatus(TitleStatus.ABERTO, saldo, totalLancado);
                  const paidOffDate = nextStatus === TitleStatus.QUITADO ? entry.dateEffective : null;

                  await tx.title.update({
                    where: { id: createdTitle.id },
                    data: {
                      status: nextStatus,
                      paidOffDate
                    }
                  });
                }

                report.created += 1;
                continue;
              }

              const vendor = await tx.vendor.upsert({
                where: {
                  doc_name: {
                    doc: personDoc,
                    name: personNameClean
                  }
                },
                update: {
                  name: personNameClean,
                  doc: personDoc
                },
                create: {
                  name: personNameClean,
                  doc: personDoc
                }
              });

              const activeEntries = await tx.entry.count({
                where: { titleId: existing.id, status: EntryStatus.ATIVO }
              });
              const entriesCount = await tx.entry.count({
                where: { titleId: existing.id }
              });

              const updateData: Record<string, unknown> = {};
              const blockedFields: string[] = [];

              const allowAll = activeEntries === 0;
              // Only tag reimports for IMPORT titles without entries to avoid touching manual titles.
              const shouldTagBatch = allowAll && entriesCount === 0 && existing.origin === "IMPORT";

              if (companyName) {
                updateData.companyName = companyName;
              }
              if (personNameClean) {
                updateData.personName = personNameClean;
              }
              if (personDoc) {
                updateData.personDoc = personDoc;
              }
              if (historyClean) {
                updateData.history = historyClean;
              }
              updateData.vendorId = vendor.id;

              if (allowAll) {
                if (type) {
                  updateData.type = type;
                }
                if (dueDate) {
                  updateData.dueDate = new Date(dueDate);
                }
                if (amountOriginal !== null) {
                  updateData.amountOriginal = amountOriginal;
                }
                if (createdDate) {
                  updateData.createdDate = new Date(createdDate);
                }
              } else {
                if (type) {
                  blockedFields.push("type");
                }
                if (dueDate) {
                  blockedFields.push("due_date");
                }
                if (amountOriginal !== null) {
                  blockedFields.push("amount_original");
                }
                if (createdDate) {
                  blockedFields.push("created_date");
                }
              }

              if (paymentDate && paidAmount && paidAmount > 0) {
                if (allowAll) {
                  const existingEntry = await tx.entry.findFirst({
                    where: {
                      titleId: existing.id,
                      status: EntryStatus.ATIVO,
                      amount: paidAmount,
                      dateEffective: new Date(paymentDate),
                      note: "IMPORT: baixa automática do Excel"
                    }
                  });

                  if (!existingEntry) {
                    const entry = await tx.entry.create({
                      data: {
                        titleId: existing.id,
                        dateEffective: new Date(paymentDate),
                        amount: paidAmount,
                        paymentMethod: PaymentMethod.TRANSFERENCIA_DEPOSITO,
                        status: EntryStatus.ATIVO,
                        bankAccountId: importBank?.id ?? defaultBank.id,
                        bankAccountLabelSnapshot: "IMPORT",
                        note: "IMPORT: baixa automática do Excel",
                        interest: 0,
                        fine: 0,
                        discount: 0
                      }
                    });

                    await tx.auditLog.create({
                      data: {
                        entityType: "ENTRY",
                        entityId: entry.id,
                        eventType: "ENTRY_CREATED",
                        afterJson: JSON.stringify(entry)
                      }
                    });

                    const entries = [toEntryForRules(entry)];
                    const totalLancado = computeTotalLancado(entries);
                    const baseAmount = amountOriginal ?? existing.amountOriginal;
                    const saldo = computeSaldo(baseAmount, totalLancado);
                    const nextStatus = computeTitleStatus(existing.status as TitleStatus, saldo, totalLancado);
                    const paidOffDate = nextStatus === TitleStatus.QUITADO ? entry.dateEffective : null;

                    updateData.status = nextStatus;
                    updateData.paidOffDate = paidOffDate;
                  }
                } else {
                  blockedFields.push("entry");
                }
              }

              if (blockedFields.length > 0) {
                report.blockedFields.push({ titleId: existing.id, fields: blockedFields });
              }

              const hasUpdates = Object.keys(updateData).length > 0;
              if (!hasUpdates) {
                report.skipped += 1;
                continue;
              }

              const updated = await tx.title.update({
                where: { id: existing.id },
                data: updateData
              });

              if (shouldTagBatch) {
                await tx.$executeRaw`
                  UPDATE titles
                  SET import_batch_id = ${batchId}
                  WHERE id = ${updated.id}
                `;
              }

              await tx.auditLog.create({
                data: {
                  entityType: "TITLE",
                  entityId: updated.id,
                  eventType: "TITLE_UPDATED",
                  beforeJson: JSON.stringify(existing),
                  afterJson: JSON.stringify(updated)
                }
              });

              report.updated += 1;
            } catch (error) {
              report.errors.push({
                row: rowNumber,
                message: error instanceof Error ? error.message : "Erro desconhecido",
                fields: [],
                raw: error instanceof Error ? { error: error.message } : undefined
              });
            }
          }
        });
      }
    } finally {
      await this.prisma.$executeRaw`
        UPDATE import_batches
        SET
          stats_created = ${report.created},
          stats_updated = ${report.updated},
          stats_skipped = ${report.skipped}
        WHERE id = ${batchId}
      `;
    }

    return report;
  }
}
