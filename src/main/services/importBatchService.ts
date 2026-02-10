import prisma from "../lib/prisma";
import { ImportBatch, ImportBatchUndoResult } from "../../shared/types";

type PrismaClient = typeof prisma;

type ImportBatchRecord = {
  id: string;
  createdAt: string;
  fileName: string;
  note: string | null;
  statsCreated: number;
  statsUpdated: number;
  statsSkipped: number;
};

export interface ImportBatchService {
  list(limit?: number): Promise<ImportBatch[]>;
  undo(batchId: string): Promise<ImportBatchUndoResult>;
}

export class PrismaImportBatchService implements ImportBatchService {
  private readonly prisma: PrismaClient;

  constructor(prismaClient: PrismaClient) {
    this.prisma = prismaClient;
  }

  async list(limit = 100): Promise<ImportBatch[]> {
    const safeLimit = Math.max(1, Math.min(limit, 1000));
    const records = await this.prisma.$queryRaw<ImportBatchRecord[]>`
      SELECT
        id,
        created_at as createdAt,
        file_name as fileName,
        note,
        stats_created as statsCreated,
        stats_updated as statsUpdated,
        stats_skipped as statsSkipped
      FROM import_batches
      ORDER BY created_at DESC
      LIMIT ${safeLimit}
    `;

    return records.map((record) => ({
      id: record.id,
      createdAt: new Date(record.createdAt).toISOString(),
      fileName: record.fileName,
      note: record.note,
      stats: {
        created: record.statsCreated,
        updated: record.statsUpdated,
        skipped: record.statsSkipped
      }
    }));
  }

  async undo(batchId: string): Promise<ImportBatchUndoResult> {
    const titles = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM titles
      WHERE import_batch_id = ${batchId}
    `;

    const titleIds = titles.map((title) => title.id);
    if (titleIds.length === 0) {
      const result = { batchId, removed: 0, keptWithEntries: 0 };
      await this.prisma.auditLog.create({
        data: {
          entityType: "IMPORT",
          entityId: batchId,
          eventType: "IMPORT_ROLLBACK",
          afterJson: JSON.stringify(result)
        }
      });
      return result;
    }

    const grouped = await this.prisma.entry.groupBy({
      by: ["titleId"],
      _count: { titleId: true },
      where: { titleId: { in: titleIds } }
    });

    const withEntries = new Set(grouped.map((group) => group.titleId));
    const removable = titleIds.filter((id) => !withEntries.has(id));
    if (removable.length > 0) {
      await this.prisma.title.deleteMany({
        where: { id: { in: removable } }
      });
    }

    const result = {
      batchId,
      removed: removable.length,
      keptWithEntries: titleIds.length - removable.length
    };

    await this.prisma.auditLog.create({
      data: {
        entityType: "IMPORT",
        entityId: batchId,
        eventType: "IMPORT_ROLLBACK",
        afterJson: JSON.stringify(result)
      }
    });

    return result;
  }
}
