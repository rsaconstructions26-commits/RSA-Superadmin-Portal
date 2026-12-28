import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { superadminApi } from '../../../api';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useModules } from '../../../context/ModulesContext.jsx';
import Overview from './Overview.jsx';
import AllData from './AllData.jsx';
import ModuleBuilder from './ModuleBuilder.jsx';
import FieldManager from './FieldManager.jsx';
import UsersRoles from './UsersRoles.jsx';
import Permissions from './Permissions.jsx';
import Security from './Security.jsx';
import Automation from './Automation.jsx';
import AuditLogView from './AuditLogView.jsx';
import SuperadminPanel from '../SuperadminPanel.jsx';

/**
 * Shell for the Superadmin Portal: masthead, secondary left nav, and the
 * nested routes for each screen.
 *
 * The original SuperadminPanel is mounted here as "Lists" rather than being
 * replaced. It already does a job well (Delivery Note particulars, material
 * categories/units, labour sites, item columns), the owner already knows how
 * to use it, and throwing away a working screen to prove a point is not an
 * improvement. The new screens sit alongside it.
 */

// Small shared context so any screen can raise a save confirmation toast and
// refresh the sidebar without every one of them re-implementing both.
const PortalContext = createContext({ flash: () => {}, refreshNav: () => {} });
export const usePortal = () => useContext(PortalContext);

// Absolute paths on purpose. These screens are rendered by a descendant
// <Routes> under the splat route `/superadmin/*`, where relative "../" links
// resolve against the route tree rather than the URL - easy to get subtly
// wrong and easy to break later. Absolute paths mean every link goes exactly
// where it reads as going.
const PORTAL_ROOT = '/superadmin';
const NAV = [
  { to: PORTAL_ROOT, label: 'Overview', icon: '◎', end: true },
  { to: `${PORTAL_ROOT}/data`, label: 'All Data', icon: '▤' },
  { to: `${PORTAL_ROOT}/builder`, label: 'Module Builder', icon: '✚' },
  { to: `${PORTAL_ROOT}/fields`, label: 'Field Manager', icon: '⇄' },
  { to: `${PORTAL_ROOT}/lists`, label: 'Lists & Particulars', icon: '☰' },
  { to: `${PORTAL_ROOT}/users`, label: 'Users & Roles', icon: '⚇' },
  { to: `${PORTAL_ROOT}/permissions`, label: 'Permissions', icon: '☑' },
  { to: `${PORTAL_ROOT}/security`, label: 'Security', icon: '⛨' },
  { to: `${PORTAL_ROOT}/automation`, label: 'Automation', icon: '⚙' },
  { to: `${PORTAL_ROOT}/audit`, label: 'Audit Log', icon: '◷' },
];

export default function SuperadminPortal() {
  const { user, logout } = useAuth();
  const { refresh: refreshModules } = useModules();
  const [flashMessage, setFlashMessage] = useState('');
  const [health, setHealth] = useState(null);

  const flash = useCallback((message) => {
    setFlashMessage(message);
    setTimeout(() => setFlashMessage(''), 2600);
  }, []);

  // Refreshes the app-wide module registry so a rename or reorder shows up in
  // the main sidebar immediately, rather than only after a page reload.
  const refreshNav = useCallback(() => refreshModules(), [refreshModules]);

  useEffect(() => {
    superadminApi
      .overview()
      .then((res) => setHealth(res.data.health))
      .catch(() => setHealth(null));
  }, []);

  const dbUp = health ? health.database === 'connected' : true;

  return (
    <PortalContext.Provider value={{ flash, refreshNav }}>
      <div className="sa-portal">
        <header className="sa-masthead">
          <div className="sa-masthead-title">
            <span className="sa-mark">RSA</span>
            <div>
              <h1>Superadmin Control Centre</h1>
              <div className="sa-masthead-sub">R.S.A Construction &middot; signed in as {user?.name}</div>
            </div>
          </div>
          <div className="sa-masthead-right">
            <span className="sa-status-pill">
              <span className={`sa-status-dot${dbUp ? '' : ' is-down'}`} />
              {dbUp ? 'Database connected' : 'Database unreachable'}
            </span>
            {health?.lastChangeAt && (
              <span className="sa-status-pill">
                Last change {new Date(health.lastChangeAt).toLocaleString('en-IN')}
              </span>
            )}
            <button type="button" className="sa-btn sa-btn-sm" onClick={logout}>
              Log out
            </button>
          </div>
        </header>

        <div className="sa-body">
          <nav className="sa-nav">
            <div className="sa-nav-label">Control</div>
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `sa-nav-link${isActive ? ' active' : ''}`}
              >
                <span className="sa-nav-icon" aria-hidden="true">
                  {item.icon}
                </span>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <main className="sa-content">
            <Routes>
              <Route index element={<Overview />} />
              <Route path="data" element={<AllData />} />
              <Route path="data/:moduleKey" element={<AllData />} />
              <Route path="builder" element={<ModuleBuilder />} />
              <Route path="fields" element={<FieldManager />} />
              <Route path="fields/:moduleKey" element={<FieldManager />} />
              <Route path="lists" element={<SuperadminPanel embedded />} />
              <Route path="users" element={<UsersRoles />} />
              <Route path="permissions" element={<Permissions />} />
              <Route path="security" element={<Security />} />
              <Route path="automation" element={<Automation />} />
              <Route path="audit" element={<AuditLogView />} />
              <Route path="*" element={<Navigate to={PORTAL_ROOT} replace />} />
            </Routes>
          </main>
        </div>

        {flashMessage && <div className="sa-flash">{flashMessage}</div>}
      </div>
    </PortalContext.Provider>
  );
}
