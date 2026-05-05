import axios from 'axios';
import type { Satellite, PaginatedResponse, IngestionLog } from '@satellite-registry/shared';
import type { CreateSatelliteInput } from '@satellite-registry/shared';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const V1 = `${BASE}/api/v1`;

const http = axios.create({ baseURL: BASE });

// ── Satellites ─────────────────────────────────────────────────────────────────

export interface ListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  classificationFilter?: 'U' | 'C' | 'S';
}

export async function listSatellites(params: ListParams): Promise<PaginatedResponse<Satellite>> {
  const { data } = await http.get<PaginatedResponse<Satellite>>(`${V1}/satellites`, { params });
  return data;
}

export interface AdvancedParams {
  page?: number;
  pageSize?: number;
  inclinationMin?: number;
  inclinationMax?: number;
  meanMotionMin?: number;
  meanMotionMax?: number;
  epochAfter?: string;
  epochBefore?: string;
}

export async function advancedSearch(params: AdvancedParams): Promise<PaginatedResponse<Satellite>> {
  const { data } = await http.get<PaginatedResponse<Satellite>>(`${V1}/satellites/search/advanced`, { params });
  return data;
}

export async function getSatellite(id: string): Promise<Satellite> {
  const { data } = await http.get<Satellite>(`${V1}/satellites/${id}`);
  return data;
}

export async function injectSatellite(input: CreateSatelliteInput, token: string): Promise<Satellite> {
  const { data } = await http.post<Satellite>(`${V1}/satellites`, input, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

// ── Ingestion logs ─────────────────────────────────────────────────────────────

export async function listIngestionLogs(
  page = 1,
  pageSize = 20,
  status?: string,
): Promise<PaginatedResponse<IngestionLog>> {
  const { data } = await http.get<PaginatedResponse<IngestionLog>>(`${V1}/ingestion-logs`, {
    params: { page, pageSize, status },
  });
  return data;
}

// ── Health ─────────────────────────────────────────────────────────────────────

export interface HealthData {
  status: string;
  lastSyncAt: string | null;
  recordCount: number;
  dbConnected: boolean;
  timestamp: string;
}

export async function getHealth(): Promise<HealthData> {
  const { data } = await http.get<HealthData>(`${BASE}/api/health`);
  return data;
}
