import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { superadminApi } from '../../../api';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useModules } from '../../../context/ModulesContext.jsx';
import logo from '../../../rsa-logo.jpg';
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
 * Shell for the Superadmin Portal: side menu, section tabs, and the nested
 * routes for each screen.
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
const at = (path) => `${PORTAL_ROOT}/${path}`;

// Five sections. A section with several screens shows them as tabs.
const SECTIONS = [
  { label: 'Home', icon: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', to: PORTAL_ROOT, tabs: [] },
  {
    label: 'People',
    icon: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7M18 14.5a7 7 0 0 1 4 6.5',
    to: at('users'),
    tabs: [{ to: at('users'), label: 'Accounts' }, { to: at('permissions'), label: 'Permissions' }],
  },
  { label: 'Records', icon: 'M4 4h16v16H4zM4 10h16M4 15h16M10 10v10', to: at('data'), tabs: [] },
  {
    label: 'Customise',
    icon: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
    to: at('builder'),
    tabs: [
      { to: at('builder'), label: 'Tabs' },
      { to: at('fields'), label: 'Columns' },
      { to: at('lists'), label: 'Lists' },
      { to: at('automation'), label: 'Reminders' },
    ],
  },
  {
    label: 'Security',
    icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
    to: at('security'),
    tabs: [{ to: at('security'), label: 'Checks and backup' }, { to: at('audit'), label: 'History' }],
  },
];

const isAt = (pathname, to) => pathname === to || (to !== PORTAL_ROOT && pathname.startsWith(`${to}/`));

export default function SuperadminPortal() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const section = SECTIONS.find((s) => isAt(pathname, s.to) || s.tabs.some((tab) => isAt(pathname, tab.to))) || SECTIONS[0];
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
        <div className="sa-body">
          <aside className="sa-side">
            <div className="sa-brand">
              <img src={logo} alt="" />
              <div>
                <strong>RSA Construction</strong>
                <span>Owner portal</span>
              </div>
            </div>
            <nav className="sa-nav" aria-label="Main menu">
              {SECTIONS.map((s) => (
                <Link
                  key={s.label}
                  to={s.to}
                  className={`sa-nav-link${s === section ? ' active' : ''}`}
                  aria-current={s === section ? 'page' : undefined}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={s.icon} />
                  </svg>
                  {s.label}
                </Link>
              ))}
            </nav>
            <div className="sa-side-foot">
              <div className="sa-side-user">
                {user?.name}
                <small>
                  <span className={`sa-status-dot${dbUp ? '' : ' is-down'}`} />
                  {dbUp ? 'Online' : 'Database offline'}
                </small>
              </div>
              <button type="button" className="sa-btn sa-btn-sm" onClick={logout}>
                Log out
              </button>
            </div>
          </aside>

          <main className="sa-content">
            {section.tabs.length > 0 && (
              <nav className="sa-tabs" aria-label={section.label}>
                {section.tabs.map((tab) => (
                  <NavLink key={tab.to} to={tab.to}>
                    {tab.label}
                  </NavLink>
                ))}
              </nav>
            )}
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

        {flashMessage && <div className="sa-flash" role="status">{flashMessage}</div>}
      </div>
    </PortalContext.Provider>
  );
}
