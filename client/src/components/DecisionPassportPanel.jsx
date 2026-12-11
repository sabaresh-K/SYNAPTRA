import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileBadge2,
  Lock,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch, formatINR, hasPerm } from '../api.js';

export default function DecisionPassportPanel({
  order,
  approval,
  vendors = [],
  user,
  justReplanned = false,
  onReplanSuccess,
  onDecisionSuccess,
}) {
  const passport = order?.passport;
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const modifyDialogRef = useRef(null);
  const [modVendorId, setModVendorId] = useState('');
  const [modQty, setModQty] = useState('');
  const [replanning, setReplanning] = useState(false);

  useEffect(() => {
    setFeedback(null);
    setComment('');
  }, [order?.orderId]);

  useEffect(() => {
    const dialog = modifyDialogRef.current;
    if (!dialog) return;
    const onClose = () => {
      dialog.returnValue = '';
    };
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  if (!order) {
    return (
      <section className="panel">
        <h2>DECISION SUMMARY</h2>
        <p style={{ color: 'var(--fg-muted)' }}>Select an order to view its summary and options.</p>
      </section>
    );
  }

  async function executeDecision(action, extra = {}) {
    if (!approval) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch(`/approvals/${approval.approvalId}/decide`, {
        method: 'POST',
        body: JSON.stringify({ action, comment, ...extra }),
      });
      setComment('');
      if (res.status === 'replanned') {
        setFeedback({
          type: 'replan',
          msg: `Replanned automatically: switched from ${res.excludedVendorId} to the next-best supplier.`,
        });
      } else {
        setFeedback({
          type: 'ok',
          msg: `Order ${res.status}.`,
        });
      }
      onDecisionSuccess?.();
    } catch (err) {
      setFeedback({ type: 'err', msg: err.message });
    } finally {
      setBusy(false);
    }
  }

  function openModifyModal() {
    setModVendorId(approval?.recommendedVendorId || vendors[0]?.vendorId || '');
    setModQty(String(approval?.recommendedQuantity || 2000));
    modifyDialogRef.current?.showModal();
  }

  async function submitModify(e) {
    e.preventDefault();
    modifyDialogRef.current?.close('submit');
    await executeDecision('modify', { vendorId: modVendorId, quantity: Number(modQty) });
  }

  async function handleReplanOrder(resetExclusions = false, extendDays = 0) {
    setReplanning(true);
    setFeedback(null);
    try {
      const res = await apiFetch(`/orders/${order.orderId}/replan`, {
        method: 'POST',
        body: JSON.stringify({
          mode: resetExclusions ? 'recompute' : 'alternate',
          resetExclusions,
          extendDays,
        }),
      });
      const prevVendor = res.previousPlan?.vendorName || 'Previous Plan';
      const nextVendor = res.passport?.selectedSummary || res.order?.status;
      setFeedback({
        type: 'replan',
        msg: extendDays
          ? `Extended due window +${extendDays}d & re-planned ${order.orderId}: ${prevVendor} → ${nextVendor}.`
          : `Re-planned ${order.orderId} only: Previous (${prevVendor}) → New (${nextVendor}). Sibling approvals untouched.`,
      });
      onReplanSuccess?.(order.orderId);
      onDecisionSuccess?.();
    } catch (err) {
      setFeedback({ type: 'err', msg: err.message });
    } finally {
      setReplanning(false);
    }
  }

  const canDecide = hasPerm(user, 'approvals:decide');
  const canReplan = hasPerm(user, 'orders:create');
  const riskTier = passport?.riskTier || 'medium';

  const prevPlan = passport?.previousPlan || null;
  const activeRec = (order?.recommendations || []).find((r) => r.status !== 'superseded') || order?.recommendations?.[0];
  const currentAlloc = activeRec?.allocations?.[0];
  const currentVendorObj = vendors.find((v) => v.vendorId === (passport?.selectedVendorId || currentAlloc?.vendorId));
  const isCurrentBlocked = order.status === 'delayed' || Boolean(order.blockingConstraint);
  const currentVendorName =
    currentVendorObj?.name ||
    currentAlloc?.vendorName ||
    (order.status === 'completed'
      ? 'In-House Stock'
      : isCurrentBlocked
      ? 'Blocked (No Feasible Supplier)'
      : passport?.selectedVendorId || 'N/A');
  const currentCost = passport?.totalValue ?? activeRec?.totalValue ?? 0;
  const currentLead = currentAlloc?.leadTimeDays ?? order.deliveries?.[0]?.scheduledDays ?? null;
  const currentRel = currentVendorObj?.reliability ?? currentAlloc?.reliability ?? null;
  const isPrevBlocked = prevPlan ? prevPlan.status === 'delayed' || Boolean(prevPlan.blockingConstraint) || prevPlan.vendorName === 'None / Blocked' : false;

  // Clean sequential task progress inside the Decision box
  const logs = order.logs || [];
  const task1Done = logs.some((l) => l.agent === 'Inventory') || order.status === 'completed';
  const task2Done = logs.some((l) => l.agent === 'Procurement') || order.status === 'completed';
  const task3Done = order.status === 'executing' || order.status === 'completed';

  return (
    <section className="panel" aria-labelledby="passport-heading" style={{ padding: 0, overflow: 'hidden' }}>
      {/* Clean Header */}
      <div
        style={{
          background: 'var(--bg-surface-alt)',
          padding: '0.85rem 1.15rem',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.5rem',
          flexWrap: 'wrap',
        }}
      >
        <h2 id={`passport-heading-${order.orderId}`} style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <FileBadge2 size={18} color="#6d28d9" aria-hidden="true" />
          {order.orderId} · {order.customer}
          {justReplanned && (
            <span className="badge badge-low" style={{ fontSize: '0.6rem', borderColor: '#171717' }}>
              JUST RE-PLANNED
            </span>
          )}
        </h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          {canReplan && isCurrentBlocked && (
            <button
              type="button"
              className="btn btn-lemon"
              style={{ minHeight: 30, padding: '0.2rem 0.62rem', fontSize: '0.72rem' }}
              disabled={replanning || busy}
              onClick={() => handleReplanOrder(true, 3)}
              title="Extend delivery window by 3 days so eligible suppliers can deliver and compute real PO cost"
            >
              <RotateCcw size={12} />
              Extend +3d & Re-plan
            </button>
          )}
          {canReplan && (
            <button
              type="button"
              className="btn"
              style={{ minHeight: 30, padding: '0.2rem 0.62rem', fontSize: '0.72rem' }}
              disabled={replanning || busy}
              onClick={() => handleReplanOrder(false, 0)}
              title="Find next-best alternative supplier & compare with previous plan"
            >
              <RotateCcw size={12} className={replanning ? 'spin' : ''} />
              {replanning ? 'Re-planning...' : 'Re-plan & Compare'}
            </button>
          )}
          <span className={`badge ${riskTier === 'high' ? 'badge-high' : riskTier === 'medium' ? 'badge-warning' : 'badge-low'}`}>
            <ShieldAlert size={12} />
            {riskTier.toUpperCase()} RISK
          </span>
        </div>
      </div>

      <div style={{ padding: '1rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className="panel-alt"
            style={{
              borderLeft: `4px solid ${feedback.type === 'err' ? 'var(--accent-danger)' : 'var(--accent-lemon)'}`,
              fontWeight: 600,
              fontSize: '0.84rem',
            }}
          >
            {feedback.type === 'replan' && <RotateCcw size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />}
            {feedback.msg}
          </div>
        )}

        {/* Inline Agent Task Completion Mini-Timeline inside the Box */}
        <div
          className="panel-alt"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.5rem',
            padding: '0.55rem 0.75rem',
          }}
        >
          <span className="badge badge-low">
            <CheckCircle2 size={11} /> 1. Inventory {task1Done ? 'Done' : 'Pending'}
          </span>
          <span style={{ color: 'var(--fg-muted)', fontSize: '0.75rem' }}>→</span>
          <span className={`badge ${task2Done ? 'badge-low' : 'badge-info'}`}>
            <CheckCircle2 size={11} /> 2. Supplier {task2Done ? 'Done' : 'Pending'}
          </span>
          <span style={{ color: 'var(--fg-muted)', fontSize: '0.75rem' }}>→</span>
          <span className={`badge ${task3Done ? 'badge-low' : 'badge-info'}`}>
            3. Sign-off {task3Done ? 'Done' : 'Waiting'}
          </span>
        </div>

        {/* Clean Plain-English Recommendation */}
        {passport ? (
          <>
            <div className="panel-flat">
              <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{passport.selectedSummary}</div>
              {passport.tradeoffSummary && (
                <div style={{ fontSize: '0.8rem', marginTop: '0.35rem', color: 'var(--fg-secondary)' }}>
                  {passport.tradeoffSummary}
                </div>
              )}
            </div>

            {/* Clean Key Numbers (Max 4 cards, zero clutter) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.5rem' }}>
              {(passport.factors || []).slice(0, 4).map((f, idx) => (
                <div key={idx} className="panel-flat" style={{ padding: '0.5rem 0.65rem' }}>
                  <div className="mono" style={{ fontSize: '0.67rem', color: 'var(--fg-muted)', textTransform: 'uppercase' }}>
                    {f.label}
                  </div>
                  <div className="mono" style={{ fontSize: '0.92rem', fontWeight: 700, color: '#171717', marginTop: 2 }}>
                    {f.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Simple Price Alert if flagged */}
            {passport.financeFlags?.length > 0 && (
              <div className="error-msg" style={{ fontSize: '0.78rem' }}>
                <AlertTriangle size={14} /> Alert: {passport.financeFlags[0]}
              </div>
            )}

            {/* Previous Plan vs New Plan Side-by-Side Comparison */}
            {prevPlan && (
              <div
                className="panel-alt"
                aria-label="Previous Plan vs New Plan Comparison"
                style={{ border: '1.5px solid #171717', background: 'rgba(166, 107, 255, 0.08)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: '0.55rem' }}>
                  <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 800, color: '#5b21b6' }}>
                    PLAN COMPARISON · {order.orderId} (PREVIOUS VS NEW)
                  </span>
                  {order.excludedVendorIds?.length > 0 && canReplan && (
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: 24, padding: '0.1rem 0.45rem', fontSize: '0.66rem' }}
                      disabled={replanning}
                      onClick={() => handleReplanOrder(true)}
                    >
                      Reset Excluded ({order.excludedVendorIds.length})
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.55rem' }}>
                  <div className="panel-flat" style={{ background: '#ffffff', opacity: 0.92 }}>
                    <div className="badge badge-info" style={{ fontSize: '0.6rem', marginBottom: 4 }}>PREVIOUS PLAN</div>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{prevPlan.vendorName}</div>
                    <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--fg-secondary)', marginTop: 3 }}>
                      Cost:{' '}
                      <strong>
                        {isPrevBlocked && prevPlan.totalCost === 0
                          ? 'No PO (Blocked)'
                          : prevPlan.status === 'completed' && prevPlan.totalCost === 0
                          ? '₹0 (In-House Stock)'
                          : formatINR(prevPlan.totalCost)}
                      </strong>
                    </div>
                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)' }}>
                      Lead: {prevPlan.leadTimeDays ?? '—'}d · Rel: {prevPlan.reliability != null ? `${Math.round(prevPlan.reliability * 100)}%` : '—'}
                    </div>
                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)' }}>
                      Risk: {prevPlan.riskScore}/100 · {prevPlan.status}
                    </div>
                  </div>

                  <div className="panel-flat" style={{ background: 'rgba(255, 242, 26, 0.24)', borderColor: '#171717' }}>
                    <div className="badge badge-low" style={{ fontSize: '0.6rem', marginBottom: 4 }}>NEW PLAN</div>
                    <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{currentVendorName}</div>
                    <div className="mono" style={{ fontSize: '0.72rem', color: '#171717', marginTop: 3 }}>
                      Cost:{' '}
                      <strong>
                        {isCurrentBlocked && currentCost === 0
                          ? 'No PO (Blocked)'
                          : order.status === 'completed' && currentCost === 0
                          ? '₹0 (In-House Stock)'
                          : formatINR(currentCost)}
                      </strong>{' '}
                      {!isCurrentBlocked && !isPrevBlocked && prevPlan.totalCost !== currentCost && (
                        <span style={{ color: currentCost <= prevPlan.totalCost ? '#15803d' : '#b91c3c', fontWeight: 800 }}>
                          ({currentCost - prevPlan.totalCost >= 0 ? '+' : ''}
                          {formatINR(currentCost - prevPlan.totalCost)})
                        </span>
                      )}
                    </div>
                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-secondary)' }}>
                      Lead: {currentLead ?? '—'}d
                      {prevPlan.leadTimeDays != null && currentLead != null && currentLead !== prevPlan.leadTimeDays
                        ? ` (${currentLead - prevPlan.leadTimeDays > 0 ? '+' : ''}${currentLead - prevPlan.leadTimeDays}d)`
                        : ''}{' '}
                      · Rel: {currentRel != null ? `${Math.round(currentRel * 100)}%` : '—'}
                    </div>
                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-secondary)' }}>
                      Risk: {order.riskScore}/100
                      {prevPlan.riskScore !== order.riskScore
                        ? ` (${order.riskScore - prevPlan.riskScore > 0 ? '+' : ''}${order.riskScore - prevPlan.riskScore})`
                        : ''}{' '}
                      · {order.status}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Simple 3-Option Cost Comparison */}
            {passport.whatIfScenarios?.length > 0 && (
              <div>
                <div className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--accent-primary)', marginBottom: '0.4rem' }}>
                  OPTIONS COMPARISON
                </div>
                <div style={{ display: 'grid', gap: '0.4rem', marginBottom: '0.55rem' }}>
                  {passport.whatIfScenarios.map((sc, i) => (
                    <div
                      key={i}
                      className="panel-flat"
                      style={{
                        padding: '0.48rem 0.65rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '0.5rem',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.81rem' }}>{sc.strategy}</div>
                        <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)' }}>
                          Est. {formatINR(sc.expectedCost)} · Delay {sc.expectedDelayDays}d
                        </div>
                      </div>
                      <span className={`badge ${sc.riskLabel === 'HIGH' ? 'badge-high' : sc.riskLabel === 'MEDIUM' ? 'badge-warning' : 'badge-low'}`}>
                        {sc.riskLabel}
                      </span>
                    </div>
                  ))}
                </div>

                <div style={{ height: 135, border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sm)', padding: '0.4rem', background: 'var(--bg-surface-alt)' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={passport.whatIfScenarios} margin={{ top: 6, right: 8, left: 0, bottom: 2 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(23,23,23,0.12)" />
                      <XAxis dataKey="strategy" tick={{ fontSize: 10, fill: '#171717' }} tickFormatter={(v) => v.split(':')[0]} />
                      <YAxis tick={{ fontSize: 10, fill: '#171717' }} />
                      <Tooltip formatter={(val) => formatINR(val)} />
                      <Bar dataKey="expectedCost" fill="#a66bff" radius={[6, 6, 0, 0]} name="Estimated Cost (₹)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </>
        ) : (
          <p style={{ fontSize: '0.85rem' }}>
            Status: <strong>{order.status}</strong>. {order.blockingConstraint || ''}
          </p>
        )}

        {/* Approval Action Bar */}
        {approval && approval.status === 'pending' && (
          <div className="panel-alt">
            {canDecide ? (
              <>
                <div className="field" style={{ marginBottom: '0.55rem' }}>
                  <label htmlFor={`approval-comment-${order.orderId}`}>Note (Optional)</label>
                  <input
                    id={`approval-comment-${order.orderId}`}
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add a brief reason if needed"
                  />
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button type="button" className="btn btn-lemon" disabled={busy} onClick={() => executeDecision('approve')}>
                    <CheckCircle2 size={15} /> Approve PO
                  </button>
                  <button type="button" className="btn btn-danger" disabled={busy} onClick={() => executeDecision('reject')}>
                    <XCircle size={15} /> Reject & Self-Recover
                  </button>
                  <button type="button" className="btn btn-primary" disabled={busy} onClick={openModifyModal}>
                    <Edit3 size={15} /> Modify
                  </button>
                </div>
              </>
            ) : (
              <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--accent-danger)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Lock size={14} />
                Switch to Manager or Finance Head role to approve.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Native <dialog> for Modify Approval */}
      <dialog ref={modifyDialogRef} aria-labelledby={`modify-dialog-title-${order.orderId}`}>
        <div style={{ background: 'var(--bg-sidebar)', color: 'var(--fg-sidebar)', padding: '0.85rem 1.1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 id={`modify-dialog-title-${order.orderId}`} style={{ fontSize: '1.02rem' }}>
            Modify Supplier or Quantity
          </h1>
          <button type="button" className="btn" style={{ minHeight: 30, padding: '0.2rem 0.5rem' }} onClick={() => modifyDialogRef.current?.close('cancel')}>
            Close
          </button>
        </div>
        <form onSubmit={submitModify} className="form-grid" style={{ padding: '1.1rem' }}>
          <div className="field">
            <label htmlFor={`mod-vendor-${order.orderId}`}>Select Vendor</label>
            <select id={`mod-vendor-${order.orderId}`} value={modVendorId} onChange={(e) => setModVendorId(e.target.value)} required autoFocus>
              {vendors.map((v) => (
                <option key={v.vendorId} value={v.vendorId}>
                  {v.name} ({Math.round(v.reliability * 100)}% reliable)
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`mod-qty-${order.orderId}`}>Modified Quantity</label>
            <input id={`mod-qty-${order.orderId}`} type="number" min="1" step="1" value={modQty} onChange={(e) => setModQty(e.target.value)} required />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.4rem' }}>
            <button type="button" className="btn" onClick={() => modifyDialogRef.current?.close('cancel')}>
              Cancel
            </button>
            <button type="submit" className="btn btn-lemon">
              Save Changes
            </button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
