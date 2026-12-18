// القوائم المالية: قائمة الدخل، التدفقات النقدية، الميزانية العمومية.
// كلها مبنية من نفس القيود حتى تتوازن الميزانية دائماً.
import type { Baisa, Cancellable, CapitalType, Data, ISODate } from './types';
import { active, cashOnlyCategories, feedBalanceKg, feedCostPerKg, feedPurchaseTotal, rentAccrual, saleDue, saleTotal } from './calc';
import { addDays } from './dates';

export const CAPITAL_LABEL: Record<CapitalType, string> = {
  capital: 'إضافة رأس مال',
  drawing: 'مسحوبات المالك',
  loan: 'استلام قرض',
  repay: 'سداد قرض',
};
/** حركات تُدخل نقداً (+) أو تُخرجه (−) */
export const capitalSign = (t: CapitalType) => (t === 'capital' || t === 'loan' ? 1 : -1);

const sumIn = <T extends { date: ISODate }>(xs: T[], from: ISODate | null, to: ISODate, f: (x: T) => number) =>
  xs.filter((x) => (from === null || x.date >= from) && x.date <= to).reduce((a, x) => a + f(x), 0);

/** أول تاريخ في البيانات (بداية احتساب الإيجار التراكمي) */
const firstDate = (d: Data): ISODate | null => {
  const all = [d.flock, d.production, d.feedPurchases, d.sales, d.expenses, d.assets, d.income]
    .flatMap((xs) => active(xs as (Cancellable & { date: ISODate })[]).map((x) => x.date));
  return all.length ? all.reduce((a, b) => (b < a ? b : a)) : null;
};

/** قيمة مخزون العلف بسعر الإعدادات (لا يقل عن صفر) */
export const feedInventory = (d: Data, asOf: ISODate): Baisa =>
  Math.round(Math.max(0, feedBalanceKg(d, asOf)) * feedCostPerKg(d.settings));

const rentFrom = (d: Data, to: ISODate): Baisa => {
  const start = firstDate(d);
  return start && start <= to ? rentAccrual(d.settings, start, to) : 0;
};

// ---------- قائمة الدخل ----------
export interface IncomeStatement {
  revenue: Baisa; otherIncome: Baisa; totalRevenue: Baisa;
  feedPurchases: Baisa; feedInvStart: Baisa; feedInvEnd: Baisa; feedExpense: Baisa;
  grossProfit: Baisa;
  rent: Baisa; byCategory: Record<string, Baisa>; opex: Baisa;
  netProfit: Baisa;
}

export const incomeStatement = (d: Data, from: ISODate | null, to: ISODate): IncomeStatement => {
  const s = d.settings;
  const excluded = cashOnlyCategories(s);
  const revenue = sumIn(active(d.sales), from, to, saleTotal);
  const otherIncome = sumIn(active(d.income), from, to, (x) => x.amount);
  const exps = active(d.expenses);
  const feedPurchases =
    sumIn(active(d.feedPurchases), from, to, feedPurchaseTotal) +
    sumIn(exps.filter((e) => e.category === 'علف'), from, to, (x) => x.amount);
  const feedInvStart = from === null ? 0 : feedInventory(d, addDays(from, -1));
  const feedInvEnd = feedInventory(d, to);
  const feedExpense = feedPurchases + feedInvStart - feedInvEnd;
  const byCategory: Record<string, Baisa> = {};
  for (const e of exps) {
    if (excluded.includes(e.category) || (from !== null && e.date < from) || e.date > to) continue;
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  }
  const rent = from === null ? rentFrom(d, to) : Math.max(0, rentFrom(d, to) - rentFrom(d, addDays(from, -1)));
  const opex = Object.values(byCategory).reduce((a, b) => a + b, 0) + rent;
  const totalRevenue = revenue + otherIncome;
  const grossProfit = totalRevenue - feedExpense;
  return { revenue, otherIncome, totalRevenue, feedPurchases, feedInvStart, feedInvEnd, feedExpense, grossProfit, rent, byCategory, opex, netProfit: grossProfit - opex };
};

// ---------- التدفقات النقدية ----------
export interface CashFlow {
  fromCustomers: Baisa; otherIncome: Baisa; feedPaid: Baisa; expensesPaid: Baisa; operating: Baisa;
  assetsPaid: Baisa; investing: Baisa;
  capitalIn: Baisa; drawings: Baisa; loansIn: Baisa; loansRepaid: Baisa; financing: Baisa;
  net: Baisa; opening: Baisa; closing: Baisa;
}

