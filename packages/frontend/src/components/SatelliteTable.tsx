import React from 'react';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table';
import type { Satellite } from '@satellite-registry/shared';

const col = createColumnHelper<Satellite>();

const COLUMNS = [
  col.accessor('norad_cat_id', { header: 'NORAD ID', size: 90 }),
  col.accessor('object_name', { header: 'Name', size: 200 }),
  col.accessor('object_id', { header: 'Object ID', size: 110 }),
  col.accessor('classification_type', {
    header: 'Class',
    size: 70,
    cell: (info) => {
      const v = info.getValue();
      const cls = v === 'U' ? 'green' : v === 'C' ? 'yellow' : 'red';
      return <span className={`badge ${cls}`}>{v}</span>;
    },
  }),
  col.accessor('epoch', {
    header: 'Epoch',
    size: 160,
    cell: (info) => new Date(info.getValue()).toISOString().slice(0, 19).replace('T', ' '),
  }),
  col.accessor((row) => row.orbital_params.inclination, {
    id: 'inclination',
    header: 'Incl. (°)',
    size: 80,
    cell: (info) => info.getValue().toFixed(4),
  }),
  col.accessor((row) => row.orbital_params.mean_motion, {
    id: 'mean_motion',
    header: 'Mean Motion',
    size: 100,
    cell: (info) => info.getValue().toFixed(5),
  }),
  col.accessor((row) => row.orbital_params.eccentricity, {
    id: 'eccentricity',
    header: 'Eccentricity',
    size: 100,
    cell: (info) => info.getValue().toFixed(7),
  }),
  col.accessor('source', {
    header: 'Source',
    size: 90,
    cell: (info) => {
      const v = info.getValue();
      return <span className={`badge ${v === 'CELESTRAK' ? 'blue' : 'yellow'}`}>{v}</span>;
    },
  }),
  col.accessor('version', { header: 'Ver.', size: 55 }),
];

interface Props {
  data: Satellite[];
  isLoading: boolean;
  error: Error | null;
}

export default function SatelliteTable({ data, isLoading, error }: Props): JSX.Element {
  const table = useReactTable({
    data,
    columns: COLUMNS,
    getCoreRowModel: getCoreRowModel(),
  });

  if (isLoading) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
        Loading satellite data...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--danger)' }}>
        Failed to load data: {error.message}
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
        No satellites found. Try adjusting your filters.
      </div>
    );
  }

  return (
    <div style={{ overflowX: 'auto', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}>
      <table>
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header) => (
                <th key={header.id} style={{ width: header.getSize() }}>
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
