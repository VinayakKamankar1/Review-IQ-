/* ── DASHBOARD PAGE ─────────────────────────────────────── */
const ch = {};
let reviews = [], insights = {}, trends = [];
let lastSingleResult = null;
let lastBulkResults  = [];

const SENT_EMOJI = { positive:'😊', negative:'😞', neutral:'😐' };
const SENT_BMAP  = { positive:'b-pos', negative:'b-neg', neutral:'b-neu' };

/* ── LOAD ───────────────────────────────── */
async function loadDashboard() {
  try {
    [insights, trends, reviews] = await Promise.all([
      apiGet('/insights'), apiGet('/trends'), apiGet('/reviews')
    ]);
    reviews = reviews.slice().reverse();
    renderStats();
    buildPieChart(ch, 'cPie', insights.sentiment_distribution || {});
    buildBarChart(ch, 'cBar', insights.aspect_breakdown || {});
    buildLineChart(ch, 'cLine', trends);
    renderTable();
    updateBadge();
    setApiStatus(true);
  } catch (e) {
    toast('Failed to load: ' + e.message, 'err');
    setApiStatus(false);
  }
}

async function refreshCharts() {
  const [ins, tr] = await Promise.all([apiGet('/insights'), apiGet('/trends')]);
  insights = ins; trends = tr;
  renderStats();
  buildPieChart(ch, 'cPie', insights.sentiment_distribution || {});
  buildBarChart(ch, 'cBar', insights.aspect_breakdown || {});
  buildLineChart(ch, 'cLine', trends);
}

function renderStats() {
  const d = insights.sentiment_distribution || {}, tot = insights.total || 0;
  const pct = n => tot ? `${((n / tot) * 100).toFixed(0)}%` : '—';
  countUp(document.getElementById('sTotal'), tot);
  countUp(document.getElementById('sPos'),   d.positive || 0);
  countUp(document.getElementById('sNeg'),   d.negative || 0);
  countUp(document.getElementById('sNeu'),   d.neutral  || 0);
  document.getElementById('sSub0').textContent = `${tot} total`;
  document.getElementById('sSub1').textContent = pct(d.positive || 0);
  document.getElementById('sSub2').textContent = pct(d.negative || 0);
  document.getElementById('sSub3').textContent = pct(d.neutral  || 0);
}

function renderTable() {
  document.getElementById('recentTable').innerHTML = buildTableHTML(reviews.slice(0, 8));
  document.getElementById('recentCount').textContent = `${reviews.length} reviews`;
  document.getElementById('nb-total').textContent = reviews.length;
}

async function deleteRow(id) {
  try {
    await apiDelete(`/reviews/${id}`);
    reviews = reviews.filter(r => r.id !== id);
    await refreshCharts();
    renderTable();
    toast('Review deleted', 'info');
  } catch (e) { toast('Delete failed: ' + e.message, 'err'); }
}

function updateBadge() {
  document.getElementById('nb-total').textContent = reviews.length;
}

function setApiStatus(ok) {
  const dot = document.getElementById('apiDot');
  const txt = document.getElementById('apiStatus');
  if (dot) dot.className = ok ? 'api-dot' : 'api-dot dead';
  if (txt) txt.textContent = ok ? 'Connected' : 'Offline';
}

/* ── SINGLE ANALYZE + OUTPUT PANEL ─────── */
async function doAnalyze() {
  const ta  = document.getElementById('reviewTa');
  const err = document.getElementById('submitErr');
  const text = ta.value.replace(/\s*\[.*?\]$/, '').trim();
  if (!text) { showErr(err, 'Please enter a review.'); return; }
  hideErr(err);
  showOverlay('Analyzing with BERT…');
  try {
    const result = await apiPost('/analyze', { text, source: 'text' });
    lastSingleResult = result;
    reviews.unshift(result);
    ta.value = '';
    document.getElementById('charCount').textContent = '0';
    await refreshCharts();
    renderTable();
    showSingleResult(result);
    toast(`${cap(result.sentiment)} · ${(result.confidence*100).toFixed(0)}% confidence`, 'ok');
  } catch (e) {
    showErr(err, e.message);
    toast(e.message, 'err');
  } finally {
    hideOverlay();
  }
}

