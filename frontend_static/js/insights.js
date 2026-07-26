/* ── INSIGHTS PAGE ──────────────────────────────────────── */
const ch = {};
const ICONS = ['📊', '✅', '⭐', '⚠️', '🌍', '📈'];

async function loadInsights() {
  try {
    const [insights, trends] = await Promise.all([apiGet('/insights'), apiGet('/trends')]);
    renderInsightCards(insights.insights || []);
    buildPieChart(ch, 'cPie', insights.sentiment_distribution || {});
    buildBarChart(ch, 'cBar', insights.aspect_breakdown || {});
    buildLineChart(ch, 'cLine', trends);
    renderLanguages(insights.languages || {});
    setApiStatus(true);
  } catch (e) {
    toast('Failed to load: ' + e.message, 'err');
    setApiStatus(false);
  }
}

function renderInsightCards(ins) {
  const el = document.getElementById('insightGrid');
  if (!ins.length) {
    el.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;padding:40px;color:var(--t3)">
      <p style="font-size:32px;margin-bottom:12px">🤔</p>
      <p>No insights yet. Submit some reviews first.</p>
      <a href="reviews.html" style="display:inline-block;margin-top:14px;color:var(--violet);font-size:13px;font-weight:600">Go to Reviews →</a>
    </div>`;
    return;
  }
  el.innerHTML = ins.map((text, i) => `
    <div class="insight-card" style="animation-delay:${i * .07}s">
      <div class="ins-ico">${ICONS[i] || '💡'}</div>
      <p class="ins-txt">${text}</p>
    </div>`).join('');
}

function renderLanguages(langs) {
  const entries = Object.entries(langs).sort((a, b) => b[1] - a[1]);
  const card = document.getElementById('langCard');
  const chips = document.getElementById('langChips');
  if (entries.length > 1) {
    card.classList.remove('hidden');
    chips.innerHTML = entries.map(([l, c]) => `
      <div class="lang-chip">
        <span class="lc-code">${l}</span>
        <span class="lc-ct">${c} review${c !== 1 ? 's' : ''}</span>
      </div>`).join('');
  }
}

function setApiStatus(ok) {
  const dot = document.getElementById('apiDot');
  const txt = document.getElementById('apiStatus');
  if (dot) dot.className = ok ? 'api-dot' : 'api-dot dead';
  if (txt) txt.textContent = ok ? 'Connected' : 'Offline';
}

document.addEventListener('DOMContentLoaded', () => {
  initShared();
  loadInsights();
  document.getElementById('refreshBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('refreshBtn');
    btn.classList.add('spinning');
    await loadInsights();
    setTimeout(() => btn.classList.remove('spinning'), 700);
    toast('Refreshed', 'ok');
  });
});
