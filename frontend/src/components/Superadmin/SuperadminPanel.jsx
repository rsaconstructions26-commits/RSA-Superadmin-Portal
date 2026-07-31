import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { settingsApi } from '../../api';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';

/**
 * Superadmin control panel - a hidden, isSuperAdmin-gated screen for editing
 * the value-lists that used to be hardcoded (Delivery Note Particulars,
 * Material Categories/Units, generic Item Columns, and now Labour Sites).
 * Reached by clicking the sidebar logo 5 times.
 *
 * DESIGNED TO GROW: each editable area is registered as one entry in
 * SUPERADMIN_SECTIONS below, rendered through a shared sub-tab strip. Adding
 * a future config area (e.g. a new module, or an ASI-driven automation rule
 * set) means adding one more section here and one more backend Settings
 * field/route - the panel shell, auth gate, and navigation don't need to
 * change. This is intentional groundwork for the system evolving over time,
 * not a one-off screen.
 */
const SUPERADMIN_SECTIONS = [
  { key: 'particulars', label: 'Delivery Note Particulars' },
  { key: 'columns', label: 'Item Columns (Discount, etc.)' },
  { key: 'materials', label: 'Material Categories & Units' },
  { key: 'sites', label: 'Labour Sites' },
];

/**
 * `embedded` is set when this panel is rendered as the "Lists & Particulars"
 * screen inside the Superadmin Portal, which already provides its own
 * masthead and navigation. Standalone (at /superadmin-classic) it keeps the
 * page header and Back link it has always had.
 */