function showSingleResult(r) {
  const panel = document.getElementById('dashResult');
  panel.classList.remove('hidden');
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  // Sentiment block
  document.getElementById('drsEmoji').textContent = SENT_EMOJI[r.sentiment] || '—';
  const badge = document.getElementById('drsBadge');
  badge.className = `badge ${SENT_BMAP[r.sentiment] || 'b-neu'}`;
  badge.textContent = r.sentiment;
  document.getElementById('drsConf').textContent = `${(r.confidence*100).toFixed(0)}% confidence`;

  // Details
  document.getElementById('drdLang').textContent   = (r.language || 'en').toUpperCase();
  document.getElementById('drdSource').textContent = r.source || 'text';
  document.getElementById('drdText').textContent   = r.original_text;
  document.getElementById('dashResultTime').textContent =
    new Date(r.timestamp).toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });

  // Aspects
  const aspEl = document.getElementById('drdAspects');
  aspEl.innerHTML = r.aspects?.length
    ? r.aspects.map(a => `<span class="asp ${a.sentiment}">${a.aspect}</span>`).join('')
    : '<span style="color:var(--t3);font-size:12px">None detected</span>';

  // Translation
  const transRow = document.getElementById('drdTransRow');
  if (r.translated_text) {
    transRow.style.display = '';
    document.getElementById('drdTrans').textContent = r.translated_text;
  } else {
    transRow.style.display = 'none';
  }
}

/* ── BULK UPLOAD + RESULTS PANEL ────────── */
async function handleBulkUpload() {
  const inp  = document.getElementById('fileInput');
  const file = inp.files[0]; if (!file) return;
  const ext  = file.name.split('.').pop().toLowerCase();
  if (!['txt','json','csv'].includes(ext)) {
    toast('Use .csv, .txt or .json', 'err'); inp.value = ''; return;
  }
  showOverlay(`Processing ${file.name}…`);
  try {
    const form = new FormData(); form.append('file', file);
    const result = await apiForm('/upload', form);
    lastBulkResults = result.reviews || [];
    result.reviews.forEach(r => reviews.unshift(r));
    await refreshCharts();
    renderTable();
    showBulkResults(lastBulkResults, file.name);
    toast(`Analyzed ${result.processed} reviews from ${ext.toUpperCase()}`, 'ok');
  } catch (e) {
    toast('Upload failed: ' + e.message, 'err');
  } finally {
    hideOverlay(); inp.value = '';
  }
}

function showBulkResults(rows, filename) {
  const card = document.getElementById('bulkDashCard');
  card.classList.remove('hidden');
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  const total = rows.length;
  const pos   = rows.filter(r => r.sentiment === 'positive').length;
  const neg   = rows.filter(r => r.sentiment === 'negative').length;
  const neu   = rows.filter(r => r.sentiment === 'neutral').length;

  document.getElementById('bulkDashCount').textContent = `${total} reviews · ${filename || ''}`;
  document.getElementById('bulkDashStats').innerHTML = `
    <div class="bulk-stat tot"><div class="bulk-stat-val">${total}</div><div class="bulk-stat-lbl">Total</div></div>
    <div class="bulk-stat pos"><div class="bulk-stat-val">${pos}</div><div class="bulk-stat-lbl">Positive</div></div>
    <div class="bulk-stat neg"><div class="bulk-stat-val">${neg}</div><div class="bulk-stat-lbl">Negative</div></div>
    <div class="bulk-stat neu"><div class="bulk-stat-val">${neu}</div><div class="bulk-stat-lbl">Neutral</div></div>`;

  document.getElementById('bulkDashBody').innerHTML = rows.map((r, i) => {
    const asps = (r.aspects||[]).map(a => `<span class="asp ${a.sentiment}">${a.aspect}</span>`).join('');
    return `<tr class="row-in" style="animation-delay:${i*.02}s">
      <td class="tr-num">${String(i+1).padStart(3,'0')}</td>
      <td><div class="tr-orig-cell" title="${esc(r.original_text)}">${esc(r.original_text)}</div></td>
      <td><div class="tr-trans-cell">${r.translated_text ? esc(r.translated_text) : '<span style="color:var(--t3)">—</span>'}</div></td>
      <td><span class="tag-lang">${r.language||'en'}</span></td>
      <td><span class="badge ${SENT_BMAP[r.sentiment]||'b-neu'}">${r.sentiment}</span></td>
      <td class="tr-num">${((r.confidence||0)*100).toFixed(0)}%</td>
      <td><div class="asp-wrap">${asps||'<span class="asp neutral">general</span>'}</div></td>
    </tr>`;
  }).join('');
}

