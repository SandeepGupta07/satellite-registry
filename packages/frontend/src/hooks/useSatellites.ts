import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateSatelliteInput } from '@satellite-registry/shared';
import * as api from '../api/satellites.api.js';

const ADMIN_TOKEN = import.meta.env.VITE_ADMIN_TOKEN || 'dev-admin-token';

export function useSatellites(params: api.ListParams) {
  return useQuery({
    queryKey: ['satellites', params],
    queryFn: () => api.listSatellites(params),
    staleTime: 30_000,
  });
}

export function useAdvancedSearch(params: api.AdvancedParams, enabled: boolean) {
  return useQuery({
    queryKey: ['satellites-advanced', params],
    queryFn: () => api.advancedSearch(params),
    enabled,
    staleTime: 30_000,
  });
}

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: api.getHealth,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
}

export function useIngestionLogs(page: number, pageSize: number, status?: string) {
  return useQuery({
    queryKey: ['ingestion-logs', page, pageSize, status],
    queryFn: () => api.listIngestionLogs(page, pageSize, status),
    staleTime: 30_000,
  });
}

export function useInjectSatellite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSatelliteInput) => api.injectSatellite(input, ADMIN_TOKEN),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['satellites'] });
      qc.invalidateQueries({ queryKey: ['health'] });
    },
  });
}
