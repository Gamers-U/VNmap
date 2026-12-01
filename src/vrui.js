'use strict';
/* ====== Запись озвучки: окно (1.7.35) ======
   Запись прямо в программе, реплика за репликой. Окно показывает очередь реплик (по актёру или персонажу, по блоку; только без записи или все),
   перед глазами: кто говорит, эмоция, заметка для актёра, соседние реплики для контекста. «Записать» (Пробел) → «Стоп» → запись обрабатывается
   (шумоподавление, обрезка тишины, выравнивание громкости, vrcore.js) и сразу звучит в том виде, в каком уйдёт в игру. «Сохранить и дальше» (Enter)
   кладёт файл в реестр («Голос»), вставляет строку voice перед репликой и переходит к следующей. Запись, уже стоящая у реплики, заменяется новой
   (прежняя остаётся в «Истории записей» окна «Актуальность озвучки»). Режим для актёра: только его реплики, крупный текст, без настроек;
   записи можно сдать архивом .zip, а автор загружает архив кнопкой «Вставить voice…» в листе озвучки. */

Object.assign(D, {
  'vr.btn': ['Запись озвучки…', 'Voice recorder…'],
  'vr.title': ['Запись озвучки', 'Voice recorder'],
  'vr.intro': ['Читайте реплики по очереди и записывайте прямо здесь. Программа убирает шум и паузы по краям, выравнивает громкость и кладёт файл в реплику.', 'Read the lines one by one and record right here. The app removes noise and pauses at the edges, evens out the volume and attaches the file to the line.'],
  'vr.who': ['Кто читает', 'Who reads'],
  'vr.who.all': ['Все (кроме рассказчика)', 'Everyone (except the narrator)'],
  'vr.blk': ['Блок', 'Block'], 'vr.blk.all': ['Все блоки', 'All blocks'],
  'vr.what': ['Что записывать', 'What to record'],
  'vr.what.todo': ['Только без записи', 'Only without a recording'],
  'vr.what.all': ['Все реплики', 'All lines'],
  'vr.simple': ['Режим для актёра', 'Actor mode'],
  'vr.simple.t': ['Только реплики одного голоса, крупный текст, без настроек. Записи можно сдать архивом.', 'Only one voice’s lines, large text, no settings. The recordings can be handed in as an archive.'],
  'vr.simple.off': ['Обычный режим', 'Normal mode'],
  'vr.settings': ['Обработка записи', 'Processing'],
  'vr.nr': ['Шумоподавление', 'Noise reduction'],
  'vr.nr.0': ['Выключено', 'Off'], 'vr.nr.1': ['Слабое', 'Light'], 'vr.nr.2': ['Обычное', 'Normal'], 'vr.nr.3': ['Сильное', 'Strong'],
  'vr.norm': ['Выровнять громкость', 'Even out the volume'],
  'vr.trim': ['Обрезать тишину по краям', 'Trim silence at the edges'],
  'vr.fmt': ['Формат файла', 'File format'],
  'vr.fmt.ogg': ['OGG (Opus)', 'OGG (Opus)'], 'vr.fmt.wav': ['WAV без сжатия', 'WAV, uncompressed'],
  'vr.ins': ['Вставлять строку voice перед репликой', 'Insert a voice line before the line'],
  'vr.ins.t': ['Без неё игра не знает, что к реплике есть запись. Одна отмена (Ctrl+Z) убирает вставку.', 'Without it the game does not know the line has a recording. One undo (Ctrl+Z) removes the insertion.'],
  'vr.dev': ['Микрофон', 'Microphone'], 'vr.dev.def': ['По умолчанию', 'Default'],
  'vr.mic.on': ['Включить микрофон', 'Turn the microphone on'],
  'vr.mic.live': ['Микрофон включён', 'Microphone is on'],
  'vr.mic.off': ['Микрофон выключен', 'Microphone is off'],
  'vr.mic.wait': ['Включаю микрофон…', 'Turning the microphone on…'],
  'vr.mic.lost': ['Микрофон отключился. Включите его снова.', 'The microphone was disconnected. Turn it on again.'],
  'vr.err.denied': ['Микрофону не разрешено работать. Разрешите его в настройках системы и браузера и включите снова.', 'The microphone is not allowed. Allow it in the system and browser settings and turn it on again.'],
  'vr.err.denied.d': ['Микрофону не разрешено работать. В программе Карты новеллы за микрофон отвечает оболочка версии 1.7.35 или новее: нажмите «Обновить» внизу окна. Если версия новая, разрешите микрофон в настройках системы.', 'The microphone is not allowed. In the desktop app the shell version 1.7.35 or newer is needed: press “Update” at the bottom of the window. If the version is new, allow the microphone in the system settings.'],
  'vr.err.nodev': ['Микрофон не найден. Подключите его и включите снова.', 'No microphone found. Plug one in and turn it on again.'],
  'vr.err.busy': ['Микрофон занят другой программой или недоступен. Закройте её и включите снова.', 'The microphone is used by another app or unavailable. Close it and turn it on again.'],
  'vr.err.nomedia': ['Эта программа не умеет записывать звук с микрофона.', 'This app cannot record from a microphone.'],
  'vr.err.other': ['Не удалось включить микрофон.', 'Could not turn the microphone on.'],
  'vr.level': ['Уровень голоса', 'Voice level'],
  'vr.rec': ['Записать', 'Record'], 'vr.stop': ['Стоп', 'Stop'],
  'vr.play': ['Прослушать', 'Listen'], 'vr.playing': ['Остановить', 'Stop'],
  'vr.again': ['Записать заново', 'Record again'],
  'vr.discard': ['Отбросить', 'Discard'],
  'vr.save': ['Сохранить и дальше', 'Save and next'], 'vr.save.last': ['Сохранить', 'Save'],
  'vr.prev': ['Предыдущая', 'Previous'], 'vr.next': ['Следующая', 'Next'],
  'vr.proc': ['Обработка записи…', 'Processing…'],
  'vr.cur': ['Уже есть запись', 'A recording already exists'],
  'vr.cur.play': ['Прослушать текущую', 'Listen to the current one'],
  'vr.cur.rep': ['Новая запись заменит её; прежняя останется в «Истории записей».', 'The new recording replaces it; the old one stays in “Recording history”.'],
  'vr.cur.none': ['Файла пока нет', 'No file yet'],
  'vr.file': ['Файл', 'File'],
  'vr.line': ['Строка {0}', 'Line {0}'],
  'vr.ctx.prev': ['Перед этим', 'Before'], 'vr.ctx.next': ['Дальше', 'After'],
  'vr.queue': ['Очередь', 'Queue'],
  'vr.progress': ['Записано {0} из {1}', '{0} of {1} recorded'],
  'vr.empty': ['В этом списке нет реплик. Измените «Кто читает» или «Что записывать».', 'There are no lines in this list. Change “Who reads” or “What to record”.'],
  'vr.done': ['Все реплики записаны.', 'All lines are recorded.'],
  'vr.noscript': ['В проекте пока нет реплик с именем говорящего. Они появятся, когда в скриптах будут строки вида: имя "текст".', 'The project has no named lines yet. They appear once scripts contain lines like: name "text".'],
  'vr.i.dur': ['Длина {0} с', 'Length {0} s'],
  'vr.i.gain': ['Громкость {0} дБ', 'Volume {0} dB'],
  'vr.i.noise': ['Шум {0} дБ', 'Noise {0} dB'],
  'vr.i.trim': ['Обрезано {0} с / {1} с', 'Trimmed {0} s / {1} s'],
  'vr.i.size': ['Файл {0}', 'File {0}'],
  'vr.w.silent': ['Голоса в записи не слышно. Проверьте микрофон (уровень выше должен прыгать, когда вы говорите) и запишите заново.', 'No voice can be heard in the recording. Check the microphone (the level above should jump when you speak) and record again.'],
  'vr.w.clip': ['Запись перегружена и звучит с искажениями. Говорите тише или отодвиньтесь от микрофона: обработка этого не исправит.', 'The recording is overloaded and distorted. Speak softer or move away from the microphone: processing cannot fix this.'],
  'vr.w.noise': ['В записи заметный шум ({0} дБ). Лучше записать в тихом месте.', 'The recording is noticeably noisy ({0} dB). It is better to record in a quiet place.'],
  'vr.w.flat': ['Шумоподавление пропущено: в записи нет пауз, по которым можно узнать шум. Оставьте полсекунды тишины до и после реплики.', 'Noise reduction was skipped: there are no pauses to learn the noise from. Leave half a second of silence before and after the line.'],
  'vr.w.short': ['Шумоподавление пропущено: запись слишком короткая.', 'Noise reduction was skipped: the recording is too short.'],
  'vr.w.quiet': ['Голос очень тихий: громкость поднята сильно, и шум вырос вместе с ней. Говорите ближе к микрофону.', 'The voice is very quiet: the volume was raised a lot and the noise grew with it. Speak closer to the microphone.'],
  'vr.w.limit': ['Запись остановлена: одна реплика не может быть длиннее трёх минут.', 'The recording was stopped: one line cannot be longer than three minutes.'],
  'vr.w.wav': ['Сжатие в OGG здесь недоступно, запись сохранена как WAV.', 'OGG compression is not available here, so the recording was saved as WAV.'],
  'vr.saved': ['Записано: {0}', 'Recorded: {0}'],
  'vr.saved.v': ['Записано: {0}. Строка voice вставлена.', 'Recorded: {0}. The voice line was inserted.'],
  'vr.saved.stale': ['Записано: {0}. Скрипт успел измениться, строку voice вставьте кнопкой «Вставить voice…».', 'Recorded: {0}. The script changed meanwhile; insert the voice line with the “Insert voice…” button.'],
  'vr.fail': ['Не удалось сохранить запись.', 'Could not save the recording.'],
  'vr.zip': ['Сдать записи (.zip)', 'Hand in recordings (.zip)'],
  'vr.zip.t': ['Складывает в архив записи этого списка. Автор загружает архив кнопкой «Вставить voice…» в листе озвучки.', 'Puts the recordings of this list into an archive. The author uploads it with the “Insert voice…” button in the voice-over sheet.'],
  'vr.zip.none': ['В этом списке нет готовых записей.', 'There are no finished recordings in this list.'],
  'vr.zip.done': [['В архив положена {0} запись', 'В архив положены {0} записи', 'В архив положено {0} записей'], ['{0} recording put in the archive', '{0} recordings put in the archive']],
  'vr.zip.up': ['Из архива разобрано файлов: {0}', 'Files taken from the archive: {0}'],
  'vr.keys': ['Пробел: записать и остановить · Enter: сохранить и дальше · R: заново · ← →: реплики', 'Space: record and stop · Enter: save and next · R: again · ← →: lines'],
  'vr.row.rec': ['Записать эту реплику', 'Record this line'],
  'vr.sheet.btn': ['Записать…', 'Record…'],
  'vr.open': ['Открыть эту строку в скрипте', 'Open this line in the script'],
});

