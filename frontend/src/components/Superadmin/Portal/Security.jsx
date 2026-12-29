import React, { useCallback, useEffect, useState } from 'react';
import { superadminApi } from '../../../api';
import { usePortal } from './SuperadminPortal.jsx';

/** Security checks, full backup download, and who signed in. */
export default function Security() {
  const { flash } = usePortal();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    superadminApi
      .security()
      .then((res) => setData(res.data))
      .catch((err) => setError(err?.response?.data?.message || 'Could not load the security page'));
  }, []);
  useEffect(load, [load]);

  const backup = async () => {
    setBusy(true);
    setError('');
    try {
      await superadminApi.backup();
      flash('Backup downloaded. Keep it somewhere private.');
      load();
    } catch (err) {
      setError(err.message || 'Could not download the backup');
    } finally {
      setBusy(false);
    }
  };

  const open = data ? data.checks.filter((c) => !c.ok).length : 0;
  return (
    <div>
      <h2 className="sa-section-title">Security</h2>
      <p className="sa-section-lede">What needs fixing, a copy of all your data, and who has been signing in.</p>
      {error && <div className="sa-alert sa-alert-error">{error}</div>}
      {!data && !error && <div className="sa-hint">Checking...</div>}
      {data && (
        <>
          <div className="sa-card">
            <h2 style={{ marginBottom: 12 }}>{open === 0 ? 'All checks passed' : `${open} to fix`}</h2>
            <div className="sa-table-wrap">
              <table className="sa-table">
                <tbody>
                  {data.checks.map((c) => (
                    <tr key={c.key}>
                      <td>
                        <span className={`sa-badge ${c.ok ? 'sa-badge-custom' : 'sa-badge-super'}`}>{c.ok ? 'OK' : 'Fix'}</span>
                      </td>
                      <td>
                        <strong>{c.label}</strong>
                      </td>
                      {/* The server's text uses the old screen name. */}
                      <td>{c.detail.replace('Users & Roles', 'People')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="sa-card">
            <div className="sa-card-header">
              <h2>Full backup</h2>
              <button type="button" className="sa-btn sa-btn-primary" disabled={busy} onClick={backup}>
                {busy ? 'Preparing...' : 'Download backup'}
              </button>
            </div>
            <p className="sa-hint">
              Every record in one file, without passwords. It contains customer details, so do not share it or put it on
              GitHub.
            </p>
          </div>

          <div className="sa-card">
            <h2 style={{ marginBottom: 12 }}>Recent sign-ins</h2>
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>What happened</th>
                    <th>From (IP address)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.signIns.map((s) => (
                    <tr key={s._id}>
                      <td>{new Date(s.createdAt).toLocaleString('en-IN')}</td>
                      <td>{s.action === 'login' ? s.summary : <strong>{s.summary}</strong>}</td>
                      <td>{s.ip}</td>
                    </tr>
                  ))}
                  {data.signIns.length === 0 && (
                    <tr>
                      <td className="sa-empty" colSpan={3}>
                        No sign-ins recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
