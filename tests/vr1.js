'use strict';
/* Проверка «Записи озвучки» (1.7.35). Запуск: python3 build.py && node tests/vr1.js
   Микрофон подменён настоящим фальшивым устройством Chromium: оно крутит по кругу файл с «речью» (шум 0,8 с, голос 1,5 с, шум 0,8 с). */
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const { ok, done } = require('./lib.js');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'vnmap.html');

function makeWav(file) {
  const sr = 48000, n = Math.round(sr * 3.1), buf = Buffer.alloc(44 + n * 2); let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const t = i / sr; let v = 0.02 * rnd();
    if (t > 0.8 && t < 2.3) { const env = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3 * (t - 0.8)); v += 0.2 * env * (Math.sin(2 * Math.PI * 180 * t) + 0.5 * Math.sin(2 * Math.PI * 360 * t) + 0.3 * Math.sin(2 * Math.PI * 900 * t)); }
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(v * 32767))), 44 + i * 2);
  }
  fs.writeFileSync(file, buf);
}

(async () => {
  const wav = path.join(os.tmpdir(), 'vr1-fake-mic.wav'); makeWav(wav);
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + wav, '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1, permissions: ['microphone'], acceptDownloads: true });
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await p.addInitScript(() => { try { localStorage.setItem('vnmap.hint.modes', '1'); } catch (e) { } });
  await p.goto(URL);
  await p.waitForFunction(() => typeof P !== 'undefined' && P && Array.isArray(P.nodes), null, { timeout: 15000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('.backdrop').forEach(b => b.remove()); MODALS.length = 0; });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const closeAll = async () => { await ev(() => { closePopover(); MODALS.slice().forEach(m => m.close()); }); await p.waitForTimeout(200); };
  const waitPhase = (ph, ms) => p.waitForFunction(x => VRW && VRW.st.phase === x, ph, { timeout: ms || 15000 });

  console.log('— подключение');
  const wire = await ev(() => {
    const keys = Object.keys(D).filter(k => /^(vr\.|tw\.voicerec\.)/.test(k)), bad = k => { const v = D[k][1]; return Array.isArray(v) ? v.some(x => /[А-Яа-яЁё]/.test(x)) : /[А-Яа-яЁё]/.test(v); };
    const lsn = TOUR_LESSONS.find(l => l.id === 'voicerec');
    return {
      tool: !!TOOL_ITEMS.find(x => x.id === 'voicerec'), cmd: palCommands().some(c => c.title.startsWith(t('vr.btn'))), n: keys.length,
      en: keys.filter(bad), empty: keys.filter(k => !D[k][0] || !D[k][1]),
      lesson: !!lsn, spec: !!TW_SPEC.voicerec, steps: twBuild('voicerec').length, strip: TOOL_ALIAS.voicerec === 'voicesheet' && UI_STRIP.some(g => g.id === 'text' && g.items.includes('voicesheet')), lvl: Array.isArray(UI_LVL.voicerec), kw: !!PAL_INTENT.voicerec,
      twMissing: [1, 2, 3, 4].filter(i => !D['tw.voicerec.' + i] || !D['tw.voicerec.' + i + '.p']).length, twTask: !!D['tw.voicerec.4.t'],
      lessonEn: lsn ? lsn.why[1] + lsn.tip[1] + lsn.how.map(x => x[1]).join('') : 'Я',
      help: HELP.ru.some(s => s.items.some(x => x.startsWith('Запись озвучки (1.7.35)'))) && HELP.en.some(s => s.items.some(x => x.startsWith('Voice recorder (1.7.35)'))),
      helpEn: HELP.en.flatMap(s => s.items).filter(x => x.startsWith('Voice recorder (1.7.35)')).some(x => /[А-Яа-яЁё]/.test(x)),
      fns: ['vrProcess', 'vrDenoise', 'vrToOgg', 'vrToWav', 'vrMicOpen', 'openVoiceRec', 'vrZip', 'vrExpandZips'].every(f => typeof window[f] === 'function'),
    };
  });
  ok(wire.tool && wire.cmd && wire.fns, 'пункт в «Инструментах», команда в Ctrl+K, функции на месте', wire);
  ok(wire.n > 80, 'тексты окна на месте', wire.n);
  ok(!wire.en.length && !wire.empty.length, 'в английских текстах нет кириллицы, пустых переводов нет', [wire.en, wire.empty]);
  ok(wire.lesson && wire.spec && wire.steps === 6 && wire.strip && wire.lvl && wire.kw, 'урок, практика (6 шагов), «Озвучка» в разделе «Тексты» (с 1.7.65 запись открывается из неё), режимы и слова поиска', wire);
  ok(wire.twMissing === 0 && wire.twTask && !/[А-Яа-яЁё]/.test(wire.lessonEn), 'тексты практики и урока на двух языках');
  ok(wire.help && !wire.helpEn, 'справка: абзац про запись на двух языках');

  console.log('— ядро: числа');
  const core = await ev(async () => {
    const o = {}, sr = 48000;
    let seed = 99; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
    const rms = (a, s, e) => { let q = 0, n = 0; for (let i = s; i < e; i++) { q += a[i] * a[i]; n++; } return Math.sqrt(q / n); };
    const mk = (nz, sp, lead, dur, tail) => { const n = Math.round(sr * (lead + dur + tail)), x = new Float32Array(n); for (let i = 0; i < n; i++) { let v = nz * 2 * rnd(); const t = i / sr; if (t > lead && t < lead + dur) { const env = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3 * (t - lead)); v += sp * env * (Math.sin(2 * Math.PI * 180 * t) + 0.5 * Math.sin(2 * Math.PI * 360 * t) + 0.3 * Math.sin(2 * Math.PI * 900 * t)); } x[i] = v; } return x; };
    // БПФ
    const N = 256, re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = Math.sin(2 * Math.PI * 8 * i / N);
    vrFft(re, im); let mx = 0, mi = 0; for (let k = 0; k < N / 2; k++) { const m = Math.hypot(re[k], im[k]); if (m > mx) { mx = m; mi = k; } } o.fftBin = mi; o.fftMag = Math.round(mx);
    // фильтр
    const hp = (f) => { const x = new Float32Array(sr); for (let i = 0; i < sr; i++) x[i] = Math.sin(2 * Math.PI * f * i / sr); const y = vrHighpass(x, sr, 70); return rms(y, sr / 2, sr) / rms(x, sr / 2, sr); };
    o.hp20 = hp(20); o.hp1k = hp(1000);
    // шумоподавление
    const x = mk(0.01, 0.1, 0.8, 1.5, 0.8), dn = vrDenoise(x, sr, 2);
    o.dn = { applied: dn.applied, skipped: dn.skipped }; o.nzB = vrDb(rms(x, 4800, 28800)); o.nzA = vrDb(rms(dn.y, 4800, 28800)); o.spB = vrDb(rms(x, sr, 2 * sr)); o.spA = vrDb(rms(dn.y, sr, 2 * sr));
    o.strong = (() => { const d3 = vrDenoise(x, sr, 3), d1 = vrDenoise(x, sr, 1); return [vrDb(rms(d1.y, 4800, 28800)), vrDb(rms(d3.y, 4800, 28800))]; })();
    o.flat = vrDenoise(mk(0.01, 0.0, 0.5, 1, 0.5), sr, 2).skipped; o.short = vrDenoise(x.slice(0, 3000), sr, 2).skipped; o.off = vrDenoise(x, sr, 0).applied;
    // обрезка
    const rg = vrTrimRange(mk(0.003, 0.1, 1.0, 1.0, 1.0), sr); o.trim = { a: +(rg.a / sr).toFixed(2), b: +(rg.b / sr).toFixed(2) };
    o.silent = vrTrimRange(new Float32Array(sr), sr).silent === true; o.silentNoise = vrTrimRange(mk(0.003, 0, 0.5, 1, 0.5), sr).silent === true;
    // выравнивание
    const lvl = (amp) => { const y = mk(0.002, amp, 0.4, 1.5, 0.4), gate = vrGate(vrRmsFrames(y, sr)), g = vrNormalize(y, sr, gate); const rf = vrRmsFrames(y, sr); let s = 0, n = 0; for (let i = 0; i < rf.r.length; i++) if (rf.r[i] > gate.thr) { s += rf.r[i] ** 2; n++; } return { g, rmsDb: vrDb(Math.sqrt(s / n)), peak: vrPeak(y) }; };
    o.loud = lvl(0.5); o.quiet = lvl(0.02); o.mid = lvl(0.1);
    const sp = mk(0.002, 0.02, 0.4, 1.5, 0.4); sp[30000] = 0.9; sp[30001] = -0.9; vrNormalize(sp, sr); o.spike = vrPeak(sp);
    o.clip = [vrClipped(Float32Array.from([0, 1, 1, 1, 0])), vrClipped(Float32Array.from([0, 1, 0, 1, 0, 0.99, 0.99]))];
    // всё вместе
    const pr = vrProcess(x, sr, { nr: 2, norm: true, trim: true }); o.pr = { dur: +pr.info.dur.toFixed(2), lead: +pr.info.lead.toFixed(2), tail: +pr.info.tail.toFixed(2), gain: +pr.info.gainDb.toFixed(1), peak: +pr.info.peak.toFixed(2), dn: pr.info.dn, silent: pr.info.silent };
    const pr0 = vrProcess(x, sr, { nr: 0, norm: false, trim: false }); let same = 0; for (let i = 100; i < x.length - 300; i++) if (pr0.pcm[i] === x[i]) same++; o.raw = { dur: pr0.info.dur, sameShare: same / (x.length - 400), gain: pr0.info.gainDb };
    o.prSilent = vrProcess(new Float32Array(sr * 2), sr, { nr: 2, norm: true, trim: true }).info.silent;
    o.noMut = (() => { const c = Float32Array.from(x), a = vrProcess(x, sr, { nr: 2, norm: true, trim: true }); return c.every((v, i) => v === x[i]); })();
    // огибающая
    const pk = vrPeaks(Float32Array.from([0.5, -0.2, 0.1, 0.9, -0.7, 0]), 3); o.peaks = Array.from(pk).map(v => +v.toFixed(1)).join(',');
    // ошибки
    o.err = ['NotAllowedError', 'NotFoundError', 'NotReadableError', 'WeirdError'].map(n => vrErr({ name: n, message: 'x' }).vr).join(',');
    // настройки
    S.vrec = { nr: 9, fmt: 'mp3', dev: 5 }; const c = vrCfg(); o.cfg = [c.nr, c.fmt, c.dev, c.norm, c.trim, c.ins, c.simple].join('|'); S.vrec = null;
    return o;
  });
  ok(core.fftBin === 8 && core.fftMag === 128, 'БПФ находит нужную частоту', [core.fftBin, core.fftMag]);
  ok(core.hp20 < 0.1 && core.hp1k > 0.97, 'фильтр срезает гул 20 Гц и не трогает 1 кГц', [core.hp20, core.hp1k]);
  ok(core.dn.applied && core.nzB - core.nzA > 6, 'шумоподавление снижает шум больше чем на 6 дБ', [core.nzB, core.nzA]);
  ok(Math.abs(core.spB - core.spA) < 1.5, 'громкость голоса при этом почти не меняется (меньше 1,5 дБ)', [core.spB, core.spA]);
  ok(core.strong[1] < core.strong[0] - 2, 'сильное подавление тише слабого', core.strong);
  ok(core.flat === 'flat' && core.short === 'short' && core.off === false, 'без пауз и в слишком короткой записи подавление пропускается, на «выключено» не работает', [core.flat, core.short, core.off]);
  ok(Math.abs(core.trim.a - 0.85) < 0.08 && Math.abs(core.trim.b - 2.3) < 0.1, 'обрезка оставляет запас 0,15 с в начале и 0,3 с в конце', core.trim);
  ok(core.silent && core.silentNoise, 'запись без голоса (тишина, один шум) определяется как пустая', [core.silent, core.silentNoise]);
  ok(Math.abs(core.loud.rmsDb + 20) < 3.5 && Math.abs(core.quiet.rmsDb + 20) < 3.5 && Math.abs(core.mid.rmsDb + 20) < 3.5, 'громкая, средняя и тихая записи приходят к одной громкости (около −20 дБ)', [core.loud.rmsDb, core.mid.rmsDb, core.quiet.rmsDb]);
  ok(core.loud.peak <= 1 && core.loud.g < 0 && core.spike <= 1 && core.spike > 0.8, 'громкая запись становится тише; резкий пик поджимается мягко и не выходит за потолок', [core.loud, core.spike]);
  ok(core.quiet.g > 8, 'тихая запись становится громче', core.quiet.g);
  ok(core.clip[0] === true && core.clip[1] === false, 'перегрузка (три потолочных отсчёта подряд) находится', core.clip);
  ok(core.pr.dn === 'on' && Math.abs(core.pr.dur - 1.95) < 0.15 && core.pr.peak <= 1 && !core.pr.silent, 'вся цепочка: подавление, обрезка до 1,95 с, пики в норме', core.pr);
  ok(core.raw.dur > 3.0 && core.raw.sameShare > 0.99 && core.raw.gain === 0, 'всё выключено: запись не меняется', core.raw);
  ok(core.prSilent && core.noMut, 'пустая запись помечена, исходный массив не портится', [core.prSilent, core.noMut]);
  ok(core.peaks === '-0.2,0.5,0,0.9,-0.7,0', 'огибающая для рисования: минимумы и максимумы', core.peaks);
  ok(core.err === 'denied,nodev,busy,other', 'ошибки микрофона разобраны по видам', core.err);
  ok(core.cfg === '2|ogg||true|true|true|false', 'настройки приходят в порядок (пределы, формат, значения по умолчанию)', core.cfg);

  console.log('— ядро: файлы');
  const fl = await ev(async () => {
    const o = {}, sr = 48000;
    const x = new Float32Array(sr * 6); for (let i = 0; i < x.length; i++) x[i] = 0.3 * Math.sin(2 * Math.PI * 220 * i / sr) * (0.6 + 0.4 * Math.sin(i / 5000));
    const w = vrToWav(x, sr); const wb = new Uint8Array(await w.arrayBuffer()); o.wav = { size: w.size, riff: String.fromCharCode(...wb.slice(0, 4)), rate: new DataView(wb.buffer).getUint32(24, true) };
    const wd = await vrDecode(w); o.wavDur = +(wd.pcm.length / wd.sr).toFixed(3);
    o.sup = await vrOggSupported();
    const t0 = performance.now(), b = await vrToOgg(x, sr); o.ms = Math.round(performance.now() - t0);
    if (!b) { o.noOgg = true; return o; }
    const u = new Uint8Array(await b.arrayBuffer()); o.size = b.size; o.type = b.type;
    // страницы: подпись, флаги, CRC
    const pages = []; let pos = 0, crcOk = true;
    while (pos < u.length) {
      const dv = new DataView(u.buffer, pos); if (String.fromCharCode(u[pos], u[pos + 1], u[pos + 2], u[pos + 3]) !== 'OggS') { o.badSig = pos; break; }
      const ns = u[pos + 26]; let size = 0; for (let i = 0; i < ns; i++) size += u[pos + 27 + i];
      const len = 27 + ns + size, copy = u.slice(pos, pos + len), want = new DataView(copy.buffer).getUint32(22, true); copy.fill(0, 22, 26);
      if (vrOggCrc(copy) !== want) crcOk = false;
      pages.push({ flags: u[pos + 5], gran: dv.getUint32(6, true) + dv.getUint32(10, true) * 4294967296, seq: dv.getUint32(18, true), len }); pos += len;
    }
    o.pages = pages.length; o.crcOk = crcOk; o.bos = pages[0].flags === 2; o.eos = pages[pages.length - 1].flags === 4;
    o.seq = pages.every((pg, i) => pg.seq === i); o.head = String.fromCharCode(...u.slice(28, 36)); o.tags = String.fromCharCode(...u.slice(pages[0].len + 27 + 1, pages[0].len + 27 + 1 + 8));
    const pre = u[28 + 10] | (u[28 + 11] << 8); o.lastGran = pages[pages.length - 1].gran - pre; o.samples = x.length;
    const grans = pages.slice(2).map(pg => pg.gran); o.mono = grans.every((g, i) => i === 0 || g > grans[i - 1]);
    const d = await vrDecode(b); const rms = a => { let q = 0; for (let i = 0; i < a.length; i++) q += a[i] * a[i]; return Math.sqrt(q / a.length); };
    o.dec = { dur: +(d.pcm.length / d.sr).toFixed(3), rmsIn: +(20 * Math.log10(rms(x))).toFixed(2), rmsOut: +(20 * Math.log10(rms(d.pcm))).toFixed(2) };
    o.audioEl = await new Promise(res => { const a = new Audio(URL.createObjectURL(b)); a.onloadedmetadata = () => res(+a.duration.toFixed(2)); a.onerror = () => res('error'); setTimeout(() => res('timeout'), 5000); });
    const pk = await vrPack(x, sr, 'ogg'), pw = await vrPack(x, sr, 'wav'); o.pack = [pk.ext, pw.ext];
    const rs = await vrResample(new Float32Array(44100), 44100, 48000); o.resample = rs.length;
    return o;
  });
  ok(fl.wav.riff === 'RIFF' && fl.wav.rate === 48000 && fl.wav.size === 44 + 48000 * 6 * 2 && Math.abs(fl.wavDur - 6) < 0.01, 'WAV: заголовок, частота, размер, читается обратно', fl.wav);
  ok(fl.sup && !fl.noOgg, 'браузер умеет сжимать в Opus', fl.sup);
  ok(fl.size < 80000 && fl.type === 'audio/ogg', 'OGG в разы меньше WAV (6 с речи около 48 КБ)', [fl.size, fl.type]);
  ok(fl.pages > 3 && fl.bos && fl.eos && fl.seq && fl.crcOk && fl.head === 'OpusHead' && fl.tags === 'OpusTags', 'контейнер Ogg: страницы по порядку, контрольные суммы сходятся, заголовок и теги на месте', [fl.pages, fl.bos, fl.eos, fl.seq, fl.crcOk]);
  ok(fl.lastGran === fl.samples && fl.mono, 'позиция последней страницы равна числу настоящих отсчётов, позиции растут', [fl.lastGran, fl.samples]);
  ok(Math.abs(fl.dec.dur - 6) < 0.01 && Math.abs(fl.dec.rmsIn - fl.dec.rmsOut) < 0.5, 'файл читается обратно: длина 6 с, громкость та же', fl.dec);
  ok(typeof fl.audioEl === 'number' && Math.abs(fl.audioEl - 6) < 0.1, 'элемент audio открывает файл (так он будет звучать в окне)', fl.audioEl);
  ok(fl.pack.join() === 'ogg,wav' && fl.resample === 48000, 'выбор формата и пересчёт частоты 44,1 → 48 кГц', [fl.pack, fl.resample]);

  console.log('— окно: подготовка проекта');
  const setup = () => ev(() => {
    P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = [];
    createChar('Ева', 'eva'); createChar('Макс', 'mx');
    const act = addMember('Ирина Голос'); const ce = P.characters.find(c => c.tag === 'eva'); ce.actor = act.id;
    const a = addNode('chapter', 0, 0), b = addNode('chapter', 400, 0);
    a.title = 'Глава 1'; b.title = 'Глава 2';
    a.files[0].script = '"Тихий вечер."\neva "Привет, как дела?" # шёпотом\nmx happy "Всё хорошо, спасибо."\neva "Тогда пойдём."';
    b.files[0].script = 'mx "Вторая глава начинается."\neva "Я готова."';
    addEdge(a.id, b.id); P.startId = a.id; reindex(); commit(true);
    return { a: a.id, b: b.id };
  });
  await setup(); await closeAll();
  const scripts = () => ev(() => ({ a: P.nodes[0].files[0].script, b: P.nodes[1].files[0].script }));
  const state = () => ev(() => { const d = vcCollect(true); return d.items.map(x => ({ k: x.k, who: x.r.who, st: x.status, file: x.file, sug: x.sug, plain: x.r.plain })); });

  console.log('— окно: открытие');
  await ev(() => { TOOL_ITEMS.find(x => x.id === 'voicerec').run(); });
  await p.waitForSelector('.vr-m #vr-list .vr-qi');
  const w0 = await ev(() => ({ rows: document.querySelectorAll('#vr-list .vr-qi').length, grp: [...document.querySelectorAll('#vr-grp option')].map(o => o.textContent).join('|'), text: document.getElementById('vr-text').textContent, who: document.querySelector('.vr-who').textContent, emo: (document.querySelector('.vr-cast .vc-emo') || {}).textContent, note: (document.querySelector('.vr-note') || {}).textContent, ctx: document.querySelectorAll('.vr-ctx').length, prog: document.getElementById('vr-prog').textContent, over: document.querySelector('.vr-m').scrollWidth > document.querySelector('.vr-m').clientWidth }));
  ok(w0.rows === 5 && /Рассказчик/.test(w0.grp), 'очередь: пять реплик с именем (рассказчик в очередь не входит, его можно выбрать отдельно)', w0);
  ok(/Привет, как дела/.test(w0.text) && /Ева/.test(w0.who) && /шёпотом/.test(w0.note || ''), 'показаны текст, говорящий и заметка для актёра', [w0.text, w0.who, w0.note]);
  ok(/Ирина Голос/.test(w0.grp) && /Макс/.test(w0.grp), 'в списке «Кто читает»: актёр из карточки героя и сам герой без актёра', w0.grp);
  ok(/Записано 0 из 5/.test(w0.prog) && !w0.over, 'прогресс «Записано 0 из 5», окно без горизонтальной прокрутки', w0.prog);
  const keys0 = (await state()).map(x => x.k);

  console.log('— окно: микрофон и запись');
  await p.waitForFunction(() => VRW && VRW.st.mic, null, { timeout: 8000 });
  await p.waitForTimeout(700);
  const m1 = await ev(() => ({ live: !!document.querySelector('.vr-live'), lv: parseFloat(document.querySelector('#vr-meter .vr-lv').style.width) || 0, sr: VRW.st.mic.sr, dev: document.querySelectorAll('#vr-dev option').length }));
  ok(m1.live && m1.sr === 48000, 'микрофон включился сам (разрешение уже есть), частота 48 кГц', m1);
  ok(m1.lv >= 0, 'полоска уровня на месте', m1.lv);
  await p.click('#vr-rec');
  await p.waitForSelector('#vr-stop');
  const lv = await ev(async () => { let best = 0; for (let i = 0; i < 25; i++) { await new Promise(r => setTimeout(r, 100)); best = Math.max(best, parseFloat(document.querySelector('#vr-meter .vr-lv').style.width) || 0); } return { best, clock: document.getElementById('vr-clock').textContent, live: document.querySelector('.vr-rec').classList.contains('live') }; });
  ok(lv.best > 5 && lv.live && lv.clock !== '0:00.0', 'идёт запись: рамка горит, часы бегут, полоска уровня двигается', lv);
  await p.click('#vr-stop'); await waitPhase('review');
  const tk = await ev(() => { const tk = VRW.st.take; return { dur: tk.info.dur, silent: tk.info.silent, fmt: tk.fmt, size: tk.size, chips: [...document.querySelectorAll('.vr-chip')].map(c => c.textContent).join(' | '), wave: !!document.getElementById('vr-wave'), warn: document.querySelectorAll('.vr-warn').length, peak: tk.info.peak, gain: tk.info.gainDb, dn: tk.info.dn }; });
  ok(!tk.silent && tk.dur > 0.5 && tk.dur < 4 && tk.fmt === 'ogg' && tk.size > 500, 'запись обработана и упакована в OGG', tk);
  ok(tk.wave && /Длина/.test(tk.chips) && /Громкость/.test(tk.chips) && tk.peak <= 1, 'видны волна и сведения: длина, поправка громкости', tk.chips);
  await p.click('#vr-play'); await p.waitForTimeout(600);
  const pl = await ev(() => ({ playing: VRW.st.playing, label: document.getElementById('vr-play').textContent }));
  ok(pl.playing === 'take' && /Остановить/.test(pl.label), 'прослушивание идёт, кнопка меняется на «Остановить»', pl);
  await p.click('#vr-play'); await p.waitForTimeout(150);
  ok((await ev(() => VRW.st.playing)) === '', 'остановка прослушивания');

  console.log('— окно: сохранение');
  await p.click('#vr-save');
  await p.waitForFunction(() => VRW && VRW.st.phase === 'idle' && document.querySelectorAll('#vr-list .vr-qi.s-ready').length === 0 && document.getElementById('vr-text').textContent.includes('Всё хорошо'), null, { timeout: 15000 });
  const s1 = await state(), sc1 = await scripts();
  const ev1 = await ev(() => { const a = P.assets.find(x => x.kind === 'voice'); const f = a && a.files['']; return { n: P.assets.filter(x => x.kind === 'voice').length, name: a && a.name, path: a && a.path, file: f && f.name, size: f && f.size, vv: a && a.vv && a.vv[''] && a.vv[''].t, fresh: vfOfLine(vcCollect(true).items[1]), blob: a && f ? !!(BLOB.mem.get(f.bid)) : false }; });
  ok(s1[1].st === 'ready' && s1[0].st === 'need' && s1[2].st === 'need', 'реплика стала «Озвучена», остальные нет', s1.map(x => x.st));
  ok(/voice "audio\/voice\/eva_glava_1_\d+\.ogg"\neva "Привет, как дела\?" # шёпотом/.test(sc1.a), 'перед репликой вставлена строка voice, заметка осталась', sc1.a);
  ok(ev1.n === 1 && /^eva_glava_1/.test(ev1.name) && /\.ogg$/.test(ev1.file) && ev1.size > 500 && ev1.blob, 'в реестре ресурс «Голос» с файлом OGG', ev1);
  ok(ev1.vv === 'Привет, как дела?' && ev1.fresh === 'ok', 'актуальность озвучки запомнила текст, статус «актуальна»', [ev1.vv, ev1.fresh]);
  ok(JSON.stringify(s1.map(x => x.k)) === JSON.stringify(keys0), 'ключи реплик не сдвинулись после вставки строки voice', [s1.map(x => x.k), keys0]);
  const nx = await ev(() => ({ cur: VRW.cur().r.plain, prog: document.getElementById('vr-prog').textContent, txt: [...document.querySelectorAll('.toast')].map(x => x.textContent).join('|') }));
  ok(/Всё хорошо/.test(nx.cur) && /Записано 1 из 5/.test(nx.prog), 'открылась следующая реплика без записи, прогресс обновился', nx);
  ok(/Строка voice вставлена/.test(nx.txt), 'сообщение: запись сохранена и строка вставлена', nx.txt);
  await ev(() => { undo(); }); await p.waitForTimeout(300);
  const sc2 = await scripts();
  ok(!/voice "/.test(sc2.a), 'одна отмена (Ctrl+Z) убирает вставленную строку voice', sc2.a);
  await ev(() => { redo(); }); await p.waitForTimeout(300);
  ok(/voice "audio\/voice/.test((await scripts()).a), 'повтор возвращает строку');
  await closeAll();
  ok((await ev(() => VRW === null)), 'после закрытия окна ссылка на него снята');

  console.log('— окно: «все реплики» и перезапись');
  await ev(() => { VRS.what = 'all'; VRS.cur = ''; openVoiceRec({}); });
  await p.waitForSelector('#vr-list .vr-qi');
  await p.waitForFunction(() => VRW && VRW.st.mic, null, { timeout: 8000 });
  const all1 = await ev(() => ({ rows: document.querySelectorAll('#vr-list .vr-qi').length, ready: document.querySelectorAll('#vr-list .vr-qi.s-ready').length }));
  ok(all1.rows === 5 && all1.ready === 1, 'в режиме «Все реплики» озвученная тоже в очереди', all1);
  await ev(() => { const it = VRW.data().items.find(x => x.status === 'ready'); VRW.go(it.k); });
  await p.waitForSelector('#vr-curfile');
  const cur = await ev(() => ({ txt: document.getElementById('vr-curfile').textContent }));
  ok(/Уже есть запись/.test(cur.txt) && /останется в «Истории записей»/.test(cur.txt), 'у озвученной реплики видно, что запись уже есть и что будет при замене', cur.txt);
  await p.click('#vr-cur-play'); await p.waitForTimeout(500);
  ok((await ev(() => VRW.st.playing)) === 'cur', 'текущую запись можно прослушать');
  await p.click('#vr-cur-play');
  const before = await ev(() => { const a = P.assets.find(x => x.kind === 'voice'); return { bid: a.files[''].bid, hist: ((a.vv[''] || {}).h || []).length }; });
  await p.click('#vr-rec'); await p.waitForSelector('#vr-stop'); await p.waitForTimeout(2300); await p.click('#vr-stop'); await waitPhase('review');
  await p.click('#vr-save'); await p.waitForFunction(() => VRW.st.phase === 'idle', null, { timeout: 15000 }); await p.waitForTimeout(300);
  const after = await ev(() => { const a = P.assets.filter(x => x.kind === 'voice'); return { n: a.length, bid: a[0].files[''].bid, hist: ((a[0].vv[''] || {}).h || []).length, voiceLines: (P.nodes[0].files[0].script.match(/^voice /gm) || []).length }; });
  ok(after.n === 1 && after.bid !== before.bid && after.hist === before.hist + 1 && after.voiceLines === 1, 'перезапись заменяет файл у того же ресурса, прежняя запись ушла в историю, строка voice одна', [before, after]);
  ok((await ev(() => VRW.cur().r.plain)).length > 0, 'после перезаписи открыта следующая реплика');

  console.log('— окно: клавиши и переходы');
  await ev(() => { VRW.go(VRW.queue()[0].k); });
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(150);
  const k1 = await ev(() => VRW.cur().r.plain);
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(150);
  const k2 = await ev(() => VRW.cur().r.plain);
  ok(k1 !== k2, 'стрелки переходят по репликам', [k1, k2]);
  await ev(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('Space'); await p.waitForSelector('#vr-stop', { timeout: 5000 });
  ok(await ev(() => VRW.st.phase === 'rec'), 'Пробел начинает запись');
  await p.waitForTimeout(2300); await p.keyboard.press('Space'); await waitPhase('review');
  ok(true, 'Пробел останавливает запись, запись обрабатывается');
  await p.keyboard.press('r'); await p.waitForSelector('#vr-stop', { timeout: 5000 });
  ok(await ev(() => VRW.st.phase === 'rec' && !VRW.st.take), 'клавиша R: запись заново, прежняя отброшена');
  await p.waitForTimeout(1500); await p.keyboard.press('Enter'); await waitPhase('review');
  ok(true, 'Enter во время записи останавливает её');

  console.log('— окно: пустая и перегруженная записи, предупреждения');
  const sil = await ev(async () => { await VRW.finish({ pcm: new Float32Array(48000 * 2), sr: 48000 }); return { warn: document.querySelector('.vr-warn').textContent, save: !!document.getElementById('vr-save'), play: !!document.getElementById('vr-play') }; });
  ok(/Голоса в записи не слышно/.test(sil.warn) && !sil.save && !sil.play, 'тишина: объяснение и нельзя сохранить', sil);
  const clip = await ev(async () => { const x = new Float32Array(48000 * 2); for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, 2.5 * Math.sin(2 * Math.PI * 200 * i / 48000))) * (i > 24000 && i < 72000 ? 1 : 0.01); await VRW.finish({ pcm: x, sr: 48000 }); return { warns: [...document.querySelectorAll('.vr-warn')].map(w => w.textContent).join('|'), save: !!document.getElementById('vr-save') }; });
  ok(/перегружена/.test(clip.warns) && clip.save, 'перегрузка: предупреждение, сохранить всё же можно', clip);
  const quiet = await ev(async () => { const x = new Float32Array(48000 * 3); for (let i = 0; i < x.length; i++) x[i] = (i > 24000 && i < 96000 ? 0.008 * Math.sin(2 * Math.PI * 200 * i / 48000) : 0.00002 * Math.sin(i)); await VRW.finish({ pcm: x, sr: 48000 }); return [...document.querySelectorAll('.vr-warn')].map(w => w.textContent).join('|'); });
  ok(/очень тихий/.test(quiet), 'очень тихий голос: предупреждение про шум', quiet);
  await ev(() => VRW.discard());

  console.log('— окно: настройки');
  await p.click('#vr-cfg'); await p.waitForSelector('#vr-set');
  await p.click('.vr-nr button:nth-child(4)'); await p.click('#vr-norm'); await p.click('#vr-trim');
  await p.selectOption('#vr-set .vr-fmt', 'wav'); await p.click('#vr-ins');
  const cfg1 = await ev(() => { const c = vrCfg(); return [c.nr, c.norm, c.trim, c.fmt, c.ins].join('|'); });
  ok(cfg1 === '3|false|false|wav|false', 'настройки обработки сохраняются', cfg1);
  await ev(async () => { const x = new Float32Array(48000 * 3); for (let i = 0; i < x.length; i++) x[i] = (i > 24000 && i < 96000 ? 0.2 * Math.sin(2 * Math.PI * 200 * i / 48000) : 0.002 * Math.sin(i * 7)); await VRW.finish({ pcm: x, sr: 48000 }); });
  const raw1 = await ev(() => { const tk = VRW.st.take; return { fmt: tk.fmt, dur: tk.info.dur, gain: tk.info.gainDb, lead: tk.info.lead }; });
  ok(raw1.fmt === 'wav' && Math.abs(raw1.dur - 3) < 0.01 && raw1.gain === 0 && raw1.lead === 0, 'с выключенной обработкой запись целая, формат WAV', raw1);
  // реплика без записи, строка voice не вставляется, формат из настроек
  await ev(() => { const it = VRW.data().items.find(x => x.status === 'need' && x.r.who === 'mx'); VRW.go(it.k); });
  await p.waitForTimeout(150);
  const sBefore = await scripts();
  await ev(async () => { await VRW.finish({ pcm: (() => { const x = new Float32Array(48000 * 3); for (let i = 0; i < x.length; i++) x[i] = (i > 24000 && i < 96000 ? 0.2 * Math.sin(2 * Math.PI * 200 * i / 48000) : 0.002 * Math.sin(i * 7)); return x; })(), sr: 48000 }); });
  await p.click('#vr-save'); await p.waitForFunction(() => VRW.st.phase === 'idle', null, { timeout: 15000 }); await p.waitForTimeout(300);
  const sAfter = await scripts();
  const asw = await ev(() => { const a = P.assets.filter(x => x.kind === 'voice'); return { n: a.length, last: a[a.length - 1].path, plan: viPlan(vcCollect(true)).rows.length }; });
  ok(sAfter.a === sBefore.a && sAfter.b === sBefore.b && asw.n === 2 && /\.wav$/.test(asw.last), 'без галочки строка voice не вставляется, но файл WAV лежит в реестре', [asw, sAfter.a === sBefore.a]);
  ok(asw.plan === 1, 'такую запись потом находит «Вставить voice…» по имени из листа', asw);
  // формат существующей записи сохраняется, даже если в настройках другой
  await ev(() => { const it = VRW.data().items.find(x => x.status === 'ready'); VRW.go(it.k); });
  await ev(async () => { await VRW.finish({ pcm: (() => { const x = new Float32Array(48000 * 3); for (let i = 0; i < x.length; i++) x[i] = (i > 24000 && i < 96000 ? 0.2 * Math.sin(2 * Math.PI * 200 * i / 48000) : 0.002 * Math.sin(i * 7)); return x; })(), sr: 48000 }); });
  await p.click('#vr-save'); await p.waitForFunction(() => VRW.st.phase === 'idle', null, { timeout: 15000 }); await p.waitForTimeout(300);
  const keep = await ev(() => { const a = P.assets.find(x => x.kind === 'voice' && /\.ogg$/.test(x.path)); return { name: a.files[''].name, type: a.files[''].type }; });
  ok(/\.ogg$/.test(keep.name), 'у озвученной реплики формат (OGG) остаётся прежним, хотя в настройках WAV', keep);
  await ev(() => { S.vrec = null; vrCfg(); });

  console.log('— окно: ошибки микрофона');
  await closeAll();
  const errs1 = await ev(async () => {
    const out = {}, real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    for (const n of ['NotAllowedError', 'NotFoundError', 'NotReadableError']) {
      navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: n }));
      const w = openVoiceRec({}); await new Promise(r => setTimeout(r, 400));
      if (!document.getElementById('vr-mic-on')) { out[n] = 'no-button'; w.m.close(); continue; }
      document.getElementById('vr-mic-on').click(); await new Promise(r => setTimeout(r, 400));
      out[n] = (document.getElementById('vr-err') || {}).textContent || ''; w.m.close(); await new Promise(r => setTimeout(r, 200));
    }
    navigator.mediaDevices.getUserMedia = real; return out;
  });
  ok(/не разрешено/.test(errs1.NotAllowedError) && /не найден/.test(errs1.NotFoundError) && /занят/.test(errs1.NotReadableError), 'понятные сообщения: не разрешено, не найден, занят', errs1);

  console.log('— режим для актёра, архив');
  await setup(); await closeAll();
  await ev(async () => {
    S.vrec = null; VRS.grp = ''; VRS.cur = ''; VRS.what = 'todo'; VRS.blk = ''; VRS.init = false;
    openVoiceRec({}); await new Promise(r => setTimeout(r, 600));
    const ids = VRW.data().items.filter(x => x.r.who === 'eva').map(x => x.k);
    const mk = async () => { const x = new Float32Array(48000 * 3); for (let i = 0; i < x.length; i++) x[i] = (i > 24000 && i < 96000 ? 0.2 * Math.sin(2 * Math.PI * 200 * i / 48000) : 0.002 * Math.sin(i * 7)); await VRW.finish({ pcm: x, sr: 48000 }); };
    for (const k of ids) { VRW.go(k); await new Promise(r => setTimeout(r, 100)); await mk(); await VRW.save(); await new Promise(r => setTimeout(r, 700)); }
  });
  const actor = await ev(async () => {
    const o = {}; document.getElementById('vr-grp').value = [...document.querySelectorAll('#vr-grp option')].find(x => /Ирина/.test(x.textContent)).value; document.getElementById('vr-grp').dispatchEvent(new Event('change'));
    await new Promise(r => setTimeout(r, 200)); document.getElementById('vr-simple').click(); await new Promise(r => setTimeout(r, 300));
    o.cls = document.querySelector('.vr-m').classList.contains('simple'); o.cfg = !!document.getElementById('vr-cfg'); o.blk = !!document.getElementById('vr-blk'); o.zip = !!document.getElementById('vr-zip'); o.cfgSaved = vrCfg().simple;
    o.fs = parseFloat(getComputedStyle(document.getElementById('vr-text') || document.body).fontSize);
    o.rows = document.querySelectorAll('#vr-list .vr-qi').length; o.who = [...document.querySelectorAll('#vr-list .vr-qw')].map(x => x.textContent).join(',');
    const es = await vrZip(VRW.data().items.filter(x => x.r.who === 'eva')); o.zipN = es.length; o.zipNames = es.map(e => e.name).join(',');
    return o;
  });
  ok(actor.cls && !actor.cfg && !actor.blk && actor.zip && actor.cfgSaved === true, 'режим для актёра: крупный вид, без настроек и блоков, есть «Сдать записи»', actor);
  ok(actor.zipN === 3 && /eva_glava_1_\d+\.ogg,eva_glava_1_\d+\.ogg,eva_glava_2_\d+\.ogg/.test(actor.zipNames), 'в архив идут записи актёра под именами из листа', [actor.zipN, actor.zipNames]);
  // автор получает архив: чистый проект, те же реплики
  const imp = await ev(async () => {
    const es = await vrZip(VRW.data().items.filter(x => x.r.who === 'eva')), zip = makeZip(es), f = new File([zip], 'ev.zip', { type: 'application/zip' });
    VRW.m.close(); await new Promise(r => setTimeout(r, 300));
    P.assets = []; for (const n of P.nodes) n.files[0].script = n.files[0].script.replace(/^voice .*\n/gm, '');
    commit(true); const d0 = vcCollect(true), need0 = d0.items.filter(x => x.status === 'need').length;
    const files = await vrExpandZips([f]); const r = await viUpload(files, d0);
    const d1 = vcCollect(true), plan = viPlan(d1); const ap = viApply(plan); const d2 = vcCollect(true);
    return { files: files.length, need0, up: r.ok, skipped: r.skipped.length, plan: plan.rows.length, done: ap.done, ready: d2.items.filter(x => x.status === 'ready').length, fresh: d2.items.filter(x => x.status === 'ready').map(x => vfOfLine(x)).join(',') };
  });
  ok(imp.files === 3 && imp.up === 3 && imp.skipped === 0 && imp.plan === 3 && imp.done === 3 && imp.ready === 3, 'автор загружает архив: записи находят свои реплики по именам, строки voice вставляются', imp);

  console.log('— лист для озвучки');
  await setup(); await closeAll();
  await ev(() => { VC.grp = ''; VC.st = 'all'; VC.q = ''; openVoiceSheet(); });
  await p.waitForSelector('#vc-rec');
  const vs = await ev(() => ({ btn: !!document.getElementById('vc-rec'), rowBtns: document.querySelectorAll('.vc-r .vc-rec').length }));
  ok(vs.btn && vs.rowBtns === 5, 'в листе озвучки есть кнопка «Записать…» и значок микрофона у каждой реплики', vs);
  await ev(() => { document.querySelectorAll('.vc-r .vc-rec')[2].click(); });
  await p.waitForSelector('.vr-m .vr-text');
  const fromRow = await ev(() => ({ text: document.getElementById('vr-text').textContent, grp: document.getElementById('vr-grp').value }));
  ok(/Тогда пойдём/.test(fromRow.text), 'значок у реплики открывает рекордер именно на ней', fromRow);
  await closeAll();

  console.log('— микрофон не включается без запроса');
  const ctx2 = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const p2 = await ctx2.newPage(); await p2.goto(URL); await p2.waitForFunction(() => typeof P !== 'undefined' && P && Array.isArray(P.nodes)); await p2.waitForTimeout(1200);
  await p2.evaluate(() => { document.querySelectorAll('.backdrop').forEach(b => b.remove()); MODALS.length = 0; const a = addNode('chapter', 0, 0); createChar('Ева', 'eva'); a.title = 'Г'; a.files[0].script = 'eva "Раз."'; reindex(); commit(true); openVoiceRec({}); });
  await p2.waitForSelector('.vr-m'); await p2.waitForTimeout(800);
  const nm = await p2.evaluate(() => ({ mic: !!VRW.st.mic, btn: !!document.getElementById('vr-mic-on') }));
  ok(!nm.mic && nm.btn, 'без разрешения окно само микрофон не включает, показывает кнопку', nm);
  await p2.click('#vr-mic-on'); await p2.waitForFunction(() => VRW.st.mic, null, { timeout: 8000 });
  await p2.evaluate(() => VRW.m.close()); await p2.waitForTimeout(300);
  ok(true, 'кнопка «Включить микрофон» работает'); await ctx2.close();

  console.log('— закрытие и сборка');
  await setup(); await closeAll();
  await ev(() => { openVoiceRec({}); });
  await p.waitForFunction(() => VRW && VRW.st.mic, null, { timeout: 8000 });
  const hold = await ev(() => { window.__ac = VRW.st.mic.ctx; window.__tr = VRW.st.mic.stream.getAudioTracks()[0]; return true; });
  await closeAll();
  const cl = await ev(() => ({ closed: window.__ac.state, track: window.__tr.readyState, w: VRW }));
  ok(cl.closed === 'closed' && cl.track === 'ended' && cl.w === null, 'после закрытия окна микрофон выключен: поток остановлен, звуковой контекст закрыт', cl);
  const build = await ev(() => { const R = compileProject({ includeSource: true }); return { leak: R.files.some(f => /vrec|VRW|vr-m/.test(f.text || '')), inP: JSON.stringify(P).includes('vrec') }; });
  ok(!build.leak && !build.inP, 'настройки записи не попадают ни в проект, ни в сборку', build);

  console.log('— вид на узком экране');
  await ev(() => { S.vrec = null; VRS.grp = ''; VRS.init = false; openVoiceRec({}); });
  await p.setViewportSize({ width: 420, height: 800 }); await p.waitForTimeout(700);
  const mob = await ev(() => { const m = document.querySelector('.vr-m'); return { over: m.scrollWidth > m.clientWidth + 1, pageOver: document.documentElement.scrollWidth > innerWidth + 1, text: !!document.getElementById('vr-text'), rec: document.getElementById('vr-rec') ? document.getElementById('vr-rec').getBoundingClientRect().right <= innerWidth : false }; });
  ok(!mob.over && !mob.pageOver && mob.text && mob.rec, 'на ширине 420 px окно без горизонтальной прокрутки, кнопка записи на экране', mob);
  await p.screenshot({ path: path.join(os.tmpdir(), 'vr-mobile.png') });
  await p.setViewportSize({ width: 1400, height: 900 }); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(os.tmpdir(), 'vr-desktop.png') });
  await closeAll();
  await browser.close();
  done(errors);
})();
