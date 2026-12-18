import type { Baisa, Data, ISODate, ProductionRecord, Sale, Settings, Cancellable } from './types';
import { addDays, daysInMonth, eachDay, inRange, monthStart } from './dates';

export const active = <T extends Cancellable>(xs: T[]): T[] => xs.filter((x) => !x.cancelled);

// ---------- القطيع ----------
const sign = (t: string) => (t === 'purchase' || t === 'add' ? 1 : -1);

/** عدد الدجاج الحي في نهاية يوم معيّن */
export const liveHens = (d: Data, date: ISODate): number =>
  active(d.flock)
    .filter((e) => e.date <= date)
    .reduce((s, e) => s + sign(e.type) * e.count, 0);

export const flockStart = (d: Data): ISODate | undefined =>
  active(d.flock).map((e) => e.date).sort()[0];

/** متوسط عدد الدجاج الحي خلال الفترة */
export const avgLiveHens = (d: Data, from: ISODate, to: ISODate): number => {
  const days = eachDay(from, to);
  return days.reduce((s, x) => s + liveHens(d, x), 0) / days.length;
};

// ---------- الإنتاج ----------
export const goodEggs = (r: ProductionRecord) => Math.max(0, r.total - r.broken - r.dirty);
export const damagedEggs = (r: ProductionRecord) => r.broken + r.dirty;
/** البيض الذي يدخل المخزون القابل للبيع */
export const sellableAdded = (r: ProductionRecord) => Math.max(0, goodEggs(r) - r.internal);

/** نسبة الإنتاج الفعلية = عدد البيض المنتج ÷ عدد الدجاج الحي × 100 */
export const productionRate = (total: number, live: number) => (live > 0 ? (total / live) * 100 : 0);
/** إنتاج اليوم المتوقع = عدد الدجاج الحي × نسبة الإنتاج المستهدفة ÷ 100 */
export const expectedProduction = (live: number, target: number) => (live * target) / 100;

export const productionOn = (d: Data, date: ISODate) => active(d.production).find((p) => p.date === date);

// ---------- العلف ----------
/** استهلاك العلف المعياري اليومي بالكيلو = عدد الدجاج الحي × غرامات الاستهلاك ÷ 1000 */
export const standardFeedKg = (live: number, grams: number) => (live * grams) / 1000;
/** تكلفة الكيلو بالبيسة */
export const feedCostPerKg = (s: Settings) => s.feedBagPrice / s.feedBagKg;
/** تكلفة العلف المستهلك = الكيلوجرامات × (سعر الكيس ÷ وزن الكيس) */
export const feedCost = (kg: number, s: Settings): Baisa => Math.round(kg * feedCostPerKg(s));

export const feedKgOn = (d: Data, date: ISODate): number => {
  const actual = active(d.feedUsage).filter((u) => u.date === date);
  if (actual.length) return actual.reduce((s, u) => s + u.kg, 0);
  return standardFeedKg(liveHens(d, date), d.settings.feedGramsPerHen);
};

export const feedConsumedKg = (d: Data, from: ISODate, to: ISODate): number => {
  const start = flockStart(d);
  if (!start || to < start) return 0;
  const f = from < start ? start : from;
  return eachDay(f, to).reduce((s, x) => s + feedKgOn(d, x), 0);
};

export const feedPurchasedKg = (d: Data, upTo: ISODate, from?: ISODate): number =>
  active(d.feedPurchases)
    .filter((p) => p.date <= upTo && (!from || p.date >= from))
    .reduce((s, p) => s + p.bags * p.bagKg, 0);

export const feedBalanceKg = (d: Data, asOf: ISODate): number => {
  const start = flockStart(d);
  return feedPurchasedKg(d, asOf) - (start ? feedConsumedKg(d, start, asOf) : 0);
};

export const feedPurchaseTotal = (p: { bags: number; bagPrice: Baisa }): Baisa => p.bags * p.bagPrice;

