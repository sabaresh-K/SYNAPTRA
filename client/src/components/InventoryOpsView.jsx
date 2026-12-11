import React, { useEffect, useState } from 'react';
import { PackagePlus, Truck, TrendingUp, Lock, CheckCircle2, AlertTriangle, Warehouse } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch, formatINR, hasPerm } from '../api.js';
import PageVisualBanner from './PageVisualBanner.jsx';
import RouteMapPanel from './RouteMapPanel.jsx';

export default function InventoryOpsView({ inventory = [], products = [], orders = [], vehiclesData, tasks = [], user, onRefresh }) {
  const vehicles = vehiclesData?.vehicles || [];
  const deliveries = vehiclesData?.deliveries || [];
  const [selectedProd, setSelectedProd] = useState(products[0]?.productId || 'PROD-CHAIR');
  const [forecast, setForecast] = useState(null);
  const [msg, setMsg] = useState('');

  // User entry: Add Material
  const [matName, setMatName] = useState('');
  const [matUnit, setMatUnit] = useState('pcs');
  const [matStock, setMatStock] = useState('500');
  const [matReorder, setMatReorder] = useState('200');
  const [matCost, setMatCost] = useState('120');

  // User entry: Add Vehicle & Transporter
  const [vehTransporter, setVehTransporter] = useState('');
  const [vehName, setVehName] = useState('');
  const [vehHub, setVehHub] = useState('Chennai');
  const [vehPlate, setVehPlate] = useState('');
  const [vehCap, setVehCap] = useState('6000');
  const [vehCost, setVehCost] = useState('35');

  const canWriteInv = hasPerm(user, 'inventory:write');
  const canWriteVeh = hasPerm(user, 'vehicles:write');

  useEffect(() => {
    if (!selectedProd) return;
    apiFetch(`/forecasts/${selectedProd}`).then(setForecast).catch(console.error);
  }, [selectedProd]);

  async function addMaterial(e) {
    e.preventDefault();
    setMsg('');
    try {
      await apiFetch('/materials', {
        method: 'POST',
        body: JSON.stringify({
          name: matName,
          unit: matUnit,
          onHand: Number(matStock),
          reorderPoint: Number(matReorder),
          safetyStock: Math.round(Number(matReorder) * 0.5),
          standardCost: Number(matCost),
        }),
      });
      setMatName('');
      setMsg('Added new raw material & warehouse stock row.');
      onRefresh();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function restockMaterial(materialId, currentOnHand) {
    try {
      await apiFetch(`/inventory/${materialId}`, {
        method: 'PATCH',
        body: JSON.stringify({ onHand: currentOnHand + 500 }),
      });
      setMsg(`Added +500 stock units to ${materialId}.`);
      onRefresh();
    } catch (err) {
      setMsg(err.message);
    }
  }

  async function addVehicle(e) {
    e.preventDefault();
    setMsg('');
    try {
      await apiFetch('/vehicles', {
        method: 'POST',
        body: JSON.stringify({
          transporterName: vehTransporter.trim() || 'Independent Transporter',
          name: vehName,
          baseLocation: vehHub.trim() || 'Chennai',
          plateNumber: vehPlate.trim(),
          capacityUnits: Number(vehCap),
          costPerKm: Number(vehCost),
        }),
      });
      setVehTransporter('');
      setVehName('');
      setVehPlate('');
      setMsg('Registered new transporter & fleet vehicle into Transport optimizer pool.');
      onRefresh();
    } catch (err) {
      setMsg(err.message);
    }
  }

  const lowStockCount = inventory.filter((m) => m.belowReorder).length;
  const readyVehicles = vehicles.filter((v) => v.available).length;

  // Group inventory by warehouse bay for visual capacity boxes
  const warehouseGroups = Object.values(
    inventory.reduce((acc, item) => {
      const bay = item.location || 'WH-A1';
      if (!acc[bay]) acc[bay] = { bay, items: [], totalAvailable: 0, totalCapacity: 0, lowCount: 0 };
      const binCap = Math.max(item.reorderPoint * 4, item.onHand, 1000);
      acc[bay].items.push(item);
      acc[bay].totalAvailable += item.available;
      acc[bay].totalCapacity += binCap;
      if (item.belowReorder) acc[bay].lowCount += 1;
      return acc;
    }, {})
  );

  return (
    <div style={{ display: 'grid', gap: '1.1rem' }}>
      <PageVisualBanner
        badge="WAREHOUSE & FLEET"
        title="Warehouse"
        highlight={`${warehouseGroups.length} Storage Bays`}
        subtitle="Visual warehouse bin fill levels, raw material reorder guardrails, demand forecast, and fleet capacity."
        variant="warehouse"
        stats={[
          { label: 'Materials', value: inventory.length },
          { label: 'Low Stock Bins', value: lowStockCount, color: '#d92652' },
          { label: 'Vehicles Ready', value: `${readyVehicles}/${vehicles.length}` },
        ]}
      />

      {/* Visual Warehouse Capacity Boxes & Fill Levels */}
      <section className="panel" aria-labelledby="wh-visual-title">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: '0.85rem' }}>
          <h2 id="wh-visual-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Warehouse size={18} color="#a66bff" /> WAREHOUSE CAPACITY & FILL LEVELS
          </h2>
          <div style={{ display: 'flex', gap: 8, fontSize: '0.72rem' }} className="mono">
            <span className="badge badge-info">Healthy Fill</span>
            <span className="badge badge-warning">Near Reorder</span>
            <span className="badge badge-high">Low Stock</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))', gap: '0.9rem' }}>
          {warehouseGroups.map((wh, idx) => {
            const fillPct = Math.min(100, Math.round((wh.totalAvailable / Math.max(1, wh.totalCapacity)) * 100));
            const fillColor = wh.lowCount > 0 ? '#d92652' : fillPct < 45 ? '#fff21a' : '#a66bff';
            const clipId = `barn-clip-${idx}`;
            const fillHeight = Math.max(8, Math.round((fillPct / 100) * 62));
            return (
              <div
                key={wh.bay}
                className="panel-flat"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem',
                  border: '1px solid rgba(166, 107, 255, 0.28)',
                  boxShadow: '0 6px 18px rgba(23, 23, 23, 0.06)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="mono" style={{ fontWeight: 800, fontSize: '0.86rem', color: '#171717' }}>
                    {wh.bay}
                  </span>
                  <span className={`badge ${wh.lowCount > 0 ? 'badge-high' : 'badge-low'}`} style={{ fontSize: '0.64rem' }}>
                    {fillPct}% FILLED
                  </span>
                </div>

                {/* Illustrated Warehouse / Barn Building SVG Cutaway Fill Visual */}
                <div aria-label={`${wh.bay} warehouse fill level ${fillPct}%`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <svg viewBox="0 0 180 112" style={{ width: '100%', maxWidth: 195, height: 108, display: 'block' }}>
                    <defs>
                      <clipPath id={clipId}>
                        <rect x="26" y="42" width="128" height="62" rx="4" />
                      </clipPath>
                    </defs>
                    {/* Gable Barn / Warehouse Roof */}
                    <polygon points="90,6 168,44 12,44" fill="#171717" stroke="#171717" strokeWidth="2" strokeLinejoin="round" />
                    <polygon points="90,14 150,42 30,42" fill="#a66bff" opacity="0.28" />
                    <rect x="78" y="21" width="24" height="10" rx="3" fill="#fff21a" />

                    {/* Warehouse Interior Background */}
                    <rect x="26" y="42" width="128" height="62" rx="4" fill="#ffffff" stroke="#171717" strokeWidth="2.5" />

                    {/* Dynamic Rising Stock Level inside the Barn */}
                    <g clipPath={`url(#${clipId})`}>
                      <rect
                        x="26"
                        y={104 - fillHeight}
                        width="128"
                        height={fillHeight}
                        fill={fillColor}
                        opacity="0.88"
                      />
                      {/* Cross-beam barn slats overlay */}
                      <line x1="26" y1="73" x2="154" y2="73" stroke="rgba(23,23,23,0.22)" strokeWidth="1.5" strokeDasharray="4 3" />
                      <line x1="90" y1="42" x2="90" y2="104" stroke="rgba(23,23,23,0.18)" strokeWidth="1.5" />
                    </g>

                    {/* Ground Sill */}
                    <rect x="16" y="103" width="148" height="5" rx="2.5" fill="#171717" />

                    {/* Crisp Label Pill over Barn */}
                    <rect x="42" y="59" width="96" height="22" rx="11" fill="#ffffff" stroke="#171717" strokeWidth="1.5" />
                    <text
                      x="90"
                      y="73.5"
                      textAnchor="middle"
                      fill="#171717"
                      fontSize="10"
                      fontWeight="800"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {wh.totalAvailable.toLocaleString('en-IN')} / {wh.totalCapacity.toLocaleString('en-IN')}
                    </text>
                  </svg>
                </div>

                {/* Materials inside this warehouse */}
                <div style={{ display: 'grid', gap: '0.28rem' }}>
                  {wh.items.map((item) => {
                    const itemPct = Math.min(100, Math.round((item.available / Math.max(item.reorderPoint * 3, item.onHand, 1)) * 100));
                    return (
                      <div key={item.materialId} style={{ fontSize: '0.74rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                          <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.name}
                          </span>
                          <span className="mono" style={{ fontSize: '0.7rem', color: item.belowReorder ? '#d92652' : '#373440', fontWeight: 700 }}>
                            {item.available} {item.unit}
                          </span>
                        </div>
                        <div style={{ height: 5, borderRadius: 999, background: '#e8e3f5', marginTop: 2, overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.max(6, itemPct)}%`,
                              height: '100%',
                              background: item.belowReorder ? '#d92652' : '#a66bff',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {msg && (
        <div role="status" className="panel-alt mono" style={{ fontSize: '0.82rem', fontWeight: 700, borderLeftWidth: 5, borderLeftColor: 'var(--accent-success)' }}>
          <CheckCircle2 size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
          {msg}
        </div>
      )}

      {/* Live Delivery Route Optimizer Map */}
      <RouteMapPanel orders={orders} vehicles={vehicles} />

      {/* Predictive Demand Forecast (F4 / M2 + MR-10 Interval + MR-14 Synthetic Notice) */}
      <section className="panel" aria-labelledby="fc-title">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
          <div>
            <h2 id="fc-title" style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <TrendingUp size={18} /> 14-DAY HOLT-WINTERS DEMAND FORECAST (F4)
            </h2>
            <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--fg-muted)' }}>
              {forecast?.method || 'Loading...'} · Held-out MAPE: {forecast?.mape != null ? `${forecast.mape}%` : 'N/A'} · 14d Total: {forecast?.total14d || 0} units
            </div>
          </div>
          <select
            aria-label="Forecast product selector"
            value={selectedProd}
            onChange={(e) => setSelectedProd(e.target.value)}
            style={{ minHeight: 36, border: '2px solid var(--border-strong)', padding: '0 0.5rem', fontFamily: 'JetBrains Mono, monospace', fontSize: '0.78rem' }}
          >
            {products.map((p) => (
              <option key={p.productId} value={p.productId}>{p.name}</option>
            ))}
          </select>
        </div>

        <div className="panel-alt mono" style={{ fontSize: '0.72rem', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <AlertTriangle size={13} />
          SYNTHETIC DATA NOTICE (MR-14): {forecast?.disclaimer || 'Models trained on synthetic 12-month history (seed=42) for demonstration.'}
        </div>

        <div style={{ height: 210 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={forecast?.forecast || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ccc" />
              <XAxis dataKey="dayOffset" tickFormatter={(d) => `D+${d}`} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area type="monotone" dataKey="upper95" stroke="#a66bff" fill="rgba(166,107,255,0.2)" name="Upper 95% CI" />
              <Area type="monotone" dataKey="predicted" stroke="#171717" fill="rgba(255,242,26,0.45)" strokeWidth={2.5} name="Forecast Demand" />
              <Area type="monotone" dataKey="lower95" stroke="#a66bff" fill="transparent" name="Lower 95% CI" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.1rem', alignItems: 'start' }}>
        {/* User Entry: Add Material */}
        <section className="panel" aria-labelledby="add-mat-title">
          <h2 id="add-mat-title" style={{ fontSize: '1.02rem', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <PackagePlus size={18} /> USER ENTRY: ADD RAW MATERIAL
          </h2>
          {!canWriteInv ? (
            <div className="panel-alt mono" style={{ fontSize: '0.76rem', color: 'var(--accent-danger)' }}>
              <Lock size={13} /> Operations / Admin role required.
            </div>
          ) : (
            <form onSubmit={addMaterial} className="form-grid">
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 0.7fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="m-name">Material Name *</label>
                  <input id="m-name" value={matName} onChange={(e) => setMatName(e.target.value)} placeholder="e.g., Carbon Armrest Frame" required />
                </div>
                <div className="field">
                  <label htmlFor="m-unit">Unit</label>
                  <input id="m-unit" value={matUnit} onChange={(e) => setMatUnit(e.target.value)} required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="m-stock">Initial Stock</label>
                  <input id="m-stock" type="number" min="0" value={matStock} onChange={(e) => setMatStock(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="m-reord">Reorder Pt</label>
                  <input id="m-reord" type="number" min="0" value={matReorder} onChange={(e) => setMatReorder(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="m-cost">Std Cost (₹)</label>
                  <input id="m-cost" type="number" min="1" value={matCost} onChange={(e) => setMatCost(e.target.value)} required />
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Add Material to Warehouse</button>
            </form>
          )}
        </section>

        {/* User Entry: Add Fleet Vehicle & Transporter */}
        <section className="panel" aria-labelledby="add-veh-title">
          <h2 id="add-veh-title" style={{ fontSize: '1.02rem', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Truck size={18} /> USER ENTRY: ADD TRANSPORTER & VEHICLE
          </h2>
          {!canWriteVeh ? (
            <div className="panel-alt mono" style={{ fontSize: '0.76rem', color: 'var(--accent-danger)' }}>
              <Lock size={13} /> Operations / Transport / Manager role required.
            </div>
          ) : (
            <form onSubmit={addVehicle} className="form-grid">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="veh-trans">Transporter Company *</label>
                  <input id="veh-trans" value={vehTransporter} onChange={(e) => setVehTransporter(e.target.value)} placeholder="e.g., Kaveri Roadlines" required />
                </div>
                <div className="field">
                  <label htmlFor="veh-name">Vehicle Name / Fleet ID *</label>
                  <input id="veh-name" value={vehName} onChange={(e) => setVehName(e.target.value)} placeholder="e.g., Tata Prima Express #06" required />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="veh-hub">Base Hub (TN / India) *</label>
                  <input id="veh-hub" list="india-cities-list" value={vehHub} onChange={(e) => setVehHub(e.target.value)} placeholder="e.g., Madurai" required />
                </div>
                <div className="field">
                  <label htmlFor="veh-plate">Reg / Plate No</label>
                  <input id="veh-plate" value={vehPlate} onChange={(e) => setVehPlate(e.target.value)} placeholder="e.g., TN-58-AZ-4102" />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <div className="field">
                  <label htmlFor="veh-cap">Capacity (Units)</label>
                  <input id="veh-cap" type="number" min="100" value={vehCap} onChange={(e) => setVehCap(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="veh-cost">Cost / km (₹)</label>
                  <input id="veh-cost" type="number" min="1" value={vehCost} onChange={(e) => setVehCost(e.target.value)} required />
                </div>
              </div>
              <button type="submit" className="btn btn-dark">Register Transporter & Vehicle</button>
            </form>
          )}
        </section>
      </div>

      {/* Inventory Stock Matrix */}
      <section className="panel" aria-labelledby="inv-table-title">
        <h2 id="inv-table-title" style={{ fontSize: '1.05rem', marginBottom: '0.7rem' }}>
          WAREHOUSE INVENTORY & REORDER GUARDRAILS ({inventory.length} MATERIALS)
        </h2>
        <div tabIndex={0} role="region" aria-labelledby="inv-table-title" className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>On Hand</th>
                <th>Reserved</th>
                <th>Available</th>
                <th>Reorder Pt</th>
                <th>Status</th>
                <th>Quick Restock</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((m) => (
                <tr key={m.materialId}>
                  <th scope="row">
                    {m.name}
                    <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--fg-muted)' }}>{m.materialId} · {m.location}</div>
                  </th>
                  <td data-label="On Hand" className="mono">{m.onHand} {m.unit}</td>
                  <td data-label="Reserved" className="mono">{m.reserved}</td>
                  <td data-label="Available" className="mono"><strong>{m.available}</strong></td>
                  <td data-label="Reorder Pt" className="mono">{m.reorderPoint}</td>
                  <td data-label="Status">
                    {m.belowReorder ? <span className="badge badge-high">BELOW REORDER</span> : <span className="badge badge-low">HEALTHY</span>}
                  </td>
                  <td data-label="Action">
                    {canWriteInv && (
                      <button type="button" className="btn" style={{ minHeight: 28, padding: '0.15rem 0.5rem', fontSize: '0.72rem' }} onClick={() => restockMaterial(m.materialId, m.onHand)}>
                        +500 Stock
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Fleet & Task Dependencies */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.1rem' }}>
        <section className="panel" aria-labelledby="fleet-title">
          <h2 id="fleet-title" style={{ fontSize: '1.02rem', marginBottom: '0.6rem' }}>FLEET & DELIVERIES ({vehicles.length} VEHICLES · {deliveries.length} TRIPS)</h2>
          <div style={{ display: 'grid', gap: '0.45rem' }}>
            {vehicles.map((v) => (
              <div key={v.vehicleId} className="panel-flat" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong style={{ fontSize: '0.84rem' }}>{v.name}</strong>
                  <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)' }}>
                    {v.transporterName || 'In-House Fleet'} {v.plateNumber ? `(${v.plateNumber})` : ''} · Cap: {v.capacityUnits} · {formatINR(v.costPerKm)}/km · {v.baseLocation}
                  </div>
                </div>
                <span className={`badge ${v.available ? 'badge-low' : 'badge-error'}`}>{v.available ? 'READY' : 'MAINT'}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel" aria-labelledby="tasks-title">
          <h2 id="tasks-title" style={{ fontSize: '1.02rem', marginBottom: '0.6rem' }}>OPERATIONS TASK DEPENDENCIES ({tasks.length})</h2>
          <div style={{ display: 'grid', gap: '0.45rem' }}>
            {tasks.slice(0, 8).map((t) => (
              <div key={t.taskId} className="panel-flat" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <strong style={{ fontSize: '0.84rem' }}>{t.step}</strong>
                  <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)' }}>
                    {t.orderId} · {t.department} · Deps: {t.dependsOn?.join(', ') || 'None'}
                  </div>
                </div>
                <span className={`badge ${t.status === 'delayed' || t.status === 'blocked' ? 'badge-high' : 'badge-low'}`}>
                  {t.status} {t.delayDays > 0 ? `(+${t.delayDays}d)` : ''}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
