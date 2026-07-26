/* ── SHARED — sidebar active state, toast, overlay, tilt, ripple ── */

/* Mark current page active in sidebar */
function initNav() {
  const page = window.location.pathname.split('/').pop().replace('.html','') || 'dashboard';
  document.querySelectorAll('.nav-item[data-page]').forEach(el => {
    if (el.dataset.page === page) el.classList.add('active');
  });
}

/* Toast */
function toast(msg, type = 'info') {
  const icons = { ok: '✓', err: '✕', info: '→' };
  const cls   = { ok: 'toast-ok', err: 'toast-err', info: 'toast-info' };
  const el = document.createElement('div');
  el.className = `toast ${cls[type] || 'toast-info'}`;
  el.innerHTML = `<span>${icons[type] || '→'}</span><span>${msg}</span>`;
  document.getElementById('toasts').appendChild(el);
  setTimeout(() => {
    el.classList.add('toast-out');
    setTimeout(() => el.remove(), 300);
  }, 3500);
}

/* Overlay */
function showOverlay(text = 'Processing…') {
  document.getElementById('overlayTxt').textContent = text;
  document.getElementById('overlay').classList.remove('hidden');
}
function hideOverlay() {
  document.getElementById('overlay').classList.add('hidden');
}

/* Counter animation */
function countUp(el, target) {
  if (!el) return;
  const from = parseInt(el.textContent) || 0;
  const dur = 600, t0 = performance.now();
  const tick = now => {
    const p = Math.min((now - t0) / dur, 1);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(from + (target - from) * e);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* Tilt effect on stat cards */
function initTilt() {
  document.querySelectorAll('[data-tilt]').forEach(card => {
    card.addEventListener('mousemove', e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width  - 0.5;
      const y = (e.clientY - r.top)  / r.height - 0.5;
      card.style.transform = `perspective(600px) rotateY(${x*8}deg) rotateX(${-y*8}deg) translateY(-3px)`;
    });
    card.addEventListener('mouseleave', () => card.style.transform = '');
  });
}

/* Ripple on .btn-primary */
function initRipple() {
  document.querySelectorAll('.btn-primary').forEach(btn => {
    btn.addEventListener('click', function(e) {
      const r = document.createElement('span');
      r.className = 'ripple';
      const rect = this.getBoundingClientRect();
      r.style.left = (e.clientX - rect.left - 10) + 'px';
      r.style.top  = (e.clientY - rect.top  - 10) + 'px';
      this.appendChild(r);
      setTimeout(() => r.remove(), 600);
    });
  });
}

/* Mobile sidebar toggle */
function initMobileMenu() {
  document.getElementById('menuBtn')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });
}

/* Voice input (Web Speech API) */
let recognition = null, isRec = false;

function initVoice(taId, vbarId) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  recognition = new SR();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';

  recognition.onresult = e => {
    let fin = '', interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) fin += t; else interim += t;
    }
    const ta = document.getElementById(taId);
    if (!ta) return;
    const base = ta.value.replace(/\s*\[.*?\]$/, '').trimEnd();
    ta.value = fin ? base + ' ' + fin : (interim ? `${base} [${interim}]` : base);
    const cc = document.getElementById('charCount');
    if (cc) cc.textContent = ta.value.length;
  };
  recognition.onerror = e => { toast('Voice error: ' + e.error, 'err'); stopVoice(vbarId); };
  recognition.onend   = () => stopVoice(vbarId);
}

function toggleVoice(taId, vbarId) {
  if (!recognition) { toast('Web Speech API not supported. Use Chrome/Edge.', 'err'); return; }
  if (isRec) { stopVoice(vbarId); return; }
  isRec = true;
  recognition.start();
  document.getElementById(vbarId)?.classList.remove('hidden');
  document.querySelectorAll('.btn-voice').forEach(b => b.classList.add('rec'));
  document.querySelectorAll('.voice-label').forEach(s => s.textContent = 'Stop');
}

function stopVoice(vbarId) {
  isRec = false;
  try { recognition?.stop(); } catch {}
  document.getElementById(vbarId)?.classList.add('hidden');
  document.querySelectorAll('.btn-voice').forEach(b => b.classList.remove('rec'));
  document.querySelectorAll('.voice-label').forEach(s => s.textContent = 'Voice');
}

/* Table helpers */
function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