// ---------- المبيعات والمخزون ----------
export const saleEggs = (s: Sale, packSize: number) => (s.unit === 'pack' ? s.qty * packSize : s.qty);
/** إيراد المبيعات = عدد العبوات × سعر العبوة − الخصومات */
export const saleTotal = (s: Pick<Sale, 'qty' | 'unitPrice' | 'discount'>): Baisa =>
  Math.max(0, s.qty * s.unitPrice - s.discount);
export const saleCollected = (d: Data, s: Sale): Baisa =>
  s.paid + active(d.collections).filter((c) => c.saleId === s.id).reduce((a, c) => a + c.amount, 0);
export const saleDue = (d: Data, s: Sale): Baisa => Math.max(0, saleTotal(s) - saleCollected(d, s));

/** رصيد البيض = أول المدة + الصالح المنتج − المبيعات − الاستخدام الداخلي ± تسويات (التالف لا يدخل أصلاً) */
export const eggStock = (d: Data, asOf: ISODate): number => {
  const prod = active(d.production).filter((p) => p.date <= asOf).reduce((s, p) => s + sellableAdded(p), 0);
  const sold = active(d.sales).filter((s) => s.date <= asOf).reduce((a, s) => a + saleEggs(s, d.settings.packSize), 0);
  const adj = active(d.adjustments).filter((a) => a.date <= asOf).reduce((s, a) => s + a.eggs, 0);
  return d.settings.openingEggs + prod - sold + adj;
};

export interface StockMove { date: ISODate; label: string; eggs: number; ref: string }
export const stockMoves = (d: Data): (StockMove & { balance: number })[] => {
  const ps = d.settings.packSize;
  const moves: StockMove[] = [
    ...active(d.production).flatMap((p) => [
      { date: p.date, label: 'إنتاج صالح', eggs: goodEggs(p), ref: `إجمالي ${p.total} · تالف ${damagedEggs(p)} (لا يدخل المخزون)` },
      ...(p.internal ? [{ date: p.date, label: 'استهلاك داخلي', eggs: -p.internal, ref: '' }] : []),
    ]),
    ...active(d.sales).map((s) => ({ date: s.date, label: 'بيع', eggs: -saleEggs(s, ps), ref: `${s.customer || 'عميل نقدي'} · ${s.unit === 'pack' ? s.qty + ' عبوة' : s.qty + ' بيضة'}` })),
    ...active(d.adjustments).map((a) => ({ date: a.date, label: 'تسوية', eggs: a.eggs, ref: a.reason })),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.eggs - a.eggs));
  let bal = d.settings.openingEggs;
  return moves.map((m) => ({ ...m, balance: (bal += m.eggs) })).reverse();
};

// ---------- الإيجار ----------
/** الإيجار المحمّل على فترة: الإيجار الشهري المكافئ (السنوي ÷ 12) موزعاً على أيام كل شهر */
export const rentAccrual = (s: Settings, from: ISODate, to: ISODate): Baisa => {
  if (s.rentMode !== 'annual') return 0;
  const monthly = s.annualRent / 12;
  return Math.round(eachDay(from, to).reduce((a, x) => a + monthly / daysInMonth(x), 0));
};

// ---------- التقرير ----------
export interface Report {
  from: ISODate; to: ISODate; days: number;
  produced: number; good: number; damaged: number; internal: number;
  avgLive: number; avgRate: number;
  soldEggs: number; soldPacks: number; revenue: Baisa; otherIncome: Baisa;
  feedKg: number; feedCost: Baisa;
  rent: Baisa; expenses: Baisa; opex: Baisa; byCategory: Record<string, Baisa>;
  grossProfit: Baisa; netProfit: Baisa;
  costPerEgg: number; costPerPack: number; costBasisEggs: number;
  cashIn: Baisa; cashOut: Baisa; assets: Baisa;
  stockEnd: number; dueTotal: Baisa;
}

