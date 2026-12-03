import React from 'react';

export function StatusBadge({ status }) {
  const s = String(status || '').toLowerCase();
  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (s.includes('verified') || s.includes('credited') || s.includes('matched') || s.includes('paid')) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (s.includes('approved') || s.includes('processing') || s.includes('prepared')) {
    cls = 'bg-blue-50 text-blue-700 border-blue-200';
  } else if (s.includes('warning') || s.includes('pending') || s.includes('not filed') || s.includes('reported')) {
    cls = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (s.includes('mismatch') || s.includes('error') || s.includes('failed')) {
    cls = 'bg-red-50 text-red-700 border-red-200';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}>
      {status}
    </span>
  );
}

export function AlertBox({ type = 'info', title, children }) {
  const styles = {
    info: 'bg-blue-50 border-blue-200 text-blue-900',
    success: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    warning: 'bg-amber-50 border-amber-200 text-amber-900',
    error: 'bg-red-50 border-red-200 text-red-900',
  };

  return (
    <div className={`rounded-xl border p-4 text-sm ${styles[type] || styles.info}`}>
      {title && <div className="font-semibold mb-1">{title}</div>}
      <div>{children}</div>
    </div>
  );
}
