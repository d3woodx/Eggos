import { describe, expect, it } from 'vitest';
import { emptyData } from '../data/defaults';
import type { Data } from './types';
import { eggStock, feedBalanceKg, feedConsumedKg, feedCost, liveHens, productionRate, rentAccrual, report, saleTotal, standardFeedKg, expectedProduction } from './calc';

let n = 0;
const m = () => ({ id: String(++n), createdAt: '', createdBy: 't' });
const base = (): Data => {
  const d = emptyData();
  d.flock.push({ ...m(), date: '2026-12-01', type: 'purchase', count: 100 });
  return d;
};

describe('معايير القبول من وثيقة المتطلبات', () => {
  it('يحسب نسبة الإنتاج بشكل صحيح (80 صالحة + 2 مكسورة عند 100 دجاجة = 82%)', () => {
    const d = base();
    d.production.push({ ...m(), date: '2026-12-01', total: 82, broken: 2, dirty: 0, internal: 0 });
    expect(productionRate(82, liveHens(d, '2026-12-01'))).toBe(82);
    expect(expectedProduction(100, 80)).toBe(80);
  });

  it('عند تسجيل نفوق ينخفض عدد القطيع الحي ابتداءً من التاريخ المحدد', () => {
    const d = base();
    d.flock.push({ ...m(), date: '2026-12-10', type: 'death', count: 1 });
    expect(liveHens(d, '2026-12-09')).toBe(100);
    expect(liveHens(d, '2026-12-10')).toBe(99);
  });

  it('عند تسجيل استهلاك العلف ينخفض الرصيد وتظهر تكلفته', () => {
    const d = base();
    d.settings.annualRent = 450000;
    d.feedPurchases.push({ ...m(), date: '2026-12-01', feedType: 'x', bagKg: 50, bags: 7, bagPrice: 11000 });
    expect(standardFeedKg(100, 110)).toBeCloseTo(11);
    expect(feedBalanceKg(d, '2026-12-01')).toBeCloseTo(339);
    d.feedUsage.push({ ...m(), date: '2026-12-02', kg: 12 });
    expect(feedBalanceKg(d, '2026-12-02')).toBeCloseTo(327);
    expect(feedCost(feedConsumedKg(d, '2026-12-01', '2026-12-02'), d.settings)).toBe(5060); // 23 كجم × 0.220
  });

  it('بيع 3 عبوات × 15 ينقص المخزون 45 بيضة ويسجل إيراد 3 ريالات', () => {
    const d = base();
    d.production.push({ ...m(), date: '2026-12-01', total: 82, broken: 2, dirty: 0, internal: 0 });
    const sale = { ...m(), date: '2026-12-01', unit: 'pack' as const, qty: 3, unitPrice: 1000, discount: 0, method: 'cash' as const, paid: 3000 };
    expect(eggStock(d, '2026-12-01')).toBe(80);
    d.sales.push(sale);
    expect(eggStock(d, '2026-12-01')).toBe(35);
    expect(saleTotal(sale)).toBe(3000);
  });

  it('البيض المكسور والتالف والداخلي لا يُحسب ضمن المخزون القابل للبيع', () => {
    const d = base();
    d.production.push({ ...m(), date: '2026-12-01', total: 90, broken: 3, dirty: 2, internal: 4 });
    expect(eggStock(d, '2026-12-01')).toBe(81);
  });

  it('الإيجار 450 سنوياً يظهر 37.500 لشهر كامل', () => {
    const d = emptyData();
    d.settings.annualRent = 450000;
    expect(rentAccrual(d.settings, '2026-12-01', '2026-12-31')).toBe(37500);
    expect(rentAccrual(d.settings, '2026-01-01', '2026-12-31')).toBe(450000);
  });

  it('تقرير الشهر يطابق العمليات: إيراد − علف − مصروفات = صافي الربح', () => {
    const d = base();
    d.settings.annualRent = 450000;
    d.feedPurchases.push({ ...m(), date: '2026-12-01', feedType: 'x', bagKg: 50, bags: 7, bagPrice: 11000 });
    for (let i = 1; i <= 30; i++) {
      const date = `2026-11-${String(i).padStart(2, '0')}`;
      void date;
    }
    d.sales.push({ ...m(), date: '2026-12-05', unit: 'pack', qty: 160, unitPrice: 1000, discount: 0, method: 'cash', paid: 160000 });
    d.expenses.push({ ...m(), date: '2026-12-05', category: 'أخرى', description: '', amount: 30000, method: 'cash' });
    d.expenses.push({ ...m(), date: '2026-12-01', category: 'إيجار', description: 'دفعة سنوية', amount: 450000, method: 'cash' });
    const r = report(d, '2026-12-01', '2026-12-30');
    expect(r.revenue).toBe(160000);
    expect(r.feedCost).toBe(72600); // 330 كجم × 0.220
    expect(r.expenses).toBe(30000); // دفعة الإيجار لا تُحتسب مرتين
    expect(r.rent).toBe(36290); // 30 يوماً من 31 في ديسمبر
    expect(r.netProfit).toBe(160000 - 72600 - 30000 - 36290);
  });

  it('تغيير السعر من الإعدادات ينعكس دون تعديل برمجي', () => {
    const d = base();
    d.settings.packPrice = 1200;
    expect(saleTotal({ qty: 3, unitPrice: d.settings.packPrice, discount: 100 })).toBe(3500);
  });
});
