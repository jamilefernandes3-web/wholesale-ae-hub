import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api } from './data/api.js';
import { StoreProvider } from './data/store.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import MapPage from './pages/MapPage.jsx';
import Accounts from './pages/Accounts.jsx';
import AccountProfile from './pages/AccountProfile.jsx';
import Prospects from './pages/Prospects.jsx';
import ProspectProfile from './pages/ProspectProfile.jsx';
import ImportPage from './pages/ImportPage.jsx';
import Settings from './pages/Settings.jsx';
import MyWeek from './pages/MyWeek.jsx';

export default function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => {
    api.auth.getUser().then(setUser);
    return api.auth.onChange(setUser);
  }, []);
  if (user === undefined) return <div className="boot">Loading…</div>;
  if (!user) return <Login />;
  return (
    <StoreProvider user={user}>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="week" element={<MyWeek />} />
            <Route path="map" element={<MapPage />} />
            <Route path="accounts" element={<Accounts />} />
            <Route path="accounts/:id" element={<AccountProfile />} />
            <Route path="prospects" element={<Prospects />} />
            <Route path="prospects/:id" element={<ProspectProfile />} />
            <Route path="import" element={<ImportPage />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Route>
        </Routes>
      </HashRouter>
    </StoreProvider>
  );
}