function reviewRowHTML(r, i) {
  const asps = (r.aspects || []).map(a => `<span class="asp ${a.sentiment}">${a.aspect}</span>`).join('');
  const date = new Date(r.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const bmap = { positive: 'b-pos', negative: 'b-neg', neutral: 'b-neu' };
  return `<tr class="row-in" style="animation-delay:${i * .04}s">
    <td><div class="rv-text" title="${esc(r.original_text)}">${esc(r.original_text)}</div>${r.translated_text ? `<div class="rv-trans">→ ${esc(r.translated_text)}</div>` : ''}</td>
    <td><span class="badge ${bmap[r.sentiment] || 'b-neu'}">${r.sentiment}</span><div class="conf">${(r.confidence * 100).toFixed(0)}%</div></td>
    <td><div class="asp-wrap">${asps || '<span class="asp neutral">general</span>'}</div></td>
    <td><span class="tag-lang">${r.language || 'en'}</span></td>
    <td><span class="tag-src">${r.source || 'text'}</span></td>
    <td><span class="tag-date">${date}</span></td>
    <td><button class="del-btn" onclick="deleteRow('${r.id}')" title="Delete">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
    </button></td>
  </tr>`;
}

function buildTableHTML(rows) {
  if (!rows.length) return `<div class="empty-state">
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
    <p>No reviews yet.</p></div>`;
  return `<table class="rv-table">
    <thead><tr><th>Review</th><th>Sentiment</th><th>Aspects</th><th>Lang</th><th>Source</th><th>Date</th><th></th></tr></thead>
    <tbody>${rows.map(reviewRowHTML).join('')}</tbody>
  </table>`;
}

/* Chart defaults */
const CHART_COLORS = {
  positive: { bg: 'rgba(5,150,105,.75)',   bd: '#059669' },
  negative: { bg: 'rgba(225,29,72,.75)',   bd: '#e11d48' },
  neutral:  { bg: 'rgba(217,119,6,.75)',   bd: '#d97706' },
};
const CHART_BASE = {
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { labels: { color: '#2d3a5a', font: { family: 'Inter', size: 12 }, boxWidth: 12, padding: 16 } } },
};

function destroyChart(store, key) {
  if (store[key]) { store[key].destroy(); delete store[key]; }
}

function buildPieChart(store, id, dist) {
  destroyChart(store, id);
  const ctx = document.getElementById(id); if (!ctx) return;
  const keys = Object.keys(dist).filter(k => dist[k] > 0);
  const vals = keys.map(k => dist[k]);
  if (!vals.length) return;
  store[id] = new Chart(ctx, {
    type: 'doughnut',
    data: { labels: keys.map(cap), datasets: [{ data: vals, backgroundColor: keys.map(k => CHART_COLORS[k]?.bg || '#94a3b8'), borderColor: keys.map(k => CHART_COLORS[k]?.bd || '#94a3b8'), borderWidth: 2, hoverOffset: 8 }] },
    options: { ...CHART_BASE, cutout: '65%', plugins: { ...CHART_BASE.plugins, tooltip: { callbacks: { label: c => ` ${c.label}: ${c.raw} (${((c.raw / vals.reduce((a,b)=>a+b,0))*100).toFixed(1)}%)` } } } }
  });
}

function buildBarChart(store, id, ab) {
  destroyChart(store, id);
  const ctx = document.getElementById(id); if (!ctx) return;
  const asp = Object.keys(ab); if (!asp.length) return;
  store[id] = new Chart(ctx, {
    type: 'bar',
    data: { labels: asp.map(cap), datasets: [
      { label: 'Positive', data: asp.map(a => ab[a].positive || 0), backgroundColor: 'rgba(5,150,105,.7)',  borderColor: '#059669', borderWidth: 1, borderRadius: 6 },
      { label: 'Negative', data: asp.map(a => ab[a].negative || 0), backgroundColor: 'rgba(225,29,72,.7)',  borderColor: '#e11d48', borderWidth: 1, borderRadius: 6 },
      { label: 'Neutral',  data: asp.map(a => ab[a].neutral  || 0), backgroundColor: 'rgba(217,119,6,.7)',  borderColor: '#d97706', borderWidth: 1, borderRadius: 6 },
    ]},
    options: { ...CHART_BASE, scales: { x: { ticks: { color: '#2d3a5a', font: { size: 11 } }, grid: { color: 'rgba(99,102,241,.06)' } }, y: { ticks: { color: '#2d3a5a', font: { size: 11 } }, grid: { color: 'rgba(99,102,241,.1)' }, beginAtZero: true } } }
  });
}

function buildLineChart(store, id, trends) {
  destroyChart(store, id);
  const ctx = document.getElementById(id); if (!ctx || !trends.length) return;
  const lo = (c, a) => ({ borderColor: c, backgroundColor: `${c}${Math.round(a*255).toString(16).padStart(2,'0')}`, borderWidth: 2.5, pointRadius: 4, pointHoverRadius: 7, tension: .4, fill: true });
  store[id] = new Chart(ctx, {
    type: 'line',
    data: { labels: trends.map(t => t.date.slice(5)), datasets: [
      { label: 'Positive', data: trends.map(t => t.positive), ...lo('#059669', .1) },
      { label: 'Negative', data: trends.map(t => t.negative), ...lo('#e11d48', .1) },
      { label: 'Neutral',  data: trends.map(t => t.neutral),  ...lo('#d97706', .1) },
    ]},
    options: { ...CHART_BASE, scales: { x: { ticks: { color: '#2d3a5a', font: { size: 11 } }, grid: { color: 'rgba(99,102,241,.06)' } }, y: { ticks: { color: '#2d3a5a', font: { size: 11 } }, grid: { color: 'rgba(99,102,241,.1)' }, beginAtZero: true } } }
  });
}

