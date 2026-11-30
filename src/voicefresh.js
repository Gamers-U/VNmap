'use strict';
/* ====== Актуальность озвучки (1.7.32) ======
   Когда запись привязана к реплике (файл загружен и в скрипте стоит строка voice, или запись выбрана для перевода), программа запоминает,
   какой текст был при записи: слова, говорящий, эмоция и заметка для актёра. Дальше она сама сравнивает запомненное с тем, что в скрипте сейчас,
   и показывает, какие записи ещё подходят, а какие нужно проверить или записать заново. Файлы озвучки программа не удаляет и не меняет.
   Запись хранится в самом звуковом ресурсе: `a.vv = { '': запись, [id языка]: запись }` — так она переживает правки текста реплики (ключ реплики
   в проекте зависит от её текста, а ресурс остаётся тем же). Запись: { t, w, e, n, b, f, at, m, h }:
     t — текст при записи; w — метка говорящего; e — эмоция; n — заметка для актёра; b — идентификатор файла (чтобы заметить, что файл заменили);
     f — имя файла; at — когда запомнили; m — 'redo', если вы отметили «нужна переозвучка»; h — история прежних записей (до 8).
   Статусы считаются сами и нигде не хранятся: none, wait, ok, text, dir, redo, check, lost. Настройка «знаки и оформление» лежит в проекте: P.vf = { sens }.
   В игру ничего из этого не попадает (при сборке исходник проекта выгружается без записей). */

