/* ── API MODULE ─────────────────────────────────────────── */
const API_BASE = 'http://localhost:8000';

async function apiFetch(path, opts = {}) {
  const token = localStorage.getItem('riq_token') || '';

  // Merge auth into existing headers
  opts.headers = Object.assign({}, opts.headers || {});
  if (token) opts.headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(API_BASE + path, opts);

  if (res.status === 401) {
    localStorage.clear();
    window.location.href = 'login.html';
    throw new Error('Session expired');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

const apiGet = (path) => apiFetch(path);

const apiPost = (path, body) => apiFetch(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const apiForm = (path, form) => apiFetch(path, {
  method: 'POST',
  // No Content-Type header — browser sets it with boundary for FormData
  body: form,
});

const apiDelete = (path) => apiFetch(path, { method: 'DELETE' });
