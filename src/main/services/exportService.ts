import fs from "node:fs";
import path from "node:path";
import xlsx from "xlsx";
import prisma from "../lib/prisma";
import { computeIsOverdue, computeSaldo, computeTitleStatus, computeTotalLancado, dateOnly } from "../../shared/rules";
import { Entry, EntryStatus, ExportFilters, ExportPreviewItem, ExportResult, TitleStatus } from "../../shared/types";

type PrismaClient = typeof prisma;

export interface ExportService {
  exportToFile(filters: ExportFilters, filePath: string): Promise<ExportResult>;
  getPreview(filters: ExportFilters): Promise<ExportPreviewItem[]>;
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
    bankAccountId: record.bankAccountId ?? "",
    bankAccountLabelSnapshot: record.bankAccountLabelSnapshot,
    note: record.note,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

function normalizeSearch(text: string): string {
  return text.trim().toLowerCase();
}

function toUtcStart(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function toUtcEnd(date: string): Date {
  return new Date(`${date}T23:59:59.999Z`);
}

function buildWhere(filters: ExportFilters) {
  const where: Record<string, unknown> = {};

  if (filters.type) {
    where.type = filters.type;
  }
  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.companyName) {
    where.companyName = filters.companyName.trim();
  }

  const dueDateFilters: Record<string, Date> = {};
  if (filters.dueDateFrom) {
    dueDateFilters.gte = toUtcStart(filters.dueDateFrom);
  }
  if (filters.dueDateTo) {
    dueDateFilters.lte = toUtcEnd(filters.dueDateTo);
  }
  if (Object.keys(dueDateFilters).length > 0) {
    where.dueDate = dueDateFilters;
  }

  const createdDateFilters: Record<string, Date> = {};
  if (filters.createdDateFrom) {
    createdDateFilters.gte = toUtcStart(filters.createdDateFrom);
  }
  if (filters.createdDateTo) {
    createdDateFilters.lte = toUtcEnd(filters.createdDateTo);
  }
  if (Object.keys(createdDateFilters).length > 0) {
    where.createdDate = createdDateFilters;
  }

  const paidOffDateFilters: Record<string, Date> = {};
  if (filters.paidOffDateFrom) {
    paidOffDateFilters.gte = toUtcStart(filters.paidOffDateFrom);
  }
  if (filters.paidOffDateTo) {
    paidOffDateFilters.lte = toUtcEnd(filters.paidOffDateTo);
  }
  if (Object.keys(paidOffDateFilters).length > 0) {
    where.paidOffDate = paidOffDateFilters;
  }

  return where;
}

function computeTitlesFromRecords(
  records: Array<{
    id: string;
    type: string;
    companyName: string | null;
    personName: string;
    personDoc: string;
    history: string;
    createdDate: Date | null;
    dueDate: Date;
    amountOriginal: number;
    status: string;
    paidOffDate: Date | null;
    origin: string;
    entries: Array<{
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
    }>;
  }>,
  filters: ExportFilters
): ExportPreviewItem[] {
  const today = new Date();

  let computed: ExportPreviewItem[] = records.map((title) => {
    const entries = title.entries.map(toEntryForRules);
    const totalLancado = computeTotalLancado(entries);
    const saldo = computeSaldo(title.amountOriginal, totalLancado);
    const status = computeTitleStatus(title.status as TitleStatus, saldo, totalLancado);
    const isOverdue = computeIsOverdue(title.dueDate.toISOString(), status, today);

    return {
      id: title.id,
      type: title.type as ExportPreviewItem["type"],
      companyName: title.companyName ?? "",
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
      paidOffDate: title.paidOffDate ? dateOnly(title.paidOffDate) : "",
      origin: title.origin as ExportPreviewItem["origin"],
      entriesCount: title.entries.length
    };
  });

  if (filters.overdueOnly) {
    computed = computed.filter((item) => item.isOverdue);
  }

  if (filters.searchText) {
    const search = normalizeSearch(filters.searchText);
    computed = computed.filter((item) => {
      const haystack = `${item.personName} ${item.personDoc} ${item.history} ${item.companyName}`.toLowerCase();
      return haystack.includes(search);
    });
  }

  computed.sort((a, b) => {
    if (a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    return a.personName.localeCompare(b.personName);
  });

  return computed;
}

export class PrismaExportService implements ExportService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async exportToFile(filters: ExportFilters, filePath: string): Promise<ExportResult> {
    const where = buildWhere(filters);

    const titles = await this.prisma.title.findMany({
      where,
      include: {
        entries: true
      }
    });

    const computed = computeTitlesFromRecords(titles, filters);

    const titleRows = computed.map((item) => ({
      Id: item.id,
      Tipo: item.type,
      Coligada: item.companyName,
      Nome: item.personName,
      "CNPJ/CPF": item.personDoc,
      Historico: item.history,
      "Data Criacao": item.createdDate,
      "Data Vencimento": item.dueDate,
      "Valor Original": item.amountOriginal,
      "Total Lancado": item.totalLancado,
      Saldo: item.saldo,
      Status: item.status,
      "Data Quitação": item.paidOffDate,
      Atrasado: item.isOverdue ? "Sim" : "Nao",
      Origem: item.origin
    }));

    const titleSheet = xlsx.utils.json_to_sheet(titleRows, {
      header: [
        "Id",
        "Tipo",
        "Coligada",
        "Nome",
        "CNPJ/CPF",
        "Historico",
        "Data Criacao",
        "Data Vencimento",
        "Valor Original",
        "Total Lancado",
        "Saldo",
        "Status",
        "Data Quitação",
        "Atrasado",
        "Origem"
      ]
    });

    const includedIds = new Set(computed.map((item) => item.id));
    const entryRows: Array<Record<string, unknown>> = [];
    for (const title of titles) {
      if (!includedIds.has(title.id)) {
        continue;
      }
      for (const entry of title.entries) {
        const effectiveAmount = entry.amount + entry.interest + entry.fine - entry.discount;
        entryRows.push({
          TituloId: title.id,
          TipoTitulo: title.type,
          Nome: title.personName,
          "Data Lancamento": dateOnly(entry.dateEffective),
          Valor: entry.amount,
          Juros: entry.interest,
          Multa: entry.fine,
          Desconto: entry.discount,
          "Valor Efetivo": effectiveAmount,
          Metodo: entry.paymentMethod,
          Conta: entry.bankAccountLabelSnapshot ?? "NAO INFORMADO",
          Observacao: entry.note ?? "",
          Status: entry.status,
          "Criado Em": entry.createdAt.toISOString()
        });
      }
    }

    const entrySheet = xlsx.utils.json_to_sheet(entryRows, {
      header: [
        "TituloId",
        "TipoTitulo",
        "Nome",
        "Data Lancamento",
        "Valor",
        "Juros",
        "Multa",
        "Desconto",
        "Valor Efetivo",
        "Metodo",
        "Conta",
        "Observacao",
        "Status",
        "Criado Em"
      ]
    });

    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, titleSheet, "Titulos");
    xlsx.utils.book_append_sheet(workbook, entrySheet, "Lancamentos");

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

  async getPreview(filters: ExportFilters): Promise<ExportPreviewItem[]> {
    const where = buildWhere(filters);
    const titles = await this.prisma.title.findMany({
      where,
      include: {
        entries: true
      }
    });

    return computeTitlesFromRecords(titles, filters);
  }
}
