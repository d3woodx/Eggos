import { useState } from 'react';
import { useData } from '../data/store';
import { active, damagedEggs, feedCost, feedKgOn, liveHens, productionOn, productionRate, report, saleEggs, saleTotal, sellableAdded, eggStock } from '../domain/calc';
import { eachDay, fmtDate, monthEnd, monthStart, today, yearEnd, yearStart } from '../domain/dates';
import { num, omr } from '../domain/money';
import { downloadCSV } from '../components/ui';

type Period = 'day' | 'month' | 'year' | 'custom';

export default function Reports() {
  const d = useData();
  const t = today();
  const [period, setPeriod] = useState<Period>('month');
  const [day, setDay] = useState(t);
  const [month, setMonth] = useState(t.slice(0, 7));
  const [year, setYear] = useState(t.slice(0, 4));
  const [range, setRange] = useState({ from: monthStart(t), to: t });
  const clip = (x: string) => (x > t ? t : x);
  const [from, to] =
    period === 'day' ? [day, day]
    : period === 'month' ? [month + '-01', clip(monthEnd(month + '-01'))]
    : period === 'year' ? [yearStart(year + '-01-01'), clip(yearEnd(year + '-01-01'))]
    : [range.from, range.to];
  const r = report(d, from, to);
  const s = d.settings;
  const title = `تقرير ${fmtDate(from)}${from !== to ? ' — ' + fmtDate(to) : ''}`;

  const exportCSV = () => {
    const rows: (string | number)[][] = [[title], [], ['البند', 'القيمة'],
      ['البيض المنتج', r.produced], ['الصالح', r.good], ['التالف', r.damaged], ['الاستهلاك الداخلي', r.internal], ['متوسط نسبة الإنتاج %', r.avgRate.toFixed(1)],
      ['البيض المباع', r.soldEggs], ['العبوات المباعة', r.soldPacks.toFixed(2)], ['إيراد المبيعات', omr(r.revenue)], ['إيرادات أخرى', omr(r.otherIncome)],
      ['العلف المستهلك كجم', r.feedKg.toFixed(1)], ['تكلفة العلف', omr(r.feedCost)], ['مجمل الربح', omr(r.grossProfit)], ['الإيجار', omr(r.rent)],
      ...Object.entries(r.byCategory).map(([k, v]) => [k, omr(v)]), ['المصروفات التشغيلية', omr(r.opex)], ['صافي الربح التقديري', omr(r.netProfit)],
      ['تكلفة البيضة', (r.costPerEgg / 1000).toFixed(3)], ['تكلفة العبوة', (r.costPerPack / 1000).toFixed(3)], ['مخزون نهاية الفترة', r.stockEnd],
      [], ['التاريخ', 'الدجاج الحي', 'المنتج', 'التالف', 'الداخلي', 'للمخزون', 'النسبة %', 'المباع (بيض)', 'الإيراد', 'علف كجم', 'تكلفة العلف', 'المصروفات', 'رصيد البيض']];
    for (const x of eachDay(from, to)) {
      const p = productionOn(d, x);
      const live = liveHens(d, x);
      const sales = active(d.sales).filter((y) => y.date === x);
      const exp = active(d.expenses).filter((y) => y.date === x).reduce((a, y) => a + y.amount, 0);
      const kg = feedKgOn(d, x);
      rows.push([x, live, p?.total ?? '', p ? damagedEggs(p) : '', p?.internal ?? '', p ? sellableAdded(p) : '', p ? productionRate(p.total, live).toFixed(1) : '',
        sales.reduce((a, y) => a + saleEggs(y, s.packSize), 0), omr(sales.reduce((a, y) => a + saleTotal(y), 0)), kg.toFixed(1), omr(feedCost(kg, s)), omr(exp), eggStock(d, x)]);
    }
    downloadCSV(`تقرير-${from}-${to}.csv`, rows);
  };


  return (
    <>
      <div className="actions no-print">
        {([['day', 'يومي'], ['month', 'شهري'], ['year', 'سنوي'], ['custom', 'فترة مخصصة']] as [Period, string][]).map(([k, l]) => (
          <button key={k} className={`pill${period === k ? ' on' : ''}`} onClick={() => setPeriod(k)}>{l}</button>
        ))}
        {period === 'day' && <input className="in" style={{ width: 180 }} type="date" value={day} max={t} onChange={(e) => setDay(e.target.value)} />}
        {period === 'month' && <input className="in" style={{ width: 180 }} type="month" value={month} max={t.slice(0, 7)} onChange={(e) => setMonth(e.target.value)} />}
        {period === 'year' && <input className="in" style={{ width: 120 }} type="number" value={year} onChange={(e) => setYear(e.target.value)} />}
        {period === 'custom' && <>
          <input className="in" style={{ width: 170 }} type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
          <input className="in" style={{ width: 170 }} type="date" value={range.to} max={t} onChange={(e) => setRange({ ...range, to: e.target.value })} />
        </>}
        <div style={{ flex: 1 }} />
        <button className="btn2" onClick={exportCSV}>تصدير Excel</button>
        <button className="btn2" onClick={() => window.print()}>PDF / طباعة</button>
      </div>
      <h2 style={{ fontSize: 18 }}>{title} <span className="sub">({r.days} يوم)</span></h2>
      <div className="row">
        <div className="card" style={{ flex: '1 1 380px' }}>
          <h2>قائمة الربح التشغيلي</h2>
          <table className="t">
            <tbody>
              <Row l={`إيراد المبيعات (${num(r.soldPacks, r.soldPacks % 1 ? 1 : 0)} عبوة)`} v={r.revenue} />
              {r.otherIncome > 0 && <Row l="إيرادات أخرى" v={r.otherIncome} />}
              <Row l={`تكلفة العلف المستهلك (${num(r.feedKg, 1)} كجم)`} v={r.feedCost} neg />
              <Row l="مجمل الربح" v={r.grossProfit} bold />
              {r.rent > 0 && <Row l="الإيجار (مكافئ)" v={r.rent} neg />}
              {Object.entries(r.byCategory).map(([k, v]) => <Row key={k} l={k} v={v} neg />)}
            </tbody>
            <tfoot><tr><td>صافي الربح التقديري</td><td style={{ textAlign: 'left', color: r.netProfit < 0 ? 'var(--red-t)' : 'var(--green-t)' }}>{omr(r.netProfit)}</td></tr></tfoot>
          </table>
          <div className="note" style={{ marginTop: 10 }}>لا يشمل تكلفة التأسيس (المحاكر، السقف، شراء الدجاج) ولا قيمة وقت المالك. الأرقام تقديرية وليست ربحاً مضموناً.</div>
        </div>
        <div className="card" style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ margin: 0 }}>مؤشرات الفترة</h2>
          <div className="g2" style={{ gap: 12 }}>
            <div className="box"><div className="sub">متوسط نسبة الإنتاج</div><b style={{ fontSize: 20 }}>{r.avgRate.toFixed(1)}%</b></div>
            <div className="box"><div className="sub">نسبة التالف</div><b style={{ fontSize: 20 }}>{r.produced ? ((r.damaged / r.produced) * 100).toFixed(1) : '0.0'}%</b></div>
            <div className="box"><div className="sub">تكلفة البيضة</div><b style={{ fontSize: 20 }}>{(r.costPerEgg / 1000).toFixed(3)}</b></div>
            <div className="box"><div className="sub">تكلفة العبوة</div><b style={{ fontSize: 20 }}>{(r.costPerPack / 1000).toFixed(3)}</b></div>
          </div>
          <div className="note">أساس تكلفة البيضة: (العلف + المصروفات التشغيلية) ÷ البيض {s.costBasis === 'sold' ? 'المباع' : 'الصالح المنتج'} ({num(r.costBasisEggs)}). يمكن تغييره من الإعدادات.</div>
        </div>
      </div>
      <div className="row">
        <div className="card" style={{ flex: '1 1 300px' }}>
          <h2>الإنتاج والمخزون</h2>
          <table className="t"><tbody>
            <tr><td>البيض المنتج</td><td>{num(r.produced)}</td></tr>
            <tr><td>الصالح</td><td>{num(r.good)}</td></tr>
            <tr><td>المكسور / المتسخ</td><td>{num(r.damaged)}</td></tr>
            <tr><td>الاستهلاك الداخلي</td><td>{num(r.internal)}</td></tr>
            <tr><td>المباع</td><td>{num(r.soldEggs)} بيضة</td></tr>
            <tr><td>مخزون نهاية الفترة</td><td>{num(r.stockEnd)} بيضة</td></tr>
            <tr><td>متوسط الدجاج الحي</td><td>{num(r.avgLive, 1)}</td></tr>
          </tbody></table>
        </div>
        <div className="card" style={{ flex: '1 1 300px' }}>
          <h2>التدفق النقدي (منفصل عن الربح)</h2>
          <table className="t"><tbody>
            <tr><td>نقد داخل (مبيعات محصّلة + تحصيل آجل + إيرادات أخرى)</td><td>{omr(r.cashIn)}</td></tr>
            <tr><td>نقد خارج (علف مشترى + مصروفات + أصول)</td><td>{omr(r.cashOut)}</td></tr>
            <tr><td>منها أصول وتجهيزات</td><td>{omr(r.assets)}</td></tr>
            <tr><td><b>صافي التدفق النقدي</b></td><td><b>{omr(r.cashIn - r.cashOut)}</b></td></tr>
            <tr><td>آجل غير محصّل (حتى نهاية الفترة)</td><td>{omr(r.dueTotal)}</td></tr>
          </tbody></table>
          <div className="note" style={{ marginTop: 10 }}>شراء العلف مقدماً أو دفع الإيجار سنوياً يقلل النقد المتاح دون أن يظهر كاملاً في ربح الشهر.</div>
        </div>
      </div>
    </>
  );
}

const Row = ({ l, v, bold, neg }: { l: string; v: number; bold?: boolean; neg?: boolean }) => (
    <tr><th scope="row" style={{ background: '#fff', color: 'var(--ink)', fontWeight: bold ? 700 : 500 }}>{l}</th><td style={{ fontWeight: bold ? 700 : 400, textAlign: 'left' }}>{neg ? `(${omr(v)})` : omr(v)}</td></tr>
  );
