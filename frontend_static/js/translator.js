/* ── TRANSLATOR PAGE ────────────────────────────────────── */

const LANG_NAMES = {
  en:'English', fr:'French', es:'Spanish', de:'German', it:'Italian',
  pt:'Portuguese', ar:'Arabic', 'zh-CN':'Chinese', ja:'Japanese', ko:'Korean',
  hi:'Hindi', ru:'Russian', nl:'Dutch', tr:'Turkish', pl:'Polish',
  sv:'Swedish', uk:'Ukrainian', id:'Indonesian', vi:'Vietnamese', th:'Thai',
};
const LANG_FLAGS = {
  en:'🇬🇧', fr:'🇫🇷', es:'🇪🇸', de:'🇩🇪', it:'🇮🇹', pt:'🇵🇹',
  ar:'🇸🇦', 'zh-CN':'🇨🇳', ja:'🇯🇵', ko:'🇰🇷', hi:'🇮🇳', ru:'🇷🇺',
  nl:'🇳🇱', tr:'🇹🇷', pl:'🇵🇱', sv:'🇸🇪', uk:'🇺🇦', id:'🇮🇩',
  vi:'🇻🇳', th:'🇹🇭',
};
const SENT_EMOJI = { positive:'😊', negative:'😞', neutral:'😐' };

let singleResult = null;
let bulkResults  = [];
let bulkFile     = null;

