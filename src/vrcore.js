'use strict';
/* ====== Запись озвучки: ядро (1.7.35) ======
   Всё, что не связано с окном: захват с микрофона, обработка записи и упаковка файла.
   Захват: поток микрофона без обработки браузера (шумоподавление, эхоподавление и автоусиление выключены: обработку делает сама программа),
   отсчёты копятся в памяти через ScriptProcessorNode (AudioWorklet закрыт политикой CSP оболочки). Перед нажатием «Записать» запоминается последняя
   четверть секунды, чтобы не срезать начало реплики; после «Стоп» запись идёт ещё четверть секунды, чтобы не срезать затухание.
   Обработка (vrProcess): фильтр низких шумов 70 Гц → шумоподавление (спектральное вычитание по самым тихим кадрам записи) → обрезка тишины
   по краям с запасом → выравнивание громкости по речи (цель −20 дБ RMS, мягкий ограничитель пиков) → короткие плавные края.
   Упаковка: OGG (Opus, 64 кбит/с, 48 кГц, моно; кодек браузера WebCodecs, контейнер Ogg собирается здесь) или WAV 16 бит. Звук в игре играется как любой файл Ren'Py. */

const VR_SR = 48000;
const VR_MAX_SEC = 180;                       // запись одной реплики дольше трёх минут останавливается сама
const VR_TARGET_DB = -20;                     // средняя громкость речи после выравнивания, дБ от максимума
const VR_NR = [null, { a: 1.2, g: 0.35 }, { a: 1.8, g: 0.2 }, { a: 2.6, g: 0.1 }];     // уровни шумоподавления: сила вычитания и наименьшее усиление кадра
const VR_DEF = { dev: '', fmt: 'ogg', nr: 2, norm: true, trim: true, ins: true, simple: false, grp: '' };

/** Настройки записи этого устройства (хранятся рядом с остальными настройками программы). */
function vrCfg() {
  if (!S.vrec || typeof S.vrec !== 'object') S.vrec = {};
  const c = S.vrec;
  for (const k in VR_DEF) if (c[k] === undefined) c[k] = VR_DEF[k];
  c.dev = typeof c.dev === 'string' ? c.dev.slice(0, 300) : '';
  if (!['ogg', 'wav'].includes(c.fmt)) c.fmt = 'ogg';
  c.nr = [0, 1, 2, 3].includes(+c.nr) ? +c.nr : 2;
  c.norm = c.norm !== false; c.trim = c.trim !== false; c.ins = c.ins !== false; c.simple = !!c.simple; c.grp = typeof c.grp === 'string' ? c.grp.slice(0, 120) : '';
  return c;
}

/* ---------- ошибки микрофона ---------- */
function vrErr(e) {
  const n = String((e && e.name) || ''), er = new Error(String((e && e.message) || e || 'mic'));
  er.vr = n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError' ? 'denied'
    : n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError' ? 'nodev'
      : n === 'NotReadableError' || n === 'AbortError' || n === 'TrackStartError' ? 'busy' : 'other';
  return er;
}
/** Звуковые входы системы (названия видны только после того, как микрофону разрешили работать). */
async function vrDevices() {
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return [];
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter(d => d.kind === 'audioinput' && d.deviceId !== 'communications').map((d, i) => ({ id: d.deviceId, label: d.label || ('#' + (i + 1)) }));
  } catch (e) { return []; }
}
/** Разрешён ли микрофон уже сейчас (без запроса): 'granted' | 'denied' | 'prompt' | '' (браузер не говорит). */
async function vrPermState() {
  try { if (navigator.permissions && navigator.permissions.query) return (await navigator.permissions.query({ name: 'microphone' })).state || ''; } catch (e) { /* не везде есть */ }
  return '';
}

