/* ── REVIEWS PAGE ───────────────────────────────────────── */
let reviews = [], activeFilter = 'all', searchQ = '';

async function loadReviews() {
  try {
    const data = await apiGet('/reviews');
    reviews = data.slice().reverse();
    renderTable();
    setApiStatus(true);
  } catch (e) {
    toast('Failed to load: ' + e.message, 'err');
    setApiStatus(false);
  }
}

function renderTable() {
  const filtered = reviews.filter(r => {
    const mf = activeFilter === 'all' || r.sentiment === activeFilter;
    const ms = !searchQ || r.original_text.toLowerCase().includes(searchQ.toLowerCase());
    return mf && ms;
  });
  document.getElementById('reviewsTable').innerHTML = buildTableHTML(filtered);
  document.getElementById('rvCount').textContent = `${filtered.length} review${filtered.length !== 1 ? 's' : ''}`;
}

async function deleteRow(id) {
  try {
    await apiDelete(`/reviews/${id}`);
    reviews = reviews.filter(r => r.id !== id);
    renderTable();
    toast('Review deleted', 'info');
  } catch (e) { toast('Delete failed: ' + e.message, 'err'); }
}

function setApiStatus(ok) {
  const dot = document.getElementById('apiDot');
  const txt = document.getElementById('apiStatus');
  if (dot) dot.className = ok ? 'api-dot' : 'api-dot dead';
  if (txt) txt.textContent = ok ? 'Connected' : 'Offline';
}

document.addEventListener('DOMContentLoaded', () => {
  initShared();
  initVoice('reviewTa', 'voiceBar');
  loadReviews();

  document.getElementById('reviewTa')?.addEventListener('input', e => {
    document.getElementById('charCount').textContent = e.target.value.length;
  });
  document.getElementById('reviewTa')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) doAnalyze();
  });
  document.getElementById('btnAnalyze')?.addEventListener('click', doAnalyze);
  document.getElementById('btnVoice')?.addEventListener('click', () => toggleVoice('reviewTa', 'voiceBar'));
  document.getElementById('fileInput')?.addEventListener('change', () => {
    uploadReviews('fileInput', async () => {
      await loadReviews();
    });
  });
  document.getElementById('btnClear')?.addEventListener('click', () => {
    document.getElementById('reviewTa').value = '';
    document.getElementById('charCount').textContent = '0';
  });
  document.getElementById('refreshBtn')?.addEventListener('click', async () => {
    const btn = document.getElementById('refreshBtn');
    btn.classList.add('spinning');
    await loadReviews();
    setTimeout(() => btn.classList.remove('spinning'), 700);
    toast('Refreshed', 'ok');
  });

  // Filter chips
  document.getElementById('filterChips')?.addEventListener('click', e => {
    const chip = e.target.closest('.chip'); if (!chip) return;
    document.querySelectorAll('#filterChips .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    activeFilter = chip.dataset.f;
    renderTable();
  });

  // Search
  document.getElementById('rvSearch')?.addEventListener('input', e => {
    searchQ = e.target.value; renderTable();
  });
  document.getElementById('globalSearch')?.addEventListener('input', e => {
    searchQ = e.target.value;
    const rs = document.getElementById('rvSearch');
    if (rs) rs.value = searchQ;
    renderTable();
  });
});

async function doAnalyze() {
  await submitReview('reviewTa', 'submitErr', async result => {
    reviews.unshift(result);
    renderTable();
  });
}
