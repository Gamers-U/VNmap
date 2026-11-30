'use strict';
/* ====== Литературный анализ: ядро (1.7.33) ======
   Помощь при редактуре большого текста: частоты слов, повторяющиеся словосочетания, повторы рядом, одинаковые и похожие предложения,
   длина предложений и реплик, доля диалогов и повествования, словарь и речь персонажей, знаки препинания, конструкции и свои правила.
   Всё считается без нейросети, по тексту реплик проекта (rtCollect из replicas.js). Это данные, а не оценка: повтор может быть приёмом,
   поэтому программа ничего не помечает «ошибкой», а решение оставляет автору. Окно: litui.js.
   Хранение: `P.lit = { excl: [{ k, v, l }], rules: [{ id, name, kind, pat, max, on }] }` или null (общее для команды: что исключено из анализа
   и какие свои правила поиска заданы). Личные настройки (сколько повторов считать, окно соседства) лежат в `S.lit`. В игру ничего не попадает. */

const LIT_STOP_RU = new Set('и в во не что он на я с со как а то все всё она так его но да ты к у же вы за бы по только её ее мне было вот от меня ещё еще нет о из ему когда ли если уже или ни быть был него до вас там себя они тут есть для мы тебя их чем была сам без раз тоже себе под будет ж кто этот того этого какой ним этом один мой тем чтобы нее при об тот через эти нас про всего них какая эту эта это этой том такой им между мне ей нам вам им ими нём ней'.split(' '));
const LIT_STOP_EN = new Set('the a an and or but of to in on at for with from by as is was are were be been it its i you he she we they me him her us them my your his our their this that these those not no do did does have has had will would can could if so than then there here what who which when where how'.split(' '));
const LIT_MAX_EXCL = 500, LIT_MAX_RULES = 60, LIT_OCC = 60;
const LIT_DEFAULTS = { stop: true, merge: true, min: 3, minLen: 3, win: 25, sl: 35, pl: 120, sim: 70, sentMin: 3 };
const LIT_RULE_KINDS = ['word', 'phrase', 'pattern', 'regex'];

/* ---------- настройки и хранение ---------- */
function litCfg() {
  const o = Object.assign({}, LIT_DEFAULTS, (typeof S === 'object' && S.lit) || {});
  const num = (k, lo, hi) => { o[k] = Math.max(lo, Math.min(hi, Math.round(+o[k]) || LIT_DEFAULTS[k])); };
  num('min', 2, 100); num('minLen', 2, 12); num('win', 3, 200); num('sl', 8, 200); num('pl', 20, 600); num('sim', 40, 100); num('sentMin', 2, 30);
  o.stop = !!o.stop; o.merge = !!o.merge;
  return o;
}
function litSetCfg(patch) { S.lit = Object.assign({}, S.lit || {}, patch); saveSettings(); }
const litClip = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
/** Приводит P.lit к допустимому виду; пустое хранится как null. */
function litNormalize(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const seen = new Set(), excl = [];
  for (const x of (Array.isArray(v.excl) ? v.excl : []).slice(0, LIT_MAX_EXCL * 2)) {
    if (!x || typeof x !== 'object' || !['w', 'p', 'c', 's'].includes(x.k) || typeof x.v !== 'string' || !x.v) continue;
    const key = x.k + ':' + x.v; if (seen.has(key)) continue; seen.add(key);
    excl.push({ k: x.k, v: x.v.slice(0, 200), l: litClip(x.l, 120) || x.v.slice(0, 120) });
    if (excl.length >= LIT_MAX_EXCL) break;
  }
  const ids = new Set(), rules = [];
  for (const r of (Array.isArray(v.rules) ? v.rules : []).slice(0, LIT_MAX_RULES * 2)) {
    if (!r || typeof r !== 'object' || !LIT_RULE_KINDS.includes(r.kind) || typeof r.pat !== 'string' || !r.pat.trim()) continue;
    let id = litClip(r.id, 40); if (!/^lr_[\w]+$/.test(id) || ids.has(id)) id = uid('lr'); ids.add(id);
    const max = +r.max > 0 ? Math.min(100000, +r.max) : 0;
    rules.push({ id, name: litClip(r.name, 80).trim() || litClip(r.pat, 40), kind: r.kind, pat: r.pat.slice(0, 300), max, on: r.on !== false });
    if (rules.length >= LIT_MAX_RULES) break;
  }
  return excl.length || rules.length ? { excl, rules } : null;
}
const litExclSet = k => new Set(((P.lit && P.lit.excl) || []).filter(x => x.k === k).map(x => x.v));
function litExclude(k, v, label) {
  const cur = litNormalize(P.lit) || { excl: [], rules: [] };
  if (cur.excl.some(x => x.k === k && x.v === v) || cur.excl.length >= LIT_MAX_EXCL) return false;
  cur.excl.push({ k, v, l: label || v }); P.lit = litNormalize(cur); commit(true); return true;
}
function litRestore(k, v) {
  const cur = litNormalize(P.lit); if (!cur) return;
  cur.excl = cur.excl.filter(x => !(x.k === k && x.v === v)); P.lit = litNormalize(cur); commit(true);
}

