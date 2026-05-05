import React from 'react';

interface Props {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPage: (p: number) => void;
}

export default function Pagination({ page, totalPages, total, pageSize, onPage }: Props): JSX.Element {
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
        {total > 0 ? `${start}–${end} of ${total.toLocaleString()}` : '0 results'}
      </span>
      <div style={{ display: 'flex', gap: 6 }}>
        <button onClick={() => onPage(1)} disabled={page === 1}>«</button>
        <button onClick={() => onPage(page - 1)} disabled={page === 1}>‹</button>
        <span style={{ padding: '6px 12px', fontSize: 13 }}>
          Page {page} / {totalPages || 1}
        </span>
        <button onClick={() => onPage(page + 1)} disabled={page >= totalPages}>›</button>
        <button onClick={() => onPage(totalPages)} disabled={page >= totalPages}>»</button>
      </div>
    </div>
  );
}
