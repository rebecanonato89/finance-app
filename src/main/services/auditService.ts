import prisma from "../lib/prisma";
import { AuditEntityType, AuditLog, AuditLogPage, AuditLogQuery } from "../../shared/types";

type PrismaClient = typeof prisma;

export interface AuditService {
  log(params: {
    entityType: AuditEntityType;
    entityId?: string | null;
    eventType: string;
    beforeJson?: string | null;
    afterJson?: string | null;
  }): Promise<AuditLog>;
  list(query?: AuditLogQuery): Promise<AuditLog[] | AuditLogPage>;
  listByEntityIds(entityIds: string[]): Promise<AuditLog[]>;
  listByEventType(eventType: string, limit?: number): Promise<AuditLog[]>;
}

function toAuditLog(record: {
  id: string;
  entityType: string;
  entityId: string | null;
  eventType: string;
  beforeJson: string | null;
  afterJson: string | null;
  createdAt: Date;
}): AuditLog {
  return {
    id: record.id,
    entityType: record.entityType as AuditEntityType,
    entityId: record.entityId,
    eventType: record.eventType,
    beforeJson: record.beforeJson,
    afterJson: record.afterJson,
    createdAt: record.createdAt.toISOString()
  };
}

export class PrismaAuditService implements AuditService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async log(params: {
    entityType: AuditEntityType;
    entityId?: string | null;
    eventType: string;
    beforeJson?: string | null;
    afterJson?: string | null;
  }): Promise<AuditLog> {
    const record = await this.prisma.auditLog.create({
      data: {
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        eventType: params.eventType,
        beforeJson: params.beforeJson ?? null,
        afterJson: params.afterJson ?? null
      }
    });

    return toAuditLog(record);
  }

  async list(query?: AuditLogQuery): Promise<AuditLog[] | AuditLogPage> {
    if (!query) {
      const records = await this.prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" }
      });
      return records.map(toAuditLog);
    }

    const limit = Math.max(1, Math.min(query.limit ?? 100, 500));
    const offset = Math.max(0, query.offset ?? 0);
    const [total, records] = await Promise.all([
      this.prisma.auditLog.count(),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset
      })
    ]);

    return {
      items: records.map(toAuditLog),
      total
    };
  }

  async listByEntityIds(entityIds: string[]): Promise<AuditLog[]> {
    if (entityIds.length === 0) {
      return [];
    }
    const records = await this.prisma.auditLog.findMany({
      where: {
        entityId: { in: entityIds }
      },
      orderBy: { createdAt: "desc" }
    });

    return records.map(toAuditLog);
  }

  async listByEventType(eventType: string, limit = 20): Promise<AuditLog[]> {
    const take = Math.max(1, Math.min(limit, 200));
    const records = await this.prisma.auditLog.findMany({
      where: { eventType },
      orderBy: { createdAt: "desc" },
      take
    });

    return records.map(toAuditLog);
  }
}