function buildRadarChart(store, id, ab) {
  destroyChart(store, id);
  const ctx = document.getElementById(id); if (!ctx) return;
  const asp = Object.keys(ab); if (!asp.length) return;
  store[id] = new Chart(ctx, {
    type: 'radar',
    data: { labels: asp.map(cap), datasets: [
      { label: 'Positive', data: asp.map(a => ab[a].positive || 0), backgroundColor: 'rgba(5,150,105,.15)', borderColor: '#059669', borderWidth: 2, pointBackgroundColor: '#059669' },
      { label: 'Negative', data: asp.map(a => ab[a].negative || 0), backgroundColor: 'rgba(225,29,72,.15)',  borderColor: '#e11d48', borderWidth: 2, pointBackgroundColor: '#e11d48' },
    ]},
    options: { ...CHART_BASE, scales: { r: { ticks: { color: '#2d3a5a', backdropColor: 'transparent', font: { size: 10 } }, grid: { color: 'rgba(99,102,241,.12)' }, pointLabels: { color: '#2d3a5a', font: { size: 11 } } } } }
  });
}

function buildPieFullChart(store, id, dist) {
  destroyChart(store, id);
  const ctx = document.getElementById(id); if (!ctx) return;
  const keys = Object.keys(dist).filter(k => dist[k] > 0);
  if (!keys.length) return;
  store[id] = new Chart(ctx, {
    type: 'pie',
    data: { labels: keys.map(cap), datasets: [{ data: keys.map(k => dist[k]), backgroundColor: keys.map(k => CHART_COLORS[k]?.bg || '#94a3b8'), borderColor: 'rgba(255,255,255,.05)', borderWidth: 2, hoverOffset: 10 }] },
    options: { ...CHART_BASE }
  });
}

/* Shared submit handler */
async function submitReview(taId, errId, onSuccess) {
  const ta  = document.getElementById(taId);
  const err = document.getElementById(errId);
  const text = ta.value.replace(/\s*\[.*?\]$/, '').trim();
  if (!text) { showErr(err, 'Please enter a review.'); return; }
  hideErr(err);
  showOverlay('Analyzing with BERT…');
  try {
    const result = await apiPost('/analyze', { text, source: 'text' });
    toast(`${cap(result.sentiment)} · ${(result.confidence * 100).toFixed(0)}% confidence`, 'ok');
    ta.value = '';
    const cc = document.getElementById('charCount');
    if (cc) cc.textContent = '0';
    if (onSuccess) onSuccess(result);
  } catch (e) {
    showErr(err, e.message);
    toast(e.message, 'err');
  } finally {
    hideOverlay();
  }
}

async function uploadReviews(inputId, onSuccess) {
  const inp  = document.getElementById(inputId);
  const file = inp.files[0]; if (!file) return;
  const ext  = file.name.split('.').pop().toLowerCase();
  if (!['txt','json','csv'].includes(ext)) {
    toast('Unsupported file type. Use .csv, .txt or .json', 'err');
    inp.value = ''; return;
  }
  showOverlay(`Processing ${file.name}…`);
  try {
    const form = new FormData(); form.append('file', file);
    const result = await apiForm('/upload', form);
    toast(`Uploaded ${result.processed} review${result.processed !== 1 ? 's' : ''} from ${ext.toUpperCase()}`, 'ok');
    if (onSuccess) onSuccess(result);
  } catch (e) {
    toast('Upload failed: ' + e.message, 'err');
  } finally {
    hideOverlay(); inp.value = '';
  }
}

function showErr(el, msg) { if (el) { el.textContent = msg; el.classList.remove('hidden'); } }
function hideErr(el)       { if (el) el.classList.add('hidden'); }

/* Init all shared behaviours */
function initShared() {
  // ── AUTH GUARD ──────────────────────────
  const token = localStorage.getItem('riq_token');
  if (!token) { window.location.href = 'login.html'; return; }

  // ── TOPBAR AVATAR → profile link ────────
  const avatar = document.querySelector('.tb-avatar');
  if (avatar) {
    const user = JSON.parse(localStorage.getItem('riq_user') || '{}');
    if (user.name) {
      const ini = user.name.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
      avatar.textContent = ini;
    }
    avatar.style.cursor = 'pointer';
    avatar.title = 'Profile';
    avatar.addEventListener('click', () => window.location.href = 'profile.html');
  }

  initNav();
  initTilt();
  initRipple();
  initMobileMenu();
}
