import { useState } from 'react';
import { store, useData } from '../data/store';
import { balanceSheet, CAPITAL_LABEL, capitalSign, cashFlow, incomeStatement } from '../domain/finance';
import type { CapitalType } from '../domain/types';
import { active, damagedEggs, feedCost, feedKgOn, liveHens, productionOn, productionRate, report, saleEggs, saleTotal, sellableAdded, eggStock } from '../domain/calc';
import { eachDay, fmtDate, monthEnd, monthStart, today, yearEnd, yearStart } from '../domain/dates';
import { num, omr } from '../domain/money';
import { CancelBtn, Empty, Field, NumIn, PAY_LABEL, downloadCSV, toast } from '../components/ui';
import { toBaisa } from '../domain/money';

type Period = 'day' | 'month' | 'year' | 'custom';
type View = 'summary' | 'income' | 'cash' | 'balance' | 'capital';
const VIEWS: [View, string][] = [['summary', 'الملخص'], ['income', 'قائمة الدخل'], ['cash', 'التدفقات النقدية'], ['balance', 'الميزانية العمومية'], ['capital', 'رأس المال والتمويل']];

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
  const [view, setView] = useState<View>('summary');
  const is = incomeStatement(d, from, to);
  const cf = cashFlow(d, from, to);
  const bs = balanceSheet(d, to);
  const s = d.settings;
  const title = `تقرير ${fmtDate(from)}${from !== to ? ' — ' + fmtDate(to) : ''}`;

  const exportCSV = () => {
    const rows: (string | number)[][] = [[title], [], ['البند', 'القيمة'],
      ['البيض المنتج', r.produced], ['الصالح', r.good], ['التالف', r.damaged], ['الاستهلاك الداخلي', r.internal], ['متوسط نسبة الإنتاج %', r.avgRate.toFixed(1)],
      ['البيض المباع', r.soldEggs], ['العبوات المباعة', r.soldPacks.toFixed(2)], ['إيراد المبيعات', omr(r.revenue)], ['إيرادات أخرى', omr(r.otherIncome)],
      ['العلف المستهلك كجم', r.feedKg.toFixed(1)], ['تكلفة العلف', omr(r.feedCost)], ['مجمل الربح', omr(r.grossProfit)], ['الإيجار', omr(r.rent)],
      ...Object.entries(r.byCategory).map(([k, v]) => [k, omr(v)]), ['المصروفات التشغيلية', omr(r.opex)], ['صافي الربح التقديري', omr(r.netProfit)],
      ['تكلفة البيضة', (r.costPerEgg / 1000).toFixed(3)], ['تكلفة العبوة', (r.costPerPack / 1000).toFixed(3)], ['مخزون نهاية الفترة', r.stockEnd],
      [], ['قائمة الدخل'], ['المبيعات', omr(is.revenue)], ['إيرادات أخرى', omr(is.otherIncome)], ['تكلفة العلف', omr(-is.feedExpense)], ['مجمل الربح', omr(is.grossProfit)],
      ...(is.rent ? [['الإيجار', omr(-is.rent)]] : []), ...Object.entries(is.byCategory).map(([k, v]) => [k, omr(-v)]), ['صافي الربح', omr(is.netProfit)],
      [], ['التدفقات النقدية'], ['صافي التشغيل', omr(cf.operating)], ['صافي الاستثمار', omr(cf.investing)], ['صافي التمويل', omr(cf.financing)], ['النقد أول الفترة', omr(cf.opening)], ['النقد آخر الفترة', omr(cf.closing)],
      [], [`الميزانية العمومية في ${to}`], ['النقد', omr(bs.cash)], ['ذمم العملاء', omr(bs.receivables)], ['مخزون العلف', omr(bs.feedInventory)], ['إيجار مدفوع مقدماً', omr(bs.prepaidRent)], ['الأصول الثابتة', omr(bs.fixedAssets)], ['إجمالي الأصول', omr(bs.totalAssets)],
      ['القروض', omr(bs.loans)], ['إيجار مستحق', omr(bs.rentPayable)], ['إجمالي الالتزامات', omr(bs.totalLiabilities)], ['رأس المال', omr(bs.capital)], ['المسحوبات', omr(-bs.drawings)], ['الأرباح المحتجزة', omr(bs.retained)], ['إجمالي حقوق الملكية', omr(bs.totalEquity)], ['الالتزامات + حقوق الملكية', omr(bs.totalLE)],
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
      <div className="actions no-print" style={{ flexWrap: 'nowrap', overflowX: 'auto', paddingBottom: 2 }}>
        {VIEWS.map(([k, l]) => <button key={k} className={`pill${view === k ? ' on' : ''}`} style={{ whiteSpace: 'nowrap' }} onClick={() => setView(k)}>{l}</button>)}
      </div>
      <h2 style={{ fontSize: 18 }}>{view === 'balance' ? `الميزانية العمومية كما في ${fmtDate(to)}` : title} {view !== 'balance' && <span className="sub">({r.days} يوم)</span>}</h2>
      {view === 'income' && <IncomeView is={is} />}
      {view === 'cash' && <CashView cf={cf} />}
      {view === 'balance' && <BalanceView bs={bs} />}
      {view === 'capital' && <CapitalView />}
      {view === 'summary' && <>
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
      </>}
    </>
  );
}

