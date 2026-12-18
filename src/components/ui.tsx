import { useEffect, useState, type ReactNode } from 'react';
import { setErrorHandler, store } from '../data/store';

export const Kpi = ({ label, value, unit, hint, hint2, hero, tone }: { label: string; value: ReactNode; unit?: string; hint?: ReactNode; hint2?: ReactNode; hero?: boolean; tone?: 'bad' | 'ok' }) => (
  <div className={`card kpi${hero ? ' hero' : ''}`}>
    <div className="l">{label}</div>
    <div className="v">{value} {unit && <small>{unit}</small>}</div>
    {hint && <div className="h" style={tone ? { color: tone === 'bad' ? 'var(--red-t)' : 'var(--green-t)' } : undefined}>{hint}</div>}
    {hint2 && <div className="h">{hint2}</div>}
  </div>
);

export const Field = ({ label, children, style }: { label: string; children: ReactNode; style?: React.CSSProperties }) => (
  <label className="lbl" style={style}>{label}{children}</label>
);

/** حقل رقمي يقبل الأرقام العربية والإنجليزية */
export const NumIn = ({ value, onChange, min = 0, step, decimals }: { value: number | string; onChange: (v: string) => void; min?: number; step?: string; decimals?: boolean }) => (
  <input className="in" inputMode={decimals ? 'decimal' : 'numeric'} type="text" value={value} min={min} step={step}
    onChange={(e) => onChange(normalizeDigits(e.target.value))} />
);

export const normalizeDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0)).replace('٫', '.');
export const int = (s: string | number) => Math.max(0, parseInt(String(s), 10) || 0);

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

type Col = Parameters<typeof store.cancel>[0];
export const CancelBtn = ({ col, id }: { col: Col; id: string }) => (
  <button className="link no-print" onClick={() => {
    const reason = window.prompt('سبب الإلغاء (يُحفظ في السجل ولا يُحذف القيد نهائياً):');
    if (reason && reason.trim()) store.cancel(col, id, reason.trim());
  }}>إلغاء</button>
);

let toastSet: ((s: string) => void) | null = null;
export const toast = (s: string) => toastSet?.(s);
export const Toaster = () => {
  const [msg, setMsg] = useState('');
  useEffect(() => { toastSet = setMsg; setErrorHandler(setMsg); return () => { toastSet = null; }; }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), msg.startsWith('تعذّر') ? 6000 : 2600); return () => clearTimeout(t); }, [msg]);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
};

/** تصدير CSV يفتح مباشرة في Excel (مع BOM للعربية) */
export const downloadCSV = (name: string, rows: (string | number)[][]) => {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  download(name, '\uFEFF' + csv, 'text/csv;charset=utf-8');
};
export const download = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const EggLogo = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true"><ellipse cx="17" cy="18" rx="11" ry="14" fill="#F3E6C4" /><circle cx="17" cy="21" r="5" fill="#E0A526" /></svg>
);

export const PAY_LABEL = { cash: 'نقد', transfer: 'تحويل', credit: 'آجل' } as const;
export const FLOCK_LABEL = { purchase: 'شراء', add: 'إضافة', death: 'نفوق', cull: 'استبعاد' } as const;
