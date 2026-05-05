import React from 'react';
import { useHealth } from '../hooks/useSatellites.js';

export default function HealthBadge(): JSX.Element {
  const { data, isLoading } = useHealth();

  if (isLoading) {
    return <span className="badge yellow">Checking...</span>;
  }

  if (!data) {
    return <span className="badge red">Unreachable</span>;
  }

  const lastSync = data.lastSyncAt
    ? new Date(data.lastSyncAt).toLocaleString()
    : 'Never';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <span className={`badge ${data.status === 'healthy' ? 'green' : 'red'}`}>
        {data.status === 'healthy' ? '● Healthy' : '● Degraded'}
      </span>
      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
        {data.recordCount.toLocaleString()} satellites
      </span>
      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
        Last sync: {lastSync}
      </span>
    </div>
  );
}
