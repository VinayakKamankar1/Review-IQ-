/* ── LANGUAGES PAGE ─────────────────────────────────────── */

// Language metadata: code → { name, flag, color }
const LANG_META = {
  en: { name: 'English',    flag: '🇬🇧', color: '#6d28d9' },
  fr: { name: 'French',     flag: '🇫🇷', color: '#be185d' },
  es: { name: 'Spanish',    flag: '🇪🇸', color: '#b45309' },
  de: { name: 'German',     flag: '🇩🇪', color: '#0e7490' },
  it: { name: 'Italian',    flag: '🇮🇹', color: '#047857' },
  pt: { name: 'Portuguese', flag: '🇵🇹', color: '#be123c' },
  ar: { name: 'Arabic',     flag: '🇸🇦', color: '#92400e' },
  zh: { name: 'Chinese',    flag: '🇨🇳', color: '#9f1239' },
  ja: { name: 'Japanese',   flag: '🇯🇵', color: '#1e40af' },
  ko: { name: 'Korean',     flag: '🇰🇷', color: '#065f46' },
  hi: { name: 'Hindi',      flag: '🇮🇳', color: '#7c3aed' },
  ru: { name: 'Russian',    flag: '🇷🇺', color: '#1d4ed8' },
  nl: { name: 'Dutch',      flag: '🇳🇱', color: '#0369a1' },
  tr: { name: 'Turkish',    flag: '🇹🇷', color: '#b91c1c' },
  pl: { name: 'Polish',     flag: '🇵🇱', color: '#dc2626' },
  sv: { name: 'Swedish',    flag: '🇸🇪', color: '#1d4ed8' },
  uk: { name: 'Ukrainian',  flag: '🇺🇦', color: '#ca8a04' },
  id: { name: 'Indonesian', flag: '🇮🇩', color: '#dc2626' },
  vi: { name: 'Vietnamese', flag: '🇻🇳', color: '#b91c1c' },
  th: { name: 'Thai',       flag: '🇹🇭', color: '#0369a1' },
};

function getLangMeta(code) {
  return LANG_META[code] || { name: code.toUpperCase(), flag: '🌐', color: '#6d28d9' };
}

const ch = {};
let allData = [];
let currentLang = null;
let detailFilter = 'all';
let showTrans = true;

/* ── LOAD ───────────────────────────────── */
async function loadLanguages() {
  try {
    allData = await apiGet('/languages');
    if (!allData.length) {
      showEmpty();
      setApiStatus(true);
      return;
    }
    renderOverview();
    setApiStatus(true);
  } catch (e) {
    toast('Failed to load: ' + e.message, 'err');
    setApiStatus(false);
  }
}

/* ── OVERVIEW ───────────────────────────── */
function renderOverview() {
  const total = allData.reduce((s, l) => s + l.total, 0);
  document.getElementById('totalLangs').textContent   = `${allData.length} language${allData.length !== 1 ? 's' : ''}`;
  document.getElementById('totalReviews').textContent = `${total} reviews`;

  renderSummaryStats();
  renderLangGrid();
  renderDistributionCharts();
}

function renderSummaryStats() {
  const total    = allData.reduce((s, l) => s + l.total, 0);
  const pos      = allData.reduce((s, l) => s + l.positive, 0);
  const neg      = allData.reduce((s, l) => s + l.negative, 0);
  const topLang  = allData[0];
  const meta     = getLangMeta(topLang?.language || 'en');

  document.getElementById('summaryStats').innerHTML = `
    <div class="stat-card sc-violet" data-tilt>
      <div class="sc-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg></div>
      <div class="sc-body"><div class="sc-label">Languages</div><div class="sc-val">${allData.length}</div><div class="sc-sub">detected</div></div>
      <div class="sc-glow"></div>
    </div>
    <div class="stat-card sc-emerald" data-tilt>
      <div class="sc-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div>
      <div class="sc-body"><div class="sc-label">Total Reviews</div><div class="sc-val">${total}</div><div class="sc-sub">across all languages</div></div>
      <div class="sc-glow"></div>
    </div>
    <div class="stat-card sc-rose" data-tilt>
      <div class="sc-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/></svg></div>
      <div class="sc-body"><div class="sc-label">Positive Rate</div><div class="sc-val">${total ? Math.round(pos/total*100) : 0}%</div><div class="sc-sub">${pos} positive reviews</div></div>
      <div class="sc-glow"></div>
    </div>
    <div class="stat-card sc-amber" data-tilt>
      <div class="sc-icon"><span style="font-size:22px">${meta.flag}</span></div>
      <div class="sc-body"><div class="sc-label">Top Language</div><div class="sc-val" style="font-size:20px">${meta.name}</div><div class="sc-sub">${topLang?.total || 0} reviews</div></div>
      <div class="sc-glow"></div>
    </div>`;
  initTilt();
}