Object.assign(D, {
  'vf.btn': ['Актуальность озвучки…', 'Voice-over freshness…'],
  'vf.title': ['Актуальность озвучки', 'Voice-over freshness'],
  'vf.intro': ['Когда запись привязана к реплике, программа запоминает, какой текст был записан. Если текст потом меняется, запись попадает в список «на проверку» или «на переозвучку». Файлы озвучки сами не удаляются и не меняются.', 'When a recording is tied to a line, the program remembers which text was recorded. If the text changes later, the recording goes to the “to check” or “to re-record” list. Audio files are never deleted or changed by themselves.'],
  'vf.st.none': ['Не озвучена', 'Not voiced'],
  'vf.st.wait': ['Ожидает записи', 'Waiting for a recording'],
  'vf.st.ok': ['Озвучена и актуальна', 'Voiced and up to date'],
  'vf.st.text': ['Текст изменён', 'Text changed'],
  'vf.st.dir': ['Изменены актёрские указания', 'Actor directions changed'],
  'vf.st.redo': ['Требуется переозвучивание', 'Needs re-recording'],
  'vf.st.check': ['Требуется проверка', 'Needs a check'],
  'vf.st.lost': ['Аудиофайл отсутствует', 'Audio file missing'],
  'vf.st.attn': ['Требуют внимания', 'Need attention'],
  'vf.st.all': ['Все', 'All'],
  'vf.q': ['Поиск: текст, персонаж, блок', 'Search: text, character, block'],
  'vf.lang.base': ['Основной язык', 'Main language'],
  'vf.f.lang': ['Все языки', 'All languages'],
  'vf.f.actor': ['Все актёры', 'All actors'],
  'vf.f.char': ['Все персонажи', 'All characters'],
  'vf.f.branch': ['Все ветки', 'All branches'],
  'vf.f.block': ['Все блоки', 'All blocks'],
  'vf.f.reset': ['Сбросить фильтры', 'Reset filters'],
  'vf.noactor': ['без актёра', 'no actor'],
  'vf.narr': ['Рассказчик', 'Narrator'],
  'vf.col.n': ['№', '#'], 'vf.col.lang': ['Язык', 'Language'], 'vf.col.actor': ['Актёр', 'Actor'], 'vf.col.who': ['Персонаж', 'Character'],
  'vf.col.block': ['Блок', 'Block'], 'vf.col.line': ['Строка', 'Line'], 'vf.col.st': ['Статус', 'Status'], 'vf.col.why': ['Что изменилось', 'What changed'],
  'vf.col.old': ['Было записано', 'Recorded'], 'vf.col.new': ['Сейчас в скрипте', 'In the script now'], 'vf.col.emo': ['Эмоция', 'Emotion'],
  'vf.col.note': ['Заметка для актёра', 'Note for the actor'], 'vf.col.file': ['Файл', 'File'], 'vf.col.when': ['Записано', 'Recorded on'],
  'vf.col.text': ['Текст', 'Text'], 'vf.col.chars': ['Персонажи', 'Characters'], 'vf.col.redo': ['На переозвучку', 'To re-record'],
  'vf.col.chk': ['На проверку', 'To check'], 'vf.col.lost': ['Нет файла', 'No file'], 'vf.col.all': ['Озвучено всего', 'Voiced in total'],
  'vf.why.text': ['изменились слова', 'the words changed'],
  'vf.why.minor': ['слова те же, изменились знаки или оформление', 'same words, punctuation or formatting changed'],
  'vf.why.who': ['сменился говорящий: был «{0}», стал «{1}»', 'the speaker changed: was “{0}”, now “{1}”'],
  'vf.why.who2': ['сменился говорящий, актёр тот же: был «{0}», стал «{1}»', 'the speaker changed, the actor is the same: was “{0}”, now “{1}”'],
  'vf.why.emo': ['изменилась эмоция', 'the emotion changed'],
  'vf.why.note': ['изменилась заметка для актёра', 'the note for the actor changed'],
  'vf.why.file': ['файл заменили после того, как текст был запомнен: проверьте, что запись подходит', 'the file was replaced after the text was remembered: check that the recording fits'],
  'vf.why.nor': ['текст при записи не запомнен', 'the recorded text is not known'],
  'vf.why.mark': ['вы отметили: нужна переозвучка', 'you marked it: needs re-recording'],
  'vf.why.lost': ['запись была, а файла в реестре нет', 'there was a recording, but the registry has no file'],
  'vf.why.wait': ['строка voice есть, файла ещё нет', 'there is a voice line, the file is not there yet'],
  'vf.why.none': ['строки voice нет', 'there is no voice line'],
  'vf.why.ok': ['слова и указания те же, что при записи', 'the words and notes are the same as at the recording'],
  'vf.was': ['Было записано', 'Recorded'], 'vf.now': ['Сейчас', 'Now'],
  'vf.emo.ch': ['Эмоция: «{0}» → «{1}»', 'Emotion: “{0}” → “{1}”'],
  'vf.note.ch': ['Заметка: «{0}» → «{1}»', 'Note: “{0}” → “{1}”'],
  'vf.who.ch': ['Говорящий: {0} → {1}', 'Speaker: {0} → {1}'],
  'vf.empty.v': ['пусто', 'empty'],
  'vf.rec.on': ['записано {0}', 'recorded {0}'],
  'vf.a.ok': ['Запись подходит', 'The recording still fits'],
  'vf.a.ok.t': ['Запомнить сегодняшний текст как записанный: статус станет «Озвучена и актуальна». Файл не меняется.', 'Remember today’s text as the recorded one: the status becomes “Voiced and up to date”. The file is not changed.'],
  'vf.a.redo': ['Нужна переозвучка', 'Needs re-recording'],
  'vf.a.redo.t': ['Отметить, что эту реплику нужно записать заново. Отметка снимется, когда вы загрузите новый файл.', 'Mark that this line has to be recorded again. The mark goes away when you upload a new file.'],
  'vf.a.unredo': ['Снять отметку', 'Clear the mark'],
  'vf.a.play': ['Прослушать запись', 'Listen to the recording'],
  'vf.a.open': ['Открыть эту строку в скрипте', 'Open this line in the script'],
  'vf.a.hist': ['История записей ({0})', 'Recording history ({0})'],
  'vf.h.file': ['файл «{0}»', 'file “{0}”'],
  'vf.h.file.new': ['новая запись', 'a new recording'], 'vf.h.ok': ['подтверждено', 'confirmed'],
  'vf.b.base': ['Запомнить тексты…', 'Remember the texts…'],
  'vf.b.base.t': ['Для озвученных реплик, у которых текст при записи не запомнен, запомнить сегодняшний', 'For voiced lines whose recorded text is not known, remember today’s text'],
  'vf.b.base.q': [['Запомнить текст у {0} реплики?', 'Запомнить текст у {0} реплик?', 'Запомнить текст у {0} реплик?'], ['Remember the text of {0} line?', 'Remember the text of {0} lines?']],
  'vf.b.base.x': ['Программа пока не знает, какой текст читал актёр. Сегодняшний текст будет считаться записанным: любая правка после этого будет замечена. Подходит, если озвучка соответствует тексту сейчас. Ctrl+Z отменит всё сразу.', 'The program does not know yet which text the actor read. Today’s text will count as the recorded one: any edit after that will be noticed. Use it if the recordings match the text now. Ctrl+Z undoes everything at once.'],
  'vf.b.base.go': ['Запомнить', 'Remember'],
  'vf.b.base.done': ['Запомнено текстов: {0}. Ctrl+Z отменит.', 'Texts remembered: {0}. Ctrl+Z undoes it.'],
  'vf.b.base.none': ['У всех озвученных реплик текст уже запомнен.', 'The text is already remembered for every voiced line.'],
  'vf.b.ok': ['Подтвердить показанные', 'Confirm the shown ones'],
  'vf.b.ok.t': ['Считать, что все показанные записи подходят к сегодняшнему тексту', 'Count all the shown recordings as fitting today’s text'],
  'vf.b.ok.q': [['Подтвердить {0} запись?', 'Подтвердить {0} записи?', 'Подтвердить {0} записей?'], ['Confirm {0} recording?', 'Confirm {0} recordings?']],
  'vf.b.ok.x': ['Для показанных записей сегодняшний текст запомнится как записанный, статус станет «Озвучена и актуальна». Файлы не меняются. Ctrl+Z отменит всё сразу.', 'For the shown recordings today’s text is remembered as the recorded one and the status becomes “Voiced and up to date”. The files are not changed. Ctrl+Z undoes everything at once.'],
  'vf.b.ok.go': ['Подтвердить', 'Confirm'],
  'vf.b.ok.done': ['Подтверждено записей: {0}. Ctrl+Z отменит.', 'Recordings confirmed: {0}. Ctrl+Z undoes it.'],
  'vf.b.ok.none': ['Среди показанных нечего подтверждать: массово подтверждаются записи со статусами «Текст изменён», «Изменены актёрские указания» и «Требуется проверка». Переозвучку подтверждайте по одной.', 'There is nothing to confirm among the shown ones: recordings with the statuses “Text changed”, “Actor directions changed” and “Needs a check” can be confirmed in bulk. Confirm re-recordings one by one.'],
  'vf.sens': ['Знаки и оформление', 'Punctuation and formatting'],
  'vf.sens.h': ['Как считать правку, где слова те же, а изменились запятые, регистр, пробелы или теги вроде {i}', 'How to treat an edit where the words are the same but commas, case, spaces or tags like {i} changed'],
  'vf.sens.ign': ['Не считать изменением (по умолчанию)', 'Ignore (default)'],
  'vf.sens.chk': ['Отправлять на проверку', 'Send to check'],
  'vf.sens.all': ['Считать изменением текста', 'Count as a text change'],
  'vf.export': ['Выгрузить', 'Export'],
  'vf.exp.xlsx': ['Excel: лист на каждого актёра и сводка (то, что показано)', 'Excel: a sheet per actor and a summary (what is shown)'],
  'vf.exp.csv': ['Таблица CSV (то, что показано)', 'CSV table (what is shown)'],
  'vf.exp.done': [['Выгружена {0} запись', 'Выгружено {0} записи', 'Выгружено {0} записей'], ['Exported {0} record', 'Exported {0} records']],
  'vf.exp.none': ['Нечего выгружать: список пуст.', 'Nothing to export: the list is empty.'],
  'vf.sheet.sum': ['Сводка', 'Summary'],
  'vf.sum': ['Показано {0} из {1}', 'Showing {0} of {1}'],
  'vf.empty': ['Реплик с именем пока нет. Они появятся, когда в скриптах будут строки вида: имя "текст".', 'There are no named lines yet. They appear once the scripts contain lines like: name "text".'],
  'vf.none': ['Ничего не найдено. Измените фильтры.', 'Nothing found. Change the filters.'],
  'vf.more': ['Показать ещё', 'Show more'],
  'vf.nor': [['У {0} озвученной реплики текст при записи не запомнен. Кнопка «Запомнить тексты» запомнит сегодняшний.', 'У {0} озвученных реплик текст при записи не запомнен. Кнопка «Запомнить тексты» запомнит сегодняшний.', 'У {0} озвученных реплик текст при записи не запомнен. Кнопка «Запомнить тексты» запомнит сегодняшний.'], ['The recorded text of {0} voiced line is not known. The “Remember the texts” button remembers today’s one.', 'The recorded text of {0} voiced lines is not known. The “Remember the texts” button remembers today’s one.']],
  'vf.lang.tag': ['язык: {0}', 'language: {0}'],
  'vf.foot': ['Статусы считаются сами. Запись о тексте создаётся, когда файл загружен или запись выбрана для реплики, и обновляется при загрузке нового файла.', 'Statuses are counted automatically. The text record is made when a file is uploaded or a recording is chosen for a line, and updated when a new file is uploaded.'],
  'vc.col.fresh': ['Актуальность', 'Freshness'],
  'vc.fresh.btn': ['Актуальность…', 'Freshness…'],
  'vc.fresh.btn.t': ['Какие записи устарели после правок текста', 'Which recordings went stale after text edits'],
  'vc.fresh.only': ['Требуют внимания', 'Need attention'],
  'vc.fresh.only.t': ['Показать только записи, которые нужно проверить или записать заново', 'Show only the recordings that have to be checked or recorded again'],
});

