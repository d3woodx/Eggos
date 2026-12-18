import { useState } from 'react';
import { shownName, store, useData, useUser } from '../data/store';
import { demoData } from '../data/defaults';
import type { Data, Settings as S, User } from '../domain/types';
import { fmtDate, today } from '../domain/dates';
import { fromBaisa, toBaisa } from '../domain/money';
import { CancelBtn, Field, NumIn, download, int, toast } from '../components/ui';

const ROLE = { owner: 'المالك — صلاحية كاملة', operator: 'موظف تشغيل — إنتاج وعلف وقطيع', sales: 'موظف مبيعات — مبيعات وتحصيل', 'operator,sales': 'تشغيل + مبيعات — الاثنين معاً' };

export default function Settings() {
  const d = useData();
  const me = useUser();
  const s = d.settings;
  const [f, setF] = useState({
    farmName: s.farmName, packSize: String(s.packSize), packPrice: fromBaisa(s.packPrice), feedBagKg: String(s.feedBagKg), feedBagPrice: fromBaisa(s.feedBagPrice),
    feedGramsPerHen: String(s.feedGramsPerHen), targetRate: String(s.targetRate), feedAlertKg: String(s.feedAlertKg), eggAlertEggs: String(s.eggAlertEggs),
    lowRateDays: String(s.lowRateDays), annualRent: fromBaisa(s.annualRent), rentMode: s.rentMode, costBasis: s.costBasis, openingEggs: String(s.openingEggs),
  });
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const [cat, setCat] = useState('');
  const [u, setU] = useState({ username: '', displayName: '', role: 'operator' as User['role'], password: '' });
  const [rem, setRem] = useState({ date: today(), title: '' });

  const saveSettings = () => {
    const patch: Partial<S> = {
      farmName: f.farmName.trim() || 'مزرعتي', packSize: int(f.packSize) || 15, packPrice: toBaisa(f.packPrice), feedBagKg: Number(f.feedBagKg) || 50,
      feedBagPrice: toBaisa(f.feedBagPrice), feedGramsPerHen: Number(f.feedGramsPerHen) || 110, targetRate: Number(f.targetRate) || 80,
      feedAlertKg: Number(f.feedAlertKg) || 0, eggAlertEggs: int(f.eggAlertEggs), lowRateDays: int(f.lowRateDays) || 3,
      annualRent: toBaisa(f.annualRent), rentMode: f.rentMode as S['rentMode'], costBasis: f.costBasis as S['costBasis'], openingEggs: int(f.openingEggs),
    };
    store.updateSettings(patch);
    toast('تم حفظ الإعدادات');
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const next = JSON.parse(await file.text()) as Data;
      if (next.version !== 1 || !next.settings) throw new Error();
      if (window.confirm(store.isCloud ? 'ستُضاف قيود الملف غير الموجودة إلى قاعدة البيانات. متابعة؟' : 'سيتم استبدال كل البيانات الحالية بمحتوى الملف. متابعة؟')) { await store.replaceAll(next, `استيراد ${file.name}`); toast('تم الاسترجاع'); }
    } catch { toast('الملف غير صالح'); }
  };

  const addUser = async () => {
    const cloud = store.isCloud;
    if (!u.username.trim() || !u.displayName.trim() || (!(cloud && u.username.includes('@')) && u.password.length < 4)) return toast('أكمل البيانات (كلمة المرور 4 أحرف على الأقل)');
    const r = await store.setUser({ ...u, username: u.username.trim() });
    if (r) return toast(r);
    toast('تم حفظ المستخدم');
    setU({ username: '', displayName: '', role: 'operator', password: '' });
  };
  const [pw, setPw] = useState('');
  const changePw = async () => {
    if (pw.length < 6) return toast('كلمة المرور 6 أحرف على الأقل (أو اطلب من المالك تعيينها)');
    const r = await store.changePassword(pw);
    toast(r ?? 'تم تغيير كلمة المرور');
    if (!r) setPw('');
  };

  return (
    <div className="row">
      <div className="card form" style={{ flex: '1 1 380px' }}>
        <h2>الأسعار والافتراضات</h2>
        <div className="g2">
          <Field label="اسم المزرعة"><input className="in" value={f.farmName} onChange={(e) => set('farmName')(e.target.value)} /></Field>
          <Field label="عدد البيض في العبوة"><NumIn value={f.packSize} onChange={set('packSize')} /></Field>
          <Field label="سعر العبوة (ر.ع)"><NumIn decimals value={f.packPrice} onChange={set('packPrice')} /></Field>
          <Field label="سعر كيس العلف (ر.ع)"><NumIn decimals value={f.feedBagPrice} onChange={set('feedBagPrice')} /></Field>
          <Field label="وزن الكيس (كجم)"><NumIn value={f.feedBagKg} onChange={set('feedBagKg')} /></Field>
          <Field label="استهلاك الدجاجة (غرام/يوم)"><NumIn value={f.feedGramsPerHen} onChange={set('feedGramsPerHen')} /></Field>
          <Field label="نسبة الإنتاج المستهدفة %"><NumIn value={f.targetRate} onChange={set('targetRate')} /></Field>
          <Field label="حد تنبيه العلف (كجم)"><NumIn value={f.feedAlertKg} onChange={set('feedAlertKg')} /></Field>
          <Field label="حد تنبيه مخزون البيض"><NumIn value={f.eggAlertEggs} onChange={set('eggAlertEggs')} /></Field>
          <Field label="تنبيه انخفاض الإنتاج بعد (أيام)"><NumIn value={f.lowRateDays} onChange={set('lowRateDays')} /></Field>
          <Field label="الإيجار السنوي (ر.ع)"><NumIn decimals value={f.annualRent} onChange={set('annualRent')} /></Field>
          <Field label="طريقة احتساب الإيجار">
            <select className="in" value={f.rentMode} onChange={(e) => set('rentMode')(e.target.value)}>
              <option value="annual">سنوي ← يُوزَّع شهرياً ({(toBaisa(f.annualRent) / 12000).toFixed(3)})</option>
              <option value="monthly">دفعات تُسجَّل كمصروف</option>
            </select>
          </Field>
          <Field label="أساس تكلفة البيضة">
            <select className="in" value={f.costBasis} onChange={(e) => set('costBasis')(e.target.value)}><option value="produced">البيض الصالح المنتج</option><option value="sold">البيض المباع</option></select>
          </Field>
          <Field label="رصيد البيض أول المدة"><NumIn value={f.openingEggs} onChange={set('openingEggs')} /></Field>
        </div>
        <div className="note">العملة: ريال عماني (OMR) بثلاث منازل عشرية.</div>
        <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={saveSettings}>حفظ الإعدادات</button>
      </div>

      <div style={{ flex: '1 1 340px', display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
        <div className="card form">
          <h2>تصنيفات المصروفات</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {s.expenseCategories.map((c) => (
              <span key={c} className="chip mute" style={{ fontSize: 13 }}>{c}{!['علف', 'إيجار', 'أخرى'].includes(c) && <button className="link" aria-label={`حذف ${c}`} onClick={() => store.updateSettings({ expenseCategories: s.expenseCategories.filter((x) => x !== c) })}>×</button>}</span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="in" placeholder="تصنيف جديد" value={cat} onChange={(e) => setCat(e.target.value)} />
            <button className="btn2" onClick={() => { if (cat.trim() && !s.expenseCategories.includes(cat.trim())) { store.updateSettings({ expenseCategories: [...s.expenseCategories, cat.trim()] }); setCat(''); } }}>إضافة</button>
          </div>
        </div>

        <div className="card form">
          <h2>التذكيرات (لقاحات، صيانة، شراء)</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input className="in" style={{ flex: '1 1 150px' }} type="date" value={rem.date} onChange={(e) => setRem({ ...rem, date: e.target.value })} />
            <input className="in" style={{ flex: '2 1 180px' }} placeholder="مثال: لقاح نيوكاسل" value={rem.title} onChange={(e) => setRem({ ...rem, title: e.target.value })} />
            <button className="btn2" onClick={() => { if (rem.title.trim()) { store.add('reminders', { date: rem.date, title: rem.title.trim() }, `تذكير: ${rem.title}`); setRem({ ...rem, title: '' }); } }}>إضافة</button>
          </div>
          {d.reminders.filter((r) => !r.cancelled).sort((a, b) => (a.date < b.date ? -1 : 1)).map((r) => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minHeight: 36 }}>
                <input type="checkbox" checked={!!r.done} onChange={() => store.update('reminders', r.id, { done: !r.done }, r.done ? 'إعادة فتح تذكير' : 'إنجاز تذكير')} />
                <span style={{ textDecoration: r.done ? 'line-through' : undefined }}>{fmtDate(r.date)} — {r.title}</span>
              </label>
              <CancelBtn col="reminders" id={r.id} />
            </div>
          ))}
        </div>

        <div className="card form">
          <h2>المستخدمون والصلاحيات</h2>
          <table className="t"><thead><tr><th>المستخدم</th><th>الدور</th></tr></thead>
            <tbody>{d.users.map((x) => <tr key={x.username}><td>{x.displayName} <span className="sub" dir="ltr">({shownName(x.username)})</span>{x.username === me?.username && ' · أنت'}</td><td>{ROLE[x.role]}</td></tr>)}</tbody>
          </table>
          <div className="g2">
            <Field label="اسم المستخدم"><input className="in" dir="ltr" autoCapitalize="none" autoCorrect="off" placeholder="مثال: ali" value={u.username} onChange={(e) => setU({ ...u, username: e.target.value })} /></Field>
            <Field label="الاسم الظاهر"><input className="in" value={u.displayName} onChange={(e) => setU({ ...u, displayName: e.target.value })} /></Field>
            <Field label="الدور"><select className="in" value={u.role} onChange={(e) => setU({ ...u, role: e.target.value as User['role'] })}>{Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            {<Field label="كلمة المرور"><input className="in" type="password" dir="ltr" autoComplete="new-password" value={u.password} onChange={(e) => setU({ ...u, password: e.target.value })} /></Field>}
          </div>
          <button className="btn2" onClick={addUser}>حفظ المستخدم</button>
          <div className="note">{store.isCloud ? 'أضف الموظف باسم مستخدم (أحرف إنجليزية أو أرقام) وكلمة مرور، ثم أعطه إياهما ليدخل بهما من صفحة الدخول. لتغيير كلمة مرور موظف أو دوره: اكتب اسم المستخدم نفسه بكلمة مرور جديدة واحفظ.' : 'المستخدمون يعملون على هذا الجهاز فقط في الوضع المحلي.'}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="in" type="password" dir="ltr" placeholder="كلمة مرور جديدة لحسابي" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button className="btn2" onClick={changePw}>تغيير</button>
          </div>
        </div>

        <div className="card form">
          <h2>البيانات والنسخ الاحتياطي</h2>
          <div className="note">{store.isCloud ? 'البيانات محفوظة في قاعدة بيانات مركزية ومشتركة بين أجهزتك ومستخدميك. نزّل نسخة كاملة بانتظام واحتفظ بها. الاسترجاع يضيف القيود الناقصة ولا يحذف شيئاً.' : 'البيانات محفوظة على هذا الجهاز، مع نسخة تلقائية يومية لآخر 7 أيام. نزّل نسخة كاملة بانتظام واحتفظ بها.'}</div>
          <div className="actions">
            <button className="btn2" onClick={() => download(`eggos-نسخة-${today()}.json`, JSON.stringify(store.get(), null, 1), 'application/json')}>تنزيل نسخة كاملة</button>
            <label className="btn2" style={{ cursor: 'pointer' }}>استرجاع من ملف<input type="file" accept="application/json" hidden onChange={(e) => importFile(e.target.files?.[0])} /></label>
          </div>
          {store.backups().length > 0 && (
            <Field label="استرجاع نسخة محفوظة على هذا الجهاز">
              <select className="in" defaultValue="" onChange={(e) => { if (e.target.value && window.confirm(`استرجاع نسخة ${e.target.value}؟`)) void store.restoreBackup(e.target.value); }}>
                <option value="">اختر يوماً…</option>{store.backups().map((b) => <option key={b}>{b}</option>)}
              </select>
            </Field>
          )}
          {!store.isCloud && <button className="btn2" onClick={() => { if (window.confirm('تحميل بيانات تجريبية (من وثيقة المتطلبات) سيستبدل البيانات الحالية. نزّل نسخة أولاً إن كانت لديك بيانات حقيقية. متابعة؟')) void store.replaceAll(demoData(store.get()), 'تحميل بيانات تجريبية'); }}>تحميل بيانات تجريبية</button>}
        </div>
      </div>

      <div className="card" style={{ flex: '1 1 100%' }}>
        <h2>سجل التعديلات</h2>
        <div className="scroll"><table className="t">
          <thead><tr><th>الوقت</th><th>المستخدم</th><th>العملية</th><th>القسم</th><th>التفاصيل</th></tr></thead>
          <tbody>{d.audit.slice(0, 100).map((a, i) => (
            <tr key={i}><td>{new Date(a.at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}</td><td>{a.user}</td><td>{{ create: 'إضافة', update: 'تعديل', cancel: 'إلغاء', settings: 'إعدادات', restore: 'استرجاع', login: 'دخول' }[a.action]}</td><td>{a.entity}</td><td>{a.summary}</td></tr>
          ))}</tbody>
        </table></div>
      </div>
    </div>
  );
}
