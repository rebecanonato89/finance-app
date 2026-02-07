import prisma from "../lib/prisma";
import { BankAccount, CreateBankAccountDto } from "../../shared/types";

type PrismaClient = typeof prisma;

export interface BankAccountService {
  create(dto: CreateBankAccountDto): Promise<BankAccount>;
  list(): Promise<BankAccount[]>;
}

function toBankAccount(record: {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): BankAccount {
  return {
    id: record.id,
    name: record.name,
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
        isActive: dto.isActive ?? true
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
}
