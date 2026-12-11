import React, { useState } from 'react';
import { KeyRound, UserPlus } from 'lucide-react';
import { apiFetch } from '../api.js';
import ThreeDVisual from './ThreeDVisual.jsx';

const REGISTER_ROLES = [
  { id: 'inventory', title: 'Inventory Head', desc: 'Checks stock levels and material shortages.' },
  { id: 'procurement', title: 'Supplier / Procurement Head', desc: 'Manages supplier selection and vendor quotes.' },
  { id: 'transport', title: 'Delivery / Transport Head', desc: 'Manages delivery routes and fleet vehicles.' },
  { id: 'finance', title: 'Finance Head', desc: 'Monitors budgets and payment alerts.' },
  { id: 'operations', title: 'Operations Head', desc: 'Tracks production tasks and workflow progress.' },
  { id: 'manager', title: 'Manager / Approver', desc: 'Reviews and approves final decisions.' },
  { id: 'admin', title: 'System Admin', desc: 'Full system access and audit controls.' },
];

export default function AuthPage({ onAuthSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('inventory');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const cleanEmail = email.trim().toLowerCase();
      const payload = mode === 'register' ? { name: name.trim(), email: cleanEmail, password, role } : { email: cleanEmail, password };
      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const selectedRoleObj = REGISTER_ROLES.find((r) => r.id === role) || REGISTER_ROLES[0];

  return (
    <div className="auth-shell">
      <div
        className="synaptra-brand"
        style={{ position: 'absolute', top: '1.2rem', left: '1.5rem', zIndex: 5 }}
      >
        <span className="synaptra-brand-dot" aria-hidden="true">S</span>
        <span>SYNAPTRA</span>
      </div>

      <svg className="wave-backdrop" viewBox="0 0 1440 700" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0,420 C260,310 520,560 820,410 C1080,280 1280,450 1440,340 L1440,700 L0,700 Z"
          fill="rgba(166, 107, 255, 0.16)"
        />
        <path
          d="M0,510 C320,420 620,620 960,470 C1180,375 1320,520 1440,460 L1440,700 L0,700 Z"
          fill="rgba(255, 242, 26, 0.24)"
        />
      </svg>

      <div className="auth-grid">
        {/* Left: 6 Autonomous Agents Showcase + Interactive 3D Polyhedron */}
        <div className="auth-showcase">
          <div className="badge badge-info" style={{ marginBottom: '0.85rem' }}>
            6 AUTONOMOUS AGENTS
          </div>
          <h1 className="font-display" style={{ fontSize: 'clamp(2.1rem, 4vw, 3rem)', lineHeight: 1.08, fontWeight: 800, color: '#171717' }}>
            Autonomous
            <span style={{ display: 'block', background: '#fff21a', padding: '0.1rem 0.5rem', width: 'fit-content', borderRadius: 8, marginTop: 6 }}>
              6-Agent Operations.
            </span>
          </h1>
          <p style={{ fontSize: '0.98rem', color: '#373440', maxWidth: 460, marginTop: '0.95rem', marginBottom: '0.75rem' }}>
            Six specialized automated agents coordinate inventory, suppliers, delivery routes, finance, and production — with clear human approval before action.
          </p>

          <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', marginTop: '0.5rem' }}>
            <ThreeDVisual width={340} height={240} />
          </div>
        </div>

        {/* Right: Clean Sign In / Register Card */}
        <section className="panel" aria-labelledby="auth-card-title" style={{ padding: '1.65rem', background: '#ffffff' }}>
          <div style={{ display: 'flex', gap: '0.45rem', background: '#f4f1fb', padding: '0.3rem', borderRadius: 12, marginBottom: '1.2rem' }}>
            <button
              type="button"
              className="btn"
              onClick={() => { setMode('login'); setError(''); }}
              style={{
                flex: 1,
                background: mode === 'login' ? '#171717' : 'transparent',
                color: mode === 'login' ? '#fff21a' : '#171717',
                border: 'none',
                boxShadow: 'none',
              }}
            >
              <KeyRound size={15} /> Sign In
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => { setMode('register'); setError(''); }}
              style={{
                flex: 1,
                background: mode === 'register' ? '#171717' : 'transparent',
                color: mode === 'register' ? '#fff21a' : '#171717',
                border: 'none',
                boxShadow: 'none',
              }}
            >
              <UserPlus size={15} /> Register
            </button>
          </div>

          <h2 id="auth-card-title" style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: '0.25rem' }}>
            {mode === 'login' ? 'Sign In' : 'Register Account'}
          </h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--fg-muted)', marginTop: 0, marginBottom: '1.1rem' }}>
            {mode === 'login'
              ? 'Access the 6-agent autonomous operations workspace.'
              : 'Select your role to register your account.'}
          </p>

          <form onSubmit={handleSubmit} className="form-grid">
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Full Name *</label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="auth-email">Email Address *</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="auth-password">Password *</label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                minLength={mode === 'register' ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter password'}
                required
              />
            </div>

            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-role">Role *</label>
                <select id="auth-role" value={role} onChange={(e) => setRole(e.target.value)} required>
                  {REGISTER_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
                <div style={{ fontSize: '0.76rem', color: 'var(--fg-muted)', marginTop: 2 }}>
                  {selectedRoleObj.desc}
                </div>
              </div>
            )}

            {error && (
              <div className="error-msg" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-lemon" style={{ minHeight: 44, fontSize: '0.92rem', marginTop: '0.25rem' }} disabled={loading}>
              {loading ? 'Please wait...' : mode === 'login' ? 'Sign In →' : 'Create Account →'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
