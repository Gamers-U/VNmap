'use strict';
/* ====== Движок плеера: читает собранный сценарий Ren'Py и проигрывает его ======
   Ничего не знает про окна: на входе тексты .rpy из compileProject, на выходе «события» (реплика, выбор, пауза, конец).
   Выражения Python разбираются своим разбором, без eval: работает при любой защите страницы.
   Понимает: label/jump/call/return, menu (с условиями), if/elif/else, while, $-строки и простые python:-блоки,
   default/define, Character, image, scene/show/hide/with, play/stop music/sound, voice, pause, реплики и текстовые теги.
   Чего не знает (пропускает с замечанием): ATL-анимации, экраны, init python, классы и функции Python. */

class PlErr extends Error { }
/** Внутренняя ошибка JS (null.startsWith …) → понятный текст: вместо строки или списка пришло None. */
function plJsErr(e, name) {
  const msg = String(e && e.message || e), pre = name ? '«' + name + '»: ' : '';
  const m = /Cannot read propert(?:y|ies) of (?:null|undefined) \(reading '([^']+)'\)/.exec(msg);
  if (m) return pre + 'вместо строки или списка пришло None (нет «' + m[1] + '»)';
  if (/Maximum call stack/.test(msg)) return pre + 'слишком глубокая вложенность';
  if (/is not a function|is not iterable|is not defined|undefined/.test(msg)) return pre + 'неподходящие значения';
  return pre + msg;
}
/** Операторы одной строки через «;» (вне строк и скобок). */
function plSplitSemi(src) {
  const out = []; let q = null, dep = 0, from = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === '(' || c === '[' || c === '{') dep++;
    else if (c === ')' || c === ']' || c === '}') dep--;
    else if (c === ';' && !dep) { out.push(src.slice(from, i)); from = i + 1; }
  }
  out.push(src.slice(from));
  return out.map(x => x.trim()).filter(Boolean);
}

/* ---------- 1. выражения Python ---------- */
const PL_OPS3 = new Set(['//=', '**=', '...', '<<=', '>>=']);
const PL_OPS2 = new Set(['**', '//', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '<>', '->', '|=', '&=', '^=', '<<', '>>']);
const PL_AUG = new Set(['+=', '-=', '*=', '/=', '%=', '//=', '**=', '|=', '&=', '^=', '<<=', '>>=']);
const PL_ESC = { n: '\n', t: '\t', r: '\r', '\\': '\\', '"': '"', "'": "'", '0': '\0' };

