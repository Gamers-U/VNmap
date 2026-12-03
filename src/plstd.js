/* ============================================================
   Python-движок плеера: «безвредные» заглушки Ren'Py (Dissolve, Text, SetVariable …), встроенные функции,
   которых не хватало, и стандартные модули (math, time, copy, json, re, string, os.path, datetime, collections, itertools, functools).
   Всё глобальное, как и во всей сборке; подключается после playeng.js и plclass.js.
   ============================================================ */

/** Неизменяемая заглушка: её можно вызвать, у неё можно взять любое поле — получится такая же заглушка. Так код оформления (Dissolve, Text, Image …) не даёт замечаний. */
class PlInert {
  constructor(name) { this.name = name; }
  toJSON() { return '<' + this.name + '>'; }
}
class PlIter { constructor(items, i) { this.items = items; this.i = i || 0; } toJSON() { return { iter: this.items.length - this.i }; } }   // iter(список): next() берёт по одному
class PlDefMap extends Map { constructor(factory) { super(); this.factory = factory === undefined ? null : factory; } }   // defaultdict и Counter: нет ключа — значение создаётся фабрикой
class PlVarsMap extends Map {                                                 // globals() / locals() / vars(): запись по ключу меняет и сами переменные
  constructor(vars) { super(Object.entries(vars)); this.vars = vars; }
  set(k, v) { if (this.vars) this.vars[k] = v; return super.set(k, v); }
  delete(k) { if (this.vars) delete this.vars[k]; return super.delete(k); }
}
const PL_MODS = Object.create(null);                                           // модули: имя → объект; доступны и без import
const plNs = (fn, ns) => { fn.ns = ns; return fn; };                         // функция с полями: datetime.datetime.now, collections.Counter …

/* ---------- форматирование: f-строки, str.format, % ---------- */
/** Тело f-строки → куски: строки и { e: выражение, conv, spec: куски }. «{{» и «}}» — просто скобки. */
function plFParts(t) {
  const out = []; let buf = '', i = 0;
  while (i < t.length) {
    const c = t[i];
    if ((c === '{' || c === '}') && t[i + 1] === c) { buf += c; i += 2; continue; }
    if (c !== '{') { buf += c; i++; continue; }
    let d = 1, j = i + 1, q = null;
    while (j < t.length && d) { const ch = t[j]; if (q) { if (ch === q) q = null; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '{') d++; else if (ch === '}') d--; j++; }
    if (d) throw new PlErr('в f-строке не закрыта «{»');
    const inner = t.slice(i + 1, j - 1);
    let dep = 0, qq = null, cut = -1, bang = -1;
    for (let k = 0; k < inner.length; k++) {
      const ch = inner[k];
      if (qq) { if (ch === qq) qq = null; continue; }
      if (ch === '"' || ch === "'") qq = ch;
      else if ('([{'.includes(ch)) dep++; else if (')]}'.includes(ch)) dep--;
      else if (!dep && ch === '!' && inner[k + 1] !== '=' && bang < 0 && cut < 0) bang = k;
      else if (!dep && ch === ':' && cut < 0) { cut = k; break; }
    }
    const exprSrc = inner.slice(0, bang >= 0 ? bang : cut >= 0 ? cut : inner.length), conv = bang >= 0 ? inner.slice(bang + 1, cut >= 0 ? cut : inner.length).trim() : '';
    if (buf) { out.push(buf); buf = ''; }
    out.push({ e: plParseExpr(exprSrc), conv, spec: cut >= 0 ? plFParts(inner.slice(cut + 1)) : null });
    i = j;
  }
  if (buf) out.push(buf);
  return out;
}
const plPad = (sgn, body, w, fill, align, dflt) => {
  const s = sgn + body; if (!w || s.length >= w) return s;
  const n = w - s.length; align = align || dflt;
  if (align === '=') return sgn + fill.repeat(n) + body;
  if (align === '<') return s + fill.repeat(n);
  if (align === '^') { const l = Math.floor(n / 2); return fill.repeat(l) + s + fill.repeat(n - l); }
  return fill.repeat(n) + s;
};
const plGroup = (s, ch) => { const [a, b] = s.split('.'); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ch) + (b !== undefined ? '.' + b : ''); };
/** Формат вида «>8.2f», «05d», «,», «^10» для чисел и строк (как format() в Python). */
function plFmtSpec(v, spec) {
  if (v instanceof PlObj) { const r = plUserCall(v, '__format__', [spec]); if (r !== undefined) return plStr(r); v = plStr(v); }
  const m = /^(?:([\s\S])?([<>^=]))?([+\- ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/.exec(spec);
  if (!m) throw new PlErr('формат «' + spec + '» не поддерживается');
  let [, fill, align, sign, , zero, width, grp, prec, type] = m;
  fill = fill === undefined ? ' ' : fill; width = width ? +width : 0; prec = prec === undefined ? undefined : +prec;
  const isNum = typeof v === 'number' || typeof v === 'boolean';
  if (type && !isNum && type !== 's') throw new PlErr('формат «' + spec + '» годится только для чисел');
  if (type === 's' || (!isNum && !type)) { let b = plStr(v); if (prec !== undefined) b = b.slice(0, prec); return plPad('', b, width, fill, align, '<'); }
  const x0 = Number(v), neg = x0 < 0, x = Math.abs(x0);
  let b;
  switch (type) {
    case 'd': case 'n': b = String(Math.trunc(x)); break;
    case 'f': case 'F': b = Number.isFinite(x) ? x.toFixed(prec === undefined ? 6 : prec) : plStr(x); break;
    case 'e': case 'E': b = x.toExponential(prec === undefined ? 6 : prec).replace(/e([+-])(\d)$/, 'e$10$2'); if (type === 'E') b = b.toUpperCase(); break;
    case 'g': case 'G': { const p = prec === undefined ? 6 : prec || 1; b = x === 0 ? '0' : (x < 1e-4 || x >= Math.pow(10, p)) ? x.toExponential(p - 1).replace(/\.?0+e/, 'e').replace(/e([+-])(\d)$/, 'e$10$2') : String(+x.toPrecision(p)); if (type === 'G') b = b.toUpperCase(); break; }
    case '%': b = (x * 100).toFixed(prec === undefined ? 6 : prec) + '%'; break;
    case 'x': b = Math.trunc(x).toString(16); break;
    case 'X': b = Math.trunc(x).toString(16).toUpperCase(); break;
    case 'o': b = Math.trunc(x).toString(8); break;
    case 'b': b = Math.trunc(x).toString(2); break;
    case 'c': return plPad('', String.fromCodePoint(x0), width, fill, align, '<');
    default: b = prec !== undefined ? String(+x.toPrecision(prec || 1)) : plStr(x);
  }
  if (grp) b = plGroup(b, grp);
  if (zero && !align) { fill = '0'; align = '='; }
  return plPad(neg ? '-' : sign === '+' ? '+' : sign === ' ' ? ' ' : '', b, width, fill, align, '>');
}
const plFmtVal = (v, conv, spec) => { if (conv === 'r') v = plRepr(v); else if (conv === 's' || conv === 'a') v = plStr(v); return spec ? plFmtSpec(v, spec) : plStr(v); };
/** "…%s…%d…" % значения: %s %r %d %i %f %x %o %e %g %c, ширина, точность, флаги «-+0 », %(имя)s. */
function plFormat(fmt, arg) {
  const named = arg instanceof Map ? arg : null, args = Array.isArray(arg) ? arg.slice() : [arg]; let i = 0;
  return String(fmt).replace(/%(?:\(([^)]*)\))?([-+ 0#]*)(\*|\d+)?(?:\.(\d+))?([sdifFrxXoeEgGc%])/g, (m, key, flags, width, prec, c) => {
    if (c === '%') return '%';
    if (width === '*') width = String(args[i++]);
    let v;
    if (key !== undefined) { if (!named || !named.has(key)) throw new PlErr('в «%» нет значения «' + key + '»'); v = named.get(key); }
    else { if (i >= args.length) throw new PlErr('«%»: значений меньше, чем подстановок'); v = args[i++]; }
    const left = flags.includes('-'), pre = prec !== undefined ? '.' + prec : '';
    if (c === 's' || c === 'r') return plFmtSpec(c === 'r' ? plRepr(v) : plStr(v), (left ? '<' : '>') + (width || '') + pre);
    if (c === 'c') return plFmtSpec(typeof v === 'string' ? v : String.fromCodePoint(v), (left ? '<' : '>') + (width || ''));
    const t = c === 'i' ? 'd' : c;
    return plFmtSpec(Number(v), (left ? '<' : '') + (flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '') + (flags.includes('0') && !left ? '0' : '') + (width || '') + pre + t);
  });
}
function plIdx1(o, i) {
  if (Array.isArray(o) || typeof o === 'string') { const k = i < 0 ? o.length + i : i; if (k < 0 || k >= o.length) throw new PlErr('индекс вне списка'); return o[k]; }
  if (o instanceof Map) { if (!o.has(i)) throw new PlErr('нет ключа ' + plRepr(i)); return o.get(i); }
  throw new PlErr('индекс для этого значения не поддерживается');
}
/** "{} {0} {имя:>5.1f} {a.b} {x[1]}".format(…) */
function plStrFormat(fmt, args, kwm) {
  let auto = 0;
  return String(fmt).replace(/\{\{|\}\}|\{([^{}]*)\}/g, (m, f) => {
    if (m === '{{') return '{'; if (m === '}}') return '}';
    let conv = '', spec = '', field = f;
    const ci = field.indexOf(':'); if (ci >= 0) { spec = field.slice(ci + 1); field = field.slice(0, ci); }
    const bi = field.indexOf('!'); if (bi >= 0) { conv = field.slice(bi + 1); field = field.slice(0, bi); }
    const fm = /^(\w*)((?:\.\w+|\[[^\]]+\])*)$/.exec(field);
    if (!fm) throw new PlErr('format: поле «{' + f + '}» не поддерживается');
    let v;
    if (fm[1] === '') v = args[auto++]; else if (/^\d+$/.test(fm[1])) v = args[+fm[1]];
    else { if (!kwm || !kwm.has(fm[1])) throw new PlErr('format: нет значения «' + fm[1] + '»'); v = kwm.get(fm[1]); }
    if (v === undefined) throw new PlErr('format: значений меньше, чем «{}»');
    for (const acc of fm[2].match(/\.\w+|\[[^\]]+\]/g) || []) { const k = acc.slice(1, acc[0] === '[' ? -1 : undefined); v = acc[0] === '.' ? plAttr(v, k) : plIdx1(v, /^-?\d+$/.test(k) ? +k : k); }
    return plFmtVal(v, conv, spec);
  });
}

