import { describe, expect, it } from 'vitest';
import { demoData, emptyData } from '../data/defaults';
import { balanceSheet, cashFlow, incomeStatement } from './finance';
import type { Data } from './types';

const meta = { createdAt: '2026-01-01T00:00:00Z', createdBy: 't' };

describe('القوائم المالية', () => {
  const base = demoData(emptyData(), '2026-12-18');
  const d: Data = {
    ...base,
    settings: { ...base.settings, feedBagPrice: base.settings.feedBagPrice + 500 },
    capital: [
      { id: 'c1', ...meta, date: '2026-11-20', type: 'capital', amount: 500000, method: 'cash' },
      { id: 'c2', ...meta, date: '2026-12-05', type: 'loan', amount: 200000, method: 'transfer' },
      { id: 'c3', ...meta, date: '2026-12-10', type: 'repay', amount: 50000, method: 'transfer' },
      { id: 'c4', ...meta, date: '2026-12-12', type: 'drawing', amount: 30000, method: 'cash' },
    ],
  };
  it('الميزانية متوازنة في كل تاريخ', () => {
    for (const day of ['2026-11-15', '2026-12-01', '2026-12-10', '2026-12-18', '2027-03-01']) {
      expect(balanceSheet(d, day).diff).toBe(0);
    }
  });
  it('النقد الختامي في التدفقات = النقد في الميزانية', () => {
    const cf = cashFlow(d, '2026-12-01', '2026-12-18');
    expect(cf.closing).toBe(balanceSheet(d, '2026-12-18').cash);
    expect(cf.financing).toBe(200000 - 50000 - 30000);
  });
  it('ربح الفترات يجمع إلى الربح التراكمي', () => {
    const a = incomeStatement(d, null, '2026-11-30').netProfit;
    const b = incomeStatement(d, '2026-12-01', '2026-12-18').netProfit;
    expect(a + b).toBe(incomeStatement(d, null, '2026-12-18').netProfit);
  });
  it('رأس المال لا يدخل في الربح', () => {
    const { capital: _c, ...rest } = d;
    void _c;
    expect(incomeStatement({ ...rest, capital: [] } as Data, null, '2026-12-18').netProfit).toBe(incomeStatement(d, null, '2026-12-18').netProfit);
  });
});