/* ── PDF GENERATORS ─────────────────────── */
function printHTML(html) {
  const win = window.open('', '_blank', 'width=960,height=720');
  win.document.write(html); win.document.close(); win.focus();
  setTimeout(() => win.print(), 700);
}

function downloadSinglePDF() {
  if (!lastSingleResult) return;
  const r = lastSingleResult;
  const bmap = { positive:'#059669', negative:'#e11d48', neutral:'#d97706' };
  const c = bmap[r.sentiment] || '#8b5cf6';
  const asps = (r.aspects||[]).map(a =>
    `<span style="display:inline-block;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;margin:2px;background:${bmap[a.sentiment]||'#8b5cf6'}22;color:${bmap[a.sentiment]||'#8b5cf6'};border:1px solid ${bmap[a.sentiment]||'#8b5cf6'}44">${a.aspect}</span>`
  ).join('');

  printHTML(`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Segoe UI',Arial,sans-serif;background:#fff;color:#1a1a2e}
    .hdr{background:linear-gradient(135deg,#6d28d9,#be185d);color:#fff;padding:32px 40px}
    .hdr h1{font-size:22px;font-weight:800;margin-bottom:4px}
    .hdr p{font-size:12px;opacity:.8}
    .body{padding:32px 40px}
    .sec-title{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#6d28d9;margin-bottom:10px;padding-bottom:6px;border-bottom:2px solid #6d28d922}
    .sec{margin-bottom:24px}
    .sent-box{display:flex;align-items:center;gap:20px;padding:18px 22px;border-radius:10px;background:${c}11;border:2px solid ${c}33;margin-bottom:16px}
    .sent-emoji{font-size:40px}
    .sent-label{font-size:24px;font-weight:800;color:${c};text-transform:capitalize}
    .sent-conf{font-size:13px;color:#666;margin-top:3px}
    .info-grid{display:grid;grid-template-columns:100px 1fr;gap:8px 16px;font-size:13px}
    .info-label{font-weight:700;color:#666;font-size:11px;text-transform:uppercase;letter-spacing:.06em;padding-top:2px}
    .info-val{color:#1a1a2e;line-height:1.5}
    .review-box{background:#f8f7ff;border-radius:8px;padding:14px 16px;font-size:14px;line-height:1.7;color:#1a1a2e;border-left:4px solid #6d28d9;margin-top:8px}
    .footer{margin-top:36px;padding-top:14px;border-top:1px solid #e5e7eb;font-size:11px;color:#999;display:flex;justify-content:space-between}
  </style></head><body>
  <div class="hdr">
    <h1>ReviewIQ — Sentiment Analysis Report</h1>
    <p>Generated ${new Date().toLocaleString()}</p>
  </div>
  <div class="body">
    <div class="sec">
      <div class="sec-title">Sentiment Result</div>
      <div class="sent-box">
        <span class="sent-emoji">${SENT_EMOJI[r.sentiment]||'—'}</span>
        <div><div class="sent-label">${r.sentiment}</div><div class="sent-conf">${(r.confidence*100).toFixed(1)}% confidence</div></div>
      </div>
    </div>
    <div class="sec">
      <div class="sec-title">Details</div>
      <div class="info-grid">
        <span class="info-label">Language</span><span class="info-val">${(r.language||'en').toUpperCase()}</span>
        <span class="info-label">Source</span><span class="info-val">${r.source||'text'}</span>
        <span class="info-label">Date</span><span class="info-val">${new Date(r.timestamp).toLocaleString()}</span>
        <span class="info-label">Aspects</span><span class="info-val">${asps||'<span style="color:#999">None detected</span>'}</span>
        ${r.translated_text ? `<span class="info-label">Translated</span><span class="info-val">${r.translated_text}</span>` : ''}
      </div>
    </div>
    <div class="sec">
      <div class="sec-title">Review Text</div>
      <div class="review-box">${r.original_text}</div>
    </div>
    <div class="footer"><span>ReviewIQ Intelligence Dashboard</span><span>v2.0 · JSON Storage</span></div>
  </div></body></html>`);
}

