import prisma from "../lib/prisma";
import { computeEntryTotal, computeSaldo, computeTitleStatus, computeTotalLancado } from "../../shared/rules";
import {
  CreateEntryDto,
  Entry,
  EntryStatus,
  StatementEntry,
  TitleStatus,
  TitleType
} from "../../shared/types";

type PrismaClient = typeof prisma;

export interface EntryService {
  create(dto: CreateEntryDto): Promise<Entry>;
  listByTitle(titleId: string): Promise<Entry[]>;
  listRecent(days: number): Promise<StatementEntry[]>;
  getById(id: string): Promise<Entry | null>;
  cancel(id: string, reason?: string): Promise<Entry | null>;
}

function toEntry(record: {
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
    status: record.status as Entry["status"],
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

export class PrismaEntryService implements EntryService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  private validate(dto: CreateEntryDto) {
    if (!dto.dateEffective) {
      throw new Error("Data de efetivacao e obrigatoria");
    }
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new Error("Valor invalido");
    }
    if (!dto.bankAccountId) {
      throw new Error("Conta bancaria obrigatoria");
    }
    if ((dto.interest ?? 0) < 0 || (dto.fine ?? 0) < 0 || (dto.discount ?? 0) < 0) {
      throw new Error("Juros/multa/desconto invalidos");
    }
  }

  private async recomputeTitle(titleId: string) {
    const title = await this.prisma.title.findUnique({ where: { id: titleId } });
    if (!title) {
      return;
    }

    const activeEntries = await this.prisma.entry.findMany({
      where: { titleId, status: EntryStatus.ATIVO },
      orderBy: [{ dateEffective: "asc" }, { createdAt: "asc" }]
    });

    const totalLancado = computeTotalLancado(
      activeEntries.map((entry) => ({
        id: entry.id,
        titleId: entry.titleId,
        dateEffective: entry.dateEffective.toISOString(),
        amount: entry.amount,
        paymentMethod: entry.paymentMethod as Entry["paymentMethod"],
        status: entry.status as Entry["status"],
        interest: entry.interest,
        fine: entry.fine,
        discount: entry.discount,
        bankAccountId: entry.bankAccountId,
        bankAccountLabelSnapshot: entry.bankAccountLabelSnapshot,
        note: entry.note,
        createdAt: entry.createdAt.toISOString(),
        updatedAt: entry.updatedAt.toISOString()
      }))
    );
    const saldo = computeSaldo(title.amountOriginal, totalLancado);
    const nextStatus = computeTitleStatus(title.status as TitleStatus, saldo, totalLancado);

    let paidOffDate: Date | null = null;
    if (nextStatus === TitleStatus.QUITADO && activeEntries.length > 0) {
      const lastEntry = activeEntries[activeEntries.length - 1];
      paidOffDate = lastEntry.dateEffective;
    }

    if (nextStatus !== TitleStatus.QUITADO) {
      paidOffDate = null;
    }

    await this.prisma.title.update({
      where: { id: titleId },
      data: {
        status: nextStatus,
        paidOffDate
      }
    });
  }

  async create(dto: CreateEntryDto): Promise<Entry> {
    this.validate(dto);
    const title = await this.prisma.title.findUnique({ where: { id: dto.titleId } });
    if (!title) {
      throw new Error("Title not found");
    }
    if (title.status === TitleStatus.CANCELADO) {
      throw new Error("Title is canceled");
    }

    const record = await this.prisma.entry.create({
      data: {
        titleId: dto.titleId,
        dateEffective: new Date(dto.dateEffective),
        amount: dto.amount,
        paymentMethod: dto.paymentMethod,
        status: EntryStatus.ATIVO,
        bankAccountId: dto.bankAccountId,
        interest: dto.interest ?? 0,
        fine: dto.fine ?? 0,
        discount: dto.discount ?? 0,
        bankAccountLabelSnapshot: dto.bankAccountLabelSnapshot ?? null,
        note: dto.note ?? null
      }
    });
    await this.recomputeTitle(dto.titleId);
    return toEntry(record);
  }

  async listByTitle(titleId: string): Promise<Entry[]> {
    const records = await this.prisma.entry.findMany({
      where: { titleId },
      orderBy: { createdAt: "desc" }
    });

    return records.map(toEntry);
  }

  async listRecent(days: number): Promise<StatementEntry[]> {
    const safeDays = Number.isFinite(days) && days > 0 ? Math.floor(days) : 30;
    const since = new Date();
    since.setDate(since.getDate() - safeDays);

    const records = await this.prisma.entry.findMany({
      where: {
        status: EntryStatus.ATIVO,
        dateEffective: { gte: since }
      },
      include: {
        title: {
          select: { type: true, personName: true, history: true }
        }
      },
      orderBy: [{ dateEffective: "desc" }, { createdAt: "desc" }]
    });

    return records.map((record) => {
      const entry: Entry = {
        id: record.id,
        titleId: record.titleId,
        dateEffective: record.dateEffective.toISOString(),
        amount: record.amount,
        paymentMethod: record.paymentMethod as Entry["paymentMethod"],
        status: record.status as Entry["status"],
        interest: record.interest,
        fine: record.fine,
        discount: record.discount,
        bankAccountId: record.bankAccountId,
        bankAccountLabelSnapshot: record.bankAccountLabelSnapshot,
        note: record.note,
        createdAt: record.createdAt.toISOString(),
        updatedAt: record.updatedAt.toISOString()
      };
      return {
        id: record.id,
        titleId: record.titleId,
        type: record.title.type as TitleType,
        personName: record.title.personName,
        history: record.title.history,
        dateEffective: record.dateEffective.toISOString(),
        amount: record.amount,
        interest: record.interest,
        fine: record.fine,
        discount: record.discount,
        total: computeEntryTotal(entry),
        paymentMethod: record.paymentMethod as StatementEntry["paymentMethod"],
        status: record.status as StatementEntry["status"],
        bankAccountLabelSnapshot: record.bankAccountLabelSnapshot,
        note: record.note,
        createdAt: record.createdAt.toISOString()
      };
    });
  }

  async getById(id: string): Promise<Entry | null> {
    const record = await this.prisma.entry.findUnique({ where: { id } });
    return record ? toEntry(record) : null;
  }

  async cancel(id: string, reason?: string): Promise<Entry | null> {
    const existing = await this.prisma.entry.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }

    const updated = await this.prisma.entry.update({
      where: { id },
      data: {
        status: EntryStatus.CANCELADO,
        note: reason ? reason.trim() : existing.note
      }
    });
    await this.recomputeTitle(updated.titleId);
    return toEntry(updated);
  }
}
