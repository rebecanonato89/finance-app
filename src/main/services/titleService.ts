import prisma from "../lib/prisma";
import { randomUUID } from "node:crypto";
import {
  dateOnly,
  computeIsOverdue,
  computeSaldo,
  computeTitleStatus,
  computeTotalLancado
} from "../../shared/rules";
import {
  CreateTitleDto,
  Entry,
  EntryStatus,
  Title,
  TitleFilter,
  TitleOrigin,
  TitleStatus,
  TitleType,
  DashboardSummary,
  DashboardSummaryFilter
} from "../../shared/types";

type PrismaClient = typeof prisma;

export interface TitleService {
  create(dto: CreateTitleDto): Promise<Title>;
  list(filter?: TitleFilter): Promise<Title[]>;
  getById(id: string): Promise<Title | null>;
  cancel(id: string): Promise<Title | null>;
  getDashboardSummary(filter?: DashboardSummaryFilter): Promise<DashboardSummary>;
  listCompanies(): Promise<string[]>;
}

let overdueSampleLogged = false;

function logOverdueSample(today: Date) {
  if (overdueSampleLogged) {
    return;
  }
  const sample = computeIsOverdue("2025-06-05", TitleStatus.ABERTO, today);
  console.log("[Rules] overdue sample 2025-06-05 =>", sample);
  overdueSampleLogged = true;
}

