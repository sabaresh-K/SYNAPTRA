import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { apiFetch, ROLE_LABELS } from '../api.js';

const DEMO_ACCOUNTS = [
  { role: 'manager', email: 'manager@rise2gether.ai', desc: 'Approve/Reject/Modify POs, view Passports & NL Assistant' },
  { role: 'procurement', email: 'procurement@rise2gether.ai', desc: 'Add Suppliers/Quotes, tune 5-criterion TOPSIS weights' },
  { role: 'finance', email: 'finance@rise2gether.ai', desc: 'Review Budget Guardrails, Isolation Forest anomalies, high-value sign-off' },
  { role: 'operations', email: 'operations@rise2gether.ai', desc: 'Manage Materials, BOM, Vehicles, Production Tasks' },
  { role: 'admin', email: 'admin@rise2gether.ai', desc: 'Full Control + Delay Chaos Injector + LLM Toggle + DB Reset' },
];

export default function LoginDialog({ open, onClose, onAuthSuccess, isBlocking }) {
  const dialogRef = useRef(null);
  const [email, setEmail] = useState('manager@rise2gether.ai');
  const [password, setPassword] = useState('rise2gether');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleQuickPersona(role) {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/auth/demo-switch', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="login-title"
      onCancel={(e) => {
        if (isBlocking) e.preventDefault();
        else onClose?.();
      }}
    >
      <div style={{ background: 'var(--bg-sidebar)', color: 'var(--fg-sidebar)', padding: '0.9rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 id="login-title" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={20} />
          CS-01 RBAC ENTERPRISE ACCESS
        </h1>
        {!isBlocking && (
          <button type="button" className="btn" style={{ minHeight: 30, padding: '0.2rem 0.55rem' }} onClick={onClose}>
            Close
          </button>
        )}
      </div>

      <div style={{ padding: '1.15rem', display: 'grid', gap: '1rem' }}>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label htmlFor="login-email">Enterprise Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password (demo: rise2gether)</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <div className="error-msg" role="alert">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <KeyRound size={15} /> {loading ? 'Verifying...' : 'Sign In with JWT'}
          </button>
        </form>

        <div style={{ borderTop: '2px solid var(--border-strong)', paddingTop: '0.85rem' }}>
          <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, marginBottom: '0.5rem' }}>
            1-CLICK DEMO PERSONA LAUNCHER (RBAC ROLES)
          </div>
          <div style={{ display: 'grid', gap: '0.4rem' }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.role}
                type="button"
                className="btn"
                style={{ justifyContent: 'space-between', textAlign: 'left', padding: '0.5rem 0.7rem' }}
                onClick={() => handleQuickPersona(acc.role)}
                disabled={loading}
              >
                <span>
                  <strong>{ROLE_LABELS[acc.role]}</strong>
                  <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 400, color: 'var(--fg-muted)' }}>
                    {acc.desc}
                  </span>
                </span>
                <span className="mono badge badge-info">{acc.role}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </dialog>
  );
}
