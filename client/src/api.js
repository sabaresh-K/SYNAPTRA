export const ROLE_LABELS = {
  inventory: 'Inventory Head',
  procurement: 'Supplier / Procurement Head',
  transport: 'Delivery / Transport Head',
  finance: 'Finance Head',
  operations: 'Operations Head',
  manager: 'Manager / Approver',
  admin: 'System Admin',
};

export const ROLE_DEFAULT_TAB = {
  inventory: 'operations',
  procurement: 'procurement',
  transport: 'operations',
  finance: 'finance',
  operations: 'orders',
  manager: 'command',
  admin: 'command',
};

export function hasPerm(user, perm) {
  if (!user) return false;
  if (user.role === 'admin' || user.permissions?.includes('*')) return true;
  return Boolean(user.permissions?.includes(perm));
}

export function formatINR(val) {
  const num = Number(val || 0);
  return '₹' + num.toLocaleString('en-IN');
}

export function getToken() {
  return localStorage.getItem('cs01_token') || '';
}

export function setToken(t) {
  if (t) localStorage.setItem('cs01_token', t);
  else localStorage.removeItem('cs01_token');
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`/api${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}
