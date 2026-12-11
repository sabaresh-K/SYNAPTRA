import React from 'react';
import { Activity, Box, Calculator, CheckCircle, DollarSign, Truck, AlertTriangle, XCircle } from 'lucide-react';

const AGENTS = [
  { key: 'Orchestrator', label: '00 // ORCHESTRATOR', icon: Activity },
  { key: 'Inventory', label: '01 // INVENTORY', icon: Box },
  { key: 'Procurement', label: '02 // PROCUREMENT', icon: Calculator },
  { key: 'Transport', label: '03 // TRANSPORT', icon: Truck },
  { key: 'Finance', label: '04 // FINANCE', icon: DollarSign },
  { key: 'Operations', label: '05 // OPERATIONS', icon: CheckCircle },
];

export default function AgentNeuralRail({ agentStates = {} }) {
  return (
    <section className="neural-rail" aria-label="Live Multi-Agent Telemetry Rail">
      <div style={{ maxWidth: 1680, margin: '0 auto' }}>
        <div className="agent-rail-grid">
          {AGENTS.map(({ key, label, icon: Icon }) => {
            const st = agentStates[key] || { status: 'idle', currentAction: 'Standing by', lastMode: 'deterministic' };
            const isRunning = st.status === 'running';
            const isWarn = st.status === 'warning';
            const isErr = st.status === 'error';

            return (
              <div
                key={key}
                className={`panel-flat ${isRunning ? 'agent-running' : ''}`}
                style={{
                  padding: '0.45rem 0.65rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.2rem',
                  borderLeftWidth: 5,
                  borderLeftColor: isErr
                    ? 'var(--accent-danger)'
                    : isWarn
                    ? 'var(--accent-warn)'
                    : isRunning
                    ? 'var(--accent-primary)'
                    : 'var(--accent-success)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                  <span className="mono" style={{ fontSize: '0.67rem', fontWeight: 700, whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Icon size={12} aria-hidden="true" />
                    {label}
                  </span>
                  <span
                    className={`badge ${
                      isErr ? 'badge-error' : isWarn ? 'badge-warning' : isRunning ? 'badge-info' : 'badge-low'
                    }`}
                    style={{ fontSize: '0.62rem', padding: '0.08rem 0.35rem' }}
                  >
                    {isErr && <XCircle size={10} />}
                    {isWarn && <AlertTriangle size={10} />}
                    {st.status}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '0.74rem',
                    color: 'var(--fg-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={st.currentAction}
                >
                  {st.currentAction}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
