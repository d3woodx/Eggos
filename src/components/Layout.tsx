import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { can, store, useData, useUser } from '../data/store';
import { fmtLong, today } from '../domain/dates';
import { EggLogo, Toaster } from './ui';

export const ROUTES = [
  { path: '/', label: 'الرئيسية', area: 'finance' as const },
  { path: '/quick', label: 'تسجيل البيض (سريع)', area: 'operations' as const },
  { path: '/flock', label: 'القطيع', area: 'operations' as const },
  { path: '/production', label: 'الإنتاج اليومي', area: 'operations' as const },
  { path: '/feed', label: 'العلف', area: 'operations' as const },
  { path: '/stock', label: 'مخزون البيض', area: 'operations' as const },
  { path: '/sales', label: 'المبيعات والعملاء', area: 'sales' as const },
  { path: '/expenses', label: 'المصروفات والمشتريات', area: 'finance' as const },
  { path: '/reports', label: 'التقارير والأرباح', area: 'finance' as const },
  { path: '/settings', label: 'الإعدادات', area: 'settings' as const },
];

export default function Layout() {
  const user = useUser();
  const data = useData();
  const loc = useLocation();
  const route = ROUTES.find((r) => r.path === loc.pathname) ?? ROUTES[0];
  const lastBackup = store.backups()[0];
  return (
    <div className="app">
      <nav className="side no-print" aria-label="القائمة الرئيسية">
        <div className="brand"><EggLogo /><div><b>{data.settings.farmName}</b><small>إدارة الدجاج البيّاض</small></div></div>
        <div className="nav">
          {ROUTES.filter((r) => can(user, r.area)).map((r) => (
            <NavLink key={r.path} to={r.path} end>{r.label}</NavLink>
          ))}
        </div>
        <div className="side-foot">
          {user?.displayName} · {user?.role === 'owner' ? 'المالك' : user?.role === 'operator' ? 'موظف تشغيل' : 'موظف مبيعات'}<br />
          {lastBackup && <>آخر نسخة احتياطية: {lastBackup}<br /></>}
          <button onClick={() => store.logout()}>تسجيل الخروج</button>
        </div>
      </nav>
      <main className="main">
        <header className="top">
          <div>
            <div className="sub">{fmtLong(today())}</div>
            <h1>{route.label}</h1>
          </div>
          <div className="actions no-print">
            {can(user, 'operations') && <Link className="btn2" to="/quick">+ إنتاج اليوم</Link>}
            {can(user, 'sales') && <Link className="btn2" to="/sales">+ عملية بيع</Link>}
            {can(user, 'finance') && <Link className="btn" to="/expenses">+ مصروف</Link>}
          </div>
        </header>
        <Outlet />
      </main>
      <Toaster />
    </div>
  );
}
