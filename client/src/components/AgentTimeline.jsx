import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  Calculator,
  CheckCircle2,
  Clock,
  FileCheck2,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Truck,
  XCircle,
} from 'lucide-react';

export default function AgentTimeline({ orders = [], selectedOrderId, onSelectOrder, agentStates = {} }) {
  const order = orders.find((o) => o.orderId === selectedOrderId) || orders[0];
  const [selectedStageId, setSelectedStageId] = useState('Task2');

  const tasks = useMemo(() => {
    if (!order) return [];
    const logs = order.logs || [];
    const latestFor = (agent) => {
      const matching = logs.filter((l) => l.agent === agent);
      return matching[matching.length - 1] || null;
    };

    const invLog = latestFor('Inventory');
    const procLog = latestFor('Procurement');
    const transLog = latestFor('Transport');
    const finLog = latestFor('Finance');
    const opsLog = latestFor('Operations');
    const orchLog = latestFor('Orchestrator');
    const humanLog = latestFor('HumanApproval');

    const isAutoComplete = order.status === 'completed' && !procLog;
    const isTask1Done = Boolean(invLog) || isAutoComplete;
    const isTask2Done = (Boolean(procLog) || isAutoComplete) && isTask1Done;
    const isTask3Done = (Boolean(transLog) || isAutoComplete) && isTask2Done;
    const isTask4Done = (Boolean(finLog) && Boolean(opsLog)) || isAutoComplete;
    const isTask5Done = Boolean(orchLog) || order.status === 'completed' || order.status === 'executing';
    const isTask6Done = order.status === 'completed' || order.status === 'executing';

    return [
      {
        id: 'Task1',
        step: 'TASK 1',
        title: 'Inventory Check',
        icon: invLog ? Box : PlayCircle,
        done: isTask1Done,
        status: agentStates.Inventory?.status === 'running' ? 'running' : isTask1Done ? 'done' : 'pending',
        shortNote: isAutoComplete
          ? 'Stock verified & reserved'
          : invLog
          ? 'Shortage checked & quantified'
          : 'Waiting to start',
        cleanDetail: `${order.quantity}× ${order.productName} for ${order.customer}`,
      },
      {
        id: 'Task2',
        step: 'TASK 2',
        title: 'Supplier Plan',
        icon: Calculator,
        done: isTask2Done,
        status:
          agentStates.Procurement?.status === 'running'
            ? 'running'
            : order.status === 'delayed' && !procLog
            ? 'error'
            : isTask2Done
            ? 'done'
            : 'pending',
        shortNote: isAutoComplete
          ? 'Skipped (in stock)'
          : !isTask1Done
          ? 'Waits for Task 1'
          : procLog
          ? 'Best supplier selected'
          : 'Comparing suppliers',
        cleanDetail: order.recommendations?.[0]?.allocations?.[0]
          ? `Recommended: ${order.recommendations[0].allocations[0].vendorName}`
          : 'Evaluates price, speed, and reliability across vendors.',
      },
      {
        id: 'Task3',
        step: 'TASK 3',
        title: 'Delivery Route',
        icon: Truck,
        done: isTask3Done,
        status: agentStates.Transport?.status === 'running' ? 'running' : isTask3Done ? 'done' : 'pending',
        shortNote: isAutoComplete
          ? 'Standard dispatch ready'
          : !isTask2Done
          ? 'Waits for Task 2'
          : transLog
          ? 'Vehicle & schedule ready'
          : 'Assigning vehicle',
        cleanDetail: order.deliveries?.[0]
          ? `Estimated transit: ${order.deliveries[0].scheduledDays} day(s)`
          : 'Assigns available fleet capacity to meet deadline.',
      },
      {
        id: 'Task4',
        step: 'TASK 4',
        title: 'Budget & Ops',
        icon: Activity,
        done: isTask4Done,
        status:
          agentStates.Finance?.status === 'running' || agentStates.Operations?.status === 'running'
            ? 'running'
            : isTask4Done
            ? finLog?.status === 'warning' || opsLog?.status === 'warning'
              ? 'warning'
              : 'done'
            : 'pending',
        shortNote: isAutoComplete
          ? 'Budget & tasks clear'
          : !isTask3Done
          ? 'Waits for Task 3'
          : isTask4Done
          ? 'Budget & schedule checked'
          : 'Checking budget & tasks',
        cleanDetail: 'Verifies department budget headroom, price alerts, and production dependencies.',
      },
      {
        id: 'Task5',
        step: 'TASK 5',
        title: 'AI Summary',
        icon: FileCheck2,
        done: isTask5Done,
        status: agentStates.Orchestrator?.status === 'running' ? 'running' : isTask5Done ? 'done' : 'pending',
        shortNote: isTask5Done ? 'Options & decision ready' : 'Preparing summary',
        cleanDetail: order.passport?.selectedSummary || 'Prepares comparison options and final recommendation.',
      },
      {
        id: 'Task6',
        step: 'TASK 6',
        title: order.status === 'awaiting_approval' ? 'Manager Sign-off' : order.status === 'delayed' ? 'Needs Review' : 'Order Ready',
        icon: order.status === 'awaiting_approval' ? PauseCircle : order.excludedVendorIds?.length ? RotateCcw : CheckCircle2,
        done: isTask6Done,
        status:
          isTask6Done
            ? 'done'
            : order.status === 'awaiting_approval'
            ? 'warning'
            : order.status === 'delayed'
            ? 'error'
            : 'pending',
        shortNote: isTask6Done
          ? 'Approved & active'
          : order.status === 'awaiting_approval'
          ? 'Waiting for approval'
          : order.status === 'delayed'
          ? 'Deadline attention needed'
          : 'Pending completion',
        cleanDetail: humanLog
          ? `Approved by ${humanLog.inputSummary}`
          : order.status === 'awaiting_approval'
          ? 'Awaiting final manager approval before issuing order.'
          : 'Order pipeline complete.',
      },
    ];
  }, [order, agentStates]);

  const completedCount = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;
  const activeTask = tasks.find((t) => t.id === selectedStageId) || tasks[0];

  if (!order) return null;

  return (
    <section className="panel" aria-labelledby="timeline-heading" style={{ marginBottom: '1.15rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <h2 id="timeline-heading" style={{ fontSize: '1.05rem', fontWeight: 800 }}>
            AGENT TASK TIMELINE
          </h2>
          <span className="badge badge-low">
            {completedCount}/{tasks.length} COMPLETED · {pct}%
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <label htmlFor="timeline-order-select" className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--fg-muted)' }}>
            ORDER:
          </label>
          <select
            id="timeline-order-select"
            value={order.orderId}
            onChange={(e) => onSelectOrder?.(e.target.value)}
            style={{
              minHeight: 34,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-surface-alt)',
              color: 'var(--fg-primary)',
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: '0.8rem',
              fontWeight: 600,
              padding: '0 0.6rem',
            }}
          >
            {orders.map((o) => (
              <option key={o.orderId} value={o.orderId}>
                {o.orderId} · {o.customer}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Solid Electric Lavender completion bar */}
      <div style={{ height: 7, borderRadius: 999, background: 'var(--bg-surface-alt)', overflow: 'hidden', marginBottom: '0.95rem' }}>
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            background: '#a66bff',
            transition: 'width 0.35s ease',
          }}
        />
      </div>

      {/* Sequential Task 1 -> Task 2 -> ... Timeline Cards */}
      <div className="timeline-track">
        {tasks.map((task) => {
          const Icon = task.icon;
          const isSel = activeTask?.id === task.id;
          const stateClass =
            task.status === 'running'
              ? 'is-running'
              : task.status === 'error'
              ? 'is-error'
              : task.status === 'warning'
              ? 'is-warning'
              : task.done
              ? 'is-done'
              : '';

          return (
            <button
              key={task.id}
              type="button"
              onClick={() => setSelectedStageId(task.id)}
              className={`timeline-node ${stateClass} ${isSel ? 'is-selected' : ''}`}
              aria-pressed={isSel}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                  {task.step}
                </span>
                {task.done ? (
                  <CheckCircle2 size={15} color="#171717" fill="#fff21a" aria-label="Task completed" />
                ) : task.status === 'error' ? (
                  <XCircle size={15} color="var(--accent-danger)" aria-label="Needs attention" />
                ) : task.status === 'warning' ? (
                  <AlertTriangle size={15} color="#92400e" fill="#fff21a" aria-label="Waiting" />
                ) : (
                  <Clock size={15} color="var(--fg-muted)" aria-label="Pending" />
                )}
              </div>

              <div style={{ fontWeight: 700, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6, marginBottom: '0.25rem' }}>
                <Icon size={14} aria-hidden="true" style={{ flexShrink: 0, color: '#171717' }} />
                <span>{task.title}</span>
              </div>

              <div style={{ fontSize: '0.76rem', color: 'var(--fg-secondary)' }}>{task.shortNote}</div>
            </button>
          );
        })}
      </div>

      {/* Simple 1-line detail strip (no technical jargon) */}
      {activeTask && (
        <div className="panel-alt" style={{ marginTop: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            <span className="mono" style={{ color: '#6d28d9', marginRight: 8 }}>{activeTask.step}:</span>
            {activeTask.cleanDetail}
          </div>
          <span className={`badge ${activeTask.done ? 'badge-low' : 'badge-info'}`}>
            {activeTask.done ? 'Completed' : 'Pending'}
          </span>
        </div>
      )}
    </section>
  );
}
