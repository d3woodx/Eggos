import { useState } from 'react';
import { store, useData } from '../data/store';
import { active, cashOnlyCategories, report } from '../domain/calc';
import { fmtShort, monthStart, monthName, today } from '../domain/dates';
import { omr, toBaisa } from '../domain/money';
import { CancelBtn, Empty, Field, NumIn, toast } from '../components/ui';

type Tab = 'expense' | 'asset' | 'income';

export default function Expenses() {
  const d = useData();
  const s = d.settings;
  const t = today();
  const [tab, setTab] = useState<Tab>('expense');
  const [f, setF] = useState({ date: t, amount: '', category: s.expenseCategories.find((c) => c !== 'علف' && c !== 'إيجار') ?? 'أخرى', description: '', method: 'cash' as 'cash' | 'transfer', payee: '' });
  const [file, setFile] = useState<{ name: string; dataUrl: string } | undefined>();
  const [filter, setFilter] = useState({ from: monthStart(t), to: t, category: '' });
  const r = report(d, monthStart(t), t);
  const maxCat = Math.max(1, r.feedCost, r.rent, ...Object.values(r.byCategory));
  const cats: [string, number][] = [['علف (المستهلك)', r.feedCost], ...(r.rent ? [['إيجار (مكافئ شهري)', r.rent] as [string, number]] : []), ...Object.entries(r.byCategory).sort((a, b) => b[1] - a[1])];

  const onFile = async (fl?: File) => {
    if (!fl) return setFile(undefined);
    try { setFile({ name: fl.name, dataUrl: await shrink(fl) }); } catch { toast('تعذّر قراءة الصورة'); }
  };

  const save = () => {
    const amount = toBaisa(f.amount);
    if (!amount) return toast('أدخل المبلغ');
    if (tab === 'expense') {
      if (!f.description.trim()) return toast('أدخل الوصف');
      store.add('expenses', { date: f.date, category: f.category, description: f.description.trim(), amount, method: f.method, payee: f.payee || undefined, attachment: file }, `${f.category}: ${omr(amount)}`);
    } else if (tab === 'asset') {
      if (!f.description.trim()) return toast('أدخل اسم البند');
      store.add('assets', { date: f.date, item: f.description.trim(), amount, notes: f.payee || undefined }, `أصل: ${f.description} ${omr(amount)}`);
    } else {
      if (!f.description.trim()) return toast('أدخل الوصف');
      store.add('income', { date: f.date, description: f.description.trim(), amount }, `إيراد: ${omr(amount)}`);
    }
    toast('تم الحفظ');
    setF({ ...f, amount: '', description: '', payee: '' });
    setFile(undefined);
  };

  const rows = [
    ...d.expenses.map((x) => ({ ...x, kind: 'مصروف' as const, col: 'expenses' as const, label: x.description, cat: x.category })),
    ...d.assets.map((x) => ({ ...x, kind: 'أصل/تجهيز' as const, col: 'assets' as const, label: x.item, cat: 'أصول وتجهيزات', attachment: undefined, payee: x.notes })),
    ...d.income.map((x) => ({ ...x, kind: 'إيراد' as const, col: 'income' as const, label: x.description, cat: 'إيراد آخر', attachment: undefined, payee: undefined })),
  ].filter((x) => x.date >= filter.from && x.date <= filter.to && (!filter.category || x.cat === filter.category)).sort((a, b) => (a.date < b.date ? 1 : -1));
  const sum = active(rows).filter((x) => x.kind === 'مصروف').reduce((a, x) => a + x.amount, 0);

  return (
    <>
      <div className="row">
        <div className="card form" style={{ flex: '1 1 320px' }}>
          <div className="seg" role="tablist">
            {([['expense', 'مصروف تشغيلي'], ['asset', 'شراء أصول/تجهيز'], ['income', 'إيراد آخر']] as [Tab, string][]).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
          <div className="g2">
            <Field label="التاريخ"><input className="in" type="date" value={f.date} max={t} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="المبلغ (ر.ع)"><NumIn decimals value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
          </div>
          {tab === 'expense' && (
            <Field label="التصنيف">
              <select className="in" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
                {s.expenseCategories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          )}
          {tab === 'expense' && cashOnlyCategories(s).includes(f.category) && (
            <div className="alert warn" style={{ fontSize: 13 }}>{f.category === 'علف' ? 'الأفضل تسجيل العلف من صفحة العلف ليدخل الرصيد. ' : ''}هذا التصنيف يُسجَّل كتدفق نقدي فقط، لأن تكلفته في تقرير الربح تُحسب {f.category === 'علف' ? 'من العلف المستهلك' : 'كإيجار شهري مكافئ'} ولا تُحتسب مرتين.</div>
          )}
          <Field label={tab === 'asset' ? 'البند (مثال: تفصيل محاكر، قطع سقف)' : 'الوصف'}><input className="in" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          {tab === 'expense' && (
            <div className="g2">
              <Field label="طريقة الدفع"><select className="in" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value as 'cash' | 'transfer' })}><option value="cash">نقد</option><option value="transfer">تحويل</option></select></Field>
              <Field label="المورد / المستفيد"><input className="in" value={f.payee} onChange={(e) => setF({ ...f, payee: e.target.value })} /></Field>
            </div>
          )}
          {tab === 'asset' && <Field label="ملاحظات"><input className="in" value={f.payee} onChange={(e) => setF({ ...f, payee: e.target.value })} /></Field>}
          {tab === 'expense' && (
            <label style={{ border: '1.5px dashed var(--field)', borderRadius: 10, padding: 14, textAlign: 'center', fontSize: 14, color: 'var(--muted)', cursor: 'pointer' }}>
              {file ? `مرفق: ${file.name}` : 'إرفاق صورة الفاتورة (اختياري)'}
              <input type="file" accept="image/*" capture="environment" style={{ display: 'block', margin: '8px auto 0', fontSize: 12 }} onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
          )}
          <button className="btn" onClick={save}>حفظ</button>
          {tab === 'asset' && <div className="note">مشتريات التأسيس تظهر في التدفق النقدي ولا تدخل الربح التشغيلي الشهري.</div>}
          <div className="note">لا يُحذف أي قيد مالي نهائياً: يمكن إلغاؤه مع حفظ الأثر.</div>
        </div>
        <div className="card" style={{ flex: '2 1 460px' }}>
          <h2>تكاليف {monthName(t)} حسب التصنيف</h2>
          {cats.every(([, v]) => !v) ? <Empty>لا توجد تكاليف هذا الشهر.</Empty> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {cats.map(([l, v]) => (
                <div className="hbar" key={l}><div className="n">{l}</div><div className="tr"><i style={{ width: `${(v / maxCat) * 100}%` }} /></div><div className="v">{omr(v)}</div></div>
              ))}
            </div>
          )}
          <div className="note" style={{ marginTop: 12 }}>العلف يظهر بتكلفة المستهلك لا المشترى، والإيجار بالمكافئ الشهري.</div>
        </div>
      </div>
      <div className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 12 }}>
          <h2 style={{ margin: 0, flex: '1 1 200px' }}>السجل</h2>
          <Field label="من"><input className="in" type="date" value={filter.from} onChange={(e) => setFilter({ ...filter, from: e.target.value })} /></Field>
          <Field label="إلى"><input className="in" type="date" value={filter.to} onChange={(e) => setFilter({ ...filter, to: e.target.value })} /></Field>
          <Field label="التصنيف">
            <select className="in" value={filter.category} onChange={(e) => setFilter({ ...filter, category: e.target.value })}>
              <option value="">الكل</option>{[...s.expenseCategories, 'أصول وتجهيزات', 'إيراد آخر'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        {rows.length === 0 ? <Empty>لا توجد قيود في هذه الفترة.</Empty> : (
          <div className="scroll"><table className="t">
            <thead><tr><th>التاريخ</th><th>النوع</th><th>التصنيف</th><th>الوصف</th><th>المبلغ (ر.ع)</th><th>المستفيد</th><th>مرفق</th><th></th></tr></thead>
            <tbody>{rows.map((x) => (
              <tr key={x.id} className={x.cancelled ? 'cx' : ''} title={x.cancelled?.reason}>
                <td>{fmtShort(x.date)}</td><td>{x.kind}</td><td>{x.cat}</td><td>{x.label}</td><td>{omr(x.amount)}</td><td>{x.payee || '—'}</td>
                <td>{x.attachment ? <a href={x.attachment.dataUrl} target="_blank" rel="noreferrer">عرض</a> : '—'}</td>
                <td>{!x.cancelled && <CancelBtn col={x.col} id={x.id} />}</td>
              </tr>
            ))}</tbody>
            <tfoot><tr><td>المصروفات</td><td></td><td></td><td></td><td>{omr(sum)}</td><td></td><td></td><td></td></tr></tfoot>
          </table></div>
        )}
      </div>
    </>
  );
}

/** تصغير صورة الفاتورة قبل الحفظ حتى لا تمتلئ ذاكرة المتصفح */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.7);
  } finally { URL.revokeObjectURL(url); }
}
