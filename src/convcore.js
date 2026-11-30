'use strict';
/* ====== Конвертер 2 (1.7.37): умный разбор прозы, указания актёру, пометки неясных говорящих ======
   Прежний разбор («классический») остаётся как был: проекты, у которых уже есть рукописи, продолжают собираться так же, пока автор сам не переключится
   (P.conv.smart). Умный разбор идёт по абзацу слева направо и собирает «куски»: речь (s), слова автора (a), повествование (n), потом назначает говорящих.
   Правила рукописи, которые добавлены в обоих разборах:
     ((шёпотом))              указание актёру: привязано к реплике, слева от которой стоит (или к следующей реплике, если стоит одно в строке);
                              в игру не попадает, в слова не считается, уходит в сценарий комментарием «# шёпотом», а оттуда — в лист озвучки
     ((@Грета))               говорящий этой строки задан вручную (в начале строки; отдельной строкой — для следующей строки)
     ((@Грета: устало))       и то и другое сразу */

Object.assign(D, {
  'cv.amb.alt': ['Говорящий не назван, взят по очереди реплик', 'Speaker is not named; taken by turn'],
  'cv.amb.hint': ['Говорящий не назван: взят по роду глагола или по предыдущей фразе', 'Speaker is not named: taken by the verb gender or from the previous sentence'],
  'cv.amb.two': ['В словах автора два имени: взято первое, проверьте', 'Two names in the author words: the first one is taken, please check'],
  'cv.amb.none': ['Говорящего определить не удалось', 'Could not tell who is speaking'],
  'cv.amb.manual': ['Говорящий задан вручную', 'Speaker set by hand'],
});

