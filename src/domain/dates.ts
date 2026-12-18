import type { ISODate } from './types';

export const toISO = (d: Date): ISODate => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
export const today = (): ISODate => toISO(new Date());
export const parse = (iso: ISODate): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (iso: ISODate, n: number): ISODate => {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const daysBetween = (from: ISODate, to: ISODate): number =>
  Math.round((parse(to).getTime() - parse(from).getTime()) / 86400000);
export const eachDay = (from: ISODate, to: ISODate): ISODate[] => {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};
export const daysInMonth = (iso: ISODate): number => {
  const d = parse(iso);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
};
export const monthStart = (iso: ISODate): ISODate => iso.slice(0, 8) + '01';
export const monthEnd = (iso: ISODate): ISODate => iso.slice(0, 8) + String(daysInMonth(iso)).padStart(2, '0');
export const yearStart = (iso: ISODate): ISODate => iso.slice(0, 4) + '-01-01';
export const yearEnd = (iso: ISODate): ISODate => iso.slice(0, 4) + '-12-31';
export const inRange = (d: ISODate, from: ISODate, to: ISODate) => d >= from && d <= to;

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const monthName = (iso: ISODate) => MONTHS[parse(iso).getMonth()];
export const fmtDate = (iso: ISODate) => {
  const d = parse(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
export const fmtShort = (iso: ISODate) => {
  const d = parse(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
export const fmtLong = (iso: ISODate) => `${DAYS[parse(iso).getDay()]} ${fmtDate(iso)}`;
