import React from 'react';
import ThreeDVisual from './ThreeDVisual.jsx';

export default function PageVisualBanner({ badge, title, highlight, subtitle, variant, stats = [] }) {
  return (
    <section
      className="hero-bento"
      aria-label={title}
      style={{ padding: '1.15rem 1.5rem', marginBottom: '1.25rem' }}
    >
      <div>
        {badge && (
          <div className="badge badge-info" style={{ marginBottom: '0.5rem' }}>
            {badge}
          </div>
        )}
        <h1 className="font-display" style={{ fontSize: 'clamp(1.45rem, 2.4vw, 1.95rem)', fontWeight: 800, color: '#171717', lineHeight: 1.15 }}>
          {title}{' '}
          {highlight && (
            <span style={{ background: '#fff21a', padding: '0.04rem 0.4rem', borderRadius: 8 }}>
              {highlight}
            </span>
          )}
        </h1>
        {subtitle && (
          <p style={{ fontSize: '0.9rem', color: 'var(--fg-secondary)', margin: '0.45rem 0 0.85rem', maxWidth: 520 }}>
            {subtitle}
          </p>
        )}
        {stats.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            {stats.map((s, i) => (
              <div key={i} className="panel-flat" style={{ padding: '0.45rem 0.75rem', minWidth: 110 }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--fg-muted)' }}>{s.label}</div>
                <div className="font-display" style={{ fontSize: '1.25rem', fontWeight: 800, color: s.color || '#171717' }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <ThreeDVisual variant={variant} width={250} height={160} />
      </div>
    </section>
  );
}
