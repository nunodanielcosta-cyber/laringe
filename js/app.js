import { icon, LOGO } from './icons.js';
import { store, localDay } from './store.js';
import { Mic } from './mic.js';
import { analyze, liveF0, noteName, encodeWav } from './dsp.js';
import { QUESTIONNAIRES, EXERCISES, CATEGORIES, CAT_STYLE, exerciseDuration, norms } from './data.js';

// ---------------- utilidades ----------------
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nf = (v, d = 1) => (v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmtDate = (iso, time = true) => {
  const d = new Date(iso);
  const o = { day: 'numeric', month: 'short' };
  if (time) Object.assign(o, { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleString('pt-PT', o);
};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const dur = (s) => (s < 60 ? `${Math.round(s)} s` : `${mmss(s)} min`);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const view = () => $('#view');
let toastT;
function toast(msg, ic = 'check') {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = icon(ic, 18) + esc(msg);
  document.body.appendChild(t);
  clearTimeout(toastT);
  toastT = setTimeout(() => t.remove(), 2200);
}
function beep(freq = 880, dur = 0.12) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    beep.ctx = beep.ctx || new AC();
    const c = beep.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, c.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur + 0.02);
  } catch (_) {}
  navigator.vibrate && navigator.vibrate(25);
}

// ---------------- gráficos ----------------
function lineChart(pts, o = {}) {
  const w = o.w || 340, h = o.h || 150, pl = 34, pr = 8, pt = 10, pb = 22;
  const ys = pts.filter((p) => p[1] > 0).map((p) => p[1]);
  if (!ys.length) return '';
  let y0 = o.yMin ?? Math.min(...ys), y1 = o.yMax ?? Math.max(...ys);
  if (o.band) { y0 = Math.min(y0, o.band[0]); y1 = Math.max(y1, o.band[1]); }
  const pad = (y1 - y0) * 0.12 || 1; y0 -= pad; y1 += pad;
  const x0 = pts[0][0], x1 = pts[pts.length - 1][0] || 1;
  const X = (x) => pl + ((x - x0) / (x1 - x0 || 1)) * (w - pl - pr);
  const Y = (y) => pt + (1 - (y - y0) / (y1 - y0)) * (h - pt - pb);
  const id = 'c' + Math.random().toString(36).slice(2, 7);
  let d = '', area = '', seg = [];
  const flush = () => {
    if (seg.length > 1) {
      d += 'M' + seg.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('L');
      area += `M${X(seg[0][0]).toFixed(1)},${h - pb}` + seg.map((p) => `L${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('') + `L${X(seg[seg.length - 1][0]).toFixed(1)},${h - pb}Z`;
    }
    seg = [];
  };
  pts.forEach((p) => (p[1] > 0 ? seg.push(p) : flush()));
  flush();
  const ticks = [y0 + pad, (y0 + y1) / 2, y1 - pad];
  const dots = o.dots ? pts.filter((p) => p[1] > 0).map((p) => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3.5" fill="#0b0b14" stroke="url(#${id}l)" stroke-width="2"/>`).join('') : '';
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <defs><linearGradient id="${id}l" x1="0" x2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>
    <linearGradient id="${id}a" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8b5cf6" stop-opacity=".35"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></linearGradient></defs>
    ${o.band ? `<rect x="${pl}" width="${w - pl - pr}" y="${Y(o.band[1])}" height="${Y(o.band[0]) - Y(o.band[1])}" fill="#34d399" opacity=".08"/>` : ''}
    ${ticks.map((t) => `<line x1="${pl}" x2="${w - pr}" y1="${Y(t)}" y2="${Y(t)}" stroke="rgba(255,255,255,.06)"/><text x="${pl - 6}" y="${Y(t) + 4}" fill="#6b6988" font-size="10" text-anchor="end">${Math.round(t)}</text>`).join('')}
    <path d="${area}" fill="url(#${id}a)"/>
    <path d="${d}" fill="none" stroke="url(#${id}l)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
    ${o.xl ? `<text x="${pl}" y="${h - 5}" fill="#6b6988" font-size="10">${o.xl[0]}</text><text x="${w - pr}" y="${h - 5}" fill="#6b6988" font-size="10" text-anchor="end">${o.xl[1]}</text>` : ''}
  </svg>`;
}
function spark(vals, color = '#a78bfa') {
  if (vals.length < 2) return '';
  const w = 120, h = 30, mn = Math.min(...vals), mx = Math.max(...vals);
  const p = vals.map((v, i) => `${((i / (vals.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - mn) / (mx - mn || 1)) * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" width="100%"><polyline points="${p}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function ring(value, max, size = 210, label = '') {
  const sw = size < 120 ? 8 : 14, r = size / 2 - sw, c = 2 * Math.PI * r, f = clamp(value / max, 0, 1);
  const id = 'r' + Math.random().toString(36).slice(2, 7);
  return `<div class="result-ring" style="width:${size}px;height:${size}px${size < 120 ? ';margin:0' : ''}">
    <svg width="${size}" height="${size}" style="transform:rotate(-90deg)">
      <defs><linearGradient id="${id}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset=".5" stop-color="#6366f1"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="rgba(255,255,255,.07)" stroke-width="${sw}" fill="none"/>
      <circle class="ring-arc" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="url(#${id})" stroke-width="${sw}" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-to="${c * (1 - f)}" style="transition:stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)"/>
    </svg>
    <div class="center"><b ${size < 120 ? 'style="font-size:24px"' : ''}>${label || value}</b>${size < 120 ? '' : `<span>de ${max}</span>`}</div>
  </div>`;
}
const animateRings = () => requestAnimationFrame(() => document.querySelectorAll('.ring-arc').forEach((e) => (e.style.strokeDashoffset = e.dataset.to)));

const waveDeco = () => `<svg class="wave" viewBox="0 0 400 70" preserveAspectRatio="none"><path d="M0 40 Q 25 10 50 40 T 100 40 T 150 40 T 200 40 T 250 40 T 300 40 T 350 40 T 400 40" stroke="#fff" stroke-width="2" fill="none"/><path d="M0 50 Q 25 25 50 50 T 100 50 T 150 50 T 200 50 T 250 50 T 300 50 T 350 50 T 400 50" stroke="#fff" stroke-width="1.5" fill="none" opacity=".6"/></svg>`;

// ---------------- avaliação de métricas ----------------
function grade(key, v, sex) {
  const N = norms(sex);
  if (v == null || !isFinite(v)) return 'na';
  switch (key) {
    case 'f0': return v >= N.f0.range[0] && v <= N.f0.range[1] ? 'ok' : 'warn';
    case 'jitter': return v <= 1.04 ? 'ok' : v <= 2 ? 'warn' : 'bad';
    case 'shimmer': return v <= 3.81 ? 'ok' : v <= 6 ? 'warn' : 'bad';
    case 'hnr': return v >= 20 ? 'ok' : v >= 15 ? 'warn' : 'bad';
    case 'mpt': return v >= N.mpt.min ? 'ok' : v >= N.mpt.low ? 'warn' : 'bad';
  }
  return 'na';
}
const GL = { ok: 'Normal', warn: 'Limítrofe', bad: 'Alterado', na: 'n/d' };
function metricCard(key, name, v, unit, ref, d, sex) {
  const g = grade(key, v, sex);
  const N = norms(sex);
  let cls = '', style = '';
  if (key === 'f0') {
    const S = (x) => clamp(((x - 50) / 350) * 100, 0, 100);
    cls = 'band'; style = `--a:${S(N.f0.range[0])}%;--b:${S(N.f0.range[1])}%;--x:${S(v || 0)}%`;
  } else if (key === 'jitter') style = `--okw:${(1.04 / 3) * 100}%;--ww:${(2 / 3) * 100}%;--x:${clamp(((v || 0) / 3) * 100, 2, 98)}%`;
  else if (key === 'shimmer') style = `--okw:38.1%;--ww:60%;--x:${clamp(((v || 0) / 10) * 100, 2, 98)}%`;
  else if (key === 'hnr') { cls = 'inv'; style = `--ww:${(15 / 35) * 100}%;--okw:${(20 / 35) * 100}%;--x:${clamp(((v || 0) / 35) * 100, 2, 98)}%`; }
  else if (key === 'mpt') { cls = 'inv'; style = `--ww:25%;--okw:${(N.mpt.min / 40) * 100}%;--x:${clamp(((v || 0) / 40) * 100, 2, 98)}%`; }
  return `<div class="metric">
    <div class="head"><span class="name">${name}</span><span class="pill ${g}"><span class="dot ${g}"></span>${GL[g]}</span></div>
    <div class="val">${nf(v, d)}<small>${unit}</small></div>
    <div class="ref">${ref}</div>
    ${v != null ? `<div class="gauge ${cls}" style="${style}"><i></i></div>` : ''}
  </div>`;
}

// ---------------- estado ----------------
const S = {
  voice: { mode: 'full', phase: 'idle', trials: [], result: null, wav: null },
  q: null,
  therapyCat: 'all',
  histTab: 'voz',
  histMetric: 'f0',
};
let mic = null, raf = 0, recState = null;

// ---------------- router ----------------
const routes = {
  '': renderHome, home: renderHome, voz: renderVoice, escalas: renderScales, terapia: renderTherapy, historico: renderHistory,
};
function go(h) { location.hash = '#/' + h; }
function current() { return location.hash.replace(/^#\/?/, '').split('/'); }
function render() {
  const [r, arg] = current();
  if (!store.data.profile.onboarded) return renderOnboarding();
  if (r !== 'voz' && mic) stopRecording(true);
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.r === (r || 'home') || (r === '' && t.dataset.r === 'home')));
  $('#tabbar').style.display = r === 'q' ? 'none' : '';
  if (r === 'q') return renderQuestionnaire(arg);
  if (r === 'ex') return renderExercise(arg);
  (routes[r] || renderHome)(arg);
  window.scrollTo(0, 0);
}
function mount(html) {
  view().innerHTML = `<div class="view">${html}</div>`;
  animateRings();
}
const header = (right = '') => `<header class="top">
  <div class="brand">${LOGO(38, 'hd')}<div>Glote<small>Voz &amp; Deglutição</small></div></div>
  <div class="sp"></div>${right}
  <button class="iconbtn" data-act="settings" aria-label="Definições">${icon('settings', 20)}</button>
</header>`;

// ---------------- onboarding ----------------
function renderOnboarding() {
  $('#tabbar').style.display = 'none';
  const sex = store.data.profile.sex || '';
  view().innerHTML = `<div class="view onb">
    <div class="logo-big">${LOGO(120, 'ob')}</div>
    <h1>Glote</h1>
    <p class="subtitle" style="font-size:16px">Laringologia de bolso: analise a sua voz, acompanhe sintomas e treine com exercícios guiados.</p>
    <div class="feat">
      <div>${icon('mic')}Análise acústica: F0, jitter, shimmer, HNR e TMF</div>
      <div>${icon('clipboard')}VHI-10, RSI, EAT-10 e escala GRBAS</div>
      <div>${icon('spark')}Exercícios de voz e deglutição com biofeedback</div>
      <div>${icon('shield')}Dados guardados só no seu dispositivo</div>
    </div>
    <div class="field" style="text-align:left"><label>Como se chama? (opcional)</label><input id="onbName" placeholder="Nome" autocomplete="given-name"></div>
    <div class="field" style="text-align:left"><label>Sexo (para valores de referência)</label>
      <div class="seg" id="onbSex">${[['F', 'Feminino'], ['M', 'Masculino'], ['', 'Não indicar']].map(([k, l]) => `<button data-act="onbsex" data-arg="${k}" class="${sex === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <button class="btn primary block" style="margin-top:22px" data-act="onbdone">Começar ${icon('next', 18)}</button>
    <p class="disclaimer">Ferramenta de apoio e rastreio. Não substitui a avaliação por um médico ORL ou Terapeuta da Fala.</p>
  </div>`;
}

// ---------------- início ----------------
function renderHome() {
  const d = store.data, p = d.profile;
  const h = new Date().getHours();
  const greet = h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite';
  const full = d.analyses.filter((a) => a.type === 'full');
  const mpts = d.analyses.filter((a) => a.type === 'mpt');
  const last = full[0];
  const streak = store.streak(), today = store.today().length;
  const series = (arr, f) => arr.slice(0, 10).reverse().map(f).filter((v) => v != null && isFinite(v));
  const tile = (k, label, v, unit, dd, sp, ic) => {
    const g = grade(k, v, p.sex);
    return `<a class="stat tap" href="#/historico" style="text-decoration:none;color:inherit">
      <div class="k">${icon(ic, 14)}${label}<span class="sp" style="flex:1"></span><span class="dot ${g}"></span></div>
      <div class="v">${nf(v, dd)}<small>${unit}</small></div>
      ${spark(sp)}
    </a>`;
  };
  const exToday = EXERCISES[(new Date().getDate() * 7) % EXERCISES.length];
  const lastScores = Object.values(QUESTIONNAIRES).map((q) => ({ q, s: d.scores.find((x) => x.qid === q.id) })).filter((x) => x.s);

  mount(`${header()}
    <p class="muted small" style="margin:0 2px 4px;font-weight:600">${greet}${p.name ? ', ' + esc(p.name) : ''} 👋</p>
    <h1 class="title" style="margin:0 2px 18px">Como está a sua <span class="grad-text">voz</span> hoje?</h1>
    <div class="hero">
      <h2>Análise vocal em 10 segundos</h2>
      <p>Sustente um "aaa" e obtenha F0, jitter, shimmer e HNR.</p>
      <button class="btn white sm" data-act="nav" data-arg="voz">${icon('mic', 18)} Gravar agora</button>
      ${waveDeco()}
    </div>

    <div class="grid2" style="margin-top:12px">
      <div class="stat"><div class="k">${icon('flame', 14)}Sequência</div><div class="v">${streak}<small>${streak === 1 ? 'dia' : 'dias'}</small></div><div class="small muted" style="margin-top:4px">de treino seguido</div></div>
      <div class="stat"><div class="k">${icon('target', 14)}Hoje</div><div class="v">${today}<small>${today === 1 ? 'exercício' : 'exercícios'}</small></div><div class="small muted" style="margin-top:4px">${today ? 'Excelente! Continue.' : 'Ainda sem treino'}</div></div>
    </div>

    <div class="section">
      <div class="section-h"><h2>Explorar</h2></div>
      <div class="qa">
        ${[
          ['voz', 'Análise acústica', 'F0 · jitter · shimmer · TMF', 'mic', 'linear-gradient(135deg,#8B5CF6,#6366F1)'],
          ['escalas', 'Questionários', 'VHI-10 · RSI · EAT-10 · GRBAS', 'clipboard', 'linear-gradient(135deg,#F59E0B,#EC4899)'],
          ['terapia', 'Terapia vocal', 'Exercícios guiados', 'waves', 'linear-gradient(135deg,#6366F1,#22D3EE)'],
          ['terapia/swallow', 'Deglutição', 'Treino da disfagia', 'drop', 'linear-gradient(135deg,#14B8A6,#22D3EE)'],
        ].map(([r, t, s, ic, g]) => `<button class="card tap" style="text-align:left" data-act="nav" data-arg="${r}"><span class="badge" style="background:${g}">${icon(ic, 22)}</span><div><h3>${t}</h3><p>${s}</p></div></button>`).join('')}
      </div>
    </div>

    <div class="section">
      <div class="section-h"><h2>Os seus indicadores</h2><a href="#/historico">Ver tudo</a></div>
      ${last || mpts.length ? `<div class="grid2">
        ${tile('f0', 'F0 média', last?.f0?.mean, 'Hz', 0, series(full, (a) => a.f0?.mean), 'waves')}
        ${tile('jitter', 'Jitter', last?.jitter?.local, '%', 2, series(full, (a) => a.jitter?.local), 'chart')}
        ${tile('shimmer', 'Shimmer', last?.shimmer?.local, '%', 2, series(full, (a) => a.shimmer?.local), 'chart')}
        ${tile('mpt', 'TMF', mpts[0]?.mpt, 's', 1, series(mpts, (a) => a.mpt), 'timer')}
      </div>` : `<div class="card empty">${icon('mic', 34)}Ainda não há gravações.<br>Faça a sua primeira análise vocal.</div>`}
    </div>

    ${lastScores.length ? `<div class="section"><div class="section-h"><h2>Últimas escalas</h2><a href="#/escalas">Responder</a></div>
      ${lastScores.map(({ q, s }) => { const it = q.interpret(s.score, s.answers); return `<a class="list-item tap" href="#/q/${q.id}" style="text-decoration:none;color:inherit">
        <div class="avatar" style="background:var(--surface2);color:var(--text)">${q.name}</div>
        <div class="grow"><h3>${q.full}</h3><p>${fmtDate(s.date, false)} · ${it.label}</p></div>
        <span class="pill ${it.level}">${q.id === 'grbas' ? it.text.replace('Notação: ', '') : s.score + '/' + q.max}</span></a>`; }).join('')}
    </div>` : ''}

    <div class="section">
      <div class="section-h"><h2>Sugestão de hoje</h2></div>
      ${exCard(exToday)}
    </div>
    <p class="disclaimer">A Glote é uma ferramenta de apoio e monitorização. Os resultados não constituem diagnóstico.<br>Os dados ficam apenas neste dispositivo.</p>
  `);
}

// ---------------- análise de voz ----------------
function renderVoice() {
  const V = S.voice, sex = store.data.profile.sex;
  if (V.phase === 'analyzing') return mount(`${header()}<div class="spinner"></div><p class="subtitle" style="text-align:center">A analisar ciclos glóticos…</p>`);
  if (V.phase === 'result' && V.result) return renderVoiceResult();
  const rec = V.phase === 'rec';
  const isMpt = V.mode === 'mpt';
  const best = V.trials.length ? Math.max(...V.trials) : 0;
  mount(`${header()}
    <h1 class="title">Análise <span class="grad-text">acústica</span></h1>
    <p class="subtitle">${isMpt ? 'Inspire fundo e sustente "aaa" o máximo de tempo possível. Faça 3 tentativas.' : 'Sustente um "aaa" confortável, constante, durante 3 a 5 segundos.'}</p>
    <div class="seg" style="margin-top:18px">
      <button data-act="vmode" data-arg="full" class="${!isMpt ? 'on' : ''}" ${rec ? 'disabled' : ''}>Perturbação vocal</button>
      <button data-act="vmode" data-arg="mpt" class="${isMpt ? 'on' : ''}" ${rec ? 'disabled' : ''}>Tempo máx. fonação</button>
    </div>
    <div class="recorder">
      ${rec ? `<canvas class="live" id="live" style="margin-top:18px"></canvas>
        <div class="livebar"><div><span class="upper">Frequência</span><br><b id="lf">—</b></div><div style="text-align:center"><span class="upper">Nota</span><br><b id="ln">—</b></div><div style="text-align:right"><span class="upper">Tempo</span><br><b id="lt">0,0 s</b></div></div>
        <div class="level"><i id="lv"></i></div>` : ''}
      <button class="mic-btn ${rec ? 'rec' : ''}" data-act="${rec ? 'recstop' : 'recstart'}" aria-label="${rec ? 'Parar' : 'Gravar'}">
        <span class="ring"></span><span class="ring"></span>
        <span class="core">${icon(rec ? 'stop' : 'mic', 44)}</span>
      </button>
      <p class="muted small" style="font-weight:600">${rec ? (isMpt ? 'Toque para parar quando terminar o ar' : 'Toque para parar (após 4–5 s)') : 'Toque para gravar'}</p>
      ${isMpt && V.trials.length ? `<div class="trials" style="margin-top:14px">${V.trials.map((t, i) => `<span class="${t === best ? 'best' : ''}">#${i + 1} · ${nf(t)} s</span>`).join('')}</div>
        ${!rec ? `<button class="btn primary" style="margin-top:16px" data-act="mptsave">${icon('check', 18)} Guardar melhor (${nf(best)} s)</button>` : ''}` : ''}
    </div>
    ${!rec ? `<div class="card howto" style="margin-top:22px">
      <div class="row" style="gap:8px">${icon('info', 18)}<b style="font-size:15px">Para medições fiáveis</b></div>
      <ol>
        <li>Ambiente silencioso; telemóvel a 15–30 cm da boca, sempre à mesma distância.</li>
        <li>Sentado(a), postura relaxada. Inspire normalmente.</li>
        <li>${isMpt ? 'Após inspiração máxima, sustente "aaa" em tom e intensidade habituais até acabar o ar.' : 'Diga "aaa" em tom e intensidade habituais, de forma estável.'}</li>
        <li>Repita em condições semelhantes para comparar a evolução.</li>
      </ol>
    </div>
    <div class="note" style="margin-top:12px">${icon('info', 18)}<span>Os microfones de telemóvel variam. Valores absolutos podem diferir de equipamento clínico (ex.: Praat/MDVP); são mais úteis para acompanhar a sua evolução.</span></div>` : ''}
  `);
  if (rec) startLiveDraw();
}

async function startRecording() {
  if (!Mic.supported()) return toast('Microfone não disponível neste navegador', 'info');
  if (!window.isSecureContext) return toast('É necessário HTTPS para usar o microfone', 'info');
  mic = new Mic();
  recState = { t0: performance.now(), pitch: [], wave: null, rms: 0, f0: 0 };
  try {
    await mic.start((chunk, sr) => {
      const { f0, rms } = liveF0(chunk, sr);
      recState.f0 = f0; recState.rms = rms; recState.wave = chunk;
      recState.pitch.push(f0);
      if (recState.pitch.length > 140) recState.pitch.shift();
    });
  } catch (e) {
    mic = null;
    return toast('Permissão do microfone negada', 'info');
  }
  S.voice.phase = 'rec';
  renderVoice();
}
function startLiveDraw() {
  const cv = $('#live');
  if (!cv) return;
  const dpr = devicePixelRatio || 1;
  cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr;
  const g = cv.getContext('2d');
  const grad = g.createLinearGradient(0, 0, cv.width, 0);
  grad.addColorStop(0, '#a78bfa'); grad.addColorStop(1, '#22d3ee');
  const loop = () => {
    if (!recState) return;
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    // forma de onda
    if (recState.wave) {
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.2 * dpr; g.beginPath();
      const w = recState.wave, step = Math.max(1, Math.floor(w.length / W));
      let pk = 0.05;
      for (let i = 0; i < w.length; i++) pk = Math.max(pk, Math.abs(w[i]));
      for (let x = 0; x < W; x++) { const v = w[x * step] || 0; const y = H / 2 - (v / pk) * H * 0.3; x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    // curva de tom
    const P = recState.pitch, vs = P.filter((v) => v > 0);
    if (vs.length) {
      const md = vs.reduce((a, b) => a + b, 0) / vs.length;
      const mn = Math.min(md * 0.84, ...vs), mx = Math.max(md * 1.19, ...vs);
      g.strokeStyle = grad; g.lineWidth = 3 * dpr; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
      let pen = false;
      P.forEach((v, i) => {
        const x = (i / 139) * W, y = H - ((v - mn) / (mx - mn || 1)) * (H * 0.8) - H * 0.1;
        if (v > 0) { pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; } else pen = false;
      });
      g.stroke();
    }
    const t = (performance.now() - recState.t0) / 1000;
    const lf = $('#lf'), ln = $('#ln'), lt = $('#lt'), lv = $('#lv');
    if (lf) {
      lf.textContent = recState.f0 ? Math.round(recState.f0) + ' Hz' : '—';
      ln.textContent = noteName(recState.f0);
      lt.textContent = nf(t) + ' s';
      lv.style.width = clamp((20 * Math.log10(recState.rms + 1e-6) + 60) / 60 * 100, 0, 100) + '%';
    }
    if (t > 90) return stopRecording();
    raf = requestAnimationFrame(loop);
  };
  cancelAnimationFrame(raf);
  loop();
}
function stopRecording(silent) {
  cancelAnimationFrame(raf);
  if (!mic) return;
  const { samples, sr } = mic.stop();
  mic = null; recState = null;
  if (silent) { S.voice.phase = 'idle'; return; }
  S.voice.phase = 'analyzing';
  renderVoice();
  runAnalysis(samples, sr).then((res) => {
    const V = S.voice;
    if (!res.ok) { V.phase = 'idle'; renderVoice(); return toast(res.error, 'info'); }
    if (V.mode === 'mpt') {
      V.trials.push(+res.mpt.toFixed(1));
      V.phase = 'idle';
      renderVoice();
      if (V.trials.length >= 3) toast('3 tentativas concluídas. Guarde o melhor valor.');
      return;
    }
    if (V.wav) URL.revokeObjectURL(V.wav);
    V.wav = URL.createObjectURL(encodeWav(samples, sr));
    V.result = store.add('analyses', {
      type: 'full', f0: res.f0, jitter: res.jitter, shimmer: res.shimmer, hnr: res.hnr,
      mpt: res.mpt, duration: res.duration, cycles: res.cycles, track: res.track, warnings: res.quality.warnings,
    });
    V.phase = 'result';
    renderVoice();
  });
}
function runAnalysis(samples, sr) {
  return new Promise((resolve) => {
    let done = false;
    const inline = () => setTimeout(() => { if (!done) { done = true; resolve(analyze(samples, sr)); } }, 30);
    try {
      const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      w.onmessage = (e) => { if (!done) { done = true; resolve(e.data); } w.terminate(); };
      w.onerror = () => { w.terminate(); inline(); };
      w.postMessage({ samples, sr });
    } catch (_) { inline(); }
  });
}
function renderVoiceResult(a = S.voice.result, fromHistory = false) {
  const sex = store.data.profile.sex, N = norms(sex);
  const gs = [grade('jitter', a.jitter?.local), grade('shimmer', a.shimmer?.local), grade('hnr', a.hnr)];
  const overall = gs.includes('bad') ? 'bad' : gs.includes('warn') ? 'warn' : gs.every((g) => g === 'na') ? 'na' : 'ok';
  const msg = { ok: 'Parâmetros de perturbação dentro da normalidade.', warn: 'Alguns parâmetros estão no limite da normalidade.', bad: 'Há parâmetros fora dos valores de referência.', na: 'Gravação insuficiente para todos os parâmetros.' }[overall];
  const tr = a.track || [];
  mount(`<header class="top"><button class="iconbtn" data-act="${fromHistory ? 'nav' : 'vnew'}" data-arg="historico">${icon('back', 20)}</button><div class="brand" style="font-size:17px">Resultado</div><div class="sp"></div><span class="muted small">${fmtDate(a.date)}</span></header>
    <div class="card" style="display:flex;gap:14px;align-items:center">
      <div class="avatar ${overall}" style="background:color-mix(in srgb,var(--c) 18%,transparent);color:var(--c)">${icon(overall === 'ok' ? 'check' : 'info', 24)}</div>
      <div><h3 style="font-size:16px">${GL[overall] === 'n/d' ? 'Resultado parcial' : 'Perfil ' + GL[overall].toLowerCase()}</h3><p class="muted small" style="margin-top:3px">${msg}</p></div>
    </div>
    ${(a.warnings || []).length ? `<div style="margin-top:12px">${a.warnings.map((w) => `<div class="warnbox">${icon('info', 18)}<span>${esc(w)}</span></div>`).join('')}</div>` : ''}
    <div class="grid2" style="margin-top:12px">
      ${metricCard('f0', 'F0 média', a.f0?.mean, 'Hz', `Ref. ${N.f0.range[0]}–${N.f0.range[1]} Hz · ${noteName(a.f0?.mean)}`, 0, sex)}
      ${metricCard('jitter', 'Jitter local', a.jitter?.local, '%', 'Normal ≤ 1,04 %', 2, sex)}
      ${metricCard('shimmer', 'Shimmer local', a.shimmer?.local, '%', 'Normal ≤ 3,81 %', 2, sex)}
      ${metricCard('hnr', 'HNR', a.hnr, 'dB', 'Normal ≥ 20 dB', 1, sex)}
    </div>
    ${tr.length ? `<div class="card chartbox" style="margin-top:12px"><div class="row" style="justify-content:space-between;padding:2px 4px 8px"><b style="font-size:14px">Contorno de F0</b><span class="muted tiny">Hz · faixa de referência a verde</span></div>${lineChart(tr, { band: N.f0.range, xl: ['0 s', nf(tr[tr.length - 1][0]) + ' s'] })}</div>` : ''}
    <div class="card" style="margin-top:12px">
      <div class="upper" style="margin-bottom:10px">Detalhe</div>
      ${[
        ['Desvio-padrão F0', nf(a.f0?.sd) + ' Hz · ' + nf(a.f0?.sdSt, 2) + ' st'],
        ['F0 mín. – máx.', `${nf(a.f0?.min, 0)} – ${nf(a.f0?.max, 0)} Hz`],
        ['Jitter absoluto', nf(a.jitter?.abs, 1) + ' µs'],
        ['Jitter RAP', nf(a.jitter?.rap, 2) + ' %'],
        ['Shimmer dB', nf(a.shimmer?.db, 3) + ' dB'],
        ['Shimmer APQ3', nf(a.shimmer?.apq3, 2) + ' %'],
        ['Fonação contínua', nf(a.mpt) + ' s'],
        ['Ciclos analisados', a.cycles ?? '—'],
      ].map(([k, v]) => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);font-size:14px"><span class="muted">${k}</span><b style="font-variant-numeric:tabular-nums">${v}</b></div>`).join('')}
    </div>
    ${!fromHistory && S.voice.wav ? `<div class="card" style="margin-top:12px"><div class="upper" style="margin-bottom:10px">Ouvir gravação</div><audio controls src="${S.voice.wav}" style="width:100%"></audio>
      <button class="btn sm block" style="margin-top:12px" data-act="nav" data-arg="q/grbas">${icon('ear', 18)} Classificar com GRBAS</button></div>` : ''}
    ${!fromHistory ? `<button class="btn primary block" style="margin-top:16px" data-act="vnew">${icon('mic', 18)} Nova gravação</button>` : `<button class="btn danger block" style="margin-top:16px" data-act="del" data-arg="analyses:${a.id}">${icon('trash', 18)} Apagar registo</button>`}
    <p class="disclaimer">Referências: limiares Praat/MDVP para /a/ sustentado em adultos. Interpretar sempre em contexto clínico.</p>
  `);
}

// ---------------- questionários ----------------
function renderScales() {
  const d = store.data;
  mount(`${header()}
    <h1 class="title">Escalas &amp; <span class="grad-text">questionários</span></h1>
    <p class="subtitle">Instrumentos validados para quantificar sintomas e acompanhar a evolução.</p>
    <div class="section">
      ${Object.values(QUESTIONNAIRES).map((q) => {
        const last = d.scores.find((s) => s.qid === q.id);
        const it = last && q.interpret(last.score, last.answers);
        const hist = d.scores.filter((s) => s.qid === q.id).slice(0, 8).reverse().map((s) => s.score);
        const g = { violet: 'linear-gradient(135deg,#8B5CF6,#6366F1)', amber: 'linear-gradient(135deg,#F59E0B,#F97316)', cyan: 'linear-gradient(135deg,#06B6D4,#6366F1)', pink: 'linear-gradient(135deg,#EC4899,#8B5CF6)' }[q.color];
        return `<a class="card tap" href="#/q/${q.id}" style="display:block;text-decoration:none;color:inherit">
          <div class="row"><div class="avatar" style="background:${g}">${q.name.replace('-', '‑')}</div>
          <div style="flex:1;min-width:0"><h3 style="font-size:16px">${q.full}</h3><p class="muted small" style="margin-top:2px">${q.desc}</p></div></div>
          <div class="row" style="margin-top:14px;justify-content:space-between">
            <div class="row" style="gap:8px"><span class="pill na">${q.area}</span><span class="muted tiny">${icon('timer', 13)}</span><span class="muted tiny" style="margin-left:-8px">${q.clinician ? 'Clínico' : q.items.length + ' itens · ' + q.minutes + ' min'}</span></div>
            ${it ? `<span class="pill ${it.level}">${q.id === 'grbas' ? it.text.replace('Notação: ', '') : last.score + '/' + q.max}</span>` : `<span class="link">Iniciar →</span>`}
          </div>
          ${hist.length > 1 ? `<div style="margin-top:10px">${spark(hist)}</div>` : ''}
        </a>`;
      }).join('')}
    </div>
    <div class="note" style="margin-top:16px">${icon('info', 18)}<span>VHI-10 &gt; 11, RSI &gt; 13 e EAT-10 ≥ 3 são considerados alterados. Partilhe os resultados com o seu médico ou terapeuta.</span></div>
  `);
}
function renderQuestionnaire(id) {
  const q = QUESTIONNAIRES[id];
  if (!q) return go('escalas');
  if (q.id === 'grbas') return renderGrbas();
  if (!S.q || S.q.id !== id) S.q = { id, i: 0, ans: [], done: null };
  const st = S.q;
  if (st.done) return renderQResult(q, st.done);
  const i = st.i, n = q.items.length;
  const opts = q.scale
    ? `<div class="scale"><div class="nums" style="grid-template-columns:repeat(${q.options.length},1fr)">${q.options.map((o, k) => `<button class="num ${st.ans[i] === o.v ? 'on' : ''}" style="animation-delay:${k * 30}ms" data-act="qans" data-arg="${o.v}">${o.v}</button>`).join('')}</div>
       <div class="ends"><span>${q.options[0].label}</span><span>${q.options[q.options.length - 1].label}</span></div></div>`
    : `<div class="opts">${q.options.map((o, k) => `<button class="opt ${st.ans[i] === o.v ? 'on' : ''}" style="animation-delay:${k * 40}ms" data-act="qans" data-arg="${o.v}"><span class="n">${o.v}</span>${o.label}</button>`).join('')}</div>`;
  mount(`<div class="qhead" style="padding-top:6px">
      <button class="iconbtn" data-act="qexit">${icon('x', 20)}</button>
      <div class="progress"><i style="width:${(i / n) * 100}%"></i></div>
      <span class="qcount">${i + 1}/${n}</span>
    </div>
    <p class="upper" style="margin-top:26px">${q.name} · ${q.full}</p>
    <p class="muted small" style="margin-top:6px">${q.instr}</p>
    ${q.translation && !q.translation.validated ? `<p class="tiny" style="margin-top:6px;color:var(--amber)">Tradução não validada</p>` : ''}
    <h2 class="question" key="${i}">${esc(q.items[i])}</h2>
    ${opts}
    <div class="row" style="justify-content:space-between;margin-top:22px">
      <button class="btn ghost sm" data-act="qprev" ${i === 0 ? 'disabled' : ''}>${icon('back', 16)} Anterior</button>
      ${st.ans[i] != null ? `<button class="btn sm" data-act="qnext">${i === n - 1 ? 'Ver resultado' : 'Seguinte'} ${icon('next', 16)}</button>` : ''}
    </div>
  `);
}
function renderQResult(q, rec) {
  const it = q.interpret(rec.score, rec.answers);
  mount(`<header class="top"><button class="iconbtn" data-act="qexit">${icon('x', 20)}</button><div class="sp"></div><span class="muted small">${fmtDate(rec.date)}</span></header>
    <p class="upper" style="text-align:center">${q.name} · ${q.full}</p>
    ${ring(rec.score, q.max)}
    <div style="text-align:center"><span class="pill ${it.level}" style="font-size:14px;padding:8px 14px"><span class="dot ${it.level}"></span>${it.label}</span></div>
    <div class="card" style="margin-top:20px"><p style="line-height:1.5;font-size:14.5px">${it.text}</p>${q.cutoff != null ? `<p class="muted small" style="margin-top:10px">Ponto de corte: ${q.id === 'eat10' ? '≥ ' + q.cutoff : '> ' + q.cutoff}. ${q.ref}</p>` : ''}${q.translation ? `<p class="small" style="margin-top:8px;color:${q.translation.validated ? 'var(--muted)' : 'var(--amber)'}">${q.translation.note}</p>` : ''}</div>
    <div class="card" style="margin-top:12px">
      <div class="upper" style="margin-bottom:8px">Respostas</div>
      ${q.items.map((t, k) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--border);align-items:flex-start"><span class="muted small" style="flex:1;line-height:1.4">${k + 1}. ${esc(t)}</span><b style="min-width:20px;text-align:right">${rec.answers[k]}</b></div>`).join('')}
    </div>
    <div class="grid2" style="margin-top:16px"><button class="btn" data-act="qredo">Repetir</button><button class="btn primary" data-act="qexit">Concluir</button></div>
  `);
}
function renderGrbas() {
  if (!S.q || S.q.id !== 'grbas') S.q = { id: 'grbas', ans: { G: 0, R: 0, B: 0, A: 0, S: 0 }, done: null };
  const q = QUESTIONNAIRES.grbas, st = S.q;
  if (st.done) {
    const it = q.interpret(0, st.done.answers);
    return mount(`<header class="top"><button class="iconbtn" data-act="qexit">${icon('x', 20)}</button></header>
      <p class="upper" style="text-align:center">GRBAS · ${q.full}</p>
      <div style="text-align:center;margin:30px 0 10px"><div style="font-size:54px;font-weight:800;letter-spacing:.02em" class="grad-text">${it.text.replace('Notação: ', '')}</div></div>
      <div style="text-align:center"><span class="pill ${it.level}" style="font-size:14px;padding:8px 14px"><span class="dot ${it.level}"></span>${it.label}</span></div>
      <div class="card" style="margin-top:20px">${q.params.map((p) => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border)"><span><b>${p.k}</b> <span class="muted small">${p.name}</span></span><b>${q.levels[st.done.answers[p.k]]}</b></div>`).join('')}</div>
      <button class="btn primary block" style="margin-top:16px" data-act="qexit">Concluir</button>`);
  }
  const wav = S.voice.wav;
  mount(`<header class="top"><button class="iconbtn" data-act="qexit">${icon('x', 20)}</button><div class="brand" style="font-size:17px">GRBAS</div></header>
    <h1 class="title">Avaliação <span class="grad-text">perceptiva</span></h1>
    <p class="subtitle">${q.instr}</p>
    ${wav ? `<div class="card" style="margin-top:16px"><div class="upper" style="margin-bottom:10px">Última gravação</div><audio controls src="${wav}" style="width:100%"></audio></div>`
      : `<div class="note" style="margin-top:16px">${icon('info', 18)}<span>Pode gravar uma amostra em <a class="link" href="#/voz">Análise acústica</a> e voltar aqui para a ouvir.</span></div>`}
    <div style="margin-top:16px">
    ${q.params.map((p) => `<div class="grbas-row"><div class="lt"><span class="L">${p.k}</span><div><b>${p.name}</b><p class="muted small" style="margin-top:2px">${p.desc}</p></div></div>
      <div class="seg">${q.levels.map((l, v) => `<button class="${st.ans[p.k] === v ? 'on' : ''}" data-act="grbas" data-arg="${p.k}:${v}"><b>${v}</b><small>${l}</small></button>`).join('')}</div></div>`).join('')}
    </div>
    <button class="btn primary block" style="margin-top:18px" data-act="grbassave">${icon('check', 18)} Guardar avaliação</button>
    <p class="disclaimer">${q.ref} Destinado a profissionais treinados.</p>
  `);
}

// ---------------- terapia ----------------
function exCard(e) {
  const st = CAT_STYLE[e.cat];
  const cat = CATEGORIES.find((c) => c.id === e.cat).label;
  return `<a class="ex-card tap" href="#/ex/${e.id}" style="text-decoration:none;color:inherit">
    <div class="ex-thumb" style="background:${st.g}">${icon(st.icon, 26)}</div>
    <div style="flex:1;min-width:0"><h3>${e.title}</h3><p>${e.subtitle}</p>
    <div class="ex-meta"><span>${icon('timer', 13)}${exerciseDuration(e)} min</span><span>${cat}</span>${e.pitch ? `<span style="color:#a5b4fc">${icon('waves', 13)}Biofeedback</span>` : ''}</div></div>
    ${icon('next', 18, 'muted')}
  </a>`;
}
function renderTherapy(arg) {
  if (arg) S.therapyCat = arg;
  const list = EXERCISES.filter((e) => S.therapyCat === 'all' || e.cat === S.therapyCat);
  const today = store.today();
  const goal = 3;
  mount(`${header()}
    <h1 class="title">Terapia <span class="grad-text">guiada</span></h1>
    <p class="subtitle">Exercícios baseados na evidência para voz e deglutição, com temporizador e biofeedback de tom.</p>
    <div class="card" style="margin-top:18px;display:flex;align-items:center;gap:16px">
      <div style="flex:none">${ring(Math.min(today.length, goal), goal, 74, today.length + '/' + goal)}</div>
      <div><b style="font-size:16px">Objetivo diário</b><p class="muted small" style="margin-top:3px">${today.length >= goal ? 'Objetivo cumprido! 🎉' : `Faça ${goal - today.length} ${goal - today.length === 1 ? 'exercício' : 'exercícios'} para cumprir o objetivo.`}</p></div>
    </div>
    <div class="chips" style="margin-top:18px">${CATEGORIES.map((c) => `<button class="chip ${S.therapyCat === c.id ? 'on' : ''}" data-act="cat" data-arg="${c.id}">${c.label}</button>`).join('')}</div>
    ${S.therapyCat === 'swallow' ? `<div class="warnbox" style="margin-top:12px">${icon('info', 18)}<span>Exercícios de deglutição devem ser prescritos e acompanhados por Terapeuta da Fala. Não use alimentos sem indicação.</span></div>` : ''}
    <div style="margin-top:12px">${list.map(exCard).join('')}</div>
  `);
}
function renderExercise(id) {
  const e = EXERCISES.find((x) => x.id === id);
  if (!e) return go('terapia');
  $('#tabbar').style.display = 'none';
  const st = CAT_STYLE[e.cat];
  const done = store.data.sessions.filter((s) => s.exId === id);
  const holds = done.filter((s) => s.holds?.length).slice(0, 10).reverse().map((s) => Math.max(...s.holds));
  mount(`<header class="top"><button class="iconbtn" data-act="back">${icon('back', 20)}</button><div class="sp"></div></header>
    <div class="ex-hero" style="background:${st.g}">
      <span class="big">${icon(st.icon, 54)}</span>
      <p class="upper" style="color:rgba(255,255,255,.85);position:relative">${CATEGORIES.find((c) => c.id === e.cat).label}</p>
      <h1>${e.title}</h1><p>${e.subtitle}</p>
    </div>
    <div class="grid2" style="grid-template-columns:repeat(3,1fr);margin-top:12px">
      <div class="stat" style="padding:12px"><div class="k">Duração</div><div class="v" style="font-size:20px">${exerciseDuration(e)}<small>min</small></div></div>
      <div class="stat" style="padding:12px"><div class="k">Repetições</div><div class="v" style="font-size:20px">${e.reps}<small>×</small></div></div>
      <div class="stat" style="padding:12px"><div class="k">Nível</div><div class="v" style="font-size:16px;margin-top:10px">${e.level}</div></div>
    </div>
    <div class="section"><div class="section-h"><h2>Objetivo</h2></div><p class="muted" style="line-height:1.5;font-size:14.5px;margin:0 2px">${e.objective}</p></div>
    <div class="section"><div class="section-h"><h2>Como fazer</h2></div><div class="card" style="padding:8px 16px"><ol class="steps">${e.steps.map((s) => `<li>${s}</li>`).join('')}</ol></div></div>
    <div class="section"><div class="section-h"><h2>Dicas</h2></div><ul class="tips">${e.tips.map((t) => `<li>${t}</li>`).join('')}</ul></div>
    ${e.caution ? `<div class="warnbox" style="margin-top:16px">${icon('info', 18)}<span>Realizar apenas com indicação e supervisão de Terapeuta da Fala. Interrompa se sentir dor, tonturas ou engasgamento.</span></div>` : ''}
    ${holds.length ? `<div class="section"><div class="section-h"><h2>Evolução do tempo</h2><span class="muted small">melhor: ${nf(Math.max(...holds))} s</span></div><div class="card chartbox">${lineChart(holds.map((v, i) => [i, v]), { dots: true, h: 120 })}</div></div>` : ''}
    <p class="muted small" style="margin:18px 2px 0">Realizado ${done.length} ${done.length === 1 ? 'vez' : 'vezes'}${done[0] ? ' · última: ' + fmtDate(done[0].date) : ''}</p>
    <div style="position:sticky;bottom:calc(16px + var(--safe-b));margin-top:18px"><button class="btn primary block" style="height:58px;font-size:16px" data-act="play" data-arg="${e.id}">${icon('play', 18)} Iniciar exercício</button></div>
  `);
}

// ---------------- player ----------------
let P = null;
function openPlayer(id) {
  const e = EXERCISES.find((x) => x.id === id);
  const seq = [];
  for (let r = 0; r < e.reps; r++) e.cycle.forEach((c) => seq.push({ ...c, rep: r }));
  P = { e, seq, i: 0, t: 0, running: true, last: performance.now(), holds: [], start: Date.now(), bio: false, pitch: [], f0: 0 };
  const el = document.createElement('div');
  el.className = 'overlay'; el.id = 'player';
  el.innerHTML = `<div class="inner">
    <div class="row"><button class="iconbtn" data-act="pclose">${icon('x', 20)}</button><div style="flex:1;text-align:center"><b>${e.title}</b><div class="muted tiny" id="prep"></div></div><span style="width:42px"></span></div>
    <div class="player-ring">
      <svg width="270" height="270"><defs><linearGradient id="pg" x1="0" x2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>
        <circle cx="135" cy="135" r="124" stroke="rgba(255,255,255,.07)" stroke-width="8" fill="none"/>
        <circle id="parc" cx="135" cy="135" r="124" stroke="url(#pg)" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="${2 * Math.PI * 124}" stroke-dashoffset="0"/></svg>
      <div class="orb" id="porb"><div><b id="ptime">0</b><span id="pkind"></span></div></div>
    </div>
    <div class="phase" id="pphase"></div>
    <div class="reps" id="preps"></div>
    ${e.pitch ? `<div style="text-align:center;margin-top:16px"><button class="toggle" data-act="bio"><span class="switch" id="bsw"></span>Biofeedback de tom (microfone)</button></div>
      <div class="pitchbox" id="pbox" style="display:none"><div class="row" style="justify-content:space-between"><span class="upper">Tom</span><b id="pnote" style="font-variant-numeric:tabular-nums">—</b></div><canvas id="pcv"></canvas></div>` : ''}
    <div class="ctrls">
      <button class="sec" data-act="pprev">${icon('back', 22)}</button>
      <button class="main" data-act="ptoggle" id="pmain">${icon('pause', 30)}</button>
      <button class="sec" data-act="pskip">${icon('skip', 20)}</button>
    </div>
  </div>`;
  document.body.appendChild(el);
  document.body.style.overflow = 'hidden';
  beep(660);
  P.timer = setInterval(tickPlayer, 100);
  updatePlayer(true);
}
function tickPlayer() {
  if (!P) return;
  const now = performance.now();
  if (P.running) P.t += (now - P.last) / 1000;
  P.last = now;
  const ph = P.seq[P.i];
  if (ph.secs != null && P.t >= ph.secs) return nextPhase();
  updatePlayer();
}
function nextPhase(fromUser) {
  const ph = P.seq[P.i];
  if (ph.secs == null && fromUser !== 'skip') P.holds.push(+P.t.toFixed(1));
  P.i++; P.t = 0;
  if (P.i >= P.seq.length) return finishPlayer();
  const nx = P.seq[P.i];
  beep(nx.kind === 'rest' ? 520 : 880);
  updatePlayer(true);
}
function updatePlayer(full) {
  const ph = P.seq[P.i], e = P.e;
  const arc = $('#parc'), C = 2 * Math.PI * 124;
  const prog = ph.secs ? clamp(P.t / ph.secs, 0, 1) : (P.t % 10) / 10;
  arc.style.strokeDashoffset = C * prog;
  $('#ptime').textContent = ph.secs ? Math.ceil(ph.secs - P.t) : nf(P.t, 1);
  if (full) {
    $('#pphase').textContent = ph.label;
    $('#pkind').textContent = ph.secs == null ? 'segundos' : ph.kind === 'rest' ? 'descanso' : ph.kind === 'in' ? 'inspire' : ph.kind === 'out' ? 'expire' : ph.kind === 'hold' ? 'manter' : 'executar';
    $('#prep').textContent = `Repetição ${ph.rep + 1} de ${e.reps}`;
    $('#preps').innerHTML = Array.from({ length: e.reps }, (_, k) => `<i class="${k < ph.rep ? 'done' : k === ph.rep ? 'cur' : ''}"></i>`).join('');
    const orb = $('#porb');
    orb.classList.toggle('rest', ph.kind === 'rest');
    orb.style.transitionDuration = (ph.secs || 1) + 's';
    orb.style.transform = ph.kind === 'in' ? 'scale(1.18)' : ph.kind === 'out' ? 'scale(.82)' : ph.kind === 'rest' ? 'scale(.9)' : ph.kind === 'hold' ? 'scale(1.1)' : 'scale(1)';
    $('#pmain').innerHTML = ph.secs == null ? icon('check', 30) : icon(P.running ? 'pause' : 'play', 30);
    $('#pmain').dataset.act = ph.secs == null ? 'pdone' : 'ptoggle';
  }
}
async function toggleBio() {
  const sw = $('#bsw'), box = $('#pbox');
  if (P.mic) { P.mic.stop(); P.mic = null; sw.classList.remove('on'); box.style.display = 'none'; cancelAnimationFrame(P.raf); return; }
  if (!Mic.supported() || !window.isSecureContext) return toast('Microfone indisponível', 'info');
  P.mic = new Mic(); P.mic.keep = false;
  try {
    await P.mic.start((chunk, sr) => { const r = liveF0(chunk, sr); P.f0 = r.f0; P.pitch.push(r.f0); if (P.pitch.length > 120) P.pitch.shift(); });
  } catch (_) { P.mic = null; return toast('Permissão do microfone negada', 'info'); }
  sw.classList.add('on'); box.style.display = '';
  const cv = $('#pcv'), dpr = devicePixelRatio || 1;
  cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr;
  const g = cv.getContext('2d');
  const draw = () => {
    if (!P || !P.mic) return;
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    // linhas de nota (escala logarítmica 70–700 Hz)
    const Y = (f) => H - (Math.log2(f / 70) / Math.log2(10)) * H;
    g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 1;
    [110, 220, 440].forEach((f) => { g.beginPath(); g.moveTo(0, Y(f)); g.lineTo(W, Y(f)); g.stroke(); });
    const grad = g.createLinearGradient(0, 0, W, 0); grad.addColorStop(0, '#a78bfa'); grad.addColorStop(1, '#22d3ee');
    g.strokeStyle = grad; g.lineWidth = 3 * dpr; g.lineCap = 'round'; g.beginPath();
    let pen = false;
    P.pitch.forEach((f, i) => { const x = (i / 119) * W; if (f > 0) { const y = Y(f); pen ? g.lineTo(x, y) : g.moveTo(x, y); pen = true; } else pen = false; });
    g.stroke();
    $('#pnote').textContent = P.f0 ? `${noteName(P.f0)} · ${Math.round(P.f0)} Hz` : '—';
    P.raf = requestAnimationFrame(draw);
  };
  draw();
}
function closePlayer() {
  if (!P) return;
  clearInterval(P.timer); cancelAnimationFrame(P.raf);
  P.mic && P.mic.stop();
  P = null;
  $('#player')?.remove();
  document.body.style.overflow = '';
}
function finishPlayer() {
  const { e, holds, start } = P;
  const secs = Math.round((Date.now() - start) / 1000);
  store.add('sessions', { exId: e.id, title: e.title, cat: e.cat, secs, holds });
  clearInterval(P.timer); cancelAnimationFrame(P.raf); P.mic && P.mic.stop(); P.mic = null;
  beep(1046, 0.25);
  const inner = $('#player .inner');
  inner.innerHTML = `<div style="flex:1;display:flex;flex-direction:column;justify-content:center;text-align:center">
    <div style="width:110px;height:110px;border-radius:50%;background:var(--grad);display:grid;place-items:center;margin:0 auto 22px;box-shadow:0 20px 60px -10px rgba(99,102,241,.9)">${icon('check', 54)}</div>
    <h1 class="title">Exercício concluído!</h1>
    <p class="subtitle">${e.title} · ${dur(secs)}${holds.length ? ` · melhor tempo ${nf(Math.max(...holds))} s` : ''}</p>
    <div class="grid2" style="margin-top:26px;text-align:left"><div class="stat"><div class="k">${icon('flame', 14)}Sequência</div><div class="v">${store.streak()}<small>dias</small></div></div><div class="stat"><div class="k">${icon('target', 14)}Hoje</div><div class="v">${store.today().length}<small>feitos</small></div></div></div>
  </div>
  <button class="btn primary block" data-act="pclose">Concluir</button>`;
  confetti();
}
function confetti() {
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:70';
  document.body.appendChild(cv);
  const dpr = devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  const g = cv.getContext('2d');
  const cols = ['#a78bfa', '#6366f1', '#22d3ee', '#f472b6', '#fbbf24', '#34d399'];
  const ps = Array.from({ length: 120 }, () => ({ x: cv.width / 2, y: cv.height * 0.4, vx: (Math.random() - 0.5) * 18 * dpr, vy: (-Math.random() * 16 - 4) * dpr, r: (3 + Math.random() * 4) * dpr, c: cols[(Math.random() * cols.length) | 0], a: Math.random() * 6 }));
  let n = 0;
  const step = () => {
    g.clearRect(0, 0, cv.width, cv.height);
    ps.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vy += 0.5 * dpr; p.vx *= 0.99; p.a += 0.2; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); });
    if (++n < 140) requestAnimationFrame(step); else cv.remove();
  };
  step();
}

// ---------------- histórico ----------------
function renderHistory() {
  const d = store.data, t = S.histTab, sex = d.profile.sex;
  let body = '';
  if (t === 'voz') {
    const full = d.analyses.filter((a) => a.type === 'full');
    const mpts = d.analyses.filter((a) => a.type === 'mpt');
    const M = { f0: ['F0', 'Hz', (a) => a.f0?.mean, 0], jitter: ['Jitter', '%', (a) => a.jitter?.local, 2], shimmer: ['Shimmer', '%', (a) => a.shimmer?.local, 2], hnr: ['HNR', 'dB', (a) => a.hnr, 1], mpt: ['TMF', 's', (a) => a.mpt, 1] };
    const m = M[S.histMetric];
    const src = S.histMetric === 'mpt' ? mpts : full;
    const pts = src.slice(0, 30).reverse().map((a, i) => [i, m[2](a) ?? 0]).filter((p) => p[1] > 0);
    const band = { f0: norms(sex).f0.range, jitter: [0, 1.04], shimmer: [0, 3.81], hnr: [20, 35], mpt: [norms(sex).mpt.min, 40] }[S.histMetric];
    body = `<div class="chips">${Object.entries(M).map(([k, v]) => `<button class="chip ${S.histMetric === k ? 'on' : ''}" data-act="hmetric" data-arg="${k}">${v[0]}</button>`).join('')}</div>
      <div class="card chartbox" style="margin-top:10px">${pts.length > 1 ? lineChart(pts, { dots: true, band, h: 160 }) : `<div class="empty" style="padding:24px">Precisa de pelo menos 2 registos para ver a tendência.</div>`}
      ${pts.length > 1 ? `<div class="muted tiny" style="padding:4px 4px 6px">${m[0]} (${m[1]}) · últimos ${pts.length} registos · faixa normal a verde</div>` : ''}</div>
      <div class="section">${d.analyses.length ? d.analyses.map((a) => a.type === 'mpt'
        ? `<div class="list-item"><div class="avatar" style="background:linear-gradient(135deg,#0EA5E9,#6366F1)">${icon('timer', 22)}</div><div class="grow"><h3>TMF · ${nf(a.mpt)} s</h3><p>${fmtDate(a.date)} · tentativas ${a.trials.map((x) => nf(x)).join(' / ')}</p></div><span class="dot ${grade('mpt', a.mpt, sex)}"></span><button class="iconbtn" data-act="del" data-arg="analyses:${a.id}">${icon('trash', 16)}</button></div>`
        : `<button class="list-item tap" style="width:100%;text-align:left" data-act="hopen" data-arg="${a.id}"><div class="avatar" style="background:linear-gradient(135deg,#8B5CF6,#6366F1)">${icon('mic', 22)}</div><div class="grow"><h3>${nf(a.f0?.mean, 0)} Hz · jitter ${nf(a.jitter?.local, 2)}%</h3><p>${fmtDate(a.date)} · shimmer ${nf(a.shimmer?.local, 2)}% · HNR ${nf(a.hnr, 1)} dB</p></div>${icon('next', 18, 'muted')}</button>`).join('')
        : `<div class="card empty">${icon('mic', 34)}Sem gravações ainda.</div>`}</div>`;
  } else if (t === 'escalas') {
    body = Object.values(QUESTIONNAIRES).map((q) => {
      const arr = d.scores.filter((s) => s.qid === q.id);
      if (!arr.length) return '';
      const pts = arr.slice(0, 20).reverse().map((s, i) => [i, s.score + 0.0001]);
      return `<div class="section"><div class="section-h"><h2>${q.name}</h2><span class="muted small">${q.full}</span></div>
        ${pts.length > 1 && q.id !== 'grbas' ? `<div class="card chartbox" style="margin-bottom:10px">${lineChart(pts, { dots: true, yMin: 0, yMax: q.max, h: 120, band: [0, q.cutoff] })}</div>` : ''}
        ${arr.map((s) => { const it = q.interpret(s.score, s.answers); return `<div class="list-item"><div class="grow"><h3>${q.id === 'grbas' ? it.text.replace('Notação: ', '') : s.score + ' / ' + q.max}</h3><p>${fmtDate(s.date)} · ${it.label}</p></div><span class="dot ${it.level}"></span><button class="iconbtn" data-act="del" data-arg="scores:${s.id}">${icon('trash', 16)}</button></div>`; }).join('')}</div>`;
    }).join('') || `<div class="card empty" style="margin-top:16px">${icon('clipboard', 34)}Ainda não respondeu a nenhum questionário.</div>`;
  } else {
    const days = [];
    const now = new Date();
    for (let k = 34; k >= 0; k--) { const dd = new Date(now); dd.setDate(now.getDate() - k); days.push(localDay(dd)); }
    const cnt = {};
    d.sessions.forEach((s) => { const k = localDay(s.date); cnt[k] = (cnt[k] || 0) + 1; });
    const total = d.sessions.reduce((s, x) => s + (x.secs || 0), 0);
    body = `<div class="grid2" style="margin-top:4px"><div class="stat"><div class="k">${icon('target', 14)}Sessões</div><div class="v">${d.sessions.length}</div></div><div class="stat"><div class="k">${icon('timer', 14)}Tempo total</div><div class="v">${Math.round(total / 60)}<small>min</small></div></div></div>
      <div class="card" style="margin-top:12px"><div class="upper" style="margin-bottom:12px">Últimas 5 semanas</div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">${days.map((k) => { const c = cnt[k] || 0; return `<div title="${k}: ${c}" style="aspect-ratio:1;border-radius:8px;background:${c ? `rgba(139,92,246,${Math.min(1, 0.3 + c * 0.2)})` : 'var(--surface2)'};${k === localDay(now) ? 'outline:2px solid #22d3ee;outline-offset:1px' : ''}"></div>`; }).join('')}</div></div>
      <div class="section">${d.sessions.length ? d.sessions.map((s) => `<div class="list-item"><div class="avatar" style="background:${CAT_STYLE[s.cat]?.g}">${icon(CAT_STYLE[s.cat]?.icon || 'spark', 22)}</div><div class="grow"><h3>${esc(s.title)}</h3><p>${fmtDate(s.date)} · ${dur(s.secs)}${s.holds?.length ? ' · máx. ' + nf(Math.max(...s.holds)) + ' s' : ''}</p></div><button class="iconbtn" data-act="del" data-arg="sessions:${s.id}">${icon('trash', 16)}</button></div>`).join('') : `<div class="card empty">${icon('spark', 34)}Sem sessões de terapia ainda.</div>`}</div>`;
  }
  mount(`${header(`<button class="iconbtn" data-act="export" aria-label="Exportar">${icon('download', 20)}</button>`)}
    <h1 class="title">O seu <span class="grad-text">progresso</span></h1>
    <p class="subtitle">Acompanhe a evolução e partilhe com a sua equipa clínica.</p>
    <div class="seg" style="margin:18px 0 14px">${[['voz', 'Voz'], ['escalas', 'Escalas'], ['terapia', 'Terapia']].map(([k, l]) => `<button class="${t === k ? 'on' : ''}" data-act="htab" data-arg="${k}">${l}</button>`).join('')}</div>
    ${body}
  `);
}

// ---------------- definições ----------------
function openSettings() {
  const p = store.data.profile;
  const bg = document.createElement('div');
  bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet"><div class="grab"></div>
    <div class="row">${LOGO(48, 'st')}<div><b style="font-size:18px">Glote</b><p class="muted small">Voz &amp; Deglutição · v1.0</p></div></div>
    <div class="field"><label>Nome</label><input id="setName" value="${esc(p.name)}" placeholder="Nome"></div>
    <div class="field"><label>Sexo (valores de referência)</label><div class="seg" id="setSex">${[['F', 'Feminino'], ['M', 'Masculino'], ['', 'Não indicar']].map(([k, l]) => `<button data-act="setsex" data-arg="${k}" class="${p.sex === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="grid2" style="margin-top:18px"><button class="btn sm" data-act="export">${icon('download', 16)} JSON</button><button class="btn sm" data-act="exportcsv">${icon('download', 16)} CSV</button></div>
    <button class="btn danger block sm" style="margin-top:10px" data-act="wipe">${icon('trash', 16)} Apagar todos os dados</button>
    <button class="btn primary block" style="margin-top:16px" data-act="setsave">Guardar</button>
    <p class="disclaimer">A Glote não é um dispositivo médico. Os resultados são indicativos e não substituem avaliação por ORL ou Terapeuta da Fala. Todos os dados ficam guardados localmente no dispositivo.</p>
  </div>`;
  bg.addEventListener('click', (e) => { if (e.target === bg) bg.remove(); });
  document.body.appendChild(bg);
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportCsv() {
  const d = store.data, rows = [['data', 'tipo', 'medida', 'valor']];
  d.analyses.forEach((a) => {
    if (a.type === 'mpt') rows.push([a.date, 'TMF', 'tmf_s', a.mpt]);
    else [['f0_hz', a.f0?.mean], ['jitter_pct', a.jitter?.local], ['shimmer_pct', a.shimmer?.local], ['shimmer_db', a.shimmer?.db], ['hnr_db', a.hnr]].forEach(([k, v]) => rows.push([a.date, 'acustica', k, v != null ? +v.toFixed(3) : '']));
  });
  d.scores.forEach((s) => rows.push([s.date, 'questionario', s.qid, s.qid === 'grbas' ? Object.entries(s.answers).map(([k, v]) => k + v).join('') : s.score]));
  d.sessions.forEach((s) => rows.push([s.date, 'exercicio', s.exId, s.secs]));
  download('glote.csv', rows.map((r) => r.join(';')).join('\n'), 'text/csv');
}

// ---------------- ações ----------------
const actions = {
  nav: (a) => go(a),
  back: () => history.length > 1 ? history.back() : go('terapia'),
  settings: openSettings,
  onbsex: (a, el) => { store.data.profile.sex = a; el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el)); },
  onbdone: () => { store.data.profile.name = $('#onbName').value.trim(); store.data.profile.onboarded = true; store.save(); go('home'); render(); },
  setsex: (a, el) => { el.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el)); el.parentElement.dataset.v = a; },
  setsave: () => {
    const p = store.data.profile, sx = $('#setSex');
    p.name = $('#setName').value.trim();
    if (sx.dataset.v != null) p.sex = sx.dataset.v;
    store.save(); $('.sheet-bg')?.remove(); render(); toast('Definições guardadas');
  },
  export: () => download('glote-dados.json', JSON.stringify(store.data, null, 2), 'application/json'),
  exportcsv: exportCsv,
  wipe: () => { if (confirm('Apagar todos os registos? Esta ação não pode ser anulada.')) { store.reset(); $('.sheet-bg')?.remove(); render(); } },
  vmode: (a) => { S.voice.mode = a; S.voice.trials = []; renderVoice(); },
  recstart: startRecording,
  recstop: () => stopRecording(),
  vnew: () => { S.voice.phase = 'idle'; S.voice.result = null; go('voz'); renderVoice(); },
  mptsave: () => {
    const V = S.voice, best = Math.max(...V.trials);
    store.add('analyses', { type: 'mpt', mpt: best, trials: [...V.trials] });
    V.trials = []; toast(`TMF guardado: ${nf(best)} s`); renderVoice();
  },
  qans: (a) => {
    const st = S.q, q = QUESTIONNAIRES[st.id];
    st.ans[st.i] = +a;
    renderQuestionnaire(st.id);
    setTimeout(() => { if (S.q === st && st.i < q.items.length - 1 && st.ans[st.i] === +a) { st.i++; renderQuestionnaire(st.id); } }, 260);
  },
  qnext: () => {
    const st = S.q, q = QUESTIONNAIRES[st.id];
    if (st.i < q.items.length - 1) { st.i++; return renderQuestionnaire(st.id); }
    const score = st.ans.reduce((s, v) => s + v, 0);
    st.done = store.add('scores', { qid: q.id, score, answers: [...st.ans] });
    renderQuestionnaire(st.id);
  },
  qprev: () => { if (S.q.i > 0) { S.q.i--; renderQuestionnaire(S.q.id); } },
  qexit: () => { S.q = null; go('escalas'); },
  qredo: () => { const id = S.q.id; S.q = null; renderQuestionnaire(id); },
  grbas: (a) => { const [k, v] = a.split(':'); S.q.ans[k] = +v; renderGrbas(); },
  grbassave: () => {
    const ans = { ...S.q.ans };
    S.q.done = store.add('scores', { qid: 'grbas', score: Object.values(ans).reduce((s, v) => s + v, 0), answers: ans });
    renderGrbas();
  },
  cat: (a) => { S.therapyCat = a; renderTherapy(); },
  play: (a) => openPlayer(a),
  pclose: () => { const fin = !P || P.i >= P.seq.length; closePlayer(); if (fin) render(); },
  ptoggle: () => { P.running = !P.running; P.last = performance.now(); updatePlayer(true); },
  pdone: () => nextPhase(),
  pskip: () => nextPhase('skip'),
  pprev: () => { if (P.t < 1.5 && P.i > 0) P.i--; P.t = 0; updatePlayer(true); },
  bio: toggleBio,
  htab: (a) => { S.histTab = a; renderHistory(); },
  hmetric: (a) => { S.histMetric = a; renderHistory(); },
  hopen: (a) => { const r = store.data.analyses.find((x) => x.id === a); if (r) renderVoiceResult(r, true); },
  del: (a) => {
    const [list, id] = a.split(':');
    if (!confirm('Apagar este registo?')) return;
    store.remove(list, id);
    toast('Registo apagado', 'trash');
    if (current()[0] === 'historico') renderHistory(); else go('historico');
  },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset.arg, el, e); }
});
document.addEventListener('keydown', (e) => {
  if (current()[0] === 'q' && S.q && !S.q.done && QUESTIONNAIRES[S.q.id].items) {
    const q = QUESTIONNAIRES[S.q.id];
    if (/^[0-9]$/.test(e.key) && q.options.some((o) => o.v === +e.key)) actions.qans(e.key);
  }
});
window.addEventListener('hashchange', () => { closePlayer(); render(); });
render();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
