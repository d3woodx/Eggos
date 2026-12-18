import { useMemo, useState } from 'react';
import { store, useData } from '../data/store';
import { active, eggStock, saleCollected, saleDue, saleEggs, saleTotal } from '../domain/calc';
import type { PayMethod } from '../domain/types';
import { fmtShort, today } from '../domain/dates';
import { omr, toBaisa, fromBaisa } from '../domain/money';
import { CancelBtn, Empty, Field, NumIn, PAY_LABEL, int, toast } from '../components/ui';

export default function Sales() {
  const d = useData();
  const s = d.settings;
  const t = today();
  const [f, setF] = useState({ date: t, customer: '', phone: '', unit: 'pack' as 'pack' | 'egg', qty: 3, price: fromBaisa(s.packPrice), discount: '0', method: 'cash' as PayMethod, paid: '' });
  const [q, setQ] = useState('');
  const stock = eggStock(d, t);
  const qty = f.qty;
  const unitPrice = toBaisa(f.price);
  const total = saleTotal({ qty, unitPrice, discount: toBaisa(f.discount) });
  const eggs = f.unit === 'pack' ? qty * s.packSize : qty;
  const paid = f.method === 'credit' ? toBaisa(f.paid || '0') : total;
  const over = eggs > eggStock(d, f.date);
  const customers = useMemo(() => [...new Set(active(d.sales).map((x) => x.customer).filter(Boolean))] as string[], [d.sales]);

  const switchUnit = (unit: 'pack' | 'egg') => setF({ ...f, unit, qty: unit === 'pack' ? 1 : s.packSize, price: fromBaisa(unit === 'pack' ? s.packPrice : Math.round(s.packPrice / s.packSize)) });

  const save = () => {
    if (!qty) return toast('أدخل الكمية');
    if (over) return toast('الكمية أكبر من المخزون المتاح');
    if (f.method === 'credit' && !f.customer.trim()) return toast('البيع الآجل يحتاج اسم العميل');
    store.add('sales', { date: f.date, customer: f.customer.trim() || undefined, phone: f.phone || undefined, unit: f.unit, qty, unitPrice, discount: toBaisa(f.discount), method: f.method, paid: Math.min(paid, total) }, `بيع ${qty} ${f.unit === 'pack' ? 'عبوة' : 'بيضة'} = ${omr(total)}`);
    toast(`تم البيع — خُصم ${eggs} بيضة من المخزون`);
    setF({ ...f, customer: '', phone: '', qty: f.unit === 'pack' ? 3 : s.packSize, discount: '0', paid: '' });
  };

  const collect = (id: string, due: number) => {
    const v = window.prompt(`المبلغ المحصّل (المتبقي ${omr(due)} ر.ع):`, fromBaisa(due));
    if (!v) return;
    const amount = Math.min(due, toBaisa(v));
    if (amount > 0) { store.add('collections', { saleId: id, date: t, amount }, `تحصيل ${omr(amount)}`); toast('تم تسجيل التحصيل'); }
  };

  const list = [...d.sales].filter((x) => !q || (x.customer ?? '').includes(q) || (x.phone ?? '').includes(q)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const byCustomer = new Map<string, { total: number; due: number; sales: typeof d.sales }>();
  for (const x of active(d.sales)) {
    const k = x.customer || 'عميل نقدي';
    const c = byCustomer.get(k) ?? { total: 0, due: 0, sales: [] };
    c.total += saleTotal(x); c.due += saleDue(d, x); c.sales.push(x);
    byCustomer.set(k, c);
  }
  const debtors = [...byCustomer.entries()].filter(([, c]) => c.due > 0);

  return (
    <div className="row">
      <div className="card form" style={{ flex: '1 1 320px' }}>
        <h2>عملية بيع جديدة</h2>
        <div className="g2">
          <Field label="التاريخ"><input className="in" type="date" value={f.date} max={t} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="وحدة البيع">
            <select className="in" value={f.unit} onChange={(e) => switchUnit(e.target.value as 'pack' | 'egg')}><option value="pack">عبوة {s.packSize} بيضة</option><option value="egg">بيضة مفردة</option></select>
          </Field>
          <Field label="العميل (اختياري)"><input className="in" list="customers" value={f.customer} onChange={(e) => setF({ ...f, customer: e.target.value })} /></Field>
          <Field label="الهاتف (اختياري)"><input className="in" type="tel" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <datalist id="customers">{customers.map((c) => <option key={c} value={c} />)}</datalist>
        <div className="lbl">الكمية ({f.unit === 'pack' ? 'عبوات' : 'بيض'})
          <div className="stepper">
            <button className="btn2" aria-label="زيادة" onClick={() => setF({ ...f, qty: qty + 1 })}>+</button>
            <input className="in v" style={{ fontSize: 24, fontWeight: 700, textAlign: 'center' }} inputMode="numeric" value={qty} onChange={(e) => setF({ ...f, qty: int(e.target.value) })} />
            <button className="btn2" aria-label="إنقاص" onClick={() => setF({ ...f, qty: Math.max(1, qty - 1) })}>−</button>
          </div>
        </div>
        <div className="g2">
          <Field label={`سعر ${f.unit === 'pack' ? 'العبوة' : 'البيضة'} (ر.ع)`}><NumIn decimals value={f.price} onChange={(v) => setF({ ...f, price: v })} /></Field>
          <Field label="خصم (ر.ع)"><NumIn decimals value={f.discount} onChange={(v) => setF({ ...f, discount: v })} /></Field>
        </div>
        <div className="lbl">طريقة الدفع
          <div style={{ display: 'flex', gap: 8 }}>
            {(['cash', 'transfer', 'credit'] as PayMethod[]).map((m) => (
              <button key={m} className={`pill${f.method === m ? ' on' : ''}`} style={{ flex: 1 }} onClick={() => setF({ ...f, method: m })}>{PAY_LABEL[m]}</button>
            ))}
          </div>
        </div>
        {f.method === 'credit' && <Field label="المدفوع الآن (ر.ع)"><NumIn decimals value={f.paid} onChange={(v) => setF({ ...f, paid: v })} /></Field>}
        <div className="calc">
          <div><div className="l">الإجمالي</div><div className="v">{omr(total)}</div></div>
          <div><div className="l">يُخصم من المخزون</div><div className="v">{eggs} بيضة</div></div>
          <div><div className="l">المتبقي على العميل</div><div className="v">{omr(Math.max(0, total - paid))}</div></div>
        </div>
        {over && <div className="alert err" role="alert">الكمية أكبر من المخزون المتاح ({stock} بيضة = {Math.floor(stock / s.packSize)} عبوات).</div>}
        <button className="btn" onClick={save} disabled={over}>حفظ البيع</button>
      </div>
      <div style={{ flex: '2 1 460px', display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
        <div className="card">
          <h2>العملاء والتحصيل</h2>
          {debtors.length === 0 ? <Empty>لا توجد مبالغ آجلة غير محصّلة.</Empty> : (
            <div className="scroll"><table className="t">
              <thead><tr><th>العميل</th><th>إجمالي مشترياته</th><th>المتبقي</th><th>إجراء</th></tr></thead>
              <tbody>{debtors.map(([name, c]) => (
                <tr key={name}><td>{name}</td><td>{omr(c.total)}</td><td style={{ color: 'var(--red-t)', fontWeight: 600 }}>{omr(c.due)}</td>
                  <td>{c.sales.filter((x) => saleDue(d, x) > 0).map((x) => <button key={x.id} className="btn2" style={{ minHeight: 36, marginInlineEnd: 6 }} onClick={() => collect(x.id, saleDue(d, x))}>تحصيل ({fmtShort(x.date)})</button>)}</td></tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>سجل المبيعات</h2>
            <input className="in" style={{ maxWidth: 220 }} placeholder="بحث بالعميل أو الهاتف" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {list.length === 0 ? <Empty>لا توجد مبيعات.</Empty> : (
            <div className="scroll"><table className="t">
              <thead><tr><th>التاريخ</th><th>العميل</th><th>الكمية</th><th>بيض</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th><th></th></tr></thead>
              <tbody>{list.map((x) => {
                const due = saleDue(d, x);
                return (
                  <tr key={x.id} className={x.cancelled ? 'cx' : ''} title={x.cancelled?.reason}>
                    <td>{fmtShort(x.date)}</td><td>{x.customer || 'عميل نقدي'}</td><td>{x.qty} {x.unit === 'pack' ? 'عبوة' : 'بيضة'}</td><td>{saleEggs(x, s.packSize)}</td><td>{omr(saleTotal(x))}</td><td>{PAY_LABEL[x.method]}</td>
                    <td>{x.cancelled ? <span className="chip mute">ملغاة</span> : due ? <span className={`chip ${saleCollected(d, x) ? 'warn' : 'bad'}`}>متبقي {omr(due)}</span> : <span className="chip ok">محصّل</span>}</td>
                    <td>{!x.cancelled && <CancelBtn col="sales" id={x.id} />}</td>
                  </tr>
                );
              })}</tbody>
            </table></div>
          )}
        </div>
      </div>
    </div>
  );
}
