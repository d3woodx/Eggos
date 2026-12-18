import { useState } from 'react';
import { store, useData } from '../data/store';
import { active, eggStock, goodEggs, saleEggs, stockMoves } from '../domain/calc';
import { fmtDate, monthStart, today, monthName } from '../domain/dates';
import { num } from '../domain/money';
import { Empty, Field, NumIn, toast } from '../components/ui';

export default function Stock() {
  const d = useData();
  const t = today();
  const s = d.settings;
  const from = monthStart(t);
  const opening = eggStock(d, prevDay(from));
  const prod = active(d.production).filter((p) => p.date >= from && p.date <= t);
  const good = prod.reduce((a, p) => a + goodEggs(p), 0);
  const internal = prod.reduce((a, p) => a + p.internal, 0);
  const damaged = prod.reduce((a, p) => a + p.broken + p.dirty, 0);
  const sold = active(d.sales).filter((x) => x.date >= from && x.date <= t).reduce((a, x) => a + saleEggs(x, s.packSize), 0);
  const adj = active(d.adjustments).filter((x) => x.date >= from && x.date <= t).reduce((a, x) => a + x.eggs, 0);
  const stock = eggStock(d, t);
  const [f, setF] = useState({ date: t, counted: '', reason: 'جرد فعلي' });
  const moves = stockMoves(d).slice(0, 60);

  const saveCount = () => {
    const counted = parseInt(f.counted, 10);
    if (!(counted >= 0)) return toast('أدخل العدد الفعلي');
    const diff = counted - eggStock(d, f.date);
    if (!diff) return toast('لا يوجد فرق — المخزون مطابق');
    store.add('adjustments', { date: f.date, eggs: diff, reason: `${f.reason} (المحسوب ${eggStock(d, f.date)}، الفعلي ${counted})` }, `تسوية ${diff}`);
    toast(`سُجّلت تسوية ${diff > 0 ? '+' : ''}${diff} بيضة`);
    setF({ ...f, counted: '' });
  };


  return (
    <>
      <div className="card">
        <h2>معادلة الرصيد — {monthName(t)}</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontSize: 15 }}>
          <Box l="أول المدة" v={num(opening)} /><span>+</span>
          <Box l="صالح منتج" v={num(good)} /><span>−</span>
          <Box l="مبيعات" v={num(sold)} /><span>−</span>
          <Box l="استهلاك داخلي" v={num(internal)} />
          {adj !== 0 && <><span>{adj > 0 ? '+' : '−'}</span><Box l="تسويات" v={num(Math.abs(adj))} /></>}
          <span>=</span>
          <Box dark l="المتاح" v={`${num(stock)} بيضة (${Math.floor(stock / s.packSize)} عبوة)`} />
        </div>
        <div className="note" style={{ marginTop: 10 }}>التالف ({num(damaged)} بيضة مكسورة/متسخة هذا الشهر) يُسجّل عند الإنتاج ولا يدخل الرصيد القابل للبيع.</div>
      </div>
      <div className="row">
        <div className="card form" style={{ flex: '1 1 280px' }}>
          <h2>تسوية جرد / فرق</h2>
          <div className="note">عُدّ البيض الموجود فعلاً، وسيسجّل النظام الفرق مع سببه.</div>
          <Field label="التاريخ"><input className="in" type="date" value={f.date} max={t} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label={`العدد الفعلي (المحسوب: ${eggStock(d, f.date)})`}><NumIn value={f.counted} onChange={(v) => setF({ ...f, counted: v })} /></Field>
          <Field label="السبب"><input className="in" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
          <button className="btn" onClick={saveCount}>تسجيل التسوية</button>
        </div>
        <div className="card" style={{ flex: '2 1 460px' }}>
          <h2>حركات المخزون</h2>
          {moves.length === 0 ? <Empty>لا توجد حركات.</Empty> : (
            <div className="scroll"><table className="t">
              <thead><tr><th>التاريخ</th><th>الحركة</th><th>الكمية</th><th>الرصيد</th><th>المرجع</th></tr></thead>
              <tbody>{moves.map((m, i) => (
                <tr key={i}><td>{fmtDate(m.date)}</td><td>{m.label}</td><td style={{ color: m.eggs < 0 ? 'var(--red-t)' : 'var(--green-t)' }}>{m.eggs > 0 ? '+' : '−'}{Math.abs(m.eggs)}</td><td>{m.balance}</td><td className="sub">{m.ref}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      </div>
    </>
  );
}

const Box = ({ l, v, dark }: { l: string; v: string; dark?: boolean }) => (
    <div style={{ background: dark ? 'var(--green)' : 'var(--bg)', color: dark ? '#fff' : undefined, borderRadius: 10, padding: '10px 14px' }}>{l} <b>{v}</b></div>
  );

function prevDay(iso: string) {
  const [y, m, dd] = iso.split('-').map(Number);
  const x = new Date(y, m - 1, dd - 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
