import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { moduleApi } from '../../../api';
import { usePortal } from './SuperadminPortal.jsx';

const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'percent', label: 'Percent (%)' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown' },
  { value: 'boolean', label: 'Yes / No' },
];

const ICONS = ['📄', '🚜', '🏗', '🧰', '📋', '🚧', '🔧', '📦', '🗓', '👷', '💡', '🛠'];

/**
 * Creates a brand-new tab end to end: name it, choose its columns, drag them
 * into order, and save. The new tab appears in the sidebar for everyone
 * immediately, served by the generic renderer - no developer, no deploy.
 *
 * The right-hand pane previews the actual entry form the module will produce,
 * built from the same field definitions that get saved. What you see is what
 * the module will be, because it is rendered from the same list.
 */
export default function ModuleBuilder() {
  const navigate = useNavigate();
  const { flash, refreshNav } = usePortal();

  const [label, setLabel] = useState('');
  const [labelTa, setLabelTa] = useState('');
  const [icon, setIcon] = useState('📄');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState([]);
  const [draft, setDraft] = useState({ label: '', type: 'text', required: false, options: '', showInPrint: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [existing, setExisting] = useState([]);
  const [reordering, setReordering] = useState(false);
  const dragIndex = useRef(null);
  const dragModuleKey = useRef(null);
  const [dragOver, setDragOver] = useState(null);

  const loadExisting = useCallback(() => {
    moduleApi
      .listAll()
      .then((res) => setExisting(res.data))
      .catch(() => setExisting([]));
  }, []);

  useEffect(loadExisting, [loadExisting]);

  const addDraftField = () => {
    if (!draft.label.trim()) {
      setError('Give the column a name first');
      return;
    }
    setError('');
    setFields((f) => [
      ...f,
      {
        label: draft.label.trim(),
        type: draft.type,
        required: draft.required,
        showInPrint: draft.showInPrint,
        options: draft.options
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
      },
    ]);
    setDraft({ label: '', type: 'text', required: false, options: '', showInPrint: false });
  };

  const moveField = (from, to) => {
    if (to < 0 || to >= fields.length) return;
    setFields((prev) => {
      const next = [...prev];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!label.trim()) {
      setError('Give the module a name');
      return;
    }
    if (fields.length === 0) {
      setError('Add at least one column - a tab with no columns has nothing to record');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await moduleApi.create({
        label: label.trim(),
        labelTa: labelTa.trim(),
        icon,
        description: description.trim(),
        fields,
      });
      // Refreshes the app-wide registry, which is what puts the new tab in the
      // main sidebar for this session without a page reload.
      await refreshNav();
      loadExisting();
      flash(`"${res.data.label}" is live in the sidebar`);
      setLabel('');
      setLabelTa('');
      setDescription('');
      setFields([]);
      navigate(`/m/${res.data.key}`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not create the module');
    } finally {
      setBusy(false);
    }
  };

  // ---- Sidebar order of the existing modules ----
  // Reorders locally first so the drag feels immediate, then writes the final
  // order in one request. A failed write reloads from the server, so the list
  // can never be left showing an order that wasn't actually saved.
  const handleModuleDrop = async (targetKey) => {
    const sourceKey = dragModuleKey.current;
    dragModuleKey.current = null;
    setDragOver(null);
    if (!sourceKey || sourceKey === targetKey) return;

    const keys = existing.map((m) => m.key);
    const from = keys.indexOf(sourceKey);
    const to = keys.indexOf(targetKey);
    if (from === -1 || to === -1) return;
    keys.splice(to, 0, keys.splice(from, 1)[0]);
    setExisting((prev) => [...prev].sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key)));

    setReordering(true);
    try {
      await moduleApi.reorder(keys);
      await refreshNav();
      flash('Sidebar order saved');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save the new order');
      loadExisting();
    } finally {
      setReordering(false);
    }
  };

  const toggleVisibility = async (mod) => {
    try {
      await moduleApi.update(mod.key, { isActive: !mod.isActive });
      await refreshNav();
      loadExisting();
      flash(`${mod.label} is now ${mod.isActive ? 'hidden' : 'visible'}`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not update the module');
    }
  };

  const deleteModule = async (mod) => {
    if (
      !window.confirm(
        `Hide "${mod.label}" and everything recorded in it? The rows stay in the database, and you can bring the tab back at any time.`
      )
    )
      return;
    try {
      await moduleApi.remove(mod.key, false);
      await refreshNav();
      loadExisting();
      flash(`"${mod.label}" hidden`);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not delete the module');
    }
  };

  return (
    <div>
      <h2 className="sa-section-title">Module Builder</h2>
      <p className="sa-section-lede">
        Create a whole new tab - "Equipment Rentals", "Site Visits", anything you need to keep a list of. Name it,
        decide what to record, and save. It appears in the sidebar for every user straight away, with a working
        table and entry form built from the columns you chose.
      </p>

      {error && <div className="sa-alert sa-alert-error">{error}</div>}

      <div className="sa-builder">
        <div>
          <div className="sa-card">
            <h2>1. Name the tab</h2>
            <div className="sa-grid">
              <div className="sa-field">
                <label htmlFor="mb-label">Tab name</label>
                <input
                  id="mb-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Equipment Rentals"
                />
              </div>
              <div className="sa-field">
                <label htmlFor="mb-label-ta">Tamil name (optional)</label>
                <input id="mb-label-ta" type="text" value={labelTa} onChange={(e) => setLabelTa(e.target.value)} />
              </div>
              <div className="sa-field sa-grid-wide">
                <label htmlFor="mb-desc">Short description (optional)</label>
                <input
                  id="mb-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Machines hired in, who from, and for how long"
                />
              </div>
              <div className="sa-field sa-grid-wide">
                <label>Icon</label>
                <div className="sa-btn-row">
                  {ICONS.map((i) => (
                    <button
                      key={i}
                      type="button"
                      className={`sa-btn sa-btn-sm${icon === i ? ' sa-btn-primary' : ''}`}
                      onClick={() => setIcon(i)}
                      aria-pressed={icon === i}
                    >
                      {i}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="sa-card">
            <h2>2. Choose what to record</h2>
            <div className="sa-grid">
              <div className="sa-field">
                <label htmlFor="mb-field-label">Column name</label>
                <input
                  id="mb-field-label"
                  type="text"
                  value={draft.label}
                  onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                  placeholder="Machine name"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addDraftField();
                    }
                  }}
                />
              </div>
              <div className="sa-field">
                <label htmlFor="mb-field-type">Type</label>
                <select
                  id="mb-field-type"
                  value={draft.type}
                  onChange={(e) => setDraft({ ...draft, type: e.target.value })}
                >
                  {FIELD_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              {draft.type === 'select' && (
                <div className="sa-field sa-grid-wide">
                  <label htmlFor="mb-field-options">Options (comma separated)</label>
                  <input
                    id="mb-field-options"
                    type="text"
                    value={draft.options}
                    onChange={(e) => setDraft({ ...draft, options: e.target.value })}
                    placeholder="Excavator, Crane, Mixer"
                  />
                </div>
              )}
            </div>
            <div className="sa-btn-row" style={{ marginTop: 12, gap: 18 }}>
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
                  checked={draft.showInPrint}
                  onChange={(e) => setDraft({ ...draft, showInPrint: e.target.checked })}
                />
                Include when printing
              </label>
              <button type="button" className="sa-btn" onClick={addDraftField}>
                + Add column
              </button>
            </div>

            {fields.length > 0 && (
              <div className="sa-field-list" style={{ marginTop: 16 }}>
                {fields.map((f, i) => (
                  <div
                    key={`${f.label}-${i}`}
                    className={`sa-field-row${dragOver === `f${i}` ? ' is-drop-target' : ''}`}
                    draggable
                    onDragStart={() => {
                      dragIndex.current = i;
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(`f${i}`);
                    }}
                    onDragLeave={() => setDragOver((d) => (d === `f${i}` ? null : d))}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(null);
                      if (dragIndex.current !== null) moveField(dragIndex.current, i);
                      dragIndex.current = null;
                    }}
                  >
                    <span className="sa-drag-handle" title="Drag to reorder">
                      &#10303;
                    </span>
                    <span className="sa-field-pos">{i + 1}</span>
                    <div className="sa-field-main">
                      <div className="sa-field-name">
                        {f.label}
                        {f.required ? ' *' : ''}
                      </div>
                      <div className="sa-field-meta">
                        {f.type}
                        {f.options.length ? ` - ${f.options.join(', ')}` : ''}
                        {f.showInPrint ? ' - prints' : ''}
                      </div>
                    </div>
                    <div className="sa-btn-row">
                      <button
                        type="button"
                        className="sa-btn sa-btn-sm"
                        onClick={() => moveField(i, i - 1)}
                        aria-label="Move up"
                      >
                        &#8593;
                      </button>
                      <button
                        type="button"
                        className="sa-btn sa-btn-sm"
                        onClick={() => moveField(i, i + 1)}
                        aria-label="Move down"
                      >
                        &#8595;
                      </button>
                      <button
                        type="button"
                        className="sa-btn sa-btn-sm sa-btn-danger"
                        onClick={() => setFields((prev) => prev.filter((_, idx) => idx !== i))}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="sa-btn-row" style={{ marginTop: 18 }}>
              <button type="button" className="sa-btn sa-btn-primary" onClick={handleCreate} disabled={busy}>
                {busy ? 'Creating...' : 'Create this tab'}
              </button>
            </div>
          </div>
        </div>

        {/* Live preview - built from the same field list that gets saved. */}
        <div className="sa-preview">
          <div className="sa-preview-tag">Live preview - the entry form staff will see</div>
          <div className="sa-card" style={{ margin: 0 }}>
            <h2>
              <span aria-hidden="true">{icon}</span> {label || 'Your new tab'}
            </h2>
            {description && <p className="sa-hint">{description}</p>}
            {fields.length === 0 ? (
              <p className="sa-hint">Add a column and it will appear here.</p>
            ) : (
              <>
                <div className="sa-grid">
                  {fields.map((f, i) => (
                    <div className="sa-field" key={`p${i}`}>
                      <label>
                        {f.label}
                        {f.required ? ' *' : ''}
                      </label>
                      {f.type === 'select' ? (
                        <select disabled>
                          <option>-- Select --</option>
                          {f.options.map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                      ) : f.type === 'boolean' ? (
                        <input type="checkbox" disabled style={{ width: 16, height: 16 }} />
                      ) : (
                        <input
                          type={
                            f.type === 'date' ? 'date' : f.type === 'number' || f.type === 'percent' ? 'number' : 'text'
                          }
                          disabled
                        />
                      )}
                    </div>
                  ))}
                </div>
                <div className="sa-preview-tag" style={{ marginTop: 16 }}>
                  and the table
                </div>
                <div className="sa-table-wrap">
                  <table className="sa-table">
                    <thead>
                      <tr>
                        {fields.map((f, i) => (
                          <th key={`h${i}`}>{f.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="sa-empty" colSpan={fields.length}>
                          No records yet
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="sa-card">
        <div className="sa-card-header">
          <h2>Sidebar order &amp; visibility</h2>
          {reordering && <span className="sa-stat-sub">Saving...</span>}
        </div>
        <p className="sa-hint">
          Drag to change the order tabs appear in for everyone. Built-in tabs can be renamed, reordered and hidden,
          but not deleted - real screens and business logic are attached to them.
        </p>
        <div className="sa-field-list">
          {existing.map((m, i) => (
            <div
              key={m.key}
              className={`sa-field-row${dragOver === m.key ? ' is-drop-target' : ''}${m.isActive ? '' : ' is-inactive'}`}
              draggable
              onDragStart={() => {
                dragModuleKey.current = m.key;
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(m.key);
              }}
              onDragLeave={() => setDragOver((d) => (d === m.key ? null : d))}
              onDrop={(e) => {
                e.preventDefault();
                handleModuleDrop(m.key);
              }}
            >
              <span className="sa-drag-handle" title="Drag to reorder">
                &#10303;
              </span>
              <span className="sa-field-pos">{i + 1}</span>
              <div className="sa-field-main">
                <div className="sa-field-name">
                  <span aria-hidden="true">{m.icon}</span> {m.label}
                </div>
                <div className="sa-field-meta">
                  <span className="sa-field-key">{m.path}</span>{' '}
                  <span className={`sa-badge ${m.isSystem ? 'sa-badge-system' : 'sa-badge-custom'}`}>
                    {m.isSystem ? 'Built-in' : 'Custom'}
                  </span>
                </div>
              </div>
              <div className="sa-btn-row">
                <button type="button" className="sa-btn sa-btn-sm" onClick={() => toggleVisibility(m)}>
                  {m.isActive ? 'Hide' : 'Show'}
                </button>
                {!m.isSystem && (
                  <button type="button" className="sa-btn sa-btn-sm sa-btn-danger" onClick={() => deleteModule(m)}>
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