const VRS = { grp: '', blk: '', what: 'todo', cur: '', init: false };      // выбор в окне на время сеанса
let VRW = null;                                                              // открытое окно (для проверок и закрытия)

const vrBase = name => String(name || '').replace(/^.*[\\/]/, '').replace(/\.[A-Za-z0-9]{2,5}$/, '');
/** Какой формат нужен реплике: у уже имеющегося файла (или у файла, на который смотрит строка voice) сохраняется свой, иначе берётся из настроек. */
function vrWantFmt(it, cfg) {
  let ext = '';
  if (it.status === 'ready') { const a = vcAudio(it.file), f = a ? (a.files[''] || Object.values(a.files || {}).find(Boolean)) : null; ext = f ? extOf(f.name) || extOf(a.path) : extOf(a ? a.path : ''); }
  else if (it.status === 'script') ext = extOf(it.file);
  if (ext === 'wav') return 'wav';
  if (ext === 'ogg' || ext === 'opus') return 'ogg';
  return cfg.fmt;
}
/** Кладёт готовую запись в реестр и (если нужно) вставляет строку voice. Возвращает { ok, name, inserted, stale }. */
async function vrSaveTake(it, blob, ext, cfg) {
  let a = null, base = '';
  if (it.status === 'ready') { a = vcAudio(it.file); base = vrBase(a ? (a.path || a.name) : it.file); }
  else if (it.status === 'script') { base = vrBase(it.file); a = vcAudio(it.file); }
  else base = vrBase(it.sug);
  if (!base) base = 'voice';
  const name = base + '.' + ext, file = new File([blob], name, { type: blob.type || (ext === 'wav' ? 'audio/wav' : 'audio/ogg') });
  if (!a) {
    const nm = slug(base) || 'voice';
    a = P.assets.find(x => x.kind === 'voice' && (x.name || '').toLowerCase() === nm.toLowerCase()) || createAsset('voice', nm);
    if (it.status === 'script' && !a.path) a.path = String(it.file);               // чтобы строка voice в скрипте нашла этот ресурс
  }
  if (!(await attachFile(a, '', file))) return { ok: false };
  let inserted = false, stale = false;
  if (it.status === 'need' && cfg.ins) {
    const r = viApply({ rows: [{ it, a, lit: viLit(a) }] });
    inserted = r.done > 0; stale = r.stale > 0;
  }
  return { ok: true, name, inserted, stale };
}
/** Файлы записей списка → архив .zip (имена такие, какими их ждёт «Вставить voice…»). */
async function vrZip(items) {
  const entries = [], seen = new Set();
  for (const it of items) {
    if (it.status !== 'ready') continue;
    const a = vcAudio(it.file), m = a && (a.files[''] || Object.values(a.files || {}).find(Boolean)); if (!m) continue;
    const b = await blobGet(m.bid); if (!b) continue;
    let nm = vrBase(a.path || m.name) + '.' + (extOf(m.name) || extOf(a.path) || 'ogg'); if (seen.has(nm.toLowerCase())) continue; seen.add(nm.toLowerCase());
    entries.push({ name: nm, data: new Uint8Array(await b.arrayBuffer()) });
  }
  return entries;
}
/** Распаковывает архивы среди выбранных файлов (записи актёра): остальные файлы остаются как есть. */
async function vrExpandZips(files) {
  const out = []; let n = 0;
  for (const f of files) {
    if (extOf(f.name) === 'zip' && await isZipFile(f)) {
      try { for (const e of await readZip(await f.arrayBuffer())) { const nm = e.name.replace(/^.*[\\/]/, ''); if (nm && extOf(nm) in AUD_TYPES) { out.push(new File([e.data], nm, { type: AUD_TYPES[extOf(nm)] })); n++; } } } catch (e) { out.push(f); }
    } else out.push(f);
  }
  if (n) toast(t('vr.zip.up', n), 3600);
  return out;
}

