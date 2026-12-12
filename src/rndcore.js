'use strict';
/* ====== Проверка случайных событий (1.7.34): ядро ======
   Без окон. Берёт движок плеера и проходит новеллу, подставляя исходы случайных операций (renpy.random.*, random.*):
   · полный перебор — граф состояний: на каждом решении (выбор игрока или исход броска) идём по всем вариантам, одинаковые состояния склеиваем.
     Находит ловушки (из ситуации нельзя дойти до конца), зацикливания, ошибки сценария, концовки и блоки, до которых не добраться;
   · статистика — много прогонов с фиксированным seed: частоты исходов, концовок, блоков, длина прохождений;
   · воспроизведение — тот же путь ещё раз, с подставленными исходами и записью, что происходило.
   Главное правило: результат всегда подписан честно — полный перебор, ограниченный (с причинами) или статистика. */

const RNT_DEF = { mode: 'full', prof: '', choices: 'all', maxStates: 10000, runs: 1000, maxDepth: 500, arity: 20, samples: 8, seed: 0, stopErr: false, stopEnds: false, ignore: '' };
const RNT_LIM = { maxStates: [50, 200000], runs: [10, 200000], maxDepth: [10, 5000], arity: [2, 200], samples: [2, 50] };
const RNT_EDGE_EV = 20000, RNT_STEPS = 50000, RNT_TRACE_MAX = 4000;
const RNT_SUP = ['random', 'uniform', 'randint', 'randrange', 'choice', 'shuffle', 'sample'];     // что движок умеет подставлять
const RNT_BARE = ['randint', 'randrange', 'choice', 'shuffle', 'sample', 'uniform'];

function rntCfg() {
  if (!S.rnt || typeof S.rnt !== 'object') S.rnt = {};
  const c = S.rnt;
  for (const k in RNT_DEF) if (c[k] === undefined) c[k] = RNT_DEF[k];
  if (!c.seed) c.seed = 1 + Math.floor(Math.random() * 999999);
  for (const k in RNT_LIM) c[k] = Math.min(RNT_LIM[k][1], Math.max(RNT_LIM[k][0], Math.round(+c[k]) || RNT_DEF[k]));
  if (!['full', 'stat', 'manual'].includes(c.mode)) c.mode = 'full';
  c.ignore = typeof c.ignore === 'string' ? c.ignore.slice(0, 300) : '';
  if (!['all', 'first', 'last', 'rnd'].includes(c.choices)) c.choices = 'all';
  return c;
}

/* ---------- мелочи ---------- */
function rntMix(seed, i) { let h = (seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0; h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0; return (h ^ (h >>> 16)) >>> 0; }
/** Стабильная запись значения (ключи по порядку), чтобы одинаковые состояния получали одинаковый ключ. */
function rntSer(v, seen) {
  if (v === null || v === undefined) return 'n';
  const ty = typeof v;
  if (ty === 'number' || ty === 'boolean') return String(v);
  if (ty === 'string') return JSON.stringify(v);
  if (ty === 'function') return 'f';
  seen = seen || new Set();
  if (seen.has(v)) return '@';                     // объект, ссылающийся сам на себя
  seen.add(v);
  try {
    if (Array.isArray(v)) return '[' + v.map(x => rntSer(x, seen)).join(',') + ']';
    if (v instanceof Set) return 'S{' + [...v].map(x => rntSer(x, seen)).sort().join(',') + '}';
    if (v instanceof Map) return 'M{' + [...v].map(([k, x]) => rntSer(k, seen) + ':' + rntSer(x, seen)).sort().join(',') + '}';
    if (v instanceof PlObj) return 'O' + v.cls.pl.name + rntSer(v.d, seen);
    return '{' + Object.keys(v).sort().map(k => k + ':' + rntSer(v[k], seen)).join(',') + '}';
  } finally { seen.delete(v); }
}
const rntPersSnap = g => plClone(g.persistent);
function rntPersPut(g, s) {
  for (const k of Object.keys(g.persistent)) delete g.persistent[k];
  const c = plClone(s); for (const k of Object.keys(c)) g.persistent[k] = c[k];
}
const rntSiteKey = site => (site.file || '') + ':' + (site.line || 0) + ':' + site.kind;
const rntNum = x => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : String(+x.toFixed(3)));
/** Как показать исход автору. */
function rntValText(site, v) {
  const k = site.kind, I = site.info || {};
  if (site.cont) {
    if (k === 'shuffle' || k === 'sample') return t('rnt.v.mix');
    return k === 'uniform' ? rntNum(I.lo + (I.hi - I.lo) * v) : v.toFixed(2);
  }
  if (k === 'randint') return String(I.lo + v);
  if (k === 'randrange') return String(I.lo + I.step * v);
  if (k === 'choice') return t('rnt.v.choice', v + 1, I.len);
  return t('rnt.v.var', v + 1, site.n);
}
/** Какое значение хочет автор → номер исхода (для ручной подстановки). */
function rntValToIdx(site, val) {
  const I = site.info || {}, x = +val;
  if (!Number.isFinite(x)) return undefined;
  if (site.cont) { if (site.kind === 'uniform') return I.hi > I.lo ? (x - I.lo) / (I.hi - I.lo) : 0; return x; }
  if (site.kind === 'randint') return x - I.lo;
  if (site.kind === 'randrange') return (x - I.lo) / I.step;
  return x - 1;
}
/** Какие исходы перебирать у места со случайностью. */
function rntOutcomes(cx, site) {
  const sk = rntSiteKey(site);
  if (site.cont) { rntLimit(cx, 'cont', sk); const m = cx.cfg.samples; return Array.from({ length: m }, (_, i) => (i + 0.5) / m); }
  const n = site.n;
  if (n <= cx.cfg.arity) return Array.from({ length: n }, (_, i) => i);
  rntLimit(cx, 'range', sk);
  const m = cx.cfg.arity, out = []; for (let i = 0; i < m; i++) out.push(Math.round(i * (n - 1) / (m - 1)));
  return [...new Set(out)];
}
function rntLimit(cx, code, key) { let s = cx.limited.get(code); if (!s) cx.limited.set(code, s = new Set()); if (key) s.add(key); }

