/* ── CONFIG ────────────────────────────────── */
const API = 'http://localhost:8000';
const state = { reviews:[], insights:{}, trends:[], filter:'all', search:'' };
const charts = {};
let recognition = null, isRec = false;

/* ── API ───────────────────────────────────── */
async function req(path, opts={}) {
  const r = await fetch(API+path, opts);
  if (!r.ok) { const e=await r.json().catch(()=>({detail:r.statusText})); throw new Error(e.detail||'Error'); }
  return r.json();
}
const GET  = p => req(p);
const POST = (p,b) => req(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
const FORM = (p,f) => req(p,{method:'POST',body:f});
const DEL  = p => req(p,{method:'DELETE'});

/* ── TOAST ─────────────────────────────────── */
function toast(msg, type='info') {
  const map={ok:'toast-ok',err:'toast-err',info:'toast-info'};
  const ico={ok:'✓',err:'✕',info:'→'};
  const el=document.createElement('div');
  el.className=`toast ${map[type]||'toast-info'}`;
  el.innerHTML=`<span>${ico[type]||'→'}</span><span>${msg}</span>`;
  document.getElementById('toasts').appendChild(el);
  setTimeout(()=>{ el.classList.add('toast-out'); setTimeout(()=>el.remove(),300); },3500);
}

/* ── OVERLAY ───────────────────────────────── */
const showOv=(t='Analyzing…')=>{ document.getElementById('overlayTxt').textContent=t; document.getElementById('overlay').classList.remove('hidden'); };
const hideOv=()=>document.getElementById('overlay').classList.add('hidden');

/* ── COUNTER ANIMATION ─────────────────────── */
function countUp(el, target) {
  const from=parseInt(el.textContent)||0, dur=600, t0=performance.now();
  const tick=now=>{ const p=Math.min((now-t0)/dur,1), e=1-Math.pow(1-p,3); el.textContent=Math.round(from+(target-from)*e); if(p<1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}

/* ── LOAD ALL ──────────────────────────────── */
async function loadAll() {
  try {
    const [ins,tr,rv] = await Promise.all([GET('/insights'),GET('/trends'),GET('/reviews')]);
    state.insights=ins; state.trends=tr; state.reviews=rv.slice().reverse();
    renderAll();
  } catch(e) { toast('Load failed: '+e.message,'err'); }
}

async function refreshMeta() {
  const [ins,tr]=await Promise.all([GET('/insights'),GET('/trends')]);
  state.insights=ins; state.trends=tr;
}

function renderAll() {
  renderStats(); renderCharts(); renderDashTable();
  renderReviewsTable(); renderInsights(); updateBadge();
}

/* ── STATS ─────────────────────────────────── */
function renderStats() {
  const d=state.insights.sentiment_distribution||{}, tot=state.insights.total||0;
  const pct=n=>tot?`${((n/tot)*100).toFixed(0)}%`:'—';
  countUp(document.getElementById('sTotal'),tot);
  countUp(document.getElementById('sPos'),d.positive||0);
  countUp(document.getElementById('sNeg'),d.negative||0);
  countUp(document.getElementById('sNeu'),d.neutral||0);
  document.getElementById('sTotal2').textContent=`${tot} total`;
  document.getElementById('sPos2').textContent=pct(d.positive||0);
  document.getElementById('sNeg2').textContent=pct(d.negative||0);
  document.getElementById('sNeu2').textContent=pct(d.neutral||0);
}
function updateBadge() { document.getElementById('nb-dash').textContent=state.reviews.length; }

/* ── CHARTS ────────────────────────────────── */
const CC={ positive:{bg:'rgba(16,185,129,.75)',bd:'#10b981'}, negative:{bg:'rgba(244,63,94,.75)',bd:'#f43f5e'}, neutral:{bg:'rgba(245,158,11,.75)',bd:'#f59e0b'} };
const BASE={ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ labels:{ color:'#7c8db5', font:{family:'Inter',size:12}, boxWidth:12, padding:16 } } } };

function kill(k){ if(charts[k]){charts[k].destroy();delete charts[k];} }

function mkPie(id,dist) {
  kill(id); const ctx=document.getElementById(id); if(!ctx) return;
  const keys=Object.keys(dist).filter(k=>dist[k]>0), vals=keys.map(k=>dist[k]);
  charts[id]=new Chart(ctx,{ type:'doughnut', data:{ labels:keys.map(cap), datasets:[{ data:vals, backgroundColor:keys.map(k=>CC[k]?.bg||'#94a3b8'), borderColor:keys.map(k=>CC[k]?.bd||'#94a3b8'), borderWidth:2, hoverOffset:8 }] }, options:{ ...BASE, cutout:'65%', plugins:{ ...BASE.plugins, tooltip:{ callbacks:{ label:c=>` ${c.label}: ${c.raw} (${((c.raw/vals.reduce((a,b)=>a+b,0))*100).toFixed(1)}%)` } } } } });
}

function mkBar(id,ab) {
  kill(id); const ctx=document.getElementById(id); if(!ctx) return;
  const asp=Object.keys(ab); if(!asp.length) return;
  charts[id]=new Chart(ctx,{ type:'bar', data:{ labels:asp.map(cap), datasets:[ {label:'Positive',data:asp.map(a=>ab[a].positive||0),backgroundColor:'rgba(16,185,129,.7)',borderColor:'#10b981',borderWidth:1,borderRadius:6}, {label:'Negative',data:asp.map(a=>ab[a].negative||0),backgroundColor:'rgba(244,63,94,.7)',borderColor:'#f43f5e',borderWidth:1,borderRadius:6}, {label:'Neutral',data:asp.map(a=>ab[a].neutral||0),backgroundColor:'rgba(245,158,11,.7)',borderColor:'#f59e0b',borderWidth:1,borderRadius:6} ] }, options:{ ...BASE, scales:{ x:{ticks:{color:'#7c8db5',font:{size:11}},grid:{color:'rgba(255,255,255,.04)'}}, y:{ticks:{color:'#7c8db5',font:{size:11}},grid:{color:'rgba(255,255,255,.06)'},beginAtZero:true} } } });
}

function mkLine(id,trends) {
  kill(id); const ctx=document.getElementById(id); if(!ctx||!trends.length) return;
  const lo=(c,a)=>({borderColor:c,backgroundColor:c.replace(')',`,${a})`).replace('rgb','rgba'),borderWidth:2,pointRadius:4,pointHoverRadius:6,tension:.4,fill:true});
  charts[id]=new Chart(ctx,{ type:'line', data:{ labels:trends.map(t=>t.date.slice(5)), datasets:[ {label:'Positive',data:trends.map(t=>t.positive),...lo('#10b981',.08)}, {label:'Negative',data:trends.map(t=>t.negative),...lo('#f43f5e',.08)}, {label:'Neutral',data:trends.map(t=>t.neutral),...lo('#f59e0b',.08)} ] }, options:{ ...BASE, scales:{ x:{ticks:{color:'#7c8db5',font:{size:11}},grid:{color:'rgba(255,255,255,.04)'}}, y:{ticks:{color:'#7c8db5',font:{size:11}},grid:{color:'rgba(255,255,255,.06)'},beginAtZero:true} } } });
}

function mkRadar(id,ab) {
  kill(id); const ctx=document.getElementById(id); if(!ctx) return;
  const asp=Object.keys(ab); if(!asp.length) return;
  charts[id]=new Chart(ctx,{ type:'radar', data:{ labels:asp.map(cap), datasets:[ {label:'Positive',data:asp.map(a=>ab[a].positive||0),backgroundColor:'rgba(16,185,129,.15)',borderColor:'#10b981',borderWidth:2,pointBackgroundColor:'#10b981'}, {label:'Negative',data:asp.map(a=>ab[a].negative||0),backgroundColor:'rgba(244,63,94,.15)',borderColor:'#f43f5e',borderWidth:2,pointBackgroundColor:'#f43f5e'} ] }, options:{ ...BASE, scales:{ r:{ ticks:{color:'#7c8db5',backdropColor:'transparent',font:{size:10}}, grid:{color:'rgba(255,255,255,.08)'}, pointLabels:{color:'#7c8db5',font:{size:11}} } } } });
}

function mkDough(id,dist) {
  kill(id); const ctx=document.getElementById(id); if(!ctx) return;
  const keys=Object.keys(dist).filter(k=>dist[k]>0);
  charts[id]=new Chart(ctx,{ type:'pie', data:{ labels:keys.map(cap), datasets:[{ data:keys.map(k=>dist[k]), backgroundColor:keys.map(k=>CC[k]?.bg||'#94a3b8'), borderColor:'rgba(255,255,255,.05)', borderWidth:2, hoverOffset:10 }] }, options:{ ...BASE } });
}

function renderCharts() {
  const d=state.insights.sentiment_distribution||{}, ab=state.insights.aspect_breakdown||{};
  mkPie('cPie1',d); mkPie('cPie2',d);
  mkBar('cBar1',ab); mkBar('cBar2',ab);
  mkLine('cLine1',state.trends); mkLine('cLine2',state.trends); mkLine('cLine3',state.trends);
  mkRadar('cRadar',ab); mkDough('cDough',d);
}

/* ── TABLE ─────────────────────────────────── */
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function cap(s){ return s.charAt(0).toUpperCase()+s.slice(1); }

function rowHTML(r,i) {
  const asps=(r.aspects||[]).map(a=>`<span class="asp ${a.sentiment}">${a.aspect}</span>`).join('');
  const date=new Date(r.timestamp).toLocaleDateString('en-US',{month:'short',day:'numeric'});
  const bmap={positive:'b-pos',negative:'b-neg',neutral:'b-neu'};
  return `<tr class="row-in" style="animation-delay:${i*.04}s">
    <td><div class="rv-text" title="${esc(r.original_text)}">${esc(r.original_text)}</div>${r.translated_text?`<div class="rv-trans">→ ${esc(r.translated_text)}</div>`:''}</td>
    <td><span class="badge ${bmap[r.sentiment]||'b-neu'}">${r.sentiment}</span><div class="conf">${(r.confidence*100).toFixed(0)}%</div></td>
    <td><div class="asp-wrap">${asps||'<span class="asp neutral">general</span>'}</div></td>
    <td><span class="tag-lang">${r.language||'en'}</span></td>
    <td><span class="tag-src">${r.source||'text'}</span></td>
    <td><span class="tag-date">${date}</span></td>
    <td><button class="del-btn" onclick="delReview('${r.id}')" title="Delete"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg></button></td>
  </tr>`;
}

function tableHTML(rows) {
  if(!rows.length) return `<div class="empty-state"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><p>No reviews yet. Submit one above.</p></div>`;
  return `<table class="rv-table"><thead><tr><th>Review</th><th>Sentiment</th><th>Aspects</th><th>Lang</th><th>Source</th><th>Date</th><th></th></tr></thead><tbody>${rows.map(rowHTML).join('')}</tbody></table>`;
}

function renderDashTable() {
  const el=document.getElementById('tblDash'); if(!el) return;
  el.innerHTML=tableHTML(state.reviews.slice(0,10));
  document.getElementById('recentCt').textContent=`${state.reviews.length} reviews`;
}

function renderReviewsTable() {
  const rows=state.reviews.filter(r=>{
    const mf=state.filter==='all'||r.sentiment===state.filter;
    const ms=!state.search||r.original_text.toLowerCase().includes(state.search.toLowerCase());
    return mf&&ms;
  });
  const el=document.getElementById('tblReviews'); if(el) el.innerHTML=tableHTML(rows);
  const ct=document.getElementById('rvCount'); if(ct) ct.textContent=`${rows.length} review${rows.length!==1?'s':''}`;
}

/* ── INSIGHTS ──────────────────────────────── */
const ICONS=['📊','✅','⭐','⚠️','🌍','📈'];
function renderInsights() {
  const ins=state.insights.insights||[], el=document.getElementById('insightGrid'); if(!el) return;
  el.innerHTML=ins.length
    ? ins.map((t,i)=>`<div class="insight-card" style="animation-delay:${i*.07}s"><div class="ins-ico">${ICONS[i]||'💡'}</div><p class="ins-txt">${t}</p></div>`).join('')
    : `<div class="card" style="grid-column:1/-1;text-align:center;padding:32px;color:var(--t3)">Submit reviews to generate AI insights.</div>`;

  const langs=state.insights.languages||{}, lc=document.getElementById('langCard'), lch=document.getElementById('langChips');
  if(lc&&lch) {
    const entries=Object.entries(langs).sort((a,b)=>b[1]-a[1]);
    if(entries.length>1){ lc.classList.remove('hidden'); lch.innerHTML=entries.map(([l,c])=>`<div class="lang-chip"><span class="lc-code">${l}</span><span class="lc-ct">${c} review${c!==1?'s':''}</span></div>`).join(''); }
    else lc.classList.add('hidden');
  }
}

/* ── ANALYZE ───────────────────────────────── */
async function analyze(taId, errId) {
  const ta=document.getElementById(taId), err=document.getElementById(errId);
  const text=ta.value.replace(/\s*\[.*?\]$/,'').trim();
  if(!text){ showErr(err,'Please enter a review.'); return; }
  hideErr(err); showOv('Analyzing with BERT…');
  try {
    const r=await POST('/analyze',{text,source:'text'});
    state.reviews.unshift(r);
    toast(`${cap(r.sentiment)} · ${(r.confidence*100).toFixed(0)}% confidence`,'ok');
    ta.value=''; updateCC(taId);
    await refreshMeta(); renderAll();
  } catch(e){ showErr(err,e.message); toast(e.message,'err'); }
  finally{ hideOv(); }
}

async function delReview(id) {
  try {
    await DEL(`/reviews/${id}`);
    state.reviews=state.reviews.filter(r=>r.id!==id);
    await refreshMeta(); renderAll();
    toast('Review deleted','info');
  } catch(e){ toast('Delete failed: '+e.message,'err'); }
}

/* ── FILE UPLOAD ───────────────────────────── */
async function uploadFile(inputId) {
  const inp=document.getElementById(inputId), file=inp.files[0]; if(!file) return;
  showOv(`Processing ${file.name}…`);
  try {
    const form=new FormData(); form.append('file',file);
    const r=await FORM('/upload',form);
    r.reviews.forEach(rv=>state.reviews.unshift(rv));
    await refreshMeta(); renderAll();
    toast(`Uploaded ${r.processed} reviews`,'ok');
  } catch(e){ toast('Upload failed: '+e.message,'err'); }
  finally{ hideOv(); inp.value=''; }
}

/* ── VOICE ─────────────────────────────────── */
function initVoice() {
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition; if(!SR) return;
  recognition=new SR(); recognition.continuous=true; recognition.interimResults=true; recognition.lang='en-US';
  recognition.onresult=e=>{
    let fin='',int='';
    for(let i=e.resultIndex;i<e.results.length;i++){ const t=e.results[i][0].transcript; if(e.results[i].isFinal) fin+=t; else int+=t; }
    const ta=document.getElementById('ta1'); if(!ta) return;
    const base=ta.value.replace(/\s*\[.*?\]$/,'').trimEnd();
    ta.value=fin?base+' '+fin:(int?`${base} [${int}]`:base);
    updateCC('ta1');
  };
  recognition.onerror=e=>{ toast('Voice error: '+e.error,'err'); stopVoice(); };
  recognition.onend=()=>stopVoice();
}

function toggleVoice() {
  if(!recognition){ toast('Web Speech API not supported. Use Chrome/Edge.','err'); return; }
  if(isRec){ stopVoice(); return; }
  isRec=true; recognition.start();
  document.getElementById('vbar1')?.classList.remove('hidden');
  document.querySelectorAll('.btn-voice').forEach(b=>b.classList.add('rec'));
  document.querySelectorAll('.voice-label').forEach(s=>s.textContent='Stop');
}

function stopVoice() {
  isRec=false; try{recognition?.stop();}catch{}
  document.getElementById('vbar1')?.classList.add('hidden');
  document.querySelectorAll('.btn-voice').forEach(b=>b.classList.remove('rec'));
  document.querySelectorAll('.voice-label').forEach(s=>s.textContent='Voice');
  const ta=document.getElementById('ta1'); if(ta) ta.value=ta.value.replace(/\s*\[.*?\]$/,'').trim();
}

/* ── HELPERS ───────────────────────────────── */
function showErr(el,msg){ if(el){el.textContent=msg;el.classList.remove('hidden');} }
function hideErr(el){ if(el) el.classList.add('hidden'); }
function updateCC(id){ const ta=document.getElementById(id),cc=document.getElementById('cc1'); if(ta&&cc) cc.textContent=ta.value.length; }

/* ── NAVIGATION ────────────────────────────── */
const TITLES={dashboard:'Dashboard',reviews:'Reviews',insights:'AI Insights',analytics:'Analytics'};
function nav(page) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  document.getElementById(`page-${page}`)?.classList.add('active');
  document.querySelector(`[data-page="${page}"]`)?.classList.add('active');
  document.getElementById('crumbPage').textContent=TITLES[page]||page;
  setTimeout(()=>renderCharts(),60);
}

