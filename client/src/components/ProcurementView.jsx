import React, { useEffect, useState } from 'react';
import { UserPlus, FilePlus2, Lock, CheckCircle2, Store, MapPin } from 'lucide-react';
import { apiFetch, formatINR, hasPerm } from '../api.js';
import PageVisualBanner from './PageVisualBanner.jsx';

export default function ProcurementView({ vendorsData, materials = [], user, onRefresh }) {
  const vendors = vendorsData?.vendors || [];
  const [msg, setMsg] = useState('');

  // User-entry form: Add Supplier
  const [vName, setVName] = useState('');
  const [vLocation, setVLocation] = useState('');
  const [vRel, setVRel] = useState('0.93');
  const [vQual, setVQual] = useState('0.92');
  const [vDist, setVDist] = useState('140');
  const [vMat, setVMat] = useState(materials[0]?.materialId || 'MAT-SCREW');
  const [vPrice, setVPrice] = useState('56');
  const [vMoq, setVMoq] = useState('250');
  const [vLead, setVLead] = useState('2');
  const [vCap, setVCap] = useState('4000');

  // User-entry form: Add/Update Quotation (manual company or pick known)
  const [qVendorName, setQVendorName] = useState(vendors[0]?.name || '');
  const [qMat, setQMat] = useState(materials[0]?.materialId || 'MAT-SCREW');
  const [qPrice, setQPrice] = useState('54');
  const [qMoq, setQMoq] = useState('300');
  const [qLead, setQLead] = useState('3');
  const [qCap, setQCap] = useState('3500');

  useEffect(() => {
    if (!qVendorName && vendors[0]) setQVendorName(vendors[0].name);
    if (!vMat && materials[0]) setVMat(materials[0].materialId);
    if (!qMat && materials[0]) setQMat(materials[0].materialId);
  }, [vendors.length, materials.length]);

  const canEditVendors = hasPerm(user, 'vendors:write');

  async function addVendor(e) {
    e.preventDefault();
    setMsg('');
    try {
      await apiFetch('/vendors', {
        method: 'POST',
        body: JSON.stringify({
          name: vName,
          location: vLocation,
          reliability: Number(vRel),
          quality: Number(vQual),
          distanceKm: Number(vDist),
          materialId: vMat,
          unitPrice: Number(vPrice),
          moq: Number(vMoq),
          leadTimeDays: Number(vLead),
          capacity: Number(vCap),
        }),
      });
      setVName('');
      setVLocation('');
      setMsg('Registered new supplier & initial material quotation into live database.');
      onRefresh();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function addQuotation(e) {
    e.preventDefault();
    setMsg('');
    try {
      const matched = vendors.find((v) => v.name.toLowerCase() === qVendorName.trim().toLowerCase());
      await apiFetch('/quotations', {
        method: 'POST',
        body: JSON.stringify({
          vendorId: matched?.vendorId || '',
          vendorName: qVendorName.trim(),
          materialId: qMat,
          unitPrice: Number(qPrice),
          moq: Number(qMoq),
          leadTimeDays: Number(qLead),
          capacity: Number(qCap),
        }),
      });
      setMsg('Saved supplier quotation. Next order or replan will evaluate it immediately.');
      onRefresh();
    } catch (err) {
      setMsg(err.message);
    }
  }

  const totalQuotes = vendors.reduce((sum, v) => sum + (v.quotations?.length || 0), 0);

  return (
    <div style={{ display: 'grid', gap: '1.1rem' }}>
      <PageVisualBanner
        badge="SUPPLIER NETWORK"
        title="Suppliers & Quotes"
        highlight={`${vendors.length} Active`}
        subtitle="Register new suppliers, update material pricing, and tune how the AI ranks cost vs speed vs reliability."
        variant="network"
        stats={[
          { label: 'Vendors', value: vendors.length },
          { label: 'Active Quotes', value: totalQuotes },
        ]}
      />
      {msg && (
        <div role="status" className="panel-alt mono" style={{ fontSize: '0.82rem', fontWeight: 700, borderLeftWidth: 5, borderLeftColor: 'var(--accent-primary)' }}>
          <CheckCircle2 size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
          {msg}
        </div>
      )}

      <div className="procurement-top-grid">
        {/* 1. User Entry: Register New Supplier + Quote */}
        <section className="panel" aria-labelledby="add-vendor-title">
          <h2 id="add-vendor-title" style={{ fontSize: '1.02rem', marginBottom: '0.7rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <UserPlus size={18} /> USER ENTRY: ADD SUPPLIER & QUOTE
          </h2>
          {!canEditVendors ? (
            <div className="panel-alt mono" style={{ fontSize: '0.76rem', color: 'var(--accent-danger)', display: 'flex', gap: 6 }}>
              <Lock size={14} /> RBAC: Procurement Officer or Admin role required to add suppliers.
            </div>
          ) : (
            <form onSubmit={addVendor} className="form-grid">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="v-name">Supplier Name *</label>
                  <input id="v-name" value={vName} onChange={(e) => setVName(e.target.value)} placeholder="e.g., Nova Fasteners" required />
                </div>
                <div className="field">
                  <label htmlFor="v-loc">City / Hub *</label>
                  <input id="v-loc" list="india-cities-list" value={vLocation} onChange={(e) => setVLocation(e.target.value)} placeholder="e.g., Madurai" required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="v-rel">Reliability (0.1–1)</label>
                  <input id="v-rel" type="number" step="0.01" min="0.1" max="1" value={vRel} onChange={(e) => setVRel(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="v-qual">Quality (0.1–1)</label>
                  <input id="v-qual" type="number" step="0.01" min="0.1" max="1" value={vQual} onChange={(e) => setVQual(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="v-dist">Distance (km)</label>
                  <input id="v-dist" type="number" min="1" value={vDist} onChange={(e) => setVDist(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="v-mat">Quoted Material</label>
                  <select id="v-mat" value={vMat} onChange={(e) => setVMat(e.target.value)}>
                    {materials.map((m) => (
                      <option key={m.materialId} value={m.materialId}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="v-price">Unit Price (₹)</label>
                  <input id="v-price" type="number" min="1" step="0.01" value={vPrice} onChange={(e) => setVPrice(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="v-moq">MOQ</label>
                  <input id="v-moq" type="number" min="1" value={vMoq} onChange={(e) => setVMoq(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="v-lead">Lead (Days)</label>
                  <input id="v-lead" type="number" min="1" value={vLead} onChange={(e) => setVLead(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="v-cap">Capacity</label>
                  <input id="v-cap" type="number" min="1" value={vCap} onChange={(e) => setVCap(e.target.value)} required />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Register Supplier & Quote</button>
            </form>
          )}
        </section>

        {/* 2. User Entry: Add/Update Quotation for Existing Vendor */}
        <section className="panel" aria-labelledby="add-quote-title">
          <h2 id="add-quote-title" style={{ fontSize: '1.02rem', marginBottom: '0.7rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <FilePlus2 size={18} /> USER ENTRY: ADD / UPDATE QUOTATION
          </h2>
          {!canEditVendors ? (
            <div className="panel-alt mono" style={{ fontSize: '0.76rem', color: 'var(--accent-danger)', display: 'flex', gap: 6 }}>
              <Lock size={14} /> RBAC: Procurement Officer or Admin role required.
            </div>
          ) : (
            <form onSubmit={addQuotation} className="form-grid">
              <div className="field">
                <label htmlFor="q-vendor">Supplier / Company (Manual Entry) *</label>
                <input
                  id="q-vendor"
                  list="proc-vendors-list"
                  value={qVendorName}
                  onChange={(e) => setQVendorName(e.target.value)}
                  placeholder="Type any supplier company manually"
                  required
                />
                <datalist id="proc-vendors-list">
                  {vendors.map((v) => (
                    <option key={v.vendorId} value={v.name} />
                  ))}
                </datalist>
              </div>
              <div className="field">
                <label htmlFor="q-mat">Material</label>
                <select id="q-mat" value={qMat} onChange={(e) => setQMat(e.target.value)}>
                  {materials.map((m) => (
                    <option key={m.materialId} value={m.materialId}>{m.name}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="q-price">Unit Price (₹)</label>
                  <input id="q-price" type="number" min="1" step="0.01" value={qPrice} onChange={(e) => setQPrice(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="q-moq">MOQ</label>
                  <input id="q-moq" type="number" min="1" value={qMoq} onChange={(e) => setQMoq(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="q-lead">Lead Time (Days)</label>
                  <input id="q-lead" type="number" min="1" value={qLead} onChange={(e) => setQLead(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="q-cap">Max Capacity</label>
                  <input id="q-cap" type="number" min="1" value={qCap} onChange={(e) => setQCap(e.target.value)} required />
                </div>
              </div>
              <button type="submit" className="btn btn-dark">Save Material Quotation</button>
            </form>
          )}
        </section>
      </div>

      {/* Visual Supplier Storefront Cards */}
      <section className="panel" aria-labelledby="store-cards-title">
        <h2 id="store-cards-title" style={{ fontSize: '1.05rem', marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: 7 }}>
          <Store size={18} color="#a66bff" /> SUPPLIER STOREFRONTS ({vendors.length})
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))', gap: '0.85rem' }}>
          {vendors.map((v) => {
            const relPct = Math.round((v.reliability || 0) * 100);
            const qualPct = Math.round((v.quality || 0) * 100);
            return (
              <div key={v.vendorId} className="panel-flat" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.86rem' }}>
                    <span style={{ width: 28, height: 28, borderRadius: 8, background: '#171717', color: '#fff21a', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Store size={14} />
                    </span>
                    {v.name}
                  </span>
                  {v.isPreferred && <span className="badge badge-low" style={{ fontSize: '0.58rem' }}>PREFERRED</span>}
                </div>

                <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <MapPin size={11} /> {v.location} · {v.distanceKm} km
                </div>

                <div style={{ display: 'grid', gap: '0.28rem', fontSize: '0.72rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Reliability</span>
                    <strong className="mono">{relPct}%</strong>
                  </div>
                  <div style={{ height: 5, borderRadius: 999, background: '#e8e3f5', overflow: 'hidden' }}>
                    <div style={{ width: `${relPct}%`, height: '100%', background: '#a66bff' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                    <span>Quality</span>
                    <strong className="mono">{qualPct}%</strong>
                  </div>
                  <div style={{ height: 5, borderRadius: 999, background: '#e8e3f5', overflow: 'hidden' }}>
                    <div style={{ width: `${qualPct}%`, height: '100%', background: '#171717' }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Vendor & Quotation Directory */}
      <section className="panel" aria-labelledby="vendor-dir-title">
        <h2 id="vendor-dir-title" style={{ fontSize: '1.05rem', marginBottom: '0.7rem' }}>
          LIVE SUPPLIER & QUOTATION REGISTRY ({vendors.length} VENDORS)
        </h2>
        <div tabIndex={0} role="region" aria-labelledby="vendor-dir-title" className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Vendor</th>
                <th>Location & Dist</th>
                <th>Reliability / Quality</th>
                <th>Active Material Quotations</th>
                <th>Delay Flag</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => (
                <tr key={v.vendorId}>
                  <th scope="row">
                    {v.name}
                    <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--fg-muted)' }}>{v.vendorId}</div>
                  </th>
                  <td data-label="Location" className="mono">{v.location} ({v.distanceKm} km)</td>
                  <td data-label="Scores" className="mono">
                    Rel {Math.round(v.reliability * 100)}% · Qual {Math.round(v.quality * 100)}%
                  </td>
                  <td data-label="Quotations">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {(v.quotations || []).map((q) => (
                        <span key={q.quoteId} className={`badge ${q.isMissingQuote ? 'badge-error' : ''}`} style={{ background: q.isMissingQuote ? undefined : 'var(--bg-surface-alt)', color: q.isMissingQuote ? undefined : 'var(--fg-primary)' }}>
                          {q.isMissingQuote ? `${q.materialName}: NO QUOTE` : `${q.materialId}: ${formatINR(q.unitPrice)} (${q.leadTimeDays}d, cap ${q.capacity})`}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td data-label="Delay">
                    {v.injectedDelayDays > 0 ? (
                      <span className="badge badge-high">+{v.injectedDelayDays}d DELAY</span>
                    ) : (
                      <span className="badge badge-low">ON SCHEDULE</span>
                    )}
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
