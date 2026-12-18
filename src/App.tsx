import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout, { ROUTES } from './components/Layout';
import { can, store, useStore } from './data/store';
import Dashboard from './pages/Dashboard';
import Quick from './pages/Quick';
import Flock from './pages/Flock';
import Production from './pages/Production';
import Feed from './pages/Feed';
import Stock from './pages/Stock';
import Sales from './pages/Sales';
import Expenses from './pages/Expenses';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Login, { CreateFarm } from './pages/Login';
import { EggLogo } from './components/ui';

const PAGES: Record<string, () => React.JSX.Element> = {
  '/': Dashboard, '/quick': Quick, '/flock': Flock, '/production': Production, '/feed': Feed,
  '/stock': Stock, '/sales': Sales, '/expenses': Expenses, '/reports': Reports, '/settings': Settings,
};

const Center = ({ children }: { children: React.ReactNode }) => (
  <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}>{children}</div>
);

export default function App() {
  const { status, me, errorMsg } = useStore();
  if (status === 'loading')
    return (
      <Center>
        <EggLogo size={64} />
        {errorMsg ? <><div className="alert err">تعذّر الاتصال بقاعدة البيانات: {errorMsg}</div><button className="btn" onClick={() => store.reload()}>إعادة المحاولة</button></> : <div className="sub">جارٍ التحميل…</div>}
      </Center>
    );
  if (status === 'signedOut') return <Login />;
  if (status === 'noFarm') return <CreateFarm />;
  const allowed = ROUTES.filter((r) => can(me, r.area));
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          {allowed.map((r) => {
            const Page = PAGES[r.path];
            return <Route key={r.path} path={r.path} element={<Page />} />;
          })}
          <Route path="*" element={<Navigate to={allowed[0]?.path ?? '/'} replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
