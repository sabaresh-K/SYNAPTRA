import React, { useState } from 'react';
import { PlusCircle, RefreshCw, AlertTriangle, Lock, ArrowRight, Building2, Truck } from 'lucide-react';
import { apiFetch, formatINR, hasPerm } from '../api.js';
import PageVisualBanner from './PageVisualBanner.jsx';
import { INDIA_CITY_SUGGESTIONS } from './QuickCreateBar.jsx';

export default function OrdersView({ orders = [], products = [], exporters = [], vehicles = [], user, onRefresh, onInspectOrder, onReplanSuccess }) {
  const minFutureDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
  const [customer, setCustomer] = useState('');
  const [productId, setProductId] = useState(products[0]?.productId || 'PROD-CHAIR');
  const [quantity, setQuantity] = useState('1000');
  const [dueDate, setDueDate] = useState(tomorrow);
  const [deliveryLocation, setDeliveryLocation] = useState('Chennai');
  const [transporterName, setTransporterName] = useState('');
  const [priority, setPriority] = useState('urgent');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replanningId, setReplanningId] = useState(null);
  const [formMsg, setFormMsg] = useState(null);

  const canCreate = hasPerm(user, 'orders:create');
  const transporterOptions = [...new Set(vehicles.map((v) => v.transporterName).filter(Boolean))];

  async function handleCreateOrder(e) {
    e.preventDefault();
    setSubmitting(true);
    setFormMsg(null);
    try {
      const matchedExp = exporters.find((ex) => ex.companyName.toLowerCase() === customer.trim().toLowerCase());
      const res = await apiFetch('/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer: customer.trim(),
          exporterId: matchedExp?.exporterId || '',
          transporterName: transporterName.trim(),
          productId,
          quantity: Number(quantity),
          dueDate,
          deliveryLocation: deliveryLocation.trim() || 'Chennai',
          priority,
          notes,
        }),
      });
      setCustomer('');
      setTransporterName('');
      setNotes('');
      setFormMsg({
        type: 'ok',
        text: `Order ${res.order?.orderId} processed by multi-agent pipeline -> Status: ${res.order?.status?.toUpperCase()}`,
      });
      onRefresh();
    } catch (err) {
      setFormMsg({ type: 'err', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReplan(orderId) {
    setReplanningId(orderId);
    setFormMsg(null);
    try {
      const res = await apiFetch(`/orders/${orderId}/replan`, {
        method: 'POST',
        body: JSON.stringify({ mode: 'alternate' }),
      });
      const prevTxt = res.previousPlan
        ? `${res.previousPlan.vendorName} (${formatINR(res.previousPlan.totalCost)})`
        : 'Previous plan';
      const nextTxt = res.passport?.selectedSummary || res.order?.status;
      setFormMsg({
        type: 'ok',
        replanOrderId: orderId,
        text: `Replanned ${orderId} only: ${prevTxt} -> ${nextTxt}`,
      });
      onReplanSuccess?.(orderId);
      onRefresh();
    } catch (err) {
      setFormMsg({ type: 'err', text: err.message });
    } finally {
      setReplanningId(null);
    }
  }

  const delayedCount = orders.filter((o) => o.status === 'delayed').length;
  const activeCount = orders.filter((o) => o.status !== 'completed' && o.status !== 'rejected').length;

  return (
    <div style={{ display: 'grid', gap: '1.1rem' }}>
      <PageVisualBanner
        badge="ORDER PIPELINE"
        title="Customer Orders & Exporters"
        highlight={`${orders.length} Tracked`}
        subtitle="Enter any customer/exporter company, Indian destination city, and transporter manually to launch the automated pipeline."
        variant="flow"
        stats={[
          { label: 'Active', value: activeCount },
          { label: 'Exporters', value: exporters.length },
          { label: 'Delayed', value: delayedCount, color: '#d92652' },
        ]}
      />

      <div className="orders-layout">
        {/* Manual Order Intake */}
        <section className="panel" aria-labelledby="order-intake-title">
          <h2 id="order-intake-title" style={{ fontSize: '1.05rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <PlusCircle size={18} /> NEW ORDER (MANUAL ENTRY)
          </h2>

          {!canCreate ? (
            <div className="panel-alt mono" style={{ fontSize: '0.78rem', color: 'var(--accent-danger)', display: 'flex', gap: 6 }}>
              <Lock size={15} /> Role "{user?.role}" cannot submit orders.
            </div>
          ) : (
            <form onSubmit={handleCreateOrder} className="form-grid">
              <div className="field">
                <label htmlFor="ord-customer">Company / Exporter Name *</label>
                <input
                  id="ord-customer"
                  type="text"
                  list="exporters-company-list"
                  value={customer}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomer(val);
                    const match = exporters.find((ex) => ex.companyName.toLowerCase() === val.trim().toLowerCase());
                    if (match?.city) setDeliveryLocation(match.city);
                  }}
                  placeholder="Type any company name manually"
                  required
                />
                <datalist id="exporters-company-list">
                  {exporters.map((ex) => (
                    <option key={ex.exporterId} value={ex.companyName} />
                  ))}
                </datalist>
              </div>

              <div className="field">
                <label htmlFor="ord-product">Product *</label>
                <select id="ord-product" value={productId} onChange={(e) => setProductId(e.target.value)} required>
                  {products.map((p) => (
                    <option key={p.productId} value={p.productId}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="ord-qty">Quantity *</label>
                  <input
                    id="ord-qty"
                    type="number"
                    min="1"
                    step="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="ord-due">Due Date *</label>
                  <input
                    id="ord-due"
                    type="date"
                    min={minFutureDate}
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="ord-loc">Delivery City (Manual) *</label>
                  <input
                    id="ord-loc"
                    type="text"
                    list="orders-india-cities"
                    value={deliveryLocation}
                    onChange={(e) => setDeliveryLocation(e.target.value)}
                    placeholder="e.g., Madurai, Trichy"
                    required
                  />
                  <datalist id="orders-india-cities">
                    {INDIA_CITY_SUGGESTIONS.map((city) => (
                      <option key={city} value={city} />
                    ))}
                  </datalist>
                </div>

                <div className="field">
                  <label htmlFor="ord-prio">Priority</label>
                  <select id="ord-prio" value={priority} onChange={(e) => setPriority(e.target.value)}>
                    <option value="standard">Standard</option>
                    <option value="urgent">Urgent</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="ord-trans">Transporter (Manual Entry)</label>
                <input
                  id="ord-trans"
                  type="text"
                  list="orders-transporters-list"
                  value={transporterName}
                  onChange={(e) => setTransporterName(e.target.value)}
                  placeholder="Optional: e.g., Kovai Freight Movers"
                />
                <datalist id="orders-transporters-list">
                  {transporterOptions.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>

              <div className="field">
                <label htmlFor="ord-notes">Operational Notes</label>
                <textarea id="ord-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional delivery constraints" />
              </div>

              {formMsg && (
                <div role="status" className={formMsg.type === 'err' ? 'error-msg' : 'mono'} style={{ fontSize: '0.8rem', fontWeight: 700, color: formMsg.type === 'err' ? 'var(--accent-danger)' : 'var(--accent-success)', display: 'grid', gap: '0.4rem' }}>
                  <span>{formMsg.text}</span>
                  {formMsg.replanOrderId && (
                    <button type="button" className="btn btn-lemon" style={{ width: 'fit-content', minHeight: 30, fontSize: '0.74rem' }} onClick={() => onInspectOrder(formMsg.replanOrderId)}>
                      Compare Previous vs New Plan <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              )}

              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Running 6-Agent Pipeline...' : 'Launch Autonomous Order Pipeline'}
              </button>
            </form>
          )}
        </section>

        {/* Right Column: Orders Matrix + Registered Exporters */}
        <div style={{ display: 'grid', gap: '1.1rem' }}>
          <section className="panel" aria-labelledby="orders-table-title">
            <h2 id="orders-table-title" style={{ fontSize: '1.05rem', marginBottom: '0.75rem' }}>
              ENTERPRISE ORDER PIPELINE ({orders.length})
            </h2>

            {formMsg?.replanOrderId && (
              <div role="status" className="panel-alt mono" style={{ marginBottom: '0.75rem', fontSize: '0.78rem', fontWeight: 700, borderLeft: '4px solid #fff21a', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span>{formMsg.text}</span>
                <button type="button" className="btn btn-lemon" style={{ minHeight: 30, fontSize: '0.74rem' }} onClick={() => onInspectOrder(formMsg.replanOrderId)}>
                  Compare Previous vs New Plan <ArrowRight size={13} />
                </button>
              </div>
            )}

            <div tabIndex={0} role="region" aria-labelledby="orders-table-title" className="table-wrapper">
              <table style={{ fontSize: '0.8rem' }}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Company, Product & Route</th>
                    <th>Status & Due</th>
                    <th>Risk</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.orderId}>
                      <th scope="row" style={{ whiteSpace: 'nowrap' }}>{o.orderId}</th>
                      <td data-label="Company & Product">
                        <strong>{o.customer}</strong>
                        <div style={{ fontSize: '0.76rem', color: 'var(--fg-secondary)' }}>
                          {o.productName} <span className="mono">× {o.quantity}</span> · <strong>{o.deliveryLocation || 'Bengaluru'}</strong>
                          {o.transporterName && (
                            <span className="mono" style={{ marginLeft: 6, color: '#5b21b6' }}>
                              · <Truck size={11} style={{ verticalAlign: 'middle' }} /> {o.transporterName}
                            </span>
                          )}
                          {(() => {
                            const activeRec = o.recommendations?.find((r) => r.status !== 'superseded') || o.recommendations?.[0];
                            return activeRec ? (
                              <span className="mono" style={{ marginLeft: 6, color: 'var(--fg-muted)' }}>
                                ({formatINR(activeRec.totalValue)})
                              </span>
                            ) : null;
                          })()}
                        </div>
                        {o.blockingConstraint && (
                          <div className="error-msg mono" style={{ fontSize: '0.68rem', marginTop: 2 }}>
                            <AlertTriangle size={11} /> {o.blockingConstraint}
                          </div>
                        )}
                      </td>
                      <td data-label="Status & Due">
                        <span
                          className={`badge ${
                            o.status === 'delayed' || o.status === 'rejected'
                              ? 'badge-high'
                              : o.status === 'awaiting_approval'
                              ? 'badge-warning'
                              : 'badge-low'
                          }`}
                        >
                          {o.status.replace('_', ' ')}
                        </span>
                        <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)', marginTop: 3 }}>
                          Due {new Date(o.dueDate).toLocaleDateString('en-IN')}
                        </div>
                      </td>
                      <td data-label="Risk" className="mono">
                        <strong>{o.riskScore}/100</strong>
                      </td>
                      <td data-label="Actions">
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-dark" style={{ minHeight: 28, padding: '0.2rem 0.5rem', fontSize: '0.72rem' }} onClick={() => onInspectOrder(o.orderId)}>
                            Passport <ArrowRight size={11} />
                          </button>
                          {canCreate && (
                            <button type="button" className="btn" style={{ minHeight: 28, padding: '0.2rem 0.5rem', fontSize: '0.72rem' }} disabled={replanningId === o.orderId} onClick={() => handleReplan(o.orderId)}>
                              <RefreshCw size={11} className={replanningId === o.orderId ? 'spin' : ''} /> {replanningId === o.orderId ? 'Replanning...' : 'Replan'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel" aria-labelledby="exporters-reg-title">
            <h2 id="exporters-reg-title" style={{ fontSize: '1.02rem', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Building2 size={17} color="#a66bff" /> REGISTERED EXPORTERS & COMPANIES ({exporters.length})
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0.65rem' }}>
              {exporters.map((ex) => (
                <div key={ex.exporterId} className="panel-flat">
                  <div style={{ fontWeight: 700, fontSize: '0.85rem' }}>{ex.companyName}</div>
                  <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)', marginTop: 2 }}>
                    {ex.city}, {ex.country || 'India'} {ex.gstNumber ? `· ${ex.gstNumber}` : ''}
                  </div>
                  {ex.contactPerson && (
                    <div style={{ fontSize: '0.74rem', marginTop: 4 }}>Contact: {ex.contactPerson}</div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