/** تصنيفات تُعامل كتدفق نقدي فقط ولا تدخل المصروفات التشغيلية (لأن تكلفتها تُحسب بطريقة أخرى) */
export const cashOnlyCategories = (s: Settings) => (s.rentMode === 'annual' ? ['علف', 'إيجار'] : ['علف']);

export const report = (d: Data, from: ISODate, to: ISODate): Report => {
  const s = d.settings;
  const prod = active(d.production).filter((p) => inRange(p.date, from, to));
  const produced = prod.reduce((a, p) => a + p.total, 0);
  const good = prod.reduce((a, p) => a + goodEggs(p), 0);
  const damaged = prod.reduce((a, p) => a + damagedEggs(p), 0);
  const internal = prod.reduce((a, p) => a + p.internal, 0);
  const days = eachDay(from, to).length;
  const avgLive = avgLiveHens(d, from, to);
  const liveDaysWithRecords = prod.reduce((a, p) => a + liveHens(d, p.date), 0);
  const avgRate = productionRate(produced, liveDaysWithRecords);

  const sales = active(d.sales).filter((x) => inRange(x.date, from, to));
  const soldEggs = sales.reduce((a, x) => a + saleEggs(x, s.packSize), 0);
  const revenue = sales.reduce((a, x) => a + saleTotal(x), 0);
  const otherIncome = active(d.income).filter((x) => inRange(x.date, from, to)).reduce((a, x) => a + x.amount, 0);

  const feedKg = feedConsumedKg(d, from, to);
  const fCost = feedCost(feedKg, s);
  const rent = rentAccrual(s, from, to);
  const excluded = cashOnlyCategories(s);
  const exps = active(d.expenses).filter((x) => inRange(x.date, from, to));
  const byCategory: Record<string, Baisa> = {};
  for (const e of exps) if (!excluded.includes(e.category)) byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  const expenses = Object.values(byCategory).reduce((a, b) => a + b, 0);
  const opex = expenses + rent;
  const grossProfit = revenue + otherIncome - fCost;
  const netProfit = grossProfit - opex;
  const costBasisEggs = s.costBasis === 'sold' ? soldEggs : good;
  const costPerEgg = costBasisEggs > 0 ? (fCost + opex) / costBasisEggs : 0;

  const collectedAtSale = sales.reduce((a, x) => a + Math.min(x.paid, saleTotal(x)), 0);
  const collectedLater = active(d.collections).filter((c) => inRange(c.date, from, to)).reduce((a, c) => a + c.amount, 0);
  const assets = active(d.assets).filter((x) => inRange(x.date, from, to)).reduce((a, x) => a + x.amount, 0);
  const feedBought = active(d.feedPurchases).filter((x) => inRange(x.date, from, to)).reduce((a, x) => a + feedPurchaseTotal(x), 0);
  const allExp = exps.reduce((a, x) => a + x.amount, 0);

  return {
    from, to, days, produced, good, damaged, internal, avgLive, avgRate,
    soldEggs, soldPacks: soldEggs / s.packSize, revenue, otherIncome,
    feedKg, feedCost: fCost, rent, expenses, opex, byCategory,
    grossProfit, netProfit, costPerEgg, costPerPack: costPerEgg * s.packSize, costBasisEggs,
    cashIn: collectedAtSale + collectedLater + otherIncome,
    cashOut: feedBought + allExp + assets, assets,
    stockEnd: eggStock(d, to),
    dueTotal: active(d.sales).filter((x) => x.date <= to).reduce((a, x) => a + saleDue(d, x), 0),
  };
};

// ---------- التنبيهات ----------
export interface Alert { level: 'warn' | 'bad' | 'info'; title: string; text: string; to?: string }

