import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { superadminApi } from '../../../api';

/**
 * The Portal's landing screen: what exists, how big it is, what changed
 * recently, and anything the enabled automation rules are currently flagging.
 *
 * Deliberately answers "is everything alright?" before it offers any controls -
 * this is the first thing an owner sees when they open the console, and the
 * useful version of that screen is a status read-out, not a menu.
 */
export default function Overview() {
  const [data, setData] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    Promise.all([superadminApi.overview(), superadminApi.automationResults().catch(() => ({ data: [] }))])
      .then(([overview, automation]) => {
        if (cancelled) return;
        setData(overview.data);
        setAlerts(automation.data || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || 'Could not load the overview');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <div className="sa-hint">Loading control centre...</div>;
  if (error) return <div className="sa-alert sa-alert-error">{error}</div>;
  if (!data) return null;

  const { totals, modules, health, recentChanges } = data;
  const totalRecords = modules.reduce((sum, m) => sum + (m.recordCount || 0), 0);

  return (
    <div>
      <h2 className="sa-section-title">Overview</h2>
      <p className="sa-section-lede">
        A live read of the whole system. Everything on this page comes from the same database the Admin portal
        uses, so what you see here is what your team sees.
      </p>

      <div className="sa-stat-grid">
        <div className="sa-stat is-accent">
          <div className="sa-stat-label">Total records</div>
          <div className="sa-stat-value">{totalRecords.toLocaleString('en-IN')}</div>
          <div className="sa-stat-sub">across every module</div>
        </div>
        <div className="sa-stat">
          <div className="sa-stat-label">Modules</div>
          <div className="sa-stat-value">{totals.activeModules}</div>
          <div className="sa-stat-sub">
            {totals.customModules} custom &middot; {totals.modules - totals.activeModules} hidden
          </div>
        </div>
        <div className="sa-stat">
          <div className="sa-stat-label">Users</div>
          <div className="sa-stat-value">{totals.users}</div>
          <div className="sa-stat-sub">{totals.superAdmins} with superadmin</div>
        </div>
        <div className={`sa-stat ${health.database === 'connected' ? 'is-green' : 'is-accent'}`}>
          <div className="sa-stat-label">Database</div>
          <div className="sa-stat-value" style={{ fontSize: 17 }}>
            {health.database === 'connected' ? 'Connected' : 'Unreachable'}
          </div>
          <div className="sa-stat-sub">{health.databaseName || 'unknown database'}</div>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="sa-card">
          <div className="sa-card-header">
            <h2>Needs attention</h2>
            <Link to="/superadmin/automation" className="sa-btn sa-btn-sm">
              Automation settings
            </Link>
          </div>
          {alerts.map((a) => (
            <div key={a.key} className="sa-rule-result" style={{ marginBottom: 8 }}>
              <strong>{a.label}:</strong> {a.headline}
              {a.items && a.items.length > 0 && (
                <ul style={{ margin: '8px 0 0 18px', padding: 0 }}>
                  {a.items.slice(0, 5).map((item) => (
                    <li key={item.id} style={{ marginBottom: 3 }}>
                      {item.label} - {typeof item.value === 'number' ? item.value.toLocaleString('en-IN') : item.value}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="sa-card">
        <div className="sa-card-header">
          <h2>Modules</h2>
          <div className="sa-btn-row">
            <Link to="/superadmin/builder" className="sa-btn sa-btn-sm sa-btn-primary">
              + New module
            </Link>
            <Link to="/superadmin/fields" className="sa-btn sa-btn-sm">
              Manage columns
            </Link>
          </div>
        </div>
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>Type</th>
                <th className="num">Records</th>
                <th className="num">Added columns</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {modules.map((m) => (
                <tr key={m.key}>
                  <td>
                    <span aria-hidden="true">{m.icon}</span> {m.label}
                  </td>
                  <td>
                    <span className={`sa-badge ${m.isSystem ? 'sa-badge-system' : 'sa-badge-custom'}`}>
                      {m.isSystem ? 'Built-in' : 'Custom'}
                    </span>
                  </td>
                  {/* A dash, not a zero: Dashboard and Reports present other
                      modules' data and own no records of their own. */}
                  <td className="num">{m.recordCount === null ? '-' : m.recordCount.toLocaleString('en-IN')}</td>
                  <td className="num">{m.extraFieldCount}</td>
                  <td>
                    {m.isActive ? (
                      <span className="sa-badge sa-badge-custom">Visible</span>
                    ) : (
                      <span className="sa-badge sa-badge-hidden">Hidden</span>
                    )}
                  </td>
                  <td>
                    <Link to={`/superadmin/data/${m.key}`} className="sa-btn sa-btn-sm">
                      View data
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sa-card">
        <div className="sa-card-header">
          <h2>Recent changes</h2>
          <Link to="/superadmin/audit" className="sa-btn sa-btn-sm">
            Full audit log
          </Link>
        </div>
        {recentChanges.length === 0 ? (
          <p className="sa-hint">No changes recorded yet. Anything you change in this portal will be listed here.</p>
        ) : (
          <div className="sa-feed">
            {recentChanges.map((c) => (
              <div key={c._id} className="sa-feed-row">
                <span className={`sa-feed-dot act-${c.action}`} />
                <div className="sa-feed-body">
                  <div className="sa-feed-summary">{c.summary}</div>
                  <div className="sa-feed-meta">
                    {c.userName} &middot; {new Date(c.createdAt).toLocaleString('en-IN')}
                    {c.source !== 'ui' && <span className="sa-feed-source">{c.source}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="sa-card">
        <h2>System health</h2>
        <div className="sa-table-wrap">
          <table className="sa-table">
            <tbody>
              <tr>
                <td>Server time</td>
                <td>{new Date(health.serverTime).toLocaleString('en-IN')}</td>
              </tr>
              <tr>
                <td>Last configuration change</td>
                <td>{health.lastChangeAt ? new Date(health.lastChangeAt).toLocaleString('en-IN') : 'None yet'}</td>
              </tr>
              <tr>
                <td>Last backup</td>
                {/* Reported honestly rather than shown as a comforting green
                    tick. If no backup service is wired up, saying so is the
                    only useful thing this row can do. */}
                <td>
                  {health.backup.lastBackupAt ? (
                    new Date(health.backup.lastBackupAt).toLocaleString('en-IN')
                  ) : (
                    <span className="sa-badge sa-badge-hidden">None yet</span>
                  )}{' '}
                  <span className="sa-stat-sub">{health.backup.note}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