function downloadBulkPDF() {
  if (!lastBulkResults.length) { toast('No bulk results to export', 'err'); return; }
  const rows = lastBulkResults;
  const total = rows.length;
  const pos   = rows.filter(r => r.sentiment === 'positive').length;
  const neg   = rows.filter(r => r.sentiment === 'negative').length;
  const neu   = rows.filter(r => r.sentiment === 'neutral').length;
  const pct   = n => total ? `${((n/total)*100).toFixed(1)}%` : '0%';
  const bmap  = { positive:'#059669', negative:'#e11d48', neutral:'#d97706' };

  const tableRows = rows.map((r, i) => {
    const asps = (r.aspects||[]).map(a =>
      `<span style="display:inline-block;padding:1px 7px;border-radius:10px;font-size:10px;font-weight:600;margin:1px;background:${bmap[a.sentiment]||'#8b5cf6'}22;color:${bmap[a.sentiment]||'#8b5cf6'}">${a.aspect}</span>`
    ).join('');
    const c = bmap[r.sentiment] || '#8b5cf6';
    return `<tr style="background:${i%2===0?'#fff':'#f9f9f9'}">
      <td style="padding:8px 10px;font-family:monospace;font-size:11px;color:#999;border-bottom:1px solid #f0f0f0;white-space:nowrap">${String(i+1).padStart(3,'0')}</td>
      <td style="padding:8px 10px;font-size:12px;max-width:220px;border-bottom:1px solid #f0f0f0;word-break:break-word">${r.original_text}</td>
      <td style="padding:8px 10px;font-size:12px;color:#0e7490;font-style:italic;max-width:220px;border-bottom:1px solid #f0f0f0;word-break:break-word">${r.translated_text||'—'}</td>
      <td style="padding:8px 10px;font-family:monospace;font-size:10px;font-weight:700;text-transform:uppercase;color:#0e7490;border-bottom:1px solid #f0f0f0;white-space:nowrap">${r.language||'en'}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0;white-space:nowrap"><span style="display:inline-block;padding:2px 10px;border-radius:20px;font-size:11px;font-weight:700;text-transform:capitalize;background:${c}22;color:${c};border:1px solid ${c}44">${r.sentiment}</span></td>
      <td style="padding:8px 10px;font-family:monospace;font-size:11px;color:#666;border-bottom:1px solid #f0f0f0;white-space:nowrap">${((r.confidence||0)*100).toFixed(0)}%</td>
      <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0">${asps||'<span style="color:#999;font-size:11px">general</span>'}</td>
    </tr>`;
  }).join('');

  printHTML(`<!DOCTYPE html><html><head><meta charset="UTF-8"/>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Segoe UI',Arial,sans-serif;background:#fff;color:#1a1a2e}
    .hdr{background:linear-gradient(135deg,#6d28d9,#be185d);color:#fff;padding:28px 36px}
    .hdr h1{font-size:20px;font-weight:800;margin-bottom:4px}
    .hdr p{font-size:12px;opacity:.8}
    .body{padding:28px 36px}
    .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px}
    .sum-box{padding:14px;border-radius:8px;text-align:center;border:1px solid #e5e7eb}
    .sum-val{font-size:26px;font-weight:800}
    .sum-lbl{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:#666;margin-top:2px}
    table{width:100%;border-collapse:collapse}
    th{text-align:left;padding:10px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:#666;background:#f8f8f8;border-bottom:2px solid #e5e7eb}
    .footer{margin-top:28px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:11px;color:#999;display:flex;justify-content:space-between}
  </style></head><body>
  <div class="hdr">
    <h1>ReviewIQ — Bulk Sentiment Analysis Report</h1>
    <p>Generated ${new Date().toLocaleString()} · ${total} reviews analyzed</p>
  </div>
  <div class="body">
    <div class="summary">
      <div class="sum-box"><div class="sum-val" style="color:#6d28d9">${total}</div><div class="sum-lbl">Total</div></div>
      <div class="sum-box"><div class="sum-val" style="color:#10b981">${pos}</div><div class="sum-lbl">Positive ${pct(pos)}</div></div>
      <div class="sum-box"><div class="sum-val" style="color:#f43f5e">${neg}</div><div class="sum-lbl">Negative ${pct(neg)}</div></div>
      <div class="sum-box"><div class="sum-val" style="color:#f59e0b">${neu}</div><div class="sum-lbl">Neutral ${pct(neu)}</div></div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Review Text</th><th>Translation</th><th>Lang</th><th>Sentiment</th><th>Conf.</th><th>Aspects</th></tr></thead>
      <tbody>${tableRows}</tbody>
    </table>
    <div class="footer"><span>ReviewIQ Intelligence Dashboard</span><span>v2.0 · JSON Storage</span></div>
  </div></body></html>`);
}

