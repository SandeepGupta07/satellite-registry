import type { IngestionLog, PaginatedResponse } from '@satellite-registry/shared';
import * as IngestionLogModel from '../models/ingestion-log.model.js';

export async function listLogs(
  page: number,
  pageSize: number,
  status?: string,
): Promise<PaginatedResponse<IngestionLog>> {
  const { rows, total } = await IngestionLogModel.findLogs(page, pageSize, status);
  return {
    data: rows,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function getLatestSync(): Promise<IngestionLog | null> {
  return IngestionLogModel.getLatestSuccessful();
}
