import React, { useCallback, useEffect, useState } from 'react';
import { superadminApi } from '../../../api';
import { useAuth } from '../../../context/AuthContext.jsx';
import { usePortal } from './SuperadminPortal.jsx';

const ROLES = [
  { value: 'staff', label: 'Staff', hint: 'Can create delivery notes, material entries, labour and vouchers.' },
  { value: 'manager', label: 'Manager', hint: 'Uses the Manager portal. Signs in with a code sent by email.' },
  { value: 'admin', label: 'Admin', hint: 'Full access to the normal app, but not to this portal.' },
];

const blank = { name: '', email: '', password: '', role: 'staff', isSuperAdmin: false, codeEmail: '' };

/**
 * Create accounts, change roles, and grant or revoke superadmin.
 *
 * Passwords are only ever sent, never displayed: this screen can set a new one
 * but has no way to reveal an existing one, because the server stores only a
 * bcrypt hash and never returns it.
 */
export default function UsersRoles() {
  const { user: currentUser } = useAuth();
  const { flash } = usePortal();
  const [users, setUsers] = useState([]);
  const [draft, setDraft] = useState(blank);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const load = useCallback(() => {
    superadminApi
      .users()
      .then((res) => setUsers(res.data))
      .catch((err) => setError(err?.response?.data?.message || 'Could not load users'));
  }, []);

  useEffect(load, [load]);

  const createUser = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await superadminApi.createUser(draft);
      flash(`Account created for ${draft.name}`);
      setDraft(blank);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not create the account');
    } finally {
      setBusy(false);
    }
  };

  const updateUser = async (id, payload, message) => {
    setError('');
    try {
      await superadminApi.updateUser(id, payload);
      flash(message);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not update that account');
    }
  };

  const removeUser = async (u) => {
    if (!window.confirm(`Permanently delete the account for ${u.name}? They will not be able to sign in again.`))
      return;
    setError('');
    try {
      await superadminApi.removeUser(u.id);
      flash(`Deleted ${u.name}`);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not delete that account');
    }
  };

  const toggleActive = (u) => {
    const suspend = u.active !== false;
    if (suspend && !window.confirm(`Suspend ${u.name}? They are signed out at once and cannot sign in until you reactivate them.`)) return;
    updateUser(u.id, { active: !suspend }, `${suspend ? 'Suspended' : 'Reactivated'} ${u.name}`);
  };

  const changeCodeEmail = (u) => {
    const note = u.isSuperAdmin
      ? 'This portal will then ask you for an emailed code after the password. Check the address carefully.'
      : 'Login codes are sent here instead of the login email.';
    const next = window.prompt(`Email that receives login codes for ${u.name}. ${note} Leave empty to remove it.`, u.codeEmail || '');
    if (next === null) return;
    updateUser(u.id, { codeEmail: next.trim() }, `Saved the code email for ${u.name}`);
  };

  const submitReset = async (u) => {
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    await updateUser(u.id, { password: newPassword }, `Password reset for ${u.name}`);
    setResetting(null);
    setNewPassword('');
  };

  return (
    <div>
      <h2 className="sa-section-title">Users &amp; Roles</h2>
      <p className="sa-section-lede">
        Who can sign in, and what they can do. "Superadmin" is separate from the ordinary roles - it is what grants
        access to this portal, and only a superadmin can give it to someone else.
      </p>

      {error && <div className="sa-alert sa-alert-error">{error}</div>}

      <div className="sa-card">
        <h2>Accounts</h2>
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Portal access</th>
                <th>Last sign-in</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    {u.name}
                    {u.active === false && <span className="sa-badge sa-badge-hidden"> Suspended</span>}
                    {u.id === currentUser?.id && <span className="sa-stat-sub"> (you)</span>}
                  </td>
                  <td>
                    {u.email}
                    <div className="sa-stat-sub">{u.codeEmail ? `Codes go to ${u.codeEmail}` : 'No code email set'}</div>
                  </td>
                  <td>
                    <select
                      value={u.role}
                      onChange={(e) => updateUser(u.id, { role: e.target.value }, `${u.name} is now ${e.target.value}`)}
                      style={{ width: 120 }}
                    >
                      {ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <label className="sa-checkline">
                      <input
                        type="checkbox"
                        checked={u.isSuperAdmin}
                        onChange={(e) =>
                          updateUser(
                            u.id,
                            { isSuperAdmin: e.target.checked },
                            `${e.target.checked ? 'Granted' : 'Revoked'} superadmin for ${u.name}`
                          )
                        }
                      />
                      {u.isSuperAdmin ? <span className="sa-badge sa-badge-super">Superadmin</span> : 'No'}
                    </label>
                  </td>
                  <td>{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN') : 'Not yet'}</td>
                  <td>
                    {resetting === u.id ? (
                      <div className="sa-btn-row">
                        <input
                          type="password"
                          placeholder="New password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          style={{ width: 150 }}
                        />
                        <button type="button" className="sa-btn sa-btn-sm sa-btn-primary" onClick={() => submitReset(u)}>
                          Set
                        </button>
                        <button
                          type="button"
                          className="sa-btn sa-btn-sm"
                          onClick={() => {
                            setResetting(null);
                            setNewPassword('');
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="sa-btn-row">
                        <button type="button" className="sa-btn sa-btn-sm" onClick={() => setResetting(u.id)}>
                          Reset password
                        </button>
                        <button type="button" className="sa-btn sa-btn-sm" onClick={() => changeCodeEmail(u)}>
                          Code email
                        </button>
                        <button
                          type="button"
                          className="sa-btn sa-btn-sm"
                          onClick={() => updateUser(u.id, { signOut: true }, `${u.name} is signed out on every device`)}
                        >
                          Sign out everywhere
                        </button>
                        {u.id !== currentUser?.id && (
                          <button type="button" className="sa-btn sa-btn-sm" onClick={() => toggleActive(u)}>
                            {u.active === false ? 'Reactivate' : 'Suspend'}
                          </button>
                        )}
                        {u.id !== currentUser?.id && (
                          <button type="button" className="sa-btn sa-btn-sm sa-btn-danger" onClick={() => removeUser(u)}>
                            Delete
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td className="sa-empty" colSpan={6}>
                    No accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sa-card">
        <h2>Add an account</h2>
        <form onSubmit={createUser}>
          <div className="sa-grid">
            <div className="sa-field">
              <label htmlFor="u-name">Name</label>
              <input id="u-name" type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required />
            </div>
            <div className="sa-field">
              <label htmlFor="u-email">Email</label>
              <input
                id="u-email"
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                required
              />
            </div>
            <div className="sa-field">
              <label htmlFor="u-password">Temporary password</label>
              <input
                id="u-password"
                type="password"
                value={draft.password}
                onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                minLength={8}
                required
              />
            </div>
            <div className="sa-field">
              <label htmlFor="u-code">Code email (optional)</label>
              <input id="u-code" type="email" value={draft.codeEmail} onChange={(e) => setDraft({ ...draft, codeEmail: e.target.value })} />
            </div>
            <div className="sa-field">
              <label htmlFor="u-role">Role</label>
              <select id="u-role" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })}>
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              <span className="sa-stat-sub">{ROLES.find((r) => r.value === draft.role)?.hint}</span>
            </div>
          </div>
          <div className="sa-btn-row" style={{ marginTop: 14 }}>
            <label className="sa-checkline">
              <input
                type="checkbox"
                checked={draft.isSuperAdmin}
                onChange={(e) => setDraft({ ...draft, isSuperAdmin: e.target.checked })}
              />
              Give this person superadmin access to this portal
            </label>
            <button type="submit" className="sa-btn sa-btn-primary" disabled={busy}>
              {busy ? 'Creating...' : 'Create account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
