import prisma from "../lib/prisma";
import { computeEntryTotal } from "../../shared/rules";
import { BankAccount, BankBalance, CreateBankAccountDto, Entry, EntryStatus, TitleType } from "../../shared/types";

type PrismaClient = typeof prisma;

export interface BankAccountService {
  create(dto: CreateBankAccountDto): Promise<BankAccount>;
  list(): Promise<BankAccount[]>;
  getBalances(): Promise<BankBalance[]>;
}

function toBankAccount(record: {
  id: string;
  name: string;
  agency: string | null;
  accountNumber: string | null;
  initialBalance: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): BankAccount {
  return {
    id: record.id,
    name: record.name,
    agency: record.agency,
    accountNumber: record.accountNumber,
    initialBalance: record.initialBalance,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

export class PrismaBankAccountService implements BankAccountService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async create(dto: CreateBankAccountDto): Promise<BankAccount> {
    const record = await this.prisma.bankAccount.create({
      data: {
        name: dto.name,
        agency: dto.agency ?? null,
        accountNumber: dto.accountNumber ?? null,
        initialBalance: dto.initialBalance ?? 0,
        isActive: dto.isActive ?? false
      }
    });

    return toBankAccount(record);
  }

  async list(): Promise<BankAccount[]> {
    const records = await this.prisma.bankAccount.findMany({
      orderBy: { createdAt: "desc" }
    });

    return records.map(toBankAccount);
  }

  async getBalances(): Promise<BankBalance[]> {
    const accounts = await this.prisma.bankAccount.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" }
    });
    const entries = await this.prisma.entry.findMany({
      where: { status: EntryStatus.ATIVO },
      include: { title: { select: { type: true } } }
    });

    const balanceByAccount = new Map<string, number>();
    for (const account of accounts) {
      balanceByAccount.set(account.id, account.initialBalance ?? 0);
    }

    for (const entry of entries) {
      const total = computeEntryTotal({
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
      });
      const multiplier = entry.title.type === TitleType.RECEBER ? 1 : -1;
      const current = balanceByAccount.get(entry.bankAccountId) ?? 0;
      balanceByAccount.set(entry.bankAccountId, current + total * multiplier);
    }

    return accounts.map((account) => ({
      bankAccountId: account.id,
      name: account.name,
      balance: balanceByAccount.get(account.id) ?? 0
    }));
  }
}