export default function SuperadminPanel({ embedded = false }) {
  const { t } = useLanguage();
  const [activeSection, setActiveSection] = useState('particulars');
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = () => {
    setLoading(true);
    settingsApi
      .get()
      .then((res) => setSettings(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load settings'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    reload();
  }, []);

  return (
    <div>
      {!embedded && (
        <div className="page-header">
          <h1 className="page-title">Superadmin</h1>
          <Link to="/dashboard" className="btn btn-ghost btn-sm">
            {t('print.back')}
          </Link>
        </div>
      )}
      {embedded && (
        <>
          <h2 className="sa-section-title">Lists &amp; Particulars</h2>
          <p className="sa-section-lede">
            The value lists that feed the built-in forms: the pre-printed Delivery Note particulars, the extra
            columns on the Delivery Note items table, and the Category/Unit/Site suggestion lists. Everything
            here saves straight to the database and shows up for Admin, Manager and Staff on their next load.
          </p>
        </>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="report-tabs">
        {SUPERADMIN_SECTIONS.map((s) => (
          <button
            key={s.key}
            className={`tab-link${activeSection === s.key ? ' active' : ''}`}
            onClick={() => setActiveSection(s.key)}
            type="button"
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading && <div className="page-loading">{t('common.loading')}</div>}

      {!loading && settings && activeSection === 'particulars' && (
        <ParticularsManager particulars={settings.particulars} onChange={reload} />
      )}
      {!loading && settings && activeSection === 'columns' && (
        <ColumnsManager columns={settings.itemColumns} onChange={reload} />
      )}
      {!loading && settings && activeSection === 'materials' && (
        <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <OrderedListManager
            title="Material Categories"
            hint="Shown as suggestions in the Material Entry form's Category field. Add, edit, reorder (the order shown here is the suggestion order), or delete a category any time - no code deploy needed."
            values={settings.materialCategories}
            onAdd={(value) => settingsApi.addCategory(value).then(reload)}
            onUpdate={(index, value) => settingsApi.updateCategory(index, value).then(reload)}
            onMove={(index, direction) => settingsApi.moveCategory(index, direction).then(reload)}
            onRemove={(index) => settingsApi.removeCategory(index).then(reload)}
          />
          <OrderedListManager
            title="Units"
            hint="Shown as suggestions in the Material Entry form's Unit field. Add, edit, reorder, or delete a unit any time - no code deploy needed."
            values={settings.materialUnits}
            onAdd={(value) => settingsApi.addUnit(value).then(reload)}
            onUpdate={(index, value) => settingsApi.updateUnit(index, value).then(reload)}
            onMove={(index, direction) => settingsApi.moveUnit(index, direction).then(reload)}
            onRemove={(index) => settingsApi.removeUnit(index).then(reload)}
          />
        </div>
      )}
      {!loading && settings && activeSection === 'sites' && (
        <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
          <OrderedListManager
            title="Construction Sites"
            hint="The site list used throughout the Labour module - assigning a worker to a site, filtering the Site Sheet, and rolling up the All Sites summary. Add, edit, reorder, or delete a site here as projects open and close."
            values={settings.sites || []}
            onAdd={(value) => settingsApi.addSite(value).then(reload)}
            onUpdate={(index, value) => settingsApi.updateSite(index, value).then(reload)}
            onMove={(index, direction) => settingsApi.moveSite(index, direction).then(reload)}
            onRemove={(index) => settingsApi.removeSite(index).then(reload)}
          />
        </div>
      )}
    </div>
  );
}

function ParticularsManager({ particulars, onChange }) {
  const [newNo, setNewNo] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newLabelEn, setNewLabelEn] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editNo, setEditNo] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editLabelEn, setEditLabelEn] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const startEdit = (p) => {
    setEditingId(p._id);
    setEditNo(p.no || '');
    setEditLabel(p.label);
    setEditLabelEn(p.labelEn || '');
  };
  const cancelEdit = () => setEditingId(null);

  const saveEdit = async (id) => {
    setBusy(true);
    setLocalError('');
    try {
      await settingsApi.updateParticular(id, { no: editNo, label: editLabel, labelEn: editLabelEn });
      setEditingId(null);
      onChange();
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Failed to update');
    } finally {
      setBusy(false);
    }
  };

  const move = async (id, direction) => {
    setBusy(true);
    try {
      await settingsApi.moveParticular(id, direction);
      onChange();
    } finally {
      setBusy(false);
    }
  };

  const addParticular = async (e) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setBusy(true);
    setLocalError('');
    try {
      await settingsApi.addParticular({ no: newNo.trim(), label: newLabel.trim(), labelEn: newLabelEn.trim() });
      setNewNo('');
      setNewLabel('');
      setNewLabelEn('');
      onChange();
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Failed to add');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await settingsApi.removeParticular(deleteTarget._id);
      setDeleteTarget(null);
      onChange();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <h2>Delivery Note Particulars</h2>
      <p className="amount-display" style={{ marginTop: 0 }}>
        This is the pre-printed row list on the Delivery Note (No. / Particulars). Changes here appear
        immediately on the Create Delivery Note form and the printed note - no code deploy needed.
        Fill in both "Label (Tamil)" and "Label (English)" so the row's name switches correctly with
        the language toggle; if English is left blank, the Tamil text is shown for both languages.
      </p>
      {localError && <div className="alert alert-error">{localError}</div>}

      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: 70 }}>No.</th>
            <th>Label (Tamil)</th>
            <th>Label (English)</th>
            <th style={{ width: 220 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {particulars.map((p) => (
            <tr key={p._id}>
              {editingId === p._id ? (
                <>
                  <td>
                    <input value={editNo} onChange={(e) => setEditNo(e.target.value)} style={{ width: 60 }} />
                  </td>
                  <td>
                    <input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} style={{ width: '100%' }} />
                  </td>
                  <td>
                    <input
                      value={editLabelEn}
                      onChange={(e) => setEditLabelEn(e.target.value)}
                      placeholder="(same as Tamil if left blank)"
                      style={{ width: '100%' }}
                    />
                  </td>
                  <td className="row-actions">
                    <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => saveEdit(p._id)}>
                      Save
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={cancelEdit}>
                      Cancel
                    </button>
                  </td>
                </>
              ) : (
                <>
                  <td>{p.no}</td>
                  <td>{p.label}</td>
                  <td>{p.labelEn || <span className="stat-sub">(same as Tamil)</span>}</td>
                  <td className="row-actions">
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => move(p._id, 'up')} title="Move up">
                      ↑
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => move(p._id, 'down')} title="Move down">
                      ↓
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => startEdit(p)}>
                      Edit
                    </button>
                    <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => setDeleteTarget(p)}>
                      Delete
                    </button>
                  </td>
                </>
              )}
            </tr>
          ))}
          {particulars.length === 0 && (
            <tr>
              <td colSpan={4} className="empty-row">
                No particulars yet - add the first row below.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <form className="form-grid" style={{ marginTop: 16 }} onSubmit={addParticular}>
        <div className="form-field">
          <label>No. (e.g. 21, 15g)</label>
          <input value={newNo} onChange={(e) => setNewNo(e.target.value)} placeholder="21" />
        </div>
        <div className="form-field form-field-wide">
          <label>Label (Tamil)</label>
          <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="New particular name" required />
        </div>
        <div className="form-field form-field-wide">
          <label>Label (English)</label>
          <input
            value={newLabelEn}
            onChange={(e) => setNewLabelEn(e.target.value)}
            placeholder="(same as Tamil if left blank)"
          />
        </div>
        <div className="form-field">
          <label>&nbsp;</label>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            + Add Row
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete particular"
        message={deleteTarget ? `Delete "${deleteTarget.label}"? This cannot be undone.` : ''}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        danger
      />
    </div>
  );
}

