import type { Satellite, PaginatedResponse } from '@satellite-registry/shared';
import type { CreateSatelliteInput, SatelliteSearchParams, AdvancedFilterParams } from '@satellite-registry/shared';
import * as SatelliteModel from '../models/satellite.model.js';

export async function listSatellites(
  params: SatelliteSearchParams,
): Promise<PaginatedResponse<Satellite>> {
  const { rows, total } = await SatelliteModel.findAll(params);
  return {
    data: rows,
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.ceil(total / params.pageSize),
    },
  };
}

export async function getSatelliteById(id: string): Promise<Satellite | null> {
  return SatelliteModel.findById(id);
}

export async function advancedSearch(
  params: AdvancedFilterParams,
): Promise<PaginatedResponse<Satellite>> {
  const { rows, total } = await SatelliteModel.findAdvanced(params);
  return {
    data: rows,
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      total,
      totalPages: Math.ceil(total / params.pageSize),
    },
  };
}

export async function injectSatellite(input: CreateSatelliteInput): Promise<Satellite> {
  return SatelliteModel.create(input);
}

export async function getTotalCount(): Promise<number> {
  return SatelliteModel.getTotalCount();
}
