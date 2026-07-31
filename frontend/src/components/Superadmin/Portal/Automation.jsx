import React, { useCallback, useEffect, useState } from 'react';
import { superadminApi } from '../../../api';
import { usePortal } from './SuperadminPortal.jsx';
import AssistantConsole from './AssistantConsole.jsx';

/**
 * Automation rules plus the action-capable assistant.
 *
 * Both live here because they answer the same question - "what can this system
 * do for me without me doing it by hand" - but they are deliberately presented
 * as two different things, because they are:
 *
 *  - Rules are configuration. They are evaluated against live data every time
 *    the Overview loads. Turning one on changes what gets flagged for you.
 *  - The assistant is a language model that can call the same APIs this portal
 *    calls, and only after you confirm.
 *
 * Neither writes or deploys code. That distinction is stated on the screen
 * itself, not just in the docs, because it is the thing most likely to be
 * misunderstood about a feature like this.
 */
export default function Automation() {
  const { flash } = usePortal();
  const [rules, setRules] = useState([]);
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    Promise.all([superadminApi.automation(), superadminApi.automationResults().catch(() => ({ data: [] }))])
      .then(([r, res]) => {
        setRules(r.data);
        setResults(res.data || []);
        setError('');
      })
      .catch((err) => setError(err?.response?.data?.message || 'Could not load automation settings'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const save = async (rule, changes) => {
    setError('');
    try {
      await superadminApi.updateAutomation(rule.key, { enabled: rule.enabled, params: rule.params, ...changes });
      flash(`"${rule.label}" updated`);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not save that rule');
    }
  };

  const resultFor = (key) => results.find((r) => r.key === key);

  return (
    <div>
      <h2 className="sa-section-title">Automation &amp; Assistant</h2>
      <p className="sa-section-lede">
        Rules that watch your data for you, and an assistant that can carry out portal tasks on your instruction.
        Neither of these writes new program code - they work with the settings and data that already exist.
      </p>

      {error && <div className="sa-alert sa-alert-error">{error}</div>}

      <div className="sa-card">
        <div className="sa-card-header">
          <h2>Rules</h2>
          <button type="button" className="sa-btn sa-btn-sm" onClick={load}>
            Re-check now
          </button>
        </div>
        {loading ? (
          <p className="sa-hint">Loading...</p>
        ) : (
          rules.map((rule) => {
            const result = resultFor(rule.key);
            return (
              <div className="sa-rule" key={rule.key}>
                <label className="sa-toggle">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={(e) => save(rule, { enabled: e.target.checked })}
                    aria-label={`${rule.enabled ? 'Disable' : 'Enable'} ${rule.label}`}
                  />
                  <span className="sa-toggle-track" />
                </label>
                <div className="sa-rule-body">
                  <div className="sa-rule-title">{rule.label}</div>
                  <div className="sa-rule-desc">{rule.description}</div>

                  {rule.enabled && rule.paramSchema.length > 0 && (
                    <div className="sa-rule-params">
                      {rule.paramSchema.map((p) => (
                        <div className="sa-field" key={p.key}>
                          <label htmlFor={`rule-${rule.key}-${p.key}`}>{p.label}</label>
                          <input
                            id={`rule-${rule.key}-${p.key}`}
                            type={p.type === 'number' ? 'number' : 'text'}
                            min={p.min}
                            max={p.max}
                            defaultValue={rule.params[p.key]}
                            onBlur={(e) => {
                              const value = p.type === 'number' ? Number(e.target.value) : e.target.value;
                              if (value === rule.params[p.key]) return;
                              save(rule, { params: { ...rule.params, [p.key]: value } });
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {rule.enabled && result && (
                    <div className="sa-rule-result">
                      <strong>Right now:</strong> {result.headline}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <p className="sa-hint" style={{ marginTop: 14, marginBottom: 0 }}>
          These rules are checked against your live data whenever the Overview screen loads - there is no delay and
          nothing to schedule. A genuinely new <em>kind</em> of rule (a calculation nobody has thought of yet) is one
          of the few things that still needs a developer.
        </p>
      </div>

      <AssistantConsole />
    </div>
  );
}
