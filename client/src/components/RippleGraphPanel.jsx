import React, { useEffect, useMemo, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import { Box, GitBranch, Pause, Play, RefreshCw, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { apiFetch } from '../api.js';

const TYPE_META = {
  order: { label: 'Order', color: '#fff21a', accent: '#171717' },
  supplier: { label: 'Supplier', color: '#d92652', accent: '#ffffff' },
  material: { label: 'Material', color: '#fff21a', accent: '#a66bff' },
  product: { label: 'Product', color: '#a66bff', accent: '#ffffff' },
  department: { label: 'Dept', color: '#171717', accent: '#a66bff' },
  vehicle: { label: 'Vehicle', color: '#a66bff', accent: '#fff21a' },
  task: { label: 'Task', color: '#7c3aed', accent: '#ffffff' },
};

// Draws distinct 3D shaded geometries for each enterprise node type
function draw3DNodeModel(ctx, proj, isSelected, isHovered, timeSec) {
  const { sx, sy, scale, node, impact } = proj;
  const r = (node.isOrigin ? 19 : node.type === 'department' ? 14 : 11.5) * scale;
  const band = impact?.severityBand;

  // Ground shadow / severity halo
  if (node.isOrigin || band === 'CRITICAL' || isSelected || isHovered) {
    const pulse = 1 + Math.sin(timeSec * 4) * 0.14;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.65 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = node.isOrigin
      ? 'rgba(255, 242, 26, 0.28)'
      : band === 'CRITICAL'
      ? 'rgba(217, 38, 82, 0.24)'
      : 'rgba(166, 107, 255, 0.24)';
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(sx, sy);

  if (node.isOrigin || node.type === 'order') {
    // 3D Diamond/Octahedron Core + Orbital Ring
    ctx.strokeStyle = '#a66bff';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.45, r * 0.55, -0.35, 0, Math.PI * 2);
    ctx.stroke();

    // Left sunlit facet
    ctx.fillStyle = '#fff21a';
    ctx.strokeStyle = '#171717';
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(-r * 0.92, 0);
    ctx.lineTo(0, r * 1.25);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right shaded facet
    ctx.fillStyle = '#e5d400';
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r * 0.92, 0);
    ctx.lineTo(0, r * 1.25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (node.type === 'supplier' || node.type === 'material') {
    // 3D Isometric Cube / Tower
    const w = r * 0.92;
    const h = node.type === 'supplier' ? r * 1.15 : r * 0.85;
    const topCol = node.type === 'supplier' ? '#ff6b8b' : '#fff666';
    const leftCol = node.type === 'supplier' ? '#d92652' : '#fff21a';
    const rightCol = node.type === 'supplier' ? '#991b3b' : '#d4c300';

    ctx.strokeStyle = '#171717';
    ctx.lineWidth = Math.max(1, 1.4 * scale);

    // Top face
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, -h * 0.45);
    ctx.lineTo(0, h * 0.1);
    ctx.lineTo(-w, -h * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Left face
    ctx.fillStyle = leftCol;
    ctx.beginPath();
    ctx.moveTo(-w, -h * 0.45);
    ctx.lineTo(0, h * 0.1);
    ctx.lineTo(0, h * 1.05);
    ctx.lineTo(-w, h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right face
    ctx.fillStyle = rightCol;
    ctx.beginPath();
    ctx.moveTo(w, -h * 0.45);
    ctx.lineTo(0, h * 0.1);
    ctx.lineTo(0, h * 1.05);
    ctx.lineTo(w, h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (node.type === 'department') {
    // 3D Charcoal & Lavender Hub Pillar
    const pw = r * 0.95;
    const ph = r * 1.05;
    ctx.fillStyle = '#171717';
    ctx.strokeStyle = '#a66bff';
    ctx.lineWidth = Math.max(1.2, 1.6 * scale);
    ctx.beginPath();
    ctx.roundRect(-pw, -ph * 0.45, pw * 2, ph * 1.2, 4 * scale);
    ctx.fill();
    ctx.stroke();

    // Glowing cap
    ctx.fillStyle = '#a66bff';
    ctx.beginPath();
    ctx.ellipse(0, -ph * 0.45, pw, ph * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#171717';
    ctx.stroke();
  } else {
    // 3D Specular Sphere (Vehicle / Product / Task)
    const baseCol = node.type === 'vehicle' ? '#a66bff' : node.type === 'product' ? '#8b5cf6' : '#f4f1fb';
    const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.12, 0, 0, r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, baseCol);
    grad.addColorStop(1, '#171717');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#171717';
    ctx.lineWidth = Math.max(1, 1.3 * scale);
    ctx.stroke();
  }

  if (isSelected || isHovered) {
    ctx.strokeStyle = '#fff21a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export default function RippleGraphPanel({ authReady, theme, orders = [], vendors = [], selectedOrderId, onSelectOrder, refreshKey }) {
  const cyContainerRef = useRef(null);
  const cyInstanceRef = useRef(null);
  const canvas3dRef = useRef(null);

  const [triggerType, setTriggerType] = useState('order');
  const [triggerId, setTriggerId] = useState(selectedOrderId || 'ORD-2026-001');
  const [graphData, setGraphData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState('3d'); // '3d' | '2d'
  const [autoRotate, setAutoRotate] = useState(true);
  const [zoomFactor, setZoomFactor] = useState(1);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);

  const camRef = useRef({ yaw: 0.45, pitch: 0.38, dragging: false, lastX: 0, lastY: 0 });
  const projectedRef = useRef([]);

  useEffect(() => {
    if (selectedOrderId && triggerType === 'order') {
      setTriggerId(selectedOrderId);
    }
  }, [selectedOrderId, triggerType]);

  async function loadGraph(tType = triggerType, tId = triggerId) {
    if (!authReady || !tId) return;
    setLoading(true);
    try {
      const data = await apiFetch(`/graph?triggerType=${encodeURIComponent(tType)}&triggerId=${encodeURIComponent(tId)}&delayDays=0`);
      setGraphData(data);
      const origin = data?.nodes?.find((n) => n.isOrigin);
      setSelectedNodeId(origin?.id || data?.nodes?.[0]?.id || null);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (authReady) {
      loadGraph(triggerType, triggerId);
    }
  }, [authReady, triggerType, triggerId, refreshKey]);

  const impactMap = useMemo(() => {
    const m = new Map();
    for (const imp of graphData?.impacts || []) m.set(imp.nodeId, imp);
    return m;
  }, [graphData]);

  // Compute deterministic 3D coordinates per node grouped by hop ring & entity tier
  const nodes3D = useMemo(() => {
    const nodes = graphData?.nodes || [];
    const byHop = new Map();
    for (const n of nodes) {
      const h = n.isOrigin ? 0 : Math.max(1, n.hop || 1);
      if (!byHop.has(h)) byHop.set(h, []);
      byHop.get(h).push(n);
    }
    const tierY = { department: -88, supplier: -32, material: 26, product: -14, vehicle: 66, task: 82, order: 0 };
    const out = new Map();
    for (const [hop, list] of byHop.entries()) {
      list.forEach((n, idx) => {
        if (hop === 0) {
          out.set(n.id, { x: 0, y: 0, z: 0, node: n });
          return;
        }
        const angle = (idx / Math.max(1, list.length)) * Math.PI * 2 + hop * 0.65;
        const radius = hop === 1 ? 128 : hop === 2 ? 205 : 255;
        const y = tierY[n.type] ?? ((idx % 3) - 1) * 42;
        out.set(n.id, {
          x: Math.cos(angle) * radius,
          y,
          z: Math.sin(angle) * radius,
          node: n,
        });
      });
    }
    return out;
  }, [graphData]);

  // Interactive 3D WebGL-style Shaded Node Network Renderer
  useEffect(() => {
    if (viewMode !== '3d' || !canvas3dRef.current || !graphData) return;
    const canvas = canvas3dRef.current;
    const ctx = canvas.getContext('2d');
    const W = 580;
    const H = 345;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    let rafId = 0;
    const startTs = performance.now();

    function projectPoint(pt, yaw, pitch, zoom) {
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);

      // Rotate around Y (yaw)
      const rx = pt.x * cy - pt.z * sy;
      const rz = pt.x * sy + pt.z * cy;
      // Rotate around X (pitch)
      const ry = pt.y * cp - rz * sp;
      const rz2 = pt.y * sp + rz * cp;

      const fov = 560 * zoom;
      const camDist = 560;
      const scale = fov / Math.max(120, camDist + rz2);
      return {
        sx: W / 2 + rx * scale,
        sy: H / 2 + ry * scale,
        depth: rz2,
        scale,
      };
    }

    function render(now) {
      const timeSec = (now - startTs) / 1000;
      if (autoRotate && !camRef.current.dragging) {
        camRef.current.yaw += 0.0045;
      }
      const { yaw, pitch } = camRef.current;

      // Rich Charcoal Studio Stage Gradient
      const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.72);
      bg.addColorStop(0, '#231f33');
      bg.addColorStop(0.6, '#171717');
      bg.addColorStop(1, '#101014');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 3D Floor Orbital Rings around Origin
      [128, 205, 255].forEach((rad, i) => {
        ctx.beginPath();
        for (let a = 0; a <= 48; a++) {
          const ang = (a / 48) * Math.PI * 2;
          const p = projectPoint({ x: Math.cos(ang) * rad, y: 92, z: Math.sin(ang) * rad }, yaw, pitch, zoomFactor);
          if (a === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.strokeStyle = i === 0 ? 'rgba(255, 242, 26, 0.25)' : 'rgba(166, 107, 255, 0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Project all 3D nodes
      const projMap = new Map();
      const projList = [];
      for (const [id, entry] of nodes3D.entries()) {
        const p = projectPoint(entry, yaw, pitch, zoomFactor);
        const item = { ...p, id, node: entry.node, impact: impactMap.get(id) };
        projMap.set(id, item);
        projList.push(item);
      }
      projectedRef.current = projList;

      // Draw 3D Edges + Animated Cascade Energy Pulses
      (graphData.edges || []).forEach((edge, idx) => {
        const a = projMap.get(edge.source);
        const b = projMap.get(edge.target);
        if (!a || !b) return;
        const isHighlighted = edge.source === selectedNodeId || edge.target === selectedNodeId;

        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.strokeStyle = isHighlighted ? 'rgba(255, 242, 26, 0.85)' : 'rgba(166, 107, 255, 0.36)';
        ctx.lineWidth = isHighlighted ? 2.2 : 1.15;
        ctx.stroke();

        // Moving pulse dot along edge
        const t = (timeSec * 0.45 + idx * 0.17) % 1;
        const px = a.sx + (b.sx - a.sx) * t;
        const py = a.sy + (b.sy - a.sy) * t;
        ctx.fillStyle = isHighlighted ? '#fff21a' : '#c49bff';
        ctx.beginPath();
        ctx.arc(px, py, isHighlighted ? 2.8 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // Painter's sort back-to-front by camera depth
      projList.sort((a, b) => b.depth - a.depth);
      for (const item of projList) {
        draw3DNodeModel(ctx, item, item.id === selectedNodeId, item.id === hoveredNodeId, timeSec);
      }

      // Draw crisp pill labels for Origin, Department, Selected, Hovered, and front-most top nodes
      const labeled = projList.filter(
        (p) => p.node.isOrigin || p.node.type === 'department' || p.id === selectedNodeId || p.id === hoveredNodeId || (p.impact && p.impact.severityScore >= 60)
      );
      ctx.font = '700 10px "Inter", sans-serif';
      ctx.textAlign = 'center';
      labeled.slice(0, 14).forEach((item) => {
        const text = item.node.label.length > 18 ? item.node.label.slice(0, 16) + '…' : item.node.label;
        const tw = ctx.measureText(text).width + 10;
        const lx = item.sx;
        const ly = item.sy + 21 * item.scale;
        ctx.fillStyle = item.node.isOrigin || item.id === selectedNodeId ? '#fff21a' : 'rgba(23, 23, 23, 0.86)';
        ctx.strokeStyle = 'rgba(166, 107, 255, 0.6)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(lx - tw / 2, ly - 8, tw, 16, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = item.node.isOrigin || item.id === selectedNodeId ? '#171717' : '#ffffff';
        ctx.fillText(text, lx, ly + 3.5);
      });

      rafId = requestAnimationFrame(render);
    }

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [viewMode, graphData, nodes3D, impactMap, autoRotate, zoomFactor, selectedNodeId, hoveredNodeId]);

  // 2D Cytoscape Fallback Mode
  useEffect(() => {
    if (viewMode !== '2d' || !cyContainerRef.current || !graphData) return;

    const elements = [
      ...(graphData.nodes || []).map((n) => ({
        data: {
          id: n.id,
          label: n.label.length > 18 ? n.label.slice(0, 16) + '…' : n.label,
          type: n.type,
          isOrigin: n.isOrigin ? 'yes' : 'no',
          color: n.isOrigin ? '#fff21a' : n.type === 'supplier' ? '#d92652' : n.type === 'material' ? '#fff21a' : '#a66bff',
        },
      })),
      ...(graphData.edges || []).map((e, idx) => ({
        data: { id: `e-${idx}-${e.source}-${e.target}`, source: e.source, target: e.target },
      })),
    ];

    if (cyInstanceRef.current) cyInstanceRef.current.destroy();

    const cy = cytoscape({
      container: cyContainerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(color)',
            label: 'data(label)',
            color: '#16161a',
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.94,
            'text-background-padding': '3px',
            'text-max-width': '95px',
            'text-wrap': 'ellipsis',
            'font-family': 'Inter, sans-serif',
            'font-size': '10px',
            'font-weight': '600',
            'text-valign': 'bottom',
            'text-margin-y': 5,
            'border-width': 2,
            'border-color': '#171717',
            width: 26,
            height: 26,
          },
        },
        {
          selector: 'node[isOrigin="yes"]',
          style: { width: 38, height: 38, 'border-width': 3, 'border-color': '#a66bff' },
        },
        {
          selector: 'edge',
          style: {
            width: 1.8,
            'line-color': '#8e88a3',
            'target-arrow-color': '#171717',
            'target-arrow-shape': 'triangle',
            'curve-style': 'bezier',
          },
        },
      ],
      layout: { name: 'cose', animate: false, padding: 28, nodeRepulsion: 18000, idealEdgeLength: 95 },
    });

    cy.on('tap', 'node', (evt) => setSelectedNodeId(evt.target.id()));
    cyInstanceRef.current = cy;
    return () => {
      cy.destroy();
      cyInstanceRef.current = null;
    };
  }, [viewMode, graphData, theme]);

  function findHitNode(e) {
    const canvas = canvas3dRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * 580;
    const my = ((e.clientY - rect.top) / rect.height) * 345;
    let best = null;
    let bestDist = 26;
    for (const p of projectedRef.current) {
      const d = Math.hypot(p.sx - mx, p.sy - my);
      if (d < bestDist) {
        bestDist = d;
        best = p.id;
      }
    }
    return best;
  }

  const selectedNode = graphData?.nodes?.find((n) => n.id === selectedNodeId);
  const selectedImpact = selectedNode ? impactMap.get(selectedNode.id) : null;

  return (
    <section className="panel" aria-labelledby="ripple-title">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <h2 id="ripple-title" style={{ fontSize: '1.04rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <GitBranch size={17} color="#a66bff" aria-hidden="true" />
            3D IMPACT MAP
          </h2>
          <div style={{ display: 'inline-flex', background: '#f4f1fb', borderRadius: 999, padding: 2, border: '1px solid var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '0.2rem 0.6rem',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: viewMode === '3d' ? '#171717' : 'transparent',
                color: viewMode === '3d' ? '#fff21a' : '#373440',
              }}
            >
              <Box size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} /> 3D Orbit
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '0.2rem 0.6rem',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: viewMode === '2d' ? '#171717' : 'transparent',
                color: viewMode === '2d' ? '#fff21a' : '#373440',
              }}
            >
              2D Graph
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            aria-label="Graph origin type"
            value={triggerType}
            onChange={(e) => {
              const t = e.target.value;
              setTriggerType(t);
              if (t === 'order' && orders[0]) setTriggerId(orders[0].orderId);
              if (t === 'vendor' && vendors[0]) setTriggerId(vendors[0].vendorId);
            }}
            style={{ minHeight: 33, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-surface-alt)', color: 'var(--fg-primary)', fontSize: '0.74rem', padding: '0 0.45rem' }}
          >
            <option value="order">Order</option>
            <option value="vendor">Supplier</option>
          </select>

          <select
            aria-label="Graph origin entity"
            value={triggerId}
            onChange={(e) => {
              setTriggerId(e.target.value);
              if (triggerType === 'order') onSelectOrder?.(e.target.value);
            }}
            style={{ minHeight: 33, borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', background: 'var(--bg-surface-alt)', color: 'var(--fg-primary)', fontSize: '0.74rem', padding: '0 0.45rem', maxWidth: 185 }}
          >
            {triggerType === 'order'
              ? orders.map((o) => (
                  <option key={o.orderId} value={o.orderId}>
                    {o.orderId} ({o.customer})
                  </option>
                ))
              : vendors.map((v) => (
                  <option key={v.vendorId} value={v.vendorId}>
                    {v.name}
                  </option>
                ))}
          </select>

          <button type="button" className="btn" style={{ minHeight: 33, padding: '0.2rem 0.6rem', fontSize: '0.74rem' }} onClick={() => loadGraph()}>
            <RefreshCw size={13} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* 3D Interactive Stage OR 2D Cytoscape Canvas (distinct keys prevent Cytoscape DOM reuse) */}
      {viewMode === '3d' ? (
        <div
          key="ripple-3d-wrap"
          style={{
            position: 'relative',
            borderRadius: 16,
            overflow: 'hidden',
            border: '2px solid #171717',
            boxShadow: '0 10px 26px rgba(23,23,23,0.16)',
            background: '#14121d',
            marginBottom: '0.75rem',
          }}
        >
          {/* 3D Camera Controls HUD */}
          <div style={{ position: 'absolute', top: 10, left: 10, right: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 4, pointerEvents: 'none' }}>
            <span className="badge" style={{ background: 'rgba(23,23,23,0.88)', color: '#fff21a', borderColor: '#a66bff', pointerEvents: 'auto' }}>
              DRAG TO ORBIT · {graphData?.nodes?.length || 0} 3D NODES
            </span>
            <div style={{ display: 'flex', gap: 4, pointerEvents: 'auto' }}>
              <button type="button" className="btn" style={{ minHeight: 28, padding: '0 0.45rem', fontSize: '0.7rem' }} onClick={() => setZoomFactor((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))} title="Zoom in" aria-label="Zoom in">
                <ZoomIn size={12} />
              </button>
              <button type="button" className="btn" style={{ minHeight: 28, padding: '0 0.45rem', fontSize: '0.7rem' }} onClick={() => setZoomFactor((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))} title="Zoom out" aria-label="Zoom out">
                <ZoomOut size={12} />
              </button>
              <button type="button" className="btn btn-lemon" style={{ minHeight: 28, padding: '0 0.5rem', fontSize: '0.7rem' }} onClick={() => setAutoRotate((r) => !r)} title="Toggle auto rotate">
                {autoRotate ? <Pause size={11} /> : <Play size={11} />}
              </button>
              <button
                type="button"
                className="btn"
                style={{ minHeight: 28, padding: '0 0.45rem', fontSize: '0.7rem' }}
                onClick={() => {
                  camRef.current.yaw = 0.45;
                  camRef.current.pitch = 0.38;
                  setZoomFactor(1);
                }}
                title="Reset 3D camera"
                aria-label="Reset camera"
              >
                <RotateCcw size={12} />
              </button>
            </div>
          </div>

          <canvas
            ref={canvas3dRef}
            aria-label="Interactive 3D Impact Map"
            style={{ width: '100%', height: 345, display: 'block', cursor: 'grab' }}
            onPointerDown={(e) => {
              camRef.current.dragging = true;
              camRef.current.lastX = e.clientX;
              camRef.current.lastY = e.clientY;
              const hit = findHitNode(e);
              if (hit) setSelectedNodeId(hit);
            }}
            onPointerMove={(e) => {
              if (camRef.current.dragging) {
                const dx = e.clientX - camRef.current.lastX;
                const dy = e.clientY - camRef.current.lastY;
                camRef.current.lastX = e.clientX;
                camRef.current.lastY = e.clientY;
                camRef.current.yaw += dx * 0.008;
                camRef.current.pitch = Math.max(-1.1, Math.min(1.1, camRef.current.pitch + dy * 0.008));
              } else {
                setHoveredNodeId(findHitNode(e));
              }
            }}
            onPointerUp={() => {
              camRef.current.dragging = false;
            }}
            onPointerLeave={() => {
              camRef.current.dragging = false;
              setHoveredNodeId(null);
            }}
          />
        </div>
      ) : (
        <div
          key="ripple-2d-wrap"
          ref={cyContainerRef}
          aria-label="2D Impact Map Graph"
          style={{
            height: 345,
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sm)',
            background: 'linear-gradient(135deg, rgba(255,242,26,0.08) 0%, rgba(166,107,255,0.1) 100%)',
            marginBottom: '0.75rem',
          }}
        />
      )}

      {/* Selected 3D Node Inspector + Entity Legend */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
        {selectedNode ? (
          <div className="panel-flat" style={{ padding: '0.45rem 0.7rem', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span className={`badge ${selectedImpact?.severityBand === 'CRITICAL' ? 'badge-high' : 'badge-info'}`} style={{ fontSize: '0.62rem' }}>
              {selectedNode.isOrigin ? 'ORIGIN' : selectedNode.type}
            </span>
            <strong style={{ fontSize: '0.8rem' }}>{selectedNode.label}</strong>
            {selectedImpact && (
              <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--fg-muted)' }}>
                Hop {selectedImpact.hopDistance} · Severity {selectedImpact.severityScore} ({selectedImpact.severityBand})
              </span>
            )}
          </div>
        ) : null}

        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', fontSize: '0.68rem' }} className="mono">
          {['order', 'supplier', 'material', 'department', 'vehicle'].map((t) => (
            <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--fg-muted)' }}>
              <span style={{ width: 9, height: 9, borderRadius: t === 'department' || t === 'supplier' ? 2 : 99, background: TYPE_META[t].color, border: '1px solid #171717' }} />
              {TYPE_META[t].label}
            </span>
          ))}
        </div>
      </div>

      {/* Top Affected Areas */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
        {(graphData?.impacts || []).slice(0, 4).map((imp) => (
          <button
            key={imp.nodeId}
            type="button"
            onClick={() => setSelectedNodeId(imp.nodeId)}
            className="panel-flat"
            style={{
              padding: '0.42rem 0.65rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              borderColor: selectedNodeId === imp.nodeId ? '#171717' : undefined,
            }}
          >
            <span className={`badge ${imp.severityBand === 'CRITICAL' ? 'badge-high' : 'badge-info'}`} style={{ fontSize: '0.62rem' }}>
              {imp.type}
            </span>
            <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>{imp.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
