import React, { useState } from 'react';
import { Flame, Power, RotateCcw, Terminal, Lock, Users } from 'lucide-react';
import { apiFetch, hasPerm, ROLE_LABELS } from '../api.js';
import PageVisualBanner from './PageVisualBanner.jsx';

export default function AuditChaosView({ logs = [], vendors = [], usersList = [], dashboard, user, onRefresh }) {
  const [agentFilter, setAgentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [delayVendor, setDelayVendor] = useState(vendors[0]?.vendorId || 'VND-APEX');
  const [delayDays, setDelayDays] = useState('3');
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState('');

  const isAdmin = hasPerm(user, 'admin:reset');

  async function runAdminAction(path, body, msg) {
    setBusy(true);
    setBanner('');
    try {
      await apiFetch(path, { method: 'POST', body: JSON.stringify(body || {}) });
      setBanner(msg);
      onRefresh();
    } catch (err) {
      setBanner(`Error: ${err.message}`);
    } finally {
      setBusy(false);
    }
  }

  const filtered = logs.filter((l) => {
    if (agentFilter !== 'ALL' && l.agent !== agentFilter) return false;
    if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
    return true;
  });

  const warnCount = logs.filter((l) => l.status === 'warning' || l.status === 'error').length;

  return (
    <div style={{ display: 'grid', gap: '1.1rem' }}>
      <PageVisualBanner
        badge="LIVE TELEMETRY"
        title="Activity & Resilience"
        highlight={`${logs.length} Events`}
        subtitle="Inspect every automated agent decision, test supplier delays, and switch between AI and rule mode."
        variant="telemetry"
        stats={[
          { label: 'Audit Entries', value: logs.length },
          { label: 'Warnings', value: warnCount, color: '#92400e' },
        ]}
      />
      {/* Admin / Demo Operator Chaos & Resilience Controls */}
      <section className="panel" aria-labelledby="chaos-title">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.75rem' }}>
          <h2 id="chaos-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Flame size={18} /> DEMO SCENARIO & RESILIENCE CONTROLS
          </h2>
          {!isAdmin && (
            <span className="badge badge-warning">
              <Lock size={11} /> SWITCH TO ADMIN ROLE TO TRIGGER CHAOS / RESET
            </span>
          )}
        </div>

        {banner && <div role="status" className="panel-alt mono" style={{ fontSize: '0.8rem', marginBottom: '0.75rem', fontWeight: 700 }}>{banner}</div>}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'flex-end' }}>
          <div className="field" style={{ minWidth: 200 }}>
            <label htmlFor="chaos-vendor">Target Supplier</label>
            <select id="chaos-vendor" value={delayVendor} onChange={(e) => setDelayVendor(e.target.value)} disabled={!isAdmin}>
              {vendors.map((v) => (
                <option key={v.vendorId} value={v.vendorId}>{v.name}</option>
              ))}
            </select>
          </div>

          <div className="field" style={{ width: 110 }}>
            <label htmlFor="chaos-days">Delay (Days)</label>
            <input id="chaos-days" type="number" min="1" max="15" value={delayDays} onChange={(e) => setDelayDays(e.target.value)} disabled={!isAdmin} />
          </div>

          <button
            type="button"
            className="btn btn-danger"
            disabled={!isAdmin || busy}
            onClick={() =>
              runAdminAction('/admin/inject-delay', { vendorId: delayVendor, delayDays: Number(delayDays) }, `Injected +${delayDays}d delay on ${delayVendor} and updated Ripple Knowledge Graph.`)
            }
          >
            <Flame size={15} /> Inject Supplier Delay (T6)
          </button>

          <button
            type="button"
            className="btn btn-dark"
            disabled={!isAdmin || busy}
            onClick={() =>
              runAdminAction('/admin/toggle-llm', {}, 'Toggled LLM / Rule-Based Fallback Mode (T9).')
            }
          >
            <Power size={15} /> {dashboard?.llmActive ? 'Disable LLM (Test Rule Mode)' : 'Enable Gemini LLM'}
          </button>

          <button
            type="button"
            className="btn"
            disabled={!isAdmin || busy}
            onClick={() =>
              runAdminAction('/admin/reset', {}, 'Database reset to deterministic seed=42 & Random Forest re-trained.')
            }
          >
            <RotateCcw size={15} /> Reset & Reseed Demo DB (T12)
          </button>
        </div>
      </section>

      {/* Active Team & RBAC Users */}
      {usersList.length > 0 && (
        <section className="panel" aria-labelledby="users-dir-title">
          <h2 id="users-dir-title" style={{ fontSize: '1.02rem', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Users size={17} color="#a66bff" /> ENTERPRISE USERS & RBAC ACCOUNTS ({usersList.length})
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.6rem' }}>
            {usersList.map((u) => (
              <div key={u.userId} className="panel-flat">
                <div style={{ fontWeight: 700, fontSize: '0.84rem' }}>{u.name}</div>
                <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)' }}>{u.email}</div>
                <div style={{ marginTop: 4 }}>
                  <span className="badge badge-info" style={{ fontSize: '0.62rem' }}>{ROLE_LABELS[u.role] || u.role}</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Immutable Agent Activity Log (F15) */}
      <section className="panel" aria-labelledby="audit-log-title">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <div>
            <h2 id="audit-log-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Terminal size={18} /> APPEND-ONLY AGENT AUDIT LOG ({filtered.length})
            </h2>
            <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)' }}>
              Immutable from UI (FR-15.4) · Streams live via Server-Sent Events
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.45rem' }}>
            <select aria-label="Filter by agent" value={agentFilter} onChange={(e) => setAgentFilter(e.target.value)} style={{ minHeight: 34, border: '2px solid var(--border-strong)', padding: '0 0.4rem', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.74rem' }}>
              <option value="ALL">ALL AGENTS</option>
              {['Orchestrator', 'Inventory', 'Procurement', 'Transport', 'Finance', 'Operations', 'HumanApproval', 'System'].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>

            <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ minHeight: 34, border: '2px solid var(--border-strong)', padding: '0 0.4rem', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.74rem' }}>
              <option value="ALL">ALL STATUS</option>
              {['success', 'warning', 'error', 'info'].map((s) => (
                <option key={s} value={s}>{s.toUpperCase()}</option>
              ))}
            </select>
          </div>
        </div>

        <div tabIndex={0} role="region" aria-labelledby="audit-log-title" className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Order</th>
                <th>Agent & Mode</th>
                <th>Action</th>
                <th>Output Summary</th>
                <th>Status</th>
                <th>Latency</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.logId}>
                  <th scope="row" className="mono" style={{ fontSize: '0.72rem' }}>
                    {new Date(l.timestamp).toLocaleTimeString('en-IN')}
                  </th>
                  <td data-label="Order" className="mono">{l.orderId}</td>
                  <td data-label="Agent">
                    <strong>{l.agent}</strong>
                    <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--fg-muted)' }}>{l.mode}</div>
                  </td>
                  <td data-label="Action" className="mono" style={{ fontSize: '0.73rem' }}>{l.action}</td>
                  <td data-label="Summary" style={{ fontSize: '0.8rem' }}>
                    {l.outputSummary}
                    {l.inputSummary && <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--fg-muted)' }}>In: {l.inputSummary}</div>}
                  </td>
                  <td data-label="Status">
                    <span className={`badge ${l.status === 'error' ? 'badge-error' : l.status === 'warning' ? 'badge-warning' : l.status === 'info' ? 'badge-info' : 'badge-low'}`}>
                      {l.status}
                    </span>
                  </td>
                  <td data-label="Latency" className="mono">{l.durationMs}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
