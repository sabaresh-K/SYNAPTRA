import React, { useEffect, useRef, useState } from 'react';

/**
 * Renders a completely distinct 3D visual per page variant (no repeated diamond on every page):
 * - core: Rotating 3D 6-agent polyhedron + satellites (Overview / Login)
 * - shield: 3D tilted interactive Approval Gate Stamp & Dual Cards (Approvals)
 * - flow: 3D angled Z-axis Order Conveyor Track (Orders)
 * - network: 3D Isometric Supplier Storefront Towers (Suppliers)
 * - warehouse: 3D Isometric Extruded Cargo Crate Stack (Warehouse)
 * - finance: 3D Isometric Budget & Spend Pillars (Finance)
 * - telemetry: 3D Tilted Radar & Sweeping Telemetry Rings (Activity)
 */
export default function ThreeDVisual({ variant = 'core', width = 260, height = 165 }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ rx: 0.35, ry: 0.5, hovering: false });
  const [tilt, setTilt] = useState({ x: 10, y: -14 });

  function handleMouse(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: 10 - py * 18, y: -14 + px * 24 });
    pointerRef.current = { rx: 0.35 + py * 0.7, ry: px * 1.1, hovering: true };
  }

  // Canvas 3D only for Overview/Auth 'core'
  useEffect(() => {
    if (variant !== 'core') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const vertices = [
      [0, -1.15, 0], [1.05, 0, 0], [0, 0, 1.05], [-1.05, 0, 0], [0, 0, -1.05], [0, 1.15, 0],
    ];
    const faces = [
      [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 1],
      [5, 2, 1], [5, 3, 2], [5, 4, 3], [5, 1, 4],
    ];
    const satellites = [
      { angle: 0, tilt: 0.35, radius: 1.55, color: '#FFF21A', label: 'INV' },
      { angle: 1.05, tilt: -0.3, radius: 1.65, color: '#A66BFF', label: 'PRO' },
      { angle: 2.1, tilt: 0.4, radius: 1.5, color: '#171717', label: 'TRN' },
      { angle: 3.15, tilt: -0.25, radius: 1.62, color: '#FFF21A', label: 'FIN' },
      { angle: 4.2, tilt: 0.3, radius: 1.55, color: '#A66BFF', label: 'OPS' },
      { angle: 5.25, tilt: -0.35, radius: 1.65, color: '#171717', label: 'ORC' },
    ];
    const facePalette = [
      'rgba(166, 107, 255, 0.88)',
      'rgba(23, 23, 23, 0.92)',
      'rgba(255, 242, 26, 0.92)',
      'rgba(166, 107, 255, 0.72)',
      'rgba(23, 23, 23, 0.85)',
      'rgba(255, 242, 26, 0.86)',
      'rgba(166, 107, 255, 0.94)',
      'rgba(23, 23, 23, 0.9)',
    ];

    let angleY = 0;
    let rafId = 0;

    function project([x, y, z], rx, ry) {
      const cy = Math.cos(ry);
      const sy = Math.sin(ry);
      const x1 = x * cy - z * sy;
      const z1 = x * sy + z * cy;
      const cx = Math.cos(rx);
      const sx = Math.sin(rx);
      const y2 = y * cx - z1 * sx;
      const z2 = y * sx + z1 * cx;
      const scale = (Math.min(width, height) * 1.15) / (4.1 - z2);
      return [width / 2 + x1 * scale, height / 2 + y2 * scale, z2];
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      angleY += pointerRef.current.hovering ? 0.006 : 0.012;
      const rx = pointerRef.current.rx;
      const ry = angleY + pointerRef.current.ry;

      const grad = ctx.createRadialGradient(width / 2, height - 12, 6, width / 2, height - 12, width * 0.32);
      grad.addColorStop(0, 'rgba(166, 107, 255, 0.25)');
      grad.addColorStop(1, 'rgba(166, 107, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(width / 2, height - 12, width * 0.32, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(166, 107, 255, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i <= 44; i++) {
        const a = (i / 44) * Math.PI * 2;
        const [px, py] = project([Math.cos(a) * 1.56, Math.sin(a) * 0.2, Math.sin(a) * 1.56], rx, ry * 0.45);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const projVerts = vertices.map((v) => project(v, rx, ry));
      const sortedFaces = faces
        .map((f, idx) => ({ f, idx, avgZ: f.reduce((s, vi) => s + projVerts[vi][2], 0) / f.length }))
        .sort((a, b) => a.avgZ - b.avgZ);

      const projSats = satellites.map((s) => {
        const a = s.angle + angleY * 1.1;
        const pos = [Math.cos(a) * s.radius, Math.sin(a + s.tilt) * 0.42, Math.sin(a) * s.radius];
        const [sx, sy, sz] = project(pos, rx, ry * 0.35);
        return { ...s, sx, sy, sz };
      });

      const drawSat = (s) => {
        ctx.beginPath();
        ctx.arc(s.sx, s.sy, 11, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = s.color === '#171717' ? '#FFF21A' : '#171717';
        ctx.stroke();
        ctx.fillStyle = s.color === '#171717' ? '#FFF21A' : '#171717';
        ctx.font = '700 7px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.label, s.sx, s.sy + 0.5);
      };

      projSats.filter((s) => s.sz < 0).forEach(drawSat);
      for (const { f, idx } of sortedFaces) {
        ctx.beginPath();
        ctx.moveTo(projVerts[f[0]][0], projVerts[f[0]][1]);
        for (let k = 1; k < f.length; k++) ctx.lineTo(projVerts[f[k]][0], projVerts[f[k]][1]);
        ctx.closePath();
        ctx.fillStyle = facePalette[idx % facePalette.length];
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#171717';
        ctx.stroke();
      }
      projSats.filter((s) => s.sz >= 0).forEach(drawSat);
      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [variant, width, height]);

  if (variant === 'core') {
    return (
      <div
        style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'grab' }}
        onMouseMove={handleMouse}
        onMouseLeave={() => { pointerRef.current.hovering = false; }}
        aria-label="Interactive 3D 6-Agent Core"
      >
        <canvas ref={canvasRef} style={{ width, height, display: 'block' }} />
      </div>
    );
  }

  // Distinct CSS 3D Interactive Models for each dedicated page
  return (
    <div
      className="d3-stage-wrap"
      onMouseMove={handleMouse}
      onMouseLeave={() => setTilt({ x: 10, y: -14 })}
      aria-label={`Interactive 3D ${variant} model`}
    >
      <div className="d3-stage" style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}>
        {variant === 'shield' && (
          <div className="d3-shield-assembly">
            <div className="d3-shield-back" />
            <div className="d3-shield-mid">SIGN-OFF GATE</div>
            <div className="d3-shield-front">VERIFIED ✓</div>
          </div>
        )}

        {variant === 'flow' && (
          <div className="d3-conveyor">
            {['NEW', 'CHK', 'SRC', 'SHP', 'OK'].map((lbl, idx) => (
              <div key={lbl} className="d3-conveyor-node" style={{ animationDelay: `${idx * 0.25}s` }}>
                {lbl}
              </div>
            ))}
          </div>
        )}

        {variant === 'network' && (
          <div className="d3-towers">
            <div className="d3-tower" style={{ height: 58, background: '#171717', color: '#FFF21A' }}>COST</div>
            <div className="d3-tower" style={{ height: 92, background: '#A66BFF', color: '#FFFFFF' }}>TRUST</div>
            <div className="d3-tower" style={{ height: 74, background: '#FFF21A', color: '#171717' }}>SPEED</div>
            <div className="d3-tower" style={{ height: 64, background: '#171717', color: '#FFFFFF' }}>STOCK</div>
          </div>
        )}

        {variant === 'warehouse' && (
          <div className="d3-barn-wrap">
            <div className="d3-barn-roof" />
            <div className="d3-barn-body">
              <div className="d3-barn-door">BAY 01–14</div>
            </div>
          </div>
        )}

        {variant === 'finance' && (
          <div className="d3-pillars">
            <div className="d3-pillar" style={{ height: 98, background: '#A66BFF', color: '#fff' }}>BUDGET</div>
            <div className="d3-pillar" style={{ height: 64, background: '#171717', color: '#FFF21A' }}>SPENT</div>
            <div className="d3-pillar" style={{ height: 48, background: '#FFF21A', color: '#171717' }}>SAVED</div>
          </div>
        )}

        {variant === 'telemetry' && (
          <div className="d3-radar">
            <div className="d3-radar-ring r1" />
            <div className="d3-radar-ring r2" />
            <div className="d3-radar-ring r3" />
            <div className="d3-radar-core">LIVE</div>
          </div>
        )}
      </div>
    </div>
  );
}