const Row = ({ l, v, bold, neg }: { l: string; v: number; bold?: boolean; neg?: boolean }) => (
    <tr><th scope="row" style={{ background: '#fff', color: 'var(--ink)', fontWeight: bold ? 700 : 500 }}>{l}</th><td style={{ fontWeight: bold ? 700 : 400, textAlign: 'left' }}>{neg ? `(${omr(v)})` : omr(v)}</td></tr>
  );

const Line = ({ l, v, bold, neg, sub, top }: { l: string; v: number; bold?: boolean; neg?: boolean; sub?: boolean; top?: boolean }) => (
  <tr style={top ? { borderTop: '2px solid var(--line)' } : undefined}>
    <th scope="row" style={{ background: '#fff', color: sub ? 'var(--muted)' : 'var(--ink)', fontWeight: bold ? 700 : 500, paddingInlineStart: sub ? 22 : undefined }}>{l}</th>
    <td style={{ fontWeight: bold ? 700 : 400, textAlign: 'left', whiteSpace: 'nowrap', color: v < 0 || (neg && v) ? 'var(--red-t)' : undefined }}>{neg && v ? `(${omr(v)})` : v < 0 ? `(${omr(-v)})` : omr(v)}</td>
  </tr>
);
const Section = ({ t }: { t: string }) => <tr><td colSpan={2} style={{ background: 'var(--bg)', fontWeight: 700, color: 'var(--green-d)' }}>{t}</td></tr>;

const IncomeView = ({ is }: { is: ReturnType<typeof incomeStatement> }) => (
  <div className="card">
    <table className="t"><tbody>
      <Section t="الإيرادات" />
      <Line l="مبيعات البيض" v={is.revenue} sub />
      {is.otherIncome > 0 && <Line l="إيرادات أخرى" v={is.otherIncome} sub />}
      <Line l="إجمالي الإيرادات" v={is.totalRevenue} bold />
      <Section t="تكلفة الإنتاج" />
      <Line l="مخزون العلف أول الفترة" v={is.feedInvStart} sub />
      <Line l="+ مشتريات العلف" v={is.feedPurchases} sub />
      <Line l="− مخزون العلف آخر الفترة" v={is.feedInvEnd} sub />
      <Line l="تكلفة العلف المستهلك" v={is.feedExpense} neg />
      <Line l="مجمل الربح" v={is.grossProfit} bold top />
      <Section t="المصروفات التشغيلية" />
      {is.rent > 0 && <Line l="الإيجار (المحمّل على الفترة)" v={is.rent} neg sub />}
      {Object.entries(is.byCategory).map(([k, v]) => <Line key={k} l={k} v={v} neg sub />)}
      <Line l="إجمالي المصروفات التشغيلية" v={is.opex} neg bold />
    </tbody>
    <tfoot><tr><td>صافي الربح (الخسارة)</td><td style={{ textAlign: 'left', color: is.netProfit < 0 ? 'var(--red-t)' : 'var(--green-t)' }}>{is.netProfit < 0 ? `(${omr(-is.netProfit)})` : omr(is.netProfit)}</td></tr></tfoot></table>
    <div className="note" style={{ marginTop: 10 }}>العلف يُقيَّم بسعر الكيس في الإعدادات. شراء الأصول والدجاج يظهر في الميزانية وليس مصروفاً (بدون إهلاك حالياً). رأس المال والقروض لا تدخل في الربح.</div>
  </div>
);