/* ---------- методы строк, списков, множеств, словарей ---------- */
const plStrip = (s, ch, l, r) => { if (ch == null) return l && r ? s.trim() : l ? s.trimStart() : s.trimEnd(); const set = new Set(ch); let a = 0, b = s.length; if (l) while (a < b && set.has(s[a])) a++; if (r) while (b > a && set.has(s[b - 1])) b--; return s.slice(a, b); };
function plStrMethod(o, name, a, kw) {
  const sub = x => { if (typeof x !== 'string') throw new PlErr('«' + name + '»: ждали строку'); return x; };
  switch (name) {
    case 'upper': return o.toUpperCase();
    case 'lower': case 'casefold': return o.toLowerCase();
    case 'capitalize': return o.charAt(0).toUpperCase() + o.slice(1).toLowerCase();
    case 'title': return o.toLowerCase().replace(/(^|[^\p{L}\p{N}'])(\p{L})/gu, (m, p, c) => p + c.toUpperCase());
    case 'swapcase': return [...o].map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join('');
    case 'strip': return plStrip(o, a[0], true, true);
    case 'lstrip': return plStrip(o, a[0], true, false);
    case 'rstrip': return plStrip(o, a[0], false, true);
    case 'startswith': return (Array.isArray(a[0]) ? a[0] : [a[0]]).some(x => o.startsWith(sub(x), a[1] || 0));
    case 'endswith': return (Array.isArray(a[0]) ? a[0] : [a[0]]).some(x => o.endsWith(sub(x)));
    case 'removeprefix': return o.startsWith(sub(a[0])) ? o.slice(a[0].length) : o;
    case 'removesuffix': return a[0] && o.endsWith(sub(a[0])) ? o.slice(0, -a[0].length) : o;
    case 'replace': { const parts = o.split(sub(a[0])); if (a[2] === undefined || a[2] < 0 || a[2] >= parts.length - 1) return parts.join(sub(a[1])); return parts.slice(0, a[2] + 1).join(a[1]) + a[0] + parts.slice(a[2] + 1).join(a[0]); }
    case 'split': {
      const mx = a[1] === undefined ? (kw && kw.has('maxsplit') ? kw.get('maxsplit') : -1) : a[1];
      if (a[0] == null) { const t = o.trim(); if (!t) return []; const w = t.split(/\s+/); return mx >= 0 && w.length > mx + 1 ? w.slice(0, mx).concat([t.split(/\s+/).slice(mx).join(' ')]) : w; }
      const w = o.split(sub(a[0])); return mx >= 0 && w.length > mx + 1 ? w.slice(0, mx).concat([w.slice(mx).join(a[0])]) : w;
    }
    case 'rsplit': { const w = a[0] == null ? o.trim().split(/\s+/).filter(Boolean) : o.split(a[0]), mx = a[1] === undefined ? -1 : a[1]; return mx >= 0 && w.length > mx + 1 ? [w.slice(0, w.length - mx).join(a[0] == null ? ' ' : a[0])].concat(w.slice(w.length - mx)) : w; }
    case 'splitlines': return o.split(/\r\n|\r|\n/).filter((x, i, arr) => !(i === arr.length - 1 && x === ''));
    case 'join': return plIterOf(a[0] || []).map(x => { if (typeof x !== 'string') throw new PlErr('join: в списке не только строки'); return x; }).join(o);
    case 'isdigit': case 'isdecimal': case 'isnumeric': return /^\p{Nd}+$/u.test(o);
    case 'isalpha': return /^\p{L}+$/u.test(o);
    case 'isalnum': return /^[\p{L}\p{Nd}]+$/u.test(o);
    case 'isspace': return /^\s+$/.test(o);
    case 'isupper': return o !== o.toLowerCase() && o === o.toUpperCase();
    case 'islower': return o !== o.toUpperCase() && o === o.toLowerCase();
    case 'istitle': return o !== '' && o === plStrMethod(o, 'title', []);
    case 'isidentifier': return /^[\p{L}_][\p{L}\p{Nd}_]*$/u.test(o);
    case 'isascii': return /^[\x00-\x7f]*$/.test(o);
    case 'find': return o.indexOf(sub(a[0]), a[1] || 0);
    case 'rfind': return o.lastIndexOf(sub(a[0]));
    case 'index': { const i = o.indexOf(sub(a[0]), a[1] || 0); if (i < 0) throw new PlErr('index: подстроки нет'); return i; }
    case 'rindex': { const i = o.lastIndexOf(sub(a[0])); if (i < 0) throw new PlErr('rindex: подстроки нет'); return i; }
    case 'count': { const s = o.slice(a[1] || 0, a[2] === undefined ? undefined : a[2]); return sub(a[0]) ? s.split(a[0]).length - 1 : s.length + 1; }
    case 'format': return plStrFormat(o, a, kw);
    case 'format_map': return plStrFormat(o, [], a[0]);
    case 'zfill': { const w = a[0] | 0; const sg = /^[+-]/.test(o) ? o[0] : ''; const b = sg ? o.slice(1) : o; return sg + b.padStart(w - sg.length, '0'); }
    case 'center': { const w = a[0] | 0, f = a[1] === undefined ? ' ' : a[1]; if (o.length >= w) return o; const n = w - o.length, l = Math.floor(n / 2) + (n % 2 && w % 2 ? 1 : 0); return f.repeat(l) + o + f.repeat(n - l); }
    case 'ljust': return o.padEnd(a[0] | 0, a[1] === undefined ? ' ' : a[1]);
    case 'rjust': return o.padStart(a[0] | 0, a[1] === undefined ? ' ' : a[1]);
    case 'partition': { const i = o.indexOf(sub(a[0])); return i < 0 ? [o, '', ''] : [o.slice(0, i), a[0], o.slice(i + a[0].length)]; }
    case 'rpartition': { const i = o.lastIndexOf(sub(a[0])); return i < 0 ? ['', '', o] : [o.slice(0, i), a[0], o.slice(i + a[0].length)]; }
    case 'encode': return o;
    case 'expandtabs': return o.replace(/\t/g, ' '.repeat(a[0] === undefined ? 8 : a[0]));
  }
  throw new PlErr('у строки нет метода «' + name + '»');
}
/** Остальные методы списков, множеств и словарей (те, что не вошли в основной переключатель plMethod). */
function plMoreMethods(o, name, a, kw, G) {
  if (Array.isArray(o)) {
    switch (name) {
      case 'appendleft': o.unshift(a[0]); return null;
      case 'popleft': if (!o.length) throw new PlErr('popleft: список пуст'); return o.shift();
      case 'extendleft': for (const x of plIterOf(a[0] || [])) o.unshift(x); return null;
      case 'rotate': { const n = o.length ? (((a.length ? a[0] : 1) % o.length) + o.length) % o.length : 0; if (n) o.unshift(...o.splice(o.length - n, n)); return null; }
    }
  } else if (o instanceof Set) {
    const others = a.map(x => new Set(plIterOf(x)));
    switch (name) {
      case 'intersection': return new Set([...o].filter(x => others.every(s => s.has(x))));
      case 'difference': return new Set([...o].filter(x => !others.some(s => s.has(x))));
      case 'symmetric_difference': return plBin('^', o, others[0]);
      case 'issuperset': return others[0] && [...others[0]].every(x => o.has(x));
      case 'isdisjoint': return [...o].every(x => !others[0].has(x));
      case 'pop': { if (!o.size) throw new PlErr('pop: множество пусто'); const x = o.values().next().value; o.delete(x); return x; }
      case 'intersection_update': for (const x of [...o]) if (!others.every(s => s.has(x))) o.delete(x); return null;
      case 'difference_update': for (const x of [...o]) if (others.some(s => s.has(x))) o.delete(x); return null;
    }
  } else if (o instanceof Map) {
    switch (name) {
      case 'copy': { const m = o instanceof PlDefMap ? new PlDefMap(o.factory) : new Map(); for (const [k, v] of o) m.set(k, v); return m; }
      case 'popitem': { if (!o.size) throw new PlErr('popitem: словарь пуст'); const k = [...o.keys()].pop(), v = o.get(k); o.delete(k); return [k, v]; }
      case 'most_common': { const l = [...o].map(([k, v]) => [k, v]).sort((p, q) => q[1] - p[1]); return a.length && a[0] != null ? l.slice(0, a[0]) : l; }
      case 'elements': { const out = []; for (const [k, v] of o) for (let i = 0; i < v; i++) out.push(k); return out; }
    }
  }
  throw new PlErr('у значения нет метода «' + name + '»');
}

/* ---------- встроенные функции ---------- */
const plHashStr = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; };
const PL_IDS = new WeakMap(); let PL_IDN = 1000;
const plIdOf = v => { if (v !== null && (typeof v === 'object' || typeof v === 'function')) { if (!PL_IDS.has(v)) PL_IDS.set(v, ++PL_IDN); return PL_IDS.get(v); } return typeof v === 'number' ? v : typeof v === 'string' ? plHashStr(v) : v === true ? 1 : 0; };
const plRoundHalfEven = x => { const f = Math.floor(x), d = x - f; return d === 0.5 ? (f % 2 === 0 ? f : f + 1) : Math.round(x); };
const plVarsOf = G => new PlVarsMap(G.fr ? G.fr.vars : G.vars);
Object.assign(PL_FUNCS, {
  int: function (v, base) {
    if (v === undefined) return 0;
    if (typeof v === 'string') { const t = v.trim().replace(/_/g, ''), b = base || 10; const n = parseInt(t, b); if (Number.isNaN(n) || (b === 10 && !/^[+-]?\d+$/.test(t))) throw new PlErr('int: «' + v + '» — не число'); return n; }
    if (v instanceof PlObj) { const r = plUserCall(v, '__int__'); if (r !== undefined) return r; throw new PlErr('int: у объекта «' + v.cls.pl.name + '» нет __int__'); }
    const n = Math.trunc(Number(v === true ? 1 : v === false ? 0 : v)); if (Number.isNaN(n)) throw new PlErr('int: не число'); return n;
  },
  float: v => {
    if (v === undefined) return 0;
    if (typeof v === 'string') { const t = v.trim().toLowerCase().replace(/_/g, ''); if (/^[+]?(inf|infinity)$/.test(t)) return Infinity; if (/^-(inf|infinity)$/.test(t)) return -Infinity; if (/^[+-]?nan$/.test(t)) return NaN; const n = t === '' ? NaN : Number(t); if (Number.isNaN(n)) throw new PlErr('float: «' + v + '» — не число'); return n; }
    if (v instanceof PlObj) { const r = plUserCall(v, '__float__'); if (r !== undefined) return r; }
    const n = Number(v === true ? 1 : v === false ? 0 : v); if (Number.isNaN(n)) throw new PlErr('float: не число'); return n;
  },
  str: v => v === undefined ? '' : plStr(v),
  round: (v, d) => {
    if (d === undefined || d === null) return plRoundHalfEven(v);
    if (d < 0) { const k = Math.pow(10, -d); return plRoundHalfEven(v / k) * k; }
    if (!Number.isFinite(v) || d > 20) return v;
    const full = Math.abs(v).toFixed(Math.min(d + 30, 100)), dot = full.indexOf('.');
    if (/^50*$/.test(full.slice(dot + 1 + d))) {                    // точная середина (0.125 при d=2): как в Python, к чётному
      const t = full.slice(0, dot + 1 + d + (d ? 0 : -1)), lastEven = +t[t.length - 1] % 2 === 0, base = Number(t);
      const r = lastEven ? base : Number((base + Math.pow(10, -d)).toFixed(d));
      return v < 0 ? -r : r;
    }
    return Number(v.toFixed(d));
  },
  list: v => v == null ? [] : typeof v === 'string' ? [...v] : plIterOf(v),
  tuple: v => v == null ? [] : typeof v === 'string' ? [...v] : plIterOf(v),
  set: v => new Set(v == null ? [] : plIterOf(v)),
  frozenset: v => new Set(v == null ? [] : plIterOf(v)),
  dict: plKwFn(function (...a) {
    const kw = a.length && a[a.length - 1] instanceof PlKw ? a.pop().m : null, m = new Map(), s = a[0];
    if (s instanceof Map) for (const [k, v] of s) m.set(k, v); else if (s != null) for (const p of plIterOf(s)) { const kv = plIterOf(p); if (kv.length !== 2) throw new PlErr('dict: в списке должны быть пары'); m.set(kv[0], kv[1]); }
    if (kw) for (const [k, v] of kw) m.set(k, v);
    return m;
  }),
  any: v => plIterOf(v || []).some(plTruthy), all: v => plIterOf(v || []).every(plTruthy),
  iter: v => v instanceof PlIter ? v : new PlIter(plIterOf(v)),
  next: function (it, d) { if (!(it instanceof PlIter)) throw new PlErr('next: нужен итератор, то есть iter(список)'); if (it.i < it.items.length) return it.items[it.i++]; if (arguments.length > 1) return d; throw new PlErr('StopIteration'); },
  id: v => plIdOf(v),
  hash: v => { if (v instanceof PlObj) { const r = plUserCall(v, '__hash__'); if (r !== undefined) return r; return plIdOf(v); } if (Array.isArray(v) || v instanceof Map || v instanceof Set) throw new PlErr('hash: список, словарь и множество не хешируются'); return typeof v === 'string' ? plHashStr(v) : typeof v === 'number' ? Math.trunc(v) : plIdOf(v); },
  globals: function () { return new PlVarsMap(this.vars); },
  locals: function () { return plVarsOf(this); },
  vars: function (o) { return arguments.length ? (o instanceof PlObj ? new PlVarsMap(o.d) : plAttr(o, '__dict__')) : plVarsOf(this); },
  dir: function (o) {
    if (!arguments.length) return Object.keys(this.fr ? this.fr.vars : this.vars).sort();
    const out = new Set();
    if (o instanceof PlObj) { for (const k of Object.keys(o.d)) out.add(k); for (const c of o.cls.pl.mro) for (const k of Object.keys(c.pl.dict)) out.add(k); }
    else if (plIsClass(o)) for (const c of o.pl.mro) for (const k of Object.keys(c.pl.dict)) out.add(k);
    else if (o && typeof o === 'object' && !Array.isArray(o) && !(o instanceof Map) && !(o instanceof Set)) for (const k of Object.keys(o)) out.add(k);
    return [...out].sort();
  },
  format: (v, spec) => plFmtSpec(v, spec || ''),
  bin: n => (n < 0 ? '-0b' : '0b') + Math.abs(n).toString(2), hex: n => (n < 0 ? '-0x' : '0x') + Math.abs(n).toString(16), oct: n => (n < 0 ? '-0o' : '0o') + Math.abs(n).toString(8),
  eval: function (s) { return plEval(plParseExpr(String(s)), this); },
  exit: function () { this.quit = true; return null; }, quit: function () { this.quit = true; return null; },
  open: () => { throw new PlErr('open: файлов в плеере нет'); },
  pow: (a, b, m) => m === undefined ? Math.pow(a, b) : Number((BigInt(a) ** BigInt(b)) % BigInt(m)),
  abs: v => { if (v instanceof PlObj) { const r = plUserCall(v, '__abs__'); if (r !== undefined) return r; } return Math.abs(v); },
});
const plKeyOf = f => function (x) { return plCallFn(f, this, [x]); };

/* ---------- import ---------- */
function plParseImport(src) {
  if (/^import\s/.test(src)) {
    const items = [];
    for (const part of src.slice(6).split(',')) { const x = /^\s*([\w.]+)(?:\s+as\s+(\w+))?\s*$/.exec(part); if (x) items.push({ mod: x[1], name: null, as: x[2] || null }); }
    return { k: 'import', items };
  }
  const m = /^from\s+([\w.]+)\s+import\s+([\s\S]+)$/.exec(src);
  if (!m) return { k: 'nop' };
  const rest = m[2].replace(/[()]/g, '').trim(), items = [];
  if (rest === '*') return { k: 'import', items: [{ mod: m[1], name: '*', as: null }] };
  for (const part of rest.split(',')) { const x = /^\s*(\w+)(?:\s+as\s+(\w+))?\s*$/.exec(part); if (x) items.push({ mod: m[1], name: x[1], as: x[2] || null }); }
  return { k: 'import', items };
}
/** Модуль по имени «os.path»: свои модули плеера, затем random / renpy игры. */
function plModuleOf(G, path) {
  const parts = path.split('.');
  let o = PL_MODS[parts[0]] || (G && G.names && G.names[parts[0]]) || null;
  for (const p of parts.slice(1)) { if (!o) return null; o = (typeof o === 'function' && o.ns) ? o.ns[p] : o[p]; }
  return o || null;
}
function plDoImport(st, G) {
  if (!G.mods) G.mods = {};
  for (const it of st.items) {
    const mo = plModuleOf(G, it.mod);
    if (!mo) continue;                                     // неизвестный модуль: молча пропускаем (import renpy.exports, from store import …)
    if (it.name === null) { if (it.as) G.mods[it.as] = mo; continue; }
    if (it.name === '*') { for (const k of Object.keys(mo)) G.mods[k] = mo[k]; continue; }
    const v = typeof mo === 'function' && mo.ns ? mo.ns[it.name] : mo[it.name];
    if (v !== undefined) G.mods[it.as || it.name] = v;
  }
}

/* ---------- модули ---------- */
const plMathNum = (name, f) => x => { if (typeof x !== 'number' && typeof x !== 'boolean') throw new PlErr('math.' + name + ': нужно число'); return f(Number(x)); };
PL_MODS.math = {
  pi: Math.PI, e: Math.E, tau: 2 * Math.PI, inf: Infinity, nan: NaN,
  sqrt: plMathNum('sqrt', x => { if (x < 0) throw new PlErr('math.sqrt: корень из отрицательного числа'); return Math.sqrt(x); }),
  floor: plMathNum('floor', Math.floor), ceil: plMathNum('ceil', Math.ceil), trunc: plMathNum('trunc', Math.trunc), fabs: plMathNum('fabs', Math.abs),
  exp: Math.exp, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  log: (x, b) => { if (x <= 0) throw new PlErr('math.log: число должно быть больше нуля'); return b === undefined ? Math.log(x) : Math.log(x) / Math.log(b); },
  log2: x => { if (x <= 0) throw new PlErr('math.log2: число должно быть больше нуля'); return Math.log2(x); },
  log10: x => { if (x <= 0) throw new PlErr('math.log10: число должно быть больше нуля'); return Math.log10(x); },
  pow: Math.pow, hypot: Math.hypot, degrees: x => x * 180 / Math.PI, radians: x => x * Math.PI / 180, fmod: (a, b) => a % b, copysign: (a, b) => Math.abs(a) * (b < 0 || Object.is(b, -0) ? -1 : 1),
  isnan: Number.isNaN, isinf: x => x === Infinity || x === -Infinity, isfinite: Number.isFinite, isclose: (a, b, rel) => Math.abs(a - b) <= Math.max((rel === undefined ? 1e-9 : rel) * Math.max(Math.abs(a), Math.abs(b)), 0),
  gcd: (...a) => a.reduce((x, y) => { x = Math.abs(x); y = Math.abs(y); while (y) [x, y] = [y, x % y]; return x; }, 0),
  lcm: (...a) => a.reduce((x, y) => { const g = PL_MODS.math.gcd(x, y); return g ? Math.abs(x * y) / g : 0; }, 1),
  factorial: n => { if (n < 0 || n > 170 || !Number.isInteger(n)) throw new PlErr('math.factorial: нужно целое число от 0 до 170'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; },
  comb: (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); },
  prod: (v, st) => plIterOf(v).reduce((x, y) => x * y, st === undefined ? 1 : st),
  dist: (p, q) => Math.sqrt(p.reduce((s, x, i) => s + (x - q[i]) * (x - q[i]), 0)),
};
const plPad2 = n => String(n).padStart(2, '0');
const PL_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], PL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function plStrftime(fmt, ms) {
  const d = new Date(ms);
  return String(fmt).replace(/%([a-zA-Z%])/g, (m, c) => {
    switch (c) {
      case 'Y': return String(d.getFullYear()); case 'y': return plPad2(d.getFullYear() % 100); case 'm': return plPad2(d.getMonth() + 1); case 'd': return plPad2(d.getDate());
      case 'H': return plPad2(d.getHours()); case 'I': return plPad2(d.getHours() % 12 || 12); case 'M': return plPad2(d.getMinutes()); case 'S': return plPad2(d.getSeconds());
      case 'p': return d.getHours() < 12 ? 'AM' : 'PM'; case 'f': return String(d.getMilliseconds() * 1000).padStart(6, '0');
      case 'B': return PL_MONTHS[d.getMonth()]; case 'b': return PL_MONTHS[d.getMonth()].slice(0, 3); case 'A': return PL_DAYS[d.getDay()]; case 'a': return PL_DAYS[d.getDay()].slice(0, 3);
      case 'j': return String(Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5)).padStart(3, '0'); case 'w': return String(d.getDay()); case '%': return '%';
      case 'D': return plPad2(d.getMonth() + 1) + '/' + plPad2(d.getDate()) + '/' + plPad2(d.getFullYear() % 100); case 'F': return d.getFullYear() + '-' + plPad2(d.getMonth() + 1) + '-' + plPad2(d.getDate());
      case 'T': return plPad2(d.getHours()) + ':' + plPad2(d.getMinutes()) + ':' + plPad2(d.getSeconds()); case 'Z': return 'UTC'; case 'z': return '+0000';
    }
    return m;
  });
}
/** Время в плеере стоит на месте: на момент запуска игры, чтобы одинаковые ходы давали одинаковые результаты (тест случайных событий, автопрогон). */
const plNow = G => (G && (G.t0 || (G.t0 = Date.now()))) || Date.now();
PL_MODS.time = {
  time: function () { return plNow(this) / 1000; }, time_ns: function () { return plNow(this) * 1e6; }, perf_counter: () => 0, monotonic: () => 0, process_time: () => 0, sleep: () => null,
  strftime: function (f, t) { return plStrftime(f, t === undefined ? plNow(this) : t * 1000); }, ctime: function () { return plStrftime('%a %b %d %H:%M:%S %Y', plNow(this)); },
};
function plTimedelta(ms) {
  const td = { isTd: true, ms, days: Math.floor(ms / 864e5), seconds: Math.floor((ms % 864e5 + 864e5) % 864e5 / 1000), microseconds: 0, total_seconds: () => ms / 1000, valueOf: () => ms };
  td.plOp = (op, o, rev) => { if (o && o.isTd) return op === '+' ? plTimedelta(ms + o.ms) : op === '-' ? plTimedelta(rev ? o.ms - ms : ms - o.ms) : undefined; if (typeof o === 'number') return op === '*' ? plTimedelta(ms * o) : op === '/' && !rev ? plTimedelta(ms / o) : undefined; return undefined; };
  return td;
}
function plDateTime(ms, onlyDate) {
  const d = new Date(ms), o = { ms, year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
  if (!onlyDate) Object.assign(o, { hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds(), microsecond: d.getMilliseconds() * 1000, timestamp: () => ms / 1000, date: () => plDateTime(ms, true) });
  Object.assign(o, {
    weekday: () => (d.getDay() + 6) % 7, isoweekday: () => d.getDay() || 7, strftime: f => plStrftime(f, ms), valueOf: () => ms,
    isoformat: sep => onlyDate ? plStrftime('%F', ms) : plStrftime('%F', ms) + (sep === undefined ? 'T' : sep) + plStrftime('%T', ms),
    plOp: (op, x, rev) => { if (x && x.isTd) return op === '+' ? plDateTime(ms + x.ms, onlyDate) : op === '-' && !rev ? plDateTime(ms - x.ms, onlyDate) : undefined; if (x && x.ms !== undefined && op === '-') return plTimedelta(rev ? x.ms - ms : ms - x.ms); return undefined; },
  });
  return o;
}
const plNum = (v, d) => v === undefined || v === null ? d : v;
PL_MODS.datetime = {
  datetime: plNs((y, mo, d, h, mi, s) => plDateTime(new Date(y, plNum(mo, 1) - 1, plNum(d, 1), plNum(h, 0), plNum(mi, 0), plNum(s, 0)).getTime()), {
    now: function () { return plDateTime(plNow(this)); }, today: function () { return plDateTime(plNow(this)); }, utcnow: function () { return plDateTime(plNow(this)); },
    fromtimestamp: t => plDateTime(t * 1000),
  }),
  date: plNs((y, mo, d) => plDateTime(new Date(y, plNum(mo, 1) - 1, plNum(d, 1)).getTime(), true), { today: function () { return plDateTime(plNow(this), true); } }),
  timedelta: plKwFn(function (...a) {
    const kw = a.length && a[a.length - 1] instanceof PlKw ? a.pop().m : new Map(), g = k => +(kw.get(k) || 0), p = a.map(Number);
    return plTimedelta(((p[0] || g('days')) + (p[6] || g('weeks')) * 7) * 864e5 + ((p[1] || g('seconds')) + (p[3] || g('milliseconds')) / 1000) * 1000 + (p[5] || g('hours')) * 36e5 + (p[4] || g('minutes')) * 6e4);
  }),
};
const plPathSplit = p => { const i = p.lastIndexOf('/'); return [i < 0 ? '' : p.slice(0, i + 1), p.slice(i + 1)]; };
PL_MODS.os = {
  sep: '/', linesep: '\n', name: 'posix', environ: new Map(), getcwd: () => '/', listdir: () => [], getenv: (k, d) => d === undefined ? null : d, getpid: () => 1,
  path: {
    sep: '/', join: (...a) => a.reduce((x, y) => y.startsWith('/') ? y : x === '' || x.endsWith('/') ? x + y : x + '/' + y, ''),
    basename: p => plPathSplit(String(p))[1], dirname: p => { const d = plPathSplit(String(p))[0]; return d.length > 1 ? d.replace(/\/$/, '') : d; },
    splitext: p => { const b = plPathSplit(String(p)); const i = b[1].lastIndexOf('.'); return i > 0 ? [b[0] + b[1].slice(0, i), b[1].slice(i)] : [String(p), '']; },
    split: p => { const b = plPathSplit(String(p)); return [b[0].length > 1 ? b[0].replace(/\/$/, '') : b[0], b[1]]; },
    exists: () => false, isfile: () => false, isdir: () => false, isabs: p => String(p).startsWith('/'), abspath: p => String(p).startsWith('/') ? String(p) : '/' + p,
    normpath: p => { const out = []; for (const s of String(p).split('/')) { if (s === '' || s === '.') continue; if (s === '..') out.pop(); else out.push(s); } return (String(p).startsWith('/') ? '/' : '') + out.join('/') || '.'; },
    expanduser: p => p, getsize: () => 0,
  },
};
PL_MODS.sys = {
  version: '3.9.10', version_info: [3, 9, 10], platform: 'linux', maxsize: 9007199254740991, argv: [], path: [], modules: new Map(), byteorder: 'little', executable: 'python',
  stdout: { write: () => null, flush: () => null }, stderr: { write: () => null, flush: () => null },
  exit: function () { this.quit = true; return null; }, getrecursionlimit: () => 1000, setrecursionlimit: () => null,
};
const plShallow = v => Array.isArray(v) ? v.slice() : v instanceof PlDefMap ? plMoreMethods(v, 'copy', [], null) : v instanceof Map ? new Map(v) : v instanceof Set ? new Set(v) : v instanceof PlObj ? Object.assign(new PlObj(v.cls), { d: Object.assign(Object.create(null), v.d) }) : v !== null && typeof v === 'object' ? Object.assign({}, v) : v;
PL_MODS.copy = { copy: plShallow, deepcopy: v => plClone(v) };
PL_MODS.string = {
  ascii_lowercase: 'abcdefghijklmnopqrstuvwxyz', ascii_uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ascii_letters: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', hexdigits: '0123456789abcdefABCDEF', octdigits: '01234567',
  punctuation: '!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~', whitespace: ' \t\n\r\x0b\x0c', printable: '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~ \t\n\r\x0b\x0c',
  capwords: s => String(s).split(/\s+/).filter(Boolean).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' '),
};
/* json: как в Python — «, » и «: » между элементами, русские буквы в \uXXXX (если не ensure_ascii=False) */
function plJsonDump(v, o, lvl) {
  const nl = o.indent == null ? '' : '\n' + ' '.repeat(o.indent * (lvl + 1)), end = o.indent == null ? '' : '\n' + ' '.repeat(o.indent * lvl), sep = o.indent == null ? ', ' : ',', kv = ': ';
  if (v === null || v === undefined) return 'null';
  if (v === true) return 'true'; if (v === false) return 'false';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : (Number.isNaN(v) ? 'NaN' : v > 0 ? 'Infinity' : '-Infinity');
  if (typeof v === 'string') { const s = JSON.stringify(v); return o.ascii ? s.replace(/[\u0080-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) : s; }
  if (Array.isArray(v) || v instanceof Set) { const a = [...v]; return a.length ? '[' + nl + a.map(x => plJsonDump(x, o, lvl + 1)).join(sep + nl) + end + ']' : '[]'; }
  if (v instanceof Map) { let e = [...v]; if (o.sort) e = e.sort((p, q) => plCmp(p[0], q[0])); return e.length ? '{' + nl + e.map(([k, x]) => plJsonDump(typeof k === 'string' ? k : plStr(k), o, 0) + kv + plJsonDump(x, o, lvl + 1)).join(sep + nl) + end + '}' : '{}'; }
  throw new PlErr('json: такое значение в JSON не записать');
}
const plJsonLoad = v => Array.isArray(v) ? v.map(plJsonLoad) : v !== null && typeof v === 'object' ? new Map(Object.entries(v).map(([k, x]) => [k, plJsonLoad(x)])) : v;
PL_MODS.json = {
  dumps: plKwFn(function (v, ...r) { const kw = r.length && r[r.length - 1] instanceof PlKw ? r.pop().m : new Map(); return plJsonDump(v, { indent: kw.has('indent') ? kw.get('indent') : null, sort: plTruthy(kw.get('sort_keys')), ascii: kw.has('ensure_ascii') ? plTruthy(kw.get('ensure_ascii')) : true }, 0); }),
  loads: s => { try { return plJsonLoad(JSON.parse(String(s))); } catch (e) { throw new PlErr('json.loads: это не JSON'); } },
};
PL_MODS.json.dump = PL_MODS.json.dumps; PL_MODS.json.load = PL_MODS.json.loads;

/* re: узор Python переводится в JS (с флагом «u»: \w и \b понимают русские буквы, \A \Z, (?P<имя>…)) */
const PL_RE_CACHE = new Map();
const PL_RE_W = '\\p{L}\\p{N}_';
function plReConv(p) {
  let out = '', cls = false;
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '\\') {
      const n = p[++i]; if (n === undefined) throw new PlErr('re: узор оборван на «\\»');
      if (n === 'w') out += cls ? PL_RE_W : '[' + PL_RE_W + ']';
      else if (n === 'W') out += cls ? '' : '[^' + PL_RE_W + ']';
      else if (n === 'b' && !cls) out += '(?:(?<=[' + PL_RE_W + '])(?![' + PL_RE_W + '])|(?<![' + PL_RE_W + '])(?=[' + PL_RE_W + ']))';
      else if (n === 'B' && !cls) out += '(?:(?<=[' + PL_RE_W + '])(?=[' + PL_RE_W + '])|(?<![' + PL_RE_W + '])(?![' + PL_RE_W + ']))';
      else if (n === 'A') out += '^'; else if (n === 'Z') out += '$';
      else if (/[dDsSnrtfv0-9]/.test(n)) out += '\\' + n;
      else if (n === 'x' || n === 'u') out += '\\' + n;
      else if (/[A-Za-z]/.test(n)) throw new PlErr('re: «\\' + n + '» не поддерживается');
      else if ('^$\\.*+?()[]{}|/'.includes(n)) out += '\\' + n;
      else out += '\\u{' + n.codePointAt(0).toString(16) + '}';
    } else if (c === '[' && !cls) { cls = true; out += c; if (p[i + 1] === '^') { out += '^'; i++; } if (p[i + 1] === ']') { out += '\\]'; i++; } }
    else if (c === ']' && cls) { cls = false; out += c; }
    else if (c === '(' && p.startsWith('(?P<', i) && !cls) { out += '(?<'; i += 3; }
    else if (c === '(' && p.startsWith('(?P=', i) && !cls) { const j = p.indexOf(')', i); out += '\\k<' + p.slice(i + 4, j) + '>'; i = j; }
    else if (c === '(' && p.startsWith('(?#', i) && !cls) { i = Math.max(p.indexOf(')', i), i); }
    else out += c;
  }
  return out;
}
function plRegex(pat, fl, extra) {
  if (pat && pat.isRe) { pat = pat.pattern; fl = fl === undefined ? pat.flags : fl; }
  fl = fl | 0; const key = pat + '\u0000' + fl + extra;
  if (PL_RE_CACHE.has(key)) { const r = PL_RE_CACHE.get(key); r.lastIndex = 0; return r; }
  let r;
  try { r = new RegExp(plReConv(String(pat)), 'u' + 'd' + (fl & 2 ? 'i' : '') + (fl & 8 ? 'm' : '') + (fl & 16 ? 's' : '') + (extra || '')); }
  catch (e) { throw e instanceof PlErr ? e : new PlErr('re: узор «' + pat + '» не поддерживается'); }
  if (PL_RE_CACHE.size > 200) PL_RE_CACHE.clear();
  PL_RE_CACHE.set(key, r); return r;
}
function plMatchObj(m, s) {
  const g1 = k => { const v = typeof k === 'string' ? (m.groups ? m.groups[k] : undefined) : m[k | 0]; if (v === undefined && typeof k !== 'string' && (k | 0) >= m.length) throw new PlErr('re: нет группы ' + k); return v === undefined ? null : v; };
  const idx = k => (typeof k === 'string' ? (m.indices.groups || {})[k] : m.indices[k | 0]) || [-1, -1];
  return {
    isMatch: true, string: s, pos: 0, lastindex: null,
    group: (...a) => !a.length ? m[0] : a.length === 1 ? g1(a[0]) : a.map(g1),
    groups: () => m.slice(1).map(x => x === undefined ? null : x),
    groupdict: () => new Map(Object.entries(m.groups || {}).map(([k, v]) => [k, v === undefined ? null : v])),
    start: k => idx(k === undefined ? 0 : k)[0], end: k => idx(k === undefined ? 0 : k)[1], span: k => idx(k === undefined ? 0 : k).slice(),
    expand: t => plReExpand(String(t), m),
  };
}
function plReExpand(t, m) {
  return t.replace(/\\(?:g<(\w+)>|(\d+)|([\\nt]))/g, (x, name, num, ch) => ch ? (ch === 'n' ? '\n' : ch === 't' ? '\t' : '\\') : (name !== undefined ? (/^\d+$/.test(name) ? m[+name] : (m.groups || {})[name]) : m[+num]) || '');
}
function plReSub(G, pat, repl, s, count, fl) {
  const rx = plRegex(pat, fl, 'g'); s = String(s); let out = '', last = 0, n = 0, m, guard = 0;
  while ((m = rx.exec(s)) && (!count || n < count) && ++guard < 100000) {
    out += s.slice(last, m.index) + (typeof repl === 'function' ? plStr(plCallFn(repl, G, [plMatchObj(m, s)])) : plReExpand(String(repl), m));
    last = m.index + m[0].length; n++; if (m[0] === '') rx.lastIndex++;
  }
  return [out + s.slice(last), n];
}
const plReOps = {
  search: (pat, s, fl) => { const m = plRegex(pat, fl, '').exec(String(s)); return m ? plMatchObj(m, String(s)) : null; },
  match: (pat, s, fl) => { const m = plRegex(pat, fl, 'y').exec(String(s)); return m ? plMatchObj(m, String(s)) : null; },
  fullmatch: (pat, s, fl) => { const rx = plRegex('(?:' + (pat && pat.isRe ? pat.pattern : pat) + ')(?![\\s\\S])', fl, 'y'); const m = rx.exec(String(s)); return m ? plMatchObj(m, String(s)) : null; },
  findall: (pat, s, fl) => { const rx = plRegex(pat, fl, 'g'); s = String(s); const out = []; let m, guard = 0; while ((m = rx.exec(s)) && ++guard < 100000) { out.push(m.length === 1 ? m[0] : m.length === 2 ? (m[1] === undefined ? '' : m[1]) : m.slice(1).map(x => x === undefined ? '' : x)); if (m[0] === '') rx.lastIndex++; } return out; },
  finditer: (pat, s, fl) => { const rx = plRegex(pat, fl, 'g'); s = String(s); const out = []; let m, guard = 0; while ((m = rx.exec(s)) && ++guard < 100000) { out.push(plMatchObj(m, s)); if (m[0] === '') rx.lastIndex++; } return out; },
  split: (pat, s, mx, fl) => { const rx = plRegex(pat, fl, 'g'); s = String(s); const out = []; let last = 0, n = 0, m, guard = 0; while ((m = rx.exec(s)) && (!mx || n < mx) && ++guard < 100000) { if (m[0] === '') { rx.lastIndex++; if (m.index >= s.length) break; continue; } out.push(s.slice(last, m.index), ...m.slice(1).map(x => x === undefined ? null : x)); last = m.index + m[0].length; n++; } out.push(s.slice(last)); return out; },
};
PL_MODS.re = Object.assign({
  I: 2, IGNORECASE: 2, M: 8, MULTILINE: 8, S: 16, DOTALL: 16, X: 64, VERBOSE: 64, U: 32, UNICODE: 32, A: 256, ASCII: 256,
  sub: function (pat, repl, s, count, fl) { return plReSub(this, pat, repl, s, count, fl)[0]; },
  subn: function (pat, repl, s, count, fl) { return plReSub(this, pat, repl, s, count, fl); },
  escape: s => String(s).replace(/[.*+?^${}()|[\]\\\-#&~\s]/g, '\\$&'),
  purge: () => null,
  compile: function (pat, fl) {
    const G = this; plRegex(pat, fl, '');
    const o = { isRe: true, pattern: pat, flags: fl | 0, groups: (String(pat).match(/\((?!\?)/g) || []).length };
    for (const k of ['search', 'match', 'fullmatch', 'findall', 'finditer']) o[k] = (s) => plReOps[k](o, s, o.flags);
    o.split = (s, mx) => plReOps.split(o, s, mx, o.flags);
    o.sub = (repl, s, c) => plReSub(G, o, repl, s, c, o.flags)[0]; o.subn = (repl, s, c) => plReSub(G, o, repl, s, c, o.flags);
    return o;
  },
}, plReOps);

/* collections, itertools, functools, operator */
const plKwSplit = a => ({ kw: a.length && a[a.length - 1] instanceof PlKw ? a.pop().m : new Map(), a });
const plProduct = (lists, cap) => { let out = [[]]; for (const l of lists) { const nx = []; for (const p of out) for (const x of l) { nx.push(p.concat([x])); if (nx.length > cap) throw new PlErr('itertools: слишком много сочетаний'); } out = nx; } return out; };
const plPerms = (a, r) => { const out = []; const rec = (cur, used) => { if (cur.length === r) { out.push(cur.slice()); if (out.length > 100000) throw new PlErr('itertools: слишком много сочетаний'); return; } for (let i = 0; i < a.length; i++) if (!used[i]) { used[i] = true; cur.push(a[i]); rec(cur, used); cur.pop(); used[i] = false; } }; rec([], []); return out; };
const plCombs = (a, r, rep) => { const out = []; const rec = (st, cur) => { if (cur.length === r) { out.push(cur.slice()); if (out.length > 100000) throw new PlErr('itertools: слишком много сочетаний'); return; } for (let i = st; i < a.length; i++) { cur.push(a[i]); rec(rep ? i : i + 1, cur); cur.pop(); } }; rec(0, []); return out; };
PL_MODS.collections = {
  OrderedDict: plKwFn(function (...a) { return PL_FUNCS.dict.apply(this, a); }),
  defaultdict: function (f) { return new PlDefMap(f === undefined ? null : f); },
  Counter: plKwFn(function (...a) { const { kw, a: p } = plKwSplit(a); const m = new PlDefMap(PL_FUNCS.int); if (p[0] instanceof Map) for (const [k, v] of p[0]) m.set(k, v); else if (p[0] != null) for (const x of plIterOf(p[0])) m.set(x, (m.get(x) || 0) + 1); for (const [k, v] of kw) m.set(k, v); return m; }),
  deque: (v) => v == null ? [] : plIterOf(v),
  namedtuple: function (name, fields) {
    const names = typeof fields === 'string' ? fields.replace(/,/g, ' ').split(/\s+/).filter(Boolean) : plIterOf(fields);
    const c = plMakeClass(String(name), [], Object.create(null)); c.pl.fields = names; c.pl.nt = true; return c;
  },
};
PL_MODS.itertools = {
  chain: plNs((...a) => [].concat(...a.map(plIterOf)), { from_iterable: v => [].concat(...plIterOf(v).map(plIterOf)) }),
  product: plKwFn(function (...a) { const { kw, a: p } = plKwSplit(a); const r = kw.has('repeat') ? kw.get('repeat') : 1; const ls = []; for (let i = 0; i < r; i++) for (const x of p) ls.push(plIterOf(x)); return plProduct(ls, 100000); }),
  permutations: (v, r) => { const a = plIterOf(v); return plPerms(a, r === undefined || r === null ? a.length : r); },
  combinations: (v, r) => plCombs(plIterOf(v), r, false), combinations_with_replacement: (v, r) => plCombs(plIterOf(v), r, true),
  accumulate: plKwFn(function (v, ...r) { const { kw, a } = plKwSplit(r); const f = a[0] || kw.get('func'); const out = []; for (const x of plIterOf(v)) out.push(out.length ? (f ? plCallFn(f, this, [out[out.length - 1], x]) : plBin('+', out[out.length - 1], x)) : (kw.has('initial') ? (f ? plCallFn(f, this, [kw.get('initial'), x]) : plBin('+', kw.get('initial'), x)) : x)); if (kw.has('initial')) out.unshift(kw.get('initial')); return out; }),
  islice: (v, a, b, c) => { const l = plIterOf(v); if (b === undefined) return l.slice(0, a === null ? undefined : a); const st = c || 1, out = []; for (let i = a || 0; i < (b === null ? l.length : Math.min(b, l.length)); i += st) out.push(l[i]); return out; },
  repeat: (x, n) => { if (n === undefined) throw new PlErr('itertools.repeat: бесконечно повторять нельзя, укажите число раз'); return Array.from({ length: Math.min(n, 100000) }, () => x); },
  zip_longest: plKwFn(function (...a) { const { kw, a: p } = plKwSplit(a); const ls = p.map(plIterOf), n = Math.max(0, ...ls.map(l => l.length)), fv = kw.has('fillvalue') ? kw.get('fillvalue') : null; return Array.from({ length: n }, (_, i) => ls.map(l => i < l.length ? l[i] : fv)); }),
  groupby: plKwFn(function (v, ...r) { const { kw, a } = plKwSplit(r); const f = a[0] || kw.get('key'); const out = []; for (const x of plIterOf(v)) { const k = f ? plCallFn(f, this, [x]) : x; if (out.length && plEq(out[out.length - 1][0], k)) out[out.length - 1][1].push(x); else out.push([k, [x]]); } return out; }),
  starmap: function (f, v) { return plIterOf(v).map(x => plCallFn(f, this, plIterOf(x))); },
  takewhile: function (f, v) { const out = []; for (const x of plIterOf(v)) { if (!plTruthy(plCallFn(f, this, [x]))) break; out.push(x); } return out; },
  dropwhile: function (f, v) { const l = plIterOf(v); let i = 0; while (i < l.length && plTruthy(plCallFn(f, this, [l[i]]))) i++; return l.slice(i); },
  compress: (v, sel) => { const s = plIterOf(sel); return plIterOf(v).filter((x, i) => plTruthy(s[i])); },
  pairwise: v => { const l = plIterOf(v); return l.slice(1).map((x, i) => [l[i], x]); },
  count: () => { throw new PlErr('itertools.count: бесконечный счётчик плеер не строит'); }, cycle: () => { throw new PlErr('itertools.cycle: бесконечный перебор плеер не строит'); },
};
PL_MODS.functools = {
  reduce: function (f, v, init) { const l = plIterOf(v); let acc, i = 0; if (arguments.length > 2) acc = init; else { if (!l.length) throw new PlErr('reduce: пустой список без начального значения'); acc = l[0]; i = 1; } for (; i < l.length; i++) acc = plCallFn(f, this, [acc, l[i]]); return acc; },
  partial: plKwFn(function (f, ...r) { const G = this, { kw, a } = plKwSplit(r); return function (...b) { const k2 = b.length && b[b.length - 1] instanceof PlKw ? b.pop().m : new Map(); const all = new Map([...kw, ...k2]); return f.plUser ? plInvoke(f, G, a.concat(b), all.size ? [...all] : null) : f.apply(G, a.concat(b)); }; }),
  wraps: () => f => f, lru_cache: f => typeof f === 'function' ? f : (g => g), cache: f => f,
  cmp_to_key: f => x => ({ plCmpFn: f, v: x }),
};
const plAttrPath = (o, path) => { for (const k of String(path).split('.')) o = plAttr(o, k); return o; };
PL_MODS.operator = {
  itemgetter: (...ks) => o => ks.length === 1 ? plIdx1(o, ks[0]) : ks.map(k => plIdx1(o, k)), attrgetter: (...ns) => o => ns.length === 1 ? plAttrPath(o, ns[0]) : ns.map(n => plAttrPath(o, n)),
  add: (a, b) => plBin('+', a, b), sub: (a, b) => plBin('-', a, b), mul: (a, b) => plBin('*', a, b), truediv: (a, b) => plBin('/', a, b), floordiv: (a, b) => plBin('//', a, b), mod: (a, b) => plBin('%', a, b), neg: a => -a,
  eq: (a, b) => plEq(a, b), ne: (a, b) => !plEq(a, b), lt: (a, b) => plCmpVals('<', a, b), le: (a, b) => plCmpVals('<=', a, b), gt: (a, b) => plCmpVals('>', a, b), ge: (a, b) => plCmpVals('>=', a, b),
  not_: a => !plTruthy(a), contains: (a, b) => plCmpVals('in', b, a), getitem: (a, b) => plIdx1(a, b), concat: (a, b) => plBin('+', a, b),
};
PL_MODS.dataclasses = { dataclass: f => f, field: plKwFn(function (...a) { const kw = plKwSplit(a).kw; return { plField: true, dflt: kw.get('default'), factory: kw.get('default_factory') || null, has: kw.has('default') }; }) };
PL_MODS.typing = new Proxy({}, { get: (o, k) => typeof k === 'string' ? new PlInert(k) : undefined, has: (o, k) => typeof k === 'string' && /^[A-Z]/.test(k) });

/* ---------- персонажи и реплики из Python: e("текст"), narrator("…"), renpy.say(who, "…") ---------- */
class PlSpeaker {
  constructor(tag, sp) { this.tag = tag; this.sp = sp || null; }            // tag — имя из define; sp — { name, color, whatColor } у Character(...), созданного прямо в коде
  toJSON() { return '<Character ' + (this.tag || (this.sp && this.sp.name) || '') + '>'; }
}
function plSpeakerOf(G, n) {
  if (n === 'narrator') return new PlSpeaker('narrator', null);
  return G.prog && G.prog.chars && G.prog.chars.has(n) ? new PlSpeaker(n, null) : null;
}
function plPySay(G, who, text) {
  const sp = who instanceof PlSpeaker ? who : who === null || who === undefined ? new PlSpeaker('narrator', null) : new PlSpeaker(null, { name: plStr(who), color: '', whatColor: '' });
  const q = G.sayQ || (G.sayQ = []), tx = plStr(text);
  let run = 0; for (let i = q.length - 1; i >= 0 && q[i].text === tx && q[i].sp.tag === sp.tag && ++run < 8; i--);
  if (run >= 8 || q.length >= 300) {                    // код крутится и без конца говорит одно и то же: обычно это ввод с клавиатуры, которого в плеере нет
    q.length = 0;
    throw new PlErr('код повторяет реплику без конца — похоже на цикл, который ждёт ввода с клавиатуры (в плеере его нет)');
  }
  q.push({ sp, text: tx });
  return null;
}
const plCharacter = (dyn, nvl) => plKwFn(function (...a) {
  const { kw, a: p } = plKwSplit(a);
  const nm = p[0] === null || p[0] === undefined ? '' : plStr(p[0]);
  const c = kw.get('color'), w = kw.get('what_color'), kd = kw.get('kind');
  return new PlSpeaker(null, { name: dyn && nm ? '[' + nm + ']' : nm, color: typeof c === 'string' ? c : '', whatColor: typeof w === 'string' ? w : '', nvl: !!nvl || kd === 'nvl' || (kd instanceof PlSpeaker && !!kd.sp && !!kd.sp.nvl) });
});
Object.assign(PL_FUNCS, { Character: plCharacter(false), ADVCharacter: plCharacter(false), NVLCharacter: plCharacter(false, true), DynamicCharacter: plCharacter(true), __: v => v });
/** Безвредные заглушки оформления Ren'Py: код вроде $ x = Text("…") или define flash = Fade(.1, 0, .5) не даёт замечаний и ничего не делает. */
for (const n of ('Text Image Solid Fixed Frame Null Transform Position At Function SetVariable SetField SetDict ToggleVariable ToggleField SetScreenVariable ToggleScreenVariable ' +
  'Return Jump Call Show Hide Notify Play Stop Queue Pause Dissolve ImageDissolve AlphaDissolve Fade Pixellate MoveTransition CropMove PushMove ComposeTransition MultipleTransition ZoomInOut ' +
  'Color Gallery MusicRoom ConditionSwitch DynamicDisplayable LiveComposite LiveCrop Tile Window VBox HBox Grid Viewport Motion Animation Movie Alpha ShowMenu Quit Confirm OpenURL ' +
  'Preference MainMenu Rollback RollForward Skip Replay FileSave FileLoad FileAction FileDelete Screenshot Help If NullAction AddToSet RemoveFromSet SelectedIf SensitiveIf Scroll ' +
  'StopSkipping Language Mixer HideInterface Camera ImageReference Flatten Crop Scale Composite Zoom Rotate Revolve Move Easeout Ease Easein Pan ' +
  'Placeholder Live2D ParameterizedText SpriteManager Drag DragGroup AlphaMask AnimatedValue StaticValue DictValue FieldValue VariableValue ScreenVariableValue DictInputValue FieldInputValue VariableInputValue ' +
  'ScreenVariableInputValue ToggleDict SetLocalVariable ToggleLocalVariable Dismiss ShowTransient CurrentScreenName FileTakeScreenshot FileUsedSlots FileSlotName FileSaveName FileTime FileNewest FileLoadable').split(' ')) PL_FUNCS[n] = new PlInert(n);
for (const n of ['im', 'ui', 'achievement', 'style', 'layout', 'theme', 'define', 'iap']) if (!(n in PL_FUNCS)) PL_FUNCS[n] = new PlInert(n);
const PL_RPY_VERSION = [8, 3, 0, 24071200];
/** Недостающие функции renpy.*: безобидные ответы на вопросы («идёт ли пропуск?») и несколько настоящих (renpy.say, renpy.scene). */
function plInstallRenpy(G) {
  const R = G.names.renpy;
  Object.assign(R, {
    config: G.names.config, preferences: G.names.preferences, store: G.names.store,
    version: () => "Ren'Py " + PL_RPY_VERSION.slice(0, 3).join('.'), version_only: PL_RPY_VERSION.slice(0, 3).join('.'), version_tuple: PL_RPY_VERSION.slice(), version_name: 'plugin',
    windows: false, macintosh: false, linux: true, android: false, ios: false, mobile: false, web: false, emscripten: false,
    in_rollback: () => false, is_skipping: () => false, is_seen: () => false, is_start_interaction: () => false, in_fixed_rollback: () => false,
    fix_rollback: () => null, suspend_rollback: () => null, can_load: () => false, list_saved_games: () => [], save: () => null, load: () => null, unlink_save: () => null, rename_save: () => null, copy_save: () => null,
    file: () => new PlInert('renpy.file'), open_file: () => new PlInert('renpy.open_file'), loadable: () => false, list_files: () => [], known_languages: () => [],
    exists: () => false, image_exists: n => G.images.has(plStr(n).trim()), get_game_runtime: () => 0, get_say_attributes: () => null, last_say: () => null,
    get_mouse_pos: () => [0, 0], get_physical_size: () => [1280, 720], get_renderer_info: () => new Map(), vibrate: () => null, log: () => null, dynamic: () => null,
    say: plKwFn(function (who, what) { return plPySay(G, who, what); }),
    scene: plKwFn(function () { G.disp.layers = []; return null; }),
    display_menu: plKwFn(function (items) {
      const it = plIterOf(items || []).find(x => Array.isArray(x) && x.length > 1 && x[1] !== null && x[1] !== undefined);
      G.warn('renpy.display_menu: плеер не показывает такое меню, выбран первый пункт'); return it ? it[1] : null;
    }),
    call_in_new_context: l => { throw new PlJumpSig('call', plStr(l)); },
    invoke_in_thread: (f, ...a) => plCallFn(f, G, a),
    utter_restart: () => { G.warn('renpy.utter_restart: плеер полный перезапуск не делает'); return null; },
  });
}
