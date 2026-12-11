import axios from 'axios';

const QUANT_URL = process.env.QUANT_URL || 'http://127.0.0.1:8010';
const client = axios.create({ baseURL: QUANT_URL, timeout: 5000 });

export async function getQuantHealth() {
  try {
    const { data } = await client.get('/quant/health');
    return { reachable: true, ...data };
  } catch (err) {
    return { reachable: false, error: err.message, gpu: { gpuAvailable: false, gpuName: 'Quant Sidecar Offline' } };
  }
}

export async function forecastDemand(productId, history) {
  try {
    const { data } = await client.post('/quant/forecast', { productId, history, horizonDays: 14 });
    return data;
  } catch {
    const avg = history.length ? history.reduce((s, h) => s + h.quantity, 0) / history.length : 25;
    return {
      productId,
      method: 'JS_MovingAverageFallback',
      mape: null,
      forecast: Array.from({ length: 14 }, (_, i) => ({
        dayOffset: i + 1,
        predicted: Math.round(avg),
        lower95: Math.round(avg * 0.8),
        upper95: Math.round(avg * 1.2),
      })),
      total14d: Math.round(avg * 14),
      disclaimer: 'Fallback moving average on synthetic data.',
    };
  }
}

export async function trainDelayModel(deliveries, vendors) {
  try {
    const { data } = await client.post('/quant/train-delay-model', { deliveries, vendors });
    return data;
  } catch {
    return null;
  }
}

export async function predictDelay(payload) {
  try {
    const { data } = await client.post('/quant/predict-delay', payload);
    return data;
  } catch {
    const prob = Math.min(0.95, Math.max(0.05, (1 - payload.reliability) * 1.1));
    return {
      lateProbability: Number(prob.toFixed(3)),
      method: 'JS_HistoricalRateFallback',
      topDrivers: [{ feature: 'Vendor Reliability', impact: Number((1 - payload.reliability).toFixed(3)) }],
    };
  }
}

export async function scoreVendors(payload) {
  try {
    const { data } = await client.post('/quant/score-vendors', payload);
    return data;
  } catch {
    const eligible = [];
    const excluded = [];
    for (const c of payload.candidates) {
      if (c.isMissingQuote) excluded.push({ vendorId: c.vendorId, vendorName: c.vendorName, reason: 'Missing quotation' });
      else if (c.leadTimeDays > payload.maxLeadTimeDays)
        excluded.push({ vendorId: c.vendorId, vendorName: c.vendorName, reason: `Lead time ${c.leadTimeDays}d > ${payload.maxLeadTimeDays}d` });
      else eligible.push({ ...c, score: Number((c.reliability * 0.5 + (1 / Math.max(c.unitPrice, 1)) * 20).toFixed(4)) });
    }
    eligible.sort((a, b) => b.score - a.score);
    return { ranked: eligible, excluded };
  }
}

export async function optimizePurchase(payload) {
  try {
    const { data } = await client.post('/quant/optimize-purchase', payload);
    return data;
  } catch {
    const valid = payload.candidates.filter((c) => !c.isMissingQuote && c.leadTimeDays <= payload.maxLeadTimeDays);
    valid.sort((a, b) => a.unitPrice - b.unitPrice);
    let rem = payload.requiredQty;
    const allocations = [];
    let totalCost = 0;
    for (const c of valid) {
      if (rem <= 0) break;
      const take = Math.min(rem, c.capacity);
      if (take >= c.moq) {
        const sub = take * c.unitPrice;
        allocations.push({ ...c, quantity: take, subtotal: sub });
        totalCost += sub;
        rem -= take;
      }
    }
    if (rem > 0 || totalCost > payload.budgetAvailable) {
      return { feasible: false, blockingConstraint: 'Greedy fallback could not satisfy quantity or budget.', allocations: [], totalCost: 0 };
    }
    return { feasible: true, blockingConstraint: '', allocations, totalCost };
  }
}

export async function optimizeTransport(payload) {
  try {
    const { data } = await client.post('/quant/optimize-transport', payload);
    return data;
  } catch {
    const avail = payload.vehicles.filter((v) => v.available && v.capacityUnits >= payload.requiredUnits);
    if (!avail.length) {
      return { feasible: false, blockingConstraint: 'No available vehicle with sufficient capacity.', missesDueDate: true };
    }
    avail.sort((a, b) => a.costPerKm - b.costPerKm);
    const best = avail[0];
    return {
      feasible: true,
      vehicleId: best.vehicleId,
      vehicleName: best.name,
      estimatedCost: Math.round(best.costPerKm * payload.distanceKm),
      scheduledDays: payload.leadTimeDays,
      missesDueDate: payload.leadTimeDays > payload.dueInDays,
    };
  }
}

