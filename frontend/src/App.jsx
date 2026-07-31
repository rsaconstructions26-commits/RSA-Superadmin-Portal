import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Login from './pages/Login.jsx';
import SuperadminPortal from './components/Superadmin/Portal/SuperadminPortal.jsx';

/**
 * The portal is mounted at `/superadmin/*`, not at `/`.
 *
 * SuperadminPortal.jsx builds its left-nav from an absolute PORTAL_ROOT of
 * '/superadmin', and Overview.jsx links to '/superadmin/builder',
 * '/superadmin/fields', '/superadmin/automation' and '/superadmin/audit'.
 * Mounting here keeps every one of those files byte-identical to the source
 * project; mounting at '/' would mean editing both. '/' redirects below, so
 * the extra path segment is invisible to anyone who just opens the site.
 */
const PORTAL_ROOT = '/superadmin';

function SuperadminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="page-loading">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  // Non-superadmin users get bounced to login with no error detail - this app
  // has nothing else for them to see.
  if (!user.isSuperAdmin) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* The site root is the portal - the path segment is an implementation
          detail of the copied components, not something to make people type. */}
      <Route path="/" element={<Navigate to={PORTAL_ROOT} replace />} />

      <Route
        path="/superadmin/*"
        element={
          <SuperadminRoute>
            <SuperadminPortal />
          </SuperadminRoute>
        }
      />

      <Route path="*" element={<Navigate to={PORTAL_ROOT} replace />} />
    </Routes>
  );
}
