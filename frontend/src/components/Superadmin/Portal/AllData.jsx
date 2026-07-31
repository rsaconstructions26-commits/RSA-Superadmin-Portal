import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { moduleApi, recordApi, superadminApi } from '../../../api';
import { usePortal } from './SuperadminPortal.jsx';

/**
 * One table for every module in the system, built-in or custom.
 *
 * A deliberate limit, stated on screen rather than hidden: core business
 * fields are read-only here. Editing a delivery note's items or a labour
 * entry's wage has consequences - stock deduction, running balances, note
 * numbering - that live in those modules' own controllers. A generic table
 * editor writing straight to the collection would skip all of it and quietly
 * corrupt the numbers. So core edits link out to the real screen, and the
 * columns a Superadmin added (which nothing computes from) are editable here.
 */
function formatCell(column, value) {
  if (value === null || value === undefined || value === '') return '-';
  if (column.type === 'date') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString('en-IN');
  }
  if (column.type === 'number') return Number(value).toLocaleString('en-IN');
  if (column.type === 'percent') return `${value}%`;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

export default function AllData() {
  const { moduleKey } = useParams();
  const navigate = useNavigate();
  const { flash } = usePortal();

  const [modules, setModules] = useState([]);
  const [selectedKey, setSelectedKey] = useState(moduleKey || '');
  const [view, setView] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedRows, setSelectedRows] = useState([]);
  const [editing, setEditing] = useState(null);
  const [editValues, setEditValues] = useState({});

  useEffect(() => {
    moduleApi
      .listAll()
      .then((res) => {
        setModules(res.data);
        setSelectedKey((cur) => cur || (res.data[0] ? res.data[0].key : ''));
      })
      .catch((err) => setError(err?.response?.data?.message || 'Could not load modules'));
  }, []);

  useEffect(() => {
    if (moduleKey && moduleKey !== selectedKey) setSelectedKey(moduleKey);
  }, [moduleKey]);

  const load = useCallback(() => {
    if (!selectedKey) return;
    setLoading(true);
    superadminApi
      .moduleData(selectedKey, { search, page, limit: 50 })
      .then((res) => {
        setView(res.data);
        setError('');
        setSelectedRows([]);
      })
      .catch((err) => setError(err?.response?.data?.message || 'Could not load this data'))
      .finally(() => setLoading(false));
  }, [selectedKey, search, page]);

  useEffect(load, [load]);

  const selectModule = (key) => {
    setSelectedKey(key);
    setSearch('');
    setPage(1);
    setEditing(null);
    navigate(`/superadmin/data/${key}`, { replace: true });
  };

  const extraColumns = view ? view.columns.filter((c) => !c.isCore) : [];

  const startEdit = (row) => {
    setEditing(row.id);
    setEditValues(
      extraColumns.reduce((acc, c) => {
        acc[c.key] = row.values[c.key] ?? '';
        return acc;
      }, {})
    );
  };

  const saveEdit = async (row) => {
    try {
      if (view.module.isSystem) {
        await superadminApi.updateRecordExtra(selectedKey, row.id, editValues);
      } else {
        await recordApi.update(selectedKey, row.id, editValues);
      }
      setEditing(null);
      flash('Saved');
      load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save');
    }
  };

  const bulkDelete = async () => {
    if (selectedRows.length === 0) return;
    if (
      !window.confirm(
        `Delete ${selectedRows.length} row(s) from ${view.module.label}? They are hidden from the list and kept in the database.`
      )
    )
      return;
    try {
      await recordApi.bulkRemove(selectedKey, selectedRows, false);
      flash(`${selectedRows.length} row(s) deleted`);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not delete those rows');
    }
  };

  const exportCsv = async () => {
    try {
      await superadminApi.exportModuleData(selectedKey);
      flash('Export downloaded');
    } catch (err) {
      setError(err.message || 'Export failed');
    }
  };

  const toggleRow = (id) =>
    setSelectedRows((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]));

  return (
    <div>
      <h2 className="sa-section-title">All Data</h2>
      <p className="sa-section-lede">
        Every record in the system, module by module. This is the same data the Admin portal shows - one database,
        no copies, no syncing.
      </p>

      {error && <div className="sa-alert sa-alert-error">{error}</div>}

      <div className="sa-card">
        <div className="sa-card-header">
          <div className="sa-field" style={{ maxWidth: 340 }}>
            <label htmlFor="ad-module">Module</label>
            <select id="ad-module" value={selectedKey} onChange={(e) => selectModule(e.target.value)}>
              {modules.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.icon} {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sa-btn-row">
            <input
              type="search"
              placeholder="Search..."
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              style={{ width: 200 }}
            />
            <button type="button" className="sa-btn" onClick={exportCsv}>
              Export CSV
            </button>
            {view && !view.module.isSystem && selectedRows.length > 0 && (
              <button type="button" className="sa-btn sa-btn-danger" onClick={bulkDelete}>
                Delete {selectedRows.length} selected
              </button>
            )}
          </div>
        </div>

        {view?.note && <div className="sa-alert sa-alert-info">{view.note}</div>}

        {view && view.module.isSystem && view.columns.length > 0 && (
          <div className="sa-alert sa-alert-info">
            The built-in columns on {view.module.label} are shown read-only here. Edit them on the{' '}
            <Link to={view.module.editRoute} style={{ color: 'inherit', fontWeight: 700 }}>
              {view.module.label}
            </Link>{' '}
            screen, where the stock, numbering and balance calculations run.
            {extraColumns.length > 0 && ' The columns you added are editable in this table.'}
          </div>
        )}

        {loading ? (
          <p className="sa-hint">Loading...</p>
        ) : !view || view.columns.length === 0 ? (
          <p className="sa-hint">{view?.note || 'Nothing to show for this module.'}</p>
        ) : (
          <>
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead>
                  <tr>
                    {!view.module.isSystem && <th style={{ width: 30 }} />}
                    {view.columns.map((c) => (
                      <th key={c.key} className={c.isCore ? '' : 'sa-col-extra'}>
                        {c.label}
                        {!c.isCore && ' ＋'}
                      </th>
                    ))}
                    {extraColumns.length > 0 && <th style={{ width: 120 }} />}
                  </tr>
                </thead>
                <tbody>
                  {view.rows.length === 0 ? (
                    <tr>
                      <td className="sa-empty" colSpan={view.columns.length + 2}>
                        No records.
                      </td>
                    </tr>
                  ) : (
                    view.rows.map((row) => (
                      <tr key={row.id}>
                        {!view.module.isSystem && (
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedRows.includes(row.id)}
                              onChange={() => toggleRow(row.id)}
                              aria-label="Select row"
                            />
                          </td>
                        )}
                        {view.columns.map((c) => (
                          <td key={c.key} className={c.type === 'number' || c.type === 'percent' ? 'num' : ''}>
                            {editing === row.id && !c.isCore ? (
                              <input
                                type={c.type === 'number' || c.type === 'percent' ? 'number' : c.type === 'date' ? 'date' : 'text'}
                                value={editValues[c.key] ?? ''}
                                onChange={(e) => setEditValues((v) => ({ ...v, [c.key]: e.target.value }))}
                              />
                            ) : (
                              formatCell(c, row.values[c.key])
                            )}
                          </td>
                        ))}
                        {extraColumns.length > 0 && (
                          <td>
                            {editing === row.id ? (
                              <div className="sa-btn-row">
                                <button type="button" className="sa-btn sa-btn-sm sa-btn-primary" onClick={() => saveEdit(row)}>
                                  Save
                                </button>
                                <button type="button" className="sa-btn sa-btn-sm" onClick={() => setEditing(null)}>
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button type="button" className="sa-btn sa-btn-sm" onClick={() => startEdit(row)}>
                                Edit
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {view.pages > 1 && (
              <div className="sa-btn-row" style={{ marginTop: 14, justifyContent: 'space-between' }}>
                <button type="button" className="sa-btn sa-btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </button>
                <span className="sa-stat-sub">
                  Page {view.page} of {view.pages} &middot; {view.total} records
                </span>
                <button
                  type="button"
                  className="sa-btn sa-btn-sm"
                  disabled={page >= view.pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
