import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout, { ROUTES } from './components/Layout';
import { can, useUser } from './data/store';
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
import Login from './pages/Login';

const PAGES: Record<string, () => React.JSX.Element> = {
  '/': Dashboard, '/quick': Quick, '/flock': Flock, '/production': Production, '/feed': Feed,
  '/stock': Stock, '/sales': Sales, '/expenses': Expenses, '/reports': Reports, '/settings': Settings,
};

export default function App() {
  const user = useUser();
  if (!user) return <Login />;
  const allowed = ROUTES.filter((r) => can(user, r.area));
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