/* ---------- просмотр исходного текста: где в сценарии есть случайность ---------- */
/** Строки с вызовами random: подставляемые, неподдерживаемые и «seed» (игнорируется). */
function rntScan(files) {
  const rows = [];
  const re = /(?<![\w.])(?:renpy\.)?random\.([A-Za-z_]\w*)\s*\(|(?<![\w.])(randint|randrange|choice|shuffle|sample|uniform)\s*\(/g;
  for (const f of files || []) {
    if (!/\.rpy$/.test(f.path) || /^game\/tl\//.test(f.path)) continue;
    let label = '';
    String(f.text || '').replace(/\r\n?/g, '\n').split('\n').forEach((raw, i) => {
      const lm = /^label\s+([A-Za-z_][\w.]*)/.exec(raw); if (lm) label = lm[1];
      const code = plStripComment(raw);
      if (!code.trim()) return;
      re.lastIndex = 0; let m;
      while ((m = re.exec(code))) {
        const name = m[1] || m[2];
        if (/^\s*(?:import|from)\b/.test(code)) break;
        const rest = code.slice(m.index + m[0].length), end = rest.indexOf(')'), args = end < 0 ? rest : rest.slice(0, end);
        let n = null;
        if (name === 'randint') { const a = /^\s*(-?\d+)\s*,\s*(-?\d+)\s*$/.exec(args); if (a && +a[2] >= +a[1]) n = +a[2] - +a[1] + 1; }
        else if (name === 'choice') { const l = /^\s*\[(.*)\]\s*$/.exec(args); if (l && l[1].trim()) n = l[1].split(',').length; }
        rows.push({ file: f.path, line: i + 1, label, call: name, supported: RNT_SUP.includes(name), ignored: name === 'seed', n, text: code.trim().slice(0, 140) });
      }
    });
  }
  return rows;
}

/* ---------- подготовка ---------- */
/** Окружение для проверки собирается из проекта (rntSetup) или из готового разбора (тесты). */
function rntEnvFrom(prog, o) {
  o = o || {};
  const prof = o.prof || null;
  return {
    prog, files: o.files || [], endingsData: o.endingsData || { list: [], rules: {} }, byLabel: o.byLabel || new Map(), prof,
    start: o.start || 'start', startTitle: o.startTitle || '', startMid: !!o.startMid,
    blockTitle: o.blockTitle || (id => id), nTotalBlocks: o.nTotalBlocks || 0, blockIds: o.blockIds || [],
    scan: o.scan || [],
  };
}
async function rntSetup(cfg, ui) {
  ui && ui.status(t('ar.prep'));
  await new Promise(r => setTimeout(r, 20));
  let R;
  try { R = compileProject({ mode: 'split', includeDocs: false, includeSource: false, includeUnreachable: true, skipChecks: true }, await availableBlobs()); }
  catch (e) { throw new Error(t('ar.err', e && e.message || e)); }
  if (!R.files.length || !R.start) throw new Error(t('ar.err.empty'));
  const files = R.files.filter(f => /\.rpy$/.test(f.path) && !/^game\/tl\//.test(f.path));
  const prog = plParseScript(files);
  const byLabel = new Map();
  for (const b of R.blockLabels || []) { byLabel.set(b.label, b); for (const f of b.files) byLabel.set(f.label, b); }
  const prof = cfg.prof ? tpById(cfg.prof) : null;
  const ps = prof ? tpStartOf(R.blockLabels, prof) : null;
  const ids = P.nodes.filter(n => n.type !== 'note').map(n => n.id);
  return rntEnvFrom(prog, {
    files, endingsData: R.endingsData, byLabel, prof, start: ps && ps.label ? ps.label : 'start', startTitle: ps && ps.label ? ps.title : '', startMid: !!(ps && ps.label),
    blockTitle: id => { const n = nodeById(id); return n ? bsTitle(n) : '?'; }, nTotalBlocks: ids.length, blockIds: ids, scan: rntScan(files),
  });
}
const rntBlockOf = (env, label) => { const b = env.byLabel.get(label); return b ? b.id : null; };

/** Контекст одной проверки: своя игра, свой хук случайности. */
function rntCtx(env, cfg) {
  const cx = { env, cfg, limited: new Map(), bodyIds: new WeakMap(), bodyN: 0, feed: [], feedPos: 0, edge: null, nd: 0, rng: plMulberry(cfg.seed), visited: new Set(), endsSeen: new Set(), problems: new Map(), sites: new Map(), trace: null, notes: new Set(), ign: new Set(String(cfg.ignore || '').split(/[\s,;]+/).filter(Boolean)) };
  const pr = env.prof, pst = pr ? { endings: new Set(pr.endings), ach: new Set(pr.ach), pers: Object.assign({}, pr.pers) } : null;     // у каждой проверки своё состояние профиля: общие множества не портятся
  const g = cx.g = new PlGame(env.prog, Object.assign({ endings: env.endingsData, persist: new Set(), maxSteps: RNT_STEPS, noHist: true, rndSnap: true }, pr ? Object.assign(tpGameOpts(pr, pst), { notifyAll: true }) : {}));
  cx.pers0 = rntPersSnap(g);
  g.onLabel = lbl => {
    cx.visited.add(lbl);
    if (cx.edge && cx.edge.labels.length < 60) cx.edge.labels.push(lbl);
    if (cx.trace) rntTr(cx, { t: 'label', name: lbl, title: (b => b ? env.blockTitle(b) : '')(rntBlockOf(env, lbl)) });
  };
  g.rndFn = site => cx.hook(site);
  cx.hook = site => { const v = cx.rng(); return site.cont ? v : Math.floor(v * site.n); };
  return cx;
}
function rntTr(cx, item) { const tr = cx.trace; if (!tr) return; if (tr.length < RNT_TRACE_MAX) tr.push(item); else if (tr.length === RNT_TRACE_MAX) tr.push({ t: 'cut' }); }
const rntBodyId = (cx, b) => { let x = cx.bodyIds.get(b); if (!x) { x = ++cx.bodyN; cx.bodyIds.set(b, x); } return x; };
function rntKeyOf(cx, frames, vars, pers) {
  try {
    if (cx.ign.size) { const v = {}; for (const k of Object.keys(vars)) if (!cx.ign.has(k)) v[k] = vars[k]; vars = v; }
    return frames.map(f => rntBodyId(cx, f.body) + ':' + f.i + (f.base ? 'b' : '')).join('|') + '#' + rntSer(vars) + '#' + rntSer(pers);
  } catch (e) { return null; }
}

/* ---------- прохождение до следующего решения ---------- */
/** Идёт по репликам и паузам. На выборе: если policy сама выбирает — выбирает, иначе возвращает меню как точку решения. */
function rntWalk(cx, ev, policy) {
  const g = cx.g; let n = 0, seen = null;
  for (; ;) {
    if (!ev) return { type: 'end' };
    if (ev.notices) for (const x of ev.notices) if (x.type === 'ending') { cx.endsSeen.add(x.key); if (cx.edge && !cx.edge.ends.includes(x.key)) cx.edge.ends.push(x.key); if (cx.runEnds) cx.runEnds.add(x.key); }
    if (ev.type === 'say' || ev.type === 'pause') {
      if (cx.trace && ev.type === 'say') rntTr(cx, { t: 'say', who: ev.who || '', text: ev.text || '' });
      if (++n > RNT_EDGE_EV) return { type: 'long' };
      if (n % 512 === 0) { const k = rntKeyOf(cx, g.frames, g.vars, g.persistent); if (k != null) { seen = seen || new Set(); if (seen.has(k)) return { type: 'loop' }; seen.add(k); } }
      g.log.length = 0; ev = g.advance(); continue;
    }
    if (ev.type === 'menu') {
      const ok = ev.items.filter(x => x.ok), pick = policy ? policy(ev, ok) : null;
      if (!pick) return ev;
      if (++n > RNT_EDGE_EV) return { type: 'long' };
      if (pick.over) return { type: 'long' };
      g.log.length = 0; ev = g.choose(pick.idx); continue;
    }
    return ev;
  }
}
/** Один шаг: выполняет fn, доходит до решения или конца. Развилка по случайности приходит исключением. */
function rntStep(cx, fn, policy) {
  try {
    const ev = rntWalk(cx, fn(), policy);
    if (ev.type === 'menu') return { dec: 'menu', ev };
    if (ev.type === 'end') return { term: 'end' };
    if (ev.type === 'error') return { term: /зациклился/.test(ev.text || '') ? 'loop' : 'error', text: ev.text || '' };
    return { term: ev.type, text: ev.text || '' };                   // long | loop
  } catch (e) {
    if (e instanceof PlRndFork) return e.site ? { dec: 'rand', site: e.site } : { term: 'long' };
    throw e;
  }
}
const RNT_UNSUP_RE = /не определено|не понимаю|нет метода|нельзя вызвать|не поддерживается|нет атрибута|игнорируется/;
/** Замечания движка, появившиеся на шаге. */
function rntWarns(cx, w0, where) {
  const g = cx.g;
  for (let i = w0; i < g.warns.length; i++) {
    const w = g.warns[i];
    rntProblem(cx, /нет доступных выборов/.test(w) ? 'deadmenu' : 'warn', w, where);
  }
}
function rntProblem(cx, kind, text, where) {
  const key = kind + '|' + text; let p = cx.problems.get(key);
  if (!p) { p = { kind, text, count: 0, where: where || null }; cx.problems.set(key, p); if (cx.cfg.stopErr && cx.onFirstProblem) cx.onFirstProblem(p); }
  p.count++;
  return p;
}

/* ---------- полный перебор ---------- */
async function rntExplore(env, cfg, ui) {
  const t0 = Date.now();
  const cx = rntCtx(env, cfg), g = cx.g;
  cx.hook = site => {
    if (cx.feedPos < cx.feed.length) return cx.feed[cx.feedPos++];
    if (g.stmtSnapFor && g.stmtSnapFor === g.curStmt) throw new PlRndFork(site);
    rntLimit(cx, 'outside', rntSiteKey(site));                      // случайность вне оператора (например в default): ветвиться некуда, берём выборочно
    const v = cx.rng(); return site.cont ? v : Math.floor(v * site.n);
  };
  const policy = cfg.choices === 'all' ? null : (ev, ok) => ok.length ? (cfg.choices === 'last' ? ok[ok.length - 1] : ok[0]) : null;
  if (cfg.choices !== 'all') rntLimit(cx, 'choices', cfg.choices);
  if (cx.ign.size) rntLimit(cx, 'ignored', [...cx.ign].join(', '));
  const nodes = [], byKey = new Map(), queue = [];
  let merged = 0, cutEdges = 0, edgesN = 0, stopWhy = '';
  cx.onFirstProblem = () => { if (!stopWhy) stopWhy = 'early'; };

  const intern = (res, from, edge) => {
    let node;
    if (res.dec === 'menu') {
      const snap = g.snap(), pers = rntPersSnap(g), key = rntKeyOf(cx, snap.frames, snap.vars, pers);
      node = { kind: 'menu', snap, pers, ev: res.ev, key: key == null ? null : 'm' + key, opts: res.ev.items.filter(x => x.ok).map(x => ({ k: x.idx, text: x.text })), feed: null };
    } else {
      const snap = g.stmtSnap, pers = snap.pers, feed = g.stmtFeed.slice(), site = res.site, key = rntKeyOf(cx, snap.frames, snap.vars, pers);
      const sk = rntSiteKey(site);
      node = { kind: 'rand', snap, pers, feed, site: { key: sk, kind: site.kind, n: site.n, cont: site.cont, label: site.label, line: site.line, file: site.file, info: site.info, st: site.st }, key: key == null ? null : 'r' + key + '~' + feed.join(','), opts: null };
    }
    const old = node.key != null ? byKey.get(node.key) : null;
    if (old) { merged++; return old; }
    if (nodes.length >= cfg.maxStates) { cutEdges++; rntLimit(cx, 'states', ''); if (edge) edge.cut = true; return null; }
    node.id = nodes.length; node.depth = from ? from.depth + 1 : 0; node.via = from ? { from: from.id, edge: edge } : null; node.edges = null;
    if (node.kind === 'rand') node.opts = rntOutcomes(cx, node.site).map(v => ({ k: v, text: rntValText(node.site, v) }));
    if (node.key != null) byKey.set(node.key, node);
    nodes.push(node);
    if (node.depth > cfg.maxDepth) { node.deep = true; rntLimit(cx, 'depth', ''); } else queue.push(node);
    return node;
  };
  const finish = (res, from, edge, w0) => {
    if (res.dec) { const nd = intern(res, from, edge); if (nd) edge.to = nd.id; }
    else { edge.term = res.term; edge.text = res.text || ''; }
    rntWarns(cx, w0, { node: from, edge });
    if (edge.term === 'error' || edge.term === 'loop' || edge.term === 'long') rntProblem(cx, edge.term, edge.text || '', { node: from, edge });
    edgesN++;
  };

  // старт
  cx.edge = { k: null, text: '', labels: [], ends: [], to: null, term: null };
  rntPersPut(g, cx.pers0); cx.feed = []; cx.feedPos = 0;
  const rootEdge = cx.edge, w00 = g.warns.length;
  finish(rntStep(cx, () => g.begin(env.start), policy), null, rootEdge, w00);
  let lastUi = Date.now(), qi = 0, cancelled = false;
  while (qi < queue.length) {
    if (ui && ui.cancelled()) { cancelled = true; stopWhy = 'cancel'; break; }
    if (stopWhy === 'early') break;
    const node = queue[qi++];
    node.edges = [];
    for (const o of node.opts) {
      rntPersPut(g, node.pers); g.restore(node.snap);
      const edge = cx.edge = { k: o.k, text: o.text, labels: [], ends: [], to: null, term: null };
      node.edges.push(edge);
      const w0 = g.warns.length; cx.feedPos = 0;
      let res;
      if (node.kind === 'menu') { g.pend = node.ev; cx.feed = []; res = rntStep(cx, () => g.choose(o.k), policy); }
      else { cx.feed = node.feed.concat([o.k]); res = rntStep(cx, () => g.run(), policy); }
      finish(res, node, edge, w0);
    }
    if (cfg.stopEnds && env.endingsData.list.length && env.endingsData.list.every(e => cx.endsSeen.has(e.key))) { stopWhy = 'early'; break; }
    if (Date.now() - lastUi > 80) { lastUi = Date.now(); ui && ui.status(t('rnt.prog.full', fmtNum(nodes.length), fmtNum(queue.length - qi))); await new Promise(r => setTimeout(r, 0)); }
  }
  if (qi < queue.length) { for (let i = qi; i < queue.length; i++) queue[i].unexp = true; rntLimit(cx, stopWhy === 'cancel' ? 'cancel' : 'early', ''); }
  return rntFinishFull(cx, nodes, rootEdge, { merged, cutEdges, edgesN, cancelled, ms: Date.now() - t0 });
}

/** Путь от старта до ребра: список решений (для показа и воспроизведения). */
function rntPathTo(nodes, rootEdge, node, edge) {
  const steps = [];
  if (edge) steps.push(rntStepOf(node, edge));
  for (let n = node; n && n.via; n = nodes[n.via.from]) {
    const from = nodes[n.via.from]; steps.push(rntStepOf(from, n.via.edge));
  }
  steps.reverse();
  return { steps, rootLabels: rootEdge ? rootEdge.labels : [] };
}
const rntStepOf = (node, edge) => ({ t: node.kind === 'menu' ? 'm' : 'r', k: edge.k, text: edge.text, labels: edge.labels, site: node.kind === 'rand' ? { key: node.site.key, kind: node.site.kind, label: node.site.label, line: node.site.line, file: node.site.file } : null });
/** Путь как короткий текст (для копирования и вставки в режиме «Вручную»). */
const rntPathCode = (dec, seed) => JSON.stringify(Object.assign(seed != null ? { seed } : {}, { m: dec.m, r: dec.r.map(v => (Number.isInteger(v) ? v : +v.toFixed(6))) }));
function rntPathParse(text) {
  try {
    const o = JSON.parse(text);
    if (!o || !Array.isArray(o.m) || !Array.isArray(o.r) || o.m.length > 20000 || o.r.length > 20000) return null;
    if (![...o.m, ...o.r].every(x => typeof x === 'number' && Number.isFinite(x))) return null;
    return { dec: { m: o.m, r: o.r }, seed: typeof o.seed === 'number' ? o.seed : null };
  } catch (e) { return null; }
}
const rntDecOf = path => ({ m: path.steps.filter(s => s.t === 'm').map(s => s.k), r: path.steps.filter(s => s.t === 'r').map(s => s.k) });

function rntFinishFull(cx, nodes, rootEdge, st) {
  const env = cx.env, cfg = cx.cfg;
  // ловушки: ситуации, из которых концовки не достичь ни при каком выборе и броске
  const N = nodes.length, rev = Array.from({ length: N }, () => []), canEnd = new Uint8Array(N), open = new Uint8Array(N);
  const stackE = [], stackO = [];
  for (const n of nodes) {
    if (!n.edges) { open[n.id] = 1; stackO.push(n.id); continue; }
    for (const e of n.edges) {
      if (e.to != null) rev[e.to].push(n.id);
      if (e.term === 'end' && !canEnd[n.id]) { canEnd[n.id] = 1; stackE.push(n.id); }
      if ((e.cut || e.term === 'long') && !open[n.id]) { open[n.id] = 1; stackO.push(n.id); }
    }
  }
  const spread = (st, arr) => { while (st.length) { const x = st.pop(); for (const p of rev[x]) if (!arr[p]) { arr[p] = 1; st.push(p); } } };
  spread(stackE, canEnd); spread(stackO, open);
  const trapIds = []; for (const n of nodes) if (n.edges && !canEnd[n.id] && !open[n.id]) trapIds.push(n.id);
  let trap = null;
  if (trapIds.length) {
    const entry = nodes[trapIds.reduce((a, b) => (nodes[b].depth < nodes[a].depth ? b : a))];
    const labels = new Set(); for (const id of trapIds) for (const e of nodes[id].edges) for (const l of e.labels) labels.add(l);
    const allDead = trapIds.every(id => nodes[id].edges.every(e => e.term && e.term !== 'end'));
    trap = { count: trapIds.length, entry: entry.id, path: rntPathTo(nodes, rootEdge, entry, null), blocks: [...labels].map(l => rntBlockOf(env, l)).filter((x, i, a) => x && a.indexOf(x) === i), dead: allDead, labels: [...labels].slice(0, 12) };
  }
  const startCanEnd = nodes.length ? !!canEnd[0] : rootEdge.term === 'end';
  // проблемы с путями
  const problems = [...cx.problems.values()].map(p => ({ kind: p.kind, text: p.text, count: p.count, path: p.where && p.where.node ? rntPathTo(nodes, rootEdge, p.where.node, p.where.edge) : { steps: [], rootLabels: rootEdge.labels } }));
  // концовки: самый короткий путь до каждой
  const endPath = new Map(); let noEnd = null; let maxDepth = 0;
  const hadEnding = (node, edge) => { if (edge && edge.ends.length) return true; for (let n = node; n && n.via; n = nodes[n.via.from]) if (n.via.edge.ends.length) return true; return rootEdge.ends.length > 0; };
  for (const n of nodes) {
    if (n.depth > maxDepth) maxDepth = n.depth;
    for (const e of n.edges || []) {
      for (const k of e.ends) { const o = endPath.get(k); if (!o || n.depth < o.depth) endPath.set(k, { depth: n.depth, node: n, edge: e }); }
      if (e.term === 'end' && !hadEnding(n, e) && (!noEnd || n.depth < noEnd.depth)) noEnd = { depth: n.depth, node: n, edge: e };
    }
  }
  for (const k of rootEdge.ends) if (!endPath.has(k)) endPath.set(k, { depth: 0, node: null, edge: rootEdge });
  if (rootEdge.term === 'end' && !rootEdge.ends.length) noEnd = noEnd || { depth: 0, node: null, edge: rootEdge };
  const pathOf = o => (o.node ? rntPathTo(nodes, rootEdge, o.node, o.edge) : { steps: [], rootLabels: rootEdge.labels });
  const list = env.endingsData.list || [];
  const ends = [...endPath].map(([k, o]) => { const info = list.find(x => x.key === k); return { key: k, title: info ? info.title : k, path: pathOf(o), len: o.node ? o.depth + 1 : 0 }; }).sort((a, b) => a.len - b.len);
  if (env.endingsData.list.length && noEnd) problems.push({ kind: 'noend', text: '', count: 1, path: pathOf(noEnd) });
  const endsMissing = list.filter(x => !cx.endsSeen.has(x.key)).map(x => ({ key: x.key, title: x.title }));
  const blocks = new Set(); for (const l of cx.visited) { const b = rntBlockOf(env, l); if (b) blocks.add(b); }
  // места со случайностью
  const sites = new Map();
  for (const n of nodes) if (n.kind === 'rand') {
    let s = sites.get(n.site.key); if (!s) sites.set(n.site.key, s = { key: n.site.key, kind: n.site.kind, label: n.site.label, line: n.site.line, file: n.site.file, n: n.site.n, cont: n.site.cont, info: n.site.info, forks: 0, outcomes: n.opts.length, text: rntSrcLine(env, n.site.file, n.site.line) });
    s.forks++;
  }
  let growth = [], stackDepth = 0;
  if (st.cutEdges || nodes.some(n => n.unexp || n.deep)) {
    const vals = new Map();
    for (const n of nodes) for (const k of Object.keys(n.snap.vars)) { if (k[0] === '_' || cx.ign.has(k)) continue; const v = n.snap.vars[k]; if (typeof v !== 'number' && typeof v !== 'string') continue; let m = vals.get(k); if (!m) vals.set(k, m = new Set()); if (m.size < 100000) m.add(v); }
    growth = [...vals].map(([k, m]) => ({ name: k, n: m.size })).filter(x => x.n >= Math.max(20, nodes.length / 10)).sort((a, b) => b.n - a.n).slice(0, 4);
    for (const n of nodes) if (n.snap.frames.length > stackDepth) stackDepth = n.snap.frames.length;
  }
  const reasons = [...cx.limited].map(([code, set]) => ({ code, sites: [...set].filter(Boolean) }));
  const unsup = env.scan.filter(r => !r.supported && !r.ignored);
  if (unsup.length) reasons.push({ code: 'unsupported', sites: [] });
  const cert = reasons.length ? 'limited' : 'complete';
  return {
    mode: 'full', cert, reasons, env, cfg: Object.assign({}, cfg), ms: st.ms, nodes: N, edges: st.edgesN, merged: st.merged, cutEdges: st.cutEdges, depth: maxDepth,
    ends, endsMissing, endsTotal: list.length, blocks, nBlocks: env.nTotalBlocks, problems, trap, startCanEnd, sites: [...sites.values()], warns: cx.g.warns.slice(0, 30), unsup, growth, stackDepth: stackDepth >= 30 ? stackDepth : 0, cancelled: st.cancelled, rootLabels: rootEdge.labels,
  };
}
function rntSrcLine(env, file, line) {
  const f = (env.files || []).find(x => x.path === file); if (!f || !line) return '';
  const ln = String(f.text || '').replace(/\r\n?/g, '\n').split('\n')[line - 1];
  return ln == null ? '' : ln.trim().slice(0, 140);
}

/* ---------- статистика ---------- */
async function rntSimulate(env, cfg, ui) {
  const t0 = Date.now();
  const cx = rntCtx(env, cfg), g = cx.g;
  const rnd = cfg.choices === 'first' || cfg.choices === 'last' ? cfg.choices : 'rnd';
  const stat = { runs: 0, terms: { end: 0, error: 0, loop: 0, long: 0 }, ends: new Map(), blockRuns: new Map(), sites: new Map(), lens: [], noEnd: 0, errEx: new Map(), endEx: new Map(), cont: new Map() };
  cx.hook = site => {
    if (++cx.nd > cfg.maxDepth) throw new PlRndFork(null);
    const v = cx.rng(), val = site.cont ? v : Math.floor(v * site.n);
    cx.dec.r.push(val);
    const sk = rntSiteKey(site); let s = stat.sites.get(sk);
    if (!s) stat.sites.set(sk, s = { key: sk, kind: site.kind, label: site.label, line: site.line, file: site.file, n: site.n, cont: site.cont, info: site.info, calls: 0, counts: new Map(), text: rntSrcLine(env, site.file, site.line) });
    s.calls++;
    const bucket = site.cont ? Math.min(9, Math.floor(val * 10)) : val; s.counts.set(bucket, (s.counts.get(bucket) || 0) + 1);
    return val;
  };
  const policy = (ev, ok) => {
    if (!ok.length) return null;
    if (++cx.nd > cfg.maxDepth) return { over: true };
    const pick = rnd === 'first' ? ok[0] : rnd === 'last' ? ok[ok.length - 1] : ok[Math.floor(cx.rng() * ok.length)];
    cx.dec.m.push(pick.idx);
    return pick;
  };
  const list = env.endingsData.list || [];
  let lastUi = Date.now(), stopWhy = '';
  cx.onFirstProblem = () => { if (!stopWhy) stopWhy = 'early'; };
  for (let run = 0; run < cfg.runs; run++) {
    if (ui && ui.cancelled()) { stopWhy = 'cancel'; break; }
    if (stopWhy === 'early') break;
    cx.rng = plMulberry(rntMix(cfg.seed, run)); cx.nd = 0; cx.dec = { m: [], r: [] }; cx.visited = new Set(); cx.runEnds = new Set(); cx.edge = { labels: [], ends: [] };
    rntPersPut(g, cx.pers0); g.warns.length = 0; g.warnSet.clear(); g.warnMore = false;
    const res = rntStep(cx, () => g.begin(env.start), policy);
    stat.runs++;
    const term = res.term || 'end'; stat.terms[term] = (stat.terms[term] || 0) + 1;
    const len = cx.dec.m.length + cx.dec.r.length; stat.lens.push(len);
    const blocks = new Set(); for (const l of cx.visited) { const b = rntBlockOf(env, l); if (b) blocks.add(b); }
    for (const b of blocks) stat.blockRuns.set(b, (stat.blockRuns.get(b) || 0) + 1);
    for (const k of cx.runEnds) { stat.ends.set(k, (stat.ends.get(k) || 0) + 1); const o = stat.endEx.get(k); if (!o || len < o.len) stat.endEx.set(k, { len, dec: cx.dec, run }); }
    if (term === 'end' && !cx.runEnds.size && list.length) stat.noEnd++;
    const keep = (kind, text) => { const key = kind + '|' + text; const p = stat.errEx.get(key); if (p) p.count++; else { stat.errEx.set(key, { kind, text, count: 1, dec: cx.dec, run, len }); if (cfg.stopErr) stopWhy = 'early'; } };
    if (term !== 'end') keep(term, res.text || '');
    else if (list.length && !cx.runEnds.size) keep('noend', '');
    for (const w of g.warns) keep(/нет доступных выборов/.test(w) ? 'deadmenu' : 'warn', w);
    if (cfg.stopEnds && list.length && list.every(e => stat.ends.has(e.key))) stopWhy = 'early';
    if (Date.now() - lastUi > 80) { lastUi = Date.now(); ui && ui.status(t('rnt.prog.stat', fmtNum(stat.runs), fmtNum(cfg.runs))); await new Promise(r => setTimeout(r, 0)); }
  }
  return rntFinishStat(cx, stat, { stopWhy, ms: Date.now() - t0, warns: [] });
}
function rntFinishStat(cx, stat, st) {
  const env = cx.env, cfg = cx.cfg, list = env.endingsData.list || [];
  const lens = stat.lens.slice().sort((a, b) => a - b), q = p => lens.length ? lens[Math.min(lens.length - 1, Math.floor(p * lens.length))] : 0;
  const ends = [...stat.ends].map(([k, c]) => { const info = list.find(x => x.key === k); return { key: k, title: info ? info.title : k, count: c, share: c / Math.max(1, stat.runs), ex: stat.endEx.get(k) }; }).sort((a, b) => b.count - a.count);
  const problems = [...stat.errEx.values()].map(p => ({ kind: p.kind, text: p.text, count: p.count, dec: p.dec, run: p.run, len: p.len }));
  const blocks = new Map([...stat.blockRuns]);
  const sites = [...stat.sites.values()].map(s => ({ key: s.key, kind: s.kind, label: s.label, line: s.line, file: s.file, n: s.n, cont: s.cont, info: s.info, calls: s.calls, counts: [...s.counts].sort((a, b) => a[0] - b[0]), text: s.text }));
  const reasons = [];
  if (st.stopWhy) reasons.push({ code: st.stopWhy === 'cancel' ? 'cancel' : 'early', sites: [] });
  if (env.scan.some(r => !r.supported && !r.ignored)) reasons.push({ code: 'unsupported', sites: [] });
  return {
    mode: 'stat', cert: 'stat', reasons, env, cfg: Object.assign({}, cfg), ms: st.ms, runs: stat.runs, terms: stat.terms, ends, endsMissing: list.filter(x => !stat.ends.has(x.key)).map(x => ({ key: x.key, title: x.title })), endsTotal: list.length,
    blocks, nBlocks: env.nTotalBlocks, problems, sites, lenAvg: lens.length ? lens.reduce((a, b) => a + b, 0) / lens.length : 0, lenMax: lens.length ? lens[lens.length - 1] : 0, lenP95: q(0.95), lenMin: lens.length ? lens[0] : 0,
    noEnd: stat.noEnd, warns: [], unsup: env.scan.filter(r => !r.supported && !r.ignored), seed: cfg.seed, cancelled: st.stopWhy === 'cancel',
  };
}

/* ---------- повтор пути и ручная проверка ---------- */
/** spec: { dec:{m,r} — решения, forced:{ключ места: [значения]} — исходы, которые назначил автор, seed, choices } */
function rntReplay(env, cfg, spec) {
  spec = spec || {};
  const c2 = Object.assign({}, cfg, spec.cfg || {});
  const cx = rntCtx(env, c2), g = cx.g;
  cx.trace = []; cx.runEnds = new Set(); cx.edge = { labels: [], ends: [] };
  const mq = spec.dec ? spec.dec.m.slice() : null, rq = spec.dec ? spec.dec.r.slice() : null;
  const forced = {}; for (const k in spec.forced || {}) forced[k] = (spec.forced[k] || []).slice();
  cx.rng = plMulberry(spec.seed != null ? spec.seed : c2.seed);
  let nd = 0;
  const used = { m: [], r: [] };
  cx.hook = site => {
    if (++nd > c2.maxDepth) throw new PlRndFork(null);
    const sk = rntSiteKey(site);
    let v;
    if (forced[sk] && forced[sk].length) v = rntValToIdx(site, forced[sk].shift());
    if (v === undefined && rq && rq.length) v = rq.shift();
    if (v === undefined) { const u = cx.rng(); v = site.cont ? u : Math.floor(u * site.n); }
    v = site.cont ? Math.min(Math.max(+v, 0), 0.9999999999) : Math.min(Math.max(Math.floor(+v), 0), site.n - 1);
    used.r.push(v);
    rntTr(cx, { t: 'roll', kind: site.kind, label: site.label, line: site.line, text: rntValText(site, v), n: site.n, cont: site.cont, src: rntSrcLine(env, site.file, site.line), key: sk });
    return v;
  };
  const mode = mq ? 'feed' : (c2.choices === 'first' || c2.choices === 'last' ? c2.choices : 'rnd');       // записанные выбор игрока главнее правила
  const policy = (ev, ok) => {
    if (!ok.length) return null;
    if (++nd > c2.maxDepth) return { over: true };
    let pick;
    if (mode === 'feed' && mq.length) { const k = mq.shift(); pick = ok.find(x => x.idx === k) || ok[0]; }
    else if (mode === 'first') pick = ok[0]; else if (mode === 'last') pick = ok[ok.length - 1];
    else pick = ok[Math.floor(cx.rng() * ok.length)];
    used.m.push(pick.idx);
    rntTr(cx, { t: 'pick', text: pick.text, auto: mode !== 'feed', of: ok.length });
    return pick;
  };
  rntPersPut(g, cx.pers0);
  const res = rntStep(cx, () => g.begin(env.start), policy);
  const term = res.term || 'end';
  rntTr(cx, term === 'end' ? { t: 'end', keys: [...cx.runEnds].map(k => { const i = (env.endingsData.list || []).find(x => x.key === k); return i ? i.title : k; }) } : { t: 'err', kind: term, text: res.text || '' });
  for (const w of g.warns) rntTr(cx, { t: 'warn', text: w });
  return { trace: cx.trace, term, ends: [...cx.runEnds], dec: used, nd, warns: g.warns.slice() };
}