function toTitle(record: {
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
  dedupeKey: string;
  vendorId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): Omit<Title, "totalLancado" | "paidAmount" | "saldo" | "isOverdue"> {
  return {
    id: record.id,
    type: record.type as Title["type"],
    companyName: record.companyName,
    personName: record.personName,
    personDoc: record.personDoc,
    history: record.history,
    createdDate: record.createdDate ? record.createdDate.toISOString() : null,
    dueDate: record.dueDate.toISOString(),
    amountOriginal: record.amountOriginal,
    status: record.status as Title["status"],
    paidOffDate: record.paidOffDate ? record.paidOffDate.toISOString() : null,
    origin: record.origin as TitleOrigin,
    dedupeKey: record.dedupeKey,
    vendorId: record.vendorId,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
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

function enrichTitle(
  base: Omit<Title, "totalLancado" | "paidAmount" | "saldo" | "isOverdue">,
  entries: Entry[],
  today: Date
): Title {
  const totalLancado = computeTotalLancado(entries);
  const paidAmount = Math.max(0, totalLancado);
  const saldo = computeSaldo(base.amountOriginal, totalLancado);
  const status = computeTitleStatus(base.status, saldo, totalLancado);
  const isOverdue = computeIsOverdue(base.dueDate, status, today);

  return {
    ...base,
    status,
    totalLancado,
    paidAmount,
    saldo,
    isOverdue
  };
}

function normalizeCompanyFilter(companyName?: string | null): string | undefined {
  if (!companyName) {
    return undefined;
  }
  const trimmed = companyName.trim();
  return trimmed ? trimmed : undefined;
}

function computeDashboardSummary(titles: Title[]): DashboardSummary {
  let recebidoQuitado = 0;
  let pagoQuitado = 0;
  let aReceberAberto = 0;
  let aPagarAberto = 0;
  let atrasadoPagar = 0;
  let atrasadoReceber = 0;

  for (const title of titles) {
    const isOpen = title.status === TitleStatus.ABERTO || title.status === TitleStatus.PARCIAL;
    const isQuitado = title.status === TitleStatus.QUITADO;

    if (isQuitado) {
      if (title.type === TitleType.RECEBER) {
        recebidoQuitado += title.totalLancado;
      } else {
        pagoQuitado += title.totalLancado;
      }
    }

    if (isOpen) {
      if (title.type === TitleType.RECEBER) {
        aReceberAberto += title.saldo;
      } else {
        aPagarAberto += title.saldo;
      }

      if (title.isOverdue) {
        if (title.type === TitleType.RECEBER) {
          atrasadoReceber += title.saldo;
        } else {
          atrasadoPagar += title.saldo;
        }
      }
    }
  }

  return {
    saldoEmConta: recebidoQuitado - pagoQuitado,
    recebidoQuitado,
    pagoQuitado,
    aReceberAberto,
    aPagarAberto,
    atrasadoPagar,
    atrasadoReceber
  };
}

export class PrismaTitleService implements TitleService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  private validate(dto: CreateTitleDto) {
    if (!dto.personName?.trim()) {
      throw new Error("Nome e obrigatorio");
    }
    if (!dto.personDoc?.trim()) {
      throw new Error("Documento e obrigatorio");
    }
    if (!dto.history?.trim()) {
      throw new Error("Historico e obrigatorio");
    }
    if (!dto.dueDate) {
      throw new Error("Vencimento e obrigatorio");
    }
    if (!Number.isFinite(dto.amountOriginal) || dto.amountOriginal <= 0) {
      throw new Error("Valor original invalido");
    }
  }

  async create(dto: CreateTitleDto): Promise<Title> {
    const today = new Date();
    logOverdueSample(today);
    this.validate(dto);
    const record = await this.prisma.title.create({
      data: {
        type: dto.type,
        companyName: dto.companyName ?? null,
        personName: dto.personName,
        personDoc: dto.personDoc,
        history: dto.history,
        createdDate: dto.createdDate ? new Date(dto.createdDate) : null,
        dueDate: new Date(dto.dueDate),
        amountOriginal: dto.amountOriginal,
        status: TitleStatus.ABERTO,
        paidOffDate: dto.paidOffDate ? new Date(dto.paidOffDate) : null,
        origin: dto.origin ?? ("MANUAL" as TitleOrigin),
        dedupeKey: dto.dedupeKey ?? randomUUID(),
        vendorId: dto.vendorId ?? null
      }
    });

    return enrichTitle(toTitle(record), [], today);
  }

  async list(filter?: TitleFilter): Promise<Title[]> {
    const today = new Date();
    logOverdueSample(today);
    const companyName = normalizeCompanyFilter(filter?.companyName);
    const type = filter?.type ?? undefined;
    const status = filter?.status ?? undefined;
    const records = await this.prisma.title.findMany({
      where: {
        type,
        status,
        companyName
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    const titleIds = records.map((record) => record.id);
    if (titleIds.length === 0) {
      return [];
    }

    const entryRecords = await this.prisma.entry.findMany({
      where: { titleId: { in: titleIds } }
    });

    const entriesByTitle = new Map<string, Entry[]>();
    for (const entry of entryRecords) {
      const mapped = toEntryForRules(entry);
      const list = entriesByTitle.get(mapped.titleId) ?? [];
      list.push(mapped);
      entriesByTitle.set(mapped.titleId, list);
    }

    return records.map((record) => {
      const base = toTitle(record);
      const entries = entriesByTitle.get(record.id) ?? [];
      return enrichTitle(base, entries, today);
    });
  }

  async getById(id: string): Promise<Title | null> {
    const today = new Date();
    logOverdueSample(today);
    const record = await this.prisma.title.findUnique({ where: { id } });
    if (!record) {
      return null;
    }

    const entryRecords = await this.prisma.entry.findMany({ where: { titleId: id } });
    const entries = entryRecords.map(toEntryForRules);
    return enrichTitle(toTitle(record), entries, today);
  }

  async cancel(id: string): Promise<Title | null> {
    const today = new Date();
    logOverdueSample(today);
    const existing = await this.prisma.title.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }

    const updated = await this.prisma.title.update({
      where: { id },
      data: { status: TitleStatus.CANCELADO, paidOffDate: null }
    });

    const entryRecords = await this.prisma.entry.findMany({ where: { titleId: id } });
    const entries = entryRecords.map(toEntryForRules);
    return enrichTitle(toTitle(updated), entries, today);
  }

  async getDashboardSummary(filter?: DashboardSummaryFilter): Promise<DashboardSummary> {
    const titles = await this.list({ companyName: normalizeCompanyFilter(filter?.companyName) });
    return computeDashboardSummary(titles);
  }

  async listCompanies(): Promise<string[]> {
    const records = await this.prisma.title.findMany({
      where: { companyName: { not: null } },
      select: { companyName: true },
      distinct: ["companyName"],
      orderBy: { companyName: "asc" }
    });

    const unique = new Set<string>();
    for (const record of records) {
      const name = (record.companyName ?? "").trim();
      if (name) {
        unique.add(name);
      }
    }
    return Array.from(unique);
  }
}