/* ---------- захват ---------- */
/** Открывает микрофон. Возвращает объект: peak и rms (последний блок), start(), stop() → { pcm, sr }, close(). */
async function vrMicOpen(devId) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { const e = new Error('nomedia'); e.vr = 'nomedia'; throw e; }
  const ask = id => navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  let stream;
  try { stream = await ask(devId); } catch (e) {
    if (devId && e && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) { try { stream = await ask(''); } catch (e2) { throw vrErr(e2); } } else throw vrErr(e);
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx; try { ctx = new AC({ sampleRate: VR_SR, latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
  try { if (ctx.state === 'suspended') await ctx.resume(); } catch (e) { /* запустится по первому нажатию */ }
  const src = ctx.createMediaStreamSource(stream), proc = ctx.createScriptProcessor(4096, 1, 1), mute = ctx.createGain();
  mute.gain.value = 0; src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
  const tr = stream.getAudioTracks()[0];
  const m = { stream, ctx, sr: ctx.sampleRate, peak: 0, rms: 0, rec: null, ring: [], closed: false, label: tr ? tr.label : '', id: tr && tr.getSettings ? (tr.getSettings().deviceId || '') : '', onLevel: null, onEnd: null, onLimit: null };
  proc.onaudioprocess = ev => {
    const d = ev.inputBuffer.getChannelData(0); let pk = 0, s = 0;
    for (let i = 0; i < d.length; i++) { const v = d[i], a = v < 0 ? -v : v; if (a > pk) pk = a; s += v * v; }
    m.peak = pk; m.rms = Math.sqrt(s / d.length);
    const copy = new Float32Array(d);
    if (m.rec) { m.rec.chunks.push(copy); m.rec.n += copy.length; if (m.rec.n >= m.sr * VR_MAX_SEC && m.onLimit) m.onLimit(); }
    else { m.ring.push(copy); if (m.ring.length > 3) m.ring.shift(); }
    if (m.onLevel) m.onLevel(m);
  };
  if (tr) tr.addEventListener('ended', () => { if (!m.closed && m.onEnd) m.onEnd(); });
  m.recording = () => !!m.rec;
  m.start = () => { if (m.rec) return; m.rec = { chunks: m.ring.slice(), n: m.ring.reduce((a, c) => a + c.length, 0) }; m.ring = []; };
  /** Заканчивает запись (после короткого запаса на затухание голоса) и отдаёт сведённые отсчёты. */
  m.stop = (graceMs) => new Promise(res => {
    const fin = () => {
      const r = m.rec; m.rec = null; if (!r) { res({ pcm: new Float32Array(0), sr: m.sr }); return; }
      const pcm = new Float32Array(r.n); let o = 0; for (const c of r.chunks) { pcm.set(c, o); o += c.length; }
      res({ pcm, sr: m.sr });
    };
    if (graceMs === 0) fin(); else setTimeout(fin, graceMs == null ? 250 : graceMs);
  });
  m.close = () => {
    if (m.closed) return; m.closed = true; m.rec = null;
    try { proc.onaudioprocess = null; src.disconnect(); proc.disconnect(); mute.disconnect(); } catch (e) { /* уже отключено */ }
    try { stream.getTracks().forEach(x => x.stop()); } catch (e) { /* уже остановлено */ }
    try { ctx.close(); } catch (e) { /* уже закрыт */ }
  };
  return m;
}

/* ---------- числа ---------- */
/** БПФ на месте (длина — степень двойки), прямое. Обратное: сопрячь вход, прогнать, взять re / n. */
function vrFft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < half; k++) {
        const a = i + k, b = a + half, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
const vrDb = v => 20 * Math.log10(Math.max(1e-9, v));
function vrPeak(x) { let p = 0; for (let i = 0; i < x.length; i++) { const a = x[i] < 0 ? -x[i] : x[i]; if (a > p) p = a; } return p; }
/** Подряд идущие отсчёты у самого потолка: запись перегружена и искажена, исправить это обработкой нельзя. */
function vrClipped(x) {
  let run = 0;
  for (let i = 0; i < x.length; i++) { if (x[i] >= 0.995 || x[i] <= -0.995) { if (++run >= 3) return true; } else run = 0; }
  return false;
}
/** Громкость по кадрам по 10 мс (среднеквадратичная). */
function vrRmsFrames(x, sr) {
  const fl = Math.max(16, Math.round(sr * 0.01)), nf = Math.floor(x.length / fl), r = new Float32Array(nf);
  for (let f = 0; f < nf; f++) { let s = 0; const o = f * fl; for (let i = 0; i < fl; i++) s += x[o + i] * x[o + i]; r[f] = Math.sqrt(s / fl); }
  return { r, fl };
}
/** Порог речи: заметно выше собственного шума записи (самые тихие 10% кадров), но не ниже −50 дБ. */
function vrGate(rf) {
  if (!rf.r.length) return { thr: 0.003, floor: 0 };
  const s = Float32Array.from(rf.r).sort(), floor = s[Math.floor(s.length * 0.1)] || 0;
  return { thr: Math.max(floor * 3.5, 0.003), floor };
}
/** Фильтр верхних частот (убирает гул и удары по столу), двухполюсный. */
function vrHighpass(x, sr, fc) {
  const w0 = 2 * Math.PI * fc / sr, c = Math.cos(w0), al = Math.sin(w0) / (2 * 0.7071), a0 = 1 + al;
  const b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, b2 = b0, a1 = -2 * c / a0, a2 = (1 - al) / a0;
  const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
  return y;
}

/** Шумоподавление. level 0..3. Возвращает { y, applied, skipped, noiseDb }. skipped: 'short' (запись слишком короткая) или 'flat' (в записи нет тихих мест, шум не отличить от речи). */
function vrDenoise(x, sr, level) {
  const res = { y: x, applied: false, skipped: '', noiseDb: null };
  const P0 = VR_NR[level | 0]; if (!P0) return res;
  const N = 1024, H = 256, K = N / 2 + 1, pad = N - H;
  x = vrHighpass(x, sr, 70); res.y = x;
  if (x.length < N * 6) { res.skipped = 'short'; return res; }
  const W = new Float64Array(N); for (let i = 0; i < N; i++) W[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N);
  const xp = new Float64Array(pad + x.length + N); for (let i = 0; i < x.length; i++) xp[pad + i] = x[i];
  const F = Math.floor((xp.length - N) / H) + 1;
  const en = new Float64Array(F);
  for (let f = 0; f < F; f++) { let s = 0; const o = f * H; for (let i = 0; i < N; i++) { const v = xp[o + i] * W[i]; s += v * v; } en[f] = s; }
  const order = Array.from(en.keys()).sort((a, b) => en[a] - en[b]);
  const nSel = Math.max(8, Math.floor(F * 0.15)), sel = order.slice(0, nSel);
  let eLow = 0; for (const f of sel) eLow += en[f]; eLow /= sel.length;
  const eHigh = en[order[Math.floor(F * 0.9)]];
  res.noiseDb = vrDb(Math.sqrt(eLow / (N * 0.375)));
  if (eHigh < eLow * 4) { res.skipped = 'flat'; return res; }       // тихих мест нет или громкость везде одна: шум не отличить от голоса, портить речь не будем
  const re = new Float64Array(N), im = new Float64Array(N), nz = new Float64Array(K);
  for (const f of sel) {
    const o = f * H; for (let i = 0; i < N; i++) { re[i] = xp[o + i] * W[i]; im[i] = 0; }
    vrFft(re, im); for (let k = 0; k < K; k++) nz[k] += (re[k] * re[k] + im[k] * im[k]) / sel.length;
  }
  const out = new Float64Array(xp.length), prev = new Float64Array(K).fill(1), ps = new Float64Array(K), g = new Float64Array(K);
  for (let f = 0; f < F; f++) {
    const o = f * H; for (let i = 0; i < N; i++) { re[i] = xp[o + i] * W[i]; im[i] = 0; }
    vrFft(re, im);
    for (let k = 0; k < K; k++) ps[k] = re[k] * re[k] + im[k] * im[k];
    for (let k = 0; k < K; k++) {
      const p = (ps[Math.max(0, k - 1)] + 2 * ps[k] + ps[Math.min(K - 1, k + 1)]) / 4;       // сглаживание по частоте
      let v = p > 0 ? 1 - P0.a * nz[k] / p : 0; if (v < P0.g) v = P0.g; if (v > 1) v = 1;
      v = v > prev[k] ? 0.3 * prev[k] + 0.7 * v : 0.6 * prev[k] + 0.4 * v;                    // быстро открываем на речи, плавно закрываем: меньше «пузырьков»
      prev[k] = v; g[k] = v;
    }
    for (let k = 0; k < K; k++) { re[k] *= g[k]; im[k] *= g[k]; if (k > 0 && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k]; } }
    for (let i = 0; i < N; i++) im[i] = -im[i];
    vrFft(re, im);
    for (let i = 0; i < N; i++) out[o + i] += re[i] / N * W[i];
  }
  const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = out[pad + i] / 1.5;
  res.y = y; res.applied = true; return res;
}

/** Обрезка тишины по краям: начало и конец речи (не менее 40 мс подряд выше порога), с запасом 0,15 с в начале и 0,3 с в конце. Возвращает { a, b } отсчёты или { silent:true }. */
function vrTrimRange(x, sr, gate) {
  const rf = vrRmsFrames(x, sr), g = gate || vrGate(rf), r = rf.r, fl = rf.fl, nf = r.length;
  let s = -1, e = -1, run = 0;
  for (let i = 0; i < nf; i++) { if (r[i] > g.thr) { if (++run >= 4) { s = i - 3; break; } } else run = 0; }
  if (s < 0) return { silent: true };
  run = 0; for (let i = nf - 1; i >= 0; i--) { if (r[i] > g.thr) { if (++run >= 4) { e = i + 3; break; } } else run = 0; }
  const a = Math.max(0, s * fl - Math.round(sr * 0.15)), b = Math.min(x.length, (e + 1) * fl + Math.round(sr * 0.3));
  return { a, b };
}
/** Выравнивание громкости: средняя громкость речи (кадры выше порога) → VR_TARGET_DB, пики мягко поджимаются. Меняет массив на месте. Возвращает прибавку в дБ. */
function vrNormalize(x, sr, gate) {
  const rf = vrRmsFrames(x, sr), g = gate || vrGate(rf);
  let s = 0, n = 0; for (let f = 0; f < rf.r.length; f++) if (rf.r[f] > g.thr) { s += rf.r[f] * rf.r[f] * rf.fl; n += rf.fl; }
  if (!n) return 0;
  let db = VR_TARGET_DB - vrDb(Math.sqrt(s / n)); db = Math.max(-30, Math.min(30, db));
  const k = Math.pow(10, db / 20), T = 0.8, R = 0.17;
  for (let i = 0; i < x.length; i++) { let v = x[i] * k; const a = v < 0 ? -v : v; if (a > T) v = (v < 0 ? -1 : 1) * (T + R * Math.tanh((a - T) / R)); x[i] = v; }
  return db;
}
/** Короткие нарастание и спад по краям: без щелчков. */
function vrFade(x, sr) {
  const n = Math.min(Math.round(sr * 0.006), x.length >> 1);
  for (let i = 0; i < n; i++) { const k = i / n; x[i] *= k; x[x.length - 1 - i] *= k; }
}

/** Обработка записи. o: { nr 0..3, norm, trim }. Возвращает { pcm, sr, info }. Исходный массив не меняется. */
function vrProcess(raw, sr, o) {
  const info = { sr, dur0: raw.length / sr, peak0: vrPeak(raw), clipped: vrClipped(raw), silent: false, dn: 'off', noiseDb: null, lead: 0, tail: 0, gainDb: 0, dur: 0, peak: 0 };
  let x = raw;
  if (o.nr) { const d = vrDenoise(x, sr, o.nr); x = d.y; info.noiseDb = d.noiseDb; info.dn = d.applied ? 'on' : (d.skipped || 'off'); }
  const gate = vrGate(vrRmsFrames(x, sr));
  const tr = vrTrimRange(x, sr, gate);
  if (tr.silent) { info.silent = true; info.dur = x.length / sr; info.peak = vrPeak(x); return { pcm: Float32Array.from(x), sr, info }; }
  if (o.trim) { info.lead = tr.a / sr; info.tail = (x.length - tr.b) / sr; x = x.slice(tr.a, tr.b); } else x = Float32Array.from(x);
  if (o.norm) info.gainDb = vrNormalize(x, sr, gate);               // порог берём по всей записи: после обрезки «самых тихих» кадров уже нет
  vrFade(x, sr);
  info.dur = x.length / sr; info.peak = vrPeak(x);
  return { pcm: x, sr, info };
}
/** Огибающая для рисования: n пар «минимум, максимум». */
function vrPeaks(x, n) {
  const out = new Float32Array(n * 2), step = x.length / n;
  for (let i = 0; i < n; i++) {
    let lo = 0, hi = 0; const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
    for (let j = a; j < b && j < x.length; j++) { const v = x[j]; if (v < lo) lo = v; if (v > hi) hi = v; }
    out[i * 2] = lo; out[i * 2 + 1] = hi;
  }
  return out;
}

/* ---------- упаковка ---------- */
function vrToWav(x, sr) {
  const n = x.length, buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, x[i])); dv.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
  return new Blob([buf], { type: 'audio/wav' });
}
async function vrResample(x, from, to) {
  if (from === to) return x;
  const len = Math.max(1, Math.ceil(x.length * to / from)), oc = new OfflineAudioContext(1, len, to), b = oc.createBuffer(1, x.length, from);
  b.copyToChannel(x, 0); const s = oc.createBufferSource(); s.buffer = b; s.connect(oc.destination); s.start();
  return (await oc.startRendering()).getChannelData(0);
}
/** Умеет ли браузер сжимать в Opus (нужен для OGG). */
async function vrOggSupported() {
  try {
    if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false;
    const r = await AudioEncoder.isConfigSupported({ codec: 'opus', sampleRate: VR_SR, numberOfChannels: 1, bitrate: 64000 });
    return !!(r && r.supported);
  } catch (e) { return false; }
}
const VR_CRC = (() => { const tb = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n << 24; for (let k = 0; k < 8; k++) c = c & 0x80000000 ? (c << 1) ^ 0x04C11DB7 : c << 1; tb[n] = c >>> 0; } return tb; })();
function vrOggCrc(b) { let c = 0; for (let i = 0; i < b.length; i++) c = ((c << 8) ^ VR_CRC[((c >>> 24) ^ b[i]) & 255]) >>> 0; return c >>> 0; }
/** Одна страница Ogg из готовых пакетов. flags: 2 — первая, 4 — последняя. */
function vrOggPage(serial, seq, flags, granule, packets) {
  const segs = []; let size = 0;
  for (const p of packets) { let n = p.length; while (n >= 255) { segs.push(255); n -= 255; } segs.push(n); size += p.length; }
  const out = new Uint8Array(27 + segs.length + size), dv = new DataView(out.buffer);
  out.set([0x4f, 0x67, 0x67, 0x53, 0, flags], 0);
  dv.setUint32(6, granule % 4294967296, true); dv.setUint32(10, Math.floor(granule / 4294967296), true);
  dv.setUint32(14, serial, true); dv.setUint32(18, seq, true); out[26] = segs.length; out.set(segs, 27);
  let o = 27 + segs.length; for (const p of packets) { out.set(p, o); o += p.length; }
  dv.setUint32(22, vrOggCrc(out), true);
  return out;
}
/** Упаковывает Opus-пакеты по 20 мс в файл Ogg. total — число настоящих отсчётов (хвост из тишины, добавленный для кодера, отсекается). */
function vrOggBuild(packets, head, total) {
  const serial = (Math.random() * 4294967295) >>> 0, enc = new TextEncoder(), vendor = enc.encode('vnmap');
  const tags = new Uint8Array(8 + 4 + vendor.length + 4), tv = new DataView(tags.buffer); tags.set(enc.encode('OpusTags'), 0); tv.setUint32(8, vendor.length, true); tags.set(vendor, 12); tv.setUint32(12 + vendor.length, 0, true);
  const pre = head[10] | (head[11] << 8), parts = [vrOggPage(serial, 0, 2, 0, [head]), vrOggPage(serial, 1, 0, 0, [tags])];
  let seq = 2, i = 0;
  while (i < packets.length) {
    const grp = []; let segs = 0;
    while (i < packets.length && grp.length < 50) { const need = Math.floor(packets[i].length / 255) + 1; if (segs + need > 255) break; grp.push(packets[i]); segs += need; i++; }
    const last = i >= packets.length;
    parts.push(vrOggPage(serial, seq++, last ? 4 : 0, last ? pre + total : i * 960, grp));
  }
  return new Blob(parts, { type: 'audio/ogg' });
}
/** Сжимает в Ogg Opus. Возвращает Blob или null, если браузер не умеет Opus. */
async function vrToOgg(x, sr) {
  if (!(await vrOggSupported())) return null;
  if (sr !== VR_SR) x = await vrResample(x, sr, VR_SR);
  const total = x.length, frames = Math.ceil(total / 960) + 1;       // лишний кадр тишины: кодер отдаёт звук с задержкой, без него хвост пропадёт
  const packets = []; let head = null, err = null;
  const enc = new AudioEncoder({ output: (c, md) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); packets.push(b); if (!head && md && md.decoderConfig && md.decoderConfig.description) { try { const d = new Uint8Array(md.decoderConfig.description.buffer ? md.decoderConfig.description.buffer.slice(md.decoderConfig.description.byteOffset, md.decoderConfig.description.byteOffset + md.decoderConfig.description.byteLength) : md.decoderConfig.description); if (d.length >= 19 && d[0] === 0x4f && d[1] === 0x70) head = d; } catch (e) { /* соберём свой заголовок */ } } }, error: e => { err = e; } });
  enc.configure({ codec: 'opus', sampleRate: VR_SR, numberOfChannels: 1, bitrate: 64000, opus: { frameDuration: 20000 } });
  for (let f = 0; f < frames && !err; f++) {
    const buf = new Float32Array(960), a = f * 960; if (a < total) buf.set(x.subarray(a, Math.min(total, a + 960)));
    const ad = new AudioData({ format: 'f32-planar', sampleRate: VR_SR, numberOfFrames: 960, numberOfChannels: 1, timestamp: Math.round(f * 960 / VR_SR * 1e6), data: buf });
    enc.encode(ad); ad.close();
    if (enc.encodeQueueSize > 24) await new Promise(r => setTimeout(r, 0));
  }
  await enc.flush(); enc.close();
  if (err || !packets.length) return null;
  if (!head) { head = new Uint8Array(19); const dv = new DataView(head.buffer); head.set(new TextEncoder().encode('OpusHead'), 0); head[8] = 1; head[9] = 1; dv.setUint16(10, 312, true); dv.setUint32(12, VR_SR, true); dv.setUint16(16, 0, true); head[18] = 0; }
  return vrOggBuild(packets, head, total);
}
/** Готовый файл для реестра: формат по настройке (если OGG не получился, будет WAV). Возвращает { blob, ext }. */
async function vrPack(pcm, sr, fmt) {
  if (fmt === 'ogg') { const b = await vrToOgg(pcm, sr); if (b) return { blob: b, ext: 'ogg' }; }
  return { blob: vrToWav(pcm, sr), ext: 'wav' };
}
/** Читает файл звука обратно в отсчёты (для проверки и рисования). */
async function vrDecode(blob) {
  const AC = window.AudioContext || window.webkitAudioContext, c = new AC();
  try { const b = await c.decodeAudioData(await blob.arrayBuffer()); return { pcm: b.getChannelData(0), sr: b.sampleRate }; } finally { try { c.close(); } catch (e) { /* не страшно */ } }
}
