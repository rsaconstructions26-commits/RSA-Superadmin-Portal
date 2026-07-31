import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { moduleApi } from '../api';
import { useAuth } from './AuthContext.jsx';

/**
 * Holds the module registry for the whole app.
 *
 * This is the piece that makes a Superadmin change "fall through" to everyone
 * else: the sidebar, the generic tables and the extra-field form sections all
 * read from here, and here reads from the database. There is no build step and
 * no separate sync - an Admin picks up a renamed tab or a new column the next
 * time this loads.
 *
 * `refresh()` is exposed so the Superadmin Portal can update the sidebar the
 * instant a change is saved, rather than making the person reload the page to
 * see their own edit.
 */
const ModulesContext = createContext(null);

// The seven built-in tabs, as a last-resort fallback. If the modules endpoint
// is unreachable (server restarting, network blip), the app still renders a
// working sidebar instead of an empty one - a nav that vanishes on a failed
// fetch would be a much worse regression than a slightly stale nav.
const FALLBACK_MODULES = [
  { key: 'dashboard', label: 'Dashboard', short: 'DB', icon: '📊', path: '/dashboard', order: 1, isSystem: true, fields: [] },
  { key: 'billing', label: 'Billing / Delivery Note', short: 'BI', icon: '🧾', path: '/billing', order: 2, isSystem: true, fields: [] },
  { key: 'materials', label: 'Material Stock / Purchase Ledger', short: 'MA', icon: '🧱', path: '/materials', order: 3, isSystem: true, fields: [] },
  { key: 'labour', label: 'Labour', short: 'LB', icon: '👷', path: '/labour', order: 4, isSystem: true, fields: [] },
  { key: 'voucher', label: 'Voucher', short: 'VO', icon: '💵', path: '/voucher', order: 5, isSystem: true, fields: [] },
  { key: 'stock', label: 'Stock View', short: 'ST', icon: '📦', path: '/stock', order: 6, isSystem: true, fields: [] },
  { key: 'reports', label: 'Reports', short: 'RE', icon: '📈', path: '/reports', order: 7, isSystem: true, fields: [] },
];

export function ModulesProvider({ children }) {
  const { user } = useAuth();
  const [modules, setModules] = useState(FALLBACK_MODULES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const res = await moduleApi.list();
      if (Array.isArray(res.data) && res.data.length > 0) {
        setModules(res.data);
        setError('');
      }
    } catch (err) {
      // Keep whatever modules are already on screen rather than blanking the
      // nav; surface the reason for anyone looking at the Portal.
      setError(err?.response?.data?.message || 'Could not load the module list');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(() => {
    const byKey = new Map(modules.map((m) => [m.key, m]));
    return {
      modules,
      loading,
      error,
      refresh,
      /** Field definitions for one module, already in display order. */
      fieldsFor: (key) => {
        const mod = byKey.get(key);
        return mod && Array.isArray(mod.fields) ? mod.fields : [];
      },
      moduleFor: (key) => byKey.get(key) || null,
      customModules: modules.filter((m) => !m.isSystem),
    };
  }, [modules, loading, error, refresh]);

  return <ModulesContext.Provider value={value}>{children}</ModulesContext.Provider>;
}

export function useModules() {
  const ctx = useContext(ModulesContext);
  if (!ctx) throw new Error('useModules must be used within ModulesProvider');
  return ctx;
}
