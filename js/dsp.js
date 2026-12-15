// Glote — motor de análise acústica (sem dependências)
// F0 por autocorrelação normalizada, jitter/shimmer por deteção de ciclos,
// HNR por autocorrelação e tempo máximo de fonação (TMF).

export function removeDC(x) {
  let m = 0;
  for (let i = 0; i < x.length; i++) m += x[i];
  m /= x.length || 1;
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] - m;
  return y;
}

export function biquadLowpass(x, sr, fc, Q = Math.SQRT1_2) {
  const w0 = (2 * Math.PI * fc) / sr;
  const cos = Math.cos(w0), alpha = Math.sin(w0) / (2 * Q);
  const a0 = 1 + alpha;
  const b0 = (1 - cos) / 2 / a0, b1 = (1 - cos) / a0, b2 = b0;
  const a1 = (-2 * cos) / a0, a2 = (1 - alpha) / a0;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

export function downsample(x, sr, target = 16000) {
  const f = Math.max(1, Math.floor(sr / target));
  if (f === 1) return { y: x, sr };
  const fc = (0.45 * sr) / f;
  const lp = biquadLowpass(biquadLowpass(x, sr, fc), sr, fc);
  const y = new Float32Array(Math.floor(x.length / f));
  for (let i = 0; i < y.length; i++) y[i] = lp[i * f];
  return { y, sr: sr / f };
}

// Autocorrelação cruzada normalizada de uma janela; devolve o melhor lag (fracionário)
export function frameF0(x, start, win, minLag, maxLag) {
  let e0 = 0;
  for (let n = 0; n < win; n++) e0 += x[start + n] * x[start + n];
  if (e0 <= 1e-10) return { lag: 0, r: 0 };
  const lo = Math.max(1, minLag - 1), hi = maxLag + 1;
  const rs = new Float32Array(hi + 2);
  let eT = 0;
  for (let n = 0; n < win; n++) eT += x[start + lo + n] * x[start + lo + n];
  for (let t = lo; t <= hi; t++) {
    let s = 0;
    const a = start, b = start + t;
    for (let n = 0; n < win; n++) s += x[a + n] * x[b + n];
    rs[t] = s / Math.sqrt(e0 * eT + 1e-12);
    const out = x[start + t], inn = x[start + t + win];
    eT += inn * inn - out * out;
    if (eT < 0) eT = 0;
  }
  let gmax = -1;
  for (let t = minLag; t <= maxLag; t++) if (rs[t] > gmax) gmax = rs[t];
  if (gmax <= 0) return { lag: 0, r: 0 };
  // menor lag com máximo local forte -> evita erros de oitava (sub-harmónicos)
  let best = -1;
  for (let t = minLag; t <= maxLag; t++) {
    if (rs[t] >= 0.86 * gmax && rs[t] >= rs[t - 1] && rs[t] >= rs[t + 1]) { best = t; break; }
  }
  if (best < 0) return { lag: 0, r: 0 };
  const a = rs[best - 1], b = rs[best], c = rs[best + 1];
  const den = a - 2 * b + c;
  const d = den !== 0 ? (0.5 * (a - c)) / den : 0;
  return { lag: best + Math.max(-0.5, Math.min(0.5, d)), r: Math.min(0.9999, b) };
}

// Estimativa rápida para biofeedback em tempo real
export function liveF0(chunk, sr) {
  const { y, sr: dsr } = downsample(chunk, sr, 16000);
  let rms = 0;
  for (let i = 0; i < y.length; i++) rms += y[i] * y[i];
  rms = Math.sqrt(rms / (y.length || 1));
  const minLag = Math.floor(dsr / 800), maxLag = Math.ceil(dsr / 60);
  const win = y.length - maxLag - 3;
  if (win < 200 || rms < 0.004) return { f0: 0, rms, r: 0 };
  const { lag, r } = frameF0(y, 0, win, minLag, maxLag);
  return { f0: r > 0.55 && lag ? dsr / lag : 0, rms, r };
}

const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const sd = (a) => {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
};

export function analyze(samples, sr, opts = {}) {
  const warnings = [];
  const x = removeDC(samples);
  const duration = x.length / sr;
  let peak = 0, clipped = 0;
  for (let i = 0; i < x.length; i++) {
    const v = Math.abs(x[i]);
    if (v > peak) peak = v;
    if (v > 0.985) clipped++;
  }
  const clipping = clipped / (x.length || 1);

  const { y, sr: dsr } = downsample(x, sr, 16000);
  const hopSec = duration > 14 ? 0.02 : 0.01;
  const hop = Math.round(hopSec * dsr);
  const win = Math.round(0.04 * dsr);
  const minLag = Math.floor(dsr / 600), maxLag = Math.ceil(dsr / 65);

  const frames = [];
  for (let s = 0; s + win + maxLag + 3 < y.length; s += hop) {
    let e = 0;
    for (let n = 0; n < win; n++) e += y[s + n] * y[s + n];
    frames.push({ s, rms: Math.sqrt(e / win), f0: 0, r: 0, v: false });
  }
  if (!frames.length) return { ok: false, error: 'Gravação demasiado curta.' };

  let maxRms = 0;
  for (const f of frames) if (f.rms > maxRms) maxRms = f.rms;
  const thr = Math.max(maxRms * 0.06, 0.0025);
  for (const f of frames) {
    if (f.rms < thr) continue;
    const { lag, r } = frameF0(y, f.s, win, minLag, maxLag);
    if (lag && r > 0.5) { f.f0 = dsr / lag; f.r = r; f.v = true; }
  }

  // correção de oitava / outliers em torno da mediana
  const med0 = median(frames.filter((f) => f.v).map((f) => f.f0));
  for (const f of frames) if (f.v && (f.f0 > med0 * 1.7 || f.f0 < med0 * 0.6)) f.v = false;
  // suavização mediana (5)
  const sm = frames.map((f, i) => {
    if (!f.v) return 0;
    const w = [];
    for (let k = i - 2; k <= i + 2; k++) if (frames[k] && frames[k].v) w.push(frames[k].f0);
    return median(w);
  });
  frames.forEach((f, i) => { if (f.v) f.f0 = sm[i]; });

  // segmentos sonoros (tolera interrupções < 200 ms)
  const gapMax = Math.round(0.2 / hopSec);
  const segs = [];
  let cur = null, gap = 0;
  frames.forEach((f, i) => {
    if (f.v) {
      if (!cur) cur = { a: i, b: i };
      cur.b = i; gap = 0;
    } else if (cur) {
      gap++;
      if (gap > gapMax) { segs.push(cur); cur = null; gap = 0; }
    }
  });
  if (cur) segs.push(cur);
  if (!segs.length) {
    return { ok: false, error: 'Não foi detetada voz. Aproxime o telemóvel (15–30 cm) e sustente um "aaa" contínuo.' };
  }
  segs.sort((p, q) => q.b - q.a - (p.b - p.a));
  const seg = segs[0];
  const mpt = ((seg.b - seg.a) * hop + win) / dsr;
  const voicedFrames = frames.slice(seg.a, seg.b + 1).filter((f) => f.v);
  const f0s = voicedFrames.map((f) => f.f0);
  const f0mean = mean(f0s);
  const f0sdHz = sd(f0s);
  const st = f0s.map((f) => 12 * Math.log2(f / f0mean));
  const f0 = {
    mean: f0mean, median: median(f0s), sd: f0sdHz, sdSt: sd(st),
    min: Math.min(...f0s), max: Math.max(...f0s),
  };

  // HNR médio (dB) nas tramas sonoras do segmento
  const hnrs = voicedFrames.map((f) => 10 * Math.log10(f.r / (1 - f.r)));
  const hnr = mean(hnrs);

  // ---- Perturbação ciclo-a-ciclo no sinal original ----
  const segT0 = (frames[seg.a].s) / dsr, segT1 = (frames[seg.b].s + win) / dsr;
  const segDur = segT1 - segT0;
  const trim = Math.min(Math.max(0.15, segDur * 0.1), segDur * 0.25);
  let t0 = segT0 + trim, t1 = segT1 - trim;
  if (t1 - t0 > 5) { const c = (t0 + t1) / 2; t0 = c - 2.5; t1 = c + 2.5; }
  const s0 = Math.floor(t0 * sr), s1 = Math.min(x.length - 2, Math.floor(t1 * sr));
  const f0At = (sample) => {
    const fi = Math.round((sample / sr * dsr - win / 2) / hop);
    for (let k = 0; k < 6; k++) {
      const a = frames[fi - k], b = frames[fi + k];
      if (a && a.v) return a.f0;
      if (b && b.v) return b.f0;
    }
    return f0.median;
  };
  const argmax = (a, b) => {
    let m = -Infinity, idx = a;
    for (let i = a; i <= b; i++) if (x[i] > m) { m = x[i]; idx = i; }
    return idx;
  };
  const peaks = [];
  if (s1 - s0 > sr * 0.25) {
    let p = argmax(s0, s0 + Math.round(sr / f0At(s0)));
    while (true) {
      const T = sr / f0At(p);
      const lo = p + Math.round(0.75 * T), hi = p + Math.round(1.25 * T);
      if (hi >= s1) break;
      const q = argmax(lo, hi);
      const a = x[q - 1], b = x[q], c = x[q + 1];
      const den = a - 2 * b + c;
      const d = den !== 0 ? (0.5 * (a - c)) / den : 0;
      peaks.push({ i: q, t: (q + Math.max(-0.5, Math.min(0.5, d))) / sr });
      p = q;
    }
  }
  // refinamento por correspondência de forma de onda (correlação ciclo-a-ciclo)
  const matchPeriod = (a, Tr) => {
    const lo = Math.round(0.8 * Tr), hi = Math.round(1.2 * Tr);
    if (a + hi + Tr + 2 >= x.length) return Tr / sr;
    let e0 = 0;
    for (let n = 0; n < Tr; n++) e0 += x[a + n] * x[a + n];
    const rr = new Float32Array(hi + 2);
    let best = lo, bv = -2;
    for (let t = lo - 1; t <= hi + 1; t++) {
      let s = 0, e = 0;
      for (let n = 0; n < Tr; n++) { const v = x[a + t + n]; s += x[a + n] * v; e += v * v; }
      rr[t] = s / Math.sqrt(e0 * e + 1e-12);
      if (t >= lo && t <= hi && rr[t] > bv) { bv = rr[t]; best = t; }
    }
    const A = rr[best - 1], B = rr[best], C = rr[best + 1];
    const den = A - 2 * B + C;
    const d = den !== 0 ? (0.5 * (A - C)) / den : 0;
    return (best + Math.max(-0.5, Math.min(0.5, d))) / sr;
  };
  const periods = [], amps = [];
  for (let k = 0; k + 1 < peaks.length; k++) {
    const T = matchPeriod(peaks[k].i, peaks[k + 1].i - peaks[k].i);
    let mx = -Infinity, mn = Infinity;
    for (let i = peaks[k].i; i < peaks[k + 1].i; i++) { if (x[i] > mx) mx = x[i]; if (x[i] < mn) mn = x[i]; }
    periods.push(T); amps.push(mx - mn);
  }
  const okT = (T) => T >= 1 / 600 && T <= 1 / 60;
  const jd = [], rapd = [], sd1 = [], sdb = [], apq3 = [];
  for (let k = 0; k + 1 < periods.length; k++) {
    const A = periods[k], B = periods[k + 1];
    if (okT(A) && okT(B) && Math.max(A, B) / Math.min(A, B) < 1.3) jd.push(Math.abs(A - B));
    const a = amps[k], b = amps[k + 1];
    if (a > 0 && b > 0 && Math.max(a, b) / Math.min(a, b) < 1.6) {
      sd1.push(Math.abs(a - b));
      sdb.push(Math.abs(20 * Math.log10(b / a)));
    }
    if (k > 0) {
      const P = periods[k - 1];
      if (okT(P) && okT(A) && okT(B)) rapd.push(Math.abs(A - (P + A + B) / 3));
      const pa = amps[k - 1];
      if (pa > 0 && a > 0 && b > 0) apq3.push(Math.abs(a - (pa + a + b) / 3));
    }
  }
  const Tm = mean(periods.filter(okT));
  const Am = mean(amps);
  const cycles = periods.length;
  const jitter = cycles > 20 ? {
    local: (mean(jd) / Tm) * 100, abs: mean(jd) * 1e6, rap: (mean(rapd) / Tm) * 100,
  } : null;
  const shimmer = cycles > 20 ? {
    local: (mean(sd1) / Am) * 100, db: mean(sdb), apq3: (mean(apq3) / Am) * 100,
  } : null;

  // qualidade
  if (clipping > 0.001) warnings.push('Saturação detetada: afaste um pouco o telemóvel ou fale mais suavemente.');
  if (peak < 0.03) warnings.push('Sinal fraco: aproxime o telemóvel (15–30 cm da boca).');
  if (!jitter) warnings.push('Segmento estável demasiado curto para jitter/shimmer (sustente pelo menos 2–3 s).');
  if (f0.sdSt > 3) warnings.push('Frequência pouco estável: mantenha um tom confortável e constante.');

  // curva de F0 para gráfico (máx. ~240 pontos)
  const step = Math.max(1, Math.ceil(frames.length / 240));
  const track = [];
  for (let i = 0; i < frames.length; i += step) {
    const f = frames[i];
    track.push([+(f.s / dsr).toFixed(3), f.v ? +f.f0.toFixed(1) : 0]);
  }

  return {
    ok: true, duration, mpt, f0, jitter, shimmer, hnr,
    cycles, track, quality: { peak, clipping, warnings },
    voicedRatio: frames.filter((f) => f.v).length / frames.length,
  };
}

// ---- Utilidades ----
const NOTES = ['Dó', 'Dó♯', 'Ré', 'Ré♯', 'Mi', 'Fá', 'Fá♯', 'Sol', 'Sol♯', 'Lá', 'Lá♯', 'Si'];
export function noteName(hz) {
  if (!hz) return '—';
  const n = Math.round(12 * Math.log2(hz / 440) + 69);
  return NOTES[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
}

export function encodeWav(samples, sr) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