const CashView = ({ cf }: { cf: ReturnType<typeof cashFlow> }) => (
  <div className="card">
    <table className="t"><tbody>
      <Section t="الأنشطة التشغيلية" />
      <Line l="المحصّل من العملاء" v={cf.fromCustomers} sub />
      {cf.otherIncome > 0 && <Line l="إيرادات أخرى" v={cf.otherIncome} sub />}
      <Line l="المدفوع لشراء العلف" v={cf.feedPaid} neg sub />
      <Line l="المصروفات المدفوعة" v={cf.expensesPaid} neg sub />
      <Line l="صافي النقد من التشغيل" v={cf.operating} bold />
      <Section t="الأنشطة الاستثمارية" />
      <Line l="شراء أصول وتجهيزات ودجاج" v={cf.assetsPaid} neg sub />
      <Line l="صافي النقد من الاستثمار" v={cf.investing} bold />
      <Section t="الأنشطة التمويلية" />
      <Line l="رأس مال مضاف" v={cf.capitalIn} sub />
      <Line l="مسحوبات المالك" v={cf.drawings} neg sub />
      <Line l="قروض مستلمة" v={cf.loansIn} sub />
      <Line l="سداد قروض" v={cf.loansRepaid} neg sub />
      <Line l="صافي النقد من التمويل" v={cf.financing} bold />
      <Line l="صافي التغير في النقد" v={cf.net} bold top />
      <Line l="النقد أول الفترة" v={cf.opening} />
    </tbody>
    <tfoot><tr><td>النقد آخر الفترة</td><td style={{ textAlign: 'left' }}>{cf.closing < 0 ? `(${omr(-cf.closing)})` : omr(cf.closing)}</td></tr></tfoot></table>
    {cf.closing < 0 && <div className="alert err" style={{ marginTop: 10 }}>النقد بالسالب: يعني إن فيه مصاريف مدفوعة ما سُجّل لها رأس مال. أضف رأس المال من «رأس المال والتمويل».</div>}
  </div>
);

const BalanceView = ({ bs }: { bs: ReturnType<typeof balanceSheet> }) => (
  <div className="row">
    <div className="card" style={{ flex: '1 1 320px' }}>
      <table className="t"><tbody>
        <Section t="الأصول المتداولة" />
        <Line l="النقد والبنك" v={bs.cash} sub />
        <Line l="ذمم العملاء (آجل)" v={bs.receivables} sub />
        <Line l="مخزون العلف" v={bs.feedInventory} sub />
        {bs.prepaidRent > 0 && <Line l="إيجار مدفوع مقدماً" v={bs.prepaidRent} sub />}
        <Line l="إجمالي الأصول المتداولة" v={bs.currentAssets} bold />
        <Section t="الأصول الثابتة" />
        <Line l="أصول وتجهيزات ودجاج (بالتكلفة)" v={bs.fixedAssets} sub />
      </tbody>
      <tfoot><tr><td>إجمالي الأصول</td><td style={{ textAlign: 'left' }}>{omr(bs.totalAssets)}</td></tr></tfoot></table>
    </div>
    <div className="card" style={{ flex: '1 1 320px' }}>
      <table className="t"><tbody>
        <Section t="الالتزامات" />
        <Line l="قروض" v={bs.loans} sub />
        {bs.rentPayable > 0 && <Line l="إيجار مستحق" v={bs.rentPayable} sub />}
        <Line l="إجمالي الالتزامات" v={bs.totalLiabilities} bold />
        <Section t="حقوق الملكية" />
        <Line l="رأس المال" v={bs.capital} sub />
        <Line l="مسحوبات المالك" v={bs.drawings} neg sub />
        <Line l="الأرباح (الخسائر) المحتجزة" v={bs.retained} sub />
        <Line l="إجمالي حقوق الملكية" v={bs.totalEquity} bold />
      </tbody>
      <tfoot><tr><td>الالتزامات + حقوق الملكية</td><td style={{ textAlign: 'left' }}>{omr(bs.totalLE)}</td></tr></tfoot></table>
      <div className={`alert ${bs.diff === 0 ? 'info' : 'err'}`} style={{ marginTop: 10 }}>{bs.diff === 0 ? '✓ الميزانية متوازنة' : `فرق ${omr(bs.diff)}`}</div>
    </div>
  </div>
);

