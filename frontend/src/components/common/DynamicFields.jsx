import React, { useEffect, useState } from 'react';
import { recordApi } from '../../api';

/**
 * Renders inputs and table cells from FieldDefinition metadata.
 *
 * This is the piece that makes "add a column and it just appears" true. Nobody
 * writes a component for a new column - the Superadmin Portal stores a field
 * definition, and these functions turn that definition into the right input,
 * the right validation and the right formatted cell wherever fields are shown.
 *
 * Used by both flavours of module:
 *  - custom modules, through DynamicModulePage (the whole screen is generated)
 *  - system modules, through <DynamicFieldsSection>, which sits alongside the
 *    existing hand-built form for the module's core fields
 */

/** Turns a stored value into display text for a table cell or print row. */
export function formatFieldValue(field, value) {
  if (value === null || value === undefined || value === '') return '-';
  switch (field.type) {
    case 'boolean':
      return value ? 'Yes' : 'No';
    case 'date': {
      const d = new Date(value);
      return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString('en-IN');
    }
    case 'percent':
      return `${value}%`;
    case 'number':
      return Number(value).toLocaleString('en-IN');
    default:
      return String(value);
  }
}

/** Empty starting value for a field, used when opening a blank form. */
export function emptyValueFor(field) {
  return field.type === 'boolean' ? false : '';
}

export function emptyValuesFor(fields) {
  return fields.reduce((acc, f) => {
    acc[f.key] = emptyValueFor(f);
    return acc;
  }, {});
}

/**
 * Client-side check mirroring buildFieldData() on the server. The server is
 * still the authority - this exists so a required field or a bad number is
 * caught before a round trip, the same way the hand-built forms behave.
 */
export function validateFieldValues(fields, values) {
  const errors = {};
  fields.forEach((field) => {
    const value = values[field.key];
    const blank = value === '' || value === null || value === undefined;
    if (field.required && blank && field.type !== 'boolean') {
      errors[field.key] = `${field.label} is required`;
      return;
    }
    if (blank) return;
    if ((field.type === 'number' || field.type === 'percent') && !Number.isFinite(Number(value))) {
      errors[field.key] = `${field.label} must be a number`;
    }
    if (field.type === 'date' && Number.isNaN(new Date(value).getTime())) {
      errors[field.key] = `${field.label} must be a valid date`;
    }
  });
  return errors;
}

/**
 * A dropdown whose options are the rows of another custom module - the
 * "reference" field type. Loads lazily and falls back to a plain text input if
 * the referenced module can't be read, so one broken reference can't make the
 * rest of the form unusable.
 */
function ReferenceInput({ field, value, onChange, disabled }) {
  const [options, setOptions] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!field.referenceModule) return undefined;
    recordApi
      .list(field.referenceModule)
      .then((res) => {
        if (cancelled) return;
        const fields = res.data?.module?.fields || [];
        const labelKey = fields.length ? fields[0].key : null;
        setOptions(
          (res.data?.records || []).map((r) => ({
            value: r.id,
            label: labelKey && r.data[labelKey] ? String(r.data[labelKey]) : r.id,
          }))
        );
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [field.referenceModule]);

  if (failed) {
    return (
      <input
        type="text"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={`Could not load ${field.referenceModule} - type a value`}
      />
    );
  }

  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      <option value="">-- Select --</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** One labelled input, chosen by the field's `type`. */
export function DynamicFieldInput({ field, value, onChange, error, disabled }) {
  const common = { disabled, id: `field-${field.key}` };

  let input;
  switch (field.type) {
    case 'boolean':
      input = (
        <input
          {...common}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          style={{ width: 18, height: 18, alignSelf: 'flex-start' }}
        />
      );
      break;
    case 'select':
      input = (
        <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
          <option value="">-- Select --</option>
          {(field.options || []).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
      break;
    case 'reference':
      input = <ReferenceInput field={field} value={value} onChange={onChange} disabled={disabled} />;
      break;
    case 'date':
      input = (
        <input
          {...common}
          type="date"
          // <input type="date"> only accepts yyyy-mm-dd; stored values may be
          // full ISO timestamps coming back from Mongo.
          value={value ? String(value).slice(0, 10) : ''}
          onChange={(e) => onChange(e.target.value)}
        />
      );
      break;
    case 'number':
    case 'percent':
      input = (
        <input
          {...common}
          type="number"
          step="any"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.type === 'percent' ? '%' : ''}
        />
      );
      break;
    default:
      input = <input {...common} type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
  }

  return (
    <div className="form-field">
      <label htmlFor={`field-${field.key}`}>
        {field.label}
        {field.required ? ' *' : ''}
        {field.effect === 'subtract' ? ' (subtracts from total)' : field.effect === 'add' ? ' (adds to total)' : ''}
      </label>
      {input}
      {error ? <span className="field-hint field-hint-error">{error}</span> : null}
      {!error && field.helpText ? <span className="field-hint">{field.helpText}</span> : null}
    </div>
  );
}

/**
 * The "extra fields" block a system module's existing form renders underneath
 * its own hand-built inputs. Renders nothing at all when no extra columns are
 * configured, so a module that has never been customised looks exactly as it
 * did before this feature existed.
 */
export function DynamicFieldsSection({ fields, values, onChange, errors = {}, title = 'Additional fields', disabled }) {
  const visible = (fields || []).filter((f) => f.showInForm !== false);
  if (visible.length === 0) return null;

  return (
    <div className="dynamic-fields-section">
      <h3 className="dynamic-fields-title">{title}</h3>
      <div className="form-grid">
        {visible.map((field) => (
          <DynamicFieldInput
            key={field.key}
            field={field}
            value={values ? values[field.key] : ''}
            onChange={(v) => onChange({ ...(values || {}), [field.key]: v })}
            error={errors[field.key]}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  );
}