function renderLangGrid() {
  const maxTotal = Math.max(...allData.map(l => l.total), 1);
  document.getElementById('langGrid').innerHTML = allData.map(l => {
    const meta = getLangMeta(l.language);
    const pct  = Math.round(l.total / maxTotal * 100);
    return `
    <div class="lang-hero-card" onclick="openLang('${l.language}')" data-tilt>
      <span class="lhc-flag">${meta.flag}</span>
      <div class="lhc-name">${meta.name}</div>
      <span class="lhc-code">${l.language}</span>
      <div class="lhc-count">${l.total} review${l.total !== 1 ? 's' : ''}</div>
      <div class="lhc-bar"><div class="lhc-bar-fill" style="width:${pct}%"></div></div>
      <div class="lhc-sentiments">
        ${l.positive ? `<span class="lhc-sent pos">+${l.positive}</span>` : ''}
        ${l.negative ? `<span class="lhc-sent neg">-${l.negative}</span>` : ''}
        ${l.neutral  ? `<span class="lhc-sent neu">~${l.neutral}</span>`  : ''}
      </div>
      <div class="lhc-glow"></div>
    </div>`;
  }).join('');
  initTilt();
}

function renderDistributionCharts() {
  // Language distribution bar chart
  destroyChart(ch, 'cLangDist');
  const ctx1 = document.getElementById('cLangDist');
  if (ctx1 && allData.length) {
    const colors = allData.map(l => getLangMeta(l.language).color + 'cc');
    ch['cLangDist'] = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: allData.map(l => `${getLangMeta(l.language).flag} ${getLangMeta(l.language).name}`),
        datasets: [{ label: 'Reviews', data: allData.map(l => l.total), backgroundColor: colors, borderColor: colors.map(c => c.slice(0,-2)), borderWidth: 1, borderRadius: 6 }]
      },
      options: { ...CHART_BASE, scales: { x: { ticks: { color: '#7c8db5', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,.04)' } }, y: { ticks: { color: '#7c8db5', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,.06)' }, beginAtZero: true } } }
    });
  }

  // Stacked sentiment by language
  destroyChart(ch, 'cLangSent');
  const ctx2 = document.getElementById('cLangSent');
  if (ctx2 && allData.length) {
    ch['cLangSent'] = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: allData.map(l => `${getLangMeta(l.language).flag} ${getLangMeta(l.language).name}`),
        datasets: [
          { label: 'Positive', data: allData.map(l => l.positive), backgroundColor: 'rgba(16,185,129,.75)', borderRadius: 4 },
          { label: 'Negative', data: allData.map(l => l.negative), backgroundColor: 'rgba(244,63,94,.75)',  borderRadius: 4 },
          { label: 'Neutral',  data: allData.map(l => l.neutral),  backgroundColor: 'rgba(245,158,11,.75)', borderRadius: 4 },
        ]
      },
      options: { ...CHART_BASE, scales: { x: { stacked: true, ticks: { color: '#7c8db5', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,.04)' } }, y: { stacked: true, ticks: { color: '#7c8db5', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,.06)' }, beginAtZero: true } } }
    });
  }
}

/* ── DETAIL VIEW ────────────────────────── */
function openLang(code) {
  const data = allData.find(l => l.language === code);
  if (!data) return;
  currentLang = data;
  detailFilter = 'all';

  // Switch views
  document.getElementById('viewOverview').style.display = 'none';
  document.getElementById('viewDetail').style.display   = 'block';

  const meta = getLangMeta(code);
  document.getElementById('crumbPage').textContent = `Languages / ${meta.name}`;

  // Header
  const pct = n => data.total ? `${Math.round(n / data.total * 100)}%` : '0%';
  document.getElementById('detailHeader').innerHTML = `
    <div class="ldh-flag">${meta.flag}</div>
    <div class="ldh-info">
      <div class="ldh-name">${meta.name}</div>
      <div class="ldh-meta">Language code: <code style="font-family:'JetBrains Mono',monospace;color:var(--violet)">${code}</code> · ${data.total} review${data.total !== 1 ? 's' : ''}</div>
      <div class="ldh-stats">
        <div class="ldh-stat tot"><div class="ldh-stat-val">${data.total}</div><div class="ldh-stat-lbl">Total</div></div>
        <div class="ldh-stat pos"><div class="ldh-stat-val">${data.positive}</div><div class="ldh-stat-lbl">Positive (${pct(data.positive)})</div></div>
        <div class="ldh-stat neg"><div class="ldh-stat-val">${data.negative}</div><div class="ldh-stat-lbl">Negative (${pct(data.negative)})</div></div>
        <div class="ldh-stat neu"><div class="ldh-stat-val">${data.neutral}</div><div class="ldh-stat-lbl">Neutral (${pct(data.neutral)})</div></div>
      </div>
    </div>`;

  // Charts
  buildPieChart(ch, 'cDetailPie', { positive: data.positive, negative: data.negative, neutral: data.neutral });
  buildAspectChartForLang(data.reviews);

  document.getElementById('detailTableTitle').textContent = `${meta.name} Reviews`;
  renderDetailTable();
}

