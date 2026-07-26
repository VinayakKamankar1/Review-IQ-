/* ── ANALYTICS PAGE ─────────────────────────────────────── */
const ch = {};

async function loadAnalytics() {
  try {
    const [insights, trends] = await Promise.all([apiGet('/insights'), apiGet('/trends')]);
    const d   = insights.sentiment_distribution || {};
    const ab  = insights.aspect_breakdown || {};
    const tot = insights.total || 0;
    const pct = n => tot ? `${((n / tot) * 100).toFixed(0)}%` : '—';

    countUp(document.getElementById('aTotal'),   tot);
    document.getElementById('aPosRate').textContent = pct(d.positive || 0);
    document.getElementById('aPosAbs').textContent  = `${d.positive || 0} reviews`;
    document.getElementById('aNegRate').textContent = pct(d.negative || 0);
    document.getElementById('aNegAbs').textContent  = `${d.negative || 0} reviews`;
    countUp(document.getElementById('aLangs'), Object.keys(insights.languages || {}).length);

    buildLineChart(ch, 'cLine', trends);
    buildPieFullChart(ch, 'cPie', d);
    buildRadarChart(ch, 'cRadar', ab);
    buildBarChart(ch, 'cBar', ab);
    setApiStatus(true);
  } catch (e) {
    toast('Failed to load: ' + e.message, 'err');
    setApiStatus(false);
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
  loadAnalytics();
  document.getElementById('refreshBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('refreshBtn');
    btn.classList.add('spinning');
    await loadAnalytics();
    setTimeout(() => btn.classList.remove('spinning'), 700);
    toast('Refreshed', 'ok');
  });
});
