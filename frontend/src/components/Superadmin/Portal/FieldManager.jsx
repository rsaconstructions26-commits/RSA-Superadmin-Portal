import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { moduleApi, settingsApi } from '../../../api';
import { usePortal } from './SuperadminPortal.jsx';

const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'percent', label: 'Percent (%)' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown' },
  { value: 'boolean', label: 'Yes / No' },
  { value: 'reference', label: 'Link to another module' },
];

const EFFECTS = [
  { value: 'none', label: 'No effect on totals' },
  { value: 'add', label: 'Adds to the total' },
  { value: 'subtract', label: 'Subtracts from the total' },
];

const blankField = {
  label: '',
  type: 'text',
  effect: 'none',
  required: false,
  options: '',
  referenceModule: '',
  showInTable: true,
  showInForm: true,
  showInPrint: false,
  helpText: '',
};

/**
 * Add, edit, reorder and remove columns on ANY module - the generalization of
 * the old Item Columns editor, which only ever worked for the Delivery Note.
 *
 * Ordering is real drag-and-drop and writes the whole left-to-right order in
 * one request, rather than the append-only behavior the original editor had.
 *
 * Billing is a special case with two distinct column sets, and the screen says
 * so rather than pretending otherwise: the ITEM columns (one value per line of
 * the note - Discount, Discount %) still live in Settings.itemColumns because
 * the printed pad and the amount calculation read them from there, while NOTE
 * columns (one value for the whole note) live in the module registry like
 * every other module's.
 */
