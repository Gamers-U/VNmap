/* ============================================================
   Классы из сценария: class Name(Base): …, методы, наследование, super(),
   @staticmethod / @classmethod / @property, особые методы (__init__, __str__, __eq__, __add__ …).
   Часть python-движка плеера (playeng.js): класс — настоящая JS-функция с признаком plClass,
   экземпляр — PlObj { cls, d }. Все функции здесь глобальные, как и во всей сборке.
   ============================================================ */

let PL_CUR = null;                               // игра, в которой идёт выполнение: нужна особым методам (__str__, __eq__ …), которые вызываются из глубины вычислений
const PL_NOTIMPL = { notImplemented: true };     // NotImplemented: «этот метод тут не подходит, попробуй другую сторону»
class PlObj {
  constructor(cls) { this.cls = cls; this.d = Object.create(null); }
  toJSON() { return { '@': this.cls.pl.name, d: this.d }; }
}
class PlProp { constructor(get) { this.get = get; this.set = null; } }
class PlSuper { constructor(self, owner) { this.self = self; this.owner = owner; } }
const plIsClass = v => typeof v === 'function' && v.plClass === true;

/** Порядок поиска по базовым классам (C3, как в Python). */
function plMro(cls) {
  const seqs = cls.pl.bases.map(b => b.pl.mro.slice()); seqs.push(cls.pl.bases.slice());
  const out = [cls];
  for (;;) {
    const ne = seqs.filter(s => s.length);
    if (!ne.length) return out;
    let cand = null;
    for (const s of ne) { if (!ne.some(t => t.indexOf(s[0]) > 0)) { cand = s[0]; break; } }
    if (!cand) throw new PlErr('class «' + cls.pl.name + '»: базовые классы нельзя выстроить в порядок');
    out.push(cand);
    for (const s of seqs) if (s[0] === cand) s.shift();
  }
}
function plMakeClass(name, bases, dict) {
  const cls = function (...args) { return plInstantiate(cls, PL_CUR, args, null); };
  cls.plClass = true; cls.pl = { name, bases, dict, mro: null };
  cls.pl.mro = plMro(cls);
  for (const k of Object.keys(dict)) {         // каждому методу — класс, в котором он записан: по нему работает super()
    const v = dict[k];
    for (const f of v instanceof PlProp ? [v.get, v.set] : [v]) if (typeof f === 'function' && f.plUser && f.pl && !f.pl.owner) f.pl.owner = cls;
  }
  return cls;
}
/** Поле класса или его родителей: { v, c } или null. */
function plClsFind(cls, n) {
  for (const c of cls.pl.mro) if (n in c.pl.dict) return { v: c.pl.dict[n], c };
  return null;
}
/** Метод, привязанный к объекту: вызывается уже с self первым аргументом. */
function plBind(fn, self) {
  const b = function (...args) { return plInvoke(b, this, args, null); };
  b.plUser = true; b.pl = fn.pl; b.plBound = fn; b.plSelf = self;
  return b;
}
/** Что получается из поля класса: через объект (self) или через сам класс (self = null). */
function plClsMember(v, self, cls) {
  if (typeof v === 'function' && v.plUser && !v.plBound) {
    if (v.plKind === 'static') return v;
    if (v.plKind === 'class') return plBind(v, cls);
    return self ? plBind(v, self) : v;
  }
  return v;
}
function plObjGet(o, n) {
  const cls = o.cls;
  if (n === '__class__') return cls;
  if (n === '__dict__') return new Map(Object.entries(o.d));
  if (cls.pl.nt || plFieldsOf(cls)) {
    const fl = plFieldsOf(cls);
    if (n === '_asdict') return () => new Map(fl.map(k => [k, o.d[k]]));
    if (n === '_fields') return fl.slice();
    if (n === '_replace') return plKwFn(function (...a) { const kw = a.length && a[a.length - 1] instanceof PlKw ? a.pop().m : new Map(); const c = new PlObj(cls); Object.assign(c.d, o.d); for (const [k, v] of kw) { if (!fl.includes(k)) throw new PlErr('_replace: нет поля «' + k + '»'); c.d[k] = v; } return c; });
  }
  const f = plClsFind(cls, n);
  if (f && f.v instanceof PlProp) return plInvoke(plBind(f.v.get, o), PL_CUR, [], null);     // свойство важнее одноимённого поля объекта
  if (n in o.d) return o.d[n];
  if (f) return plClsMember(f.v, o, cls);
  const ga = plClsFind(cls, '__getattr__');
  if (ga && typeof ga.v === 'function' && ga.v.plUser) return plInvoke(plBind(ga.v, o), PL_CUR, [n], null);
  throw new PlErr('у объекта «' + cls.pl.name + '» нет поля «' + n + '»');
}
function plObjSet(o, n, v, G) {
  const f = plClsFind(o.cls, n);
  if (f && f.v instanceof PlProp) {
    if (!f.v.set) throw new PlErr('«' + n + '» — свойство без записи, присвоить его нельзя');
    plInvoke(plBind(f.v.set, o), G, [v], null); return;
  }
  o.d[n] = v;
}
function plClsAttr(cls, n) {
  if (n === '__name__') return cls.pl.name;
  if (n === '__mro__') return cls.pl.mro.slice();
  if (n === '__bases__') return cls.pl.bases.slice();
  if (n === '__dict__') return new Map(Object.entries(cls.pl.dict));
  const f = plClsFind(cls, n);
  if (!f) throw new PlErr('у класса «' + cls.pl.name + '» нет «' + n + '»');
  return plClsMember(f.v, null, cls);
}
function plSuperGet(s, n) {
  const selfCls = s.self instanceof PlObj ? s.self.cls : s.self;
  if (!plIsClass(selfCls)) throw new PlErr('super(): вторым аргументом нужен объект класса');
  const mro = selfCls.pl.mro;
  for (let k = mro.indexOf(s.owner) + 1; k < mro.length; k++) {
    if (!(n in mro[k].pl.dict)) continue;
    const v = mro[k].pl.dict[n];
    if (v instanceof PlProp) return plInvoke(plBind(v.get, s.self), PL_CUR, [], null);
    return plClsMember(v, s.self instanceof PlObj ? s.self : null, selfCls);
  }
  if (n === '__init__' || n === '__post_init__') return () => null;     // базовый object: инициализировать нечего
  throw new PlErr('у родительских классов нет «' + n + '»');
}
function plInstantiate(cls, G, args, kw) {
  G = G || PL_CUR;
  const o = new PlObj(cls);
  const init = plClsFind(cls, '__init__'), fields = plFieldsOf(cls);
  if (init && typeof init.v === 'function' && init.v.plUser) plInvoke(plBind(init.v, o), G, args, kw);
  else if (fields) plFillFields(cls, o, fields, G, args, kw);
  else if (args.length || (kw && kw.length)) throw new PlErr('класс «' + cls.pl.name + '» создаётся без аргументов: в нём нет __init__');
  return o;
}
/** Поля namedtuple и @dataclass (по порядку, с полями родителей): null — у класса таких нет. */
function plFieldsOf(cls) {
  let out = null;
  for (const c of cls.pl.mro.slice().reverse()) if (c.pl.fields) { out = out || []; for (const f of c.pl.fields) if (!out.includes(f)) out.push(f); }
  return out;
}
function plFillFields(cls, o, fields, G, args, kw) {
  if (args.length > fields.length) throw new PlErr('«' + cls.pl.name + '»: полей ' + fields.length + ', а передано ' + args.length);
  const given = new Set();
  args.forEach((v, i) => { o.d[fields[i]] = v; given.add(fields[i]); });
  for (const [k, v] of kw || []) { if (!fields.includes(k)) throw new PlErr('«' + cls.pl.name + '»: нет поля «' + k + '»'); if (given.has(k)) throw new PlErr('«' + cls.pl.name + '»: поле «' + k + '» задано дважды'); o.d[k] = v; given.add(k); }
  for (const f of fields) {
    if (given.has(f)) continue;
    const d = plClsFind(cls, f);
    if (!d) throw new PlErr('«' + cls.pl.name + '»: не передано поле «' + f + '»');
    if (d.v && d.v.plField) o.d[f] = d.v.factory ? plCallFn(d.v.factory, G, []) : d.v.dflt;
    else o.d[f] = plClone(d.v);                      // изменяемое значение по умолчанию у каждого объекта своё
  }
}
/** Вызов особого метода объекта: undefined — такого метода у класса нет. */
function plUserCall(o, name, args) {
  const f = plClsFind(o.cls, name);
  if (!f || typeof f.v !== 'function' || !f.v.plUser) return undefined;
  if (!PL_CUR) throw new PlErr('нет работающей игры для вызова «' + name + '»');
  return plInvoke(plBind(f.v, o), PL_CUR, args || [], null);
}
function plCallObj(o, G, args, kw) {
  const f = plClsFind(o.cls, '__call__');
  if (!f || typeof f.v !== 'function' || !f.v.plUser) throw new PlErr('объект «' + o.cls.pl.name + '» нельзя вызвать: в классе нет __call__');
  return plInvoke(plBind(f.v, o), G, args, kw);
}