function openVoiceRec(opts) {
  opts = opts || {};
  closePopover();
  if (VRW) { try { VRW.m.close(); } catch (e) { /* уже закрыто */ } }
  const cfg = vrCfg();
  if (!VRS.init) { VRS.init = true; VRS.grp = cfg.grp || ''; }
  let data = vcCollect(true), ver = DATA_VER, poll = 0;
  if (opts.it) {                                                                    // открыли с конкретной реплики листа озвучки
    const hit = data.items.find(x => x.k === opts.it.k); if (hit) { VRS.cur = hit.k; VRS.grp = hit.g.key; VRS.blk = ''; if (hit.status === 'ready') VRS.what = 'all'; }
  } else if (opts.grp !== undefined) { VRS.grp = opts.grp || ''; }
  if (cfg.simple && !VRS.grp) { const g0 = data.groups.find(g => g.key !== 'narr'); if (g0) VRS.grp = g0.key; }
  const st = { phase: 'idle', mic: null, micMsg: '', micBusy: false, take: null, play: null, playing: '', t0: 0, tick: 0, dn: 0, cfgOpen: false, raf: 0 };
  const W = { st, cfg, m: null, data: () => data };
  VRW = W;
  const meter = h('div', { class: 'vr-meter', id: 'vr-meter', role: 'meter', 'aria-label': t('vr.level'), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { class: 'vr-lv' }), h('i', { class: 'vr-pk' }));
  const clock = h('span', { class: 'vr-clock', id: 'vr-clock' }, '0:00.0');
  let peakHold = 0, peakAt = 0;

  /* ----- выбор реплик ----- */
  const inScope = x => (VRS.grp ? x.g.key === VRS.grp : x.g.key !== 'narr') && (!VRS.blk || x.r.n.id === VRS.blk);
  const queue = () => data.items.filter(x => inScope(x) && (VRS.what === 'all' || x.status !== 'ready'));
  const curItem = () => data.items.find(x => x.k === VRS.cur) || null;
  const fixCur = () => { const q = queue(); if (!q.find(x => x.k === VRS.cur)) { const it = data.items.find(x => x.k === VRS.cur); if (!(it && inScope(it))) VRS.cur = q.length ? q[0].k : ''; } };
  const nextKey = () => {
    const q = queue(), i = q.findIndex(x => x.k === VRS.cur);
    if (i >= 0 && i + 1 < q.length) return q[i + 1].k;
    return '';
  };

  /* ----- микрофон ----- */
  const fillDevs = async (sel) => {
    const ds = await vrDevices();
    sel.replaceChildren(h('option', { value: '' }, t('vr.dev.def')), ...ds.map(d => h('option', { value: d.id }, d.label)));
    sel.value = ds.some(d => d.id === cfg.dev) ? cfg.dev : '';
  };
  const lvl = m => {
    const db = vrDb(m.peak), pct = Math.max(0, Math.min(100, (db + 60) / 60 * 100));
    const now = performance.now(); if (pct >= peakHold || now - peakAt > 900) { peakHold = pct; peakAt = now; }
    const el = meter.firstChild, pk = meter.lastChild;
    el.style.width = pct.toFixed(1) + '%'; pk.style.left = peakHold.toFixed(1) + '%';
    meter.classList.toggle('hot', db > -3); meter.setAttribute('aria-valuenow', String(Math.round(pct)));
  };
  const micOff = (msg) => {
    if (st.mic) { try { st.mic.close(); } catch (e) { /* уже закрыт */ } st.mic = null; }
    st.micMsg = msg || ''; lvl({ peak: 0 });
  };
  const micOn = async () => {
    if (st.mic || st.micBusy) return !!st.mic;
    st.micBusy = true; st.micMsg = ''; paint();
    try {
      const m = await vrMicOpen(cfg.dev);
      if (W.m && W.m.closed) { m.close(); return false; }
      m.onLevel = lvl; m.onEnd = () => { if (st.phase === 'rec') cancelRec(); micOff(t('vr.mic.lost')); paint(); };
      m.onLimit = () => { toast(t('vr.w.limit'), 4200); stopRec(); };
      st.mic = m;
    } catch (e) {
      const dk = typeof window !== 'undefined' && window.vnDesktop && window.vnDesktop.isDesktop;
      st.micMsg = t(e.vr === 'denied' && dk ? 'vr.err.denied.d' : 'vr.err.' + (e.vr || 'other'));
    }
    st.micBusy = false; paint(); return !!st.mic;
  };

  /* ----- запись ----- */
  const stopPlay = () => { if (st.play) { try { st.play.pause(); } catch (e) { /* нет */ } st.play = null; } st.playing = ''; cancelAnimationFrame(st.raf); const ph = document.getElementById('vr-ph'); if (ph) ph.style.display = 'none'; const b = document.getElementById('vr-play'); if (b) b.lastChild.textContent = t('vr.play'); const b2 = document.getElementById('vr-cur-play'); if (b2) b2.lastChild.textContent = t('vr.cur.play'); };
  const dropTake = () => { stopPlay(); if (st.take && st.take.url) URL.revokeObjectURL(st.take.url); st.take = null; };
  const startRec = async () => {
    if (st.phase === 'rec' || st.phase === 'proc') return;
    if (!curItem()) return;
    if (!st.mic && !(await micOn())) return;
    dropTake(); st.mic.start(); st.phase = 'rec'; st.t0 = performance.now();
    clearInterval(st.tick); st.tick = setInterval(() => { clock.textContent = vrClock((performance.now() - st.t0) / 1000); }, 100);
    paint();
  };
  const cancelRec = () => { clearInterval(st.tick); if (st.mic && st.mic.rec) st.mic.stop(0); st.phase = 'idle'; paint(); };
  /** Обрабатывает записанные отсчёты, упаковывает файл и показывает результат (сюда же подают отсчёты проверки). */
  const finish = async r => {
    st.phase = 'proc'; clearInterval(st.tick); paint();
    await new Promise(res => setTimeout(res, 20));                                  // дать окну нарисовать «Обработка…» до тяжёлой работы
    try {
      dropTake();
      const pr = vrProcess(r.pcm, r.sr, { nr: cfg.nr, norm: cfg.norm, trim: cfg.trim });
      const tk = { pcm: pr.pcm, sr: pr.sr, info: pr.info, packs: {}, fmt: '', url: '', size: 0, wavFallback: false };
      if (!pr.info.silent) await vrTakePack(tk, cfg.fmt);
      st.take = tk;
    } catch (e) { st.take = null; toast(t('vr.fail') + ' (' + String((e && e.message) || e) + ')', 5000); }
    st.phase = st.take ? 'review' : 'idle'; paint();
  };
  const stopRec = async () => {
    if (st.phase !== 'rec') return;
    st.phase = 'proc'; clearInterval(st.tick); paint();
    const r = await st.mic.stop(250);
    await finish(r);
  };
  const discard = () => { dropTake(); st.phase = 'idle'; clock.textContent = '0:00.0'; paint(); };
  const play = () => {
    if (!st.take || !st.take.url) return;
    if (st.playing === 'take') { stopPlay(); return; }
    stopPlay(); const a = new Audio(st.take.url); st.play = a; st.playing = 'take';
    a.addEventListener('ended', stopPlay); a.play().catch(() => stopPlay());
    const b = document.getElementById('vr-play'); if (b) b.lastChild.textContent = t('vr.playing');
    const ph = document.getElementById('vr-ph'), tick = () => { if (st.play !== a) return; if (ph && a.duration) { ph.style.display = 'block'; ph.style.left = (a.currentTime / a.duration * 100).toFixed(2) + '%'; } st.raf = requestAnimationFrame(tick); };
    tick();
  };
  const playCur = async () => {
    const it = curItem(); if (!it || it.status !== 'ready') return;
    if (st.playing === 'cur') { stopPlay(); return; }
    const a0 = vcAudio(it.file), m = a0 && (a0.files[''] || Object.values(a0.files || {}).find(Boolean)); if (!m) return;
    const url = await blobUrl(m.bid); if (!url) return;
    stopPlay(); const a = new Audio(url); st.play = a; st.playing = 'cur';
    a.addEventListener('ended', stopPlay); a.play().catch(() => stopPlay());
    const b = document.getElementById('vr-cur-play'); if (b) b.lastChild.textContent = t('vr.playing');
  };
  const go = key => { if (st.phase === 'rec' || st.phase === 'proc') return; if (!key) return; dropTake(); st.phase = 'idle'; VRS.cur = key; clock.textContent = '0:00.0'; paint(); };
  const step = d => { const q = queue(), i = q.findIndex(x => x.k === VRS.cur); const j = i + d; if (j >= 0 && j < q.length) go(q[j].k); };
  const save = async () => {
    const it = curItem(); if (!it || !st.take || st.phase !== 'review' || st.take.info.silent) return;
    const tk = st.take, fmt = vrWantFmt(it, cfg); st.phase = 'proc'; paint();
    let res = { ok: false };
    try {
      await vrTakePack(tk, fmt);
      res = await vrSaveTake(it, tk.packs[tk.fmt].blob, tk.packs[tk.fmt].ext, cfg);
    } catch (e) { res = { ok: false, err: String((e && e.message) || e) }; }
    if (!res.ok) { st.phase = 'review'; paint(); toast(t('vr.fail') + (res.err ? ' (' + res.err + ')' : ''), 5000); return; }
    if (tk.wavFallback) toast(t('vr.w.wav'), 4200);
    toast(t(res.inserted ? 'vr.saved.v' : res.stale ? 'vr.saved.stale' : 'vr.saved', res.name), 3200);
    const nk = nextKey(); dropTake(); st.phase = 'idle'; clock.textContent = '0:00.0';
    data = vcCollect(true); ver = DATA_VER;
    const keepAll = VRS.what === 'all';
    if (keepAll) { const q = queue(), i = q.findIndex(x => x.k === it.k); VRS.cur = i >= 0 && i + 1 < q.length ? q[i + 1].k : it.k; }
    else VRS.cur = nk && queue().some(x => x.k === nk) ? nk : (queue()[0] || {}).k || '';
    fixCur(); paint();
  };

  /* ----- рисование ----- */
  const vrClock = sec => { const m = Math.floor(sec / 60), s = sec - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
  const wave = tk => {
    const cv = h('canvas', { class: 'vr-wave', id: 'vr-wave', width: 720, height: 96, 'aria-label': t('vr.play') });
    requestAnimationFrame(() => {
      const c = cv.getContext('2d'); if (!c) return; const w = cv.width, hh = cv.height, pk = vrPeaks(tk.pcm, w);
      const cs = getComputedStyle(cv); c.fillStyle = cs.getPropertyValue('--vr-wave').trim() || '#7aa2f7';
      for (let x = 0; x < w; x++) { const lo = pk[x * 2], hi = pk[x * 2 + 1], y1 = hh / 2 - hi * hh / 2, y2 = hh / 2 - lo * hh / 2; c.fillRect(x, y1, 1, Math.max(1, y2 - y1)); }
    });
    return h('div', { class: 'vr-wavebox' }, cv, h('i', { class: 'vr-ph', id: 'vr-ph' }));
  };
  const whoEl = x => {
    const r = x.r; if (!r.who) return h('span', { class: 'vr-who' }, t('vc.narr'));
    const c = rtChar(r.who);
    return h('span', { class: 'vr-who' }, h('i', { class: 'rt-dot', style: { background: c ? 'var(--c-' + c.color + ')' : 'var(--text3)' } }), h('b', c ? (c.name || c.tag) : r.who), x.g.actor ? h('span', { class: 'hint' }, ' · ' + x.g.label) : null);
  };
  const warns = tk => {
    const i = tk.info, out = [];
    if (i.silent) out.push(t('vr.w.silent'));
    if (i.clipped) out.push(t('vr.w.clip'));
    if (!i.silent && i.noiseDb != null && i.noiseDb > -42) out.push(t('vr.w.noise', Math.round(i.noiseDb)));
    if (i.dn === 'flat') out.push(t('vr.w.flat')); else if (i.dn === 'short') out.push(t('vr.w.short'));
    if (!i.silent && i.gainDb > 22) out.push(t('vr.w.quiet'));
    return out;
  };
  const fx = (v, n) => v.toFixed(n).replace('.', S.lang === 'ru' ? ',' : '.');
  const infoChips = tk => {
    const i = tk.info, c = [];
    c.push(t('vr.i.dur', fx(i.dur, 1)));
    if (!i.silent) {
      if (cfg.norm) c.push(t('vr.i.gain', (i.gainDb > 0 ? '+' : '') + fx(i.gainDb, 1)));
      if (i.noiseDb != null) c.push(t('vr.i.noise', Math.round(i.noiseDb)));
      if (cfg.trim) c.push(t('vr.i.trim', fx(i.lead, 2), fx(i.tail, 2)));
      if (tk.size) c.push(t('vr.i.size', tk.fmt.toUpperCase() + ', ' + humanSize(tk.size)));
    }
    return h('div', { class: 'vr-chips' }, ...c.map(x => h('span', { class: 'vr-chip' }, x)));
  };

  const body = h('div', { class: 'vr-body' });
  const paint = () => {
    fixCur();
    const q = queue(), it = curItem(), simple = cfg.simple;
    const all = data.items.filter(inScope), ready = all.filter(x => x.status === 'ready').length;
    W.m && W.m.card.classList.toggle('simple', simple);
    /* верхняя полоса */
    const gsel = h('select', { class: 'inp sm', id: 'vr-grp', 'aria-label': t('vr.who') });
    gsel.append(h('option', { value: '' }, t('vr.who.all')));
    for (const g of data.groups) gsel.append(h('option', { value: g.key }, (g.key === 'narr' ? t('vc.narr') : g.label) + ' · ' + g.rows.length));
    gsel.value = data.groups.some(g => g.key === VRS.grp) ? VRS.grp : '';
    gsel.addEventListener('change', () => { VRS.grp = gsel.value; cfg.grp = VRS.grp; saveSettings(); VRS.blk = ''; dropTake(); st.phase = 'idle'; paint(); });
    const nodes = []; for (const x of data.items) if ((VRS.grp ? x.g.key === VRS.grp : x.g.key !== 'narr') && !nodes.find(n => n.id === x.r.n.id)) nodes.push(x.r.n);
    const bsel = h('select', { class: 'inp sm', id: 'vr-blk', 'aria-label': t('vr.blk') }, h('option', { value: '' }, t('vr.blk.all')), ...nodes.map(n => h('option', { value: n.id }, n.title)));
    bsel.value = nodes.some(n => n.id === VRS.blk) ? VRS.blk : ''; if (bsel.value !== VRS.blk) VRS.blk = bsel.value;
    bsel.addEventListener('change', () => { VRS.blk = bsel.value; dropTake(); st.phase = 'idle'; paint(); });
    const wsel = segmented([{ value: 'todo', label: t('vr.what.todo') }, { value: 'all', label: t('vr.what.all') }], VRS.what, v => { VRS.what = v; paint(); }, 'vr-what');
    const bar = h('div', { class: 'vr-bar' },
      h('label', { class: 'ar-f' }, h('span', { class: 'lab' }, t('vr.who')), gsel),
      simple ? null : h('label', { class: 'ar-f' }, h('span', { class: 'lab' }, t('vr.blk')), bsel),
      simple ? null : h('div', { class: 'ar-f' }, h('span', { class: 'lab' }, t('vr.what')), wsel),
      h('div', { class: 'grow' }),
      simple ? h('button', { class: 'btn sm', id: 'vr-zip', 'data-tip': t('vr.zip.t'), onclick: async () => {
        const es = await vrZip(all); if (!es.length) { toast(t('vr.zip.none'), 3600); return; }
        const ok = await saveFile((slug(P.name) || 'project') + '_voice_' + (slug((data.groups.find(g => g.key === VRS.grp) || { label: 'all' }).label) || 'all') + '.zip', makeZip(es), 'application/zip');
        if (ok) toast(t('vr.zip.done', es.length), 3600);
      } }, icon('download', 15), h('span', t('vr.zip'))) : null,
      h('button', { class: 'btn sm' + (simple ? ' on' : ''), id: 'vr-simple', 'data-tip': t('vr.simple.t'), onclick: () => {
        cfg.simple = !cfg.simple; if (cfg.simple && !VRS.grp) { const g0 = data.groups.find(g => g.key !== 'narr'); if (g0) VRS.grp = g0.key; } cfg.grp = VRS.grp; saveSettings(); paint();
      } }, icon('user', 15), h('span', cfg.simple ? t('vr.simple.off') : t('vr.simple'))),
      simple ? null : h('button', { class: 'btn sm' + (st.cfgOpen ? ' on' : ''), id: 'vr-cfg', onclick: () => { st.cfgOpen = !st.cfgOpen; paint(); } }, icon('sliders', 15), h('span', t('vr.settings'))));
    /* настройки обработки */
    const setBox = !simple && st.cfgOpen ? h('div', { class: 'vr-set', id: 'vr-set' },
      h('div', { class: 'ar-f' }, h('span', { class: 'lab' }, t('vr.nr')), segmented([0, 1, 2, 3].map(v => ({ value: v, label: t('vr.nr.' + v) })), cfg.nr, v => { cfg.nr = v; saveSettings(); }, 'vr-nr')),
      h('label', { class: 'ar-chk' }, h('input', { type: 'checkbox', id: 'vr-norm', checked: cfg.norm, onchange: e => { cfg.norm = e.target.checked; saveSettings(); } }), h('span', t('vr.norm'))),
      h('label', { class: 'ar-chk' }, h('input', { type: 'checkbox', id: 'vr-trim', checked: cfg.trim, onchange: e => { cfg.trim = e.target.checked; saveSettings(); } }), h('span', t('vr.trim'))),
      h('label', { class: 'ar-f' }, h('span', { class: 'lab' }, t('vr.fmt')), cbSelect([['ogg', t('vr.fmt.ogg')], ['wav', t('vr.fmt.wav')]], cfg.fmt, v => { cfg.fmt = v; saveSettings(); }, 'vr-fmt')),
      h('label', { class: 'ar-chk', 'data-tip': t('vr.ins.t') }, h('input', { type: 'checkbox', id: 'vr-ins', checked: cfg.ins, onchange: e => { cfg.ins = e.target.checked; saveSettings(); } }), h('span', t('vr.ins')))) : null;
    /* очередь */
    const list = h('div', { class: 'vr-list scroll', id: 'vr-list', role: 'listbox', 'aria-label': t('vr.queue') });
    for (const [qi, x] of q.slice(0, 400).entries()) {
      const on = x.k === VRS.cur;
      list.append(h('button', { class: 'vr-qi s-' + x.status + (on ? ' on' : ''), role: 'option', 'aria-selected': String(on), 'data-k': x.k, onclick: () => go(x.k) },
        h('i', { class: 'vr-sd' }), h('span', { class: 'vr-qn' }, String(qi + 1)), h('span', { class: 'vr-qw' }, x.r.who ? rtWhoName(x.r.who) : t('vc.narr')), h('span', { class: 'vr-qt' }, x.r.plain.length > 56 ? x.r.plain.slice(0, 56) + '…' : x.r.plain)));
    }
    if (q.length > 400) list.append(h('div', { class: 'hint' }, '… ' + (q.length - 400)));
    const side = h('div', { class: 'vr-side' }, h('div', { class: 'vr-qh' }, t('vr.queue'), h('span', { class: 'hint', id: 'vr-prog' }, ' · ' + t('vr.progress', ready, all.length))), list);
    /* карточка реплики и запись */
    const main = h('div', { class: 'vr-main' });
    if (!data.items.length) main.append(h('div', { class: 'empty small' }, t('vr.noscript')));
    else if (!it) main.append(h('div', { class: 'empty small', id: 'vr-none' }, all.length && all.every(x => x.status === 'ready') ? [icon('check', 28), h('div', t('vr.done'))] : h('div', t('vr.empty'))));
    else {
      const ft = rtFileTitle(it.r.n, it.r.f);
      const all2 = data.items, ix = all2.indexOf(it);
      const nb = d => { const o = all2[ix + d]; return o && o.r.f.id === it.r.f.id ? o : null; };
      const pv = nb(-1), nx = nb(1);
      const ctx = (o, lab) => o ? h('div', { class: 'vr-ctx' }, h('span', { class: 'hint' }, lab + ' · ' + (o.r.who ? rtWhoName(o.r.who) : t('vc.narr')) + ': '), h('span', o.r.plain.length > 140 ? o.r.plain.slice(0, 140) + '…' : o.r.plain)) : null;
      const a0 = it.status === 'ready' ? vcAudio(it.file) : null;
      const nm = it.file || it.sug;
      const head = h('div', { class: 'vr-head' },
        h('div', { class: 'vr-crumb' }, h('button', { class: 'rt-blk', 'data-tip': t('vr.open'), onclick: () => { W.m.close(); palOpenLine(it.r.n.id, it.r.f.id, it.r.li, it.r.lead); } }, it.r.n.title + (ft ? ' › ' + ft : '')), h('span', { class: 'hint' }, ' · ' + t('vr.line', it.line) + ' · ' + t('vc.st.' + it.status))),
        h('div', { class: 'vr-cast' }, whoEl(it), it.emo ? h('span', { class: 'vc-emo' }, it.emo) : null, h('span', { class: 'vr-file hint', 'data-tip': t('vr.file') }, nm)));
      const textBox = h('div', { class: 'vr-textbox' }, ctx(pv, t('vr.ctx.prev')), h('div', { class: 'vr-text', id: 'vr-text' }, it.r.plain), it.note ? h('div', { class: 'vc-note vr-note' }, it.note) : null, ctx(nx, t('vr.ctx.next')));
      /* микрофон */
      const dsel = h('select', { class: 'inp sm vr-dev', id: 'vr-dev', 'aria-label': t('vr.dev') });
      fillDevs(dsel); dsel.addEventListener('change', async () => { cfg.dev = dsel.value; saveSettings(); if (st.mic && st.phase !== 'rec') { micOff(''); await micOn(); } });
      const micRow = h('div', { class: 'vr-mic' },
        st.mic ? h('span', { class: 'vr-live' }, h('i', { class: 'vr-led' }), t('vr.mic.live')) : h('button', { class: 'btn sm', id: 'vr-mic-on', disabled: st.micBusy, onclick: () => micOn() }, icon('mic', 15), t(st.micBusy ? 'vr.mic.wait' : 'vr.mic.on')),
        simple ? null : dsel, meter, clock);
      const recBtn = st.phase === 'rec'
        ? h('button', { class: 'btn vr-big stop', id: 'vr-stop', onclick: () => stopRec() }, icon('stop', 20), t('vr.stop'))
        : h('button', { class: 'btn primary vr-big', id: 'vr-rec', disabled: st.phase === 'proc' || st.micBusy, onclick: () => startRec() }, icon('mic', 20), t(st.take ? 'vr.again' : 'vr.rec'));
      const rec = h('div', { class: 'vr-rec' + (st.phase === 'rec' ? ' live' : '') }, micRow, st.micMsg ? h('div', { class: 'vr-err', id: 'vr-err', role: 'alert' }, icon('alert', 15), st.micMsg) : null, h('div', { class: 'vr-acts' }, recBtn,
        st.phase === 'rec' ? h('span', { class: 'hint' }, '') : null));
      /* результат */
      let take = null;
      if (st.phase === 'proc') take = h('div', { class: 'vr-take', id: 'vr-proc' }, h('span', { class: 'spin' }), t('vr.proc'));
      else if (st.take && st.phase === 'review') {
        const tk = st.take, ws = warns(tk);
        take = h('div', { class: 'vr-take', id: 'vr-take' }, tk.info.silent ? null : wave(tk), infoChips(tk), ...ws.map(w => h('div', { class: 'vr-warn' }, icon('alert', 15), w)),
          h('div', { class: 'vr-acts' },
            tk.info.silent ? null : h('button', { class: 'btn', id: 'vr-play', onclick: () => play() }, icon('play', 16), h('span', t('vr.play'))),
            tk.info.silent ? null : h('button', { class: 'btn primary', id: 'vr-save', onclick: () => save() }, icon('check', 16), t(nextKey() ? 'vr.save' : 'vr.save.last')),
            h('button', { class: 'btn', id: 'vr-discard', onclick: () => discard() }, icon('undo', 15), t('vr.discard'))));
      }
      const cur = a0 ? h('div', { class: 'vr-curfile', id: 'vr-curfile' }, h('span', { class: 'hint' }, t('vr.cur') + ' · '), h('button', { class: 'btn sm', id: 'vr-cur-play', onclick: () => playCur() }, icon('play', 14), h('span', t('vr.cur.play'))), h('span', { class: 'hint' }, ' ' + t('vr.cur.rep'))) : null;
      const nav = h('div', { class: 'vr-nav' },
        h('button', { class: 'btn sm', id: 'vr-prev', disabled: q.findIndex(x => x.k === VRS.cur) <= 0 || st.phase === 'rec' || st.phase === 'proc', onclick: () => step(-1), 'data-tip': t('vr.prev') + ' (←)' }, icon('chevL', 15), t('vr.prev')),
        h('button', { class: 'btn sm', id: 'vr-next', disabled: q.findIndex(x => x.k === VRS.cur) < 0 || q.findIndex(x => x.k === VRS.cur) >= q.length - 1 || st.phase === 'rec' || st.phase === 'proc', onclick: () => step(1), 'data-tip': t('vr.next') + ' (→)' }, t('vr.next'), icon('chevR', 15)));
      main.append(head, textBox, rec, take, cur, nav);
    }
    body.replaceChildren(bar, setBox, h('div', { class: 'vr-cols' }, side, main));
    const sel = list.querySelector('.vr-qi.on'); if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest' });
  };

  Object.assign(W, { start: startRec, stop: stopRec, finish, save, discard, play, go, step, paint, micOn, queue, cur: curItem });

  /* ----- клавиши ----- */
  const onKey = e => {
    if (!W.m || W.m.closed || MODALS[MODALS.length - 1] !== W.m) return;
    const tg = e.target, tag = tg && tg.tagName;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (tag === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;           // кнопка в фокусе сама отзовётся на Пробел и Enter
    if (e.key === ' ') { e.preventDefault(); if (st.phase === 'rec') stopRec(); else if (st.phase === 'review') play(); else if (st.phase === 'idle') startRec(); }
    else if (e.key === 'Enter') { if (st.phase === 'rec') { e.preventDefault(); stopRec(); } else if (st.phase === 'review') { e.preventDefault(); save(); } }
    else if (/^[rк]$/i.test(e.key) && st.phase === 'review') { e.preventDefault(); discard(); startRec(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  };
  const m = openModal({
    cls: 'vr-m', dismiss: false, onClose: () => {
      clearInterval(poll); clearInterval(st.tick); document.removeEventListener('keydown', onKey, true);
      dropTake(); micOff(''); if (VRW === W) VRW = null;
    }, build: m0 => {
      W.m = m0;
      document.addEventListener('keydown', onKey, true);
      m0.card.addEventListener('mouseup', e => { const b = e.target.closest && e.target.closest('button'); if (b) setTimeout(() => { try { b.blur(); } catch (er) { /* нет */ } }, 0); });
      poll = setInterval(() => {
        if (m0.closed || DATA_VER === ver) return;
        if (st.phase === 'rec' || st.phase === 'proc') return;                       // не мешать записи
        ver = DATA_VER; data = vcCollect(true); paint();
      }, 900);
      paint();
      return h('div', { class: 'm-wrap vr-wrap' }, modalHead(t('vr.title'), m0), h('div', { class: 'm-pad bs-sph vr-intro' }, t('vr.intro')), body, h('div', { class: 'rt-foot vr-foot' }, h('span', { class: 'hint' }, t('vr.keys'))));
    }
  });
  W.m = m;
  vrPermState().then(s => { if (s === 'granted' && !st.mic && !st.micBusy && !m.closed) micOn(); });
  return W;
}

/** Упаковывает запись в нужный формат (кэш по формату). Если OGG недоступен, получится WAV, а tk.wavFallback станет true. */
async function vrTakePack(tk, fmt) {
  let p = tk.packs[fmt];
  if (!p) {
    const r = await vrPack(tk.pcm, tk.sr, fmt);
    p = tk.packs[fmt] = { blob: r.blob, ext: r.ext, url: '' };
    if (fmt === 'ogg' && r.ext !== 'ogg') tk.wavFallback = true;
  }
  tk.fmt = p.ext; tk.size = p.blob.size;
  if (tk.url) URL.revokeObjectURL(tk.url);
  tk.url = URL.createObjectURL(p.blob);
  return p;
}

TOOL_ITEMS.push({ id: 'voicerec', group: 'story', ic: 'mic', key: 'vr.btn', kw: 'record voice recorder microphone recording voice over actor read line dub dubbing noise reduction trim silence normalize loudness ogg wav запись озвучки рекордер микрофон записать реплику голос диктофон актёр актёру шумоподавление обрезка тишины громкость', run: () => openVoiceRec(), menu: false });
TOOL_ALIAS.voicerec = 'voicesheet';
