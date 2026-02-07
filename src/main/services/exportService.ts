import fs from "node:fs";
import path from "node:path";
import xlsx from "xlsx";
import prisma from "../lib/prisma";
import { computeIsOverdue, computeSaldo, computeTitleStatus, computeTotalLancado, dateOnly } from "../../shared/rules";
import { Entry, EntryStatus, ExportFilters, ExportResult, TitleStatus } from "../../shared/types";

type PrismaClient = typeof prisma;

export interface ExportService {
  exportToFile(filters: ExportFilters, filePath: string): Promise<ExportResult>;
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
  bankAccountId: string | null;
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

function normalizeSearch(text: string): string {
  return text.trim().toLowerCase();
}

function buildWhere(filters: ExportFilters) {
  const where: Record<string, unknown> = {};

  if (filters.type) {
    where.type = filters.type;
  }
  if (filters.status) {
    where.status = filters.status;
  }

  const dueDateFilters: Record<string, Date> = {};
  if (filters.dueDateFrom) {
    dueDateFilters.gte = new Date(`${filters.dueDateFrom}T00:00:00`);
  }
  if (filters.dueDateTo) {
    dueDateFilters.lte = new Date(`${filters.dueDateTo}T23:59:59`);
  }
  if (Object.keys(dueDateFilters).length > 0) {
    where.dueDate = dueDateFilters;
  }

  return where;
}

export class PrismaExportService implements ExportService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async exportToFile(filters: ExportFilters, filePath: string): Promise<ExportResult> {
    const where = buildWhere(filters);
    const today = new Date();

    const titles = await this.prisma.title.findMany({
      where,
      include: {
        entries: true
      }
    });

    let computed = titles.map((title) => {
      const entries = title.entries.map(toEntryForRules);
      const totalLancado = computeTotalLancado(entries);
      const saldo = computeSaldo(title.amountOriginal, totalLancado);
      const status = computeTitleStatus(title.status as TitleStatus, saldo, totalLancado);
      const isOverdue = computeIsOverdue(title.dueDate.toISOString(), status, today);
      return {
        id: title.id,
        type: title.type,
        personName: title.personName,
        personDoc: title.personDoc,
        history: title.history,
        createdDate: title.createdDate ? dateOnly(title.createdDate) : "",
        dueDate: dateOnly(title.dueDate),
        amountOriginal: title.amountOriginal,
        status,
        isOverdue,
        totalLancado,
        saldo,
        paidOffDate: title.paidOffDate ? dateOnly(title.paidOffDate) : ""
      };
    });

    if (filters.overdueOnly) {
      computed = computed.filter((item) => item.isOverdue);
    }

    if (filters.searchText) {
      const search = normalizeSearch(filters.searchText);
      computed = computed.filter((item) => {
        const haystack = `${item.personName} ${item.personDoc} ${item.history}`.toLowerCase();
        return haystack.includes(search);
      });
    }

    computed.sort((a, b) => {
      if (a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      return a.personName.localeCompare(b.personName);
    });

    const rows = computed.map((item) => ({
      Tipo: item.type,
      Nome: item.personName,
      "CNPJ/CPF": item.personDoc,
      Historico: item.history,
      "Data Criacao": item.createdDate,
      "Data Vencimento": item.dueDate,
      "Valor Original": item.amountOriginal,
      Status: item.status,
      Atrasado: item.isOverdue ? "Sim" : "Nao",
      "Total Lancado": item.totalLancado,
      Saldo: item.saldo,
      "Data Quitação": item.paidOffDate
    }));

    const sheet = xlsx.utils.json_to_sheet(rows, {
      header: [
        "Tipo",
        "Nome",
        "CNPJ/CPF",
        "Historico",
        "Data Criacao",
        "Data Vencimento",
        "Valor Original",
        "Status",
        "Atrasado",
        "Total Lancado",
        "Saldo",
        "Data Quitação"
      ]
    });

    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, sheet, "Titulos");

    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    xlsx.writeFile(workbook, filePath);

    await this.prisma.auditLog.create({
      data: {
        entityType: "IMPORT",
        entityId: null,
        eventType: "EXPORT_EXECUTED",
        afterJson: JSON.stringify({ filters, filePath })
      }
    });

    return { filePath };
  }
}
