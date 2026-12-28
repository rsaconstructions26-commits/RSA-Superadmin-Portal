import React, { useEffect, useState } from 'react';
import { superadminApi } from '../../../api';
import { usePortal } from './SuperadminPortal.jsx';

const ACTION_LABEL = { view: 'See', edit: 'Add / edit', delete: 'Delete' };

/** What manager and staff accounts may do. The server enforces it on every request. */
export default function Permissions() {
  const { flash } = usePortal();
  const [data, setData] = useState(null);
  const [denied, setDenied] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState('');

  useEffect(() => {
    superadminApi
      .permissions()
      .then((res) => {
        setData(res.data);
        setDenied(res.data.denied);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Could not load the permissions'));
  }, []);

  const toggle = (role, rule) =>
    setDenied((prev) => ({
      ...prev,
      [role]: prev[role].includes(rule) ? prev[role].filter((r) => r !== rule) : [...prev[role], rule],
    }));

  const save = async (role) => {
    setSaving(role);
    setError('');
    try {
      await superadminApi.updatePermissions(role, denied[role]);
      setData((prev) => ({ ...prev, denied: { ...prev.denied, [role]: denied[role] } }));
      flash(`Saved what ${role} accounts can do`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save');
    } finally {
      setSaving('');
    }
  };

  return (
    <div>
      <h2 className="sa-section-title">Permissions</h2>
      <p className="sa-section-lede">
        Untick what each role should not do. Changes apply at once, in the portals and in the apps. Admin accounts are not
        limited.
      </p>
      {error && <div className="sa-alert sa-alert-error">{error}</div>}
      {!data && !error && <div className="sa-hint">Loading...</div>}
      {data &&
        data.roles.map((role) => {
          const changed = [...denied[role]].sort().join() !== [...data.denied[role]].sort().join();
          return (
            <div className="sa-card" key={role}>
              <div className="sa-card-header">
                <h2>{role === 'manager' ? 'Manager' : 'Staff'}</h2>
                <button type="button" className="sa-btn sa-btn-sm sa-btn-primary" disabled={!changed || saving === role} onClick={() => save(role)}>
                  {saving === role ? 'Saving...' : 'Save'}
                </button>
              </div>
              <div className="sa-table-wrap">
                <table className="sa-table">
                  <thead>
                    <tr>
                      <th>Area</th>
                      {data.actions.map((a) => (
                        <th key={a}>{ACTION_LABEL[a]}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.areas.map((area) => {
                      const hidden = denied[role].includes(`${area.key}:view`);
                      return (
                        <tr key={area.key}>
                          <td>{area.label}</td>
                          {data.actions.map((action) => {
                            const rule = `${area.key}:${action}`;
                            return (
                              <td key={action}>
                                <label className="sa-checkline">
                                  <input
                                    type="checkbox"
                                    aria-label={`${role}: ${ACTION_LABEL[action]} ${area.label}`}
                                    checked={!denied[role].includes(rule) && !(hidden && action !== 'view')}
                                    disabled={hidden && action !== 'view'}
                                    onChange={() => toggle(role, rule)}
                                  />
                                </label>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
    </div>
  );
}
