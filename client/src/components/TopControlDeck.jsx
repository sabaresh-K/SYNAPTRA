import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { apiFetch, formatINR, hasPerm, ROLE_LABELS } from '../api.js';

export default function TopControlDeck({
  user,
  navItems = [],
  activeTab,
  onSelectTab,
  onSwitchRole,
  onLogout,
  onRefreshAll,
}) {
  const [query, setQuery] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatResult, setChatResult] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  async function handleAsk(e) {
    e.preventDefault();
    if (!query.trim()) return;
    setChatLoading(true);
    try {
      const res = await apiFetch('/chat', {
        method: 'POST',
        body: JSON.stringify({ query }),
      });
      setChatResult(res);
    } catch (err) {
      setChatResult({ answer: err.message, mode: 'error' });
    } finally {
      setChatLoading(false);
    }
  }

  async function handleConfirmStaged(action) {
    if (!chatResult?.requiresConfirmation?.approvalId) return;
    setConfirmBusy(true);
    try {
      const res = await apiFetch(`/approvals/${chatResult.requiresConfirmation.approvalId}/decide`, {
        method: 'POST',
        body: JSON.stringify({ action, comment: 'Confirmed via Ask AI' }),
      });
      setChatResult({
        answer: `Done: ${action.toUpperCase()} completed (Order is now ${res.status}).`,
        requiresConfirmation: null,
      });
      onRefreshAll();
    } catch (err) {
      setChatResult({ ...chatResult, answer: `Could not complete: ${err.message}` });
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <header className="editorial-topbar">
      <div className="editorial-topbar-inner">
        {/* Top-Left Project Brand + Horizontal Navigation Links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="synaptra-brand"
            onClick={() => onSelectTab?.('command')}
            style={{ cursor: 'pointer' }}
            aria-label="SYNAPTRA Home"
          >
            <span className="synaptra-brand-dot" aria-hidden="true">S</span>
            <span>SYNAPTRA</span>
          </button>

          <nav aria-label="Main Navigation" className="top-nav-links">
          {navItems.map(({ id, label, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`top-nav-link ${active ? 'is-active' : ''}`}
              >
                <span>{label}</span>
                {badge > 0 && (
                  <span
                    style={{
                      background: active ? '#171717' : '#a66bff',
                      color: active ? '#fff21a' : '#ffffff',
                      borderRadius: 999,
                      padding: '0.05rem 0.42rem',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                    }}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        </div>

        {/* Visible Search Bar + Ask AI Button + Role Pill + Sign Out */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap', position: 'relative' }}>
          <search>
            <form onSubmit={handleAsk} style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
              <label htmlFor="ask-ai-search" style={{ position: 'absolute', left: '-9999px' }}>
                Ask AI search bar
              </label>
              <div style={{ position: 'relative' }}>
                <Search
                  size={14}
                  aria-hidden="true"
                  style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: '#656075' }}
                />
                <input
                  ref={inputRef}
                  id="ask-ai-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                  }}
                  placeholder='Search or ask AI...'
                  style={{
                    width: 'min(132px, 38vw)',
                    height: 34,
                    paddingLeft: 30,
                    paddingRight: 8,
                    borderRadius: 999,
                    border: '1px solid rgba(166, 107, 255, 0.35)',
                    background: '#faf8fe',
                    color: '#171717',
                    fontSize: '0.78rem',
                  }}
                />
              </div>
              <button type="submit" className="btn btn-lemon" style={{ minHeight: 34, padding: '0 0.72rem', fontSize: '0.78rem' }} disabled={chatLoading}>
                <Sparkles size={13} />
                <span>{chatLoading ? '...' : 'Ask AI'}</span>
              </button>
            </form>
          </search>

          {user && (
            <>
              <label htmlFor="persona-switch" style={{ position: 'absolute', left: '-9999px' }}>
                Current Role
              </label>
              <select
                id="persona-switch"
                value={user.role}
                onChange={(e) => onSwitchRole(e.target.value)}
                style={{
                  height: 34,
                  borderRadius: 999,
                  border: '1px solid rgba(23,23,23,0.18)',
                  background: '#171717',
                  color: '#fff21a',
                  fontFamily: 'Plus Jakarta Sans, sans-serif',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '0 0.65rem',
                  maxWidth: 215,
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  cursor: 'pointer',
                }}
              >
                {Object.entries(ROLE_LABELS).map(([r, label]) => (
                  <option key={r} value={r} style={{ color: '#171717', background: '#fff' }}>
                    {user.name.split(' ')[0]} · {label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="btn"
                style={{ borderRadius: 999, minHeight: 34, padding: '0 0.68rem', fontSize: '0.78rem' }}
                onClick={onLogout}
                title="Sign Out"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </>
          )}

          {chatResult && (
            <div
              className="panel"
              role="region"
              aria-label="AI Answer"
              style={{
                position: 'absolute',
                top: 46,
                right: 0,
                width: 'min(440px, 90vw)',
                zIndex: 60,
                padding: '0.95rem',
                background: '#ffffff',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                <span className="badge badge-info">
                  <Sparkles size={12} /> AI Answer
                </span>
                <button type="button" className="btn" style={{ minHeight: 28, padding: '0.15rem 0.5rem' }} onClick={() => setChatResult(null)} aria-label="Close AI answer">
                  <X size={14} />
                </button>
              </div>
              <div style={{ fontSize: '0.84rem', fontWeight: 500, whiteSpace: 'pre-line' }}>
                {String(chatResult.answer || '').replace(/\*\*/g, '').replace(/^\* /gm, '• ')}
              </div>
              {chatResult.requiresConfirmation?.pendingFound && (
                <div style={{ marginTop: '0.55rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <AlertTriangle size={14} /> Confirm {chatResult.requiresConfirmation.action} ({formatINR(chatResult.requiresConfirmation.estimatedCost)})?
                  </div>
                  {hasPerm(user, 'approvals:decide') ? (
                    <button type="button" className="btn btn-lemon" disabled={confirmBusy} onClick={() => handleConfirmStaged(chatResult.requiresConfirmation.action)}>
                      <CheckCircle2 size={14} /> Confirm Now
                    </button>
                  ) : (
                    <div style={{ fontSize: '0.76rem', color: 'var(--accent-danger)' }}>Switch to Manager role to confirm.</div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