const VF_ST = ['none', 'wait', 'ok', 'text', 'dir', 'redo', 'check', 'lost'];
const VF_ATTN = ['text', 'dir', 'redo', 'check', 'lost'];                 // что показывать в «Требуют внимания»
const VF_CONFIRM = ['text', 'dir', 'check', 'redo'];                              // эти статусы снимает кнопка «Запись подходит»
const VF_SENS = ['ign', 'chk', 'all'];
const VF_HIST = 8, VF_TXT = 4000;
const vfStName = s => t('vf.st.' + s);

/* ---------- хранение ---------- */
const vfStr = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
function vfCleanRec(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const o = {};
  if (typeof r.t === 'string') o.t = r.t.slice(0, VF_TXT);
  o.w = vfStr(r.w, 60); o.e = vfStr(r.e, 200); o.n = vfStr(r.n, 400); o.b = vfStr(r.b, 80); o.f = vfStr(r.f, 200);
  o.at = +r.at > 0 ? Math.trunc(+r.at) : 0;
  if (r.m === 'redo') o.m = 'redo';
  const hs = (Array.isArray(r.h) ? r.h : []).slice(0, VF_HIST).map(x => x && typeof x === 'object' && typeof x.t === 'string'
    ? { t: x.t.slice(0, VF_TXT), w: vfStr(x.w, 60), e: vfStr(x.e, 200), n: vfStr(x.n, 400), f: vfStr(x.f, 200), at: +x.at > 0 ? Math.trunc(+x.at) : 0, y: x.y === 'ok' ? 'ok' : 'file' } : null).filter(Boolean);
  if (hs.length) o.h = hs;
  return typeof o.t === 'string' || o.m ? o : null;
}
/** Приводит a.vv к виду { язык: запись }; пусто — null (поле тогда не хранится). */
function vfClean(vv) {
  if (!vv || typeof vv !== 'object' || Array.isArray(vv)) return null;
  const out = {}; let n = 0;
  for (const k of Object.keys(vv).slice(0, 40)) { const r = vfCleanRec(vv[k]); if (r) { out[String(k).slice(0, 40)] = r; n++; } }
  return n ? out : null;
}
const vfSens = () => (P.vf && VF_SENS.includes(P.vf.sens) ? P.vf.sens : 'ign');
function vfSetSens(v) {
  if (!VF_SENS.includes(v) || v === vfSens()) return;
  if (v === 'ign') P.vf = null; else P.vf = { sens: v };
  commit(true);
}

