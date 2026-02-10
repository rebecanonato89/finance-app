import prisma from "../lib/prisma";
import { Entry, EntryStatus, Title, Vendor, UpdateVendorDto, VendorDetail } from "../../shared/types";

type PrismaClient = typeof prisma;

export interface VendorService {
  list(): Promise<Vendor[]>;
  getById(id: string): Promise<Vendor | null>;
  update(id: string, update: UpdateVendorDto): Promise<Vendor | null>;
  getDetail(id: string): Promise<VendorDetail | null>;
}

function toVendor(record: {
  id: string;
  name: string;
  doc: string;
  defaultBankAccountId: string | null;
  createdAt: Date;
  updatedAt: Date;
}): Vendor {
  return {
    id: record.id,
    name: record.name,
    doc: record.doc,
    defaultBankAccountId: record.defaultBankAccountId,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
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
}): Title {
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
    origin: record.origin as Title["origin"],
    dedupeKey: record.dedupeKey,
    vendorId: record.vendorId,
    totalLancado: 0,
    paidAmount: 0,
    saldo: 0,
    isOverdue: false,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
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

export class PrismaVendorService implements VendorService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async list(): Promise<Vendor[]> {
    const records = await this.prisma.vendor.findMany({
      orderBy: { name: "asc" }
    });
    return records.map(toVendor);
  }

  async getById(id: string): Promise<Vendor | null> {
    const record = await this.prisma.vendor.findUnique({ where: { id } });
    return record ? toVendor(record) : null;
  }

  async update(id: string, update: UpdateVendorDto): Promise<Vendor | null> {
    const existing = await this.prisma.vendor.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }
    const record = await this.prisma.vendor.update({
      where: { id },
      data: {
        name: update.name ?? existing.name,
        doc: update.doc ?? existing.doc,
        defaultBankAccountId: update.defaultBankAccountId ?? existing.defaultBankAccountId
      }
    });
    return toVendor(record);
  }

  async getDetail(id: string): Promise<VendorDetail | null> {
    const vendor = await this.prisma.vendor.findUnique({ where: { id } });
    if (!vendor) {
      return null;
    }

    const titles = await this.prisma.title.findMany({
      where: { vendorId: id },
      orderBy: { dueDate: "desc" }
    });

    const entries = await this.prisma.entry.findMany({
      where: {
        status: EntryStatus.ATIVO,
        title: { vendorId: id }
      },
      orderBy: [{ dateEffective: "desc" }, { createdAt: "desc" }]
    });

    return {
      vendor: toVendor(vendor),
      titles: titles.map(toTitle),
      entries: entries.map(toEntry)
    };
  }
}
