import { useState } from 'react';
import { store, useData } from '../data/store';
import { EggLogo } from '../components/ui';

export default function Login() {
  const d = useData();
  const firstRun = d.users.length === 0;
  const [f, setF] = useState({ username: '', displayName: '', password: '', password2: '', remember: true });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (firstRun) {
        if (!f.username.trim() || !f.displayName.trim()) return setErr('أدخل الاسم واسم الدخول');
        if (f.password.length < 6) return setErr('كلمة المرور 6 أحرف على الأقل');
        if (f.password !== f.password2) return setErr('كلمتا المرور غير متطابقتين');
        await store.setUser({ username: f.username.trim(), displayName: f.displayName.trim(), role: 'owner', password: f.password });
      }
      if (!(await store.login(f.username, f.password, f.remember))) setErr('اسم الدخول أو كلمة المرور غير صحيحة');
    } finally { setBusy(false); }
  };

  const lbl: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--muted)' };
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
          <EggLogo size={72} />
          <h1 style={{ fontSize: 26 }}>{d.settings.farmName}</h1>
          <p style={{ margin: 0, color: 'var(--muted)' }}>{firstRun ? 'أنشئ حساب المالك لبدء الاستخدام' : 'إدارة الدجاج البيّاض والإنتاج والمبيعات'}</p>
        </div>
        <form className="card form" onSubmit={submit}>
          {firstRun && <label style={lbl}>اسمك<input className="in" value={f.displayName} onChange={(e) => setF({ ...f, displayName: e.target.value })} /></label>}
          <label style={lbl}>اسم الدخول<input className="in" autoComplete="username" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></label>
          <label style={lbl}>كلمة المرور<input className="in" type="password" autoComplete={firstRun ? 'new-password' : 'current-password'} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
          {firstRun && <label style={lbl}>تأكيد كلمة المرور<input className="in" type="password" autoComplete="new-password" value={f.password2} onChange={(e) => setF({ ...f, password2: e.target.value })} /></label>}
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, minHeight: 44 }}><input type="checkbox" checked={f.remember} onChange={(e) => setF({ ...f, remember: e.target.checked })} style={{ width: 18, height: 18 }} /> تذكرني على هذا الجهاز</label>
          {err && <div className="alert err" role="alert">{err}</div>}
          <button className="btn" style={{ minHeight: 50, fontSize: 16 }} disabled={busy}>{firstRun ? 'إنشاء الحساب والدخول' : 'دخول'}</button>
          {!firstRun && <div className="note" style={{ textAlign: 'center' }}>نسيت كلمة المرور؟ يمكن للمالك تعيين كلمة جديدة من الإعدادات، أو استرجاع نسخة احتياطية.</div>}
        </form>
      </div>
    </div>
  );
}
