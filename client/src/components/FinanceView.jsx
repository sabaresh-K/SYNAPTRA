import React, { useState } from 'react';
import { AlertTriangle, DollarSign, Lock, PlusCircle, ShieldAlert } from 'lucide-react';
import { apiFetch, formatINR, hasPerm } from '../api.js';
import PageVisualBanner from './PageVisualBanner.jsx';

export default function FinanceView({ financeData, vendors = [], exporters = [], vehicles = [], user, onRefresh }) {
  const budgets = financeData?.budgets || [];
  const payments = financeData?.payments || [];
  const paymentFlags = financeData?.anomalies?.paymentFlags || [];
  const quoteFlags = financeData?.anomalies?.quoteFlags || [];

  const [companyName, setCompanyName] = useState(vendors[0]?.name || 'Apex Fasteners Ltd');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [amount, setAmount] = useState('145000');
  const [msg, setMsg] = useState('');

  const canWriteFin = hasPerm(user, 'finance:write');
  const allCompanyNames = [
    ...new Set([
      ...vendors.map((v) => v.name),
      ...exporters.map((e) => e.companyName),
      ...vehicles.map((v) => v.transporterName).filter(Boolean),
    ]),
  ];

  async function addPayment(e) {
    e.preventDefault();
    setMsg('');
    try {
      const matched = vendors.find((v) => v.name.toLowerCase() === companyName.trim().toLowerCase());
      await apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({
          vendorId: matched?.vendorId || '',
          companyName: companyName.trim(),
          invoiceNo,
          amount: Number(amount),
        }),
      });
      setInvoiceNo('');
      setMsg('Recorded new payable invoice and ran Isolation Forest + Z-score anomaly audit.');
      onRefresh();
    } catch (err) {
      setMsg(err.message);
    }
  }

  const totalFlags = paymentFlags.length + quoteFlags.length;

  return (
    <div style={{ display: 'grid', gap: '1.1rem' }}>
      <PageVisualBanner
        badge="FINANCE GUARDRAILS"
        title="Finance"
        highlight={totalFlags > 0 ? `${totalFlags} Alerts` : 'Balanced'}
        subtitle="Track department budgets, record supplier invoices, and spot unusual pricing or overdue payments."
        variant="finance"
        stats={[
          { label: 'Departments', value: budgets.length },
          { label: 'Payables', value: payments.length },
          { label: 'Alerts', value: totalFlags, color: '#d92652' },
        ]}
      />
      {/* Department Budgets */}
      <section className="panel" aria-labelledby="budgets-title">
        <h2 id="budgets-title" style={{ fontSize: '1.05rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <DollarSign size={18} /> DEPARTMENT BUDGET GUARDRAILS
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.85rem' }}>
          {budgets.map((b) => {
            const used = b.spent + b.committed;
            const pct = Math.min(100, Math.round((used / Math.max(1, b.allocated)) * 100));
            const avail = Math.max(0, b.allocated - used);
            return (
              <div key={b.department} className="panel-flat">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{b.department}</strong>
                  <span className="mono badge badge-info">{pct}% UTILIZED</span>
                </div>
                <div style={{ height: 12, border: '1.5px solid var(--border-strong)', background: 'var(--bg-surface-alt)', margin: '0.5rem 0' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: pct > 85 ? 'var(--accent-danger)' : 'var(--accent-primary)' }} />
                </div>
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--fg-muted)' }}>
                  Avail: <strong>{formatINR(avail)}</strong> / {formatINR(b.allocated)} (Spent {formatINR(b.spent)} + Comm {formatINR(b.committed)})
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.1rem', alignItems: 'start' }}>
        {/* User Entry: Record Invoice / Payment */}
        <section className="panel" aria-labelledby="add-pay-title">
          <h2 id="add-pay-title" style={{ fontSize: '1.02rem', marginBottom: '0.7rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <PlusCircle size={18} /> USER ENTRY: RECORD INVOICE / PAYMENT
          </h2>
          {msg && <div role="status" className="panel-alt mono" style={{ fontSize: '0.78rem', marginBottom: '0.6rem' }}>{msg}</div>}
          {!canWriteFin ? (
            <div className="panel-alt mono" style={{ fontSize: '0.76rem', color: 'var(--accent-danger)' }}>
              <Lock size={13} /> Finance Head or Admin role required to record invoices.
            </div>
          ) : (
            <form onSubmit={addPayment} className="form-grid">
              <div className="field">
                <label htmlFor="pay-vendor">Company / Vendor / Transporter (Manual) *</label>
                <input
                  id="pay-vendor"
                  list="finance-companies-list"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Type any company name manually"
                  required
                />
                <datalist id="finance-companies-list">
                  {allCompanyNames.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="pay-inv">Invoice No *</label>
                  <input id="pay-inv" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="e.g., INV-9012" required />
                </div>
                <div className="field">
                  <label htmlFor="pay-amt">Amount (₹) *</label>
                  <input id="pay-amt" type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Record & Run Anomaly Scan</button>
            </form>
          )}
        </section>

        {/* Anomaly Vault */}
        <section className="panel" aria-labelledby="anom-title">
          <h2 id="anom-title" style={{ fontSize: '1.02rem', marginBottom: '0.7rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldAlert size={18} /> FINANCE ANOMALY VAULT (ISOLATION FOREST + RULES)
          </h2>
          <div style={{ display: 'grid', gap: '0.5rem' }}>
            {quoteFlags.map((q) => (
              <div key={q.quoteId} className="panel-flat" style={{ borderLeftWidth: 5, borderLeftColor: 'var(--accent-danger)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="badge badge-high"><AlertTriangle size={11} /> QUOTE OUTLIER</span>
                  <span className="mono" style={{ fontSize: '0.74rem' }}>{q.vendorId} · {q.materialId}</span>
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, marginTop: 4 }}>{q.reason}</div>
              </div>
            ))}
            {paymentFlags.map((p, idx) => (
              <div key={`${p.paymentId}-${idx}`} className="panel-flat" style={{ borderLeftWidth: 5, borderLeftColor: 'var(--accent-warn)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span className="badge badge-warning"><AlertTriangle size={11} /> {p.paymentId}</span>
                  <span className="mono" style={{ fontSize: '0.74rem' }}>{formatINR(p.amount)} · {p.invoiceNo}</span>
                </div>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, marginTop: 4 }}>{p.reasons.join(' · ')}</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Payments Ledger */}
      <section className="panel" aria-labelledby="pay-ledger-title">
        <h2 id="pay-ledger-title" style={{ fontSize: '1.02rem', marginBottom: '0.65rem' }}>PAYABLES LEDGER ({payments.length})</h2>
        <div tabIndex={0} role="region" aria-labelledby="pay-ledger-title" className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Vendor</th>
                <th>Invoice</th>
                <th>Amount</th>
                <th>Due Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.paymentId}>
                  <th scope="row">{p.paymentId}</th>
                  <td data-label="Vendor">{p.vendorName}</td>
                  <td data-label="Invoice" className="mono">{p.invoiceNo}</td>
                  <td data-label="Amount" className="mono"><strong>{formatINR(p.amount)}</strong></td>
                  <td data-label="Due Date" className="mono">{new Date(p.dueDate).toLocaleDateString('en-IN')}</td>
                  <td data-label="Status">
                    <span className={`badge ${p.status === 'flagged' || p.status === 'overdue' ? 'badge-high' : 'badge-low'}`}>
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
