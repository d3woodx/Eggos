import { useState } from 'react';
import { store, useData } from '../data/store';
import { damagedEggs, expectedProduction, goodEggs, liveHens, productionOn, productionRate, sellableAdded } from '../domain/calc';
import { fmtDate, today } from '../domain/dates';
import { CancelBtn, Empty, Field, NumIn, int, toast } from '../components/ui';

export default function Production() {
  const d = useData();
  const t = today();
  const [f, setF] = useState({ date: t, total: '', broken: '0', dirty: '0', internal: '0', notes: '' });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const live = liveHens(d, f.date);
  const rec = { total: int(f.total), broken: int(f.broken), dirty: int(f.dirty), internal: int(f.internal) };
  const rate = productionRate(rec.total, live);
  const existing = productionOn(d, f.date);
  const invalid = rec.broken + rec.dirty + rec.internal > rec.total;

  const save = () => {
    if (!rec.total) return toast('أدخل إجمالي البيض');
    if (invalid) return toast('التالف + الداخلي أكبر من الإجمالي');
    if (existing) {
      if (!window.confirm(`يوجد تسجيل لهذا اليوم (${existing.total} بيضة). هل تريد استبداله؟ سيُلغى القديم مع حفظ الأثر.`)) return;
      store.cancel('production', existing.id, 'استبدال بتسجيل جديد');
    }
    store.add('production', { date: f.date, ...rec, notes: f.notes || undefined }, `إنتاج ${rec.total} (نسبة ${rate.toFixed(1)}%)`);
    toast('تم حفظ الإنتاج');
    setF({ ...f, total: '', broken: '0', dirty: '0', internal: '0', notes: '' });
  };

  const list = [...d.production].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.cancelled ? 1 : -1));

  return (
    <div className="row">
      <div className="card form" style={{ flex: '1 1 320px' }}>
        <h2>إدخال الإنتاج</h2>
        <Field label="التاريخ"><input className="in" type="date" value={f.date} max={t} onChange={(e) => set('date')(e.target.value)} /></Field>
        <div className="g2">
          <Field label="إجمالي البيض"><NumIn value={f.total} onChange={set('total')} /></Field>
          <Field label="مكسور / تالف"><NumIn value={f.broken} onChange={set('broken')} /></Field>
          <Field label="متسخ / غير صالح"><NumIn value={f.dirty} onChange={set('dirty')} /></Field>
          <Field label="استهلاك داخلي"><NumIn value={f.internal} onChange={set('internal')} /></Field>
        </div>
        <Field label="ملاحظات"><input className="in" value={f.notes} placeholder="اختياري" onChange={(e) => set('notes')(e.target.value)} /></Field>
        <div className="calc">
          <div><div className="l">الصالح</div><div className="v">{Math.max(0, rec.total - rec.broken - rec.dirty)}</div></div>
          <div><div className="l">نسبة الإنتاج</div><div className="v" style={{ color: rate >= d.settings.targetRate ? 'var(--green-t)' : 'var(--red-t)' }}>{rate.toFixed(1)}%</div></div>
          <div><div className="l">يضاف للمخزون</div><div className="v">{Math.max(0, rec.total - rec.broken - rec.dirty - rec.internal)}</div></div>
        </div>
        {invalid && <div className="alert err">التالف والاستهلاك الداخلي أكبر من الإجمالي.</div>}
        {existing && <div className="alert warn">يوجد تسجيل لهذا اليوم ({existing.total} بيضة). الحفظ سيستبدله.</div>}
        <div className="note">النسبة = الإنتاج ÷ الدجاج الحي ({live}) × 100. المتوقع اليوم {expectedProduction(live, d.settings.targetRate).toFixed(0)} بيضة عند هدف {d.settings.targetRate}%.</div>
        <button className="btn" onClick={save}>حفظ</button>
      </div>
      <div className="card" style={{ flex: '2 1 460px' }}>
        <h2>السجل التاريخي</h2>
        {list.length === 0 ? <Empty>لا يوجد إنتاج مسجّل.</Empty> : (
          <div className="scroll"><table className="t">
            <thead><tr><th>التاريخ</th><th>الإجمالي</th><th>صالح</th><th>تالف</th><th>داخلي</th><th>للمخزون</th><th>النسبة</th><th></th></tr></thead>
            <tbody>{list.map((p) => {
              const r = productionRate(p.total, liveHens(d, p.date));
              const tone = r >= d.settings.targetRate ? 'ok' : r >= d.settings.targetRate - 5 ? 'warn' : 'bad';
              return (
                <tr key={p.id} className={p.cancelled ? 'cx' : ''} title={p.cancelled ? `ملغى: ${p.cancelled.reason}` : p.notes}>
                  <td>{fmtDate(p.date)}</td><td>{p.total}</td><td>{goodEggs(p)}</td><td>{damagedEggs(p)}</td><td>{p.internal}</td><td>{sellableAdded(p)}</td>
                  <td><span className={`chip ${p.cancelled ? 'mute' : tone}`}>{r.toFixed(1)}%</span></td>
                  <td>{!p.cancelled && <CancelBtn col="production" id={p.id} />}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}
