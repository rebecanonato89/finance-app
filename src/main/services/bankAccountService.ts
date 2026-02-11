import prisma from "../lib/prisma";
import { computeEntryTotal } from "../../shared/rules";
import {
  BankAccount,
  BankBalance,
  CreateBankAccountDto,
  Entry,
  EntryStatus,
  TitleType,
  UpdateBankAccountDto
} from "../../shared/types";

type PrismaClient = typeof prisma;

export interface BankAccountService {
  create(dto: CreateBankAccountDto): Promise<BankAccount>;
  list(): Promise<BankAccount[]>;
  getBalances(): Promise<BankBalance[]>;
  deactivate(bankAccountId: string, transferToAccountId?: string | null): Promise<BankAccount>;
  updateSystem(dto: UpdateBankAccountDto): Promise<BankAccount>;
}

const SYSTEM_ACCOUNT_NAMES = new Set(["IMPORT", "NAO INFORMADO"]);

function normalizeAccountName(value: string) {
  return value.trim().toUpperCase();
}

function isSystemAccountName(name: string) {
  return SYSTEM_ACCOUNT_NAMES.has(normalizeAccountName(name));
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

    const accounts = records.map(toBankAccount);
    const systemAccounts = accounts.filter((account) => isSystemAccountName(account.name));
    if (systemAccounts.length === 0) {
      return accounts;
    }

    const edited = await this.prisma.auditLog.findMany({
      where: {
        entityType: "BANK_ACCOUNT",
        eventType: "BANK_ACCOUNT_SYSTEM_EDITED",
        entityId: { in: systemAccounts.map((account) => account.id) }
      },
      select: { entityId: true }
    });
    const editedIds = new Set(edited.map((item) => item.entityId).filter(Boolean));

    return accounts.map((account) =>
      isSystemAccountName(account.name)
        ? { ...account, canEdit: !editedIds.has(account.id) }
        : account
    );
  }

  private async computeBalances(accounts: Array<{ id: string; initialBalance: number }>): Promise<Map<string, number>> {
    const accountIds = accounts.map((account) => account.id);
    const entries = await this.prisma.entry.findMany({
      where: {
        status: EntryStatus.ATIVO,
        bankAccountId: { in: accountIds }
      },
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

    return balanceByAccount;
  }

  async getBalances(): Promise<BankBalance[]> {
    const accounts = await this.prisma.bankAccount.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" }
    });

    const balanceByAccount = await this.computeBalances(accounts);

    return accounts.map((account) => ({
      bankAccountId: account.id,
      name: account.name,
      balance: balanceByAccount.get(account.id) ?? 0
    }));
  }

  async deactivate(bankAccountId: string, transferToAccountId?: string | null): Promise<BankAccount> {
    const account = await this.prisma.bankAccount.findUnique({ where: { id: bankAccountId } });
    if (!account) {
      throw new Error("Conta nao encontrada");
    }
    if (!account.isActive) {
      return toBankAccount(account);
    }

    const balanceByAccount = await this.computeBalances([
      { id: account.id, initialBalance: account.initialBalance ?? 0 }
    ]);
    const balance = balanceByAccount.get(account.id) ?? 0;
    const hasBalance = Math.abs(balance) > 0.005;

    if (!hasBalance) {
      const updated = await this.prisma.bankAccount.update({
        where: { id: account.id },
        data: { isActive: false }
      });
      return toBankAccount(updated);
    }

    if (!transferToAccountId) {
      throw new Error("Conta com saldo. Informe a conta destino.");
    }
    if (transferToAccountId === account.id) {
      throw new Error("Conta destino invalida");
    }

    const target = await this.prisma.bankAccount.findUnique({ where: { id: transferToAccountId } });
    if (!target || !target.isActive) {
      throw new Error("Conta destino nao encontrada ou inativa");
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bankAccount.update({
        where: { id: account.id },
        data: { isActive: false, initialBalance: 0 }
      });

      await tx.bankAccount.update({
        where: { id: target.id },
        data: { initialBalance: target.initialBalance + balance }
      });

      return await tx.bankAccount.findUnique({ where: { id: account.id } });
    });

    if (!updated) {
      throw new Error("Falha ao inativar conta");
    }

    return toBankAccount(updated);
  }

  async updateSystem(dto: UpdateBankAccountDto): Promise<BankAccount> {
    const name = dto.name.trim();
    if (!name) {
      throw new Error("Nome obrigatorio");
    }

    const account = await this.prisma.bankAccount.findUnique({ where: { id: dto.bankAccountId } });
    if (!account) {
      throw new Error("Conta nao encontrada");
    }
    if (!isSystemAccountName(account.name)) {
      throw new Error("Conta nao permite edicao");
    }

    const editCount = await this.prisma.auditLog.count({
      where: {
        entityType: "BANK_ACCOUNT",
        eventType: "BANK_ACCOUNT_SYSTEM_EDITED",
        entityId: account.id
      }
    });
    if (editCount > 0) {
      throw new Error("Conta ja configurada");
    }

    const updated = await this.prisma.bankAccount.update({
      where: { id: account.id },
      data: {
        name,
        agency: dto.agency ?? null,
        accountNumber: dto.accountNumber ?? null
      }
    });

    return toBankAccount(updated);
  }
}
