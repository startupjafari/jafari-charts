import { AreaChart } from '@startupjafari/charts';
import { useRef, useState } from 'react';
import { dailyUsers } from '../data';

const FORMATS = ['pdf', 'svg', 'png', 'csv', 'json'] as const;

export default function Formats() {
  const ref = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('—');

  const save = async (format: (typeof FORMATS)[number]) => {
    // The export module is loaded on demand: it never enlarges the main bundle.
    const { exportChart } = await import('@startupjafari/charts/export');
    const blob = await exportChart(ref.current!, {
      format,
      filename: 'daily-users',
      data: dailyUsers,
      pdf: { title: 'Daily active users', page: 'a4' },
      json: { meta: { source: 'demo data' } },
    });
    setStatus(`daily-users.${format} · ${(blob.size / 1024).toFixed(1)} KB`);
  };

  return (
    <>
      <div className="demo-controls">
        {FORMATS.map((f) => (
          <button key={f} type="button" className="btn btn-sm" onClick={() => void save(f)}>
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      <div ref={ref}>
        <AreaChart
          data={dailyUsers}
          xKey="date"
          series={[
            { key: 'users', label: 'Users' },
            { key: 'sessions', label: 'Sessions' },
          ]}
          height={240}
        />
      </div>
      <output className="demo-output">saved: {status}</output>
    </>
  );
}