const CV_MK = '';                                         // метка указания в тексте:  + символ-номер
const CV_MK_RE = /([-])/g;
const CV_MK_END = /((?:[-])*)$/;
const cvBare = s => String(s).replace(CV_MK_RE, '');
const CV_DIR_RE = /(\s*)\(\(([^()\n]*)\)\)(\s*)/g;
const CV_SKIPLINE = /^\s*(?:\/\/|@|#|%\s)/;                     // заметки, команды и заголовки не разбираем: в них скобки могут быть кодом

/** Подготовка текста: указания ((…)) и ручной выбор говорящего ((@Имя)) вынимаются из строк. Номера строк не меняются. */
function cvPre(raw, findName) {
  const lines = String(raw == null ? '' : raw).replace(/\r/g, '').split('\n');
  const dirs = [], forced = new Map(), lead = new Map(); let pend = null, carry = [];
  const out = lines.map((ln, li) => {
    if (!ln.trim() || CV_SKIPLINE.test(ln)) return ln;
    if (carry.length) { lead.set(li, carry); carry = []; }        // указание отдельной строкой ждало следующую настоящую строку
    let who = null, had = false;
    let line = ln.replace(CV_DIR_RE, (m, a, body, b, at, whole) => {
      let c = body.trim(); if (!c) return m;
      had = true;
      const nx = whole[at + m.length], sp = b && nx && /[\p{L}\p{N}«"“„*_]/u.test(nx) ? ' ' : '';     // пробел остаётся, только если дальше слово
      if (c[0] === '@') {                                       // ((@Имя)) или ((@Имя: указание))
        const mm = /^@\s*([^:]+?)\s*(?::\s*(.*))?$/.exec(c), ch = mm && findName(mm[1]);
        if (ch) { who = ch.id; c = (mm[2] || '').trim(); if (!c) return sp; }
        else c = c.slice(1).trim();
      }
      if (dirs.length >= 4000) return sp;
      dirs.push(c);
      return CV_MK + String.fromCharCode(0xE100 + dirs.length - 1) + sp;
    });
    if (!had) { if (pend) { forced.set(li, pend); pend = null; } return ln; }
    line = line.replace(/\s+$/, '');
    const lm = /^\s*((?:\uE000[\uE100-\uEFFF]\s*)+)/.exec(line);             // указания в самом начале строки относятся к первой реплике строки
    if (lm) {
      const got = lm[1].match(CV_MK_RE).map(x => dirs[x.charCodeAt(1) - 0xE100]).filter(Boolean); line = line.slice(lm[0].length);
      if (line.trim()) lead.set(li, (lead.get(li) || []).concat(got)); else carry = (lead.get(li) || []).concat(got), lead.delete(li);
    }
    const rest = cvBare(line).trim();
    if (who && !rest) { pend = who; return line.replace(/^\s+/, ''); }       // ((@Имя)) одно в строке → для следующей строки
    if (!who && pend && rest) { forced.set(li, pend); pend = null; }
    if (who) forced.set(li, who);
    return line.replace(/^\s+/, '');
  });
  return { text: out.join('\n'), dirs, forced, lead };
}
/** Метки указаний в тексте → список указаний; из текста метки убираются. */
function cvTakeMarks(text, dirs) {
  const got = [];
  const clean = String(text).replace(CV_MK_RE, (m, c) => { const d = dirs[c.charCodeAt(0) - 0xE100]; if (d) got.push(d); return ''; });
  return { text: clean, dirs: got };
}
/** Указания без «((…))» из текста: для подсчёта слов и поиска. */
const cvStripDirs = s => String(s).replace(/\(\([^()\n]*\)\)/g, ' ');

/* ---------- признаки слов автора ---------- */
const CV_SPEECH = /^(?:сказал|сказала|скажу|спросил|спросила|ответил|ответила|крикнул|крикнула|кричал|кричала|прошепт|шепнул|шепнула|шептал|шептала|воскликн|буркн|бурчал|заметил|заметила|произн|добавил|добавила|продолжил|продолжила|перебил|перебила|пробормот|пробурч|прохрип|выдохн|вздохн|усмехн|улыбн|кивн|хмыкн|фыркн|рявкн|подумал|подумала|решил|решила|мелькнул|уточнил|уточнила|согласил|возразил|возразила|предложил|предложила|настаивал|настаивала|пояснил|пояснила|объяснил|объяснила|признал|подтвердил|подтвердила|вмешал|вставил|вставила|проговорил|проговорила|промолвил|молвил|огрызн|отрезал|отрезала|отозвал|окликн|позвал|напомнил|напомнила|простонал|прошипел|проворчал|пискн|выпалил|выпалила|выкрикн|вскрикн|сообщил|сообщила|поинтерес|осведом|said|asked|replied|whispered|shouted|muttered|answered|added)/iu;
const CV_PAST = /^\p{L}{2,}(?:л|ла|ло|ли|лся|лась|лось|лись)$/u;
const CV_PRON = /^(?:он|она|оно|они|я|мы|ты|вы|тот|та|те|he|she|they|i|we)$/i;
const CV_SUBJ3 = /^(?:он|она|оно|они|he|she|they)$/i;
const CV_PART = /^(?:не|ни|и|а|но|же|бы|ли|то|уже|ещё|еще|тоже|так|как|что|если|когда|чтобы|есть|нет|да|вот|это|этот|эта|все|всё|весь|вся|тут|там|здесь|сейчас|теперь)$/i;
const CV_ADV = /^(?:тихо|громко|быстро|медленно|спокойно|нервно|устало|резко|мягко|холодно|весело|грустно|вдруг|наконец|затем|потом|тогда|снова|опять|почти|слегка|едва|немного|просто|quietly|softly|loudly|slowly)$|^\p{Ll}{3,}(?:о|ённо|енно)$/u;
const CV_Q = { '«': '»', '„': '“', '“': '”', '"': '"' };

/** Подсказки по именам: имя, тег, псевдонимы и отдельные слова имени; склонение учитывает termRegex. */
function cvNames(chars) {
  const items = [];
  for (const c of chars) {
    const terms = new Set();
    [c.name, c.tag, ...String(c.aliases || '').split(',')].forEach(x => { x = (x || '').trim(); if (x.length >= 2) terms.add(x); });
    String(c.name || '').split(/\s+/).forEach(w => { if (w.length >= 3) terms.add(w); });
    for (const term of terms) items.push({ c, term: term.toLowerCase(), re: termRegex(term) });
  }
  return text => {
    const hits = [], seen = new Set();
    for (const it of items) {
      const m = it.re.exec(text); if (!m) continue;
      const exact = m[0].toLowerCase() === it.term, old = hits.find(x => x.c === it.c);
      if (old) { if (exact) old.exact = true; if (m.index < old.index) old.index = m.index; continue; }
      seen.add(it.c.id); hits.push({ c: it.c, index: m.index, exact });
    }
    return hits.sort((a, b) => a.index - b.index);
  };
}
/** Кто назван в словах автора. mode: 'first' — первый герой («сказал Макс Грете»), 'last' — после двоеточия говорит тот, кого назвали в последнем обороте
    («начал Макс, но Грета перебила:»). Результат { c, two } или null. */
function cvWho(text, mode, E) {
  const s = cvBare(text);
  const clauses = s.split(/,\s+(?:но|а|и|да|тогда|пока|когда|как|затем|потом)\s+|;\s+/i);
  const own = mode === 'last' ? clauses[clauses.length - 1] : clauses[0];
  let hits = E.names(own);
  if (!hits.length && clauses.length > 1) hits = E.names(s);
  if (!hits.length) return null;
  const ex = hits.filter(x => x.exact), distinct = new Set(hits.map(x => x.c.id)).size;
  const pick = ex.length === 1 && mode !== 'last' ? ex[0] : hits[0];
  return { c: pick.c, two: distinct > 1 && ex.length !== 1 };
}
/** Род героя по имени (подсказка, не утверждение): Грета, Мария → ж, Макс, Иван → м; сокращённые мужские имена на -а/-я и иноязычные имена не угадываем. */
function cvGender(c) {
  if (c && (c.gender === 'f' || c.gender === 'm')) return c.gender;
  const first = String((c && c.name) || '').trim().split(/\s+/)[0].toLowerCase();
  if (!first || !/^[а-яё-]+$/.test(first)) return '';
  if (/^(?:никита|илья|данила|лука|фома|кузьма|савва|добрыня|женя|саша|валя|слава|шура|паша|миша|юра|гена|дима|ваня|петя|коля|вася|лёша|леша|толя|серёжа|сережа|костя|алёша|алеша|тима)$/.test(first)) return '';
  if (/[ая]$/.test(first)) return 'f';
  if (/^(?:любовь|нинель|ингрид)$/.test(first)) return 'f';
  return /[бвгджзйклмнпрстфхцчшщ]$/.test(first) ? 'm' : '';
}
/** Род говорящего по словам автора без имени: «она», «усмехнулась» → ж; «он», «ответил» → м. */
function cvAttrGender(text) {
  const w = cvBare(text).toLowerCase().split(/[\s,.:;!?…]+/).filter(Boolean);
  if (w.includes('она')) return 'f';
  if (w.includes('он')) return 'm';
  for (const x of w) { if (CV_PAST.test(x) || CV_SPEECH.test(x)) { if (/(?:ла|лась)$/.test(x)) return 'f'; if (/(?:л|лся)$/.test(x)) return 'm'; } }
  return '';
}
/** Это слова автора, а не речь? Смотрим на первые слова: «сказал Макс», «Грета улыбнулась», «тихо ответила она», «и добавил». */
function cvIsAttr(seg, E) {
  const s = cvBare(seg).replace(/^[*_({\[\s]+/, '');
  const w = s.split(/\s+/).slice(0, 4).map(x => x.replace(/[,.:;!?…»”"*_]+$/g, ''));
  const [w1 = '', w2 = '', w3 = ''] = w;
  const subj = x => !!x && (CV_PRON.test(x) || E.names(x).length > 0);
  if (!w1) return false;
  if (CV_SPEECH.test(w1)) return true;
  if (subj(w1) && (CV_PAST.test(w2) || CV_SPEECH.test(w2))) return true;
  if (CV_PAST.test(w1) && subj(w2)) return true;
  const first = (s.match(/^[^.!?…]*[.!?…]*/) || [''])[0].trim();           // «Макс потёр переносицу.» — имя и дальше обычное слово, предложение кончается точкой
  if ((CV_SUBJ3.test(w1) || E.names(w1).length) && w2 && /^\p{Ll}/u.test(w2) && !CV_PART.test(w2) && /[.…]$/.test(first) && first.split(/\s+/).length <= 14) return true;
  if (CV_ADV.test(w1) && (CV_SPEECH.test(w2) || (CV_PAST.test(w2) && subj(w3)) || (subj(w2) && CV_PAST.test(w3)))) return true;
  if (/^\p{Ll}/u.test(s) && w.slice(0, 3).some(x => CV_PAST.test(x))) return true;
  return false;
}
/** Первое предложение слов автора отдельно от дальнейшего повествования. */
function cvAttrSplit(seg) {
  const mm = seg.match(/^(.+?[.!?…])\s+([*_«"“„]*\p{Lu}.*)$/u);
  return mm ? [mm[1], mm[2]] : [seg, ''];
}

/* ---------- куски абзаца ---------- */
/** Ищет в строке кавычки, которые открывают прямую речь: в начале, после двоеточия или после конца предложения, и после которых нет «и ушёл» (тогда это слова в кавычках). */
function cvFindQuote(s, E) {
  for (let i = 0; i < s.length; i++) {
    const cl = CV_Q[s[i]]; if (!cl) continue;
    let j = s.indexOf(cl, i + 1);
    if (j < 0 && s[i] === '„') j = s.indexOf('”', i + 1);
    if (j < 0) continue;
    const before = cvBare(s.slice(0, i)).trimEnd();
    if (before && !/[:.!?…»”"]$/.test(before)) { i = j; continue; }       // кавычки внутри предложения: название, слово, цитата
    const after = s.slice(j + 1), bare = cvBare(after);
    let ok = false;
    if (/^\s*$/.test(bare) || /^[,.!?…;]*\s*$/.test(bare)) ok = true;
    else if (/^[.!?…]+\s+\S/.test(bare)) ok = true;                       // речь закончилась, дальше новое предложение
    else { const dm = /^[,.!?…;]*\s*[—–-]\s+(.+)$/.exec(bare); if (dm && cvIsAttr(dm[1], E)) ok = true; }   // «Привет», — сказал он.
    if (ok) return { i, j };
    i = j;
  }
  return null;
}
/** Середина строки: тире после конца предложения или двоеточия начинает прямую речь («Он вошёл. — Привет!», «Грета спросила: — Куда?»). */
function cvFindDash(s) {
  const m = /(?<=[.!?…:»”"])\s+[—–]\s+/u.exec(cvBare(s).length === s.length ? s : s.replace(CV_MK_RE, ''));
  if (!m) return -1;
  return m.index + m[0].search(/[—–]/);
}
/** Повествование до речи: если оно оканчивается двоеточием, последняя фраза с ним — слова автора («Макс вошёл. Грета спросила:»). */
function cvPrefix(prefix, out) {
  prefix = prefix.trim(); if (!prefix) return;
  if (/:$/.test(cvBare(prefix))) {
    const mm = /^(.*[.!?…»”"])\s+([^.!?…]*:)$/.exec(prefix);
    if (mm) { out.push({ k: 'n', text: mm[1] }); out.push({ k: 'a', text: mm[2] }); }
    else out.push({ k: 'a', text: prefix });
  } else out.push({ k: 'n', text: prefix });
}
/** Речь с тире: «Привет, — сказал он, — как дела?» → речь, слова автора, речь. */
function cvDashRun(text, E, out) {
  const segs = text.split(/\s[—–-]\s+/);
  out.push({ k: 's', text: segs[0] });
  let expectAttr = true;
  for (let i = 1; i < segs.length; i++) {
    const seg = segs[i];
    if (expectAttr && cvIsAttr(seg, E)) {
      const [attr, rest] = cvAttrSplit(seg);
      out.push({ k: 'a', text: attr });
      if (rest) cvScan(rest, E, out);
      expectAttr = false;
    } else { out.push({ k: 's', text: seg }); expectAttr = true; }
  }
}
function cvScan(s, E, out) {
  s = s.trim(); if (!s) return;
  if (/^[—–-]\s*/.test(s)) { cvDashRun(s.replace(/^[—–-]\s*/, ''), E, out); return; }
  const q = cvFindQuote(s, E), d = cvFindDash(s);
  if (q && (d < 0 || q.i < d)) {
    cvPrefix(s.slice(0, q.i), out);
    const inner = s.slice(q.i + 1, q.j);
    let after = s.slice(q.j + 1);
    if (/\s[—–-]\s/.test(inner)) cvDashRun(inner, E, out); else out.push({ k: 's', text: inner });
    const punct = /^[,.!?…;]*/.exec(cvBare(after))[0];
    const last = out[out.length - 1];
    if (last && last.k === 's' && punct && !/[.!?…]$/.test(cvBare(last.text)) ) last.text = last.text.replace(CV_MK_END, (m, mk) => punct + mk);
    after = after.replace(/^[,.!?…;]*/, '');
    const dm = /^\s*[—–-]\s+(.+)$/.exec(after);
    if (dm) {
      const [attr, rest] = cvAttrSplit(dm[1]);
      out.push({ k: 'a', text: attr });
      if (rest) cvScan(rest, E, out);
    } else if (after.trim()) cvScan(after, E, out);
    return;
  }
  if (d >= 0) { cvPrefix(s.slice(0, d), out); cvDashRun(s.slice(d).replace(/^[—–-]\s*/, ''), E, out); return; }
  cvPrefix(s, out);                                                       // обычное повествование (оканчивается двоеточием — вводит следующую строку)
}

/** Абзац → реплики. E: { opts, names, push, guess } из convertText. */
function cvPara(line, E) {
  const { opts } = E, pcs = [];
  cvScan(line, E, pcs);
  const speech = pcs.filter(p => p.k === 's');
  const carry = E.st.carry; E.st.carry = null;                           // «Макс сказал:» в конце абзаца → говорит следующий абзац
  if (!speech.length) {
    const lastP = pcs[pcs.length - 1];
    if (lastP && lastP.k === 'a' && /:$/.test(cvBare(lastP.text))) { const w = cvWho(lastP.text, 'last', E); if (w) E.st.carry = w.c.id; }
    for (const p of pcs) E.push('', p.text);
    return;
  }
  for (const p of pcs) if (p.k === 'a') {
    p.wf = cvWho(p.text, 'first', E); p.wl = cvWho(p.text, 'last', E);
    if (!p.wf) {                                                          // имени нет: если в проекте один герой этого рода, это он
      const g = cvAttrGender(p.text), cands = g ? E.chars.filter(c => cvGender(c) === g) : [];
      if (cands.length === 1) p.gh = cands[0];
    }
  }
  pcs.forEach((p, i) => {                                                 // указание в словах автора («— сказала Грета ((устало))») относится к реплике, а не к ремарке
    if (p.k !== 'a') return;
    const mk = p.text.match(CV_MK_RE); if (!mk) return;
    const tg = pcs.slice(0, i).reverse().find(x => x.k === 's') || pcs.slice(i + 1).find(x => x.k === 's');
    if (tg) { p.text = cvBare(p.text); tg.text += mk.join(''); }
  });
  let para = null;
  const paraGuess = () => para || (para = E.guess());
  const named = c => ({ sp: c.id, amb: '' });
  for (let i = 0; i < pcs.length; i++) {
    const p = pcs[i]; if (p.k !== 's') continue;
    let r = null;
    if (!opts.detect) r = { sp: '?', amb: 'none' };
    else {
      const nx = pcs[i + 1], pv = pcs[i - 1];
      if (nx && nx.k === 'a') { if (nx.wf) r = { sp: nx.wf.c.id, amb: nx.wf.two ? 'two' : '' }; else if (nx.gh) r = { sp: nx.gh.id, amb: 'hint' }; }
      else if (pv && pv.k === 'a') { const w = /:$/.test(cvBare(pv.text)) ? pv.wl : pv.wf; if (w) r = { sp: w.c.id, amb: w.two ? 'two' : '' }; else if (pv.gh) r = { sp: pv.gh.id, amb: 'hint' }; }
      else if (pv && pv.k === 's' && pv.r) r = { sp: pv.r.sp, amb: pv.r.amb };
      if (!r && carry && !pcs.slice(0, i).some(x => x.k === 's')) r = { sp: carry, amb: '' };
      if (!r) {                                                           // назван в повествовании перед репликой: «Макс посмотрел на неё. — Привет»
        for (let k = i - 1; k >= 0 && !r; k--) {
          if (pcs[k].k !== 'n') continue;
          const hs = E.names(cvBare(pcs[k].text)); const ids = new Set(hs.map(x => x.c.id));
          if (ids.size === 1) r = { sp: hs[0].c.id, amb: 'hint' }; break;
        }
      }
      if (!r) r = paraGuess();
    }
    p.r = r;
  }
  /* куски → строки сценария */
  const em = [];
  for (const p of pcs) {
    if (p.k === 'a') {
      if (opts.keepAttr) {
        let tx = p.text.replace(/[,;]((?:[-])*)$/, '.$1');
        tx = tx.replace(/^((?:[-]|[*_({\[«"“„\s])*)(\p{Ll})/u, (m, a, b) => a + b.toUpperCase());
        em.push({ sp: '', text: tx });
      } else {                                                            // слова автора не сохраняем, указания из них достаются предыдущей реплике
        const mk = (p.text.match(CV_MK_RE) || []).join('');
        if (mk) { if (em.length) em[em.length - 1].text += mk; else em.push({ sp: '', text: mk, only: true }); }
      }
    } else if (p.k === 'n') em.push({ sp: '', text: p.text });
    else {
      const prev = em[em.length - 1];
      const bt = cvBare(prev ? prev.text : '');
      if (prev && prev.sp && prev.sp === p.r.sp && !prev.only && (/[,;:—–-]$/.test(bt) || /^\p{Ll}/u.test(cvBare(p.text).replace(/^[*_({\[«"“„\s]+/, '')))) {
        // «Привет, — сказал он. — Как дела?» → «Привет. Как дела?»; «Я думаю, — сказал он, — что так» → «Я думаю, что так»
        if (/,$/.test(bt) && /^\p{Lu}/u.test(cvBare(p.text))) prev.text = prev.text.replace(/,((?:[-])*)$/, '.$1');
        prev.text += ' ' + p.text; prev.amb = prev.amb || p.r.amb;
      } else em.push({ sp: p.r.sp, text: p.text, amb: p.r.amb });
    }
  }
  for (const r of em) {
    const tx = r.sp ? r.text.replace(/[,;:]((?:[-])*)$/, '.$1') : r.text;
    E.push(r.sp, tx, r.amb);
  }
}

/** Что изменится при переходе с прежнего разбора на умный: { files, rows, same }. Считается по рукописям всех глав. */
function cvCompare() {
  let files = 0, rows = 0, total = 0;
  for (const { n, f } of prChapters()) {
    if (!String(f.text || '').trim()) continue;
    const key = o => convertText(f.text, prCast(n, f), Object.assign(prOpts(), { smart: o })).filter(r => r.cmd === undefined).map(r => (r.sp || '') + '|' + r.text);
    let a, b; try { a = key(false); b = key(true); } catch (e) { continue; }
    total += a.length;
    const pool = new Map(); a.forEach(x => pool.set(x, (pool.get(x) || 0) + 1));
    let diff = 0; for (const x of b) { const k = pool.get(x) || 0; if (k > 0) pool.set(x, k - 1); else diff++; }
    if (diff || a.length !== b.length) { files++; rows += Math.max(diff, Math.abs(a.length - b.length)); }
  }
  return { files, rows, total };
}
/** Умный разбор включён у проекта? */
function cvSmartOn() { return !!(typeof P === 'object' && P && P.conv && P.conv.smart); }
/** Настройки разбиения на предложения (из настроек автора): { min, ellipsis, abbr:Set }. */
function cvSplitCfg() {
  const o = (typeof S === 'object' && S.prose) || {};
  const abbr = new Set(String(o.splitAbbr || '').toLowerCase().split(/[\s,;]+/).map(x => x.replace(/\./g, '')).filter(Boolean));
  return { min: Math.max(0, Math.min(10, parseInt(o.splitMin, 10) || 0)), ellipsis: o.splitEllipsis !== false, abbr };
}
/** Быстрая правка говорящего в рукописи: ((@Имя)) в начале строки (пунктуация автора не меняется). */
function cvSetWhoLine(line, c) {
  const nm = (c.name || c.tag || '').replace(/[()]/g, '');
  const tag = '((@' + nm + '))';
  const dirs = [...String(line).matchAll(/\(\(@[^()]*\)\)\s*/g)];
  if (dirs.length) return line.replace(/\(\(@[^()]*\)\)/, tag).replace(/(\(\(@[^()]*\)\))(?!\s)/, '$1 ');
  return tag + ' ' + line.replace(/^\s+/, '');
}
/** Склеить реплику с предыдущей: в рукопись ставится метка «здесь не делить» после конца предыдущего предложения. */
function cvJoinInLine(line, prevText) {
  const tail = cvBare(prevText).replace(/\{\/?[a-z]+(?:=[^{}]*)?\}/gi, '').replace(/[.!?…,;]+$/, '').trim().split(/\s+/).slice(-3).join(' ');
  if (!tail) return null;
  const at = line.lastIndexOf(tail); if (at < 0) return null;
  let j = at + tail.length;
  const tm = /^[.!?…]+[»”"')\]]*/.exec(line.slice(j)); if (!tm) return null;
  j += tm[0].length;
  if (line[j] === NOSPLIT) return null;
  return line.slice(0, j) + NOSPLIT + line.slice(j);
}