/* ── TILT ──────────────────────────────────── */
function initTilt() {
  document.querySelectorAll('[data-tilt]').forEach(c=>{
    c.addEventListener('mousemove',e=>{ const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5; c.style.transform=`perspective(600px) rotateY(${x*8}deg) rotateX(${-y*8}deg) translateY(-3px)`; });
    c.addEventListener('mouseleave',()=>c.style.transform='');
  });
}

/* ── INIT ──────────────────────────────────── */
document.addEventListener('DOMContentLoaded',()=>{
  initVoice(); initTilt(); loadAll();

  // Nav
  document.querySelectorAll('.nav-item').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();nav(el.dataset.page);}));

  // Analyze
  document.getElementById('btnAnalyze1')?.addEventListener('click',()=>analyze('ta1','err1'));
  document.getElementById('btnAnalyze2')?.addEventListener('click',()=>analyze('ta2','err2'));
  document.getElementById('ta1')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)) analyze('ta1','err1');});
  document.getElementById('ta2')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)) analyze('ta2','err2');});

  // Voice
  document.getElementById('btnVoice1')?.addEventListener('click',toggleVoice);
  document.getElementById('btnVoice2')?.addEventListener('click',toggleVoice);

  // Upload
  document.getElementById('file1')?.addEventListener('change',()=>uploadFile('file1'));
  document.getElementById('file2')?.addEventListener('change',()=>uploadFile('file2'));

  // Clear
  document.getElementById('btnClear1')?.addEventListener('click',()=>{document.getElementById('ta1').value='';updateCC('ta1');});

  // Char counter
  document.getElementById('ta1')?.addEventListener('input',()=>updateCC('ta1'));

  // Refresh
  document.getElementById('refreshBtn')?.addEventListener('click',async()=>{
    const b=document.getElementById('refreshBtn'); b.classList.add('spinning');
    await loadAll(); setTimeout(()=>b.classList.remove('spinning'),700);
    toast('Data refreshed','ok');
  });

  // Filter chips
  document.getElementById('filterChips')?.addEventListener('click',e=>{
    const c=e.target.closest('.chip'); if(!c) return;
    document.querySelectorAll('#filterChips .chip').forEach(x=>x.classList.remove('active'));
    c.classList.add('active'); state.filter=c.dataset.f; renderReviewsTable();
  });

  // Review search
  document.getElementById('rvSearch')?.addEventListener('input',e=>{state.search=e.target.value;renderReviewsTable();});

  // Global search
  document.getElementById('globalSearch')?.addEventListener('input',e=>{
    const q=e.target.value; state.search=q;
    if(q){ nav('reviews'); const rs=document.getElementById('rvSearch'); if(rs) rs.value=q; }
    renderReviewsTable();
  });

  // Mobile menu
  document.getElementById('menuBtn')?.addEventListener('click',()=>document.getElementById('sidebar').classList.toggle('open'));

  // Ripple on primary buttons
  document.querySelectorAll('.btn-primary').forEach(btn=>{
    btn.addEventListener('click',function(e){
      const r=document.createElement('span'); r.className='ripple-effect';
      const rect=this.getBoundingClientRect();
      r.style.left=(e.clientX-rect.left-10)+'px'; r.style.top=(e.clientY-rect.top-10)+'px';
      this.appendChild(r); setTimeout(()=>r.remove(),600);
    });
  });
});