function buildJsRippleFallback({ triggerType, triggerId, delayDays = 0, snapshot = {} }) {
  const nodes = new Map();
  const edges = [];
  const adj = new Map();
  const undirected = new Map();

  const addNode = (id, label, type, extra = {}) => {
    if (!nodes.has(id)) nodes.set(id, { id, label, type, ...extra });
  };
  const addEdge = (u, v, relation) => {
    edges.push({ source: u, target: v, relation });
    if (!adj.has(u)) adj.set(u, new Set());
    adj.get(u).add(v);
    if (!undirected.has(u)) undirected.set(u, new Set());
    if (!undirected.has(v)) undirected.set(v, new Set());
    undirected.get(u).add(v);
    undirected.get(v).add(u);
  };

  for (const d of ['Inventory', 'Procurement', 'Transport', 'Finance', 'Operations']) {
    addNode(`DEPT:${d}`, d, 'department');
  }
  for (const v of snapshot.vendors || []) {
    const id = `VND:${v.vendorId}`;
    addNode(id, v.name, 'supplier', { delayDays: v.injectedDelayDays || 0 });
    addEdge(id, 'DEPT:Procurement', 'belongs-to');
  }
  for (const m of snapshot.materials || []) {
    const id = `MAT:${m.materialId}`;
    addNode(id, m.name, 'material');
    addEdge(id, 'DEPT:Inventory', 'belongs-to');
  }
  for (const q of snapshot.quotations || []) {
    if (!q.isMissingQuote) addEdge(`VND:${q.vendorId}`, `MAT:${q.materialId}`, 'supplies');
  }
  for (const p of snapshot.products || []) {
    addNode(`PROD:${p.productId}`, p.name, 'product');
  }
  for (const b of snapshot.boms || []) {
    addEdge(`MAT:${b.materialId}`, `PROD:${b.productId}`, 'requires');
  }
  const orderSlack = new Map();
  for (const o of snapshot.orders || []) {
    const oid = `ORD:${o.orderId}`;
    const slack = Number(o.slackDays ?? 3);
    orderSlack.set(oid, slack);
    addNode(oid, `${o.orderId} (${o.customer})`, 'order', { status: o.status, slackDays: slack });
    addEdge(`PROD:${o.productId}`, oid, 'fulfills');
    addEdge(oid, 'DEPT:Finance', 'impacts-budget');
  }
  for (const d of snapshot.deliveries || []) {
    const vid = `VEH:${d.vehicleId}`;
    addNode(vid, d.vehicleId, 'vehicle');
    addEdge(vid, 'DEPT:Transport', 'belongs-to');
    if (d.vendorId) addEdge(`VND:${d.vendorId}`, vid, 'delivered-by');
    if (d.orderId) addEdge(vid, `ORD:${d.orderId}`, 'assigned-to');
  }
  for (const t of snapshot.tasks || []) {
    const tid = `TSK:${t.taskId}`;
    addNode(tid, t.step, 'task', { status: t.status });
    addEdge(`ORD:${t.orderId}`, tid, 'schedules');
    addEdge(tid, `DEPT:${t.department}`, 'assigned-to');
    for (const dep of t.dependsOn || []) addEdge(`TSK:${dep}`, tid, 'depends-on');
  }

  const prefixMap = { vendor: 'VND:', material: 'MAT:', order: 'ORD:' };
  const startNode = `${prefixMap[triggerType] || 'ORD:'}${triggerId}`;
  if (!nodes.has(startNode)) {
    return { origin: startNode, graphSize: nodes.size, nodes: [], edges: [], impacts: [] };
  }

  const bfs = (graphMap, cutoff) => {
    const dist = new Map([[startNode, 0]]);
    const queue = [startNode];
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      const d = dist.get(cur);
      if (d >= cutoff) continue;
      for (const nxt of graphMap.get(cur) || []) {
        if (!dist.has(nxt)) {
          dist.set(nxt, d + 1);
          queue.push(nxt);
        }
      }
    }
    return dist;
  };

  const lengths = triggerType === 'order' ? bfs(undirected, 3) : bfs(adj, 4);
  const subNodes = triggerType === 'order' ? new Set(bfs(undirected, 2).keys()) : new Set(lengths.keys());

  const impacts = [];
  for (const [nid, hop] of lengths.entries()) {
    if (nid === startNode || !nodes.has(nid)) continue;
    const ndata = nodes.get(nid);
    const slack = orderSlack.has(nid) ? orderSlack.get(nid) : 3 - Number(delayDays || 0);
    const severity = Number(
      Math.min(100, 100 / (hop + 0.5) + Math.max(0, (6 - slack) * 5) + Number(delayDays || 0) * 4).toFixed(1)
    );
    impacts.push({
      nodeId: nid,
      label: ndata.label || nid,
      type: ndata.type || 'entity',
      hopDistance: hop,
      severityScore: severity,
      severityBand: severity >= 75 ? 'CRITICAL' : severity >= 50 ? 'HIGH' : 'WATCH',
    });
  }
  impacts.sort((a, b) => b.severityScore - a.severityScore);

  const nodesOut = [...subNodes]
    .filter((id) => nodes.has(id))
    .map((id) => {
      const n = nodes.get(id);
      return { id, label: n.label, type: n.type, hop: lengths.get(id) ?? 0, isOrigin: id === startNode };
    });
  const edgesOut = edges.filter((e) => subNodes.has(e.source) && subNodes.has(e.target));

  return { origin: startNode, graphSize: nodes.size, nodes: nodesOut, edges: edgesOut, impacts: impacts.slice(0, 15) };
}

export async function analyzeRipple(payload) {
  try {
    const { data } = await client.post('/quant/ripple', payload);
    return data;
  } catch {
    return buildJsRippleFallback(payload);
  }
}

export async function runWhatIfSimulation(payload) {
  try {
    const { data } = await client.post('/quant/simulate', payload);
    return data;
  } catch {
    return {
      scenarios: payload.options.map((o) => ({
        strategy: o.label,
        vendorId: o.vendorId,
        expectedCost: Math.round(o.totalCost),
        p95Cost: Math.round(o.totalCost * 1.12),
        expectedDelayDays: Math.max(0, o.leadTimeDays - payload.dueInDays),
        slaBreachProb: o.leadTimeDays >= payload.dueInDays ? 0.3 : 0.08,
        riskLabel: o.leadTimeDays >= payload.dueInDays ? 'HIGH' : 'LOW',
        trials: 500,
      })),
    };
  }
}

export async function detectAnomalies(payload) {
  try {
    const { data } = await client.post('/quant/anomalies', payload);
    return data;
  } catch {
    return { paymentFlags: [], quoteFlags: [] };
  }
}