const cashFlowRaw = (d: Data, from: ISODate | null, to: ISODate) => {
  const exps = active(d.expenses);
  const cap = active(d.capital ?? []);
  const byType = (t: CapitalType) => sumIn(cap.filter((c) => c.type === t), from, to, (x) => x.amount);
  const fromCustomers =
    sumIn(active(d.sales), from, to, (x) => Math.min(x.paid, saleTotal(x))) +
    sumIn(active(d.collections), from, to, (x) => x.amount);
  const otherIncome = sumIn(active(d.income), from, to, (x) => x.amount);
  const feedPaid = sumIn(active(d.feedPurchases), from, to, feedPurchaseTotal);
  const expensesPaid = sumIn(exps, from, to, (x) => x.amount);
  const operating = fromCustomers + otherIncome - feedPaid - expensesPaid;
  const assetsPaid = sumIn(active(d.assets), from, to, (x) => x.amount);
  const capitalIn = byType('capital'), drawings = byType('drawing'), loansIn = byType('loan'), loansRepaid = byType('repay');
  const financing = capitalIn - drawings + loansIn - loansRepaid;
  return { fromCustomers, otherIncome, feedPaid, expensesPaid, operating, assetsPaid, investing: -assetsPaid, capitalIn, drawings, loansIn, loansRepaid, financing, net: operating - assetsPaid + financing };
};

export const cashBalance = (d: Data, asOf: ISODate): Baisa => cashFlowRaw(d, null, asOf).net;

export const cashFlow = (d: Data, from: ISODate, to: ISODate): CashFlow => {
  const r = cashFlowRaw(d, from, to);
  const opening = cashBalance(d, addDays(from, -1));
  return { ...r, opening, closing: opening + r.net };
};

// ---------- الميزانية العمومية ----------
export interface BalanceSheet {
  cash: Baisa; receivables: Baisa; feedInventory: Baisa; prepaidRent: Baisa; currentAssets: Baisa;
  fixedAssets: Baisa; totalAssets: Baisa;
  loans: Baisa; rentPayable: Baisa; totalLiabilities: Baisa;
  capital: Baisa; drawings: Baisa; retained: Baisa; totalEquity: Baisa;
  totalLE: Baisa; diff: Baisa;
}

export const balanceSheet = (d: Data, asOf: ISODate): BalanceSheet => {
  const cap = active(d.capital ?? []);
  const byType = (t: CapitalType) => sumIn(cap.filter((c) => c.type === t), null, asOf, (x) => x.amount);
  const cash = cashBalance(d, asOf);
  const receivables = active(d.sales).filter((x) => x.date <= asOf).reduce((a, x) => a + saleDue(d, x), 0);
  const feedInv = feedInventory(d, asOf);
  // الإيجار: في الوضع السنوي يُدفع نقداً ويُحمَّل شهرياً، والفرق مقدّم (أصل) أو مستحق (التزام)
  const rentPaid = d.settings.rentMode === 'annual'
    ? sumIn(active(d.expenses).filter((e) => e.category === 'إيجار'), null, asOf, (x) => x.amount) : 0;
  const rentGap = rentPaid - rentFrom(d, asOf);
  const prepaidRent = Math.max(0, rentGap);
  const rentPayable = Math.max(0, -rentGap);
  const fixedAssets = sumIn(active(d.assets), null, asOf, (x) => x.amount);
  const currentAssets = cash + receivables + feedInv + prepaidRent;
  const totalAssets = currentAssets + fixedAssets;
  const loans = byType('loan') - byType('repay');
  const totalLiabilities = loans + rentPayable;
  const capital = byType('capital');
  const drawings = byType('drawing');
  const retained = incomeStatement(d, null, asOf).netProfit;
  const totalEquity = capital - drawings + retained;
  const totalLE = totalLiabilities + totalEquity;
  return { cash, receivables, feedInventory: feedInv, prepaidRent, currentAssets, fixedAssets, totalAssets, loans, rentPayable, totalLiabilities, capital, drawings, retained, totalEquity, totalLE, diff: totalAssets - totalLE };
};
