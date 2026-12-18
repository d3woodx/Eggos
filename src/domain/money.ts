import type { Baisa } from './types';

/** يعرض المبلغ بالريال العماني بثلاث منازل عشرية */
export const omr = (b: Baisa): string => {
  const neg = b < 0;
  const v = Math.abs(Math.round(b));
  const r = Math.floor(v / 1000);
  const f = String(v % 1000).padStart(3, '0');
  return `${neg ? '−' : ''}${r.toLocaleString('en-US')}.${f}`;
};
/** يحوّل نصاً مثل "1.5" أو "11" إلى بيسة */
export const toBaisa = (s: string | number): Baisa => {
  const n = typeof s === 'number' ? s : parseFloat(String(s).replace(/,/g, '').replace('٫', '.'));
  return Number.isFinite(n) ? Math.round(n * 1000) : 0;
};
export const fromBaisa = (b: Baisa): string => (b / 1000).toFixed(3);
export const num = (n: number, digits = 0) =>
  n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