/* ---------- операции над объектами ---------- */
const PL_BINOP = { '+': '__add__', '-': '__sub__', '*': '__mul__', '/': '__truediv__', '//': '__floordiv__', '%': '__mod__', '**': '__pow__', '&': '__and__', '|': '__or__', '^': '__xor__' };
const PL_CMPOP = { '<': '__lt__', '>': '__gt__', '<=': '__le__', '>=': '__ge__' };
const PL_REFLOP = { '<': '__gt__', '>': '__lt__', '<=': '__ge__', '>=': '__le__' };
const plGot = r => r !== undefined && r !== PL_NOTIMPL;
function plObjBin(op, a, b) {
  const n = PL_BINOP[op];
  if (n) {
    if (a instanceof PlObj) { const r = plUserCall(a, n, [b]); if (plGot(r)) return r; }
    if (b instanceof PlObj) { const r = plUserCall(b, '__r' + n.slice(2), [a]); if (plGot(r)) return r; }
  }
  throw new PlErr('операция «' + op + '» для ' + plTypeName(a) + ' и ' + plTypeName(b) + ' не задана (нет ' + (n || '…') + ')');
}
function plObjCmp(op, a, b) {
  if (a instanceof PlObj) { const r = plUserCall(a, PL_CMPOP[op], [b]); if (plGot(r)) return plTruthy(r); }
  if (b instanceof PlObj) { const r = plUserCall(b, PL_REFLOP[op], [a]); if (plGot(r)) return plTruthy(r); }
  throw new PlErr('нельзя сравнить ' + plTypeName(a) + ' и ' + plTypeName(b) + ' (нет ' + PL_CMPOP[op] + ')');
}
function plObjEq(a, b) {
  if (a instanceof PlObj && b instanceof PlObj && a.cls === b.cls && !plClsFind(a.cls, '__eq__')) { const fl = plFieldsOf(a.cls); if (fl) return fl.every(k => plEq(a.d[k], b.d[k])); }
  if (a instanceof PlObj) { const r = plUserCall(a, '__eq__', [b]); if (plGot(r)) return plTruthy(r); }
  if (b instanceof PlObj) { const r = plUserCall(b, '__eq__', [a]); if (plGot(r)) return plTruthy(r); }
  return false;
}
function plObjTruthy(o) {
  let r = plUserCall(o, '__bool__'); if (r !== undefined) return plTruthy(r);
  r = plUserCall(o, '__len__'); if (r !== undefined) return r > 0;
  return true;
}
function plTypeName(v) { return v instanceof PlObj ? '«' + v.cls.pl.name + '»' : v === null || v === undefined ? 'None' : typeof v === 'string' ? 'строки' : typeof v === 'number' ? 'числа' : Array.isArray(v) ? 'списка' : 'значения'; }
function plObjStr(o, reprOnly) {
  for (const n of reprOnly ? ['__repr__'] : ['__str__', '__repr__']) { const r = plUserCall(o, n); if (r !== undefined) return plStr(r); }
  const fl = plFieldsOf(o.cls);
  if (fl) return o.cls.pl.name + '(' + fl.map(k => k + '=' + plRepr(o.d[k])).join(', ') + ')';
  return '<' + o.cls.pl.name + ' object>';
}
/** Как показать значение в окне «Переменные»: у объекта без своего __repr__ / __str__ — «Имя(поле=значение, …)». */
function plVarText(v) {
  let s;
  if (v instanceof PlObj) {
    try {
      if (plClsFind(v.cls, '__repr__') || plClsFind(v.cls, '__str__')) s = plObjStr(v, !plClsFind(v.cls, '__str__'));
    } catch (e) { s = null; }
    if (!s) s = v.cls.pl.name + '(' + Object.keys(v.d).map(k => k + '=' + plRepr(v.d[k])).join(', ') + ')';
  } else s = plRepr(v);
  return s.length > 160 ? s.slice(0, 157) + '…' : s;
}
/** for x in объект: __iter__ возвращает список или другой объект с __next__ (конец — raise StopIteration). */
function plObjIter(o) {
  const fl = plFieldsOf(o.cls);
  if (fl && o.cls.pl.nt) return fl.map(k => o.d[k]);        // namedtuple: перебирается и раскладывается, как кортеж
  const it = plUserCall(o, '__iter__');
  if (it === undefined) throw new PlErr('по объекту «' + o.cls.pl.name + '» нельзя перебирать: в классе нет __iter__');
  if (!(it instanceof PlObj)) return plIterOf(it);
  const out = [];
  for (let i = 0; i < 100000; i++) {
    let r;
    try { r = plUserCall(it, '__next__'); } catch (e) { if (e instanceof PlErr && /StopIteration/.test(e.message)) return out; throw e; }
    if (r === undefined) throw new PlErr('у итератора «' + it.cls.pl.name + '» нет __next__');
    out.push(r);
  }
  throw new PlErr('итератор не кончается');
}