/* ── VIEW ALL MODAL ─────────────────────── */
let modalFilter = 'all', modalSearch = '';

function openViewAll() {
  document.getElementById('modalOverlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  renderModalTable();
}
function closeViewAll() {
  document.getElementById('modalOverlay').classList.add('hidden');
  document.body.style.overflow = '';
}
function renderModalTable() {
  const filtered = reviews.filter(r => {
    const mf = modalFilter === 'all' || r.sentiment === modalFilter;
    const ms = !modalSearch || r.original_text.toLowerCase().includes(modalSearch.toLowerCase());
    return mf && ms;
  });
  document.getElementById('modalTable').innerHTML = buildTableHTML(filtered);
  document.getElementById('modalCount').textContent = `${filtered.length} of ${reviews.length} reviews`;
}

/* ── DOWNLOAD REPORT (CSV/JSON/TXT) ─────── */
function downloadReport(format) {
  if (!reviews.length) { toast('No reviews to export', 'err'); return; }
  if (format === 'csv')  exportCSV();
  if (format === 'json') exportJSON();
  if (format === 'txt')  exportTXT();
  document.getElementById('reportMenu').classList.add('hidden');
}

function exportCSV() {
  const headers = ['ID','Date','Source','Language','Original Text','Translated Text','Sentiment','Confidence %','Aspects'];
  const rows = reviews.map(r => [
    r.id, new Date(r.timestamp).toLocaleString(), r.source||'text', r.language||'en',
    `"${(r.original_text||'').replace(/"/g,'""')}"`,
    `"${(r.translated_text||'').replace(/"/g,'""')}"`,
    r.sentiment, ((r.confidence||0)*100).toFixed(1),
    `"${(r.aspects||[]).map(a=>`${a.aspect}(${a.sentiment})`).join(', ')}"`,
  ]);
  downloadFile('reviewiq_report.csv', [headers.join(','), ...rows.map(r=>r.join(','))].join('\n'), 'text/csv');
  toast('CSV downloaded', 'ok');
}

function exportJSON() {
  downloadFile('reviewiq_report.json', JSON.stringify({ exported_at: new Date().toISOString(), total: reviews.length, summary: insights.sentiment_distribution||{}, reviews }, null, 2), 'application/json');
  toast('JSON downloaded', 'ok');
}

function exportTXT() {
  const d = insights.sentiment_distribution||{}, tot = insights.total||0;
  const pct = n => tot ? `${((n/tot)*100).toFixed(1)}%` : '0%';
  const sep = '─'.repeat(70);
  const lines = [
    '╔══════════════════════════════════════════════════════════════════════╗',
    '║          REVIEWIQ — CUSTOMER SENTIMENT INTELLIGENCE REPORT          ║',
    '╚══════════════════════════════════════════════════════════════════════╝',
    '', `  Generated : ${new Date().toLocaleString()}`, `  Total Reviews : ${tot}`, '',
    sep, '  SENTIMENT SUMMARY', sep,
    `  ✓ Positive  : ${d.positive||0}  (${pct(d.positive||0)})`,
    `  ✗ Negative  : ${d.negative||0}  (${pct(d.negative||0)})`,
    `  ~ Neutral   : ${d.neutral||0}  (${pct(d.neutral||0)})`, '',
  ];
  if (insights.aspect_breakdown) {
    lines.push(sep, '  ASPECT BREAKDOWN', sep);
    Object.entries(insights.aspect_breakdown).forEach(([asp, s]) => {
      lines.push(`  ${cap(asp).padEnd(14)} Pos:${(s.positive||0).toString().padStart(3)}  Neg:${(s.negative||0).toString().padStart(3)}  Neu:${(s.neutral||0).toString().padStart(3)}`);
    });
    lines.push('');
  }
  lines.push(sep, '  INDIVIDUAL REVIEWS', sep, '');
  reviews.forEach((r, i) => {
    lines.push(
      `  [${String(i+1).padStart(3,'0')}] ${new Date(r.timestamp).toLocaleString()}`,
      `       Sentiment : ${r.sentiment.toUpperCase()}  (${((r.confidence||0)*100).toFixed(1)}%)`,
      `       Language  : ${(r.language||'en').toUpperCase()}  |  Source: ${r.source||'text'}`,
      `       Text      : ${r.original_text}`,
    );
    if (r.translated_text) lines.push(`       Translated: ${r.translated_text}`);
    if (r.aspects?.length) lines.push(`       Aspects   : ${r.aspects.map(a=>`${a.aspect}(${a.sentiment})`).join(', ')}`);
    lines.push('');
  });
  lines.push(sep, '  END OF REPORT', sep);
  downloadFile('reviewiq_report.txt', lines.join('\n'), 'text/plain');
  toast('TXT report downloaded', 'ok');
}

function downloadFile(name, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

/* ── INIT ───────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initShared();
  initVoice('reviewTa', 'voiceBar');
  loadDashboard();

  document.getElementById('reviewTa')?.addEventListener('input', e => {
    document.getElementById('charCount').textContent = e.target.value.length;
  });
  document.getElementById('reviewTa')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) doAnalyze();
  });
  document.getElementById('btnAnalyze')?.addEventListener('click', doAnalyze);
  document.getElementById('btnVoice')?.addEventListener('click', () => toggleVoice('reviewTa', 'voiceBar'));
  document.getElementById('fileInput')?.addEventListener('change', handleBulkUpload);
  document.getElementById('btnClear')?.addEventListener('click', () => {
    document.getElementById('reviewTa').value = '';
    document.getElementById('charCount').textContent = '0';
  });
  document.getElementById('refreshBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('refreshBtn');
    btn.classList.add('spinning');
    await loadDashboard();
    setTimeout(() => btn.classList.remove('spinning'), 700);
    toast('Refreshed', 'ok');
  });

  // Single result PDF
  document.getElementById('dashResultPdf')?.addEventListener('click', downloadSinglePDF);

  // Bulk result PDF + close
  document.getElementById('bulkDashPdf')?.addEventListener('click', downloadBulkPDF);
  document.getElementById('bulkDashClose')?.addEventListener('click', () => {
    document.getElementById('bulkDashCard').classList.add('hidden');
  });

  // View All modal
  document.getElementById('btnViewAll')?.addEventListener('click', openViewAll);
  document.getElementById('modalClose')?.addEventListener('click', closeViewAll);
  document.getElementById('modalOverlay')?.addEventListener('click', e => {
    if (e.target === document.getElementById('modalOverlay')) closeViewAll();
  });
  document.getElementById('modalSearch')?.addEventListener('input', e => {
    modalSearch = e.target.value; renderModalTable();
  });
  document.getElementById('modalFilterChips')?.addEventListener('click', e => {
    const chip = e.target.closest('.chip'); if (!chip) return;
    document.querySelectorAll('#modalFilterChips .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active'); modalFilter = chip.dataset.f; renderModalTable();
  });

  // Report download menu
  document.getElementById('btnDownloadReport')?.addEventListener('click', () => {
    document.getElementById('reportMenu').classList.toggle('hidden');
  });
  document.querySelectorAll('[data-format]').forEach(btn => {
    btn.addEventListener('click', () => downloadReport(btn.dataset.format));
  });
  document.addEventListener('click', e => {
    const menu = document.getElementById('reportMenu');
    const btn  = document.getElementById('btnDownloadReport');
    if (menu && !menu.contains(e.target) && e.target !== btn) menu.classList.add('hidden');
  });
});
