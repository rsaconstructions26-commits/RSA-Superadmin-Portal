import React, { useRef, useState } from 'react';
import { assistantApi } from '../../../api';
import { useModules } from '../../../context/ModulesContext.jsx';
import { usePortal } from './SuperadminPortal.jsx';

/**
 * Chat console that can carry out Superadmin tasks.
 *
 * The confirmation card is not a politeness - the server physically cannot act
 * on a chat message. Asking produces a proposal; only pressing the button here
 * calls the endpoint that writes. That is why the wording is specific about
 * what will happen rather than a generic "Are you sure?".
 */
const EXAMPLES = [
  'Add a material category called Bricks',
  'Add a column called Discount % to materials',
  'Create a tab called Site Visits with Date, Site and Notes',
  'Rename the voucher tab to Cash Vouchers',
];

export default function AssistantConsole() {
  const { flash, refreshNav } = usePortal();
  const { refresh: refreshModules } = useModules();
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        "Tell me what you'd like to change and I'll set it up. I'll always show you exactly what I'm about to do and wait for you to confirm before anything actually changes.",
    },
  ]);
  const [input, setInput] = useState('');
  const [proposal, setProposal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);

  const append = (message) => {
    setMessages((prev) => [...prev, message]);
    // Scroll after React has painted the new row.
    setTimeout(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, 0);
  };

  const send = async (text) => {
    const content = (text ?? input).trim();
    if (!content || busy) return;
    setInput('');
    setError('');
    setProposal(null);
    const history = [...messages, { role: 'user', content }];
    append({ role: 'user', content });
    setBusy(true);
    try {
      const res = await assistantApi.proposeAction(history);
      if (res.data.proposal) {
        setProposal(res.data.proposal);
      } else {
        append({ role: 'assistant', content: res.data.reply });
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'The assistant could not be reached');
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    if (!proposal) return;
    setBusy(true);
    setError('');
    try {
      const res = await assistantApi.executeAction(proposal.action, proposal.args);
      append({ role: 'assistant', content: res.data.reply });
      setProposal(null);
      await refreshModules();
      refreshNav();
      flash('Change applied');
    } catch (err) {
      setError(err?.response?.data?.message || 'That change could not be applied');
      setProposal(null);
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    setProposal(null);
    append({ role: 'assistant', content: 'Cancelled - nothing was changed.' });
  };

  return (
    <div className="sa-card">
      <div className="sa-card-header">
        <h2>Assistant</h2>
        <span className="sa-stat-sub">Actions are logged in the Audit Log</span>
      </div>
      <p className="sa-hint">
        This assistant can make the same changes you can make on the other screens here - it uses the exact same
        controls. It does not write program code, and it cannot change anything until you confirm.
      </p>

      <div
        ref={scrollRef}
        style={{
          maxHeight: 320,
          overflowY: 'auto',
          border: '1px solid var(--sa-border)',
          borderRadius: 10,
          padding: 12,
          background: 'var(--sa-surface-2)',
          marginBottom: 12,
        }}
      >
        {messages.map((m, i) => (
          <div key={i} style={{ marginBottom: 10, display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <div
              style={{
                maxWidth: '82%',
                padding: '8px 12px',
                borderRadius: 10,
                fontSize: 12.5,
                lineHeight: 1.55,
                background: m.role === 'user' ? 'var(--sa-accent-soft)' : 'var(--sa-surface-3)',
                border: `1px solid ${m.role === 'user' ? 'rgba(230,57,70,0.3)' : 'var(--sa-border)'}`,
              }}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && !proposal && <div className="sa-hint">Thinking...</div>}
      </div>

      {proposal && (
        <div
          className="sa-alert"
          style={{
            borderColor: proposal.destructive ? 'var(--sa-accent)' : 'var(--sa-border-strong)',
            background: proposal.destructive ? 'var(--sa-accent-soft)' : 'var(--sa-surface-2)',
            color: 'var(--sa-text)',
          }}
        >
          <strong>{proposal.destructive ? 'Confirm this change' : 'Ready to do this'}</strong>
          <div style={{ margin: '8px 0 12px', fontSize: 13 }}>{proposal.summary}</div>
          <div className="sa-btn-row">
            <button type="button" className="sa-btn sa-btn-primary" onClick={confirm} disabled={busy}>
              {busy ? 'Applying...' : 'Yes, do it'}
            </button>
            <button type="button" className="sa-btn" onClick={cancel} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <div className="sa-alert sa-alert-error">{error}</div>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="sa-btn-row">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. Add a material category called Bricks"
            style={{ flex: 1, minWidth: 220 }}
            disabled={busy}
          />
          <button type="submit" className="sa-btn sa-btn-primary" disabled={busy || !input.trim()}>
            Send
          </button>
        </div>
      </form>

      <div className="sa-btn-row" style={{ marginTop: 10 }}>
        {EXAMPLES.map((e) => (
          <button key={e} type="button" className="sa-btn sa-btn-sm" onClick={() => send(e)} disabled={busy}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
