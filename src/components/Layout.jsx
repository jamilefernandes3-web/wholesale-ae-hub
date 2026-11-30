import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useStore } from '../data/store.jsx';
import { Icon } from './ui.jsx';

const NAV = [
  ['/', 'Dashboard', 'dash'],
  ['/week', 'My Week', 'cal'],
  ['/map', 'Territory Map', 'map'],
  ['/accounts', 'My Accounts', 'acc'],
  ['/prospects', 'Prospects', 'pros'],
  ['/settings', 'Settings', 'set'],
];

export default function Layout() {
  const { toast, geo, error, user } = useStore();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  return (
    <div className={'shell' + (open ? ' nav-open' : '')}>
      <aside className="side">
        <div className="brand"><span className="logo" />AE Hub</div>
        <nav>
          {NAV.map(([to, label, ic]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon name={ic} />{label}
            </NavLink>
          ))}
        </nav>
        <NavLink to="/import" className={({ isActive }) => 'side-import' + (isActive ? ' active' : '')}><Icon name="imp" />Import accounts</NavLink>
        <div className="side-foot muted">{user.email}</div>
      </aside>
      <div className="scrim" onClick={() => setOpen(false)} />
      <main className="main">
        <div className="topbar">
          <button className="icon-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
          <div className="brand"><span className="logo" />AE Hub</div>
        </div>
        {error && <div className="note err">Could not load data: {error}</div>}
        {geo.running && <div className="geo-progress">Locating addresses on the map… {geo.done} of {geo.total}</div>}
        <Outlet />
      </main>
      {toast && <div className={'toast ' + toast.kind} role="status">{toast.msg}</div>}
    </div>
  );
}
