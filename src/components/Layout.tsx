import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { can, store, useData, useUser } from '../data/store';
import { fmtLong, today } from '../domain/dates';
import { EggLogo, Toaster } from './ui';

export const ROUTES = [
  { path: '/', label: 'الرئيسية', short: 'الرئيسية', area: 'finance' as const },
  { path: '/quick', label: 'تسجيل البيض', short: 'البيض', area: 'operations' as const },
  { path: '/flock', label: 'القطيع', short: 'القطيع', area: 'operations' as const },
  { path: '/production', label: 'سجل الإنتاج', short: 'الإنتاج', area: 'operations' as const },
  { path: '/feed', label: 'العلف', short: 'العلف', area: 'operations' as const },
  { path: '/stock', label: 'مخزون البيض', short: 'المخزون', area: 'operations' as const },
  { path: '/sales', label: 'المبيعات والعملاء', short: 'المبيعات', area: 'sales' as const },
  { path: '/expenses', label: 'المصروفات والمشتريات', short: 'المصروفات', area: 'finance' as const },
  { path: '/reports', label: 'التقارير والأرباح', short: 'التقارير', area: 'finance' as const },
  { path: '/settings', label: 'الإعدادات', short: 'الإعدادات', area: 'settings' as const },
];

const ICONS: Record<string, string> = {
  '/': 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  '/quick': 'M12 3c-4 0-7 5.5-7 10a7 7 0 0 0 14 0c0-4.5-3-10-7-10z',
  '/sales': 'M4 7h16l-1.5 11a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2zM9 7V5a3 3 0 0 1 6 0v2',
  '/reports': 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  '/stock': 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  '/production': 'M4 4h16v16H4zM4 9h16M9 4v16',
  more: 'M4 6h16M4 12h16M4 18h16',
  out: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10',
};
const Icon = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const ROLE = { owner: 'المالك', operator: 'موظف تشغيل', sales: 'موظف مبيعات', 'operator,sales': 'موظف تشغيل ومبيعات' } as const;

export default function Layout() {
  const user = useUser();
  const data = useData();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  useEffect(() => setMenu(false), [loc.pathname]);
  const allowed = ROUTES.filter((r) => can(user, r.area));
  const route = ROUTES.find((r) => r.path === loc.pathname) ?? allowed[0];
  // الشريط السفلي في الهاتف: أهم 4 صفحات حسب الدور + «المزيد»
  const tabs = ['/', '/quick', '/sales', '/reports', '/production', '/stock'].map((p) => allowed.find((r) => r.path === p)).filter(Boolean).slice(0, 4) as typeof ROUTES;
  const logout = () => { if (window.confirm('تسجيل الخروج؟')) void store.logout(); };
  const isHome = loc.pathname === '/';

  return (
    <div className="app">
      <nav className="side no-print" aria-label="القائمة الرئيسية">
        <div className="brand"><EggLogo /><div><b>{data.settings.farmName}</b><small>إدارة الدجاج البيّاض</small></div></div>
        <div className="nav">
          {allowed.map((r) => <NavLink key={r.path} to={r.path} end>{r.label}</NavLink>)}
        </div>
        <div className="side-foot">
          <div className="who"><b>{user?.displayName}</b><small>{user ? ROLE[user.role] : ''}</small></div>
          <button className="out" onClick={logout}><Icon d={ICONS.out} /> تسجيل الخروج</button>
        </div>
      </nav>

      <header className="topbar no-print">
        <div className="brand"><EggLogo size={28} /><b>{data.settings.farmName}</b></div>
        <button className="iconbtn" onClick={logout} aria-label="تسجيل الخروج"><Icon d={ICONS.out} /><span>خروج</span></button>
      </header>

      <main className="main">
        <div className={`top${loc.pathname === "/quick" ? " top-quick" : ""}`}>
          <div>
            <div className="sub">{fmtLong(today())}</div>
            <h1>{route.label}</h1>
          </div>
          {isHome && (
            <div className="actions quick-actions no-print">
              {can(user, 'operations') && <Link className="btn2" to="/quick">+ إنتاج اليوم</Link>}
              {can(user, 'sales') && <Link className="btn2" to="/sales">+ عملية بيع</Link>}
              {can(user, 'finance') && <Link className="btn" to="/expenses">+ مصروف</Link>}
            </div>
          )}
        </div>
        <Outlet />
      </main>

      <nav className="bottombar no-print" aria-label="التنقل السريع">
        {tabs.map((r) => (
          <NavLink key={r.path} to={r.path} end><Icon d={ICONS[r.path]} /><span>{r.short}</span></NavLink>
        ))}
        <button className={menu ? 'active' : ''} onClick={() => setMenu(!menu)} aria-expanded={menu}><Icon d={ICONS.more} /><span>المزيد</span></button>
      </nav>

      {menu && (
        <div className="sheet-bg no-print" onClick={() => setMenu(false)}>
          <div className="sheet" role="dialog" aria-label="كل الصفحات" onClick={(e) => e.stopPropagation()}>
            <div className="who"><b>{user?.displayName}</b><small>{user ? ROLE[user.role] : ''}</small></div>
            <div className="sheet-grid">
              {allowed.map((r) => <NavLink key={r.path} to={r.path} end>{r.label}</NavLink>)}
            </div>
            <button className="btn2 danger" onClick={logout}><Icon d={ICONS.out} /> تسجيل الخروج</button>
          </div>
        </div>
      )}
      <Toaster />
    </div>
  );
}
