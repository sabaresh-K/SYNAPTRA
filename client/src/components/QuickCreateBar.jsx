import React, { useEffect, useRef, useState } from 'react';
import { Building2, CheckCircle2, Plus, Store, Truck, UserPlus, X } from 'lucide-react';
import { apiFetch, hasPerm, ROLE_LABELS } from '../api.js';

export const INDIA_CITY_SUGGESTIONS = [
  'Chennai',
  'Coimbatore',
  'Madurai',
  'Hosur',
  'Tiruchirappalli',
  'Salem',
  'Tiruppur',
  'Erode',
  'Vellore',
  'Thoothukudi',
  'Thanjavur',
  'Tirunelveli',
  'Dindigul',
  'Karur',
  'Bengaluru',
  'Hyderabad',
  'Kochi',
  'Pune',
  'Mumbai',
  'Delhi',
];

export default function QuickCreateBar({
  user,
  usersList = [],
  exporters = [],
  vendors = [],
  vehicles = [],
  materials = [],
  onRefresh,
}) {
  const dialogRef = useRef(null);
  const [modalType, setModalType] = useState(null); // 'user' | 'exporter' | 'supplier' | 'vehicle'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Create User state
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPass, setUPass] = useState('');
  const [uRole, setURole] = useState('operations');

  // Create Exporter state
  const [eCompany, setECompany] = useState('');
  const [eCity, setECity] = useState('Chennai');
  const [eContact, setEContact] = useState('');
  const [eGst, setEGst] = useState('');
  const [eEmail, setEEmail] = useState('');

  // Create Supplier state
  const [sName, setSName] = useState('');
  const [sCity, setSCity] = useState('Coimbatore');
  const [sDist, setSDist] = useState('160');
  const [sRel, setSRel] = useState('0.94');
  const [sQual, setSQual] = useState('0.92');
  const [sMat, setSMat] = useState(materials[0]?.name || 'M8 Titanium Fastener Screws');
  const [sPrice, setSPrice] = useState('54');
  const [sMoq, setSMoq] = useState('250');
  const [sLead, setSLead] = useState('2');
  const [sCap, setSCap] = useState('4500');

  // Create Vehicle / Transporter state
  const [vTransporter, setVTransporter] = useState('');
  const [vName, setVName] = useState('');
  const [vType, setVType] = useState('Heavy Truck');
  const [vPlate, setVPlate] = useState('');
  const [vHub, setVHub] = useState('Chennai');
  const [vCap, setVCap] = useState('6000');
  const [vCost, setVCost] = useState('32');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => setModalType(null);
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  function openModal(type) {
    setError('');
    setModalType(type);
    dialogRef.current?.showModal();
  }

  function closeModal() {
    dialogRef.current?.close();
    setModalType(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (modalType === 'user') {
        const res = await apiFetch('/users', {
          method: 'POST',
          body: JSON.stringify({ name: uName, email: uEmail, password: uPass, role: uRole }),
        });
        setToast(`Created user ${res.name} (${ROLE_LABELS[res.role] || res.role}).`);
        setUName('');
        setUEmail('');
        setUPass('');
      } else if (modalType === 'exporter') {
        const res = await apiFetch('/exporters', {
          method: 'POST',
          body: JSON.stringify({
            companyName: eCompany,
            city: eCity,
            contactPerson: eContact,
            gstNumber: eGst,
            email: eEmail,
          }),
        });
        setToast(`Created exporter ${res.companyName} (${res.city}).`);
        setECompany('');
        setEContact('');
        setEGst('');
        setEEmail('');
      } else if (modalType === 'supplier') {
        const matchedMat = materials.find((m) => m.name.toLowerCase() === sMat.trim().toLowerCase());
        const res = await apiFetch('/vendors', {
          method: 'POST',
          body: JSON.stringify({
            name: sName,
            location: sCity,
            distanceKm: Number(sDist),
            reliability: Number(sRel),
            quality: Number(sQual),
            materialId: matchedMat?.materialId,
            materialName: matchedMat ? undefined : sMat,
            unitPrice: Number(sPrice),
            moq: Number(sMoq),
            leadTimeDays: Number(sLead),
            capacity: Number(sCap),
          }),
        });
        setToast(`Created supplier ${res.name} (${res.location}).`);
        setSName('');
      } else if (modalType === 'vehicle') {
        const res = await apiFetch('/vehicles', {
          method: 'POST',
          body: JSON.stringify({
            transporterName: vTransporter,
            name: vName,
            type: vType,
            plateNumber: vPlate,
            baseLocation: vHub,
            capacityUnits: Number(vCap),
            costPerKm: Number(vCost),
          }),
        });
        setToast(`Created vehicle ${res.name} (${res.transporterName}).`);
        setVTransporter('');
        setVName('');
        setVPlate('');
      }
      closeModal();
      onRefresh?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const canUser = hasPerm(user, 'users:write');
  const canExporter = hasPerm(user, 'exporters:write');
  const canSupplier = hasPerm(user, 'vendors:write');
  const canVehicle = hasPerm(user, 'vehicles:write');

  const titles = {
    user: 'Create New User Account',
    exporter: 'Create New Exporter / Company',
    supplier: 'Create New Supplier & Quote',
    vehicle: 'Create New Vehicle & Transporter',
  };

  return (
    <div style={{ marginBottom: '1.15rem' }}>
      <div
        className="panel"
        style={{
          padding: '0.68rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.6rem',
          background: 'rgba(255, 255, 255, 0.94)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span className="badge badge-info">QUICK CREATE</span>
          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--fg-muted)' }}>
            Users {usersList.length} · Exporters {exporters.length} · Suppliers {vendors.length} · Fleet {vehicles.length}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
          {canUser && (
            <button type="button" className="btn" style={{ minHeight: 33, padding: '0.32rem 0.72rem', fontSize: '0.76rem' }} onClick={() => openModal('user')}>
              <UserPlus size={14} /> <Plus size={12} /> Create User
            </button>
          )}
          {canExporter && (
            <button type="button" className="btn btn-lemon" style={{ minHeight: 33, padding: '0.32rem 0.72rem', fontSize: '0.76rem' }} onClick={() => openModal('exporter')}>
              <Building2 size={14} /> <Plus size={12} /> Create Exporter
            </button>
          )}
          {canSupplier && (
            <button type="button" className="btn" style={{ minHeight: 33, padding: '0.32rem 0.72rem', fontSize: '0.76rem' }} onClick={() => openModal('supplier')}>
              <Store size={14} /> <Plus size={12} /> Create Supplier
            </button>
          )}
          {canVehicle && (
            <button type="button" className="btn btn-dark" style={{ minHeight: 33, padding: '0.32rem 0.72rem', fontSize: '0.76rem' }} onClick={() => openModal('vehicle')}>
              <Truck size={14} /> <Plus size={12} /> Create Vehicle
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="panel-alt mono"
          style={{
            marginTop: '0.55rem',
            padding: '0.55rem 0.9rem',
            fontSize: '0.78rem',
            fontWeight: 700,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderLeft: '4px solid #fff21a',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <CheckCircle2 size={14} /> {toast}
          </span>
          <button type="button" className="btn" style={{ minHeight: 24, padding: '0 0.4rem', fontSize: '0.7rem' }} onClick={() => setToast('')}>
            <X size={12} />
          </button>
        </div>
      )}

      {/* Shared India City Suggestions */}
      <datalist id="india-cities-list">
        {INDIA_CITY_SUGGESTIONS.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <dialog ref={dialogRef} aria-labelledby="quick-create-title">
        <div style={{ background: '#171717', color: '#ffffff', padding: '0.9rem 1.15rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 id="quick-create-title" style={{ fontSize: '1.02rem', color: '#fff21a' }}>
            {titles[modalType] || 'Create Record'}
          </h2>
          <button type="button" className="btn" style={{ minHeight: 30, padding: '0.2rem 0.55rem' }} onClick={closeModal}>
            <X size={14} /> Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-grid" style={{ padding: '1.15rem' }}>
          {modalType === 'user' && (
            <>
              <div className="field">
                <label htmlFor="qc-u-name">Full Name *</label>
                <input id="qc-u-name" value={uName} onChange={(e) => setUName(e.target.value)} placeholder="e.g., Karthik Raja" required autoFocus />
              </div>
              <div className="field">
                <label htmlFor="qc-u-email">Email Address *</label>
                <input id="qc-u-email" type="email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} placeholder="user@company.in" required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="qc-u-pass">Password (min 6) *</label>
                  <input id="qc-u-pass" type="password" minLength={6} value={uPass} onChange={(e) => setUPass(e.target.value)} placeholder="At least 6 chars" required />
                </div>
                <div className="field">
                  <label htmlFor="qc-u-role">Role *</label>
                  <select id="qc-u-role" value={uRole} onChange={(e) => setURole(e.target.value)}>
                    {Object.entries(ROLE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>{lbl}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {modalType === 'exporter' && (
            <>
              <div className="field">
                <label htmlFor="qc-e-comp">Exporter / Company Name *</label>
                <input id="qc-e-comp" value={eCompany} onChange={(e) => setECompany(e.target.value)} placeholder="e.g., Kaveri Global Exports Pvt Ltd" required autoFocus />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="qc-e-city">City / Port (Tamil Nadu / India) *</label>
                  <input id="qc-e-city" list="india-cities-list" value={eCity} onChange={(e) => setECity(e.target.value)} placeholder="e.g., Thoothukudi" required />
                </div>
                <div className="field">
                  <label htmlFor="qc-e-contact">Contact Person</label>
                  <input id="qc-e-contact" value={eContact} onChange={(e) => setEContact(e.target.value)} placeholder="e.g., Selvamani R" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="qc-e-gst">GST / IEC Code</label>
                  <input id="qc-e-gst" value={eGst} onChange={(e) => setEGst(e.target.value)} placeholder="33AABCK..." />
                </div>
                <div className="field">
                  <label htmlFor="qc-e-email">Company Email</label>
                  <input id="qc-e-email" type="email" value={eEmail} onChange={(e) => setEEmail(e.target.value)} placeholder="exports@company.in" />
                </div>
              </div>
            </>
          )}

          {modalType === 'supplier' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="qc-s-name">Supplier Company Name *</label>
                  <input id="qc-s-name" value={sName} onChange={(e) => setSName(e.target.value)} placeholder="e.g., Salem Alloy Works" required autoFocus />
                </div>
                <div className="field">
                  <label htmlFor="qc-s-city">City / Hub *</label>
                  <input id="qc-s-city" list="india-cities-list" value={sCity} onChange={(e) => setSCity(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="qc-s-dist">Distance (km)</label>
                  <input id="qc-s-dist" type="number" min="1" value={sDist} onChange={(e) => setSDist(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="qc-s-rel">Reliability</label>
                  <input id="qc-s-rel" type="number" min="0.1" max="1" step="0.01" value={sRel} onChange={(e) => setSRel(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="qc-s-qual">Quality</label>
                  <input id="qc-s-qual" type="number" min="0.1" max="1" step="0.01" value={sQual} onChange={(e) => setSQual(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="qc-s-mat">Material (select or type new) *</label>
                  <input id="qc-s-mat" list="qc-materials-list" value={sMat} onChange={(e) => setSMat(e.target.value)} required />
                  <datalist id="qc-materials-list">
                    {materials.map((m) => (
                      <option key={m.materialId} value={m.name} />
                    ))}
                  </datalist>
                </div>
                <div className="field">
                  <label htmlFor="qc-s-price">Unit Price (₹)</label>
                  <input id="qc-s-price" type="number" min="1" step="0.01" value={sPrice} onChange={(e) => setSPrice(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="qc-s-moq">MOQ</label>
                  <input id="qc-s-moq" type="number" min="1" value={sMoq} onChange={(e) => setSMoq(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="qc-s-lead">Lead (Days)</label>
                  <input id="qc-s-lead" type="number" min="1" value={sLead} onChange={(e) => setSLead(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="qc-s-cap">Max Capacity</label>
                  <input id="qc-s-cap" type="number" min="1" value={sCap} onChange={(e) => setSCap(e.target.value)} required />
                </div>
              </div>
            </>
          )}

          {modalType === 'vehicle' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="qc-v-trans">Transporter Company *</label>
                  <input id="qc-v-trans" value={vTransporter} onChange={(e) => setVTransporter(e.target.value)} placeholder="e.g., TN Express Carriers" required autoFocus />
                </div>
                <div className="field">
                  <label htmlFor="qc-v-name">Vehicle Name *</label>
                  <input id="qc-v-name" value={vName} onChange={(e) => setVName(e.target.value)} placeholder="e.g., Ashok Leyland Trailer #09" required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="qc-v-type">Vehicle Type</label>
                  <input id="qc-v-type" list="qc-veh-types" value={vType} onChange={(e) => setVType(e.target.value)} required />
                  <datalist id="qc-veh-types">
                    <option value="Heavy Truck" />
                    <option value="Medium Truck" />
                    <option value="Container Trailer" />
                    <option value="Sprinter Van" />
                  </datalist>
                </div>
                <div className="field">
                  <label htmlFor="qc-v-plate">Reg / Plate No</label>
                  <input id="qc-v-plate" value={vPlate} onChange={(e) => setVPlate(e.target.value)} placeholder="TN-01-XX-1234" />
                </div>
                <div className="field">
                  <label htmlFor="qc-v-hub">Base Hub *</label>
                  <input id="qc-v-hub" list="india-cities-list" value={vHub} onChange={(e) => setVHub(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                <div className="field">
                  <label htmlFor="qc-v-cap">Capacity (Units) *</label>
                  <input id="qc-v-cap" type="number" min="100" value={vCap} onChange={(e) => setVCap(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="qc-v-cost">Cost / km (₹) *</label>
                  <input id="qc-v-cost" type="number" min="1" value={vCost} onChange={(e) => setVCost(e.target.value)} required />
                </div>
              </div>
            </>
          )}

          {error && <div className="error-msg" role="alert">{error}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.25rem' }}>
            <button type="button" className="btn" onClick={closeModal}>Cancel</button>
            <button type="submit" className="btn btn-lemon" disabled={busy}>
              {busy ? 'Saving...' : 'Save to Database'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