export default function FieldManager() {
  const { moduleKey } = useParams();
  const navigate = useNavigate();
  const { flash, refreshNav } = usePortal();

  const [modules, setModules] = useState([]);
  const [selectedKey, setSelectedKey] = useState(moduleKey || '');
  const [itemColumns, setItemColumns] = useState([]);
  const [draft, setDraft] = useState(blankField);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const dragKey = useRef(null);
  const [dragOverId, setDragOverId] = useState(null);

  const selected = modules.find((m) => m.key === selectedKey) || null;

  const load = useCallback(async () => {
    try {
      const res = await moduleApi.listAll();
      setModules(res.data);
      setSelectedKey((current) => current || (res.data[0] ? res.data[0].key : ''));
      setError('');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load modules');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // The Delivery Note's line-level columns come from the settings endpoint,
  // not the module registry - see the note above.
  useEffect(() => {
    if (selectedKey !== 'billing') return;
    settingsApi
      .get()
      .then((res) => setItemColumns(res.data.itemColumns || []))
      .catch(() => setItemColumns([]));
  }, [selectedKey]);

  useEffect(() => {
    if (moduleKey && moduleKey !== selectedKey) setSelectedKey(moduleKey);
  }, [moduleKey]);

  const selectModule = (key) => {
    setSelectedKey(key);
    setEditingId(null);
    setDraft(blankField);
    setError('');
    navigate(`/superadmin/fields/${key}`, { replace: true });
  };

  // Reloads this screen's copy of the registry, then the app-wide one so the
  // main sidebar and every open form pick the change up immediately.
  const afterChange = async (message) => {
    await load();
    await refreshNav();
    flash(message);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selected) return;
    if (!draft.label.trim()) {
      setError('Give the column a name');
      return;
    }
    setBusy(true);
    setError('');
    const payload = {
      label: draft.label.trim(),
      type: draft.type,
      effect: draft.effect,
      required: draft.required,
      options: draft.options
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean),
      referenceModule: draft.referenceModule,
      showInTable: draft.showInTable,
      showInForm: draft.showInForm,
      showInPrint: draft.showInPrint,
      helpText: draft.helpText,
    };
    try {
      if (editingId) {
        await moduleApi.updateField(selected.key, editingId, payload);
        await afterChange(`Updated "${payload.label}"`);
      } else {
        await moduleApi.addField(selected.key, payload);
        await afterChange(`Added "${payload.label}" to ${selected.label}`);
      }
      setDraft(blankField);
      setEditingId(null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save the column');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (field) => {
    setEditingId(field.id);
    setDraft({
      label: field.label,
      type: field.type,
      effect: field.effect,
      required: field.required,
      options: (field.options || []).join(', '),
      referenceModule: field.referenceModule || '',
      showInTable: field.showInTable,
      showInForm: field.showInForm,
      showInPrint: field.showInPrint,
      helpText: field.helpText || '',
    });
  };

  const removeField = async (field, permanent) => {
    const confirmMessage = permanent
      ? `Permanently delete the "${field.label}" column definition? Values already recorded under it stay in the database but will no longer be shown anywhere.`
      : `Remove the "${field.label}" column? It disappears from the forms and tables, and every value already entered is kept so you can restore it later.`;
    if (!window.confirm(confirmMessage)) return;
    try {
      await moduleApi.removeField(selected.key, field.id, permanent);
      await afterChange(permanent ? `Permanently deleted "${field.label}"` : `Removed "${field.label}"`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not remove the column');
    }
  };

  const restoreField = async (field) => {
    try {
      await moduleApi.restoreField(selected.key, field.id);
      await afterChange(`Restored "${field.label}"`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not restore the column');
    }
  };

  // ---- Drag and drop ----
  // Reorders locally first for an immediate response, then sends the final
  // order as one request. If the write fails, `load()` in the catch puts the
  // list back to whatever the server actually has.
  const handleDrop = async (targetId) => {
    const sourceId = dragKey.current;
    dragKey.current = null;
    setDragOverId(null);
    if (!sourceId || sourceId === targetId || !selected) return;

    const ordered = selected.fields.filter((f) => f.isActive).map((f) => f.id);
    const from = ordered.indexOf(sourceId);
    const to = ordered.indexOf(targetId);
    if (from === -1 || to === -1) return;
    ordered.splice(to, 0, ordered.splice(from, 1)[0]);

    setModules((prev) =>
      prev.map((m) =>
        m.key !== selected.key
          ? m
          : { ...m, fields: [...m.fields].sort((a, b) => ordered.indexOf(a.id) - ordered.indexOf(b.id)) }
      )
    );

    try {
      await moduleApi.reorderFields(selected.key, ordered);
      await afterChange('Column order saved');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save the new order');
      load();
    }
  };

  const handleItemColumnDrop = async (targetId) => {
    const sourceId = dragKey.current;
    dragKey.current = null;
    setDragOverId(null);
    if (!sourceId || sourceId === targetId) return;

    const ordered = itemColumns.map((c) => c._id);
    const from = ordered.indexOf(sourceId);
    const to = ordered.indexOf(targetId);
    if (from === -1 || to === -1) return;
    ordered.splice(to, 0, ordered.splice(from, 1)[0]);
    setItemColumns((prev) => [...prev].sort((a, b) => ordered.indexOf(a._id) - ordered.indexOf(b._id)));

    try {
      await settingsApi.reorderColumns(ordered);
      flash('Item column order saved');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save the new order');
      settingsApi.get().then((res) => setItemColumns(res.data.itemColumns || []));
    }
  };

  const activeFields = selected ? selected.fields.filter((f) => f.isActive) : [];
  const hiddenFields = selected ? selected.fields.filter((f) => !f.isActive) : [];

  return (
    <div>
      <h2 className="sa-section-title">Field Manager</h2>
      <p className="sa-section-lede">
        Add columns to any module, choose where they show up, and drag them into the order you want them to appear
        left to right. Changes are live the moment you save - the forms, tables and exports read this list every
        time they load, so nothing needs rebuilding or redeploying.
      </p>

      {error && <div className="sa-alert sa-alert-error">{error}</div>}

      <div className="sa-card">
        <div className="sa-field" style={{ maxWidth: 340 }}>
          <label htmlFor="fm-module">Module</label>
          <select id="fm-module" value={selectedKey} onChange={(e) => selectModule(e.target.value)}>
            {modules.map((m) => (
              <option key={m.key} value={m.key}>
                {m.icon} {m.label}
                {m.isActive ? '' : ' (hidden)'}
              </option>
            ))}
          </select>
        </div>
      </div>

      {selected && (
        <>
          <div className="sa-card">
            <div className="sa-card-header">
              <h2>Columns on {selected.label}</h2>
              <span className="sa-stat-sub">{activeFields.length} active</span>
            </div>

            {activeFields.length === 0 ? (
              <p className="sa-hint">
                No extra columns yet.
                {selected.isSystem
                  ? " This module's built-in columns stay where they are - anything you add here appears alongside them."
                  : ' Add the first one below.'}
              </p>
            ) : (
              <div className="sa-field-list">
                {activeFields.map((field, index) => (
                  <div
                    key={field.id}
                    className={`sa-field-row${dragOverId === field.id ? ' is-drop-target' : ''}`}
                    draggable
                    onDragStart={() => {
                      dragKey.current = field.id;
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverId(field.id);
                    }}
                    onDragLeave={() => setDragOverId((id) => (id === field.id ? null : id))}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDrop(field.id);
                    }}
                  >
                    <span className="sa-drag-handle" title="Drag to reorder">
                      ⠿
                    </span>
                    <span className="sa-field-pos">{index + 1}</span>
                    <div className="sa-field-main">
                      <div className="sa-field-name">
                        {field.label}
                        {field.required ? ' *' : ''}
                      </div>
                      <div className="sa-field-meta">
                        <span className="sa-field-key">{field.key}</span> &middot; {field.type}
                        {field.effect !== 'none' ? ` · ${field.effect}s from total` : ''} &middot;{' '}
                        {[
                          field.showInTable ? 'table' : null,
                          field.showInForm ? 'form' : null,
                          field.showInPrint ? 'print' : null,
                        ]
                          .filter(Boolean)
                          .join(', ') || 'hidden everywhere'}
                      </div>
                    </div>
                    <div className="sa-btn-row">
                      <button type="button" className="sa-btn sa-btn-sm" onClick={() => startEdit(field)}>
                        Edit
                      </button>
                      <button type="button" className="sa-btn sa-btn-sm sa-btn-danger" onClick={() => removeField(field, false)}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {hiddenFields.length > 0 && (
              <>
                <h3 style={{ marginTop: 18 }}>Removed columns</h3>
                <p className="sa-hint">
                  These are hidden but their recorded values are still in the database. Restore one to bring it back
                  exactly as it was, or delete it permanently to drop the definition for good.
                </p>
                <div className="sa-field-list">
                  {hiddenFields.map((field) => (
                    <div key={field.id} className="sa-field-row is-inactive">
                      <span className="sa-field-pos">-</span>
                      <div className="sa-field-main">
                        <div className="sa-field-name">{field.label}</div>
                        <div className="sa-field-meta">
                          <span className="sa-field-key">{field.key}</span> &middot; {field.type}
                        </div>
                      </div>
                      <div className="sa-btn-row">
                        <button type="button" className="sa-btn sa-btn-sm" onClick={() => restoreField(field)}>
                          Restore
                        </button>
                        <button
                          type="button"
                          className="sa-btn sa-btn-sm sa-btn-danger"
                          onClick={() => removeField(field, true)}
                        >
                          Delete permanently
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {selectedKey === 'billing' && (
            <div className="sa-card">
              <div className="sa-card-header">
                <h2>Delivery Note item columns</h2>
                <span className="sa-stat-sub">{itemColumns.length} column(s)</span>
              </div>
              <p className="sa-hint">
                These are the per-line columns on the Delivery Note items table (one value per row of the note, like
                Discount). They are kept separate from the columns above, which hold one value for the note as a
                whole, because the printed pad and the amount calculation read this list directly. Drag to change
                the left-to-right order; add and edit them on the Lists &amp; Particulars screen.
              </p>
              <div className="sa-field-list">
                {itemColumns.map((col, index) => (
                  <div
                    key={col._id}
                    className={`sa-field-row${dragOverId === col._id ? ' is-drop-target' : ''}`}
                    draggable
                    onDragStart={() => {
                      dragKey.current = col._id;
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverId(col._id);
                    }}
                    onDragLeave={() => setDragOverId((id) => (id === col._id ? null : id))}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleItemColumnDrop(col._id);
                    }}
                  >
                    <span className="sa-drag-handle" title="Drag to reorder">
                      ⠿
                    </span>
                    <span className="sa-field-pos">{index + 1}</span>
                    <div className="sa-field-main">
                      <div className="sa-field-name">{col.label}</div>
                      <div className="sa-field-meta">
                        <span className="sa-field-key">{col.key}</span> &middot; {col.type} &middot; {col.effect}
                      </div>
                    </div>
                  </div>
                ))}
                {itemColumns.length === 0 && <p className="sa-hint">No item columns configured.</p>}
              </div>
            </div>
          )}

          <div className="sa-card">
            <h2>{editingId ? 'Edit column' : `Add a column to ${selected.label}`}</h2>
            <form onSubmit={handleSubmit}>
              <div className="sa-grid">
                <div className="sa-field">
                  <label htmlFor="fm-label">Column name</label>
                  <input
                    id="fm-label"
                    type="text"
                    value={draft.label}
                    onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                    placeholder="e.g. Discount %"
                  />
                </div>
                <div className="sa-field">
                  <label htmlFor="fm-type">Type</label>
                  <select id="fm-type" value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })}>
                    {FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                {(draft.type === 'number' || draft.type === 'percent') && (
                  <div className="sa-field">
                    <label htmlFor="fm-effect">Effect on totals</label>
                    <select
                      id="fm-effect"
                      value={draft.effect}
                      onChange={(e) => setDraft({ ...draft, effect: e.target.value })}
                    >
                      {EFFECTS.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {draft.type === 'select' && (
                  <div className="sa-field sa-grid-wide">
                    <label htmlFor="fm-options">Dropdown options (comma separated)</label>
                    <input
                      id="fm-options"
                      type="text"
                      value={draft.options}
                      onChange={(e) => setDraft({ ...draft, options: e.target.value })}
                      placeholder="Excavator, Crane, Mixer"
                    />
                  </div>
                )}
                {draft.type === 'reference' && (
                  <div className="sa-field">
                    <label htmlFor="fm-ref">Pull options from</label>
                    <select
                      id="fm-ref"
                      value={draft.referenceModule}
                      onChange={(e) => setDraft({ ...draft, referenceModule: e.target.value })}
                    >
                      <option value="">-- Select a module --</option>
                      {modules
                        .filter((m) => !m.isSystem)
                        .map((m) => (
                          <option key={m.key} value={m.key}>
                            {m.label}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
                <div className="sa-field sa-grid-wide">
                  <label htmlFor="fm-help">Hint shown under the input (optional)</label>
                  <input
                    id="fm-help"
                    type="text"
                    value={draft.helpText}
                    onChange={(e) => setDraft({ ...draft, helpText: e.target.value })}
                  />
                </div>
              </div>

              <div className="sa-btn-row" style={{ marginTop: 14, gap: 18 }}>
                <label className="sa-checkline">
                  <input
                    type="checkbox"
                    checked={draft.required}
                    onChange={(e) => setDraft({ ...draft, required: e.target.checked })}
                  />
                  Required
                </label>
                <label className="sa-checkline">
                  <input
                    type="checkbox"
                    checked={draft.showInForm}
                    onChange={(e) => setDraft({ ...draft, showInForm: e.target.checked })}
                  />
                  Show in the entry form
                </label>
                <label className="sa-checkline">
                  <input
                    type="checkbox"
                    checked={draft.showInTable}
                    onChange={(e) => setDraft({ ...draft, showInTable: e.target.checked })}
                  />
                  Show in the table
                </label>
                <label className="sa-checkline">
                  <input
                    type="checkbox"
                    checked={draft.showInPrint}
                    onChange={(e) => setDraft({ ...draft, showInPrint: e.target.checked })}
                  />
                  Show when printing
                </label>
              </div>

              <div className="sa-btn-row" style={{ marginTop: 16 }}>
                <button type="submit" className="sa-btn sa-btn-primary" disabled={busy}>
                  {busy ? 'Saving...' : editingId ? 'Save changes' : 'Add column'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    className="sa-btn"
                    onClick={() => {
                      setEditingId(null);
                      setDraft(blankField);
                    }}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