/* ---------- слова ---------- */
const LIT_WORD = /[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu;
const LIT_END_RU = 'ировать,ившись,ывшись,иями,ями,ами,ией,ого,его,ому,ему,ыми,ими,ешь,ишь,ая,яя,ое,ее,ые,ие,ий,ый,ой,ом,ем,ах,ях,ов,ев,ей,ию,ью,ия,ья,ую,юю,ам,ям,ою,ею,ет,ут,ют,ат,ят,ит,ть,ти,ла,ли,ло,ся,сь,а,я,ы,и,о,е,у,ю,ь'.split(',').sort((a, b) => b.length - a.length);
const LIT_END_EN = ['ing', 'ed', 'es', 'ly', 's'];
const litNorm = w => String(w).toLowerCase().replace(/ё/g, 'е');
/** Грубая основа слова: «тень, тени, тенью» → «тен». Нужна только затем, чтобы собрать формы слова вместе; на экране показывается настоящее слово. */
function litStem(w) {
  if (w.length < 4) return w;
  const ru = /[а-я]/.test(w), ends = ru ? LIT_END_RU : LIT_END_EN;
  let s = w;
  for (let pass = 0; pass < 3; pass++) {
    const e = ends.find(x => s.length - x.length >= 3 && s.endsWith(x) && (s.length > 4 || x.length === 1)); if (!e) break;
    s = s.slice(0, -e.length);
  }
  return s;
}
const LIT_STOP_STEM = new Set([...LIT_STOP_RU, ...LIT_STOP_EN].filter(w => w.length >= 5).map(litStem));
const litIsStop = w => LIT_STOP_RU.has(w) || LIT_STOP_EN.has(w);
const litIsStopKey = k => litIsStop(k) || LIT_STOP_STEM.has(k);
/** Слова из имён героев: чтобы имена не считались «повторами». */
function litNameStems() {
  const out = new Set();
  for (const c of P.characters) for (const x of [c.name, c.tag, c.full]) for (const m of String(x || '').match(LIT_WORD) || []) { const w = litNorm(m); if (w.length >= 3) { out.add(w); out.add(litStem(w)); } }
  return out;
}

/* ---------- сбор текста по области ---------- */
/** scope: { mode: 'all'|'branch'|'nodes', branch, nodes: [id], who: ''|тег|'*narr', kind: 'all'|'nar'|'say', lang: ''|id языка } */
const litScopeKey = sc => [sc.mode, sc.branch || '', (sc.nodes || []).join(','), sc.who || '', sc.kind || 'all', sc.lang || ''].join('|');
function litSplitSents(text) {
  const out = []; let from = 0;
  const re = /[.!?…]+["»”')\]]*(?=\s)|\n+/gu; let m;
  while ((m = re.exec(text))) { const end = m.index + m[0].length; if (text.slice(from, end).trim()) out.push([from, end]); from = end; }
  if (text.slice(from).trim()) out.push([from, text.length]);
  return out;
}
let LIT_CACHE = null;
/** Все реплики области, разобранные на слова и предложения. Хранится до следующего изменения проекта; выбор героя и вида текста (who, kind) сюда не входит. */
function litPrep(sc) {
  const key = [sc.mode, sc.branch || '', (sc.nodes || []).join(','), sc.lang || ''].join('|') + '|' + DATA_VER;
  if (LIT_CACHE && LIT_CACHE.key === key) return LIT_CACHE.val;
  let rows = rtCollect().filter(r => r.sub === 'line' || r.sub === 'caption' || r.sub === 'with' || r.sub === 'choice');
  let allow = null;
  if (sc.mode === 'branch') { const b = brBranches().find(x => x.id === sc.branch); allow = new Set(b ? b.nodes.map(n => n.id) : []); }
  else if (sc.mode === 'nodes') allow = new Set(sc.nodes || []);
  if (allow) rows = rows.filter(r => allow.has(r.n.id));
  let tr = null;
  if (sc.lang) { const U = tlUnits(), at = new Map(); for (const u of U.list) if (u.fileId != null && u.line != null) at.set(u.fileId + ':' + u.line, u.key); tr = { at, recs: tlRecs(sc.lang) }; }
  const lines = [], names = litNameStems(); let words = 0;
  for (const r of rows) {
    let plain = r.plain;
    if (tr) { const k = tr.at.get(r.f.id + ':' + r.li), rc = k ? tr.recs[k] : null; if (!rc || !rc.t || !rc.t.trim()) continue; plain = rc.t; }
    const clean = anPlain(plain), mask = clean.replace(/\[[^\[\]]*\]/g, m => ' '.repeat(m.length));
    const L = { n: r.n, f: r.f, li: r.li, lead: r.lead, who: r.who || '', kind: r.sub === 'choice' ? 'cho' : r.who ? 'say' : 'nar', text: clean, w: [], s: [], o: [], e: [], st: [], sents: [], nid: r.n.id };
    let m; LIT_WORD.lastIndex = 0;
    while ((m = LIT_WORD.exec(mask))) { const w = litNorm(m[0]); L.w.push(w); L.s.push(litStem(w)); L.o.push(m.index); L.e.push(m.index + m[0].length); L.st.push(litIsStop(w) ? 1 : (names.has(w) || names.has(litStem(w))) ? 2 : 0); }
    if (!L.w.length) continue;
    let ti = 0;
    for (const [a, b] of litSplitSents(clean)) { const from = ti; while (ti < L.o.length && L.o[ti] < b) ti++; if (ti > from) L.sents.push([from, ti]); }
    words += L.w.length; lines.push(L);
  }
  const val = { lines, words, key };
  LIT_CACHE = { key, val };
  return val;
}
/** Подходит ли реплика под выбор персонажа и вида текста. */
function litKeep(L, sc) {
  if (sc.who === '*narr') return L.kind === 'nar';
  if (sc.who) return L.who === sc.who;
  if (sc.kind === 'nar') return L.kind === 'nar';
  if (sc.kind === 'say') return L.kind === 'say';
  return true;
}
const litView = (P0, sc) => { const lines = P0.lines.filter(L => litKeep(L, sc)); return { lines, words: lines.reduce((a, L) => a + L.w.length, 0) }; };
const litPer = (n, words) => words ? Math.round(n * 10000 / words) / 10 : 0;

/** Слово так, как оно написано в тексте (строчными): на экране нужна «ёлка», а не «елка». */
const litDisp = (L, i) => L.text.slice(L.o[i], L.e[i]).toLowerCase();
/** Выдержка вокруг места: { text, from, to } — текст с подсветкой [from, to). */
function litSnip(L, a, b, pad) {
  pad = pad || 70;
  let s = Math.max(0, a - pad), e = Math.min(L.text.length, b + pad);
  if (s > 0) { const sp = L.text.indexOf(' ', s); if (sp >= 0 && sp < a) s = sp + 1; }
  if (e < L.text.length) { const sp = L.text.lastIndexOf(' ', e); if (sp > b) e = sp; }
  return { pre: (s > 0 ? '…' : '') + L.text.slice(s, a), hit: L.text.slice(a, b), post: L.text.slice(b, e) + (e < L.text.length ? '…' : '') };
}
const litOcc = (L, a, b) => ({ L, nid: L.nid, fid: L.f.id, li: L.li, lead: L.lead, who: L.who, block: rtBlockName(L.n, L.f), line: L.li + L.lead + 1, snip: litSnip(L, a, b) });

/* ---------- частоты слов ---------- */
/** Исключённое слово хранится по основе, поэтому прячутся все его формы. */
function litWords(sc, cfg) {
  const V = litView(litPrep(sc), sc), ex = litExclSet('w'), map = new Map(); let hidden = 0, total = 0;
  for (const L of V.lines) for (let i = 0; i < L.w.length; i++) {
    const w = L.w[i]; if (w.length < cfg.minLen) continue; if (cfg.stop && L.st[i]) continue;
    if (ex.has(L.s[i])) { hidden++; continue; }
    const key = cfg.merge ? L.s[i] : w;
    total++;
    let g = map.get(key); if (!g) { g = { key, stem: L.s[i], n: 0, forms: new Map(), nodes: new Set() }; map.set(key, g); }
    const dw = litDisp(L, i); g.n++; g.forms.set(dw, (g.forms.get(dw) || 0) + 1); g.nodes.add(L.nid);
  }
  const rows = [...map.values()].filter(g => g.n >= cfg.min).map(g => {
    const forms = [...g.forms].sort((a, b) => b[1] - a[1]);
    return { key: g.key, stem: g.stem, label: forms[0][0], n: g.n, per: litPer(g.n, V.words), blocks: g.nodes.size, forms };
  }).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  return { rows, words: V.words, uniq: map.size, hidden, total };
}
/** Места, где встречается слово (key — основа или слово, как в строке таблицы). */
function litWordOcc(sc, cfg, key, limit) {
  const V = litView(litPrep(sc), sc), out = []; let n = 0;
  for (const L of V.lines) for (let i = 0; i < L.w.length; i++) {
    if ((cfg.merge ? L.s[i] : L.w[i]) !== key) continue;
    if (cfg.stop && L.st[i]) continue;
    n++; if (out.length < (limit || LIT_OCC)) out.push(litOcc(L, L.o[i], L.e[i]));
  }
  return { occ: out, n };
}

/* ---------- словосочетания ---------- */
/** Часто повторяющиеся цепочки из 2–6 слов внутри одного предложения. Слова сравниваются по основе (формы слова считаются одним словом).
    Короткая цепочка, которая везде входит в более длинную, отдельно не показывается. */
const LIT_PH_MAX = 8;
function litPhrases(sc, cfg) {
  const V = litView(litPrep(sc), sc), ex = litExclSet('p'), exw = litExclSet('w'), SS = [];
  for (const L of V.lines) for (const [a, b] of L.sents) if (b - a >= 2) SS.push({ L, a, b, ks: L.s.slice(a, b) });
  const levels = [null, null]; let prevSet = null;
  for (let n = 2; n <= LIT_PH_MAX; n++) {
    const cnt = new Map();
    for (const { ks } of SS) for (let i = 0; i + n <= ks.length; i++) {
      if (prevSet && (!prevSet.has(ks.slice(i, i + n - 1).join(' ')) || !prevSet.has(ks.slice(i + 1, i + n).join(' ')))) continue;
      const k = ks.slice(i, i + n).join(' '); cnt.set(k, (cnt.get(k) || 0) + 1);
    }
    const fr = new Map([...cnt].filter(([, c]) => c >= cfg.min)); levels[n] = fr;
    if (!fr.size) break; prevSet = new Set(fr.keys());
  }
  const ext = new Map();                                                // самое большое число повторов у более длинной цепочки, в которую входит эта
  for (let n = 3; n < levels.length; n++) if (levels[n]) for (const [k, c] of levels[n]) {
    const sp = k.split(' '), pre = sp.slice(0, -1).join(' '), suf = sp.slice(1).join(' ');
    if ((ext.get(pre) || 0) < c) ext.set(pre, c); if ((ext.get(suf) || 0) < c) ext.set(suf, c);
  }
  const cand = [];
  for (let n = 2; n < levels.length; n++) if (levels[n]) for (const [k, c] of levels[n]) {
    if ((ext.get(k) || 0) >= c) continue;
    cand.push({ key: k, n: c, len: n });
  }
  /* повторяется целая длинная фраза: её куски предельной длины склеиваются в одну цепочку */
  const top = levels.length - 1 === LIT_PH_MAX && levels[LIT_PH_MAX] ? LIT_PH_MAX : 0;
  if (top) {
    const longs = cand.filter(r => r.len === top), byPre = new Map(), hasPrev = new Set();
    for (const r of longs) { const w = r.key.split(' '); const pre = w.slice(0, -1).join(' '); (byPre.get(pre) || byPre.set(pre, []).get(pre)).push(r); }
    for (const r of longs) { const w = r.key.split(' '), suf = w.slice(1).join(' '); void suf; for (const q of byPre.get(w.slice(1).join(' ')) || []) if (q.n === r.n) hasPrev.add(q.key); }
    const drop = new Set(longs.map(r => r.key));
    for (const r of longs) {
      if (hasPrev.has(r.key)) continue;
      let w = r.key.split(' '), cur = r, guard = 0;
      for (; guard < 60; guard++) { const nx = (byPre.get(w.slice(-(top - 1)).join(' ')) || []).find(q => q.n === cur.n && q.key !== cur.key); if (!nx) break; w = w.concat(nx.key.split(' ').slice(-1)); cur = nx; }
      cand.push({ key: w.join(' '), n: r.n, len: w.length });
    }
    for (let i = cand.length - 1; i >= 0; i--) if (cand[i].len === top && drop.has(cand[i].key)) cand.splice(i, 1);
  }
  const rows = cand.filter(r => {
    const sp = r.key.split(' ');
    if (cfg.stop && sp.every(litIsStopKey)) return false;
    return !ex.has(r.key) && !sp.some(x => exw.has(x));
  });
  rows.sort((a, b) => b.n - a.n || b.len - a.len);
  const topRows = rows.slice(0, 600), need = new Map(topRows.map(r => [r.key, r])), forms = new Map(), lens = [...new Set(topRows.map(r => r.len))];
  for (const { L, a, ks } of SS) for (let i = 0; i < ks.length; i++) for (const n of lens) {
    if (i + n > ks.length) continue;
    const k = ks.slice(i, i + n).join(' '), r = need.get(k); if (!r) continue;
    let m = forms.get(k); if (!m) forms.set(k, m = new Map());
    const f = L.text.slice(L.o[a + i], L.e[a + i + n - 1]).toLowerCase().replace(/\s+/g, ' '); m.set(f, (m.get(f) || 0) + 1);
    (r.nodes || (r.nodes = new Set())).add(L.nid);
  }
  for (const r of topRows) { const m = forms.get(r.key); r.label = m ? [...m].sort((a, b) => b[1] - a[1])[0][0] : r.key; r.blocks = r.nodes ? r.nodes.size : 0; r.per = litPer(r.n, V.words); delete r.nodes; }
  topRows.sort((a, b) => b.n - a.n || b.len - a.len || a.label.localeCompare(b.label));
  return { rows: topRows, words: V.words, total: rows.length };
}
function litPhraseOcc(sc, cfg, key, limit) {
  const V = litView(litPrep(sc), sc), sp = key.split(' '), n = sp.length, out = []; let cnt = 0;
  for (const L of V.lines) for (const [a, b] of L.sents) for (let i = a; i + n <= b; i++) {
    let ok = true; for (let j = 0; j < n && ok; j++) ok = L.s[i + j] === sp[j];
    if (!ok) continue; cnt++; if (out.length < (limit || LIT_OCC)) out.push(litOcc(L, L.o[i], L.e[i + n - 1]));
  }
  return { occ: out, n: cnt };
}

/* ---------- повторы рядом ---------- */
function litClose(sc, cfg) {
  const V = litView(litPrep(sc), sc), ex = litExclSet('w'), res = new Map();
  const byFile = new Map(); for (const L of V.lines) { let a = byFile.get(L.f.id); if (!a) byFile.set(L.f.id, a = []); a.push(L); }
  for (const arr of byFile.values()) {
    const last = new Map(); let pos = 0;
    for (const L of arr) for (let i = 0; i < L.w.length; i++, pos++) {
      const w = L.w[i]; if (w.length < Math.max(4, cfg.minLen) || L.st[i]) continue;
      const key = L.s[i]; if (ex.has(key)) continue;
      const p = last.get(key);
      if (p && pos - p.pos <= cfg.win) {
        let g = res.get(key); if (!g) res.set(key, g = { key, n: 0, min: 1e9, forms: new Map(), pairs: [] });
        const dw = litDisp(L, i); g.n++; g.min = Math.min(g.min, pos - p.pos); g.forms.set(dw, (g.forms.get(dw) || 0) + 1);
        if (g.pairs.length < LIT_OCC) g.pairs.push({ a: litOcc(p.L, p.L.o[p.i], p.L.e[p.i]), b: litOcc(L, L.o[i], L.e[i]), d: pos - p.pos });
      }
      last.set(key, { pos, L, i });
    }
  }
  const rows = [...res.values()].map(g => ({ key: g.key, label: [...g.forms].sort((a, b) => b[1] - a[1])[0][0], n: g.n, min: g.min, pairs: g.pairs })).sort((a, b) => b.n - a.n || a.min - b.min);
  return { rows: rows.slice(0, 500), words: V.words };
}

/* ---------- одинаковые и похожие предложения ---------- */
function litSentences(sc, cfg) {
  const V = litView(litPrep(sc), sc), ex = litExclSet('s'), all = [];
  for (const L of V.lines) for (const [a, b] of L.sents) {
    const toks = []; for (let i = a; i < b; i++) toks.push(L.s[i]);
    const n = b - a; if (n < cfg.sentMin) continue;
    all.push({ L, a, b, n, key: L.w.slice(a, b).join(' '), toks, set: new Set(toks.filter((x, k) => !L.st[a + k])) });
  }
  const exact = new Map();
  for (const s of all) { let g = exact.get(s.key); if (!g) exact.set(s.key, g = []); g.push(s); }
  const same = [...exact].filter(([k, g]) => g.length >= 2 && !ex.has(k)).map(([k, g]) => ({ key: k, n: g.length, label: g[0].L.text.slice(g[0].L.o[g[0].a], g[0].L.e[g[0].b - 1]), items: g.slice(0, LIT_OCC).map(s => litOcc(s.L, s.L.o[s.a], s.L.e[s.b - 1])) })).sort((a, b) => b.n - a.n || b.label.length - a.label.length);
  // похожие: общие основы слов, без служебных; кандидаты находятся через список «слово → предложения»
  const uniq = []; const seen = new Set(); for (const s of all) { if (seen.has(s.key)) continue; seen.add(s.key); if (s.set.size >= 4) uniq.push(s); }
  const idx = new Map(), parent = uniq.map((_, i) => i), th = cfg.sim / 100; let checks = 0;
  const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const linkMax = new Map();
  for (let i = 0; i < uniq.length && checks < 3000000; i++) {
    const cand = new Map();
    for (const w of uniq[i].set) { const l = idx.get(w); if (l) for (const j of l) cand.set(j, (cand.get(j) || 0) + 1); }
    for (const [j, sh] of cand) {
      if (sh < 3) continue; checks++;
      const A = uniq[i].set, B = uniq[j].set, sim = sh / (A.size + B.size - sh);
      if (sim >= th) { parent[find(i)] = find(j); linkMax.set(i + ':' + j, sim); }
    }
    for (const w of uniq[i].set) { let l = idx.get(w); if (!l) idx.set(w, l = []); if (l.length < 250) l.push(i); }
  }
  const groups = new Map(); uniq.forEach((s, i) => { const r = find(i); let g = groups.get(r); if (!g) groups.set(r, g = []); g.push(s); });
  const like = [...groups.values()].filter(g => g.length >= 2).map(g => {
    const key = g.map(s => s.key).sort()[0];
    return { key, n: g.length, label: g[0].L.text.slice(g[0].L.o[g[0].a], g[0].L.e[g[0].b - 1]), items: g.slice(0, LIT_OCC).map(s => litOcc(s.L, s.L.o[s.a], s.L.e[s.b - 1])) };
  }).filter(g => !ex.has(g.key)).sort((a, b) => b.n - a.n);
  return { same: same.slice(0, 400), like: like.slice(0, 400), sentences: all.length };
}

/* ---------- длина ---------- */
const LIT_BUCKETS = [[1, 3], [4, 7], [8, 12], [13, 20], [21, 30], [31, 45], [46, 9999]];
function litLength(sc, cfg) {
  const V = litView(litPrep(sc), sc), sl = [], lines = [], runs = [];
  for (const L of V.lines) {
    lines.push({ L, n: L.w.length });
    for (const [a, b] of L.sents) sl.push({ L, a, b, n: b - a });
  }
  const lens = sl.map(s => s.n).sort((a, b) => a - b), q = p => lens.length ? lens[Math.min(lens.length - 1, Math.floor(lens.length * p))] : 0;
  const hist = LIT_BUCKETS.map(([lo, hi]) => ({ lo, hi, n: 0 })); for (const x of lens) { const h = hist.find(z => x >= z.lo && x <= z.hi); if (h) h.n++; }
  // подряд идущие очень короткие предложения (в пределах файла)
  let cur = [];
  const flush = () => { if (cur.length >= 4) runs.push(cur); cur = []; };
  let fid = null;
  for (const s of sl) { if (s.L.f.id !== fid) { flush(); fid = s.L.f.id; } if (s.n <= 3) cur.push(s); else flush(); }
  flush();
  const occ = s => litOcc(s.L, s.L.o[s.a], s.L.e[s.b - 1]);
  const lineLens = lines.map(x => x.n).sort((a, b) => a - b);
  return {
    sents: sl.length, avg: lens.length ? Math.round(lens.reduce((a, b) => a + b, 0) / lens.length * 10) / 10 : 0, med: q(0.5), p90: q(0.9), max: lens.length ? lens[lens.length - 1] : 0, hist,
    lines: lines.length, lavg: lineLens.length ? Math.round(lineLens.reduce((a, b) => a + b, 0) / lineLens.length * 10) / 10 : 0, lmed: lineLens.length ? lineLens[Math.floor(lineLens.length / 2)] : 0,
    longS: sl.filter(s => s.n >= cfg.sl).sort((a, b) => b.n - a.n).slice(0, 40).map(s => Object.assign(occ(s), { words: s.n })),
    longL: lines.filter(x => x.n >= cfg.pl).sort((a, b) => b.n - a.n).slice(0, 40).map(x => Object.assign(litOcc(x.L, 0, Math.min(x.L.text.length, 140)), { words: x.n })),
    runs: runs.sort((a, b) => b.length - a.length).slice(0, 40).map(r => ({ n: r.length, first: occ(r[0]), text: r.map(s => s.L.text.slice(s.L.o[s.a], s.L.e[s.b - 1])).join(' ') })),
    longSn: sl.filter(s => s.n >= cfg.sl).length, longLn: lines.filter(x => x.n >= cfg.pl).length, runsN: runs.length,
  };
}

/* ---------- диалоги и повествование ---------- */
function litBalance(sc) {
  const P0 = litPrep(sc), tot = { nar: 0, say: 0, cho: 0 }, byNode = new Map();
  for (const L of P0.lines) {
    tot[L.kind] += L.w.length;
    let g = byNode.get(L.nid); if (!g) byNode.set(L.nid, g = { n: L.n, nar: 0, say: 0, cho: 0, lines: 0 });
    g[L.kind] += L.w.length; g.lines++;
  }
  const order = new Map(P.nodes.map((n, i) => [n.id, i]));
  const rows = [...byNode.values()].sort((a, b) => order.get(a.n.id) - order.get(b.n.id));
  const brs = brBranches().map(b => {
    const ids = new Set(b.nodes.map(n => n.id)); const r = { id: b.id, title: b.title, nar: 0, say: 0, cho: 0 };
    for (const g of rows) if (ids.has(g.n.id)) { r.nar += g.nar; r.say += g.say; r.cho += g.cho; }
    return r;
  }).filter(r => r.nar + r.say + r.cho);
  const who = new Map();
  for (const L of P0.lines) if (L.kind === 'say') { let g = who.get(L.who); if (!g) who.set(L.who, g = { who: L.who, words: 0, lines: 0 }); g.words += L.w.length; g.lines++; }
  return { tot, rows, brs, who: [...who.values()].sort((a, b) => b.words - a.words).slice(0, 20) };
}

/* ---------- персонажи ---------- */
function litChars(sc, cfg) {
  const P0 = litPrep(Object.assign({}, sc, { who: '', kind: 'all' })), groups = new Map(), gl = new Map();      // gl: слово → сколько раз у кого
  for (const L of P0.lines) {
    if (L.kind === 'cho') continue;
    const k = L.who || '*narr'; let g = groups.get(k);
    if (!g) groups.set(k, g = { who: k, name: k === '*narr' ? '' : rtWhoName(k), lines: 0, words: 0, sents: 0, sw: 0, q: 0, ex: 0, ell: 0, dash: 0, st: new Map(), nodes: new Set() });
    g.lines++; g.words += L.w.length; g.sents += L.sents.length; g.nodes.add(L.nid);
    g.q += (L.text.match(/\?/g) || []).length; g.ex += (L.text.match(/!/g) || []).length; g.ell += (L.text.match(/…|\.{3}/g) || []).length; g.dash += (L.text.match(/—|–| - /g) || []).length;
    for (let i = 0; i < L.w.length; i++) { if (L.st[i]) continue; const s = L.s[i]; if (L.w[i].length < 3) continue; g.st.set(s, (g.st.get(s) || 0) + 1); gl.set(s, (gl.get(s) || 0) + 1); }
  }
  const totNon = [...gl.values()].reduce((a, b) => a + b, 0), lab = new Map();
  for (const L of P0.lines) for (let i = 0; i < L.w.length; i++) if (!L.st[i] && !lab.has(L.s[i])) lab.set(L.s[i], litDisp(L, i));
  const rows = [...groups.values()].map(g => {
    const own = [...g.st.values()].reduce((a, b) => a + b, 0);
    const top = [...g.st].sort((a, b) => b[1] - a[1]).filter((z, i, arr) => z[1] >= 2 || arr[0][1] < 2).slice(0, 12).map(([k, n]) => ({ key: k, label: lab.get(k) || k, n }));
    const dist = [...g.st].filter(([k, n]) => n >= 3).map(([k, n]) => {          // чем больше слово «его», тем выше: сглаженное отношение долей
      const pe = n / Math.max(own, 1), po = (gl.get(k) - n + 0.5) / Math.max(totNon - own, 1); return { key: k, label: lab.get(k) || k, n, score: Math.log(pe / po) };
    }).filter(x => x.score > 0.7).sort((a, b) => b.score - a.score).slice(0, 12);
    const only = [...g.st].filter(([k, n]) => n >= 3 && gl.get(k) === n).length;
    return { who: g.who, name: g.name, lines: g.lines, words: g.words, uniq: g.st.size, div: g.words ? Math.round(g.st.size * 1000 / Math.max(own, 1)) / 10 : 0, avgS: g.sents ? Math.round(g.words / g.sents * 10) / 10 : 0, avgL: g.lines ? Math.round(g.words / g.lines * 10) / 10 : 0, q: litPer(g.q, g.words), ex: litPer(g.ex, g.words), ell: litPer(g.ell, g.words), dash: litPer(g.dash, g.words), top, dist, only, vec: g.st, own, blocks: g.nodes.size };
  }).sort((a, b) => b.words - a.words);
  return { rows };
}
/** Сходство словарей двух персонажей (косинус по частотам слов без служебных), 0–100. */
function litSimilar(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (const [k, n] of a.vec) { na += n * n; const m = b.vec.get(k); if (m) dot += n * m; }
  for (const n of b.vec.values()) nb += n * n;
  return na && nb ? Math.round(dot / Math.sqrt(na * nb) * 100) : 0;
}
function litWhoOcc(sc, cfg, who, key, limit) {
  const P0 = litPrep(Object.assign({}, sc, { who: '', kind: 'all' })), out = []; let n = 0;
  for (const L of P0.lines) { if ((L.who || '*narr') !== who || L.kind === 'cho') continue; for (let i = 0; i < L.w.length; i++) if (L.s[i] === key) { n++; if (out.length < (limit || LIT_OCC)) out.push(litOcc(L, L.o[i], L.e[i])); } }
  return { occ: out, n };
}

/* ---------- знаки препинания ---------- */
const LIT_PUNCT = [
  ['comma', ',', /,/g], ['dot', '.', /(?<!\.)\.(?!\.)/g], ['excl', '!', /!/g], ['quest', '?', /\?/g], ['ell1', '…', /…/g], ['ell3', '...', /\.{3}(?!\.)/g],
  ['qe', '?! / !?', /[?!][?!]+/g], ['dashm', '—', /—/g], ['dashn', '–', /–/g], ['dashh', ' - ', /(?<=\s)-(?=\s)/g], ['colon', ':', /:/g], ['semi', ';', /;/g],
  ['paren', '( )', /[()]/g], ['guil', '« »', /[«»]/g], ['quot', '" "', /"/g], ['low', '„ “ ”', /[„“”]/g], ['apos', "’ '", /['’]/g],
];
function litPunct(sc) {
  const V = litView(litPrep(sc), sc), rows = LIT_PUNCT.map(([id, label, re]) => ({ id, label, re, n: 0, lines: 0 })); let noEnd = 0;
  for (const L of V.lines) {
    for (const r of rows) { r.re.lastIndex = 0; const m = L.text.match(r.re); if (m) { r.n += m.length; r.lines++; } }
    if (!/[.!?…"»”)\]]\s*$/.test(L.text.trim())) noEnd++;
  }
  for (const r of rows) r.per = litPer(r.n, V.words);
  return { rows: rows.filter(r => r.n), words: V.words, lines: V.lines.length, noEnd, mixEll: [rows.find(r => r.id === 'ell1').n, rows.find(r => r.id === 'ell3').n] };
}
function litPunctOcc(sc, id, limit) {
  const V = litView(litPrep(sc), sc), def = LIT_PUNCT.find(x => x[0] === id), out = []; let n = 0; if (!def) return { occ: out, n };
  const re = new RegExp(def[2].source, 'gu');
  for (const L of V.lines) { let m; re.lastIndex = 0; while ((m = re.exec(L.text))) { n++; if (out.length < (limit || LIT_OCC)) out.push(litOcc(L, m.index, m.index + Math.max(1, m[0].length))); if (m[0].length === 0) re.lastIndex++; } }
  return { occ: out, n };
}

/* ---------- конструкции и свои правила ---------- */
const LIT_BEFORE = '(?<![\\p{L}\\p{N}])', LIT_AFTER = '(?![\\p{L}\\p{N}])';
const LIT_BUILTIN = [
  { id: 'b_ne_a', name: ['«не X, а Y»', 'not X, but Y'], pat: LIT_BEFORE + '(?:не|not)\\s+[^,.!?…;:—]{1,40}?,\\s*(?:а|но|but)' + LIT_AFTER, note: ['Противопоставление: «не страх, а усталость»', 'Contrast: "not fear, but fatigue"'] },
  { id: 'b_like', name: ['«будто», «словно», «как будто»', '"as if", "as though"'], pat: LIT_BEFORE + '(?:будто|словно|как\\s+будто|точно\\s+бы|as\\s+if|as\\s+though)' + LIT_AFTER, note: ['Сравнения', 'Similes'] },
  { id: 'b_seem', name: ['«казалось», «как бы»', '"seemed", "appeared to"'], pat: LIT_BEFORE + '(?:каза(?:лось|лся|лась|лись)|как\\s+бы|seemed|appeared\\s+to)' + LIT_AFTER, note: ['Неуверенное восприятие', 'Uncertain perception'] },
  { id: 'b_sudden', name: ['«вдруг», «внезапно», «неожиданно»', '"suddenly", "abruptly"'], pat: LIT_BEFORE + '(?:вдруг|внезапно|неожиданно|резко|suddenly|abruptly)' + LIT_AFTER, note: ['Резкие повороты', 'Sudden turns'] },
  { id: 'b_inten', name: ['«очень», «совсем», «просто»', '"very", "really", "just"'], pat: LIT_BEFORE + '(?:очень|совсем|просто|really|very|just)' + LIT_AFTER, note: ['Усилители и вводные слова', 'Intensifiers and fillers'] },
  { id: 'b_almost', name: ['«почти», «едва», «чуть», «слегка»', '"almost", "barely", "slightly"'], pat: LIT_BEFORE + '(?:почти|едва|чуть|слегка|almost|barely|slightly)' + LIT_AFTER, note: ['Смягчающие слова', 'Softening words'] },
  { id: 'b_feel', name: ['«чувство», «ощущение»', '"feeling of", "sense of"'], pat: LIT_BEFORE + '(?:чувств[оауеом]{1,2}|ощущени[еяюем]{1,2}|feeling\\s+of|sense\\s+of)' + LIT_AFTER, note: ['Чувства, названные существительным', 'Feelings named by a noun'] },
];
const litYo = s => s.replace(/[её]/g, '[её]');
const litEsc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Регулярное выражение правила или null, если оно неверное.
    word: слова через запятую; у слова подбираются окончания, а «=слово» ищет точно эту форму. phrase: слова подряд. pattern: «не * а *», где * — от 1 до 6 слов; запятые игнорируются.
    regex: своё регулярное выражение. */
function litRuleRe(r) {
  try {
    let src;
    if (r.kind === 'regex') src = r.pat;
    else if (r.kind === 'word') src = r.pat.split(/[,;\n]/).map(x => x.trim()).filter(Boolean).map(w => {
      if (w[0] === '=') return LIT_BEFORE + litYo(litEsc(w.slice(1).trim().toLowerCase())) + LIT_AFTER;
      w = w.toLowerCase(); const lt = /^\p{L}+$/u.test(w) && w.length >= 4, base = lt ? w.replace(/[аяыиеоуюэь]$/, '') : w;
      return LIT_BEFORE + litYo(litEsc(base)) + (lt ? '\\p{L}{0,3}' : '') + LIT_AFTER;
    }).join('|');
    else if (r.kind === 'phrase') src = LIT_BEFORE + r.pat.trim().split(/\s+/).map(x => litYo(litEsc(x))).join('\\s+') + LIT_AFTER;
    else src = LIT_BEFORE + r.pat.replace(/,/g, ' ').trim().split(/\s+/).filter(Boolean).map(tok => tok === '*' ? '\\p{L}+(?:[\\s,]+\\p{L}+){0,5}' : litYo(litEsc(tok))).join('[\\s,]+') + LIT_AFTER;
    if (!src) return null;
    return new RegExp(src, 'giu');
  } catch (e) { return null; }
}
function litRuleList() {
  const ex = litExclSet('c'), ru = S.lang === 'ru', out = [];
  for (const b of LIT_BUILTIN) if (!ex.has(b.id)) out.push({ id: b.id, name: b.name[ru ? 0 : 1], note: b.note[ru ? 0 : 1], builtin: true, re: new RegExp(b.pat, 'giu'), max: 0 });
  for (const r of ((P.lit && P.lit.rules) || [])) if (r.on !== false && !ex.has(r.id)) out.push({ id: r.id, name: r.name, note: r.pat, builtin: false, rule: r, re: litRuleRe(r), max: r.max, bad: !litRuleRe(r) });
  return out;
}
function litRules(sc) {
  const V = litView(litPrep(sc), sc), rules = litRuleList();
  const res = rules.map(r => ({ id: r.id, name: r.name, note: r.note, builtin: r.builtin, rule: r.rule || null, max: r.max, bad: !!r.bad, n: 0, nodes: new Map(), per: 0, re: r.re }));
  for (const L of V.lines) for (const r of res) {
    if (!r.re) continue; r.re.lastIndex = 0; let m, k = 0;
    while ((m = r.re.exec(L.text)) && k < 50) { r.n++; k++; r.nodes.set(L.nid, (r.nodes.get(L.nid) || 0) + 1); if (m[0].length === 0) r.re.lastIndex++; }
  }
  for (const r of res) { r.per = litPer(r.n, V.words); r.blocks = r.nodes.size; r.over = r.max > 0 && r.per > r.max; r.top = [...r.nodes].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ id, n, title: (P.nodes.find(x => x.id === id) || {}).title || '' })); delete r.nodes; }
  return { rows: res, words: V.words };
}
function litRuleOcc(sc, id, limit) {
  const V = litView(litPrep(sc), sc), r = litRuleList().find(x => x.id === id), out = []; let n = 0;
  if (!r || !r.re) return { occ: out, n };
  const re = new RegExp(r.re.source, 'giu');
  for (const L of V.lines) { let m; re.lastIndex = 0; while ((m = re.exec(L.text))) { n++; if (out.length < (limit || LIT_OCC)) out.push(litOcc(L, m.index, m.index + Math.max(1, m[0].length))); if (m[0].length === 0) re.lastIndex++; } }
  return { occ: out, n };
}
