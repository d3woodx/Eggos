import { useState } from 'react';
import { store, useData, useUser } from '../data/store';
import { EggLogo } from '../components/ui';

const lbl: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--muted)' };

const Shell = ({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) => (
  <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
    <div style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
        <EggLogo size={72} />
        <h1 style={{ fontSize: 26 }}>{title}</h1>
        <p style={{ margin: 0, color: 'var(--muted)' }}>{sub}</p>
      </div>
      {children}
    </div>
  </div>
);

export default function Login() {
  const d = useData();
  const cloud = store.isCloud;
  const [mode, setMode] = useState<'login' | 'signup'>(!cloud && d.users.length === 0 ? 'signup' : 'login');
  const [f, setF] = useState({ username: '', displayName: '', password: '', password2: '', remember: true });
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const signup = mode === 'signup';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(''); setInfo('');
    setBusy(true);
    try {
      if (signup) {
        if (!f.username.trim() || (!cloud && !f.displayName.trim())) return setErr(cloud ? 'أدخل البريد الإلكتروني' : 'أدخل الاسم واسم الدخول');
        if (f.password.length < 8) return setErr('كلمة المرور 8 أحرف على الأقل');
        if (f.password !== f.password2) return setErr('كلمتا المرور غير متطابقتين');
        if (cloud) {
          const r = await store.signUp(f.username, f.password);
          if (r === 'CONFIRM') { setInfo('أرسلنا رابط تأكيد إلى بريدك. افتحه ثم ارجع وسجّل الدخول.'); setMode('login'); return; }
          if (r) return setErr(r);
          return;
        }
        await store.setUser({ username: f.username.trim(), displayName: f.displayName.trim(), role: 'owner', password: f.password });
      }
      if (!(await store.login(f.username, f.password, f.remember))) setErr(cloud ? 'اسم المستخدم أو كلمة المرور غير صحيحة' : 'اسم الدخول أو كلمة المرور غير صحيحة');
    } finally { setBusy(false); }
  };

  const forgot = async () => {
    setErr(''); setInfo('');
    if (!f.username.trim()) return setErr('اكتب بريدك الإلكتروني أولاً');
    if (!f.username.includes('@')) return setErr('حسابات أسماء المستخدمين: اطلب من المالك تعيين كلمة مرور جديدة لك من الإعدادات.');
    const r = await store.resetPassword(f.username);
    if (r) setErr(r); else setInfo('أرسلنا رابط استعادة كلمة المرور إلى بريدك. بعد الدخول غيّرها من الإعدادات.');
  };

  return (
    <Shell title={d.settings.farmName} sub={signup ? (cloud ? 'إنشاء حساب جديد' : 'أنشئ حساب المالك لبدء الاستخدام') : 'إدارة الدجاج البيّاض والإنتاج والمبيعات'}>
      <form className="card form" onSubmit={submit}>
        {signup && !cloud && <label style={lbl}>اسمك<input className="in" value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} /></label>}
        <label style={lbl}>{cloud ? (signup ? 'البريد الإلكتروني' : 'اسم المستخدم أو البريد') : 'اسم الدخول'}<input className="in" type={cloud && signup ? 'email' : 'text'} dir="ltr" autoCapitalize="none" autoCorrect="off" autoComplete={cloud && signup ? 'email' : 'username'} value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></label>
        <label style={lbl}>كلمة المرور<input className="in" type="password" dir="ltr" autoComplete={signup ? 'new-password' : 'current-password'} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        {signup && <label style={lbl}>تأكيد كلمة المرور<input className="in" type="password" dir="ltr" autoComplete="new-password" value={f.password2} onChange={(e) => setF({ ...f, password2: e.target.value })} /></label>}
        {!cloud && <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, minHeight: 44 }}><input type="checkbox" checked={f.remember} onChange={(e) => setF({ ...f, remember: e.target.checked })} style={{ width: 18, height: 18 }} /> تذكرني على هذا الجهاز</label>}
        {err && <div className="alert err" role="alert">{err}</div>}
        {info && <div className="alert info" role="status">{info}</div>}
        <button className="btn" style={{ minHeight: 50, fontSize: 16 }} disabled={busy}>{signup ? 'إنشاء الحساب' : 'دخول'}</button>
        {cloud && (
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="link" style={{ color: 'var(--green)' }} onClick={() => setMode(signup ? 'login' : 'signup')}>{signup ? 'لدي حساب — تسجيل الدخول' : 'إنشاء حساب جديد'}</button>
            {!signup && <button type="button" className="link" style={{ color: 'var(--green)' }} onClick={forgot}>نسيت كلمة المرور؟</button>}
          </div>
        )}
        {!cloud && !signup && <div className="note" style={{ textAlign: 'center' }}>نسيت كلمة المرور؟ يمكن للمالك تعيين كلمة جديدة من الإعدادات، أو استرجاع نسخة احتياطية.</div>}
      </form>
    </Shell>
  );
}

export function CreateFarm() {
  const me = useUser();
  const [f, setF] = useState({ farm: 'مزرعتي', name: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return setErr('أدخل اسمك');
    setBusy(true);
    const r = await store.createFarm(f.farm.trim(), f.name.trim());
    setBusy(false);
    if (r) setErr(r);
  };
  return (
    <Shell title="أهلاً بك" sub={`الحساب ${me?.username ?? ''} غير مرتبط بمزرعة بعد`}>
      <form className="card form" onSubmit={submit}>
        <div className="note">إذا كنت موظفاً، اطلب من المالك إضافة بريدك من الإعدادات ثم حدّث الصفحة. وإذا كنت المالك، أنشئ مزرعتك:</div>
        <label style={lbl}>اسم المزرعة<input className="in" value={f.farm} onChange={(e) => setF({ ...f, farm: e.target.value })} /></label>
        <label style={lbl}>اسمك<input className="in" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        {err && <div className="alert err" role="alert">{err}</div>}
        <button className="btn" disabled={busy}>إنشاء المزرعة (أنا المالك)</button>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <button type="button" className="link" style={{ color: 'var(--green)' }} onClick={() => store.reload()}>تحديث</button>
          <button type="button" className="link" onClick={() => store.logout()}>تسجيل الخروج</button>
        </div>
      </form>
    </Shell>
  );
}
