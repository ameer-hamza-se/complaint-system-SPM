import React, { useEffect } from 'react';
import { STATUS_COLOR } from './api';

const PATHS = {
  dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  list: 'M4 6h16M4 12h16M4 18h10',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zm9 16l-4-4',
  logout: 'M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4m7 14l5-5-5-5m5 5H9',
  clock: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  check: 'M5 13l4 4L19 7',
  alert: 'M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2m20 0v6a2 2 0 01-2 2H4a2 2 0 01-2-2v-6m20 0l-3.5-7.5A2 2 0 0016.7 3H7.3a2 2 0 00-1.8 1.5L2 12',
  x: 'M6 6l12 12M18 6L6 18',
  chart: 'M18 20V10M12 20V4M6 20v-6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  pin: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zm0-8a3 3 0 100-6 3 3 0 000 6z',
  tag: 'M20 12l-8 8-9-9V3h8l9 9zM7.5 7.5h.01',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2m8-10a4 4 0 100-8 4 4 0 000 8z',
};
export const Icon = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[name]} /></svg>
);

export const Badge = ({ status }) => (
  <span className="badge" style={{ '--c': STATUS_COLOR[status] }}>
    <i />{status}
  </span>
);

export function Toast({ toast, onDone }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast) return null;
  return <div className={'toast ' + toast.type}><Icon name={toast.type === 'err' ? 'alert' : 'check'} />{toast.text}</div>;
}

export function Donut({ data, total }) {
  const r = 56, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" width="160" height="160">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#eef1f6" strokeWidth="16" />
        {total > 0 && data.map((d) => {
          const len = (d.value / total) * c;
          const el = (
            <circle key={d.label} cx="70" cy="70" r={r} fill="none" stroke={d.color} strokeWidth="16"
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)" />
          );
          offset += len;
          return el;
        })}
        <text x="70" y="68" textAnchor="middle" className="donut-n">{total}</text>
        <text x="70" y="86" textAnchor="middle" className="donut-l">Total</text>
      </svg>
      <ul>
        {data.map((d) => (
          <li key={d.label}><i style={{ background: d.color }} />{d.label}<b>{d.value}</b></li>
        ))}
      </ul>
    </div>
  );
}

export function TrendChart({ data }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  const W = 420, H = 170, pad = 24, bw = 34;
  const step = (W - pad * 2) / data.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} className="trend">
      {[0, 0.5, 1].map((f) => (
        <line key={f} x1={pad} x2={W - pad} y1={H - f * (H - 20)} y2={H - f * (H - 20)} stroke="#eef1f6" />
      ))}
      {data.map((d, i) => {
        const h = (d.count / max) * (H - 28);
        const x = pad + i * step + (step - bw) / 2;
        return (
          <g key={d.date}>
            <rect x={x} y={H - h} width={bw} height={h || 2} rx="6" fill={d.count ? '#4f46e5' : '#e2e8f0'} />
            {d.count > 0 && <text x={x + bw / 2} y={H - h - 6} textAnchor="middle" className="t-val">{d.count}</text>}
            <text x={x + bw / 2} y={H + 16} textAnchor="middle" className="t-lbl">
              {new Date(d.date).toLocaleDateString('en-GB', { weekday: 'short' })}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export const Empty = ({ text }) => (
  <div className="empty"><Icon name="inbox" size={40} /><p>{text}</p></div>
);
