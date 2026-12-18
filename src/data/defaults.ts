import type { Data, Settings } from '../domain/types';
import { addDays, today } from '../domain/dates';

export const DEFAULT_CATEGORIES = ['علف', 'إيجار', 'كهرباء', 'ماء', 'أدوية ولقاحات', 'تعبئة وكراتين', 'نقل وتوصيل', 'صيانة', 'أدوات ومعدات', 'رسوم وتراخيص', 'أخرى'];

export const defaultSettings = (): Settings => ({
  farmName: 'مزرعتي',
  packSize: 15,
  packPrice: 1000,
  feedBagKg: 50,
  feedBagPrice: 11000,
  feedGramsPerHen: 110,
  targetRate: 80,
  feedAlertKg: 110,
  eggAlertEggs: 30,
  lowRateDays: 3,
  annualRent: 450000,
  rentMode: 'annual',
  costBasis: 'produced',
  openingEggs: 0,
  expenseCategories: [...DEFAULT_CATEGORIES],
});

export const emptyData = (): Data => ({
  version: 1,
  settings: defaultSettings(),
  users: [],
  flock: [], production: [], feedPurchases: [], feedUsage: [], sales: [], collections: [],
  expenses: [], assets: [], income: [], capital: [], adjustments: [], reminders: [], audit: [],
});

let seq = 0;
const meta = (by = 'تجريبي') => ({ id: `demo-${++seq}`, createdAt: new Date().toISOString(), createdBy: by });

/** بيانات تجريبية مبنية على قسم 14 من وثيقة المتطلبات */
export const demoData = (base: Data, end = today()): Data => {
  const start = addDays(end, -17);
  const d: Data = { ...emptyData(), settings: base.settings, users: base.users };
  d.flock.push({ ...meta(), date: start, type: 'purchase', count: 100, unitPrice: 2500, supplier: '[المورد]', reason: 'بداية التشغيل' });
  d.flock.push({ ...meta(), date: addDays(start, 11), type: 'death', count: 1, reason: 'غير معروف' });
  d.feedPurchases.push({ ...meta(), date: start, feedType: 'علف بيّاض', supplier: '[المورد]', bagKg: 50, bags: 7, bagPrice: 11000 });
  d.assets.push({ ...meta(), date: start, item: 'شراء 100 دجاجة', amount: 250000 });
  const totals = [78, 81, 80, 83, 79, 76, 74, 72, 75, 80, 82, 81, 80, 82, 79, 81, 79, 82];
  totals.forEach((t, i) => {
    const date = addDays(start, i);
    d.production.push({ ...meta(), date, total: t, broken: i % 4 === 0 ? 2 : 1, dirty: i % 5 === 0 ? 1 : 0, internal: i % 6 === 0 ? 2 : 0 });
    if (i > 0) {
      const packs = i % 3 === 0 ? 4 : i % 3 === 1 ? 5 : 6;
      const credit = i === 13 || i === 15;
      d.sales.push({ ...meta(), date, customer: credit ? (i === 13 ? 'عميل ب' : 'عميل ج') : i % 2 ? 'عميل نقدي' : 'عميل أ', unit: 'pack', qty: packs, unitPrice: 1000, discount: 0, method: credit ? 'credit' : i % 2 ? 'cash' : 'transfer', paid: credit ? 0 : packs * 1000 });
    }
  });
  d.expenses.push({ ...meta(), date: addDays(start, 2), category: 'كهرباء', description: 'فاتورة كهرباء', amount: 6200, method: 'transfer' });
  d.expenses.push({ ...meta(), date: addDays(start, 4), category: 'تعبئة وكراتين', description: 'أطباق 15 بيضة', amount: 3800, method: 'cash' });
  d.expenses.push({ ...meta(), date: addDays(start, 6), category: 'أدوية ولقاحات', description: 'فيتامينات', amount: 2400, method: 'cash' });
  d.reminders.push({ ...meta(), date: addDays(end, 14), title: 'موعد اللقاح الدوري' });
  d.audit.push({ at: new Date().toISOString(), user: 'النظام', action: 'restore', entity: 'data', summary: 'تحميل بيانات تجريبية' });
  return d;
};
