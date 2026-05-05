import React, { useState, useCallback } from 'react';

export interface FilterState {
  search: string;
  sortBy: string;
  sortOrder: 'ASC' | 'DESC';
  classificationFilter: '' | 'U' | 'C' | 'S';
}

interface Props {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  onInject: () => void;
}

function debounce<T extends (...args: Parameters<T>) => void>(fn: T, ms: number): T {
  let timer: ReturnType<typeof setTimeout>;
  return ((...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  }) as T;
}

export default function SatelliteFilters({ filters, onChange, onInject }: Props): JSX.Element {
  const [searchInput, setSearchInput] = useState(filters.search);

  const debouncedSearch = useCallback(
    debounce((val: string) => onChange({ ...filters, search: val }), 350),
    [filters, onChange],
  );

  function handleSearch(val: string) {
    setSearchInput(val);
    debouncedSearch(val);
  }

  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 16 }}>
      <div style={{ flex: '1 1 220px' }}>
        <label>Search (name / ID)</label>
        <input
          value={searchInput}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="e.g. VANGUARD"
        />
      </div>

      <div style={{ flex: '0 0 160px' }}>
        <label>Sort by</label>
        <select
          value={filters.sortBy}
          onChange={(e) => onChange({ ...filters, sortBy: e.target.value })}
        >
          <option value="object_name">Name</option>
          <option value="epoch">Epoch</option>
          <option value="inclination">Inclination</option>
          <option value="mean_motion">Mean Motion</option>
        </select>
      </div>

      <div style={{ flex: '0 0 120px' }}>
        <label>Order</label>
        <select
          value={filters.sortOrder}
          onChange={(e) => onChange({ ...filters, sortOrder: e.target.value as 'ASC' | 'DESC' })}
        >
          <option value="ASC">Ascending</option>
          <option value="DESC">Descending</option>
        </select>
      </div>

      <div style={{ flex: '0 0 130px' }}>
        <label>Classification</label>
        <select
          value={filters.classificationFilter}
          onChange={(e) => onChange({ ...filters, classificationFilter: e.target.value as FilterState['classificationFilter'] })}
        >
          <option value="">All</option>
          <option value="U">Unclassified</option>
          <option value="C">Classified</option>
          <option value="S">Secret</option>
        </select>
      </div>

      <div>
        <button className="primary" onClick={onInject}>+ Inject Satellite</button>
      </div>
    </div>
  );
}
