import { useState } from 'react';
import { store, useData } from '../data/store';
import { liveHens, flockStart } from '../domain/calc';
import type { FlockEventType } from '../domain/types';
import { fmtDate, today } from '../domain/dates';
import { omr, toBaisa } from '../domain/money';
import { CancelBtn, Empty, Field, FLOCK_LABEL, NumIn, int, toast } from '../components/ui';

export default function Flock() {
  const d = useData();
  const t = today();
  const [f, setF] = useState({ date: t, type: 'death' as FlockEventType, count: '1', reason: '', breed: '', age: '', supplier: '', price: '2.500' });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const isIn = f.type === 'purchase' || f.type === 'add';
  const purchases = d.flock.filter((e) => e.type === 'purchase' && !e.cancelled);
  const first = purchases[0];
  const events = [...d.flock].sort((a, b) => (a.date < b.date ? 1 : -1));

  const save = () => {
    const count = int(f.count);
    if (!count) return toast('أدخل العدد');
    if (!isIn && count > liveHens(d, f.date)) return toast('العدد أكبر من الدجاج الحي في هذا التاريخ');
    store.add('flock', {
      date: f.date, type: f.type, count, reason: f.reason || undefined,
      ...(isIn ? { breed: f.breed || undefined, ageWeeks: f.age ? int(f.age) : undefined, supplier: f.supplier || undefined, unitPrice: toBaisa(f.price) } : {}),
    }, `${FLOCK_LABEL[f.type]} ${count}`);
    if (f.type === 'purchase') store.add('assets', { date: f.date, item: `شراء ${count} دجاجة`, amount: count * toBaisa(f.price) }, 'تكلفة شراء الدجاج');
    toast('تم الحفظ — تحدّث العدد الحي تلقائياً');
    setF({ ...f, count: '1', reason: '' });
  };

  let running = 0;
  const balances = new Map<string, number>();
  [...d.flock].filter((e) => !e.cancelled).sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((e) => {
    running += (e.type === 'purchase' || e.type === 'add' ? 1 : -1) * e.count;
    balances.set(e.id, running);
  });

  return (
    <div className="row">
      <div className="card" style={{ flex: '1 1 280px' }}>
        <h2>الدفعة الحالية</h2>
        {first ? (
          <div className="g2" style={{ fontSize: 14, gap: 14 }}>
            <div><div className="sub">العدد عند البداية</div><b>{first.count}</b></div>
            <div><div className="sub">الحي الآن</div><b style={{ color: 'var(--green)', fontSize: 22 }}>{liveHens(d, t)}</b></div>
            <div><div className="sub">بداية التشغيل</div><b>{fmtDate(flockStart(d)!)}</b></div>
            <div><div className="sub">سعر الدجاجة</div><b>{first.unitPrice ? omr(first.unitPrice) + ' ر.ع' : '—'}</b></div>
            <div><div className="sub">السلالة</div><b>{first.breed || 'غير محددة'}</b></div>
            <div><div className="sub">العمر عند الشراء</div><b>{first.ageWeeks ? first.ageWeeks + ' أسبوع' : 'غير محدد'}</b></div>
            <div><div className="sub">المورد</div><b>{first.supplier || '—'}</b></div>
            <div><div className="sub">التكلفة الإجمالية</div><b>{first.unitPrice ? omr(first.unitPrice * first.count) + ' ر.ع' : '—'}</b></div>
          </div>
        ) : <Empty>لم تُسجَّل دفعة دجاج بعد. اختر «شراء» من النموذج.</Empty>}
      </div>
      <div className="card form" style={{ flex: '1 1 300px' }}>
        <h2>تسجيل حركة في القطيع</h2>
        <div className="g2">
          <Field label="التاريخ"><input className="in" type="date" value={f.date} max={t} onChange={(e) => set('date')(e.target.value)} /></Field>
          <Field label="النوع">
            <select className="in" value={f.type} onChange={(e) => set('type')(e.target.value)}>
              <option value="death">نفوق</option><option value="cull">استبعاد</option><option value="purchase">شراء دفعة</option><option value="add">إضافة دجاج</option>
            </select>
          </Field>
          <Field label="العدد"><NumIn value={f.count} onChange={set('count')} /></Field>
          {isIn && <Field label="سعر الدجاجة (ر.ع)"><NumIn decimals value={f.price} onChange={set('price')} /></Field>}
        </div>
        {isIn && (
          <div className="g3">
            <Field label="السلالة"><input className="in" value={f.breed} onChange={(e) => set('breed')(e.target.value)} /></Field>
            <Field label="العمر (أسابيع)"><NumIn value={f.age} onChange={set('age')} /></Field>
            <Field label="المورد"><input className="in" value={f.supplier} onChange={(e) => set('supplier')(e.target.value)} /></Field>
          </div>
        )}
        <Field label={isIn ? 'ملاحظات' : 'السبب'}><input className="in" value={f.reason} placeholder={isIn ? '' : 'مثال: إجهاد حراري'} onChange={(e) => set('reason')(e.target.value)} /></Field>
        <button className="btn" onClick={save}>حفظ</button>
        {f.type === 'purchase' && <div className="note">تكلفة الشراء تُسجَّل تلقائياً ضمن مشتريات الأصول والتجهيزات، لا ضمن مصاريف التشغيل.</div>}
      </div>
      <div className="card" style={{ flex: '1 1 100%' }}>
        <h2>سجل تغيّرات القطيع</h2>
        {events.length === 0 ? <Empty>لا توجد حركات.</Empty> : (
          <div className="scroll"><table className="t">
            <thead><tr><th>التاريخ</th><th>النوع</th><th>العدد</th><th>الحي بعدها</th><th>السبب / ملاحظات</th><th>بواسطة</th><th></th></tr></thead>
            <tbody>{events.map((e) => (
              <tr key={e.id} className={e.cancelled ? 'cx' : ''}>
                <td>{fmtDate(e.date)}</td>
                <td><span className={`chip ${e.type === 'purchase' || e.type === 'add' ? 'ok' : 'bad'}`}>{FLOCK_LABEL[e.type]}</span></td>
                <td>{e.type === 'purchase' || e.type === 'add' ? '+' : '−'}{e.count}</td>
                <td>{e.cancelled ? '—' : balances.get(e.id)}</td>
                <td>{e.cancelled ? `ملغى: ${e.cancelled.reason}` : e.reason || e.breed || '—'}</td>
                <td>{e.createdBy}</td>
                <td>{!e.cancelled && <CancelBtn col="flock" id={e.id} />}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </div>
  );
}