/* ── TAB SWITCH ─────────────────────────── */
function switchTab(tab) {
  document.querySelectorAll('.tr-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.getElementById('tabSingle').style.display = tab === 'single' ? '' : 'none';
  document.getElementById('tabBulk').style.display   = tab === 'bulk'   ? '' : 'none';
}

/* ── SINGLE REVIEW ──────────────────────── */
async function doSingleAnalyze() {
  const inputEl  = document.getElementById('trInput');
  const targetEl = document.getElementById('trTargetLang');
  const text     = inputEl.value.trim();
  if (!text) { toast('Please enter a review first', 'err'); return; }

  const btn = document.getElementById('trAnalyzeBtn');
  btn.disabled = true;
  const orig = btn.innerHTML;
  btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation:spin .7s linear infinite"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>&nbsp;Analyzing…`;

  try {
    const r = await apiPost('/translate', { text, target_lang: targetEl.value });
    singleResult = r;

    // Fill output textarea
    document.getElementById('trOutput').value = r.translated_text || '';

    // Update detected badge
    const src = r.source_language;
    document.getElementById('trDetected').textContent =
      `${LANG_FLAGS[src] || '🌐'} ${LANG_NAMES[src] || src.toUpperCase()}`;

    renderSingleResult(r);
    document.getElementById('trSaveBtn').classList.remove('hidden');
    document.getElementById('trPdfBtn').classList.remove('hidden');
    toast(`${LANG_NAMES[src] || src} → ${LANG_NAMES[targetEl.value] || targetEl.value} · ${r.sentiment}`, 'ok');
  } catch (e) {
    toast('Failed: ' + e.message, 'err');
  } finally {
    btn.disabled = false;
    btn.innerHTML = orig;
  }
}

function renderSingleResult(r) {
  const panel = document.getElementById('trResult');
  panel.classList.remove('hidden');

  // Lang flow
  const src = r.source_language, tgt = r.target_language;
  document.getElementById('trLangFlow').innerHTML =
    `<span>${LANG_FLAGS[src]||'🌐'}</span>
     <span class="lfc">${src}</span>
     <span>${LANG_NAMES[src]||src}</span>
     <span class="arr">→</span>
     <span>${LANG_FLAGS[tgt]||'🌐'}</span>
     <span class="lfc">${tgt}</span>
     <span>${LANG_NAMES[tgt]||tgt}</span>`;

  // Sentiment
  const bmap = { positive:'b-pos', negative:'b-neg', neutral:'b-neu' };
  document.getElementById('trSentEmoji').textContent = SENT_EMOJI[r.sentiment] || '—';
  const badge = document.getElementById('trSentBadge');
  badge.className = `badge ${bmap[r.sentiment]||'b-neu'}`;
  badge.textContent = r.sentiment;
  document.getElementById('trConfText').textContent = `${(r.confidence*100).toFixed(0)}% confidence`;

  // Aspects
  const aspEl = document.getElementById('trAspects');
  aspEl.innerHTML = r.aspects?.length
    ? r.aspects.map(a => `<span class="asp ${a.sentiment}">${a.aspect}</span>`).join('')
    : '<span style="color:var(--t3);font-size:12px">None detected</span>';

  // Text comparison
  const src2 = r.source_language;
  document.getElementById('trOrigLabel').textContent = `Original (${LANG_NAMES[src2]||src2})`;
  document.getElementById('trOrigText').textContent  = r.original_text;
  document.getElementById('trTransText').textContent = r.translated_text || r.original_text;
}

function doSwap() {
  const inp = document.getElementById('trInput');
  const out = document.getElementById('trOutput');
  const tgt = document.getElementById('trTargetLang');
  const tmp = inp.value;
  inp.value = out.value;
  out.value = tmp;
  if (singleResult) {
    const src = singleResult.source_language;
    const opt = tgt.querySelector(`option[value="${src}"]`);
    if (opt) tgt.value = src;
  }
  document.getElementById('trResult').classList.add('hidden');
  document.getElementById('trSaveBtn').classList.add('hidden');
  document.getElementById('trPdfBtn').classList.add('hidden');
  document.getElementById('trDetected').textContent = '🌐 Auto-detect';
  singleResult = null;
  updateCharCount();
}

function clearSingle() {
  document.getElementById('trInput').value  = '';
  document.getElementById('trOutput').value = '';
  document.getElementById('trResult').classList.add('hidden');
  document.getElementById('trSaveBtn').classList.add('hidden');
  document.getElementById('trPdfBtn').classList.add('hidden');
  document.getElementById('trDetected').textContent = '🌐 Auto-detect';
  document.getElementById('trCharCount').textContent = '0';
  singleResult = null;
}

function clearAll() {
  clearSingle();
  clearBulk();
}

function updateCharCount() {
  const v = document.getElementById('trInput')?.value || '';
  const cc = document.getElementById('trCharCount');
  if (cc) cc.textContent = v.length;
}

async function saveSingleReview() {
  if (!singleResult) return;
  showOverlay('Saving…');
  try {
    await apiPost('/analyze', { text: singleResult.original_text, source: 'multilingual' });
    toast('Saved to Reviews!', 'ok');
    document.getElementById('trSaveBtn').classList.add('hidden');
  } catch (e) {
    toast('Save failed: ' + e.message, 'err');
  } finally {
    hideOverlay();
  }
}

/* ── SINGLE PDF ─────────────────────────── */
function downloadSinglePDF() {
  if (!singleResult) return;
  const r = singleResult;
  const src = r.source_language, tgt = r.target_language;
  const html = buildSinglePDFHTML(r, src, tgt);
  printHTML(html, `reviewiq_translation_${src}_to_${tgt}.pdf`);
}

function buildSinglePDFHTML(r, src, tgt) {
  const bmap = { positive:'#059669', negative:'#e11d48', neutral:'#d97706' };
  const color = bmap[r.sentiment] || '#8b5cf6';
  const aspects = (r.aspects||[]).map(a =>
    `<span style="display:inline-block;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;margin:2px;background:${bmap[a.sentiment]||'#8b5cf6'}22;color:${bmap[a.sentiment]||'#8b5cf6'};border:1px solid ${bmap[a.sentiment]||'#8b5cf6'}44">${a.aspect}</span>`
  ).join('');

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
  <style>
    body{font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:0;background:#fff;color:#1a1a2e}
    .header{background:linear-gradient(135deg,#6d28d9,#be185d);color:#fff;padding:32px 40px}
    .header h1{margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px}
    .header p{margin:6px 0 0;opacity:.8;font-size:13px}
    .body{padding:32px 40px}
    .section{margin-bottom:28px}
    .section-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#6d28d9;margin-bottom:12px;padding-bottom:6px;border-bottom:2px solid #6d28d922}
    .lang-flow{display:flex;align-items:center;gap:10px;font-size:14px;margin-bottom:20px;padding:12px 16px;background:#f8f7ff;border-radius:8px;border:1px solid #6d28d922}
    .lang-code{font-family:monospace;font-size:11px;font-weight:700;text-transform:uppercase;background:#6d28d922;color:#6d28d9;padding:2px 8px;border-radius:4px}
    .sentiment-box{display:flex;align-items:center;gap:16px;padding:16px 20px;border-radius:10px;border:2px solid ${color}33;background:${color}11;margin-bottom:16px}
    .sent-emoji{font-size:36px}
    .sent-label{font-size:22px;font-weight:800;color:${color};text-transform:capitalize}
    .sent-conf{font-size:13px;color:#666;margin-top:2px}
    .text-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
    .text-box{padding:14px;background:#f9f9f9;border-radius:8px;border:1px solid #e5e7eb}
    .text-box-label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#999;margin-bottom:6px}
    .text-box-content{font-size:14px;color:#1a1a2e;line-height:1.6}
    .footer{margin-top:40px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#999;display:flex;justify-content:space-between}
  </style></head><body>
  <div class="header">
    <h1>ReviewIQ — Translation &amp; Sentiment Report</h1>
    <p>Generated ${new Date().toLocaleString()}</p>
  </div>
  <div class="body">
    <div class="section">
      <div class="section-title">Language</div>
      <div class="lang-flow">
        <span>${LANG_FLAGS[src]||'🌐'}</span>
        <span class="lang-code">${src}</span>
        <span style="color:#666">${LANG_NAMES[src]||src}</span>
        <span style="color:#6d28d9;font-weight:700;font-size:18px">→</span>
        <span>${LANG_FLAGS[tgt]||'🌐'}</span>
        <span class="lang-code">${tgt}</span>
        <span style="color:#666">${LANG_NAMES[tgt]||tgt}</span>
      </div>
    </div>
    <div class="section">
      <div class="section-title">Sentiment Analysis</div>
      <div class="sentiment-box">
        <span class="sent-emoji">${SENT_EMOJI[r.sentiment]||'—'}</span>
        <div>
          <div class="sent-label">${r.sentiment}</div>
          <div class="sent-conf">${(r.confidence*100).toFixed(1)}% confidence</div>
        </div>
      </div>
      <div><strong style="font-size:12px;color:#666;text-transform:uppercase;letter-spacing:.07em">Detected Aspects</strong><div style="margin-top:8px">${aspects||'<span style="color:#999;font-size:13px">None detected</span>'}</div></div>
    </div>
    <div class="section">
      <div class="section-title">Text</div>
      <div class="text-grid">
        <div class="text-box"><div class="text-box-label">Original (${LANG_NAMES[src]||src})</div><div class="text-box-content">${r.original_text}</div></div>
        <div class="text-box"><div class="text-box-label">Translation (${LANG_NAMES[tgt]||tgt})</div><div class="text-box-content">${r.translated_text||r.original_text}</div></div>
      </div>
    </div>
    <div class="footer"><span>ReviewIQ Intelligence Dashboard</span><span>v2.0 · JSON Storage</span></div>
  </div></body></html>`;
}

/* ── BULK UPLOAD ─────────────────────────── */
function handleBulkFile(file) {
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['csv','txt','json'].includes(ext)) {
    toast('Use .csv, .txt or .json', 'err'); return;
  }
  bulkFile = file;
  document.getElementById('bulkFileInfo').innerHTML =
    `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
     <strong>${file.name}</strong> · ${(file.size/1024).toFixed(1)} KB`;
  document.getElementById('bulkActions').classList.remove('hidden');
  document.getElementById('trDropzone').style.display = 'none';
}

function clearBulk() {
  bulkFile = null; bulkResults = [];
  document.getElementById('bulkActions').classList.add('hidden');
  document.getElementById('bulkProgress').classList.add('hidden');
  document.getElementById('bulkResultsCard').classList.add('hidden');
  document.getElementById('trDropzone').style.display = '';
  document.getElementById('bulkFileInput').value = '';
}

async function doBulkAnalyze() {
  if (!bulkFile) return;
  const targetLang = document.getElementById('bulkTargetLang').value;

  // Upload file to get texts
  showOverlay('Uploading file…');
  let uploadedReviews = [];
  try {
    const form = new FormData(); form.append('file', bulkFile);
    const res = await apiForm('/upload', form);
    uploadedReviews = res.reviews || [];
  } catch (e) {
    toast('Upload failed: ' + e.message, 'err');
    hideOverlay(); return;
  }
  hideOverlay();

  if (!uploadedReviews.length) { toast('No reviews found in file', 'err'); return; }

  // Now translate each one
  bulkResults = [];
  const total = uploadedReviews.length;
  const progress = document.getElementById('bulkProgress');
  const fill     = document.getElementById('bulkProgressFill');
  const ptext    = document.getElementById('bulkProgressText');
  progress.classList.remove('hidden');

  for (let i = 0; i < total; i++) {
    const rv = uploadedReviews[i];
    ptext.textContent = `Translating ${i+1} of ${total}…`;
    fill.style.width  = `${((i+1)/total*100).toFixed(0)}%`;
    try {
      const tr = await apiPost('/translate', {
        text: rv.original_text,
        target_lang: targetLang,
      });
      bulkResults.push({ ...rv, ...tr });
    } catch {
      bulkResults.push({ ...rv, translated_text: '—', sentiment: rv.sentiment, confidence: rv.confidence, aspects: rv.aspects });
    }
  }

  progress.classList.add('hidden');
  renderBulkResults();
  toast(`Analyzed ${total} reviews`, 'ok');
}

function renderBulkResults() {
  const card = document.getElementById('bulkResultsCard');
  card.classList.remove('hidden');

  const total = bulkResults.length;
  const pos   = bulkResults.filter(r => r.sentiment === 'positive').length;
  const neg   = bulkResults.filter(r => r.sentiment === 'negative').length;
  const neu   = bulkResults.filter(r => r.sentiment === 'neutral').length;

  document.getElementById('bulkCount').textContent = `${total} reviews`;
  document.getElementById('bulkStats').innerHTML = `
    <div class="bulk-stat tot"><div class="bulk-stat-val">${total}</div><div class="bulk-stat-lbl">Total</div></div>
    <div class="bulk-stat pos"><div class="bulk-stat-val">${pos}</div><div class="bulk-stat-lbl">Positive</div></div>
    <div class="bulk-stat neg"><div class="bulk-stat-val">${neg}</div><div class="bulk-stat-lbl">Negative</div></div>
    <div class="bulk-stat neu"><div class="bulk-stat-val">${neu}</div><div class="bulk-stat-lbl">Neutral</div></div>`;

  const bmap = { positive:'b-pos', negative:'b-neg', neutral:'b-neu' };
  const tbody = document.getElementById('bulkTableBody');
  tbody.innerHTML = bulkResults.map((r, i) => {
    const asps = (r.aspects||[]).map(a => `<span class="asp ${a.sentiment}">${a.aspect}</span>`).join('');
    return `<tr class="row-in" style="animation-delay:${i*.02}s">
      <td class="tr-num">${String(i+1).padStart(3,'0')}</td>
      <td><div class="tr-orig-cell" title="${esc(r.original_text)}">${esc(r.original_text)}</div></td>
      <td><div class="tr-trans-cell" title="${esc(r.translated_text||'')}">${esc(r.translated_text||'—')}</div></td>
      <td><span class="tag-lang">${r.source_language||r.language||'en'}</span></td>
      <td><span class="badge ${bmap[r.sentiment]||'b-neu'}">${r.sentiment}</span></td>
      <td class="tr-num">${((r.confidence||0)*100).toFixed(0)}%</td>
      <td><div class="asp-wrap">${asps||'<span class="asp neutral">general</span>'}</div></td>
    </tr>`;
  }).join('');
}

/* ── BULK PDF ───────────────────────────── */
function downloadBulkPDF() {
  if (!bulkResults.length) { toast('No results to export', 'err'); return; }
  const html = buildBulkPDFHTML();
  printHTML(html, `reviewiq_bulk_report_${new Date().toISOString().slice(0,10)}.pdf`);
}

function buildBulkPDFHTML() {
  const total = bulkResults.length;
  const pos   = bulkResults.filter(r => r.sentiment === 'positive').length;
  const neg   = bulkResults.filter(r => r.sentiment === 'negative').length;
  const neu   = bulkResults.filter(r => r.sentiment === 'neutral').length;
  const pct   = n => total ? `${((n/total)*100).toFixed(1)}%` : '0%';
  const bmap  = { positive:'#059669', negative:'#e11d48', neutral:'#d97706' };

  const rows = bulkResults.map((r, i) => {
    const asps = (r.aspects||[]).map(a =>
      `<span style="display:inline-block;padding:1px 7px;border-radius:10px;font-size:10px;font-weight:600;margin:1px;background:${bmap[a.sentiment]||'#8b5cf6'}22;color:${bmap[a.sentiment]||'#8b5cf6'}">${a.aspect}</span>`
    ).join('');
    const c = bmap[r.sentiment] || '#8b5cf6';
    return `<tr style="background:${i%2===0?'#fff':'#f9f9f9'}">
      <td style="padding:8px 10px;font-family:monospace;font-size:11px;color:#999;border-bottom:1px solid #f0f0f0">${String(i+1).padStart(3,'0')}</td>
      <td style="padding:8px 10px;font-size:12px;max-width:200px;border-bottom:1px solid #f0f0f0">${r.original_text}</td>
      <td style="padding:8px 10px;font-size:12px;color:#0e7490;font-style:italic;max-width:200px;border-bottom:1px solid #f0f0f0">${r.translated_text||'—'}</td>
      <td style="padding:8px 10px;font-family:monospace;font-size:10px;font-weight:700;text-transform:uppercase;color:#0e7490;border-bottom:1px solid #f0f0f0">${r.source_language||r.language||'en'}</td>
      <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0"><span style="display:inline-block;padding:2px 10px;border-radius:20px;font-size:11px;font-weight:700;text-transform:capitalize;background:${c}22;color:${c};border:1px solid ${c}44">${r.sentiment}</span></td>
      <td style="padding:8px 10px;font-family:monospace;font-size:11px;color:#666;border-bottom:1px solid #f0f0f0">${((r.confidence||0)*100).toFixed(0)}%</td>
      <td style="padding:8px 10px;border-bottom:1px solid #f0f0f0">${asps||'<span style="color:#999;font-size:11px">general</span>'}</td>
    </tr>`;
  }).join('');

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
  <style>
    body{font-family:'Segoe UI',Arial,sans-serif;margin:0;padding:0;background:#fff;color:#1a1a2e}
    .header{background:linear-gradient(135deg,#6d28d9,#be185d);color:#fff;padding:28px 36px}
    .header h1{margin:0;font-size:22px;font-weight:800}
    .header p{margin:5px 0 0;opacity:.8;font-size:12px}
    .body{padding:28px 36px}
    .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:24px}
    .sum-box{padding:14px;border-radius:8px;text-align:center;border:1px solid #e5e7eb}
    .sum-val{font-size:28px;font-weight:800}
    .sum-lbl{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:#666;margin-top:2px}
    table{width:100%;border-collapse:collapse;font-size:12px}
    th{text-align:left;padding:10px 10px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:#666;background:#f8f8f8;border-bottom:2px solid #e5e7eb}
    .footer{margin-top:32px;padding-top:14px;border-top:1px solid #e5e7eb;font-size:11px;color:#999;display:flex;justify-content:space-between}
  </style></head><body>
  <div class="header">
    <h1>ReviewIQ — Bulk Translation &amp; Sentiment Report</h1>
    <p>Generated ${new Date().toLocaleString()} · ${total} reviews analyzed</p>
  </div>
  <div class="body">
    <div class="summary">
      <div class="sum-box"><div class="sum-val" style="color:#6d28d9">${total}</div><div class="sum-lbl">Total</div></div>
      <div class="sum-box"><div class="sum-val" style="color:#10b981">${pos}</div><div class="sum-lbl">Positive (${pct(pos)})</div></div>
      <div class="sum-box"><div class="sum-val" style="color:#f43f5e">${neg}</div><div class="sum-lbl">Negative (${pct(neg)})</div></div>
      <div class="sum-box"><div class="sum-val" style="color:#f59e0b">${neu}</div><div class="sum-lbl">Neutral (${pct(neu)})</div></div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Original Text</th><th>Translation</th><th>Lang</th><th>Sentiment</th><th>Conf.</th><th>Aspects</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="footer"><span>ReviewIQ Intelligence Dashboard</span><span>v2.0 · JSON Storage</span></div>
  </div></body></html>`;
}

/* ── PDF PRINT HELPER ───────────────────── */
function printHTML(html, filename) {
  const win = window.open('', '_blank', 'width=900,height=700');
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
    // win.close(); // let user close after printing
  }, 600);
}

function esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function setApiStatus(ok) {
  const dot = document.getElementById('apiDot');
  const txt = document.getElementById('apiStatus');
  if (dot) dot.className = ok ? 'api-dot' : 'api-dot dead';
  if (txt) txt.textContent = ok ? 'Connected' : 'Offline';
}

/* ── INIT ───────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initShared();

  // Check API
  apiGet('/insights').then(() => setApiStatus(true)).catch(() => setApiStatus(false));

  // Single tab
  document.getElementById('trInput')?.addEventListener('input', updateCharCount);
  document.getElementById('trInput')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) doSingleAnalyze();
  });
  document.getElementById('trAnalyzeBtn')?.addEventListener('click', doSingleAnalyze);
  document.getElementById('trSwapBtn')?.addEventListener('click', doSwap);
  document.getElementById('trClearBtn')?.addEventListener('click', clearSingle);
  document.getElementById('trSaveBtn')?.addEventListener('click', saveSingleReview);
  document.getElementById('trPdfBtn')?.addEventListener('click', downloadSinglePDF);

  // Bulk tab
  document.getElementById('bulkFileInput')?.addEventListener('change', e => handleBulkFile(e.target.files[0]));
  document.getElementById('bulkAnalyzeBtn')?.addEventListener('click', doBulkAnalyze);
  document.getElementById('bulkClearBtn')?.addEventListener('click', clearBulk);
  document.getElementById('bulkPdfBtn')?.addEventListener('click', downloadBulkPDF);

  // Drag & drop
  const dz = document.getElementById('trDropzone');
  dz?.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag-over'); });
  dz?.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
  dz?.addEventListener('drop', e => {
    e.preventDefault(); dz.classList.remove('drag-over');
    handleBulkFile(e.dataTransfer.files[0]);
  });
  dz?.addEventListener('click', () => document.getElementById('bulkFileInput')?.click());
});