export const alerts = (d: Data, date: ISODate): Alert[] => {
  const s = d.settings;
  const out: Alert[] = [];
  const live = liveHens(d, date);
  const bal = feedBalanceKg(d, date);
  const perDay = standardFeedKg(live, s.feedGramsPerHen);
  if (flockStart(d)) {
    const daysLeft = perDay > 0 ? Math.floor(bal / perDay) : Infinity;
    if (bal <= s.feedAlertKg)
      out.push({ level: 'bad', title: 'العلف منخفض', text: `الرصيد ${Math.max(0, bal).toFixed(0)} كجم أقل من الحد (${s.feedAlertKg} كجم). اشترِ علفاً الآن.`, to: '/feed' });
    else if (perDay > 0 && daysLeft <= 7 + Math.ceil(s.feedAlertKg / perDay))
      out.push({ level: 'warn', title: 'موعد شراء العلف', text: `الرصيد ${bal.toFixed(0)} كجم يكفي ~${daysLeft} يوماً، ويصل إلى الحد بعد ~${Math.max(0, Math.floor((bal - s.feedAlertKg) / perDay))} أيام.`, to: '/feed' });
  }
  // انخفاض الإنتاج لعدة أيام متتالية
  let low = 0;
  for (let i = 1; i <= s.lowRateDays; i++) {
    const day = addDays(date, -i + 1);
    const p = productionOn(d, day);
    if (p && productionRate(p.total, liveHens(d, day)) < s.targetRate) low++;
  }
  if (low >= s.lowRateDays)
    out.push({ level: 'bad', title: 'الإنتاج تحت الهدف', text: `نسبة الإنتاج أقل من ${s.targetRate}% لآخر ${s.lowRateDays} أيام.`, to: '/production' });
  // نفوق حديث
  const deaths = active(d.flock).filter((e) => (e.type === 'death' || e.type === 'cull') && e.date > addDays(date, -7) && e.date <= date);
  if (deaths.length)
    out.push({ level: 'bad', title: 'نفوق / استبعاد', text: `${deaths.reduce((a, e) => a + e.count, 0)} خلال آخر 7 أيام. العدد الحي الآن ${live}.`, to: '/flock' });
  // مخزون البيض
  const stock = eggStock(d, date);
  if (stock < 0)
    out.push({ level: 'bad', title: 'فرق في مخزون البيض', text: `الرصيد المحسوب سالب (${stock}). راجع المبيعات أو سجّل تسوية جرد.`, to: '/stock' });
  else if (stock <= s.eggAlertEggs)
    out.push({ level: 'warn', title: 'مخزون البيض منخفض', text: `المتاح ${stock} بيضة فقط.`, to: '/stock' });
  // آجل غير محصل
  const due = active(d.sales).filter((x) => saleDue(d, x) > 0);
  if (due.length) {
    const total = due.reduce((a, x) => a + saleDue(d, x), 0);
    const customers = new Set(due.map((x) => x.customer || '—')).size;
    out.push({ level: 'warn', title: 'آجل غير محصّل', text: `${(total / 1000).toFixed(3)} ر.ع على ${customers} عميل.`, to: '/sales' });
  }
  // تذكيرات
  for (const r of active(d.reminders).filter((r) => !r.done && r.date <= addDays(date, 14)))
    out.push({ level: r.date < date ? 'bad' : 'info', title: 'تذكير', text: `${r.title} — ${r.date}`, to: '/settings' });
  return out;
};

/** إنتاج آخر N يوم للرسم البياني */
export const productionSeries = (d: Data, to: ISODate, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const day = addDays(to, i - n + 1);
    const p = productionOn(d, day);
    const live = liveHens(d, day);
    return { date: day, total: p?.total ?? null, rate: p ? productionRate(p.total, live) : null };
  });

export const monthlySeries = (d: Data, to: ISODate, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const base = new Date(Number(to.slice(0, 4)), Number(to.slice(5, 7)) - 1 - (n - 1 - i), 1);
    const from = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-01`;
    const end = from.slice(0, 8) + String(daysInMonth(from)).padStart(2, '0');
    const r = report(d, from, end > to ? to : end);
    return { month: monthStart(from), revenue: r.revenue, costs: r.feedCost + r.opex, produced: r.produced };
  });
