import { useState } from 'react';
import { store, useData } from '../data/store';
import { active, feedBalanceKg, feedConsumedKg, feedCost, feedCostPerKg, feedPurchaseTotal, liveHens, standardFeedKg, flockStart } from '../domain/calc';
import { fmtDate, monthStart, today } from '../domain/dates';
import { num, omr, toBaisa, fromBaisa } from '../domain/money';
import { CancelBtn, Empty, Field, Kpi, NumIn, int, toast } from '../components/ui';

export default function Feed() {
  const d = useData();
  const s = d.settings;
  const t = today();
  const [p, setP] = useState({ date: t, feedType: 'علف بيّاض', supplier: '', bags: '7', bagKg: String(s.feedBagKg), price: fromBaisa(s.feedBagPrice) });
  const [u, setU] = useState({ date: t, kg: '' });
  const live = liveHens(d, t);
  const perDay = standardFeedKg(live, s.feedGramsPerHen);
  const bal = feedBalanceKg(d, t);
  const consumed = feedConsumedKg(d, monthStart(t), t);
  const full = Math.max(1, bal + consumed);
  const purchaseTotal = feedPurchaseTotal({ bags: int(p.bags), bagPrice: toBaisa(p.price) });

  const savePurchase = () => {
    if (!int(p.bags)) return toast('أدخل عدد الأكياس');
    store.add('feedPurchases', { date: p.date, feedType: p.feedType, supplier: p.supplier || undefined, bags: int(p.bags), bagKg: Number(p.bagKg) || s.feedBagKg, bagPrice: toBaisa(p.price) }, `شراء ${p.bags} أكياس علف`);
    toast('تم حفظ الشراء وأضيف للرصيد');
  };
  const saveUsage = () => {
    const kg = parseFloat(u.kg);
    if (!(kg >= 0)) return toast('أدخل الكمية');
    store.add('feedUsage', { date: u.date, kg }, `استهلاك فعلي ${kg} كجم`);
    toast('تم حفظ الاستهلاك');
    setU({ ...u, kg: '' });
  };

  const moves = [
    ...active(d.feedPurchases).map((x) => ({ id: x.id, col: 'feedPurchases' as const, date: x.date, label: `شراء ${x.bags} أكياس${x.supplier ? ' · ' + x.supplier : ''}`, kg: x.bags * x.bagKg, cost: feedPurchaseTotal(x) })),
    ...active(d.feedUsage).map((x) => ({ id: x.id, col: 'feedUsage' as const, date: x.date, label: 'استهلاك فعلي', kg: -x.kg, cost: feedCost(x.kg, s) })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <>
      <div className="grid-kpi">
        <div className="card kpi">
          <div className="l">رصيد العلف</div>
          <div className="v">{num(bal, 0)} <small>كجم</small></div>
          <div style={{ height: 8, background: 'var(--line2)', borderRadius: 4, marginTop: 10 }}><div style={{ width: `${Math.min(100, Math.max(0, (bal / full) * 100))}%`, height: 8, background: bal <= s.feedAlertKg ? 'var(--red-t)' : 'var(--yolk)', borderRadius: 4 }} /></div>
          <div className="h">≈ {num(bal / s.feedBagKg, 1)} كيس · يكفي ~{perDay ? Math.max(0, Math.floor(bal / perDay)) : '—'} يوماً</div>
        </div>
        <Kpi label="الاستهلاك المعياري" value={num(perDay, 1)} unit="كجم/يوم" hint={`${live} دجاجة × ${s.feedGramsPerHen} غ`} />
        <Kpi label="تكلفة الكيلو" value={(feedCostPerKg(s) / 1000).toFixed(3)} unit="ر.ع" hint={`كيس ${s.feedBagKg} كجم = ${omr(s.feedBagPrice)}`} />
        <Kpi label="مستهلك هذا الشهر" value={num(consumed, 0)} unit="كجم" hint={`تكلفة ${omr(feedCost(consumed, s))} ر.ع`} />
      </div>
      {!flockStart(d) && <div className="alert warn">الاستهلاك المعياري يبدأ من تاريخ أول دفعة دجاج. سجّلها من صفحة القطيع.</div>}
      <div className="row">
        <div className="card form" style={{ flex: '1 1 300px' }}>
          <h2>شراء علف</h2>
          <div className="g2">
            <Field label="التاريخ"><input className="in" type="date" value={p.date} max={t} onChange={(e) => setP({ ...p, date: e.target.value })} /></Field>
            <Field label="المورد"><input className="in" value={p.supplier} onChange={(e) => setP({ ...p, supplier: e.target.value })} /></Field>
          </div>
          <Field label="نوع العلف"><input className="in" value={p.feedType} onChange={(e) => setP({ ...p, feedType: e.target.value })} /></Field>
          <div className="g3">
            <Field label="عدد الأكياس"><NumIn value={p.bags} onChange={(v) => setP({ ...p, bags: v })} /></Field>
            <Field label="وزن الكيس"><NumIn value={p.bagKg} onChange={(v) => setP({ ...p, bagKg: v })} /></Field>
            <Field label="سعر الكيس"><NumIn decimals value={p.price} onChange={(v) => setP({ ...p, price: v })} /></Field>
          </div>
          <div className="box" style={{ fontSize: 14 }}>الإجمالي: <b>{omr(purchaseTotal)} ر.ع</b> · يضاف <b>{num(int(p.bags) * (Number(p.bagKg) || 0))} كجم</b></div>
          <button className="btn" onClick={savePurchase}>حفظ الشراء</button>
        </div>
        <div className="card form" style={{ flex: '1 1 260px' }}>
          <h2>استهلاك فعلي (اختياري)</h2>
          <div className="note">إذا لم تسجّل شيئاً يُحسب الاستهلاك المعياري تلقائياً ({num(perDay, 1)} كجم/يوم). التسجيل الفعلي ليوم ما يحل محل المعياري لذلك اليوم.</div>
          <Field label="التاريخ"><input className="in" type="date" value={u.date} max={t} onChange={(e) => setU({ ...u, date: e.target.value })} /></Field>
          <Field label="الكمية (كجم)"><NumIn decimals value={u.kg} onChange={(v) => setU({ ...u, kg: v })} /></Field>
          <button className="btn2" onClick={saveUsage}>حفظ الاستهلاك</button>
        </div>
      </div>
      <div className="card">
        <h2>حركة العلف</h2>
        {moves.length === 0 ? <Empty>لا توجد مشتريات بعد.</Empty> : (
          <div className="scroll"><table className="t">
            <thead><tr><th>التاريخ</th><th>الحركة</th><th>الكمية</th><th>التكلفة (ر.ع)</th><th></th></tr></thead>
            <tbody>
              <tr><td>{fmtDate(t)}</td><td>استهلاك معياري تراكمي حتى اليوم</td><td>−{num(Math.max(0, active(d.feedPurchases).reduce((a, x) => a + x.bags * x.bagKg, 0) - bal - active(d.feedUsage).reduce((a, x) => a + x.kg, 0)), 1)} كجم</td><td>—</td><td></td></tr>
              {moves.map((m) => (
                <tr key={m.id}><td>{fmtDate(m.date)}</td><td>{m.label}</td><td>{m.kg > 0 ? '+' : '−'}{num(Math.abs(m.kg), 1)} كجم</td><td>{omr(m.cost)}</td><td><CancelBtn col={m.col} id={m.id} /></td></tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
