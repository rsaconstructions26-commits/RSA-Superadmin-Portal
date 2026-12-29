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
  const [checks, setChecks] = useState(null);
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
    // Separate, so a slow security check never holds up the page.
    superadminApi
      .security()
      .then((res) => !cancelled && setChecks(res.data.checks))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <div className="sa-hint">Loading...</div>;
  if (error) return <div className="sa-alert sa-alert-error">{error}</div>;
  if (!data) return null;

  const { modules, recentChanges, health } = data;
  // Dashboard and Reports only show other lists' data, so they have no count.
  const lists = modules.filter((m) => m.recordCount !== null);
  const toFix = checks ? checks.filter((c) => !c.ok) : [];

  return (
    <div>
      <h2 className="sa-section-title">Home</h2>
      <p className="sa-section-lede">What needs your attention, and what your team has recorded.</p>

      {health.database !== 'connected' && (
        <div className="sa-alert sa-alert-error">The database is not reachable. Check that it is running in MongoDB Atlas.</div>
      )}

      {checks && (
        <div className={`sa-todo${toFix.length === 0 ? ' is-ok' : ''}`}>
          <div>
            <strong>
              {toFix.length === 0 ? 'Security checks passed' : `${toFix.length} security ${toFix.length === 1 ? 'item' : 'items'} to fix`}
            </strong>
            {toFix.length > 0 && <span>{toFix.map((c) => c.label).join(', ')}</span>}
          </div>
          {toFix.length > 0 && (
            <Link to="/superadmin/security" className="sa-btn">
              Review
            </Link>
          )}
        </div>
      )}

      {alerts.length > 0 && (
        <div className="sa-card">
          <div className="sa-card-header">
            <h2>Reminders</h2>
            <Link to="/superadmin/automation" className="sa-btn sa-btn-sm">
              Change reminders
            </Link>
          </div>
          {alerts.map((a) => (
            <div key={a.key} className="sa-rule-result">
              <strong>{a.label}:</strong> {a.headline}
              {a.items && a.items.length > 0 && (
                <ul style={{ margin: '8px 0 0 18px', padding: 0 }}>
                  {a.items.slice(0, 5).map((item) => (
                    <li key={item.id}>
                      {item.label}: {typeof item.value === 'number' ? item.value.toLocaleString('en-IN') : item.value}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="sa-two">
        <div className="sa-card">
          <h2>Records</h2>
          {lists.length === 0 && <p className="sa-hint">Nothing has been recorded yet.</p>}
          <ul className="sa-list">
            {lists.map((m) => (
              <li key={m.key}>
                <Link to={`/superadmin/data/${m.key}`}>
                  <span>
                    {m.label}
                    {!m.isActive && <span className="sa-badge" style={{ marginLeft: 8 }}>Hidden</span>}
                  </span>
                  <b>{m.recordCount.toLocaleString('en-IN')}</b>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="sa-card">
          <div className="sa-card-header">
            <h2>Recent changes</h2>
            <Link to="/superadmin/audit" className="sa-btn sa-btn-sm">
              See all
            </Link>
          </div>
          {recentChanges.length === 0 ? (
            <p className="sa-hint">Changes you make in this portal are listed here.</p>
          ) : (
            <div className="sa-feed">
              {recentChanges.slice(0, 5).map((c) => (
                <div key={c._id} className="sa-feed-row">
                  <span className={`sa-feed-dot act-${c.action}`} />
                  <div className="sa-feed-body">
                    <div className="sa-feed-summary">{c.summary}</div>
                    <div className="sa-feed-meta">
                      {c.userName} &middot; {new Date(c.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
