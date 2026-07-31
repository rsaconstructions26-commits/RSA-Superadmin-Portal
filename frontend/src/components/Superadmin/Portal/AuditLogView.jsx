import React, { useCallback, useEffect, useState } from 'react';
import { superadminApi } from '../../../api';

const ENTITIES = ['', 'module', 'field', 'record', 'user', 'setting', 'automation'];
const ACTIONS = ['', 'create', 'update', 'delete', 'restore', 'reorder', 'other'];

/**
 * Searchable history of every change made through the Portal (and by the
 * assistant, which writes to the same log).
 *
 * The before/after values are shown on demand rather than up front: the
 * one-line summary is what makes the feed readable, and the raw values are
 * what makes it useful when something needs to be put back the way it was.
 */
export default function AuditLogView() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, pages: 1 });
  const [filters, setFilters] = useState({ search: '', entity: '', action: '' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    superadminApi
      .audit({ ...filters, page, limit: 50 })
      .then((res) => {
        setLogs(res.data);
        setMeta({ total: res.total, page: res.page, pages: res.pages });
        setError('');
      })
      .catch((err) => setError(err?.response?.data?.message || 'Could not load the audit log'))
      .finally(() => setLoading(false));
  }, [filters, page]);

  useEffect(load, [load]);

  const setFilter = (key, value) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  };

  return (
    <div>
      <h2 className="sa-section-title">Audit Log</h2>
      <p className="sa-section-lede">
        Every change made in this portal, who made it, and when. Actions taken by the chat assistant appear here
        too, tagged so you can tell them apart. This log is written by the server and cannot be edited from the
        app - that is what makes it worth trusting.
      </p>

      {error && <div className="sa-alert sa-alert-error">{error}</div>}

      <div className="sa-card">
        <div className="sa-grid" style={{ marginBottom: 14 }}>
          <div className="sa-field">
            <label htmlFor="audit-search">Search</label>
            <input
              id="audit-search"
              type="search"
              placeholder="Search descriptions, modules, people..."
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
            />
          </div>
          <div className="sa-field">
            <label htmlFor="audit-entity">Type</label>
            <select id="audit-entity" value={filters.entity} onChange={(e) => setFilter('entity', e.target.value)}>
              {ENTITIES.map((e) => (
                <option key={e} value={e}>
                  {e === '' ? 'All types' : e}
                </option>
              ))}
            </select>
          </div>
          <div className="sa-field">
            <label htmlFor="audit-action">Action</label>
            <select id="audit-action" value={filters.action} onChange={(e) => setFilter('action', e.target.value)}>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a === '' ? 'All actions' : a}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p className="sa-hint">Loading...</p>
        ) : logs.length === 0 ? (
          <p className="sa-hint">No matching entries.</p>
        ) : (
          <div className="sa-feed">
            {logs.map((log) => (
              <div key={log._id} className="sa-feed-row">
                <span className={`sa-feed-dot act-${log.action}`} />
                <div className="sa-feed-body">
                  <div className="sa-feed-summary">{log.summary}</div>
                  <div className="sa-feed-meta">
                    {log.userName || 'system'} &middot; {new Date(log.createdAt).toLocaleString('en-IN')} &middot;{' '}
                    {log.entity}
                    {log.entityKey ? ` (${log.entityKey})` : ''}
                    {log.source !== 'ui' && <span className="sa-feed-source">{log.source}</span>}
                    {(log.before || log.after) && (
                      <button
                        type="button"
                        className="sa-btn sa-btn-sm"
                        style={{ marginLeft: 10 }}
                        onClick={() => setExpanded(expanded === log._id ? null : log._id)}
                      >
                        {expanded === log._id ? 'Hide values' : 'Show values'}
                      </button>
                    )}
                  </div>
                  {expanded === log._id && (
                    <pre
                      style={{
                        marginTop: 8,
                        fontSize: 11,
                        background: 'var(--sa-surface-2)',
                        border: '1px solid var(--sa-border)',
                        borderRadius: 7,
                        padding: 10,
                        overflowX: 'auto',
                      }}
                    >
                      {JSON.stringify({ before: log.before, after: log.after }, null, 2)}
                    </pre>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {meta.pages > 1 && (
          <div className="sa-btn-row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
            <button type="button" className="sa-btn sa-btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <span className="sa-stat-sub">
              Page {meta.page} of {meta.pages} &middot; {meta.total} entries
            </span>
            <button
              type="button"
              className="sa-btn sa-btn-sm"
              disabled={page >= meta.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
