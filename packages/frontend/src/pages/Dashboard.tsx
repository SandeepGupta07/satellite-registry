import React, { useState } from 'react';
import { useSatellites } from '../hooks/useSatellites.js';
import SatelliteTable from '../components/SatelliteTable.js';
import SatelliteFilters, { FilterState } from '../components/SatelliteFilters.js';
import Pagination from '../components/Pagination.js';
import AddSatelliteModal from '../components/AddSatelliteModal.js';
import HealthBadge from '../components/HealthBadge.js';

export default function Dashboard(): JSX.Element {
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    search: '',
    sortBy: 'object_name',
    sortOrder: 'ASC',
    classificationFilter: '',
  });

  function handleFiltersChange(next: FilterState) {
    setFilters(next);
    setPage(1);
  }

  const { data, isLoading, error } = useSatellites({
    page,
    pageSize: 50,
    search: filters.search || undefined,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
    classificationFilter: filters.classificationFilter || undefined,
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Header */}
      <header
        style={{
          background: 'var(--surface)',
          borderBottom: '1px solid var(--border)',
          padding: '14px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <h1 style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.3px' }}>
            Mission Control — Satellite Registry
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 2 }}>
            Space Situational Awareness Platform
          </p>
        </div>
        <HealthBadge />
      </header>

      {/* Body */}
      <main style={{ flex: 1, padding: '24px' }}>
        <SatelliteFilters
          filters={filters}
          onChange={handleFiltersChange}
          onInject={() => setShowModal(true)}
        />

        <SatelliteTable
          data={data?.data ?? []}
          isLoading={isLoading}
          error={error as Error | null}
        />

        {data && (
          <Pagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            pageSize={data.pagination.pageSize}
            onPage={(p) => setPage(p)}
          />
        )}
      </main>

      {showModal && <AddSatelliteModal onClose={() => setShowModal(false)} />}
    </div>
  );
}