function buildAspectChartForLang(reviews) {
  const ab = {};
  reviews.forEach(r => {
    (r.aspects || []).forEach(a => {
      if (!ab[a.aspect]) ab[a.aspect] = { positive: 0, negative: 0, neutral: 0 };
      ab[a.aspect][a.sentiment] = (ab[a.aspect][a.sentiment] || 0) + 1;
    });
  });
  buildBarChart(ch, 'cDetailBar', ab);
}

function renderDetailTable() {
  if (!currentLang) return;
  const filtered = currentLang.reviews.filter(r =>
    detailFilter === 'all' || r.sentiment === detailFilter
  );
  document.getElementById('detailCount').textContent = `${filtered.length} review${filtered.length !== 1 ? 's' : ''}`;
  document.getElementById('detailTable').innerHTML = buildLangTableHTML(filtered, showTrans);
}

function buildLangTableHTML(rows, showTranslation) {
  if (!rows.length) return `<div class="empty-state">
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
    <p>No reviews match this filter.</p></div>`;

  const bmap = { positive: 'b-pos', negative: 'b-neg', neutral: 'b-neu' };
  return `<table class="rv-table">
    <thead><tr>
      <th>Original Text</th>
      ${showTranslation ? '<th>English Translation</th>' : ''}
      <th>Sentiment</th>
      <th>Aspects</th>
      <th>Source</th>
      <th>Date</th>
    </tr></thead>
    <tbody>${rows.map((r, i) => {
      const asps = (r.aspects || []).map(a => `<span class="asp ${a.sentiment}">${a.aspect}</span>`).join('');
      const date = new Date(r.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      return `<tr class="row-in" style="animation-delay:${i * .03}s">
        <td>
          <div class="rv-original" title="${esc(r.original_text)}">${esc(r.original_text)}</div>
        </td>
        ${showTranslation ? `<td><div class="rv-translated">${r.translated_text ? esc(r.translated_text) : '<span style="color:var(--t3);font-style:normal">—</span>'}</div></td>` : ''}
        <td>
          <span class="badge ${bmap[r.sentiment] || 'b-neu'}">${r.sentiment}</span>
          <div class="conf">${(r.confidence * 100).toFixed(0)}%</div>
        </td>
        <td><div class="asp-wrap">${asps || '<span class="asp neutral">general</span>'}</div></td>
        <td><span class="tag-src">${r.source || 'text'}</span></td>
        <td><span class="tag-date">${date}</span></td>
      </tr>`;
    }).join('')}
    </tbody>
  </table>`;
}

function showEmpty() {
  document.getElementById('langGrid').innerHTML = `
    <div class="lang-empty" style="grid-column:1/-1">
      <span class="emoji">🌍</span>
      <p>No multilingual reviews yet.</p>
      <p style="font-size:12px;margin-top:4px">Submit reviews in different languages to see them grouped here.</p>
      <a href="reviews.html">Go to Reviews →</a>
    </div>`;
  document.getElementById('summaryStats').innerHTML = '';
}

function setApiStatus(ok) {
  const dot = document.getElementById('apiDot');
  const txt = document.getElementById('apiStatus');
  if (dot) dot.className = ok ? 'api-dot' : 'api-dot dead';
  if (txt) txt.textContent = ok ? 'Connected' : 'Offline';
}

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── INIT ───────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initShared();
  loadLanguages();

  // Back button
  document.getElementById('backBtn')?.addEventListener('click', () => {
    document.getElementById('viewDetail').style.display   = 'none';
    document.getElementById('viewOverview').style.display = 'block';
    document.getElementById('crumbPage').textContent = 'Languages';
    currentLang = null;
  });

  // Translation toggle
  document.getElementById('showTranslation')?.addEventListener('change', e => {
    showTrans = e.target.checked;
    renderDetailTable();
  });

  // Detail filter chips
  document.getElementById('detailFilterChips')?.addEventListener('click', e => {
    const chip = e.target.closest('.chip'); if (!chip) return;
    document.querySelectorAll('#detailFilterChips .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    detailFilter = chip.dataset.f;
    renderDetailTable();
  });

  // Refresh
  document.getElementById('refreshBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('refreshBtn');
    btn.classList.add('spinning');
    await loadLanguages();
    if (currentLang) openLang(currentLang.language);
    setTimeout(() => btn.classList.remove('spinning'), 700);
    toast('Refreshed', 'ok');
  });
});