/* ---------- сравнение текстов ---------- */
const VF_TAG = /\{\/?[a-z_]+(?:=[^{}]*)?\}/gi;
/** Только слова: без тегов Ren'Py, знаков, регистра и пробелов (ё = е). Подстановки [имя] остаются. */
function vfWords(s) {
  return String(s == null ? '' : s).replace(/\{\{/g, '\u0001').replace(VF_TAG, ' ').replace(/\u0001/g, '{').toLowerCase().replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}\[\]_]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
const vfRaw = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const vfNorm = s => vfRaw(s).toLowerCase();
/** 0 — совпало, 1 — те же слова, другие знаки или оформление, 2 — другие слова. a — запомненное, b — сейчас. */
function vfTextCmp(a, b) {
  if (vfRaw(a) === vfRaw(b)) return 0;
  return vfWords(a) === vfWords(b) ? 1 : 2;
}
/** Слова и знаки для подсветки отличий. */
const vfTok = s => String(s == null ? '' : s).match(/[\p{L}\p{N}_'’\[\]]+|\s+|[^\p{L}\p{N}\s]/gu) || [];
/** Построчное сравнение слов: два списка кусков { t, x } (x — кусок изменён): как было записано и как сейчас. */
function vfDiff(a, b) {
  const A = vfTok(a), B = vfTok(b), key = x => x.toLowerCase().replace(/ё/g, 'е');
  let p = 0; while (p < A.length && p < B.length && key(A[p]) === key(B[p])) p++;
  let sa = A.length, sb = B.length; while (sa > p && sb > p && key(A[sa - 1]) === key(B[sb - 1])) { sa--; sb--; }
  const ma = A.slice(p, sa), mb = B.slice(p, sb), xa = new Array(ma.length).fill(true), xb = new Array(mb.length).fill(true);
  if (ma.length * mb.length <= 90000) {
    const n = ma.length, m = mb.length, W = m + 1, L = new Uint16Array((n + 1) * W);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = key(ma[i]) === key(mb[j]) ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (key(ma[i]) === key(mb[j])) { xa[i] = false; xb[j] = false; i++; j++; }
      else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++; else j++;
    }
  }
  const mk = (all, mid, xs, from, to) => {
    const out = [];
    const put = (tx, x) => { if (!tx) return; const last = out[out.length - 1]; if (last && last.x === x) last.t += tx; else out.push({ t: tx, x }); };
    put(all.slice(0, p).join(''), false);
    mid.forEach((tk, i) => put(tk, /^\s+$/.test(tk) ? false : xs[i]));
    put(all.slice(to).join(''), false);
    return out;
  };
  return { old: mk(A, ma, xa, p, sa), cur: mk(B, mb, xb, p, sb) };
}

/* ---------- состояние одной записи ---------- */
/** a — ресурс (или null), lang — язык записи ('' = основной), cur — { t, w, e, n } из скрипта, fm — файл ресурса для этого языка (или null), linked — в скрипте есть строка voice. */
function vfEval(a, lang, cur, fm, linked) {
  const rec = a && a.vv && a.vv[lang] ? a.vv[lang] : null;
  const ch = { text: 0, who: false, actor: false, emo: false, note: false, file: false, nor: false, mark: false };
  const known = !!rec && typeof rec.t === 'string';
  if (!fm) {
    const was = known || (a && a.prod && (a.prod.st === 'got' || a.prod.st === 'done'));
    return { st: !linked ? 'none' : was ? 'lost' : 'wait', rec, ch };
  }
  if (rec && rec.m === 'redo') ch.mark = true;
  if (!known) {
    ch.nor = true;
    return { st: ch.mark ? 'redo' : 'check', rec, ch };
  }
  ch.text = vfTextCmp(rec.t, cur.t);
  ch.who = (rec.w || '') !== (cur.w || '');
  if (ch.who) ch.actor = vcKey(rec.w || '').key !== vcKey(cur.w || '').key;
  ch.emo = vfNorm(rec.e) !== vfNorm(cur.e);
  ch.note = vfRaw(rec.n) !== vfRaw(cur.n);
  ch.file = !!(rec.b && fm.bid && rec.b !== fm.bid);
  const sens = vfSens();
  let st = 'ok';
  if (ch.mark) st = 'redo';
  else if (ch.who && ch.actor) st = 'redo';
  else if (ch.text === 2 || (ch.text === 1 && sens === 'all')) st = 'text';
  else if (ch.emo || ch.note) st = 'dir';
  else if (ch.who || ch.file || (ch.text === 1 && sens === 'chk')) st = 'check';
  return { st, rec, ch };
}
/** Причины статуса — список строк для показа. */
function vfWhy(ev, cur) {
  const c = ev.ch, rec = ev.rec, out = [], nm = w => (w ? rtWhoName(w) : t('vf.narr'));
  if (c.mark) out.push(t('vf.why.mark'));
  if (ev.st === 'lost') out.push(t('vf.why.lost'));
  else if (ev.st === 'wait') out.push(t('vf.why.wait'));
  else if (ev.st === 'none') out.push(t('vf.why.none'));
  if (c.nor) out.push(t('vf.why.nor'));
  if (c.text === 2) out.push(t('vf.why.text')); else if (c.text === 1) out.push(t('vf.why.minor'));
  if (c.who && rec) out.push(t(c.actor ? 'vf.why.who' : 'vf.why.who2', nm(rec.w), nm(cur.w)));
  if (c.emo) out.push(t('vf.why.emo'));
  if (c.note) out.push(t('vf.why.note'));
  if (c.file) out.push(t('vf.why.file'));
  if (ev.st === 'ok') out.push(t('vf.why.ok'));
  return out;
}

/* ---------- запись «какой текст озвучен» ---------- */
/** Запоминает, какой текст озвучен (a — ресурс, lang — язык, cur — текст из скрипта, fm — файл). Прежнюю запись кладёт в историю. Вызывающий сам делает commit. */
function vfWrite(a, lang, cur, fm, why) {
  const old = a.vv && a.vv[lang] ? a.vv[lang] : null;
  const rec = { t: String(cur.t == null ? '' : cur.t).slice(0, VF_TXT), w: cur.w || '', e: cur.e || '', n: cur.n || '', b: fm ? fm.bid || '' : '', f: fm ? fm.name || '' : '', at: Date.now() };
  const hist = old && old.h ? old.h.slice() : [];
  if (old && typeof old.t === 'string' && (old.t !== rec.t || old.b !== rec.b || old.w !== rec.w || old.e !== rec.e || old.n !== rec.n)) {
    hist.unshift({ t: old.t, w: old.w || '', e: old.e || '', n: old.n || '', f: old.f || '', at: old.at || 0, y: why === 'ok' ? 'ok' : 'file' });
  }
  if (hist.length) rec.h = hist.slice(0, VF_HIST);
  if (!a.vv) a.vv = {};
  a.vv[lang] = rec;
}
/** Отметка «нужна переозвучка» и её снятие. */
function vfMark(a, lang, on) {
  if (!a.vv) a.vv = {};
  const r = a.vv[lang];
  if (on) { if (r) r.m = 'redo'; else a.vv[lang] = { m: 'redo', w: '', e: '', n: '', b: '', f: '', at: Date.now() }; }
  else if (r) { delete r.m; if (typeof r.t !== 'string') delete a.vv[lang]; }
  if (!Object.keys(a.vv).length) delete a.vv;
}
/** Текст реплики, как его видит актёр (без экранирования Ren'Py), и её заметка. */
function vfLineCur(f, u, lang, unitKey) {
  const raw = tlLines(f)[u.li] || '', m = u.endCol != null ? /#\s*(.*?)\s*$/.exec(raw.slice(u.endCol)) : null;
  let text = rtUnescape(u.body);
  if (lang && unitKey) { const r = tlRec(lang, unitKey); if (r && r.t && r.t.trim()) text = r.t; }
  return { t: text, w: u.who || '', e: String(u.attrs || '').trim(), n: m ? m[1] : '' };
}
/** Строки скриптов, где стоит voice на этот ресурс (быстро: смотрим только файлы, где встречается имя ресурса). */
function vfLinesOf(a) {
  const out = [], keys = [];
  for (const x of [a.name, a.path]) { const k = String(x || '').split(/[\\/]/).pop().toLowerCase(); if (k) keys.push(k); }
  if (!keys.length) return out;
  for (const n of P.nodes) {
    if (n.type === 'note') continue;
    for (const f of n.files) {
      const low = String(f.script || '').toLowerCase();
      if (!low.includes('voice') || !keys.some(k => low.includes(k))) continue;
      for (const u of tlScan(tlLines(f))) if (u.voice && vcAudio(u.voice) === a) out.push({ n, f, u });
    }
  }
  return out;
}
/** Файл загружен в ресурс (files.js, attachFile): если в скрипте уже есть реплика с этим voice, запоминаем её текст. */
function vfOnFile(a, key) {
  if (!a || !AUDIO_KINDS.includes(a.kind)) return;
  try {
    const hit = vfLinesOf(a)[0], fm = a.files && a.files[key || ''];
    if (!hit || !fm) return;
    const lang = key || '', uk = lang ? 's.' + hit.f.id + '.' + hit.u.k : '';
    vfWrite(a, lang, vfLineCur(hit.f, hit.u, lang, uk), fm, 'file');
  } catch (e) { /* запись о тексте не должна мешать загрузке файла */ }
}
/** Запись выбрана для реплики перевода (translate.js, tlSetVoice). */
function vfOnTl(langId, u, assetId) {
  try {
    const a = P.assets.find(x => x.id === assetId), ff = u.fileId ? findFile(u.fileId) : null; if (!a || !ff) return;
    const fm = (a.files && (a.files[langId] || a.files[''])) || null; if (!fm) return;
    const su = tlScan(tlLines(ff.file)).find(x => x.li === u.line); if (!su) return;
    vfWrite(a, langId, vfLineCur(ff.file, su, langId, u.key), fm, 'file');
  } catch (e) { /* то же */ }
}
/** Строка voice вставлена в скрипт (voicesheet.js, viApply). it — реплика листа озвучки. */
function vfOnInsert(a, it) {
  try {
    const fm = a.files && a.files['']; if (!fm) return;
    vfWrite(a, '', { t: it.r.plain, w: it.r.who, e: it.emo, n: it.note }, fm, 'file');
  } catch (e) { /* то же */ }
}

/* ---------- сбор ---------- */
/** Все озвучиваемые реплики с состоянием озвучки: { items, counts, groups, noRec }. Реплика на каждом языке — отдельная запись списка. */
function vfCollect(data) {
  data = data || vcCollect(true);
  const items = [], langs = (P.tl && P.tl.langs) || [];
  const byLine = new Map(data.items.map(it => [it.r.f.id + ':' + it.r.li, it]));
  let units = null, byKey = null;
  if (langs.length) { try { const U = tlUnits(); units = U.list; byKey = U.byKey; } catch (e) { units = null; } }
  const unitAt = new Map();
  if (units) for (const u of units) if (u.kind === 'say' && u.fileId != null) unitAt.set(u.fileId + ':' + u.line, u);
  const brList = (() => { try { return brBranches(); } catch (e) { return []; } })();
  const brOf = new Map(); for (const b of brList) for (const n of b.nodes) brOf.set(n.id, b);
  const seen = new Set();
  const push = (it, lang, a, cur, fm, linked) => {
    const ev = vfEval(a, lang, cur, fm, linked), r = it.r;
    const key = (a ? a.id : 'x:' + it.file) + '|' + lang + '|' + r.f.id + ':' + r.li;
    if (seen.has(key)) return null; seen.add(key);
    const br = brOf.get(r.n.id) || null;
    const x = { key, lang, a, it, r, g: it.g, cur, fm, ev, st: ev.st, rec: ev.rec, branch: br ? br.id : '', branchName: br ? br.title : '', n: items.length + 1 };
    x.hay = (it.hay + ' ' + (cur.t || '') + ' ' + (ev.rec && ev.rec.t ? ev.rec.t : '')).toLowerCase();
    items.push(x); return x;
  };
  for (const it of data.items) {
    const r = it.r, a = it.file ? vcAudio(it.file) : null;
    push(it, '', a, { t: r.plain, w: r.who, e: it.emo, n: it.note }, a && a.files ? a.files[''] || null : null, !!it.file);
    if (!a || !units) continue;
    const u = unitAt.get(r.f.id + ':' + r.li);
    for (const L of langs) {
      const fm = a.files ? a.files[L.id] : null, rc = u ? tlRec(L.id, u.key) : null;
      const own = rc && rc.v && rc.v !== a.id ? P.assets.find(z => z.id === rc.v) : null;      // у перевода своя запись
      if (own) { const f2 = (own.files && (own.files[L.id] || own.files[''])) || null; push(it, L.id, own, { t: rc.t && rc.t.trim() ? rc.t : rtUnescape(u.src), w: r.who, e: it.emo, n: it.note }, f2, true); continue; }
      if (!fm) continue;
      push(it, L.id, a, { t: rc && rc.t && rc.t.trim() ? rc.t : r.plain, w: r.who, e: it.emo, n: it.note }, fm, true);
    }
  }
  if (units) for (const L of langs) {                      // записи, выбранные для реплик перевода, у которых в основном языке строки voice нет
    const rs = tlRecs(L.id);
    for (const k of Object.keys(rs)) {
      const rc = rs[k]; if (!rc || !rc.v) continue;
      const u = byKey.get(k); if (!u || u.kind !== 'say') continue;
      const it = byLine.get(u.fileId + ':' + u.line), a = P.assets.find(z => z.id === rc.v); if (!it || !a) continue;
      const fm = (a.files && (a.files[L.id] || a.files[''])) || null;
      push(it, L.id, a, { t: rc.t && rc.t.trim() ? rc.t : rtUnescape(u.src), w: it.r.who, e: it.emo, n: it.note }, fm, true);
    }
  }
  const counts = { all: items.length, attn: 0 };
  for (const s of VF_ST) counts[s] = 0;
  for (const x of items) { counts[x.st]++; if (VF_ATTN.includes(x.st)) counts.attn++; }
  const noRec = items.filter(x => x.ev.ch.nor && x.fm).length;
  return { items, counts, groups: data.groups, noRec, data };
}
/** Статус озвучки для строки листа озвучки (voicesheet.js): '' если строки voice нет. */
function vfOfLine(it) {
  if (!it || !it.file) return '';
  const a = vcAudio(it.file);
  return vfEval(a, '', { t: it.r.plain, w: it.r.who, e: it.emo, n: it.note }, a && a.files ? a.files[''] || null : null, true).st;
}

/* ---------- действия ---------- */
/** Запись подходит: запоминает сегодняшний текст. bulk — для всех показанных: отметки «нужна переозвучка» и смену актёра массово не снимаем. */
function vfApplyOk(xs, bulk) {
  let n = 0;
  for (const x of xs) {
    if (!x.a || !x.fm || !VF_CONFIRM.includes(x.st) || (bulk && x.st === 'redo')) continue;
    vfWrite(x.a, x.lang, x.cur, x.fm, 'ok'); n++;
  }
  if (n) commit(true);
  return n;
}
function vfApplyBase(xs) {
  let n = 0;
  for (const x of xs) {
    if (!x.a || !x.fm || !x.ev.ch.nor) continue;
    vfWrite(x.a, x.lang, x.cur, x.fm, 'ok'); n++;
  }
  if (n) commit(true);
  return n;
}
function vfApplyMark(x, on) {
  if (!x.a) return;
  vfMark(x.a, x.lang, on); commit(true);
}

/* ---------- выгрузка ---------- */
const vfLangName = id => { if (!id) return t('vf.lang.base'); const L = ((P.tl && P.tl.langs) || []).find(l => l.id === id); return L ? (L.name || L.code) : id; };
const vfWhen = at => at ? new Date(at).toLocaleDateString(S.lang === 'en' ? 'en-GB' : 'ru-RU') : '';
function vfTable(xs) {
  const rows = [[t('vf.col.n'), t('vf.col.lang'), t('vf.col.actor'), t('vf.col.who'), t('vf.col.block'), t('vf.col.line'), t('vf.col.st'), t('vf.col.why'), t('vf.col.old'), t('vf.col.new'), t('vf.col.emo'), t('vf.col.note'), t('vf.col.file'), t('vf.col.when')]];
  xs.forEach((x, i) => {
    const rec = x.rec, ch = x.ev.ch;
    rows.push([i + 1, vfLangName(x.lang), x.g.actor ? x.g.label : '', x.r.who ? rtWhoName(x.r.who) : t('vf.narr'), rtBlockName(x.r.n, x.r.f), x.it.line, vfStName(x.st), vfWhy(x.ev, x.cur).join('; '),
      rec && typeof rec.t === 'string' ? rec.t : '', x.cur.t, ch.emo && rec ? (rec.e || '') + ' → ' + (x.cur.e || '') : x.cur.e, ch.note && rec ? (rec.n || '') + ' → ' + (x.cur.n || '') : x.cur.n,
      x.fm ? x.fm.name : (x.it.file || ''), rec ? vfWhen(rec.at) : '']);
  });
  return rows;
}
const vfFileBase = extra => (slug(P.name) || 'project') + '_voice_fresh' + (extra ? '_' + slug(extra) : '');
function vfExportCsv(xs) {
  const sep = S.lang === 'ru' ? ';' : ',';
  const text = '﻿' + vfTable(xs).map(r => r.map(x => { x = String(x == null ? '' : x); return /["\r\n;,]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }).join(sep)).join('\r\n') + '\r\n';
  return saveFile(vfFileBase() + '.csv', text, 'text/csv');
}
/** Excel как у листа для озвучки: сводка и лист на каждого актёра (а где актёра нет, на персонажа). */
function vfExportXlsx(xs) {
  const groups = new Map();
  for (const x of xs) { let g = groups.get(x.g.key); if (!g) { g = { g: x.g, rows: [] }; groups.set(x.g.key, g); } g.rows.push(x); }
  const list = [...groups.values()].sort((a, b) => (a.g.key === 'narr') - (b.g.key === 'narr') || b.rows.length - a.rows.length || a.g.label.localeCompare(b.g.label));
  const used = new Set(), sheets = [];
  const nameOf = base => {
    let n = String(base || '?').replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 28) || '?', c = n, i = 2;
    while (used.has(c.toLowerCase())) c = n.slice(0, 26) + ' ' + (i++);
    used.add(c.toLowerCase()); return c;
  };
  const sum = [[t('vf.col.actor'), t('vf.col.chars'), t('vf.col.redo'), t('vf.col.chk'), t('vf.col.lost'), t('vf.col.all')]];
  for (const e of list) {
    const c = s => e.rows.filter(x => s.includes(x.st)).length, chars = [...new Set(e.rows.map(x => x.r.who ? rtWhoName(x.r.who) : t('vf.narr')))];
    sum.push([e.g.actor ? e.g.label : e.g.label + ' (' + t('vf.noactor') + ')', chars.join(', '), c(['text', 'redo']), c(['dir', 'check']), c(['lost']), e.rows.length]);
  }
  sheets.push({ name: nameOf(t('vf.sheet.sum')), rows: sum, widths: [28, 34, 14, 12, 11, 15] });
  for (const e of list) sheets.push({ name: nameOf(e.g.label), rows: vfTable(e.rows), widths: [6, 14, 20, 18, 24, 8, 24, 40, 60, 60, 20, 30, 28, 12] });
  return saveFile(vfFileBase() + '.xlsx', makeXlsx(sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