/* ---------- встроенные функции, связанные с классами ---------- */
Object.assign(PL_FUNCS, {
  object: () => new PlObj(PL_OBJECT_CLS),
  NotImplemented: PL_NOTIMPL,
  super: function (cls, obj) {
    if (arguments.length >= 2) return new PlSuper(obj, cls);
    for (let f = this.fr; f; f = f.up) if (f.owner) return new PlSuper(f.self, f.owner);
    throw new PlErr('super() можно вызывать только внутри метода класса');
  },
  type: v => v instanceof PlObj ? v.cls : v === null || v === undefined ? null : typeof v === 'boolean' ? PL_FUNCS.bool : typeof v === 'number' ? (Number.isInteger(v) ? PL_FUNCS.int : PL_FUNCS.float) : typeof v === 'string' ? PL_FUNCS.str : Array.isArray(v) ? PL_FUNCS.list : v instanceof Set ? PL_FUNCS.set : v instanceof Map ? PL_FUNCS.dict : PL_FUNCS.type,
  issubclass: (a, b) => plIsClass(a) && (Array.isArray(b) ? b : [b]).some(x => a.pl.mro.includes(x) || x === PL_FUNCS.object),
  callable: v => typeof v === 'function' || (v instanceof PlObj && !!plClsFind(v.cls, '__call__')),
  staticmethod: f => { if (typeof f === 'function') f.plKind = 'static'; return f; },
  classmethod: f => { if (typeof f === 'function') f.plKind = 'class'; return f; },
  property: (g, s) => { const p = new PlProp(g); if (s) p.set = s; return p; },
});
const PL_OBJECT_CLS = (() => { const c = function () { return new PlObj(c); }; c.plClass = true; c.pl = { name: 'object', bases: [], dict: Object.create(null), mro: null }; c.pl.mro = [c]; return c; })();
