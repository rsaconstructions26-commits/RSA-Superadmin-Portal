import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { recordApi } from '../../api';
import { useModules } from '../../context/ModulesContext.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import {
  DynamicFieldInput,
  emptyValuesFor,
  formatFieldValue,
  validateFieldValues,
} from './DynamicFields.jsx';

/**
 * The one screen that renders EVERY Superadmin-created module.
 *
 * There is no per-module component and no code generation. This reads the
 * module's field definitions and builds the table, the create/edit form and
 * the print view from them at render time - which is precisely why creating a
 * new tab in the Portal needs no developer and no redeploy.
 *
 * System modules (Billing, Materials, ...) do NOT use this screen for their
 * core fields; they keep their existing hand-built forms and only render the
 * extra-fields block from DynamicFields.jsx. Their audited business logic is
 * not something to regenerate from metadata.
 */
export default function DynamicModulePage() {
  const { moduleKey } = useParams();
  const { moduleFor, loading: modulesLoading } = useModules();

  const [records, setRecords] = useState([]);
  const [fields, setFields] = useState([]);
  const [moduleInfo, setModuleInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [values, setValues] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [flash, setFlash] = useState('');

  // Falls back to the registry copy from context while the first fetch is in
  // flight, so the heading and columns appear immediately rather than blank.
  const registryModule = moduleFor(moduleKey);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await recordApi.list(moduleKey, search ? { search } : undefined);
      setModuleInfo(res.data.module);
      setFields(res.data.module.fields || []);
      setRecords(res.data.records || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load this module');
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [moduleKey, search]);

  useEffect(() => {
    load();
  }, [load]);

  // Reset any open form when navigating between two custom modules - the
  // component instance is reused by the router, and keeping half-typed values
  // from a different module's form would be confusing at best.
  useEffect(() => {
    setFormOpen(false);
    setEditingId(null);
    setValues({});
    setFieldErrors({});
    setSearch('');
  }, [moduleKey]);

  const tableFields = useMemo(() => fields.filter((f) => f.showInTable !== false), [fields]);
  const formFields = useMemo(() => fields.filter((f) => f.showInForm !== false), [fields]);
  const printFields = useMemo(() => fields.filter((f) => f.showInPrint), [fields]);

  const label = moduleInfo?.label || registryModule?.label || moduleKey;
  const icon = moduleInfo?.icon || registryModule?.icon || '📄';

  const openCreate = () => {
    setEditingId(null);
    setValues(emptyValuesFor(formFields));
    setFieldErrors({});
    setFormOpen(true);
  };

  const openEdit = (record) => {
    setEditingId(record.id);
    setValues(
      formFields.reduce((acc, f) => {
        const raw = record.data[f.key];
        acc[f.key] = raw === null || raw === undefined ? (f.type === 'boolean' ? false : '') : raw;
        return acc;
      }, {})
    );
    setFieldErrors({});
    setFormOpen(true);
  };

  const showFlash = (message) => {
    setFlash(message);
    setTimeout(() => setFlash(''), 2500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateFieldValues(formFields, values);
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await recordApi.update(moduleKey, editingId, values);
        showFlash('Saved');
      } else {
        await recordApi.create(moduleKey, values);
        showFlash('Added');
      }
      setFormOpen(false);
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save this record');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await recordApi.remove(moduleKey, confirmDelete.id);
      setConfirmDelete(null);
      showFlash('Deleted');
      await load();
    } catch (err) {
      setConfirmDelete(null);
      setError(err?.response?.data?.message || 'Could not delete this record');
    }
  };

  if (modulesLoading && !moduleInfo && loading) {
    return <div className="page-loading">Loading...</div>;
  }

  // A module with no columns yet - tell the owner exactly what to do next
  // rather than showing an empty table with no headers.
  const hasFields = fields.length > 0;

  return (
    <div className="dynamic-module-page">
      <div className="page-header">
        <h1 className="page-title">
          <span aria-hidden="true">{icon}</span> {label}
        </h1>
        <div className="row-actions">
          {printFields.length > 0 && records.length > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
              Print
            </button>
          )}
          {hasFields && (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              + New
            </button>
          )}
        </div>
      </div>

      {registryModule?.description && <p className="module-description">{registryModule.description}</p>}

      {flash && <div className="inline-flash">{flash}</div>}
      {error && <div className="inline-error">{error}</div>}

      {!hasFields ? (
        <div className="panel">
          <p className="empty-row">
            "{label}" doesn't have any columns yet. Open the Superadmin Portal &rarr; Field Manager to add some, and
            they'll appear here straight away.
          </p>
        </div>
      ) : (
        <>
          {formOpen && (
            <div className="panel no-print">
              <h2>{editingId ? `Edit ${label} record` : `New ${label} record`}</h2>
              <form onSubmit={handleSubmit}>
                <div className="form-grid">
                  {formFields.map((field) => (
                    <DynamicFieldInput
                      key={field.key}
                      field={field}
                      value={values[field.key]}
                      onChange={(v) => setValues((prev) => ({ ...prev, [field.key]: v }))}
                      error={fieldErrors[field.key]}
                      disabled={saving}
                    />
                  ))}
                </div>
                <div className="form-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)} disabled={saving}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : editingId ? 'Save changes' : 'Add record'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="toolbar no-print">
            <input
              type="search"
              placeholder={`Search ${label}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="toolbar-count">{records.length} record(s)</span>
          </div>

          <div className="panel">
            <table className="data-table">
              <thead>
                <tr>
                  {tableFields.map((f) => (
                    <th key={f.key}>{f.label}</th>
                  ))}
                  <th className="no-print">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td className="empty-row" colSpan={tableFields.length + 1}>
                      Loading...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td className="empty-row" colSpan={tableFields.length + 1}>
                      No records yet.
                    </td>
                  </tr>
                ) : (
                  records.map((record) => (
                    <tr key={record.id}>
                      {tableFields.map((f) => (
                        <td key={f.key} className={f.type === 'number' || f.type === 'percent' ? 'amount-cell' : ''}>
                          {formatFieldValue(f, record.data[f.key])}
                        </td>
                      ))}
                      <td className="no-print">
                        <div className="row-actions">
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(record)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => setConfirmDelete(record)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        danger
        title={`Delete ${label} record`}
        message="This row will be hidden from the list. It stays in the database and can be recovered if you need it back."
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