const COLUMN_TYPE_OPTIONS = [
  { value: 'number', label: 'Number (flat amount)' },
  { value: 'percent', label: 'Percent (%)' },
  { value: 'text', label: 'Text (no effect on Amount)' },
];
const COLUMN_EFFECT_OPTIONS = [
  { value: 'subtract', label: 'Subtract from Amount (e.g. Discount)' },
  { value: 'add', label: 'Add to Amount (e.g. Surcharge)' },
];

function ColumnsManager({ columns, onChange }) {
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState('number');
  const [newEffect, setNewEffect] = useState('subtract');
  const [editingId, setEditingId] = useState(null);
  const [editLabel, setEditLabel] = useState('');
  const [editType, setEditType] = useState('number');
  const [editEffect, setEditEffect] = useState('subtract');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const startEdit = (c) => {
    setEditingId(c._id);
    setEditLabel(c.label);
    setEditType(c.type);
    setEditEffect(c.effect);
  };
  const cancelEdit = () => setEditingId(null);

  const saveEdit = async (id) => {
    setBusy(true);
    setLocalError('');
    try {
      await settingsApi.updateColumn(id, { label: editLabel, type: editType, effect: editEffect });
      setEditingId(null);
      onChange();
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Failed to update');
    } finally {
      setBusy(false);
    }
  };

  const move = async (id, direction) => {
    setBusy(true);
    try {
      await settingsApi.moveColumn(id, direction);
      onChange();
    } finally {
      setBusy(false);
    }
  };

  const addColumn = async (e) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setBusy(true);
    setLocalError('');
    try {
      await settingsApi.addColumn({ label: newLabel.trim(), type: newType, effect: newEffect });
      setNewLabel('');
      setNewType('number');
      setNewEffect('subtract');
      onChange();
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Failed to add');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await settingsApi.removeColumn(deleteTarget._id);
      setDeleteTarget(null);
      onChange();
    } finally {
      setBusy(false);
    }
  };

  const effectLabel = (col) => {
    if (col.type === 'text') return '—';
    return col.effect === 'add' ? 'Adds to Amount' : 'Subtracts from Amount';
  };

  return (
    <div className="panel">
      <h2>Item Columns</h2>
      <p className="amount-display" style={{ marginTop: 0 }}>
        Add extra columns to the Delivery Note items table - a Discount, a Discount %, a surcharge,
        or a plain text note per row. These appear on the Create Delivery Note form and the printed
        note automatically, right after Rate and before Amount. Number/Percent columns with an
        Add/Subtract effect change the calculated Amount live; Text columns are informational only.
      </p>
      {localError && <div className="alert alert-error">{localError}</div>}

      <table className="data-table">
        <thead>
          <tr>
            <th>Label</th>
            <th style={{ width: 170 }}>Type</th>
            <th style={{ width: 200 }}>Effect on Amount</th>
            <th style={{ width: 220 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {columns.map((c) => (
            <tr key={c._id}>
              {editingId === c._id ? (
                <>
                  <td>
                    <input value={editLabel} onChange={(e) => setEditLabel(e.target.value)} style={{ width: '100%' }} />
                  </td>
                  <td>
                    <select
                      value={editType}
                      onChange={(e) => {
                        setEditType(e.target.value);
                        if (e.target.value === 'text') setEditEffect('none');
                        else if (editEffect === 'none') setEditEffect('subtract');
                      }}
                    >
                      {COLUMN_TYPE_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {editType !== 'text' && (
                      <select value={editEffect} onChange={(e) => setEditEffect(e.target.value)}>
                        {COLUMN_EFFECT_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    )}
                    {editType === 'text' && <span className="stat-sub">—</span>}
                  </td>
                  <td className="row-actions">
                    <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => saveEdit(c._id)}>
                      Save
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={cancelEdit}>
                      Cancel
                    </button>
                  </td>
                </>
              ) : (
                <>
                  <td>{c.label}</td>
                  <td>{COLUMN_TYPE_OPTIONS.find((o) => o.value === c.type)?.label || c.type}</td>
                  <td>{effectLabel(c)}</td>
                  <td className="row-actions">
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => move(c._id, 'up')} title="Move up">
                      ↑
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => move(c._id, 'down')} title="Move down">
                      ↓
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => startEdit(c)}>
                      Edit
                    </button>
                    <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => setDeleteTarget(c)}>
                      Delete
                    </button>
                  </td>
                </>
              )}
            </tr>
          ))}
          {columns.length === 0 && (
            <tr>
              <td colSpan={4} className="empty-row">
                No extra columns yet - add one below (e.g. "Discount").
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <form className="form-grid" style={{ marginTop: 16 }} onSubmit={addColumn}>
        <div className="form-field">
          <label>Label</label>
          <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Discount" required />
        </div>
        <div className="form-field">
          <label>Type</label>
          <select
            value={newType}
            onChange={(e) => {
              setNewType(e.target.value);
              if (e.target.value === 'text') setNewEffect('none');
              else if (newEffect === 'none') setNewEffect('subtract');
            }}
          >
            {COLUMN_TYPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        {newType !== 'text' && (
          <div className="form-field">
            <label>Effect</label>
            <select value={newEffect} onChange={(e) => setNewEffect(e.target.value)}>
              {COLUMN_EFFECT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="form-field">
          <label>&nbsp;</label>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            + Add Column
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete column"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.label}"? Existing delivery notes keep their saved values, but this column will no longer show on new notes.`
            : ''
        }
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        danger
      />
    </div>
  );
}

// Reusable manager for simple ordered value lists (Material Categories, Material
// Units, Labour Sites) - gives them the same add / edit-in-place / move up-down /
// delete functionality as the Particulars and Item Columns managers above.
// Rows are addressed by their array index, which doubles as their display order.
function OrderedListManager({ title, hint, values, onAdd, onUpdate, onMove, onRemove }) {
  const [newValue, setNewValue] = useState('');
  const [editingIndex, setEditingIndex] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [deleteIndex, setDeleteIndex] = useState(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const startEdit = (idx, v) => {
    setEditingIndex(idx);
    setEditValue(v);
  };
  const cancelEdit = () => setEditingIndex(null);

  const saveEdit = async (idx) => {
    if (!editValue.trim()) return;
    setBusy(true);
    setLocalError('');
    try {
      await onUpdate(idx, editValue.trim());
      setEditingIndex(null);
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Failed to update');
    } finally {
      setBusy(false);
    }
  };

  const move = async (idx, direction) => {
    setBusy(true);
    try {
      await onMove(idx, direction);
    } finally {
      setBusy(false);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    if (!newValue.trim()) return;
    setBusy(true);
    setLocalError('');
    try {
      await onAdd(newValue.trim());
      setNewValue('');
    } catch (err) {
      setLocalError(err.response?.data?.message || 'Failed to add');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (deleteIndex === null) return;
    setBusy(true);
    try {
      await onRemove(deleteIndex);
      setDeleteIndex(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <h2>{title}</h2>
      <p className="amount-display" style={{ marginTop: 0 }}>
        {hint}
      </p>
      {localError && <div className="alert alert-error">{localError}</div>}

      <table className="data-table">
        <thead>
          <tr>
            <th style={{ width: 50 }}>No.</th>
            <th>Value</th>
            <th style={{ width: 220 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {values.map((v, idx) => (
            <tr key={idx}>
              {editingIndex === idx ? (
                <>
                  <td>{idx + 1}</td>
                  <td>
                    <input value={editValue} onChange={(e) => setEditValue(e.target.value)} style={{ width: '100%' }} />
                  </td>
                  <td className="row-actions">
                    <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => saveEdit(idx)}>
                      Save
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={cancelEdit}>
                      Cancel
                    </button>
                  </td>
                </>
              ) : (
                <>
                  <td>{idx + 1}</td>
                  <td>{v}</td>
                  <td className="row-actions">
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => move(idx, 'up')} title="Move up">
                      ↑
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={busy}
                      onClick={() => move(idx, 'down')}
                      title="Move down"
                    >
                      ↓
                    </button>
                    <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => startEdit(idx, v)}>
                      Edit
                    </button>
                    <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => setDeleteIndex(idx)}>
                      Delete
                    </button>
                  </td>
                </>
              )}
            </tr>
          ))}
          {values.length === 0 && (
            <tr>
              <td colSpan={3} className="empty-row">
                None yet - add the first one below.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <form className="toolbar" style={{ marginTop: 16 }} onSubmit={add}>
        <input value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="Add new value..." />
        <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
          + Add
        </button>
      </form>

      <ConfirmDialog
        open={deleteIndex !== null}
        title="Delete"
        message={deleteIndex !== null ? `Delete "${values[deleteIndex]}"? This cannot be undone.` : ''}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteIndex(null)}
        danger
      />
    </div>
  );
}