const CapitalView = () => {
  const d = useData();
  const t = today();
  const [f, setF] = useState({ date: t, type: 'capital' as CapitalType, amount: '', method: 'cash' as 'cash' | 'transfer', notes: '' });
  const save = () => {
    const amount = toBaisa(f.amount);
    if (!amount) return toast('أدخل المبلغ');
    store.add('capital', { date: f.date, type: f.type, amount, method: f.method, notes: f.notes.trim() || undefined }, `${CAPITAL_LABEL[f.type]}: ${omr(amount)}`);
    toast('تم الحفظ');
    setF({ ...f, amount: '', notes: '' });
  };
  const list = [...(d.capital ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="row">
      <div className="card form" style={{ flex: '1 1 320px' }}>
        <h2>حركة مالية جديدة</h2>
        <div className="g2">
          {(Object.keys(CAPITAL_LABEL) as CapitalType[]).map((k) => (
            <button key={k} className={`pill${f.type === k ? ' on' : ''}`} onClick={() => setF({ ...f, type: k })}>{CAPITAL_LABEL[k]}</button>
          ))}
        </div>
        <div className="g2">
          <Field label="التاريخ"><input className="in" type="date" value={f.date} max={t} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="المبلغ (ر.ع)"><NumIn decimals value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
          <Field label="الطريقة"><select className="in" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as 'cash' | 'transfer' })}><option value="cash">نقد</option><option value="transfer">تحويل</option></select></Field>
          <Field label="ملاحظات (اختياري)"><input className="in" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        </div>
        <button className="btn" onClick={save}>حفظ الحركة</button>
        <div className="note">رأس المال: المبلغ اللي يدخله المالك للمشروع. المسحوبات: ما يأخذه المالك لنفسه. القرض وسداده يظهران في الالتزامات.</div>
      </div>
      <div className="card" style={{ flex: '1 1 380px' }}>
        <h2>سجل الحركات</h2>
        {list.length === 0 ? <Empty>لا توجد حركات بعد. ابدأ بإضافة رأس المال.</Empty> : (
          <table className="t"><thead><tr><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>الطريقة</th><th /></tr></thead>
            <tbody>{list.map((x) => (
              <tr key={x.id} style={x.cancelled ? { opacity: 0.45, textDecoration: 'line-through' } : undefined}>
                <td>{fmtDate(x.date)}</td><td>{CAPITAL_LABEL[x.type]}{x.notes && <div className="sub">{x.notes}</div>}</td>
                <td style={{ color: capitalSign(x.type) < 0 ? 'var(--red-t)' : undefined }}>{omr(x.amount)}</td><td>{PAY_LABEL[x.method]}</td>
                <td>{!x.cancelled && <CancelBtn col="capital" id={x.id} />}</td>
              </tr>
            ))}</tbody></table>
        )}
      </div>
    </div>
  );
};