function plLex(src) {
  const out = []; let i = 0; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\r' || c === '\n') { i++; continue; }
    if (c === '#') break;
    const rest = src.slice(i);
    let m = /^([rRuUbBfF]{0,2})("""|'''|"|')/.exec(rest);
    if (m) {
      const raw = /r/i.test(m[1]), q = m[2]; let j = m[0].length, s = '';
      for (; ;) {
        if (j >= rest.length) throw new PlErr('строка не закрыта');
        if (rest.startsWith(q, j)) { j += q.length; break; }
        const ch = rest[j];
        if (ch === '\\' && !raw) { const nx = rest[j + 1]; if (nx !== undefined && nx in PL_ESC) s += PL_ESC[nx]; else s += '\\' + (nx || ''); j += 2; continue; }
        if (ch === '\\' && raw && j + 1 < rest.length && (rest[j + 1] === q[0] || rest[j + 1] === '\\')) { s += ch + rest[j + 1]; j += 2; continue; }   // r"…\"…": в сырой строке «\"» остаётся двумя знаками и строку не закрывает
        s += ch; j++;
      }
      out.push(/f/i.test(m[1]) ? { t: 'str', v: s, f: true, raw } : { t: 'str', v: s }); i += j; continue;
    }
    if ((m = /^(?:0[xX][0-9a-fA-F]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)/.exec(rest))) {
      out.push({ t: 'num', v: Number(m[0].replace(/_/g, '')) }); i += m[0].length; continue;
    }
    if ((m = /^[A-Za-z_À-￿][\wÀ-￿]*/.exec(rest))) { out.push({ t: 'name', v: m[0] }); i += m[0].length; continue; }
    const t3 = rest.slice(0, 3), t2 = rest.slice(0, 2);
    if (PL_OPS3.has(t3)) { out.push({ t: 'op', v: t3 }); i += 3; continue; }
    if (PL_OPS2.has(t2)) { out.push({ t: 'op', v: t2 }); i += 2; continue; }
    if ('+-*/%()[]{},.:<>=@|&^~;'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue; }
    throw new PlErr('непонятный знак «' + c + '»');
  }
  return out;
}

class PlParser {
  constructor(toks) { this.t = toks; this.p = 0; }
  get done() { return this.p >= this.t.length; }
  op(v, o = 0) { const k = this.t[this.p + o]; return !!k && k.t === 'op' && k.v === v; }
  kw(v, o = 0) { const k = this.t[this.p + o]; return !!k && k.t === 'name' && k.v === v; }
  need(v) { if (!this.op(v)) throw new PlErr('ожидалось «' + v + '»'); this.p++; }
  item() { if (this.op('*')) { this.p++; return { k: 'starred', x: this.or() }; } return this.ternary(); }        // *имя в a, *b = … и в [*a, *b]
  list() {
    const first = this.item();
    if (!this.op(',') && first.k !== 'starred') return first;
    const items = [first];
    while (this.op(',')) { this.p++; if (this.done || this.op(')') || this.op('=')) break; items.push(this.item()); }
    return { k: 'tuple', items };
  }
  ternary() {
    const a = this.or();
    if (this.kw('if')) { this.p++; const c = this.or(); if (!this.kw('else')) throw new PlErr('ожидалось «else»'); this.p++; const b = this.ternary(); return { k: 'if', c, a, b }; }
    return a;
  }
  or() { let l = this.and(); while (this.kw('or')) { this.p++; l = { k: 'or', l, r: this.and() }; } return l; }
  and() { let l = this.not(); while (this.kw('and')) { this.p++; l = { k: 'and', l, r: this.not() }; } return l; }
  not() { if (this.kw('not')) { this.p++; return { k: 'not', x: this.not() }; } return this.cmp(); }
  cmp() {
    const first = this.bor(), ops = [];
    for (; ;) {
      let op = null;
      const k = this.t[this.p];
      if (!k) break;
      if (k.t === 'op' && ['<', '>', '<=', '>=', '==', '!=', '<>'].includes(k.v)) { op = k.v === '<>' ? '!=' : k.v; this.p++; }
      else if (k.t === 'name' && k.v === 'in') { op = 'in'; this.p++; }
      else if (k.t === 'name' && k.v === 'not' && this.kw('in', 1)) { op = 'not in'; this.p += 2; }
      else if (k.t === 'name' && k.v === 'is') { this.p++; if (this.kw('not')) { this.p++; op = 'is not'; } else op = 'is'; }
      if (!op) break;
      ops.push([op, this.bor()]);
    }
    return ops.length ? { k: 'cmp', first, ops } : first;
  }
  shift() { let l = this.add(); while (this.op('<<') || this.op('>>')) { const op = this.t[this.p++].v; l = { k: 'bin', op, l, r: this.add() }; } return l; }
  bor() { let l = this.shift(); while (this.op('|') || this.op('&') || this.op('^')) { const op = this.t[this.p++].v; l = { k: 'bin', op, l, r: this.add() }; } return l; }
  add() { let l = this.mul(); while (this.op('+') || this.op('-')) { const op = this.t[this.p++].v; l = { k: 'bin', op, l, r: this.mul() }; } return l; }
  mul() { let l = this.un(); while (this.op('*') || this.op('/') || this.op('//') || this.op('%')) { const op = this.t[this.p++].v; l = { k: 'bin', op, l, r: this.un() }; } return l; }
  un() {
    if (this.op('-') || this.op('+') || this.op('~')) { const op = this.t[this.p++].v; return { k: 'un', op, x: this.un() }; }
    return this.pow();
  }
  pow() { const l = this.post(); if (this.op('**')) { this.p++; return { k: 'bin', op: '**', l, r: this.un() }; } return l; }
  post() {
    let e = this.atom();
    for (; ;) {
      if (this.op('(')) {
        this.p++; const args = [], kw = {}, kws = [];
        while (!this.op(')')) {
          if (this.done) throw new PlErr('скобка не закрыта');
          const k = this.t[this.p];
          if (this.op('*')) { this.p++; args.push({ k: 'star', x: this.ternary() }); }          // f(*список)
          else if (this.op('**')) { this.p++; kws.push(this.ternary()); }                      // f(**словарь)
          else if (k.t === 'name' && this.op('=', 1)) { this.p += 2; kw[k.v] = this.ternary(); }
          else { const a0 = this.ternary(); args.push(this.kw('for') && !args.length ? { k: 'comp', kind: 'list', e: a0, clauses: this.clauses() } : a0); }
          if (this.op(',')) this.p++; else break;
        }
        this.need(')'); e = { k: 'call', f: e, a: args, kw, kws };
      } else if (this.op('[')) {
        this.p++; let lo = null, hi = null, st = null, slice = false;
        if (!this.op(':')) lo = this.ternary();
        if (this.op(':')) {
          slice = true; this.p++;
          if (!this.op(']') && !this.op(':')) hi = this.ternary();
          if (this.op(':')) { this.p++; if (!this.op(']')) st = this.ternary(); }
        }
        if (!slice && this.op(',')) { const items = [lo]; while (this.op(',')) { this.p++; if (this.op(']')) break; items.push(this.ternary()); } lo = { k: 'tuple', items }; }   // d["a", True]: ключ-кортеж
        this.need(']'); e = slice ? { k: 'slice', o: e, lo, hi, st } : { k: 'idx', o: e, i: lo };
      } else if (this.op('.')) {
        this.p++; const nm = this.t[this.p++]; if (!nm || nm.t !== 'name') throw new PlErr('после точки нужно имя');
        e = { k: 'attr', o: e, n: nm.v };
      } else break;
    }
    return e;
  }
  /** Один параметр функции: «имя», «имя=значение», «*args», «**kw», голая «*»; в def допускается аннотация «имя: тип». */
  param(ann) {
    let star = 0; if (this.op('**')) { this.p++; star = 2; } else if (this.op('*')) { this.p++; star = 1; }
    const k = this.t[this.p];
    if (!k || k.t !== 'name') { if (star === 1) return { n: null, star: 1, d: null }; throw new PlErr('ожидалось имя параметра'); }
    this.p++;
    if (ann && this.op(':')) { this.p++; this.ternary(); }
    const q = { n: k.v, star, d: null };
    if (!star && this.op('=')) { this.p++; q.d = this.ternary(); }
    return q;
  }
  /** Заголовок def без слова def: «имя(параметры) -> тип»; возвращает { name, params }. */
  defHead() {
    const nm = this.t[this.p++];
    if (!nm || nm.t !== 'name') throw new PlErr('после def нужно имя функции');
    this.need('('); const params = [];
    while (!this.op(')')) { if (this.done) throw new PlErr('скобка не закрыта'); params.push(this.param(true)); if (this.op(',')) this.p++; else break; }
    this.need(')');
    if (this.op('->')) { this.p++; this.ternary(); }
    if (!this.done) throw new PlErr('лишнее в заголовке def: «' + this.t[this.p].v + '»');
    return { name: nm.v, params };
  }
  /** «for x in список if условие …» внутри [ ], { } или аргумента вызова. */
  clauses() {
    const out = [];
    while (this.kw('for')) {
      this.p++;
      const tg = [this.post()]; while (this.op(',')) { this.p++; tg.push(this.post()); }
      if (!this.kw('in')) throw new PlErr('ожидалось «in»');
      this.p++;
      const iter = this.or(), conds = [];
      while (this.kw('if')) { this.p++; conds.push(this.or()); }
      out.push({ target: tg.length > 1 ? { k: 'tuple', items: tg } : tg[0], iter, conds });
    }
    return out;
  }
  atom() {
    const k = this.t[this.p++];
    if (!k) throw new PlErr('выражение оборвано');
    if (k.t === 'num') return { k: 'c', v: k.v };
    if (k.t === 'str') {
      const parts = [k]; while (this.t[this.p] && this.t[this.p].t === 'str') parts.push(this.t[this.p++]);
      if (!parts.some(x => x.f)) return { k: 'c', v: parts.map(x => x.v).join('') };
      const segs = []; for (const x of parts) { if (x.f) segs.push(...plFParts(x.v)); else segs.push(x.v); }
      return { k: 'fstr', parts: segs };
    }
    if (k.t === 'name') {
      if (k.v === 'True') return { k: 'c', v: true };
      if (k.v === 'False') return { k: 'c', v: false };
      if (k.v === 'None') return { k: 'c', v: null };
      if (k.v === 'lambda') { const params = []; while (!this.op(':')) { if (this.done) throw new PlErr('в lambda нет «:»'); params.push(this.param(false)); if (this.op(',')) this.p++; else break; } this.need(':'); return { k: 'lambda', params, body: this.ternary() }; }
      return { k: 'name', n: k.v };
    }
    if (k.v === '(') {
      if (this.op(')')) { this.p++; return { k: 'tuple', items: [] }; }
      const e = this.list();
      if (this.kw('for') && e.k !== 'tuple') { const cl = this.clauses(); this.need(')'); return { k: 'comp', kind: 'list', e, clauses: cl }; }     // (x for x in …): сразу список
      this.need(')'); return e;
    }
    if (k.v === '[') {
      const items = [];
      while (!this.op(']')) { if (this.done) throw new PlErr('скобка не закрыта'); const a0 = this.item(); if (this.kw('for') && !items.length) { const cl = this.clauses(); this.need(']'); return { k: 'comp', kind: 'list', e: a0, clauses: cl }; } items.push(a0); if (this.op(',')) this.p++; else break; }
      this.need(']'); return { k: 'list', items };
    }
    if (k.v === '{') {
      const items = [], pairs = []; let dict = false;
      while (!this.op('}')) {
        if (this.done) throw new PlErr('скобка не закрыта');
        if (this.op('**')) { this.p++; dict = true; pairs.push([null, this.bor()]); if (this.op(',')) this.p++; else break; continue; }   // {**a, **b}: пары из другого словаря
        const a = this.ternary();
        if (this.op(':')) {
          this.p++; dict = true; const v = this.ternary();
          if (this.kw('for') && !pairs.length) { const cl = this.clauses(); this.need('}'); return { k: 'comp', kind: 'dict', e: a, v, clauses: cl }; }
          pairs.push([a, v]);
        } else {
          if (this.kw('for') && !items.length) { const cl = this.clauses(); this.need('}'); return { k: 'comp', kind: 'set', e: a, clauses: cl }; }
          items.push(a);
        }
        if (this.op(',')) this.p++; else break;
      }
      this.need('}'); return dict || (!items.length) ? { k: 'dict', pairs } : { k: 'set', items };
    }
    throw new PlErr('неожиданный знак «' + k.v + '»');
  }
}
const plParseExpr = src => { const p = new PlParser(plLex(src)); if (p.done) throw new PlErr('пустое выражение'); const e = p.list(); if (!p.done) throw new PlErr('лишнее: «' + p.t[p.p].v + '»'); return e; };

/* оператор присваивания или обычное выражение */
function plParseStmt(src) {
  if (src.includes(';')) { const parts = plSplitSemi(src); if (parts.length > 1) return { k: 'seq', stmts: parts.map(plParseStmt) }; }    // a = 1; b = 2
  const toks = plLex(src);
  if (!toks.length) return { k: 'nop' };
  const first = toks[0].t === 'name' ? toks[0].v : '';
  if (first === 'pass') return { k: 'nop' };
  if (first === 'break' && toks.length === 1) return { k: 'break' };
  if (first === 'continue' && toks.length === 1) return { k: 'continue' };
  if (first === 'nonlocal') return { k: 'nonlocal', names: toks.slice(1).filter(x => x.t === 'name').map(x => x.v) };
  if (first === 'import' || first === 'from') return plParseImport(src.trim());
  if (['if', 'for', 'while', 'def', 'class', 'with', 'try', 'lambda'].includes(first)) throw new PlErr('«' + first + '» в одной строке не поддерживается');
  if (first === 'global') return { k: 'global', names: toks.slice(1).filter(x => x.t === 'name').map(x => x.v) };
  if (first === 'raise') return { k: 'raise', text: src.trim().slice(5).trim().slice(0, 80) };
  if (toks.length > 2 && toks[0].t === 'name' && toks[1].t === 'op' && toks[1].v === ':' && !['else', 'try', 'finally', 'lambda', 'except'].includes(first)) {   // x: int = 5 и x: int
    let d0 = 0, eqi = -1;
    for (let i = 2; i < toks.length; i++) { const k = toks[i]; if (k.t !== 'op') continue; if ('([{'.includes(k.v)) d0++; else if (')]}'.includes(k.v)) d0--; else if (!d0 && k.v === '=') { eqi = i; break; } }
    const p0 = eqi >= 0 ? new PlParser(toks.slice(eqi + 1)) : null;
    return { k: 'annassign', name: first, value: p0 ? p0.list() : null };
  }
  let depth = 0; const eq = []; let aug = -1, lam = false;
  toks.forEach((k, i) => {
    if (k.t === 'name' && k.v === 'lambda' && !depth) lam = true;      // «f = lambda a, b=2: …»: «=» после lambda — это значение по умолчанию, а не присваивание
    if (k.t !== 'op') return;
    if ('([{'.includes(k.v)) depth++; else if (')]}'.includes(k.v)) depth--;
    else if (!depth && k.v === '=' && !lam) eq.push(i);
    else if (!depth && PL_AUG.has(k.v) && aug < 0) aug = i;
  });
  const sub = (a, b) => { const p = new PlParser(toks.slice(a, b)); const e = p.list(); if (!p.done) throw new PlErr('лишнее в выражении'); return e; };
  if (first === 'return') return { k: 'pyret', e: toks.length > 1 ? sub(1, toks.length) : null };
  if (first === 'del') { const e = sub(1, toks.length); return { k: 'del', targets: e.k === 'tuple' ? e.items : [e] }; }
  if (first === 'assert') { const e = sub(1, toks.length); return e.k === 'tuple' ? { k: 'assert', e: e.items[0], msg: e.items[1] || null } : { k: 'assert', e, msg: null }; }
  if (eq.length) {
    const parts = []; let s = 0; for (const i of eq) { parts.push(sub(s, i)); s = i + 1; }
    return { k: 'assign', targets: parts, value: sub(s, toks.length) };
  }
  if (aug >= 0) return { k: 'aug', op: toks[aug].v.slice(0, -1), target: sub(0, aug), value: sub(aug + 1, toks.length) };
  return { k: 'expr', e: sub(0, toks.length) };
}

/* ---------- значения и операции ---------- */
function plTruthy(v) {
  if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (v instanceof Set || v instanceof Map) return v.size > 0;
  if (v instanceof PlObj) return plObjTruthy(v);
  return true;
}
function plEq(a, b) {
  if (a === b) return true;
  if (a instanceof PlObj || b instanceof PlObj) return plObjEq(a, b);
  if (a == null || b == null) return a == null && b == null;
  if ((typeof a === 'boolean' || typeof a === 'number') && (typeof b === 'boolean' || typeof b === 'number')) return Number(a) === Number(b);
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => plEq(x, b[i]));
  if (a instanceof Set && b instanceof Set) return a.size === b.size && [...a].every(x => b.has(x));
  if (a instanceof Map && b instanceof Map) return a.size === b.size && [...a].every(([k, x]) => b.has(k) && plEq(x, b.get(k)));
  return false;
}
/** Ключ словаря: кортежи (в плеере это массивы) равны по значению, как в Python. Возвращает уже лежащий в словаре равный ключ или сам k. */
function plMapKey(m, k) {
  if (!Array.isArray(k) || m.has(k)) return k;
  for (const x of m.keys()) if (Array.isArray(x) && x.length === k.length && plEq(x, k)) return x;
  return k;
}
function plMapSet(m, k, v) { m.set(plMapKey(m, k), v); }
function plStr(v) {
  if (v === null || v === undefined) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : (v > 0 ? 'inf' : v < 0 ? '-inf' : 'nan');
  if (Array.isArray(v)) return '[' + v.map(plRepr).join(', ') + ']';
  if (v instanceof Set) return v.size ? '{' + [...v].map(plRepr).join(', ') + '}' : 'set()';
  if (v instanceof Map) return '{' + [...v].map(([k, x]) => plRepr(k) + ': ' + plRepr(x)).join(', ') + '}';
  if (typeof v === 'function') return v.plClass ? "<class '" + v.pl.name + "'>" : '<функция>';
  if (v instanceof PlObj) return plObjStr(v, false);
  if (v instanceof PlInert) return '<' + v.name + '>';
  return '<объект>';
}
const plRepr = v => typeof v === 'string' ? "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'" : v instanceof PlObj ? plObjStr(v, true) : plStr(v);
/** Копия значения (откат, профили, состояния): общие ссылки и циклы сохраняются, классы остаются теми же. */
function plClone(v, memo) {
  if (v === null || typeof v !== 'object') return v;
  if (v instanceof PlInert || v instanceof PlSpeaker) return v;
  if (!(memo instanceof Map)) memo = new Map();
  if (v instanceof PlIter) { const it = new PlIter(null, v.i); memo.set(v, it); it.items = plClone(v.items, memo); return it; }
  if (memo.has(v)) return memo.get(v);
  let o;
  if (Array.isArray(v)) { o = []; memo.set(v, o); for (const x of v) o.push(plClone(x, memo)); return o; }
  if (v instanceof Set) { o = new Set(); memo.set(v, o); for (const x of v) o.add(plClone(x, memo)); return o; }
  if (v instanceof Map) { o = v instanceof PlDefMap ? new PlDefMap(v.factory) : new Map(); memo.set(v, o); for (const [k, x] of v) o.set(plClone(k, memo), plClone(x, memo)); return o; }
  if (v instanceof PlObj) { o = new PlObj(v.cls); memo.set(v, o); for (const k of Object.keys(v.d)) o.d[k] = plClone(v.d[k], memo); return o; }
  o = {}; memo.set(v, o); for (const k of Object.keys(v)) o[k] = plClone(v[k], memo); return o;
}
function plCmpVals(op, a, b) {
  if (op === '==') return plEq(a, b);
  if (op === '!=') return !plEq(a, b);
  if (op === 'is') return a === b || (a == null && b == null);
  if (op === 'is not') return !(a === b || (a == null && b == null));
  if (op === 'in' || op === 'not in') {
    let r;
    if (Array.isArray(b)) r = b.some(x => plEq(x, a));
    else if (b instanceof Map) r = b.has(plMapKey(b, a));
    else if (b instanceof Set) r = b.has(a);
    else if (typeof b === 'string') r = b.includes(String(a));
    else if (b instanceof PlObj) { const c = plUserCall(b, '__contains__', [a]); r = c !== undefined ? plTruthy(c) : plObjIter(b).some(x => plEq(x, a)); }
    else throw new PlErr('«in» для этого значения не поддерживается');
    return op === 'in' ? r : !r;
  }
  if (a instanceof PlObj || b instanceof PlObj) return plObjCmp(op, a, b);
  if (a == null || b == null) { if (a == null && b == null && (op === '<=' || op === '>=')) return true; throw new PlErr('нельзя сравнить None'); }
  switch (op) { case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; }
  throw new PlErr('сравнение ' + op);
}
function plBin(op, a, b) {
  if ((a instanceof PlObj || b instanceof PlObj) && !(op === '%' && typeof a === 'string')) return plObjBin(op, a, b);
  if (a !== null && typeof a === 'object' && a.plOp) { const r = a.plOp(op, b, false); if (r !== undefined) return r; }
  else if (b !== null && typeof b === 'object' && b.plOp) { const r = b.plOp(op, a, true); if (r !== undefined) return r; }
  switch (op) {
    case '+':
      if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
      if (typeof a === 'string' && typeof b !== 'string') throw new PlErr('строку нельзя сложить с числом');
      if (typeof a === 'number' && typeof b === 'string') throw new PlErr('число нельзя сложить со строкой');
      return a + b;
    case '-': if (a instanceof Set && b instanceof Set) return new Set([...a].filter(x => !b.has(x))); return a - b;
    case '*':
      if (typeof a === 'string' && typeof b === 'number') return b > 0 ? a.repeat(b) : '';
      if (typeof a === 'number' && typeof b === 'string') return a > 0 ? b.repeat(a) : '';
      return a * b;
    case '/': if (b === 0) throw new PlErr('деление на ноль'); return a / b;
    case '//': if (b === 0) throw new PlErr('деление на ноль'); return Math.floor(a / b);
    case '%': if (typeof a === 'string') return plFormat(a, b); if (b === 0) throw new PlErr('деление на ноль'); return ((a % b) + b) % b;
    case '**': return Math.pow(a, b);
    case '|': if (a instanceof Set && b instanceof Set) return new Set([...a, ...b]); return a | b;
    case '&': if (a instanceof Set && b instanceof Set) return new Set([...a].filter(x => b.has(x))); return a & b;
    case '^': if (a instanceof Set && b instanceof Set) return new Set([...[...a].filter(x => !b.has(x)), ...[...b].filter(x => !a.has(x))]); return a ^ b;
    case '<<': return a * Math.pow(2, b);
    case '>>': return Math.floor(a / Math.pow(2, b));
  }
  throw new PlErr('операция ' + op);
}
function plMethod(o, name, args, kw, G) {
  if (o instanceof Set) {
    switch (name) {
      case 'add': o.add(args[0]); return null;
      case 'remove': if (!o.delete(args[0])) throw new PlErr('нет такого значения'); return null;
      case 'discard': o.delete(args[0]); return null;
      case 'clear': o.clear(); return null;
      case 'update': for (const x of args[0] || []) o.add(x); return null;
      case 'union': return new Set([...o, ...(args[0] || [])]);
      case 'issubset': return [...o].every(x => args[0].has(x));
      case 'copy': return new Set(o);
    }
  } else if (Array.isArray(o)) {
    switch (name) {
      case 'append': o.push(args[0]); return null;
      case 'extend': for (const x of args[0] || []) o.push(x); return null;
      case 'insert': o.splice(args[0], 0, args[1]); return null;
      case 'pop': { if (!o.length) throw new PlErr('pop: список пуст'); if (!args.length) return o.pop(); const k = args[0] < 0 ? o.length + args[0] : args[0]; if (k < 0 || k >= o.length) throw new PlErr('pop: индекс вне списка'); return o.splice(k, 1)[0]; }
      case 'remove': { const i = o.findIndex(x => plEq(x, args[0])); if (i < 0) throw new PlErr('нет такого значения'); o.splice(i, 1); return null; }
      case 'index': return o.findIndex(x => plEq(x, args[0]));
      case 'count': return o.filter(x => plEq(x, args[0])).length;
      case 'copy': return o.slice();
      case 'clear': o.length = 0; return null;
      case 'sort': o.splice(0, o.length, ...plSortBy(o, kw, G)); return null;
      case 'reverse': o.reverse(); return null;
    }
  } else if (o instanceof Map) {
    switch (name) {
      case 'get': { const k = plMapKey(o, args[0]); return o.has(k) ? o.get(k) : (args.length > 1 ? args[1] : null); }
      case 'keys': return [...o.keys()];
      case 'values': return [...o.values()];
      case 'items': return [...o].map(([k, v]) => [k, v]);
      case 'pop': { const k = plMapKey(o, args[0]); const v = o.has(k) ? o.get(k) : (args.length > 1 ? args[1] : null); o.delete(k); return v; }
      case 'setdefault': { const k = plMapKey(o, args[0]); if (!o.has(k)) o.set(k, args.length > 1 ? args[1] : null); return o.get(k); }
      case 'update': { if (args[0] instanceof Map) for (const [k, v] of args[0]) plMapSet(o, k, v); else if (args[0]) for (const [k, v] of plIterOf(args[0])) plMapSet(o, k, v); if (kw) for (const [k, v] of kw) o.set(k, v); return null; }
      case 'clear': o.clear(); return null;
    }
  } else if (typeof o === 'string') return plStrMethod(o, name, args, kw);
  return plMoreMethods(o, name, args, kw, G);
}
/** isinstance(значение, int / str / list …): типы — это сами встроенные функции int, str, list … */
function plIsType(v, t) {
  if (t === PL_FUNCS.int) return typeof v === 'number' && Number.isInteger(v) || typeof v === 'boolean';
  if (t === PL_FUNCS.float) return typeof v === 'number';
  if (t === PL_FUNCS.str) return typeof v === 'string';
  if (t === PL_FUNCS.bool) return typeof v === 'boolean';
  if (t === PL_FUNCS.list || t === PL_FUNCS.tuple) return Array.isArray(v);
  if (t === PL_FUNCS.dict) return v instanceof Map;
  if (t === PL_FUNCS.set) return v instanceof Set;
  if (t === PL_FUNCS.object) return true;
  if (plIsClass(t)) return v instanceof PlObj && v.cls.pl.mro.includes(t);
  return false;
}
class PlKw { constructor(m) { this.m = m; } }   // именованные аргументы встроенных функций (sorted(key=…, reverse=True))
const plKwFn = f => { f.kwOk = true; return f; };
const plCallFn = (f, G, args) => {
  if (f instanceof PlObj) return plCallObj(f, G, args, null);
  if (f instanceof PlInert) return new PlInert(f.name + '()');
  if (f instanceof PlSpeaker) return plPySay(G, f, args.length ? args[0] : '');
  if (typeof f !== 'function') throw new PlErr('это нельзя вызвать');
  return f.plClass ? plInstantiate(f, G, args, null) : f.plUser ? plInvoke(f, G, args, null) : f.apply(G, args);
};
/** Порядок значений для sorted / sort / min / max: числа и строки как есть, списки по элементам. */
function plCmp(a, b) {
  if (a && a.plCmpFn) return plCallFn(a.plCmpFn, PL_CUR, [a.v, b.v]);
  if (a instanceof PlObj || b instanceof PlObj) return plObjCmp('<', a, b) ? -1 : plObjCmp('<', b, a) ? 1 : 0;
  if (Array.isArray(a) && Array.isArray(b)) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = plCmp(a[i], b[i]); if (c) return c; } return a.length - b.length; }
  return a < b ? -1 : a > b ? 1 : 0;
}
/** Новый отсортированный список: key — функция ключа, reverse — в обратном порядке (равные остаются в прежнем порядке, как в Python). */
function plSortBy(list, kw, G) {
  const key = kw && kw.get('key'), rev = !!kw && plTruthy(kw.get('reverse'));
  const ks = list.map(x => [key ? plCallFn(key, G, [x]) : x, x]);
  ks.sort((p, q) => rev ? plCmp(q[0], p[0]) : plCmp(p[0], q[0]));
  return ks.map(p => p[1]);
}
const plKwOf = a => (a.length && a[a.length - 1] instanceof PlKw ? a.pop().m : null);
function plExtreme(sign) {
  return plKwFn(function (...a) {
    const kw = plKwOf(a); const items = a.length === 1 ? plIterOf(a[0]) : a;
    if (!items.length) { if (kw && kw.has('default')) return kw.get('default'); throw new PlErr(sign < 0 ? 'min: пустой список' : 'max: пустой список'); }
    const key = kw && kw.get('key'); let best = items[0], bk = key ? plCallFn(key, this, [best]) : best;
    for (let i = 1; i < items.length; i++) { const k = key ? plCallFn(key, this, [items[i]]) : items[i]; if (plCmp(k, bk) * sign > 0) { best = items[i]; bk = k; } }
    return best;
  });
}
const PL_FUNCS = {
  len: v => { if (typeof v === 'string' || Array.isArray(v)) return v.length; if (v instanceof Set || v instanceof Map) return v.size; if (v instanceof PlObj) { const r = plUserCall(v, '__len__'); if (r !== undefined) return r; if (v.cls.pl.nt) return plFieldsOf(v.cls).length; } throw new PlErr('len: нет длины'); },
  int: v => { const n = typeof v === 'string' ? parseInt(v, 10) : Math.trunc(Number(v === true ? 1 : v === false ? 0 : v)); if (Number.isNaN(n)) throw new PlErr('int: не число'); return n; },
  float: v => { const n = Number(v); if (Number.isNaN(n)) throw new PlErr('float: не число'); return n; },
  str: v => plStr(v), bool: v => plTruthy(v), abs: v => Math.abs(v),
  round: (v, d) => { const k = Math.pow(10, d || 0); const r = Math.round(v * k) / k; return d ? r : Math.round(v); },
  min: plExtreme(-1), max: plExtreme(1),
  sum: (v, start) => plIterOf(v || []).reduce((x, y) => x + y, start === undefined ? 0 : start),
  sorted: plKwFn(function (v, kw) { return plSortBy(plIterOf(v), kw instanceof PlKw ? kw.m : null, this); }),
  enumerate: (v, start) => plIterOf(v).map((x, i) => [i + (start || 0), x]),
  zip: (...its) => { const ls = its.map(plIterOf); const n = ls.length ? Math.min(...ls.map(l => l.length)) : 0; return Array.from({ length: n }, (_, i) => ls.map(l => l[i])); },
  reversed: v => plIterOf(v).reverse(),
  map: function (f, ...its) { const ls = its.map(plIterOf); const n = Math.min(...ls.map(l => l.length)); return Array.from({ length: n }, (_, i) => plCallFn(f, this, ls.map(l => l[i]))); },
  filter: function (f, v) { return plIterOf(v).filter(x => plTruthy(f === null ? x : plCallFn(f, this, [x]))); },
  getattr: function (o, n, d) { if (o instanceof PlObj || plIsClass(o)) { try { return plAttr(o, n); } catch (e) { if (e instanceof PlErr && arguments.length > 2) return d; throw e; } } if (o && typeof o === 'object' && !Array.isArray(o) && !(o instanceof Map) && !(o instanceof Set) && o[n] !== undefined) return o[n]; if (arguments.length > 2) return d; throw new PlErr('у значения нет «' + n + '»'); },
  hasattr: (o, n) => (o instanceof PlObj || plIsClass(o)) ? (() => { try { plAttr(o, n); return true; } catch (e) { if (e instanceof PlErr) return false; throw e; } })() : !!o && typeof o === 'object' && !Array.isArray(o) && !(o instanceof Map) && !(o instanceof Set) && o[n] !== undefined,
  setattr: function (o, n, v) { if (o instanceof PlObj) { plObjSet(o, n, v, this); return null; } if (plIsClass(o)) { o.pl.dict[n] = v; return null; } if (!o || typeof o !== 'object' || Array.isArray(o) || o instanceof Map || o instanceof Set) throw new PlErr('нельзя присвоить «' + n + '»'); o[n] = v; return null; },
  isinstance: (v, t) => (Array.isArray(t) ? t : [t]).some(x => plIsType(v, x)),
  pow: (a, b) => Math.pow(a, b), divmod: (a, b) => { if (!b) throw new PlErr('деление на ноль'); const q = Math.floor(a / b); return [q, a - q * b]; },
  chr: n => String.fromCodePoint(n), ord: s => String(s).codePointAt(0), repr: v => plRepr(v),
  list: v => v == null ? [] : typeof v === 'string' ? [...v] : v instanceof Map ? [...v.keys()] : [...v],
  set: v => new Set(v == null ? [] : v), tuple: v => v == null ? [] : [...v], dict: () => new Map(),
  range: (a, b, s) => { if (b === undefined) { b = a; a = 0; } s = s || 1; const o = []; for (let i = a; s > 0 ? i < b : i > b; i += s) { o.push(i); if (o.length > 100000) break; } return o; },
  any: v => (v || []).some(plTruthy), all: v => (v || []).every(plTruthy),
  print: () => null, _: v => v,
};

/* ---------- вычисление ---------- */
function plEval(a, G) {
  switch (a.k) {
    case 'c': return a.v;
    case 'name': {
      const n = a.n;
      if (G.fr) { const fr = plFrameOf(G, n); if (fr) return fr.vars[n]; }
      if (Object.prototype.hasOwnProperty.call(G.vars, n)) return G.vars[n];
      if (G.fns && Object.prototype.hasOwnProperty.call(G.fns, n)) return G.fns[n];
      if (G.mods && Object.prototype.hasOwnProperty.call(G.mods, n)) return G.mods[n];
      if (n in G.names) return G.names[n];
      if (n in PL_FUNCS) return PL_FUNCS[n];
      if (n in PL_MODS) return PL_MODS[n];
      const sp = plSpeakerOf(G, n); if (sp) return sp;
      G.warn('имя «' + n + '» не определено'); return null;
    }
    case 'attr': return plAttr(plEval(a.o, G), a.n);
    case 'idx': {
      const o = plEval(a.o, G), i = plEval(a.i, G);
      if (Array.isArray(o) || typeof o === 'string') { const k = i < 0 ? o.length + i : i; if (k < 0 || k >= o.length) throw new PlErr('индекс вне списка'); return o[k]; }
      if (o instanceof Map) {
        const k = plMapKey(o, i);
        if (!o.has(k)) { if (o instanceof PlDefMap && o.factory !== null) { const v = plCallFn(o.factory, G, []); o.set(k, v); return v; } throw new PlErr('нет ключа ' + plRepr(i)); }
        return o.get(k);
      }
      if (o instanceof PlObj) { const r = plUserCall(o, '__getitem__', [i]); if (r !== undefined) return r; if (o.cls.pl.nt) return plIdx1(plObjIter(o), i); throw new PlErr('объект «' + o.cls.pl.name + '» нельзя индексировать: в классе нет __getitem__'); }
      throw new PlErr('индекс для этого значения не поддерживается');
    }
    case 'slice': {
      const o = plEval(a.o, G); if (!Array.isArray(o) && typeof o !== 'string') throw new PlErr('срез не поддерживается');
      const lo = a.lo ? plEval(a.lo, G) : null, hi = a.hi ? plEval(a.hi, G) : null, st = a.st ? plEval(a.st, G) : null;
      if (st === null || st === 1) return o.slice(lo === null ? 0 : lo, hi === null ? undefined : hi);
      const ix = plSliceIdx(o.length, lo, hi, st);
      return typeof o === 'string' ? ix.map(i => o[i]).join('') : ix.map(i => o[i]);
    }
    case 'call': return plCall(a, G);
    case 'un': { const x = plEval(a.x, G); return a.op === '-' ? -x : a.op === '+' ? +x : ~x; }
    case 'bin': return plBin(a.op, plEval(a.l, G), plEval(a.r, G));
    case 'cmp': {
      let l = plEval(a.first, G);
      for (const [op, e] of a.ops) { const r = plEval(e, G); if (!plCmpVals(op, l, r)) return false; l = r; }
      return true;
    }
    case 'and': { const l = plEval(a.l, G); return plTruthy(l) ? plEval(a.r, G) : l; }
    case 'or': { const l = plEval(a.l, G); return plTruthy(l) ? l : plEval(a.r, G); }
    case 'not': return !plTruthy(plEval(a.x, G));
    case 'if': return plTruthy(plEval(a.c, G)) ? plEval(a.a, G) : plEval(a.b, G);
    case 'list': case 'tuple': return plItems(a.items, G);
    case 'set': return new Set(plItems(a.items, G));
    case 'starred': throw new PlErr('«*» здесь не к месту');
    case 'fstr': return a.parts.map(p => typeof p === 'string' ? p : plFmtVal(plEval(p.e, G), p.conv, p.spec ? plEval({ k: 'fstr', parts: p.spec }, G) : '')).join('');
    case 'dict': {
      const m = new Map();
      for (const [k, v] of a.pairs) {
        if (k === null) { const o = plEval(v, G); if (o instanceof Map) for (const [x, y] of o) m.set(x, y); else if (o !== null && o !== undefined) throw new PlErr('«**» в словаре: нужен словарь'); }
        else plMapSet(m, plEval(k, G), plEval(v, G));
      }
      return m;
    }
    case 'comp': return plComp(a, G);
    case 'lambda': return plMakeFn('lambda', a.params, a.body, true, G);
  }
  throw new PlErr('неизвестное выражение');
}
/** Элементы списка, кортежа или множества в записи: «*имя» раскрывается в элементы. */
function plItems(items, G) {
  const out = [];
  for (const x of items) { if (x.k === 'starred') out.push(...plIterOf(plEval(x.x, G))); else out.push(plEval(x, G)); }
  return out;
}
/** Номера элементов среза [lo:hi:st] по правилам Python (отрицательные границы и шаг). */
function plSliceIdx(n, lo, hi, st) {
  st = st === null || st === undefined ? 1 : st;
  if (!st) throw new PlErr('шаг среза не может быть нулём');
  const cl = (v, dflt, lowB, upB) => v === null || v === undefined ? dflt : Math.min(Math.max(v < 0 ? v + n : v, lowB), upB);
  const out = [];
  if (st > 0) for (let i = cl(lo, 0, 0, n), e = cl(hi, n, 0, n); i < e; i += st) out.push(i);
  else for (let i = cl(lo, n - 1, -1, n - 1), e = cl(hi, -1, -1, n - 1); i > e; i += st) out.push(i);
  return out;
}
/** Что можно перебирать в for: список, строка, множество, словарь (ключи); всегда новый список. */
function plIterOf(v) {
  if (Array.isArray(v)) return v.slice();
  if (typeof v === 'string') return [...v];
  if (v instanceof Set) return [...v];
  if (v instanceof Map) return [...v.keys()];
  if (v instanceof PlObj) return plObjIter(v);
  if (v instanceof PlIter) { const r = v.items.slice(v.i); v.i = v.items.length; return r; }
  throw new PlErr('по этому значению нельзя перебирать');
}
function plTargetNames(t, out) {
  if (t.k === 'name') out.push(t.n); else if (t.k === 'starred') plTargetNames(t.x, out); else if (t.k === 'tuple' || t.k === 'list') t.items.forEach(x => plTargetNames(x, out));
  return out;
}
/** [e for x in … if …], {e for …}, {k: v for …}: переменные цикла после вычисления возвращаются как были. */
function plComp(a, G) {
  const names = []; a.clauses.forEach(c => plTargetNames(c.target, names));
  const sc = G.fr ? G.fr.vars : G.vars;       // в функции переменные цикла живут среди её локальных
  const has = n => Object.prototype.hasOwnProperty.call(sc, n);
  const saved = names.map(n => [n, has(n), sc[n]]);
  const out = [];
  const run = ci => {
    if (ci === a.clauses.length) { out.push(a.kind === 'dict' ? [plEval(a.e, G), plEval(a.v, G)] : plEval(a.e, G)); if (out.length > 100000) throw new PlErr('список слишком длинный'); return; }
    const c = a.clauses[ci];
    for (const x of plIterOf(plEval(c.iter, G))) { plAssign(c.target, x, G); if (c.conds.every(k => plTruthy(plEval(k, G)))) run(ci + 1); }
  };
  try { run(0); } finally { for (const [n, had, v] of saved) { if (had) sc[n] = v; else delete sc[n]; } }
  return a.kind === 'set' ? new Set(out) : a.kind === 'dict' ? new Map(out) : out;
}
function plAttr(o, n) {
  if (o == null) throw new PlErr('у None нет «' + n + '»');
  if (o instanceof PlObj) return plObjGet(o, n);
  if (plIsClass(o)) return plClsAttr(o, n);
  if (o instanceof PlSuper) return plSuperGet(o, n);
  if (o instanceof PlInert) return new PlInert(o.name + '.' + n);
  if (typeof o === 'function') { if (o.ns && n in o.ns) return o.ns[n]; if (n === '__name__') return o.pl ? o.pl.name : o.name; }
  if (typeof o === 'object' && !(o instanceof Map) && !(o instanceof Set) && !Array.isArray(o)) { const v = o[n]; return v === undefined ? null : v; }
  throw new PlErr('у значения нет «' + n + '»');
}
/** Кадр вызова функции, в котором имя локальное (с учётом вложенных функций); null — имя глобальное. */
function plFrameOf(G, n) {
  for (let f = G.fr; f; f = f.up) {
    if (f.globals.has(n)) return null;
    if (Object.prototype.hasOwnProperty.call(f.vars, n)) return f;
  }
  return null;
}
/** Запись имени: в функции — в её локальные (если не объявлено global), иначе в переменные игры. */
function plSetName(G, n, v) {
  if (G.fr && !G.fr.globals.has(n)) {
    if (G.fr.nonlocals && G.fr.nonlocals.has(n)) {         // nonlocal: имя из объемлющей функции
      for (let f = G.fr.up; f; f = f.up) if (!f.isClass && Object.prototype.hasOwnProperty.call(f.vars, n)) { f.vars[n] = v; return; }
      G.vars[n] = v; return;
    }
    G.fr.vars[n] = v;
  } else G.vars[n] = v;
}
class PlRet { constructor(v) { this.v = v; } }
/** Функции, которые у плеера свои (открытие концовок и достижений): одноимённые def из служебных файлов «Карты новеллы» их не заменяют, иначе плеер перестал бы видеть открытые концовки. */
const PL_NATIVE = new Set(['reach_ending', 'is_unlocked', 'endings_count', 'endings_total', 'vn_grant', 'vn_check_progress', 'vn_ach_has', 'vn_ach_count']);   // return из функции (не Error: try/except его не перехватывает)
const PL_MAX_DEPTH = 120, PL_MAX_CALLS = 400000;
/** Функция, заданная в сценарии (def или lambda): настоящая JS-функция, поэтому её можно хранить в переменных и передавать как значение. */
function plMakeFn(name, params, body, isExpr, G) {
  const ps = params.map(q => ({ n: q.n, star: q.star, has: !!q.d, dv: q.d ? plEval(q.d, G) : undefined }));
  const f = function (...args) { return plInvoke(f, this, args, null); };
  f.plUser = true; f.pl = { name, params: ps, body, isExpr, up: G.fr && G.fr.isClass ? G.fr.up : G.fr || null };   // тело класса для методов не виден: их окружение — то, где стоит class
  return f;
}
/** Вызов пользовательской функции: свои локальные, позиционные и именованные аргументы, *args/**kw, значения по умолчанию. */
function plInvoke(fn, G, args, kw) {
  const d = fn.pl, loc = Object.create(null);
  if (fn.plBound) args = [fn.plSelf].concat(args);       // метод, привязанный к объекту: self идёт первым аргументом
  const fname = d.owner && d.name !== 'lambda' ? d.owner.pl.name + '.' + d.name : d.name;
  if (((G.depth | 0) >= PL_MAX_DEPTH)) throw new PlErr('функция «' + fname + '» вызывает себя слишком глубоко');
  if (!G.depth) G.calls = 0;
  if ((G.calls = (G.calls | 0) + 1) > PL_MAX_CALLS) throw new PlErr('слишком много вызовов функций за один шаг');
  const given = new Set();
  let ai = 0, rest = null, kwrest = null, star = null;
  for (const q of d.params) {
    if (q.star === 1) { star = q; if (q.n) { rest = []; loc[q.n] = rest; } continue; }
    if (q.star === 2) { kwrest = new Map(); loc[q.n] = kwrest; continue; }
    if (!star && ai < args.length) { loc[q.n] = args[ai++]; given.add(q.n); }
    else if (q.has) loc[q.n] = q.dv;
  }
  if (ai < args.length) { if (!star) throw new PlErr('«' + fname + '»: лишних аргументов — ' + (args.length - ai)); if (rest) rest.push(...args.slice(ai)); }
  if (kw) for (const [k, v] of kw) {
    if (d.params.some(x => x.star === 0 && x.n === k)) { if (given.has(k)) throw new PlErr('«' + fname + '»: аргумент «' + k + '» задан дважды'); loc[k] = v; given.add(k); }
    else if (kwrest) kwrest.set(k, v);
    else throw new PlErr('«' + fname + '»: нет параметра «' + k + '»');
  }
  for (const q of d.params) if (q.star === 0 && !q.has && !given.has(q.n)) throw new PlErr('«' + fname + '»: не передан аргумент «' + q.n + '»');
  const saved = G.fr;
  G.fr = { vars: loc, globals: new Set(), up: d.up, owner: d.owner || null, self: args[0] }; G.depth = (G.depth | 0) + 1;
  try {
    if (d.isExpr) return plEval(d.body, G);
    plExecAll(d.body, G);
    return null;
  } catch (e) {
    if (e instanceof PlRet) return e.v;
    if (e instanceof PlErr && !(e instanceof PlBrk) && !(e instanceof PlCont) && !e.inFn) { e.message = (d.name === 'lambda' ? 'в lambda: ' : (d.owner ? 'в методе «' : 'в функции «') + fname + '»: ') + e.message; e.inFn = true; }   // замечание называет функцию, в которой случился сбой
    throw e;
  } finally { G.fr = saved; G.depth--; }
}
function plCall(a, G) {
  const args = [];
  for (const x of a.a) { if (x.k === 'star') args.push(...plIterOf(plEval(x.x, G))); else args.push(plEval(x, G)); }
  let kw = a.kw && Object.keys(a.kw).length ? Object.entries(a.kw).map(([k, e]) => [k, plEval(e, G)]) : null;
  if (a.kws && a.kws.length) for (const e of a.kws) { const m = plEval(e, G); if (!(m instanceof Map)) throw new PlErr('после «**» нужен словарь'); kw = (kw || []).concat([...m]); }
  let fn;
  if (a.f.k === 'attr') {
    const o = plEval(a.f.o, G);
    if (o instanceof Set || o instanceof Map || Array.isArray(o) || typeof o === 'string') return plMethod(o, a.f.n, args, kw && new Map(kw), G);
    fn = plAttr(o, a.f.n);
  } else fn = plEval(a.f, G);
  if (fn instanceof PlObj) return plCallObj(fn, G, args, kw);
  if (fn instanceof PlInert) return new PlInert(fn.name + '()');
  if (fn instanceof PlSpeaker) return plPySay(G, fn, args.length ? args[0] : '');
  if (typeof fn !== 'function') throw new PlErr(a.f.k === 'attr' ? '«' + a.f.n + '» нельзя вызвать' : 'это нельзя вызвать');
  if (fn.plClass) return plInstantiate(fn, G, args, kw);
  if (fn.plUser) return plInvoke(fn, G, args, kw);
  if (kw && fn.kwOk) args.push(new PlKw(new Map(kw)));
  try { return fn.apply(G, args); } catch (e) { if (e instanceof TypeError || e instanceof RangeError) throw new PlErr(plJsErr(e, a.f.k === 'name' ? a.f.n : a.f.k === 'attr' ? (a.f.o.k === 'name' ? a.f.o.n + '.' : '') + a.f.n : '')); throw e; }
}
function plAssign(t, v, G) {
  if (t.k === 'name') { plSetName(G, t.n, v); return; }
  if (t.k === 'attr') { const o = plEval(t.o, G); if (o instanceof PlObj) { plObjSet(o, t.n, v, G); return; } if (plIsClass(o)) { o.pl.dict[t.n] = v; return; } if (o && typeof o === 'object' && !(o instanceof Map) && !(o instanceof Set) && !Array.isArray(o)) { o[t.n] = v; return; } throw new PlErr('нельзя присвоить «' + t.n + '»'); }
  if (t.k === 'idx') {
    const o = plEval(t.o, G), i = plEval(t.i, G);
    if (Array.isArray(o)) { o[i < 0 ? o.length + i : i] = v; return; }
    if (o instanceof Map) { plMapSet(o, i, v); return; }
    if (o instanceof PlObj) { if (plUserCall(o, '__setitem__', [i, v]) === undefined) throw new PlErr('объекту «' + o.cls.pl.name + '» нельзя присвоить по индексу: в классе нет __setitem__'); return; }
    throw new PlErr('нельзя присвоить по индексу');
  }
  if (t.k === 'slice') {
    const o = plEval(t.o, G); if (!Array.isArray(o)) throw new PlErr('присвоить срезу можно только в списке');
    const lo = t.lo ? plEval(t.lo, G) : null, hi = t.hi ? plEval(t.hi, G) : null, st = t.st ? plEval(t.st, G) : null, src = plIterOf(v);
    if (st === null || st === 1) { const ix = plSliceIdx(o.length, lo, hi, 1); const a0 = ix.length ? ix[0] : Math.min(Math.max(lo === null ? 0 : lo < 0 ? lo + o.length : lo, 0), o.length); o.splice(a0, ix.length, ...src); return; }
    const ix = plSliceIdx(o.length, lo, hi, st); if (ix.length !== src.length) throw new PlErr('срез с шагом: нужно ровно ' + ix.length + ' значений, а дано ' + src.length);
    ix.forEach((i, k) => { o[i] = src[k]; }); return;
  }
  if (t.k === 'tuple' || t.k === 'list') {
    const arr = plIterOf(v), si = t.items.findIndex(x => x.k === 'starred');
    if (si < 0) { if (arr.length !== t.items.length) throw new PlErr('число значений не совпадает: ждали ' + t.items.length + ', получили ' + arr.length); t.items.forEach((x, i) => plAssign(x, arr[i], G)); return; }
    const after = t.items.length - si - 1;
    if (arr.length < t.items.length - 1) throw new PlErr('значений мало: нужно хотя бы ' + (t.items.length - 1) + ', получили ' + arr.length);
    t.items.forEach((x, i) => { if (i < si) plAssign(x, arr[i], G); else if (i === si) plAssign(x.x, arr.slice(si, arr.length - after), G); else plAssign(x, arr[arr.length - (t.items.length - i)], G); });
    return;
  }
  throw new PlErr('нельзя присвоить');
}
class PlInputSig { constructor(info) { this.info = info; } }   // renpy.input при живом вводе: оператор прерывается, плеер спрашивает игрока и выполняет его заново (не Error, как PlJumpSig)
class PlJumpSig { constructor(k, name) { this.k = k; this.name = name; } }   // renpy.jump / renpy.call: выход из python-кода к метке (не Error, как PlRndFork)
class PlBrk extends PlErr { }
class PlCont extends PlErr { }
const plExecAll = (list, G) => { for (const x of list) plExec(x, G); };
/** Тело цикла: true — досрочно выйти (break), false — идти дальше (в том числе после continue). */
const PL_MAX_OPS = 2000000;
function plLoopBody(list, G) {
  if ((G.ops = (G.ops | 0) + 1) > PL_MAX_OPS) throw new PlErr('слишком много кругов цикла за один шаг');   // вложенные циклы не должны подвесить программу
  try { plExecAll(list, G); } catch (e) { if (e instanceof PlBrk) return true; if (e instanceof PlCont) return false; throw e; }
  return false;
}
/** with выражение [as имя], …: тело выполняется между __enter__ и __exit__ (у чужих значений, например открытых файлов, их просто нет). */
function plWith(st, G) {
  const ctxs = []; let thrown = null;
  try {
    for (const it of st.items) {
      const v = plEval(it.e, G); let val = v;
      if (v instanceof PlObj) { const r = plUserCall(v, '__enter__', []); if (r !== undefined) val = r; }
      ctxs.push(v);
      if (it.as) plAssign(it.as, val, G);
    }
    plExecAll(st.body, G);
  } catch (e) { thrown = e; }
  const real = thrown instanceof Error && !(thrown instanceof PlBrk) && !(thrown instanceof PlCont);
  for (let i = ctxs.length - 1; i >= 0; i--) {
    if (!(ctxs[i] instanceof PlObj)) continue;
    try {
      const r = plUserCall(ctxs[i], '__exit__', real ? [null, String(thrown.message || thrown), null] : [null, null, null]);
      if (real && r !== undefined && plTruthy(r)) { thrown = null; }            // __exit__ вернул True: ошибка подавлена, как в Python
    } catch (e2) { if (!thrown) thrown = e2; }
  }
  if (thrown) throw thrown;
}
function plExec(st, G) {
  switch (st.k) {
    case 'nop': return;
    case 'pyif': {
      for (const b of st.branches) if (plTruthy(plEval(b.cond, G))) { plExecAll(b.body, G); return; }
      if (st.other) plExecAll(st.other, G);
      return;
    }
    case 'pywhile': { let n = 0; while (plTruthy(plEval(st.cond, G))) { if (++n > 100000) throw new PlErr('цикл while не кончается'); if (plLoopBody(st.body, G)) break; } return; }
    case 'pyfor': { for (const x of plIterOf(plEval(st.iter, G))) { plAssign(st.target, x, G); if (plLoopBody(st.body, G)) break; } return; }
    case 'break': throw new PlBrk('break вне цикла');
    case 'continue': throw new PlCont('continue вне цикла');
    case 'expr': plEval(st.e, G); return;
    case 'seq': plExecAll(st.stmts, G); return;
    case 'pywith': plWith(st, G); return;
    case 'assign': { const v = plEval(st.value, G); for (const t of st.targets) plAssign(t, plClone(v) === v ? v : v, G); return; }
    case 'aug': { const cur = plEval(st.target, G); plAssign(st.target, plBin(st.op, cur, plEval(st.value, G)), G); return; }
    case 'pydef': { if (!G.fr && PL_NATIVE.has(st.name)) return; const f = plMakeFn(st.name, st.params, st.body, false, G); plStore(G, st.name, plDecorate(f, st.dec, G)); return; }
    case 'pyclass': plStore(G, st.name, plRunClass(st, G)); return;
    case 'annassign': {
      if (G.fr && G.fr.isClass) (G.fr.fields || (G.fr.fields = [])).push(st.name);          // поле класса: для @dataclass
      if (st.value) plSetName(G, st.name, plEval(st.value, G));
      return;
    }
    case 'pyret': throw new PlRet(st.e ? plEval(st.e, G) : null);
    case 'global': if (G.fr) for (const n of st.names) { G.fr.globals.add(n); delete G.fr.vars[n]; } return;
    case 'nonlocal': if (G.fr) { if (!G.fr.nonlocals) G.fr.nonlocals = new Set(); for (const n of st.names) { G.fr.nonlocals.add(n); delete G.fr.vars[n]; } } return;
    case 'import': plDoImport(st, G); return;
    case 'raise': throw new PlErr('исключение' + (st.text ? ': ' + st.text : ''));
    case 'assert': if (!plTruthy(plEval(st.e, G))) throw new PlErr('assert: ' + (st.msg ? plStr(plEval(st.msg, G)) : 'условие не выполнено')); return;
    case 'del': for (const t of st.targets) plDel(t, G); return;
    case 'pytry': {
      let err = null;
      try {
        try { plExecAll(st.body, G); } catch (e) { if (!(e instanceof Error) || e instanceof PlBrk || e instanceof PlCont || !st.handlers.length) throw e; err = e; }
        if (err) { const h = st.handlers[0]; if (h.as) plSetName(G, h.as, String(err.message || err)); plExecAll(h.body, G); }
        else if (st.other) plExecAll(st.other, G);
      } finally { if (st.fin) plExecAll(st.fin, G); }
      return;
    }
  }
}
/** Имя функции или класса: в функции и теле класса — локальное, на верхнем уровне — в G.fns (отдельно от переменных игры). */
function plStore(G, name, v) {
  if (G.fr) G.fr.vars[name] = v; else { if (!G.fns) G.fns = {}; G.fns[name] = v; delete G.vars[name]; }
}
/** @staticmethod, @classmethod, @property, @имя.setter; остальные декораторы плееру не нужны. */
function plDecorate(f, decs, G) {
  let v = f;
  if (!decs || !decs.length) return v;
  const inClass = !!(G.fr && G.fr.isClass);
  for (const d of decs.slice().reverse()) {
    if (d === 'staticmethod') f.plKind = 'static';
    else if (d === 'classmethod') f.plKind = 'class';
    else if (inClass && (d === 'property' || d === 'cached_property' || d === 'functools.cached_property')) v = new PlProp(f);
    else if (inClass && /\.(setter|getter)$/.test(d)) {
      const cur = G.fr.vars[d.replace(/\.\w+$/, '')];
      if (cur instanceof PlProp) { if (/setter$/.test(d)) cur.set = f; v = cur; }
    }
  }
  return v;
}
function plRunClass(st, G) {
  const bases = [];
  for (const b of st.bases) {                      // не-классы (object, renpy.Displayable, Exception …) тихо пропускаются
    const m = G.mute; G.mute = true; let v = null;
    try { v = plEval(b, G); } catch (e) { v = null; } finally { G.mute = m; }
    if (plIsClass(v) && !bases.includes(v)) bases.push(v);
  }
  const fr = { vars: Object.create(null), globals: new Set(), up: G.fr || null, isClass: true };
  const saved = G.fr; G.fr = fr;
  try { plExecAll(st.body, G); } finally { G.fr = saved; }
  const cls = plMakeClass(st.name, bases, fr.vars);
  if (fr.fields && (st.dec || []).some(d => /(^|\.)dataclass$/.test(d))) cls.pl.fields = fr.fields;
  return cls;
}
function plDel(t, G) {
  if (t.k === 'name') { const fr = G.fr && plFrameOf(G, t.n); if (fr) delete fr.vars[t.n]; else delete G.vars[t.n]; return; }
  if (t.k === 'idx') {
    const o = plEval(t.o, G), i = plEval(t.i, G);
    if (Array.isArray(o)) { const k = i < 0 ? o.length + i : i; if (k < 0 || k >= o.length) throw new PlErr('индекс вне списка'); o.splice(k, 1); return; }
    if (o instanceof Map) { const k = plMapKey(o, i); if (!o.has(k)) throw new PlErr('нет ключа ' + plRepr(i)); o.delete(k); return; }
    if (o instanceof PlObj && plUserCall(o, '__delitem__', [i]) !== undefined) return;
    throw new PlErr('del по индексу для этого значения не поддерживается');
  }
  if (t.k === 'slice') {
    const o = plEval(t.o, G); if (!Array.isArray(o)) throw new PlErr('del по срезу: только для списка');
    const ix = plSliceIdx(o.length, t.lo ? plEval(t.lo, G) : null, t.hi ? plEval(t.hi, G) : null, t.st ? plEval(t.st, G) : null);
    for (const i of ix.slice().sort((a, b) => b - a)) o.splice(i, 1);
    return;
  }
  if (t.k === 'attr') { const o = plEval(t.o, G); if (o instanceof PlObj) { if (!(t.n in o.d)) throw new PlErr('у объекта «' + o.cls.pl.name + '» нет поля «' + t.n + '»'); delete o.d[t.n]; return; } if (o && typeof o === 'object') { delete o[t.n]; return; } }
  throw new PlErr('del: нельзя удалить');
}

/* ---------- 2. разбор сценария ---------- */
const PL_NOT_SPEAKER = new Set('label scene show hide play stop queue with menu jump call return if elif else while for pass python init define default image transform screen style voice window pause nvl narrator extend centered vcentered renpy translate layeredimage camera on at as behind onlayer zorder expression not rpy testcase'.split(' '));
function plStripComment(s) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; }
    else if (c === '"' || c === "'") q = c;
    else if (c === '#') return s.slice(0, i);
  }
  return s;
}
/** Одна физическая строка: убирает комментарий, тройные кавычки превращает в обычные (внутренние кавычки экранируются).
 *  st = { dep, tri, q, cont } переходит из строки в строку: незакрытые скобки, тройные кавычки, «\\» в конце. */
function plScanPhys(line, st) {
  let o = '', q = st.q || null, i = 0; const n = line.length;
  st.cont = false;
  if (st.tri || q) { while (i < n && /\s/.test(line[i])) i++; }
  while (i < n) {
    const c = line[i];
    if (st.tri) {
      if (c === '\\' && i + 1 < n) { o += c + line[i + 1]; i += 2; continue; }
      if (line.startsWith(st.tri, i)) { o += '"'; st.tri = null; i += 3; continue; }
      o += c === '"' ? '\\"' : c; i++; continue;
    }
    if (q) { o += c; if (c === '\\' && i + 1 < n) { o += line[i + 1]; i += 2; continue; } if (c === q) q = null; i++; continue; }
    if (c === '"' || c === "'") {
      if (line.startsWith(c + c + c, i)) { st.tri = c + c + c; o += '"'; i += 3; continue; }
      q = c; o += c; i++; continue;
    }
    if (c === '#') break;
    if (c === '(' || c === '[' || c === '{') st.dep++;
    else if (c === ')' || c === ']' || c === '}') { if (st.dep > 0) st.dep--; }
    o += c; i++;
  }
  st.q = q;   // обычная строка в кавычках, как и в Ren'Py, может продолжаться на следующей строке
  if (!st.tri && !q && /\\\s*$/.test(o)) { o = o.replace(/\\\s*$/, ''); st.cont = true; }
  return o;
}
/** Логические строки файла: команда на нескольких строках (скобки, «\\» в конце, тройные кавычки) склеивается в одну.
 *  Если склеить не вышло (скобка так и не закрылась до следующего label / define / init … или за 3000 строк), берётся только первая строка. */
function plLogicalLines(text, file) {
  const raw = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(r => r.replace(/\t/g, '    '));
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const st = { dep: 0, tri: null, q: null, cont: false };
    let body = plScanPhys(raw[i], st), j = i + 1;
    const ind0 = raw[i].length - raw[i].trimStart().length;
    while ((st.dep > 0 || st.tri || st.q || st.cont) && j < raw.length && j - i < 3000) {
      // скобка, не закрытая до следующего label / define / init …, не закроется уже никогда: дальше не идём (иначе она съела бы полфайла)
      if (!st.tri && raw[j].length - raw[j].trimStart().length <= ind0 && /^\s*(?:label|define|default|init|screen|transform|image|style|python|menu|translate)\b/.test(raw[j])) break;
      const piece = plScanPhys(raw[j], st);
      if (piece.trim()) body = body.replace(/\s+$/, '') + ' ' + piece.trim();
      j++;
    }
    const no = i + 1;
    if (st.dep > 0 || st.tri || st.q || st.cont) { j = i + 1; body = plScanPhys(raw[i], { dep: 0, tri: null, q: null, cont: false }); }
    body = body.replace(/\s+$/, '');
    if (body.trim()) {
      const ind = body.length - body.trimStart().length;
      let head = body.trim(), colon = false;
      if (head.endsWith(':')) { colon = true; head = head.slice(0, -1).trimEnd(); }
      out.push({ ind, head, colon, no, file });
    }
    i = j - 1;
  }
  return out;
}
/** Строка в кавычках в начале текста: { value, end } или null. */
function plStrAt(s, from = 0) {
  const q = s[from]; if (q !== '"' && q !== "'") return null;
  let out = '';
  for (let i = from + 1; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { const nx = s[i + 1]; if (nx === 'n') out += '\n'; else if (nx === 't') out += '\t'; else out += nx; i++; continue; }
    if (c === q) return { value: out, end: i + 1 };
    out += c;
  }
  return null;
}
const plUnwrapTr = s => s.replace(/(^|[^\w.])_\(\s*((["'])(?:\\.|(?!\3).)*\3)\s*\)/g, '$1$2');
function plParseSay(head) {
  const s = plUnwrapTr(head);
  const qi = s.search(/["']/); if (qi < 0) return null;
  const pre = s.slice(0, qi).trim();
  let who = '', attrs = [];
  if (pre) {
    if (!/^[A-Za-z_À-￿][\wÀ-￿]*(?:\s+[\w@.-]+)*$/.test(pre)) return null;
    const w = pre.split(/\s+/); who = w[0]; attrs = w.slice(1);
    if (PL_NOT_SPEAKER.has(who) && who !== 'centered' && who !== 'extend' && who !== 'vcentered') return null;
  }
  const str = plStrAt(s, qi); if (!str) return null;
  const rest = s.slice(str.end).trim();
  if (rest && !/^(?:with\s+[\w.]+\s*)?(?:id\s+\w+\s*)?(?:nointeract\s*)?(?:\(.*\)\s*)?$/.test(rest)) return null;
  return { who, attrs, text: str.value };
}
function plParseShow(kw, rest0) {
  let rest = rest0.trim(), trans = null, m;
  if ((m = /\s+with\s+([A-Za-z_][\w.]*(?:\([^)]*\))?)\s*$/.exec(' ' + rest))) { trans = m[1].replace(/\(.*$/, ''); rest = (' ' + rest).slice(0, m.index).trim(); }
  if (/^(?:text|screen|layer)\b/.test(rest)) return { k: 'nop' };
  let expr = null;
  if ((m = /^expression\s+(["'])((?:\\.|(?!\1).)*)\1/.exec(rest))) { expr = m[2]; rest = rest.slice(m[0].length).trim(); rest = 'expr ' + rest; }
  const stop = /\b(?:at|as|behind|onlayer|zorder)\b/;
  const i = rest.search(stop);
  const namePart = (i < 0 ? rest : rest.slice(0, i)).trim();
  let words = namePart.split(/\s+/).filter(Boolean), tag = null, at = [];
  if (expr != null) words = [expr];
  const tail = i < 0 ? '' : rest.slice(i);
  if ((m = /\bas\s+([A-Za-z_]\w*)/.exec(tail))) tag = m[1];
  if ((m = /\bat\s+(.+?)(?=\s+(?:as|behind|onlayer|zorder)\b|$)/.exec(tail))) at = m[1].split(',').map(x => x.trim().replace(/\(.*$/, '')).filter(Boolean);
  return { k: kw, words, tag, at, trans, expr: expr != null };
}
function plStmtFrom(head, L, ctx) {
  if (head[0] === '$') return { k: 'py', code: head.slice(1).trim(), line: L.no, file: L.file };
  const m = /^([A-Za-z_]\w*)\b\s*(.*)$/.exec(head);
  const kw = m ? m[1] : '', rest = m ? m[2] : '';
  switch (kw) {
    case 'jump': { const e = /^expression\s+(.+)$/.exec(rest); return e ? { k: 'jump', expr: plParseSafe(e[1], ctx, L) } : { k: 'jump', target: rest.trim() }; }
    case 'call': {
      if (/^screen\b/.test(rest)) return { k: 'nop' };
      const e = /^expression\s+(.+?)(?:\s+pass\b.*)?$/.exec(rest);
      if (e) return { k: 'call', expr: plParseSafe(e[1].replace(/\s+from\s+\w+\s*$/, ''), ctx, L) };
      const t = /^([A-Za-z_][\w.]*)/.exec(rest); return t ? { k: 'call', target: t[1] } : { k: 'nop' };
    }
    case 'return': return { k: 'return' };
    case 'pass': return { k: 'nop' };
    case 'scene': case 'show': case 'hide': {
      if (kw === 'hide') { const w = rest.trim().split(/\s+/)[0]; const wm = /\bwith\s+([\w.]+)\s*$/.exec(rest); return w ? { k: 'hide', tag: w, trans: wm ? wm[1] : null } : { k: 'nop' }; }
      if (kw === 'scene' && !rest.trim()) return { k: 'scene', words: [], at: [], trans: null };
      return plParseShow(kw, rest);
    }
    case 'with': { const t = rest.trim().replace(/\(.*$/, ''); return t && t !== 'None' ? { k: 'with', trans: t } : { k: 'nop' }; }
    case 'play': case 'queue': {
      const p = /^(\w+)\s+(?:\[\s*)?(["'])((?:\\.|(?!\2).)*)\2(.*)$/.exec(rest);
      return p ? { k: 'play', ch: p[1], file: p[3], loop: !/\bnoloop\b/.test(p[4]), queue: kw === 'queue' } : { k: 'nop' };
    }
    case 'stop': { const p = /^(\w+)/.exec(rest); return p ? { k: 'stop', ch: p[1] } : { k: 'nop' }; }
    case 'voice': { const s = plStrAt(rest.trim()); return s ? { k: 'play', ch: 'voice', file: s.value, loop: false } : { k: 'nop' }; }
    case 'pause': { const n = rest.trim(); return { k: 'pause', secs: n ? plParseSafe(n, ctx, L) : null }; }
    case 'nvl': return /^clear\b/.test(rest.trim()) ? { k: 'nvlclear' } : { k: 'nop' };         // nvl clear очищает страницу; nvl show / hide страницу не меняют
    case 'window': case 'camera': case 'on': case 'rpy': return { k: 'nop' };
    case 'define': case 'default': return plDefine(kw, rest, ctx, L);
    case 'image': return plImage(rest, ctx);
    case 'python': return { k: 'nop' };
  }
  const say = plParseSay(head);
  if (say) return { k: 'say', who: say.who, text: say.text, line: L.no, file: L.file };
  return { k: 'unknown', text: head, line: L.no };
}
function plParseSafe(src, ctx, L) {
  try { return plParseExpr(src); } catch (e) { ctx.warn('строка ' + (L ? L.no : '?') + ': ' + (e.message || e)); return null; }
}
function plDefine(kw, rest, ctx, L) {
  const m = /^(?:(-?\d+)\s+)?([A-Za-z_][\w.]*)\s*=\s*(.*)$/.exec(rest);
  if (!m) return { k: 'nop' };
  const name = m[2], expr = m[3], prio = m[1] ? +m[1] : 0;
  const ch = /^(?:renpy\.)?(?:Dynamic|NVL|ADV)?Character\s*\(([\s\S]*)\)\s*$/.exec(expr);
  if (ch) {
    const body = ch[1];
    const nm = plStrAt(plUnwrapTr(body).trim());
    const dyn = /^(?:renpy\.)?DynamicCharacter/.test(expr);          // DynamicCharacter("player"): имя берётся из переменной, значит, в тексте это [player]
    const col = /\bcolor\s*=\s*(["'])([^"']+)\1/.exec(body), wc = /\bwhat_color\s*=\s*(["'])([^"']+)\1/.exec(body);
    ctx.chars.set(name, { name: nm ? (dyn ? '[' + nm.value + ']' : nm.value) : (/^\s*None\b/.test(body) ? '' : name), color: col ? col[2] : '', whatColor: wc ? wc[2] : '', nvl: /^(?:renpy\.)?NVLCharacter/.test(expr) || /\bkind\s*=\s*nvl\b/.test(body) });     // nvl: реплики копятся на странице до «nvl clear»
    return { k: 'nop' };
  }
  if (name === 'persistent.endings' || name.startsWith('persistent.vn_') || name.startsWith('config.') || name.startsWith('gui.') || name.startsWith('preferences.') || name.startsWith('build.')) return { k: 'nop' };
  // «define bubble.frame = …», «define audio.t1 = …»: поля чужих пространств имён (в стандартном gui.rpy их десяток); плеер им не пользуется
  if (name.includes('.') && !name.startsWith('persistent.')) return { k: 'nop' };
  // «define slow = Dissolve(1.0)», «default x = Frame(…)»: классы показа и переходов Ren'Py плеер не строит, а по имени (with slow) он их находит и так;
  // а «default hero = Hero()» — это класс из самого проекта: вычисляется, и если вычислить нельзя, молча пропускается (soft)
  if (/^[A-Z][A-Za-z0-9_]*\s*\(/.test(expr)) {
    let ast = null; try { ast = plParseExpr(expr); } catch (e) { ast = null; }
    return ast ? { k: 'init', name, ast, once: kw === 'default', prio, soft: true } : { k: 'nop' };
  }
  const ast = plParseSafe(expr, ctx, L);
  return ast ? { k: 'init', name, ast, once: kw === 'default', prio } : { k: 'nop' };
}
function plImage(rest, ctx) {
  const m = /^([^=]+?)\s*=\s*(.+)$/.exec(rest);
  if (!m) return { k: 'nop' };
  const name = m[1].trim().replace(/\s+/g, ' '), ex = m[2].trim();
  let def, s;
  if ((s = plStrAt(ex)) && s.end === ex.length) def = /^#[0-9a-fA-F]{3,8}$/.test(s.value) ? { kind: 'solid', color: s.value } : { kind: 'file', path: s.value };
  else {
    const sol = /Solid\(\s*(["'])([^"']+)\1([^)]*)\)/.exec(ex), txt = /Text\(\s*(["'])((?:\\.|(?!\1).)*)\1/.exec(ex);
    if (sol && txt) def = { kind: 'ph', color: sol[2], label: txt[2].replace(/\\n/g, '\n'), sprite: /xsize\s*=/.test(sol[3]) };
    else if (sol) def = { kind: 'solid', color: sol[2] };
    else def = { kind: 'ph', color: null, label: name, sprite: null };
  }
  def.name = name;
  ctx.images.set(name, def);
  return { k: 'nop' };
}

/** Разбор всех файлов: { labels, images, chars, inits, warns } */
function plParseScript(files) {
  const prog = { labels: new Map(), images: new Map(), chars: new Map(), inits: [], warns: [], xforms: new Set() };
  const ctx = { warn: m => prog.warns.push(m), chars: prog.chars, images: prog.images };
  for (const f of files) {
    const lines = plLogicalLines(f.text, f.path);
    if (/renpy\.input\b/.test(f.text)) prog.usesInput = true;
    const pos = { i: 0 };
    const top = plBlock(lines, pos, 0, ctx, prog, true);
    const gen = /Сгенерировано «Картой новеллы»|Generated by Story Map/.test(String(f.text || '').slice(0, 600));    // файл собран самой программой (концовки, достижения, галерея)
    for (const s of top) if (s.k === 'init') { if (gen) s.gen = true; prog.inits.push(s); }
  }
  prog.inits.sort((a, b) => (a.once ? 1 : 0) - (b.once ? 1 : 0) || (a.prio | 0) - (b.prio | 0));    // init -1 раньше init 0: порядок Ren'Py (при равных приоритетах — порядок файлов); все default — после всех init и define
  for (const nm of ['black', 'white']) if (!prog.images.has(nm)) prog.images.set(nm, { kind: 'solid', color: nm === 'black' ? '#000' : '#fff', name: nm });
  return prog;
}
function plBlock(lines, pos, indent, ctx, prog, topLevel, mode) {
  const out = [];
  let prevLabel = null;
  while (pos.i < lines.length) {
    const L = lines[pos.i];
    if (L.ind < indent) break;
    if (L.ind > indent) { pos.i++; continue; }
    pos.i++;
    let body = null;
    const child = () => { const nx = lines[pos.i]; return nx && nx.ind > L.ind ? nx.ind : -1; };
    const kwm = /^([A-Za-z_]\w*)\b\s*(.*)$/.exec(L.head);
    const kw = kwm ? kwm[1] : '', rest = kwm ? kwm[2] : '';
    if (L.colon && kw === 'label') {
      const ci = child(); body = ci < 0 ? [] : plBlock(lines, pos, ci, ctx, prog, false);
      const nm = /^([A-Za-z_][\w.]*)/.exec(rest);
      if (nm) {
        const entry = { name: nm[1], body, next: null, file: L.file };
        if (prog.labels.has(nm[1])) ctx.warn('метка «' + nm[1] + '» объявлена дважды');
        prog.labels.set(nm[1], entry);
        if (topLevel) { if (prevLabel) prevLabel.next = nm[1]; prevLabel = entry; }
        else out.push({ k: 'block', body });
      }
      continue;
    }
    if (topLevel && !(kw === 'define' || kw === 'default' || kw === 'image' || kw === 'init' || kw === 'translate' || kw === 'screen' || kw === 'style' || kw === 'transform' || kw === 'python' || kw === 'label')) prevLabel = null;
    if (L.colon && topLevel && (kw === 'init' || kw === 'python')) {
      const im = kw === 'init' ? /^init(?:\s+(-?\d+))?\s+python\b/.exec(L.head) : /^python\s+early\b/.exec(L.head);   // init [N] python и python early: код выполняется при запуске игры, в том числе def-функции
      if (im) { out.push({ k: 'init', py: true, stmts: plPyBody(lines, pos, L.ind, ctx), prio: kw === 'python' ? -1000 : im[1] ? +im[1] : 0, line: L.no, file: L.file }); continue; }
    }
    if (L.colon && kw === 'transform') { const xm = /^transform\s+([A-Za-z_]\w*)/.exec(L.head); if (xm) prog.xforms.add(xm[1]); }     // имя transform в python-коде (al.show("idle", genpos)) — просто значение
    if (L.colon && (kw === 'init' || kw === 'screen' || kw === 'style' || kw === 'transform' || kw === 'translate' || kw === 'layeredimage' || kw === 'testcase')) { plSkip(lines, pos, L.ind); continue; }
    if (L.colon && kw === 'python') { out.push(plPyBlock(lines, pos, L, ctx)); continue; }
    if (L.colon && kw === 'menu') { out.push(plParseMenu(lines, pos, L, ctx, prog)); continue; }
    if (L.colon && (kw === 'if' || kw === 'while')) {
      const ci = child(); body = ci < 0 ? [] : plBlock(lines, pos, ci, ctx, prog, false);
      const cond = plParseSafe(rest, ctx, L);
      if (kw === 'while') out.push({ k: 'while', cond, body, line: L.no, file: L.file }); else out.push({ k: 'if', branches: [{ cond, body }], other: null, line: L.no, file: L.file });
      continue;
    }
    if (L.colon && (kw === 'elif' || kw === 'else')) {
      const ci = child(); body = ci < 0 ? [] : plBlock(lines, pos, ci, ctx, prog, false);
      const prev = out[out.length - 1];
      if (!prev || prev.k !== 'if') { ctx.warn('строка ' + L.no + ': «' + kw + '» без «if»'); continue; }
      if (kw === 'elif') prev.branches.push({ cond: plParseSafe(rest, ctx, L), body }); else prev.other = body;
      continue;
    }
    if (L.colon) { plSkip(lines, pos, L.ind); if (/^(?:show|scene)\b/.test(L.head)) out.push(plStmtFrom(L.head, L, ctx)); else if (/^image\b/.test(L.head)) plStmtFrom(L.head.replace(/:$/, '') + ' = ""', L, ctx); continue; }
    if (L.head === 'else' || L.head === 'pass') continue;
    const st = plStmtFrom(L.head, L, ctx);
    if (st.k !== 'nop') out.push(st);
  }
  return out;
}
function plSkip(lines, pos, ind) { while (pos.i < lines.length && lines[pos.i].ind > ind) pos.i++; }
/** Части списка через запятую на верхнем уровне (вне скобок и строк): «A, B(1, 2), C» → [A, B(1, 2), C]. */
function plSplitTop(src) {
  const out = []; let q = null, dep = 0, from = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === '(' || c === '[' || c === '{') dep++;
    else if (c === ')' || c === ']' || c === '}') dep--;
    else if (c === ',' && !dep) { out.push(src.slice(from, i).trim()); from = i + 1; }
  }
  out.push(src.slice(from).trim());
  return out;
}
/** Первое двоеточие вне скобок и строк: [до, после] или null. */
function plColonSplit(src) {
  let q = null, dep = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === '(' || c === '[' || c === '{') dep++;
    else if (c === ')' || c === ']' || c === '}') dep--;
    else if (c === ':' && !dep) return [src.slice(0, i), src.slice(i + 1).trim()];
  }
  return null;
}
function plPyBlock(lines, pos, L, ctx) {
  return { k: 'pyblock', stmts: plPyBody(lines, pos, L.ind, ctx), line: L.no, file: L.file };
}
/** Тело python-блока по отступам: if/elif/else, while, for, break, continue, def, try/except/else/finally. class (классы, методы, наследование) выполняются; with пропускается (одно замечание на конструкцию). */
function plPyBody(lines, pos, parentInd, ctx) {
  const out = [];
  if (pos.i >= lines.length || lines[pos.i].ind <= parentInd) return out;
  const ind = lines[pos.i].ind;
  let decs = [];
  const body = (l, after) => {
    if (after) return [plPySimple(after, l, ctx)].filter(x => x.k !== 'nop');
    return plPyBody(lines, pos, l.ind, ctx);
  };
  while (pos.i < lines.length && lines[pos.i].ind > parentInd) {
    const l = lines[pos.i++];
    if (l.ind !== ind) continue;
    const text = l.head + (l.colon ? ':' : '');
    if (text[0] === '@') { decs.push(text.slice(1).replace(/\(.*$/, '').trim()); continue; }   // декоратор: @staticmethod, @classmethod, @property, @x.setter плеер учитывает, остальные (@gui.variant, @renpy.pure) ему не нужны
    const dec = decs; decs = [];
    const kwm = /^([A-Za-z_]\w*)\b\s*([\s\S]*)$/.exec(text);
    const kw = kwm ? kwm[1] : '';
    if (kw === 'def') {
      const cs = plColonSplit(kwm[2]);
      let h = null;
      try { if (!cs) throw new PlErr('после заголовка def нет двоеточия'); h = new PlParser(plLex(cs[0].trim())).defHead(); } catch (e) { ctx.warn('строка ' + l.no + ': def не разобран — ' + (e.message || e) + '; функция пропущена вместе с телом'); }
      if (!h) { while (pos.i < lines.length && lines[pos.i].ind > l.ind) pos.i++; continue; }
      out.push({ k: 'pydef', name: h.name, params: h.params, body: body(l, cs[1]), dec, line: l.no });
      continue;
    }
    if (kw === 'class') {
      const cs = plColonSplit(kwm[2]);
      const m = cs && /^([A-Za-z_]\w*)\s*(?:\(([\s\S]*)\))?$/.exec(cs[0].trim());
      if (!m) { ctx.warn('строка ' + l.no + ': class не разобран' + (cs ? '' : ' (нет двоеточия)') + '; пропущен вместе с телом'); while (pos.i < lines.length && lines[pos.i].ind > l.ind) pos.i++; continue; }
      const bases = [];
      for (const part of m[2] ? plSplitTop(m[2]) : []) { if (!part || /^[A-Za-z_]\w*\s*=(?!=)/.test(part)) continue; const e = plParseSafe(part, ctx, l); if (e) bases.push(e); }   // metaclass=… и подобное не нужно
      out.push({ k: 'pyclass', name: m[1], bases, body: body(l, cs[1]), dec, line: l.no });
      continue;
    }
    if (kw === 'try' || kw === 'except' || kw === 'finally' || (kw === 'else' && out.length && out[out.length - 1].k === 'pytry')) {
      const cs = plColonSplit(kwm[2]);
      if (!cs) { ctx.warn('строка ' + l.no + ': после «' + kw + '» нет двоеточия'); continue; }
      const b = body(l, cs[1]);
      if (kw === 'try') { out.push({ k: 'pytry', body: b, handlers: [], other: null, fin: null }); continue; }
      const prev = out[out.length - 1];
      if (!prev || prev.k !== 'pytry') { ctx.warn('строка ' + l.no + ': «' + kw + '» без «try»'); continue; }
      if (kw === 'except') { const am = /\bas\s+([A-Za-z_]\w*)\s*$/.exec(cs[0]); prev.handlers.push({ as: am ? am[1] : null, body: b }); } else if (kw === 'finally') prev.fin = b; else prev.other = b;
      continue;
    }
    if (kw === 'if' || kw === 'while' || kw === 'for' || kw === 'elif' || kw === 'else') {
      const cs = plColonSplit(kwm[2]);
      if (!cs) { ctx.warn('строка ' + l.no + ': после «' + kw + '» нет двоеточия'); continue; }
      const condSrc = cs[0].trim(), b = body(l, cs[1]);
      if (kw === 'if') { out.push({ k: 'pyif', branches: [{ cond: plParseSafe(condSrc, ctx, l), body: b }], other: null }); continue; }
      if (kw === 'elif' || kw === 'else') {
        const prev = out[out.length - 1];
        if (!prev || prev.k !== 'pyif') { ctx.warn('строка ' + l.no + ': «' + kw + '» без «if»'); continue; }
        if (kw === 'elif') prev.branches.push({ cond: plParseSafe(condSrc, ctx, l), body: b }); else prev.other = b;
        continue;
      }
      if (kw === 'while') { out.push({ k: 'pywhile', cond: plParseSafe(condSrc, ctx, l), body: b }); continue; }
      const fm = /^([\s\S]+?)\s+in\s+([\s\S]+)$/.exec(condSrc);
      if (!fm) { ctx.warn('строка ' + l.no + ': в «for» не нашла «in»'); continue; }
      const tg = plParseSafe(fm[1], ctx, l), it = plParseSafe(fm[2], ctx, l);
      if (tg && it) out.push({ k: 'pyfor', target: tg, iter: it, body: b });
      continue;
    }
    if (kw === 'async') {
      ctx.warn('строка ' + l.no + ': «async» в python-блоке не поддерживается — пропущено вместе с вложенным кодом');
      while (pos.i < lines.length && lines[pos.i].ind > l.ind) pos.i++;
      continue;
    }
    if (kw === 'with') {
      const cs = plColonSplit(kwm[2]);
      if (!cs) { ctx.warn('строка ' + l.no + ': после «with» нет двоеточия'); continue; }
      let head = cs[0].trim();
      if (/^\([\s\S]*\)$/.test(head) && /\bas\b/.test(head)) head = head.slice(1, -1);          // with (a as x, b as y):
      const items = []; let ok = true;
      for (const part of plSplitTop(head)) {
        const am = /^([\s\S]+?)\s+as\s+([A-Za-z_][\w.]*|\([^)]*\))\s*$/.exec(part);
        const e = plParseSafe(am ? am[1] : part, ctx, l), tg = am ? plParseSafe(am[2], ctx, l) : null;
        if (!e || (am && !tg)) { ok = false; break; }
        items.push({ e, as: tg });
      }
      const b = body(l, cs[1]);
      if (ok && items.length) out.push({ k: 'pywith', items, body: b, line: l.no });
      continue;
    }
    const st = plPySimple(text, l, ctx);
    if (st.k !== 'nop') { st.line = l.no; out.push(st); }
  }
  return out;
}
function plPySimple(text, l, ctx) {
  if (/^break$/.test(text)) return { k: 'break' };
  if (/^continue$/.test(text)) return { k: 'continue' };
  try { return plParseStmt(text); } catch (e) { ctx.warn('строка ' + l.no + ': ' + (e.message || e)); return { k: 'nop' }; }
}
function plParseMenu(lines, pos, L, ctx, prog) {
  const menu = { k: 'menu', prompt: null, items: [], line: L.no, file: L.file };
  const ci = pos.i < lines.length && lines[pos.i].ind > L.ind ? lines[pos.i].ind : -1;
  if (ci < 0) return menu;
  while (pos.i < lines.length) {
    const C = lines[pos.i];
    if (C.ind < ci) break;
    if (C.ind > ci) { pos.i++; continue; }
    pos.i++;
    const s = plStrAt(C.head);
    if (C.colon && s) {
      const cm = /^\s*(?:if\s+(.+))?$/.exec(C.head.slice(s.end));
      const bi = pos.i < lines.length && lines[pos.i].ind > C.ind ? lines[pos.i].ind : -1;
      const body = bi < 0 ? [] : plBlock(lines, pos, bi, ctx, prog, false);
      menu.items.push({ text: s.value, cond: cm && cm[1] ? plParseSafe(cm[1], ctx, C) : null, condSrc: cm && cm[1] ? cm[1].trim() : '', body });
      continue;
    }
    if (C.colon) { plSkip(lines, pos, C.ind); continue; }
    if (/^(?:set|with)\b/.test(C.head)) continue;
    const say = plParseSay(C.head);
    if (say && !menu.prompt) menu.prompt = { who: say.who, text: say.text };
  }
  return menu;
}

/* ---------- 3. текст реплик ---------- */
/** [выражения] внутри текста; «[[» — просто «[». */
function plInterp(text, G) {
  let out = '', i = 0; const s = String(text);
  while (i < s.length) {
    const c = s[i];
    if (c === '[') {
      if (s[i + 1] === '[') { out += '[\u0001'; i += 2; continue; }
      let d = 1, j = i + 1;
      while (j < s.length && d) { if (s[j] === '[') d++; else if (s[j] === ']') d--; j++; }
      if (d) { out += c; i++; continue; }
      const inner = s.slice(i + 1, j - 1).replace(/![a-z]+$/i, '').trim();
      let v;
      try { v = plStr(plEval(plParseExpr(inner), G)); } catch (e) { if (e instanceof PlRndFork) throw e; G.warn('в тексте «[' + inner + ']»: ' + (e.message || e)); v = '[' + inner + ']'; }
      out += v; i = j; continue;
    }
    out += c; i++;
  }
  return out.replace(/\[\u0001/g, '[');
}
/** Текст с тегами Ren'Py → части { t, b, i, u, s, color, size, hl, br }. «{{» — просто «{». */
function plRich(text) {
  const segs = []; const st = { b: 0, i: 0, u: 0, s: 0, color: [], size: [], hl: [] };
  const push = (t, br) => { if (!t && !br) return; segs.push({ t: t || '', br: !!br, b: st.b > 0, i: st.i > 0, u: st.u > 0, s: st.s > 0, color: st.color.length ? st.color[st.color.length - 1] : '', size: st.size.length ? st.size[st.size.length - 1] : '', hl: st.hl.length ? st.hl[st.hl.length - 1] : '' }); };
  const s = String(text).replace(/\{\{/g, '\u0002');
  let buf = '', i = 0, nw = false, wait = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '{') {
      const j = s.indexOf('}', i);
      if (j < 0) { buf += c; i++; continue; }
      const tag = s.slice(i + 1, j); i = j + 1;
      const m = /^(\/?)([a-z]+)(?:=(.*))?$/i.exec(tag);
      if (!m) { buf += '{' + tag + '}'; continue; }
      const close = !!m[1], name = m[2].toLowerCase(), arg = m[3];
      if (name === 'nw') { nw = true; continue; }
      if (name === 'p' || name === 'w' || name === 'fast' || name === 'cps' || name === 'k' || name === 'alpha' || name === 'font' || name === 'a' || name === 'art' || name === 'plain' || name === 'rb' || name === 'rt' || name === 'image' || name === 'vspace' || name === 'space') {
        if ((name === 'p' || name === 'w') && arg && Number.isFinite(+arg)) wait += +arg;
        if (name === 'p') { push(buf); buf = ''; push('', true); }
        continue;
      }
      if (!['b', 'i', 'u', 's', 'color', 'size', 'hl'].includes(name)) continue;
      push(buf); buf = '';
      if (['b', 'i', 'u', 's'].includes(name)) st[name] += close ? -1 : 1;
      else if (close) st[name].pop();
      else st[name].push(arg || '');
      if (st.b < 0) st.b = 0; if (st.i < 0) st.i = 0; if (st.u < 0) st.u = 0; if (st.s < 0) st.s = 0;
      continue;
    }
    if (c === '\n') { push(buf); buf = ''; push('', true); i++; continue; }
    buf += c; i++;
  }
  push(buf);
  for (const sg of segs) sg.t = sg.t.replace(/\u0002/g, '{');
  segs.nw = nw; segs.wait = wait;
  return segs;
}
const plPlain = segs => segs.map(x => x.br ? ' ' : x.t).join('');

/* ---------- 4. игра ---------- */
const PL_WARN_MAX = 400;
const PL_TRANS_NAMES = ('fade dissolve pixellate move moveinright moveinleft moveintop moveinbottom moveoutright moveoutleft moveouttop moveoutbottom ease easeinright easeinleft easeintop easeinbottom easeoutright easeoutleft easeouttop easeoutbottom zoomin zoomout zoominout vpunch hpunch blinds squares wipeleft wiperight wipeup wipedown slideleft slideright slideup slidedown slideawayleft slideawayright slideawayup slideawaydown irisin irisout '
  + 'left right center truecenter top bottom topleft topright offscreenleft offscreenright').split(' ');
const PL_HUES = ['#3b4a6b', '#4a3b6b', '#3b6b5a', '#6b4a3b', '#5a3b4a', '#3b5a6b', '#55603b', '#6b3b3b'];
const PL_POS = { left: 22, center: 50, right: 78, truecenter: 50, leftish: 30, rightish: 70, offscreenleft: -20, offscreenright: 120, topleft: 22, topright: 78 };

/* ---------- случайные числа: renpy.random.* и модуль random ---------- */
class PlRndFork { constructor(site) { this.site = site; } }   // не Error: без трассы стека, летит сквозь движок к тесту случайных событий
const PL_SHUF_MAX = 5, PL_PERM_MAX = 720;                      // перестановки до 5 элементов перебираются полностью, дальше — выбираются выборочно
function plFact(n) { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }
function plMulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Номер → перестановка из take элементов из len (факториальная система счисления). */
function plPerm(len, idx, take) {
  const pool = Array.from({ length: len }, (_, i) => i), out = [], mult = [];
  let m = 1; for (let i = take - 1; i >= 0; i--) { mult[i] = m; m *= len - i; }
  let rest = idx;
  for (let i = 0; i < take; i++) { const d = Math.floor(rest / mult[i]); rest -= d * mult[i]; out.push(pool.splice(d, 1)[0]); }
  return out;
}
function plSeqOf(v, who) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') return [...v];
  if (v instanceof Set) return [...v];
  throw new PlErr(who + ': нужен список');
}
/** Перестановка по непрерывному числу (когда вариантов слишком много для перебора). */
function plPermU(len, u, take) {
  const r = plMulberry(Math.floor(u * 4294967296)), pool = Array.from({ length: len }, (_, i) => i), out = [];
  for (let i = 0; i < take; i++) { const j = i + Math.floor(r() * (len - i)); [pool[i], pool[j]] = [pool[j], pool[i]]; out.push(pool[i]); }
  return out;
}
function plRandomLib(G) {
  return {
    random: () => G.roll('random', 0),
    uniform: (a, b) => a + (b - a) * G.roll('uniform', 0, { lo: a, hi: b }),
    randint: (a, b) => { a = Math.trunc(a); b = Math.trunc(b); if (!(b >= a)) throw new PlErr('randint: пустой диапазон'); return a + G.roll('randint', b - a + 1, { lo: a, hi: b }); },
    randrange: (a, b, s) => {
      if (b === undefined || b === null) { b = a; a = 0; } s = s === undefined || s === null ? 1 : s;
      if (!s) throw new PlErr('randrange: шаг не может быть нулём');
      const n = Math.ceil((b - a) / s); if (!(n > 0)) throw new PlErr('randrange: пустой диапазон');
      return a + s * G.roll('randrange', n, { lo: a, hi: b, step: s });
    },
    choice: l => { const L = plSeqOf(l, 'choice'); if (!L.length) throw new PlErr('choice: пустой список'); return L[G.roll('choice', L.length, { len: L.length })]; },
    shuffle: l => {
      if (!Array.isArray(l)) throw new PlErr('shuffle: нужен список');
      const n = l.length; if (n < 2) return null;
      const copy = l.slice();
      const order = n <= PL_SHUF_MAX ? plPerm(n, G.roll('shuffle', plFact(n), { len: n }), n) : plPermU(n, G.roll('shuffle', 0, { len: n }), n);
      order.forEach((src, i) => { l[i] = copy[src]; });
      return null;
    },
    sample: (l, k) => {
      const L = plSeqOf(l, 'sample'), n = L.length; k = Math.trunc(k);
      if (!(k >= 0 && k <= n)) throw new PlErr('sample: запрошено больше элементов, чем есть');
      if (!k) return [];
      let tot = 1; for (let i = 0; i < k && tot <= 1e6; i++) tot *= n - i;
      const idx = tot <= PL_PERM_MAX ? plPerm(n, G.roll('sample', tot, { len: n, take: k }), k) : plPermU(n, G.roll('sample', 0, { len: n, take: k }), k);
      return idx.map(i => L[i]);
    },
    seed: () => { G.warn('random.seed игнорируется: порядок случайных чисел задаёт проверка'); return null; },
  };
}
/** Есть ли в операторе вызов случайных функций (чтобы заранее запомнить состояние). */
function plUsesRandom(s) {
  const re = /random|shuffle|randint|randrange|uniform|choice|sample/;
  try {
    switch (s.k) {
      case 'py': return re.test(s.code || '');
      case 'pyblock': return true;
      case 'if': return s.branches.some(b => b.cond && re.test(JSON.stringify(b.cond)));
      case 'while': return !!s.cond && re.test(JSON.stringify(s.cond));
      case 'say': return re.test(s.text || '');
      case 'menu': return s.items.some(i => re.test(i.text || '') || re.test(i.condSrc || ''));
      case 'jump': case 'call': return !!s.expr && re.test(JSON.stringify(s.expr));
      case 'pause': return !!s.secs && re.test(JSON.stringify(s.secs));
    }
  } catch (e) { return false; }
  return false;
}

/** Операторы init python про оформление и настройки (config.x = …, gui.x = …, renpy.register_…): плееру они не нужны, их сбои не показываются. */
const PL_INIT_QUIET = new Set(['config', 'gui', 'style', 'preferences', 'build', 'renpy', 'theme', 'layout']);
function plInitQuiet(st) {
  let n = st.k === 'assign' ? st.targets[0] : st.k === 'aug' ? st.target : st.k === 'expr' ? st.e : null;
  while (n && n.k !== 'name') n = n.o || n.f;
  return !!n && PL_INIT_QUIET.has(n.n);
}
class PlGame {
  /** prog — результат plParseScript; opt: { chars, endings:{list,rules}, persist:Set, maxSteps } */
  constructor(prog, opt) {
    opt = opt || {};
    this.prog = prog;
    this.images = new Map(prog.images);
    this.persistent = Object.assign(Object.create(null), { endings: opt.persist || new Set(), vn_ach: opt.achPersist || new Set() }, opt.persistVars ? plClone(opt.persistVars) : null);   // persistVars: значения постоянных переменных из профиля тестирования
    this.initVars = opt.initVars || null;                  // initVars: начальные значения из профиля поверх default (на сам проект не влияют)
    this.notifyAll = !!opt.notifyAll;                      // notifyAll: reach_ending сообщает и о концовке, открытой заранее (автопрогон с профилем)
    this.endingsData = opt.endings || { list: [], rules: {} };
    this.achData = opt.ach || { list: [], all: [], cg: [] };
    this.maxSteps = opt.maxSteps || 200000;
    this.warns = []; this.warnSet = new Set(); this.warnMore = false;
    this.liveInput = !!opt.liveInput; this.inAns = null; this.inIdx = 0; this.inLive = false;       // liveInput: renpy.input спрашивает игрока (окно плеера), а не подставляет ответ
    this.rndFn = opt.rndFn || null; this.rndSnap = !!opt.rndSnap; this.noHist = !!opt.noHist; this.curStmt = null; this.stmtSnap = null; this.stmtSnapFor = null; this.stmtFeed = [];   // случайность: единая точка roll() и хук rndFn (тест случайных событий)
    const G = this;
    const rlib = plRandomLib(G);
    this.names = {
      persistent: this.persistent,
      random: rlib, randint: rlib.randint, randrange: rlib.randrange, choice: rlib.choice, shuffle: rlib.shuffle, sample: rlib.sample, uniform: rlib.uniform,
      renpy: Object.assign({
        random: rlib,
        notify: m => { G.notices.push({ type: 'notify', text: plStr(m) }); return null; },
        pause: () => null, quit: () => { G.quit = true; return null; },
        movie_cutscene: p => { G.notices.push({ type: 'movie', text: plStr(p) }); return null; },
        has_label: l => G.prog.labels.has(l), restart_interaction: () => null, block_rollback: () => null,
        music: { play: () => null, stop: () => null, set_volume: () => null, register_channel: () => null, get_playing: () => null }, sound: { play: () => null, stop: () => null, set_volume: () => null },
        // ввод с клавиатуры плеер не показывает: подставляется значение по умолчанию (или «Игрок»), и об этом сказано в замечаниях
        input: plKwFn(function (prompt, ...rest) {
          let kw = new Map(); if (rest.length && rest[rest.length - 1] instanceof PlKw) kw = rest.pop().m;
          const d0 = rest.length ? rest[0] : kw.get('default'), len = rest.length > 3 ? rest[3] : kw.get('length');
          const info = { prompt: plStr(prompt), dflt: typeof d0 === 'string' ? d0 : '', length: Number.isFinite(+len) && +len > 0 ? Math.min(+len, 200) : 0 };
          if (G.inAns && G.inIdx < G.inAns.length) return G.inAns[G.inIdx++];           // ответ игрока на повторном выполнении оператора
          if (G.liveInput && G.inLive) throw new PlInputSig(info);
          const v = info.dflt || (typeof S !== 'undefined' && S.lang === 'en' ? 'Player' : 'Игрок'); G.warn('renpy.input: здесь поле ввода не показывается, подставлено «' + v + '»'); return v;
        }),
        jump: l => { throw new PlJumpSig('jump', plStr(l)); }, call: l => { throw new PlJumpSig('call', plStr(l)); }, return_statement: () => { throw new PlJumpSig('return', ''); },
        variant: () => false, seen_label: () => false, loadable: () => false, get_screen: () => null, substitute: t => t, displayable: d => d,
      }, Object.fromEntries('redraw show_screen hide_screen call_screen transition with_statement save_persistent end_replay play show hide image free_memory take_screenshot checkpoint retain_after_load'.split(' ').map(n => [n, () => null]))),
      config: {}, gui: {}, preferences: {}, build: {}, _return: null,
      // store.x — это те же переменные игры, что и просто x
      store: new Proxy({}, { get: (o, n) => (typeof n === 'string' && Object.prototype.hasOwnProperty.call(G.vars, n) ? G.vars[n] : G.fns && typeof n === 'string' && Object.prototype.hasOwnProperty.call(G.fns, n) ? G.fns[n] : undefined), set: (o, n, v) => { G.vars[n] = v; return true; }, deleteProperty: (o, n) => { delete G.vars[n]; return true; } }),
      is_unlocked: key => { const r = G.endingsData.rules[key]; if (!r) return true; return r.pool.filter(k => G.persistent.endings.has(k)).length >= r.need; },
      reach_ending: key => { if (G.notifyAll || !G.persistent.endings.has(key)) { G.persistent.endings.add(key); const e = G.endingsData.list.find(x => x.key === key); G.notices.push({ type: 'ending', key, text: e ? e.title : key }); } return null; },
      vn_grant: key => {
        const a = G.achData.list.find(x => x.key === key);
        if (a && !G.persistent.vn_ach.has(key)) { G.persistent.vn_ach.add(key); G.notices.push({ type: 'ach', key, text: a.title }); }
        return null;
      },
      vn_check_progress: () => {                           // «все CG» в плеере не проверяется: он не знает, какие картинки игрок видел
        const tot = G.endingsData.list.length;
        if (tot && G.persistent.endings.size >= tot) for (const k of G.achData.all) G.names.vn_grant(k);
        return null;
      },
      vn_ach_has: key => G.persistent.vn_ach.has(key), vn_ach_count: () => G.persistent.vn_ach.size,
      endings_count: () => G.persistent.endings.size,
      endings_total: () => G.endingsData.list.length,
    };
    this.names.nvl = 'nvl'; this.names.adv = 'adv';             // Character("Имя", kind=nvl)
    { const G0 = this; Object.assign(this.names, { nvl_clear: () => { G0.nvlPage = []; return null; }, nvl_show: () => null, nvl_hide: () => null }); }
    for (const n of PL_TRANS_NAMES) this.names[n] = n;   // встроенные переходы и позиции Ren'Py: в $ renpy.transition(dissolve) это просто имена
    for (const n of prog.xforms || []) if (!(n in this.names)) this.names[n] = new PlInert(n);   // transform из проекта: имя можно передать в python-код (al.show("idle", genpos))
    PL_CUR = this; plInstallRenpy(this);
    this.reset();
  }
  /** Единая точка случайности. n — число равновозможных исходов (0 — непрерывное число от 0 до 1). Хук rndFn может подсказать исход. */
  roll(kind, n, info) {
    const cont = !n;
    const st = this.curStmt;
    const site = { kind, n, cont, label: this.curLabel, line: st && st.line || 0, file: st && st.file || '', st, info: info || null };
    let v = this.rndFn ? this.rndFn(site) : undefined;
    if (v === undefined || v === null || Number.isNaN(+v)) v = cont ? Math.random() : Math.floor(Math.random() * n);
    v = cont ? Math.min(Math.max(+v, 0), 0.9999999999) : Math.min(Math.max(Math.floor(+v), 0), n - 1);
    if (this.stmtSnapFor && this.stmtSnapFor === st) this.stmtFeed.push(v);
    return v;
  }
  warn(msg) {
    if (this.mute) { if (!this.muteFirst) this.muteFirst = msg; return; }
    const m = (this.curLabel ? '[' + this.curLabel + '] ' : '') + msg;
    if (this.warnSet.has(m)) return;
    if (this.warns.length >= PL_WARN_MAX) { if (!this.warnMore) { this.warnMore = true; this.warns.push('…дальше замечания не записываются: их уже больше ' + PL_WARN_MAX + ' (так бывает, когда игра ведёт код, который плеер не понимает)'); } return; }
    this.warnSet.add(m); this.warns.push(m);
  }
  /** Новая игра: переменные по умолчанию, пустой экран. */
  reset() {
    PL_CUR = this;
    this.vars = {}; this.frames = []; this.hist = []; this.log = [];
    this.disp = { layers: [], music: null };
    this.notices = []; this.fx = []; this.trans = null; this.quit = false; this.curLabel = ''; this.lastSay = null; this.over = false; this.pend = null;
    this.curStmt = null; this.stmtSnap = null; this.stmtSnapFor = null; this.stmtFeed = [];
    this.inAns = null; this.inIdx = 0; this.inLive = false; this.muteFirst = ''; this.nvlPage = [];
    this.fns = {}; this.mods = {}; this.sayQ = []; this.fr = null; this.depth = 0; this.calls = 0; this.ops = 0; this.mute = false; this.hide = new Set();     // fns — функции из def; fr — кадр выполняемой функции (локальные переменные)
    const bad = new Map(), softBad = new Map();     // одинаковая причина → имена: «значения не вычислены (14): …» одной строкой, а не четырнадцатью
    for (const s of this.prog.inits) {
      if (s.py) { this.runInitPy(s); continue; }
      const mute0 = this.mute; if (s.soft) { this.mute = true; this.muteFirst = ''; }
      try {
        const v = plEval(s.ast, this);
        if (s.once && this.has(s.name)) continue;
        plAssign(this.lhs(s.name), v, this);
        if (s.soft && v instanceof PlInert) this.hide.add(s.name);       // define slow = Dissolve(1.0): имя нужно, но в «Переменных» оно только мешает
      } catch (e) {
        if (s.soft) {
          // define hero = Hero(…) не вычислилось: имя остаётся заглушкой, чтобы hero.grant() и hero.name дальше не сыпали замечаниями; причина одной строкой
          if (!/\./.test(s.name) && !Object.prototype.hasOwnProperty.call(this.vars, s.name)) { this.vars[s.name] = new PlInert(s.name); this.hide.add(s.name); }
          const m0 = String(this.muteFirst || (e instanceof PlErr ? e.message : plJsErr(e))); if (!softBad.has(m0)) softBad.set(m0, []); softBad.get(m0).push(s.name);
          continue;
        }
        const m = String(e.message || e); if (!bad.has(m)) bad.set(m, []); bad.get(m).push(s.name);
      }
      finally { this.mute = mute0; }
    }
    for (const [m, names] of softBad) this.warn((names.length === 1 ? 'объект «' + names[0] + '» не создан' : 'объекты не созданы (' + names.length + '): ' + names.slice(0, 6).map(n => '«' + n + '»').join(', ') + (names.length > 6 ? ', …' : '')) + ': ' + m + '; их поля и методы пропускаются');
    for (const [m, names] of bad) this.warn(names.length === 1 ? 'значение «' + names[0] + '» не вычислено: ' + m : 'значения не вычислены (' + names.length + '): ' + names.slice(0, 6).map(n => '«' + n + '»').join(', ') + (names.length > 6 ? ', …' : '') + ': ' + m);
    if (this.initVars) for (const k of Object.keys(this.initVars)) this.vars[k] = plClone(this.initVars[k]);
  }
  /** init python: каждый оператор отдельно, чтобы одна неподдерживаемая строка не лишала игру остальных функций; сбои одной строкой на блок. */
  runInitPy(s) {
    let fails = 0, first = '';
    this.mute = !!s.gen;                      // служебные файлы программы: чего плеер в них не поймёт (Gallery, MusicRoom), молча пропускается
    for (const st of s.stmts) {
      try {
        plExec(st, this);
        if (st.k === 'assign') for (const t of st.targets) if (t.k === 'name' && /^[A-Z][A-Z0-9_]*$/.test(t.n)) this.hide.add(t.n);   // ENDINGS, ENDING_RULES: константы, в «Переменных» они только мешают
      } catch (e) {
        if (s.gen || plInitQuiet(st)) continue;
        fails++; if (!first) first = (e instanceof PlErr ? String(e.message) : plJsErr(e)) + (st.line ? ' (строка ' + st.line + ')' : '');
      }
    }
    this.mute = false;
    if (fails) this.warn('init python (' + String(s.file || '').split('/').pop() + ', строка ' + s.line + '): не выполнено операторов — ' + fails + '; первая причина: ' + first);
  }
  /** Уже задано ли значение (для default): обычное имя или поле вроде persistent.x. */
  has(name) {
    const p = name.split('.');
    if (p.length === 1) return Object.prototype.hasOwnProperty.call(this.vars, name);
    try { const o = plEval(this.lhs(p.slice(0, -1).join('.')), this); return !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, p[p.length - 1]); } catch (e) { return false; }
  }
  lhs(name) { const p = name.split('.'); let t = { k: 'name', n: p[0] }; for (const x of p.slice(1)) t = { k: 'attr', o: t, n: x }; return t; }
  begin(label) {
    this.reset();
    const l = this.prog.labels.get(label || 'start');
    if (!l) { this.over = true; return { type: 'error', text: 'Нет метки «' + (label || 'start') + '»' }; }
    this.frames = [{ body: l.body, i: 0, base: true, label: l.name, next: l.next }];
    this.curLabel = l.name; if (this.onLabel) this.onLabel(l.name);
    return this.run();
  }
  snap() { return { frames: this.frames.map(f => ({ body: f.body, i: f.i, base: f.base, label: f.label, next: f.next })), vars: plClone(this.vars), disp: plClone(this.disp), logLen: this.log.length, lastSay: this.lastSay, curLabel: this.curLabel, nvl: this.nvlPage.slice() }; }
  restore(s) {
    this.frames = s.frames.map(f => ({ body: f.body, i: f.i, base: f.base, label: f.label, next: f.next }));
    this.vars = plClone(s.vars); this.disp = plClone(s.disp); this.log.length = s.logLen; this.lastSay = s.lastSay; this.curLabel = s.curLabel; this.nvlPage = s.nvl ? s.nvl.slice() : [];
    this.over = false; this.pend = null; this.notices = []; this.fx = []; this.trans = null; this.quit = false; this.fr = null; this.depth = 0;
  }
  /** Откат делается к реплике или выбору: паузы точками возврата не считаются (как в Ren'Py), иначе «Назад» попадал на паузу, она сама шла дальше, и казалось, что откат не сработал. */
  get canBack() {
    const fin = !!(this.pend && (this.pend.type === 'end' || this.pend.type === 'error')), lim = fin ? this.hist.length : this.hist.length - 1;
    for (let i = 0; i < lim; i++) if (this.hist[i].k !== 'pause') return true;
    return false;
  }
  back() {
    if (!this.canBack) return null;
    if (!(this.pend && (this.pend.type === 'end' || this.pend.type === 'error'))) this.hist.pop();   // текущее событие снова появится при повторе
    this.inAns = null;
    let s = this.hist.pop();
    while (s.k === 'pause') s = this.hist.pop();                                                        // canBack гарантирует, что ниже есть реплика или выбор
    this.restore(s);
    return this.run();
  }
  /** Переход на метку без сброса переменных (кнопка «с блока»). */
  startAt(label) {
    const l = this.prog.labels.get(label); if (!l) return { type: 'error', text: 'Нет метки «' + label + '»' };
    this.frames = [{ body: l.body, i: 0, base: true, label: l.name, next: l.next }]; this.curLabel = l.name; this.over = false; this.pend = null; this.nvlPage = []; if (this.onLabel) this.onLabel(l.name);
    return this.run();
  }
  advance() { return this.run(); }
  choose(idx) {
    const p = this.pend; if (!p || p.type !== 'menu') return this.run();
    const it = p.stmt.items[idx]; if (!it) return this.run();
    this.pend = null;
    const f = this.frames[this.frames.length - 1];
    f.i++;
    if (it.body.length) this.frames.push({ body: it.body, i: 0, base: false });
    this.log.push({ who: '', text: it.text, choice: true });
    return this.run();
  }
  eval(ast) { return plEval(ast, this); }
  truthy(ast) { if (!ast) return false; try { return plTruthy(plEval(ast, this)); } catch (e) { if (e instanceof PlRndFork) throw e; this.warn('условие' + (this.curStmt && this.curStmt.line ? ' (строка ' + this.curStmt.line + ')' : '') + ' не вычислено: ' + (e.message || e)); return false; } }
  popBase() {
    while (this.frames.length) { const f = this.frames.pop(); if (f.base) return f; }
    return null;
  }
  interp(s) { return plInterp(s, this); }
  fin(ev) {
    ev.label = this.curLabel; ev.trans = this.trans; ev.fx = this.fx; ev.notices = this.notices;
    this.trans = null; this.fx = []; this.notices = []; this.pend = ev;
    return ev;
  }
  run() {
    PL_CUR = this;
    let steps = 0; this.ops = 0;
    for (; ;) {
      if (this.quit) { this.over = true; return this.fin({ type: 'end' }); }
      if (++steps > this.maxSteps) { this.over = true; return this.fin({ type: 'error', text: 'Сценарий зациклился: больше ' + this.maxSteps + ' действий подряд без реплики' }); }
      const f = this.frames[this.frames.length - 1];
      if (!f) { this.over = true; return this.fin({ type: 'end' }); }
      if (f.i >= f.body.length) {
        this.frames.pop();
        if (f.base && f.next) { const l = this.prog.labels.get(f.next); if (l) { this.frames.push({ body: l.body, i: 0, base: true, label: l.name, next: l.next }); this.curLabel = l.name; if (this.onLabel) this.onLabel(l.name); } }
        else if (f.base) { const b = this.baseLabel(); if (b) this.curLabel = b; }
        continue;
      }
      const s = f.body[f.i];
      this.curStmt = s;
      if (this.rndSnap) { if (s._r === undefined) s._r = plUsesRandom(s); if (s._r) { this.stmtSnap = this.snap(); this.stmtSnap.pers = plClone(this.persistent); this.stmtSnapFor = s; this.stmtFeed = []; } }   // тест случайных событий: состояние до оператора со случайностью, чтобы от него можно было пойти по другому исходу
      try {
        const ev = this.exec(s, f);
        if (ev) return ev;
      } catch (e) {
        if (e instanceof PlRndFork) throw e;
        this.warn('строка ' + (s.line || '?') + ': ' + (e instanceof PlErr ? e.message : 'ошибка: ' + plJsErr(e)));
        if (this.frames[this.frames.length - 1] === f && f.body[f.i] === s) f.i++;
      }
    }
  }
  /** renpy.jump / renpy.call / renpy.return_statement из python-кода: то же, что jump, call, return в сценарии. */
  applySig(sig) {
    if (sig.k === 'jump') { this.popBase(); this.pushBase(sig.name); }
    else if (sig.k === 'call') this.pushBase(sig.name);
    else { const b = this.popBase(); if (b) { const lb = this.baseLabel(); if (lb) this.curLabel = lb; } }
    return null;
  }
  baseLabel() { for (let i = this.frames.length - 1; i >= 0; i--) if (this.frames[i].base) return this.frames[i].label; return ''; }
  pushBase(name) {
    const l = this.prog.labels.get(name);
    if (!l) throw new PlErr('нет метки «' + name + '»');
    this.frames.push({ body: l.body, i: 0, base: true, label: l.name, next: l.next }); this.curLabel = l.name; if (this.onLabel) this.onLabel(l.name);
  }
  /** Выполняет один оператор. Возвращает событие, если нужен ответ игрока. */
  exec(s, f) {
    switch (s.k) {
      case 'say': {
        if (!this.noHist) this.hist.push(this.snap());
        f.i++;
        const ext = s.who === 'extend' && this.lastSay ? this.lastSay : null, tag = ext && ext.tag ? ext.tag : s.who;   // extend продолжает реплику того же персонажа: цвет и тег берём у неё
        const spv = !s.sp && !this.prog.chars.has(tag) && this.vars[tag] instanceof PlSpeaker ? this.vars[tag] : null;      // персонаж, созданный в коде: $ e = Character("Имя")
        const ch = s.sp || (spv && spv.sp) || this.prog.chars.get(tag);
        let who = s.who === 'centered' || s.who === 'vcentered' || s.who === 'narrator' || s.who === 'extend' || s.who === 'nvl_narrator' ? '' : (ch ? ch.name : s.who);
        if (ext) who = ext.who;
        who = this.interp(who);
        let text = this.interp(s.text);
        if (s.who === 'extend' && this.lastSay) text = this.lastSay.text + text;
        const rich = plRich(text);
        const ev = { type: 'say', who, color: ch ? ch.color : '', whatColor: ch ? ch.whatColor : '', rich, text: plPlain(rich), centered: s.who === 'centered' || s.who === 'vcentered', noWait: !!rich.nw, tag };
        const narr = !tag ? this.prog.chars.get('narrator') : null;           // define narrator = Character(None, kind=nvl): безымянные реплики идут на страницу
        const nvl = s.who === 'nvl_narrator' || !!(ch && ch.nvl) || !!(narr && narr.nvl) || !!(ext && ext.nvl);
        this.lastSay = { who, text, tag, nvl };
        this.log.push({ who, text: ev.text, color: ev.color, label: this.curLabel });
        if (nvl) {                                                   // страница NVL: все реплики с прошлого «nvl clear»; extend дописывает последнюю строку
          const en = { who, color: ev.color, whatColor: ev.whatColor, rich, text: ev.text };
          if (ext && ext.nvl && this.nvlPage.length) this.nvlPage[this.nvlPage.length - 1] = en; else this.nvlPage.push(en);
          if (this.nvlPage.length > 40) this.nvlPage.shift();
          ev.nvl = this.nvlPage.slice(); ev.centered = false;
        }
        return this.fin(ev);
      }
      case 'menu': {
        if (!this.noHist) this.hist.push(this.snap());
        const items = s.items.map((it, idx) => ({ idx, text: plPlain(plRich(this.interp(it.text))), rich: plRich(this.interp(it.text)), ok: !it.cond || this.truthy(it.cond), cond: it.condSrc }));
        if (!items.some(x => x.ok)) { this.warn('в меню нет доступных выборов — меню пропущено'); if (!this.noHist) this.hist.pop(); f.i++; return null; }
        let prompt = null;
        if (s.prompt) { const ch = this.prog.chars.get(s.prompt.who); const rich = plRich(this.interp(s.prompt.text)); prompt = { who: ch ? this.interp(ch.name) : this.interp(s.prompt.who), rich, text: plPlain(rich), color: ch ? ch.color : '' }; }
        const ev = { type: 'menu', items, prompt, stmt: s, page: this.lastSay && this.lastSay.nvl && this.nvlPage.length ? this.nvlPage.slice() : null };
        return this.fin(ev);
      }
      case 'pause': {
        let secs = null;
        if (s.secs) { try { secs = Number(this.eval(s.secs)); } catch (e) { if (e instanceof PlRndFork) throw e; secs = null; } }
        if (!this.noHist) this.hist.push(Object.assign(this.snap(), { k: 'pause' }));
        f.i++;
        return this.fin({ type: 'pause', secs: Number.isFinite(secs) ? secs : null });
      }
      case 'py': {
        if (!s.ast) s.ast = plParseStmt(s.code);
        return this.runPyStmt(s, f, () => plExec(s.ast, this));
      }
      case 'pyblock': return this.runPyStmt(s, f, () => { for (const st of s.stmts) plExec(st, this); });
      case 'if': {
        f.i++;
        for (const br of s.branches) if (this.truthy(br.cond)) { if (br.body.length) this.frames.push({ body: br.body, i: 0, base: false }); return null; }
        if (s.other && s.other.length) this.frames.push({ body: s.other, i: 0, base: false });
        return null;
      }
      case 'while': {
        if (this.truthy(s.cond)) { this.frames.push({ body: s.body, i: 0, base: false }); } else f.i++;
        return null;
      }
      case 'block': { f.i++; if (s.body.length) this.frames.push({ body: s.body, i: 0, base: false }); return null; }
      case 'jump': {
        const name = s.expr ? plStr(this.eval(s.expr)) : s.target;
        this.popBase(); this.pushBase(name); return null;
      }
      case 'call': {
        const name = s.expr ? plStr(this.eval(s.expr)) : s.target;
        f.i++;
        if (!this.prog.labels.has(name) && typeof hsSceneByLabel === 'function') { const hs = hsSceneByLabel(name); if (hs) { this.notices.push({ type: 'notify', text: t('hs.pl.skip', hs.name || t('hs.untitled')) }); return null; } }      // интерактивная сцена (hotspots.js) в плеере пропускается
        this.pushBase(name); return null;
      }
      case 'return': { const b = this.popBase(); if (b) { const lb = this.baseLabel(); if (lb) this.curLabel = lb; } return null; }
      case 'scene': {
        f.i++;
        this.disp.layers = [];
        if (s.words.length) this.showImage(s, true);
        if (s.trans) this.trans = s.trans;
        return null;
      }
      case 'show': { f.i++; this.showImage(s, false); if (s.trans) this.trans = s.trans; return null; }
      case 'hide': { f.i++; this.disp.layers = this.disp.layers.filter(l => l.tag !== s.tag); if (s.trans) this.trans = s.trans; return null; }
      case 'with': { f.i++; this.trans = s.trans; return null; }
      case 'play': {
        f.i++;
        if (s.ch === 'music') this.disp.music = { file: s.file, loop: s.loop };
        else this.fx.push({ ch: s.ch, file: s.file });
        return null;
      }
      case 'stop': { f.i++; if (s.ch === 'music') this.disp.music = null; return null; }
      case 'init': { f.i++; return null; }
      case 'nop': f.i++; return null;
      case 'nvlclear': f.i++; this.nvlPage = []; return null;
      default: this.warn('строка ' + (s.line || '?') + ': не понимаю «' + String(s.text || s.k).slice(0, 60) + '» — пропущено'); f.i++; return null;
    }
  }
  /** Реплики, которые код произнёс сам (e("текст"), renpy.say): сразу после оператора становятся обычными репликами. */
  flushSay() {
    if (!this.sayQ || !this.sayQ.length) return;
    const st = this.curStmt, body = this.sayQ.splice(0).map(q => ({ k: 'say', who: q.sp.tag || '_py', sp: q.sp.sp || null, text: q.text, line: st && st.line, file: st && st.file }));
    this.frames.push({ body, i: 0, base: false });
  }
  /** Оператор с python-кодом. При живом вводе (renpy.input) перед ним запоминается состояние: если код спросит игрока, оператор откатывается и выполняется заново с готовым ответом. */
  runPyStmt(s, f, body) {
    const live = this.liveInput && this.prog.usesInput;
    let pre = null;
    if (live) { pre = this.snap(); pre.notices = this.notices.slice(); pre.fx = this.fx.slice(); pre.trans = this.trans; this.inIdx = 0; this.inLive = true; }
    f.i++;
    try { body(); }
    catch (e) {
      if (e instanceof PlInputSig) { this.inLive = false; return this.askInput(e.info, pre); }
      this.inAns = null; this.inLive = false;
      if (e instanceof PlJumpSig) { const r = this.applySig(e); this.flushSay(); return r; }
      if (e instanceof PlRet) { this.flushSay(); return null; }
      this.flushSay(); throw e;
    }
    this.inAns = null; this.inLive = false;
    this.flushSay();
    return null;
  }
  askInput(info, pre) {
    const n = pre.notices, fx = pre.fx, tr = pre.trans;
    const rich = plRich(this.interp(info.prompt));                   // вопрос подставляется с теми значениями, какие были в момент вызова
    this.restore(pre); this.notices = n; this.fx = fx; this.trans = tr; this.sayQ = [];
    if (!this.noHist) this.hist.push(Object.assign(pre, { k: 'input' }));       // как реплика и выбор, вопрос — точка отката: «Назад» после ответа возвращает к нему
    return this.fin({ type: 'input', prompt: plPlain(rich), text: plPlain(rich), rich, value: info.dflt, length: info.length });
  }
  /** Ответ игрока на вопрос renpy.input: запоминается, оператор выполняется заново. */
  answerInput(text) {
    const p = this.pend; if (!p || p.type !== 'input') return this.run();
    (this.inAns || (this.inAns = [])).push(String(text == null ? '' : text));
    this.log.push({ who: '', text: String(text), choice: true });
    this.pend = null;
    return this.run();
  }
  resolveImage(words, isScene) {
    const key = words.join(' ');
    if (this.images.has(key)) return key;
    const tag = words[0], attrs = words.slice(1);
    const cands = [...this.images.keys()].filter(k => k.split(' ')[0] === tag);
    const ok = cands.filter(k => { const a = k.split(' ').slice(1); return attrs.every(x => a.includes(x)); });
    if (ok.length) {
      if (!attrs.length) { const cur = this.disp.layers.find(l => l.tag === tag); if (cur && ok.includes(cur.key)) return cur.key; }
      return ok.sort((a, b) => a.split(' ').length - b.split(' ').length)[0];
    }
    const def = { kind: 'ph', color: null, label: key, sprite: !isScene, name: key, auto: true };
    this.images.set(key, def); this.warn('нет картинки «' + key + '» — показана заглушка');
    return key;
  }
  showImage(s, isScene) {
    if (!s.words.length) return;
    let key;
    if (s.expr) { key = s.words[0]; if (!this.images.has(key)) this.images.set(key, { kind: 'file', path: key, name: key }); }
    else key = this.resolveImage(s.words, isScene);
    const tag = s.tag || s.words[0];
    const layer = { tag, key, at: s.at && s.at.length ? s.at[0] : '', scene: !!isScene };
    const i = this.disp.layers.findIndex(l => l.tag === tag);
    if (i >= 0) { if (!layer.at) layer.at = this.disp.layers[i].at; this.disp.layers[i] = layer; } else this.disp.layers.push(layer);
  }
  /** Какие переменные показывать автору (без служебных). */
  userVars() { return Object.keys(this.vars).filter(k => !k.startsWith('_') && !this.hide.has(k)).sort().map(k => [k, this.vars[k]]); }
}
function plPhColor(name) { let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; return PL_HUES[h % PL_HUES.length]; }
