'use strict';
/* «Настоящие игры» и плеер, десятый пакет (1.7.74): плеер понимает классы и больше языка Python.
   Улучшения плеера:
   1) классы из сценария: class, методы, __init__, наследование, super(), @staticmethod / @classmethod / @property, __str__ / __eq__ / __add__ / __lt__ …;
   2) недостающие места языка: 0b / 0o / 0x, срезы с шагом и присваивание срезу, звёздочка в присваивании, генераторные выражения, методы строк и словарей;
   3) стандартные модули: math, time, copy, json, re, string, os.path, datetime, collections, itertools, functools;
   4) реплики из Python: e("текст"), narrator("…"), renpy.say(…);
   5) безвредные заглушки Ren'Py (Dissolve, Text, Image, SetVariable …) и ещё около сорока функций renpy.* — без замечаний «имя не определено».
   Запуск: python3 build.py && node tests/rw10.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);
  // играет сценарий: реплики, переменные и замечания
  const play = (src, opt) => ev(([s, o]) => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: s }]);
    const g = new PlGame(prog, Object.assign({ maxSteps: 5000 }, o || {}));
    let e = g.begin('start'); const says = []; let n = 0;
    while (e && (e.type === 'say' || e.type === 'pause') && n++ < 200) { if (e.type === 'say') says.push(e.text); e = g.advance(); }
    return { says, end: e && e.type, err: e && e.text, warns: prog.warns.concat(g.warns), vars: Object.fromEntries(Object.keys(g.vars).map(k => { try { return [k, JSON.parse(JSON.stringify(g.vars[k], (kk, v) => v instanceof Map ? Object.fromEntries(v) : v instanceof Set ? [...v] : typeof v === 'function' ? '<f>' : v))]; } catch (e) { return [k, '<цикл>']; } })), uv: g.userVars().map(x => x[0]) };
  }, [src, opt]);
  const L = (...a) => a.join('\n');

  console.log('— классы');
  const c1 = await play(L('init python:', '    class Item:', '        count = 0', '        def __init__(self, name, price=10):', '            self.name = name', '            self.price = price', '            Item.count += 1',
    '        def label(self):', '            return self.name + ":" + str(self.price)', '        def __str__(self):', '            return "Item " + self.name',
    'label start:', '    python:', '        a = Item("меч", 30)', '        b = Item("щит")', '        r = [a.label(), b.label(), Item.count, str(a)]', '    e "[a] и [b.name]"', '    return'));
  ok(JSON.stringify(c1.vars.r) === '["меч:30","щит:10",2,"Item меч"]' && c1.says[0] === 'Item меч и щит' && c1.warns.length === 0, 'класс: __init__, метод, поле класса и __str__ в реплике', c1);
  ok(!c1.uv.includes('Item'), 'класс не попадает в список переменных', c1.uv);

  const c2 = await play(L('init python:', '    class Hero(object):', '        def __init__(self, name):', '            self.name = name', '            self.hp = 10', '        def hit(self, n):', '            self.hp -= n', '            return self', '        def info(self):', '            return self.name + " " + str(self.hp)',
    '    class Mage(Hero):', '        def __init__(self, name, mana):', '            super().__init__(name)', '            self.mana = mana', '        def info(self):', '            return "маг " + super().info() + " " + str(self.mana)',
    '    class Boss(Mage):', '        def info(self):', '            return "босс/" + Mage.info(self)',
    'label start:', '    python:', '        m = Mage("Ли", 7)', '        m.hit(3).hit(2)', '        b = Boss("Зар", 1)', '        r = [m.info(), b.info(), isinstance(m, Hero), isinstance(b, Mage), isinstance(m, Boss), issubclass(Boss, Hero), type(b).__name__, b.__class__.__name__]', '    e "ok"', '    return'));
  ok(JSON.stringify(c2.vars.r) === '["маг Ли 5 7","босс/маг Зар 10 1",true,true,false,true,"Boss","Boss"]' && c2.warns.length === 0, 'наследование: super() без аргументов, Mage.info(self), isinstance / issubclass / type', c2);

  const c3 = await play(L('init python:', '    class Shop:', '        rate = 2', '        def __init__(self):', '            self._cash = 5', '        @staticmethod', '        def twice(x):', '            return x * 2', '        @classmethod', '        def make(cls):', '            return cls()', '        @property', '        def cash(self):', '            return self._cash',
    '        @cash.setter', '        def cash(self, v):', '            self._cash = max(0, v)', '        def scaled(self):', '            return self.cash * self.rate',
    'label start:', '    python:', '        s = Shop.make()', '        s.cash = -4', '        t = Shop()', '        t.cash = 7', '        t.rate = 3', '        r = [Shop.twice(4), s.twice(5), s.cash, t.cash, t.scaled(), s.scaled(), Shop.rate]', '    e "ok"', '    return'));
  ok(JSON.stringify(c3.vars.r) === '[8,10,0,7,21,0,2]' && c3.warns.length === 0, '@staticmethod, @classmethod, @property с setter, поле класса и его замена у объекта', c3);

  const c4 = await play(L('init python:', '    class V:', '        def __init__(self, x, y):', '            self.x = x', '            self.y = y', '        def __add__(self, o):', '            return V(self.x + o.x, self.y + o.y)', '        def __mul__(self, k):', '            return V(self.x * k, self.y * k)', '        def __eq__(self, o):', '            return isinstance(o, V) and self.x == o.x and self.y == o.y',
    '        def __lt__(self, o):', '            return self.x < o.x', '        def __len__(self):', '            return 2', '        def __repr__(self):', '            return "V(%d, %d)" % (self.x, self.y)', '        def __getitem__(self, i):', '            return [self.x, self.y][i]', '        def __contains__(self, k):', '            return k in (self.x, self.y)', '        def __call__(self, d):', '            return self.x + d',
    'label start:', '    python:', '        a = V(1, 2)', '        b = V(3, 4)', '        c = a + b * 2', '        lst = sorted([b, c, a])', '        r = [c == V(7, 10), a == b, a != b, a < b, b > a, len(a), a[1], 2 in a, 9 in a, a(5), repr(a), str(lst), max([a, b, c]).x]', '    e "[c]"', '    return'));
  ok(JSON.stringify(c4.vars.r) === '[true,false,true,true,true,2,2,true,false,6,"V(1, 2)","[V(1, 2), V(3, 4), V(7, 10)]",7]' && c4.says[0] === 'V(7, 10)' && c4.warns.length === 0, 'особые методы: + * == < len [] in вызов repr, sorted и max для объектов', c4);

  const c5 = await play(L('init python:', '    class Bag:', '        def __init__(self):', '            self.items = []', '            self.me = self', '        def add(self, x):', '            self.items.append(x)', '        def __iter__(self):', '            return iter(self.items)',
    'default bag = Bag()', 'label start:', '    $ bag.add("яблоко")', '    e "[len(bag.items)]"', '    $ bag.add("нож")', '    python:', '        got = [x for x in bag]', '        same = bag.me is bag', '    e "[got]"', '    return'));
  ok(c5.says[0] === '1' && JSON.stringify(c5.vars.got) === '["яблоко","нож"]' && c5.vars.same === true && c5.warns.length === 0, 'объект в default: откат и копии состояния не теряют его поля; цикл по объекту через __iter__; ссылка на себя не ломает копирование', c5);
  const c5b = await ev(() => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: 'init python:\n    class Bag:\n        def __init__(self):\n            self.items = []\n            self.me = self\ndefault bag = Bag()\nlabel start:\n    $ bag.items.append(1)\n    e "раз"\n    $ bag.items.append(2)\n    e "два"\n    $ bag.items.append(3)\n    e "три"\n    return' }]);
    const g = new PlGame(prog, { maxSteps: 5000 }); let e = g.begin('start'); e = g.advance(); e = g.advance();
    const n1 = g.vars.bag.d.items.length; const ev2 = g.back(); const n2 = g.vars.bag.d.items.length;
    return { n1, n2, cyc: g.vars.bag.d.me === g.vars.bag, text: ev2 && ev2.text };
  });
  ok(c5b.n1 === 3 && c5b.n2 === 2 && c5b.cyc && c5b.text === 'два', 'кнопка «Назад» возвращает и состояние объекта (список в поле), ссылка на себя сохраняется', c5b);

  const c6 = await play(L('init python:', '    class A:', '        def __init__(self):', '            self.v = 1', '        def boom(self):', '            return self.nope', '        def bad(self):', '            return 1 / 0',
    'label start:', '    python:', '        a = A()', '        t1 = hasattr(a, "v")', '        t2 = hasattr(a, "zz")', '        t3 = getattr(a, "zz", 5)', '        setattr(a, "zz", 8)', '        t4 = a.zz', '    $ a.boom()', '    $ a.bad()', '    $ b = A(1)', '    e "дальше"', '    return'));
  ok(c6.vars.t1 === true && c6.vars.t2 === false && c6.vars.t3 === 5 && c6.vars.t4 === 8 && c6.says[0] === 'дальше', 'hasattr / getattr / setattr для объектов; ошибки в методах не останавливают игру', c6);
  ok(c6.warns.some(w => /в методе «A\.boom».*нет поля «nope»/.test(w)) && c6.warns.some(w => /в методе «A\.bad»/.test(w)) && c6.warns.some(w => /лишних аргументов/.test(w)), 'замечания называют класс и метод, где случилась ошибка', c6.warns);

  const c7 = await play(L('init python:', '    from collections import namedtuple', '    from dataclasses import dataclass, field', '    P = namedtuple("P", "x y")', '    @dataclass', '    class Stat:', '        hp: int = 10', '        tags: list = field(default_factory=list)', '        name: str = "x"',
    'label start:', '    python:', '        p = P(1, y=5)', '        a, b = p', '        q = p._replace(x=9)', '        s1 = Stat(3)', '        s2 = Stat(3)', '        s1.tags.append("a")', '        r = [a, b, p.x, p[1], len(p), q.x, repr(p), s1 == s2, s2 == Stat(3), repr(s1), s2.tags, Stat(name="z").name]', '    e "ok"', '    return'));
  ok(JSON.stringify(c7.vars.r) === '[1,5,1,5,2,9,"P(x=1, y=5)",false,true,"Stat(hp=3, tags=[\'a\'], name=\'x\')",[],"z"]' && c7.warns.length === 0, 'namedtuple и @dataclass: поля, значения по умолчанию, field(default_factory), сравнение, repr, разложение по переменным', c7);

  console.log('— язык Python');
  const l1 = await play(L('label start:', '    python:', '        a = [0b101, 0o17, 0x1f, 1 << 4, 256 >> 3, 6 ^ 3]', '        s = "hello"', '        x = [1, 2, 3, 4, 5]',
    '        b = [s[::-1], x[::2], x[3:0:-1], x[::-2], s[1:4], s[-3:]]', '        y = [1, 2, 3, 4, 5]', '        y[1:3] = [9, 9, 9]', '        z = [1, 2, 3, 4, 5, 6]', '        del z[::2]', '        w = [1, 2, 3]', '        w[::2] = [7, 8]',
    '        h, *t = [1, 2, 3]', '        *i, j = [1, 2, 3]', '        k, *m, n = [1, 2, 3, 4, 5]', '        c = [*x[:2], *"ab", 0]', '        g = sum(i * i for i in range(4))', '        gl = list(ch for ch in "ab")', '        ga = any(v > 3 for v in x)',
    '        r = [h, t, i, j, k, m, n]', '    e "ok"', '    return'));
  ok(JSON.stringify(l1.vars.a) === '[5,15,31,16,32,5]' && JSON.stringify(l1.vars.b) === '["olleh",[1,3,5],[4,3,2],[5,3,1],"ell","llo"]' && l1.warns.length === 0, '0b / 0o / 0x, сдвиги, срезы с шагом и отрицательные срезы', l1);
  ok(JSON.stringify(l1.vars.y) === '[1,9,9,9,4,5]' && JSON.stringify(l1.vars.z) === '[2,4,6]' && JSON.stringify(l1.vars.w) === '[7,2,8]', 'присваивание срезу, срезу с шагом и del по срезу', l1.vars);
  ok(JSON.stringify(l1.vars.r) === '[1,[2,3],[1,2],3,1,[2,3,4],5]' && JSON.stringify(l1.vars.c) === '[1,2,"a","b",0]' && l1.vars.g === 14 && JSON.stringify(l1.vars.gl) === '["a","b"]' && l1.vars.ga === true, 'a, *b = …, *a, b = …, [*x, *y] и генераторные выражения', l1.vars);

  const l2 = await play(L('label start:', '    python:', '        n = 7', '        pi = 3.14159', '        name = "Лиза"', '        d = {"k": 5}',
    '        a = [f"{n}+{n}={n + n}", f"{pi:.2f}|{n:>4}|{n:03d}|{name!r}", f"{{n}} {d[\'k\']}", f"{pi:8.3f}|{n:<3}|{n:^5}|{1234567:,}|{0.256:.1%}"]',
    '        b = ["{:>6.1f}".format(pi), "{0}{1}{0}".format("a", "b"), "{who} {n}".format(who=name, n=n), "{:05d}".format(42), "{:+d}".format(5), "{:x}".format(255), "{:*^7}".format("ab")]',
    '        c = ["%05.1f|%-4s|%3d|%s" % (pi, "ab", 7, name), "%d%%" % 50, "%(a)s-%(b)d" % {"a": "x", "b": 3}, "%x %o %e" % (255, 8, 1500.0)]',
    '    e "ok"', '    return'));
  ok(JSON.stringify(l2.vars.a) === '["7+7=14","3.14|   7|007|\'Лиза\'","{n} 5","   3.142|7  |  7  |1,234,567|25.6%"]' && l2.warns.length === 0, 'f-строки: выражения, форматы, !r, {{ }}, запятая и проценты', l2);
  ok(JSON.stringify(l2.vars.b) === '["   3.1","aba","Лиза 7","00042","+5","ff","**ab***"]', 'str.format: позиции, имена, ширина, выравнивание, нули, знак, hex', l2.vars.b);
  ok(JSON.stringify(l2.vars.c) === '["003.1|ab  |  7|Лиза","50%","x-3","ff 10 1.500000e+03"]', 'оператор %: ширина, нули, %%, %(имя)s, %x %o %e', l2.vars.c);

  const l3 = await play(L('label start:', '    python:', '        s = "  Hello, World  "',
    '        a = ["5".zfill(3), "-5".zfill(4), "ab".center(6, "*"), "abc".rjust(5), "abc".ljust(5, "."), "a=b=c".partition("="), "a=b=c".rpartition("="), "x\\ny\\n".splitlines(), "hello world".title(), "Ab".swapcase()]',
    '        b = ["a b c d".split(" ", 2), "xxhixx".strip("x"), "aaa".replace("a", "b", 2), "abc".startswith(("x", "a")), "a,b".split(","), "ab12".isalnum(), " ".isspace(), "ABC".isupper(), "abc".index("c"), "abcabc".rfind("b"), "abcabc".count("b", 2)]',
    '        def outer():', '            n = 0', '            def inc():', '                nonlocal n', '                n += 1', '                return n', '            inc()', '            inc()', '            return n', '        o = outer()',
    '    e "ok"', '    return'));
  ok(JSON.stringify(l3.vars.a) === '["005","-005","**ab**","  abc","abc..",["a","=","b=c"],["a=b","=","c"],["x","y"],"Hello World","aB"]' && l3.warns.length === 0, 'методы строк: zfill, center, rjust, ljust, partition, splitlines, title, swapcase', l3);
  ok(JSON.stringify(l3.vars.b) === '[["a","b","c d"],"hi","bba",true,["a","b"],true,true,true,2,4,1]' && l3.vars.o === 2, 'split с лимитом, strip с символами, replace с числом, startswith с кортежем, nonlocal', l3.vars);

  const l4 = await play(L('label start:', '    python:', '        it = iter([10, 20])', '        a = [next(it), next(it), next(it, "конец")]', '        t = [type(1).__name__, type("a") == str, type([]) is list, callable(len), id([1]) != id([1]), hash("a") == hash("a")]',
    '        v1 = 5', '        d = dict(a=1, b=2)', '        d2 = dict([("x", 1)])', '        gl = globals()', '        lc = locals()', '        gl["made"] = 7', '        r = [round(2.5), round(3.5), round(-2.5), round(2.675, 2), float("inf") > 10, float("-inf") < 0, int("  12 "), int("ff", 16), list({"a": 1}), sorted(set("cab")), sum([1, 2], 10), bin(5), hex(255), oct(8)]',
    '        w = [d["a"], d2["x"], "v1" in gl, "made" in gl, dir([1]) is not None]',
    '        try:', '            int("abc")', '        except Exception as ex:', '            err = "ошибка"', '    e "[made]"', '    return'));
  ok(JSON.stringify(l4.vars.a) === '[10,20,"конец"]' && JSON.stringify(l4.vars.t) === '["int",true,true,true,true,true]' && l4.warns.length === 0, 'iter / next, type(…).__name__, callable, id, hash', l4);
  ok(JSON.stringify(l4.vars.r) === '[2,4,-2,2.67,true,true,12,255,["a"],["a","b","c"],13,"0b101","0xff","0o10"]' && JSON.stringify(l4.vars.w) === '[1,1,true,true,true]' && l4.vars.err === 'ошибка', 'круглое округление round, float("inf"), int(строка, основание), dict(…), globals(), ошибка int("abc") ловится try', l4.vars);
  ok(l4.vars.made === 7 && l4.says[0] === '7', 'запись в globals()["имя"] меняет переменную игры', l4);

  console.log('— стандартные модули');
  const m1 = await play(L('init python:', '    import math', '    import math as m2', '    from math import floor as fl', '    import time', '    import copy', '    import json', '    import string', '    import os.path', '    from collections import defaultdict, Counter, deque', '    import itertools', '    import functools', '    import operator', '    import datetime',
    'label start:', '    python:', '        a = [math.floor(2.7), math.ceil(2.1), m2.sqrt(16), fl(3.9), round(math.pi, 4), math.log(8, 2), math.gcd(12, 18), math.factorial(5), math.hypot(3, 4), math.isclose(0.1 + 0.2, 0.3)]',
    '        t1 = time.time()', '        t2 = time.time()', '        l1 = [[1, 2], [3]]', '        l2 = copy.deepcopy(l1)', '        l2[0].append(9)', '        l3 = copy.copy(l1)', '        l3[1].append(8)',
    '        j = json.dumps({"a": [1, 2.5, None, True], "ру": "я"})', '        j2 = json.dumps({"b": 1, "a": [1]}, indent=2, sort_keys=True)', '        jl = json.loads(\'{"x": [1, {"y": null}]}\')',
    '        s = [string.ascii_lowercase[:3], string.digits, os.path.join("a", "b.png"), os.path.basename("x/y.txt"), os.path.splitext("a/b.tar.gz"), os.path.dirname("a/b/c")]',
    '        dd = defaultdict(list)', '        dd["k"].append(1)', '        dd["k"].append(2)', '        dc = defaultdict(int)', '        dc["z"] += 3', '        cn = Counter("abracadabra")', '        dq = deque([1, 2, 3])', '        dq.appendleft(0)', '        dq.rotate(1)', '        left = dq.popleft()',
    '        it = [list(itertools.chain([1], [2, 3])), list(itertools.permutations([1, 2, 3], 2))[:3], list(itertools.combinations("abc", 2)), list(itertools.product([0, 1], repeat=2)), list(itertools.accumulate([1, 2, 3])), list(itertools.islice([1, 2, 3, 4], 1, 3)), list(itertools.zip_longest([1, 2], [3], fillvalue=0))]',
    '        ft = [functools.reduce(lambda x, y: x * y, [1, 2, 3, 4]), functools.partial(lambda a, b: a - b, 10)(3), sorted(["bb", "a", "ccc"], key=operator.itemgetter(0)), sorted([3, 1, 2], key=functools.cmp_to_key(lambda a, b: b - a))]',
    '        dt = datetime.datetime(2026, 3, 9, 14, 5, 7)', '        dtx = [dt.year, dt.month, dt.strftime("%Y-%m-%d %H:%M"), dt.isoformat(), dt.weekday(), (dt + datetime.timedelta(days=30)).strftime("%d.%m"), (datetime.datetime(2026, 3, 10) - datetime.datetime(2026, 3, 9)).total_seconds()]',
    '    e "ok"', '    return'));
  ok(JSON.stringify(m1.vars.a) === '[2,3,4,3,3.1416,3,6,120,5,true]' && m1.warns.length === 0, 'math (в том числе import math as …, from math import … as …)', m1);
  ok(m1.vars.t1 === m1.vars.t2 && m1.vars.t1 > 1e9, 'time.time() в плеере стоит на месте: одинаковые ходы дают одинаковый результат', [m1.vars.t1, m1.vars.t2]);
  ok(JSON.stringify(m1.vars.l1) === '[[1,2],[3,8]]' && JSON.stringify(m1.vars.l2) === '[[1,2,9],[3]]', 'copy.copy и copy.deepcopy', m1.vars);
  ok(m1.vars.j === '{"a": [1, 2.5, null, true], "\\u0440\\u0443": "\\u044f"}' && m1.vars.j2 === '{\n  "a": [\n    1\n  ],\n  "b": 1\n}' && JSON.stringify(m1.vars.jl) === '{"x":[1,{"y":null}]}', 'json.dumps как в Python (запятые, indent, sort_keys, русские буквы в \\u) и json.loads', [m1.vars.j, m1.vars.j2, m1.vars.jl]);
  ok(JSON.stringify(m1.vars.s) === '["abc","0123456789","a/b.png","y.txt",["a/b.tar","gz"],"a/b"]'.replace('["a/b.tar","gz"]', '["a/b.tar",".gz"]'), 'string и os.path', m1.vars.s);
  ok(JSON.stringify(m1.vars.dd) === '{"k":[1,2]}' && JSON.stringify(m1.vars.dc) === '{"z":3}' && m1.vars.cn.a === 5 && m1.vars.cn.b === 2 && JSON.stringify(m1.vars.dq) === '[0,1,2]' && m1.vars.left === 3, 'defaultdict, Counter, deque (appendleft, rotate, popleft)', m1.vars);
  ok(JSON.stringify(m1.vars.it) === '[[1,2,3],[[1,2],[1,3],[2,1]],[["a","b"],["a","c"],["b","c"]],[[0,0],[0,1],[1,0],[1,1]],[1,3,6],[2,3],[[1,3],[2,0]]]', 'itertools: chain, permutations, combinations, product, accumulate, islice, zip_longest', m1.vars.it);
  ok(JSON.stringify(m1.vars.ft) === '[24,7,["a","bb","ccc"],[3,2,1]]', 'functools.reduce / partial / cmp_to_key и operator.itemgetter', m1.vars.ft);
  ok(JSON.stringify(m1.vars.dtx) === '[2026,3,"2026-03-09 14:05","2026-03-09T14:05:07",0,"08.04",86400]', 'datetime: поля, strftime, isoformat, weekday, timedelta и разность дат', m1.vars.dtx);

  const m2 = await play(L('init python:', '    import re', 'label start:', '    python:', '        t = "Привет, мир! Мой номер: 123-45, а ещё 7."',
    '        a = [re.findall(r"\\w+", t)[:2], re.findall(r"\\d+", t), re.search(r"(\\d+)-(\\d+)", t).group(2), re.match(r"Привет", t) is not None, re.match(r"мир", t) is None, re.sub(r"\\d", "#", t)[-12:], re.sub(r"(\\w+)@", lambda m: m.group(1).upper() + "@", "ab@cd"), re.split(r"[,!]\\s*", t)[:2]]',
    '        mt = re.search(r"(?P<a>\\d+)-(?P<b>\\d+)", t)', '        b = [mt.groupdict()["a"], mt.groups(), mt.start(), mt.span(1), re.fullmatch(r"\\d+", "123") is not None, re.fullmatch(r"\\d+", "12a") is None]',
    '        pat = re.compile(r"\\bмир\\b", re.I)', '        c = [bool(pat.search(t)), len(pat.findall("Мир мир мирный")), re.escape("a.b"), re.sub(r"\\s+", " ", "a   b \\n c")]',
    '    e "ok"', '    return'));
  ok(JSON.stringify(m2.vars.a) === '[["Привет","мир"],["123","45","7"],"45",true,true,"##, а ещё #.","AB@cd",["Привет","мир"]]' && m2.warns.length === 0, 're: findall, search, match, sub (в том числе с функцией), split, русские буквы в \\w', m2);
  ok(JSON.stringify(m2.vars.b) === '["123",["123","45"],24,[24,27],true,true]', 're: именованные группы, groups, start, span, fullmatch', m2.vars.b);
  ok(JSON.stringify(m2.vars.c) === '[true,2,"a\\\\.b","a b c"]', 're.compile с флагом и \\b для русских слов, re.escape', m2.vars.c);

  console.log('— реплики из Python');
  const sy = await ev(() => {
    const src = ['define e = Character("Эйлин", color="#fc0")', 'define dyn = DynamicCharacter("pname", color="#0cf")', 'default name = "мир"', 'default pname = "Игрок"', 'label start:', '    $ e("Привет, [name]!")', '    e "обычная"', '    python:', '        e("первая")', '        narrator("вторая")',
      '        renpy.say(None, "третья")', '        renpy.say("Гость", "четвёртая")', '        who = Character("Вася", color="#123456")', '        who("пятая")', '    $ ch = Character("Маша", color="#f00")', '    ch "шестая"', '    $ dyn("седьмая")', '    $ n = 5', '    e "конец [n]"', '    return'].join('\n');
    const prog = plParseScript([{ path: 'game/a.rpy', text: src }]);
    const g = new PlGame(prog, { maxSteps: 5000 });
    let e = g.begin('start'); const out = []; let k = 0;
    while (e && (e.type === 'say' || e.type === 'pause') && k++ < 50) { if (e.type === 'say') out.push([e.who, e.text, e.color]); e = g.advance(); }
    const back = []; let b = 0; let bk = g.back();
    return { out, warns: prog.warns.concat(g.warns), end: e && e.type, uv: g.userVars().map(x => x[0]) };
  });
  ok(sy.out.length === 10 && sy.out[0][0] === 'Эйлин' && sy.out[0][1] === 'Привет, мир!' && sy.out[0][2] === '#fc0' && sy.out[1][1] === 'обычная' && sy.out[2][1] === 'первая' && sy.out[2][0] === 'Эйлин', 'e("текст") из Python — обычная реплика персонажа (с подстановкой [name], цветом, порядком)', sy);
  ok(sy.out[3][0] === '' && sy.out[3][1] === 'вторая' && sy.out[4][0] === '' && sy.out[4][1] === 'третья' && sy.out[5][0] === 'Гость' && sy.out[5][1] === 'четвёртая', 'narrator("…"), renpy.say(None, "…") и renpy.say("Имя", "…")', sy.out);
  ok(sy.out[6][0] === 'Вася' && sy.out[6][2] === '#123456' && sy.out[7][0] === 'Маша' && sy.out[7][1] === 'шестая' && sy.out[8][0] === 'Игрок' && sy.out[8][1] === 'седьмая' && sy.out[9][1] === 'конец 5', 'персонаж, созданный в коде (Character(…), DynamicCharacter), говорит и через «имя "текст"»', sy.out);
  ok(sy.warns.length === 0 && sy.end === 'end', 'реплики из Python идут без замечаний, игра доходит до конца', sy.warns);

  console.log('— заглушки Ren\'Py');
  const st = await ev(() => {
    const src = ['define flash = Fade(.1, 0, .5)', 'define slowd = Dissolve(1.0)', 'define pos2 = Position(xpos=.5)', 'default hero = Hero("Кай")', 'init python:', '    class Hero:', '        def __init__(self, n):', '            self.n = n',
      '    sty = style.default', '    t = Text("привет", size=20)', '    im1 = Image("x.png")', '    act = [SetVariable("a", 1), Jump("start"), Notify("n"), Play("music", "x.ogg"), Function(len), Return(), Null(), Solid("#fff"), im.Scale("x", 1, 1), Color("#fff"), At("x", None)]',
      '    ui.text("x")', '    achievement.grant("A")', '    g = Gallery()', '    mr = MusicRoom()',
      'label start:', '    python:', '        r = [renpy.version(), renpy.is_skipping(), renpy.in_rollback(), renpy.exists("a.png"), renpy.get_game_runtime(), renpy.config.version, renpy.get_say_attributes(), renpy.image_exists("zzz")]',
      '        renpy.fix_rollback()', '        renpy.suspend_rollback(True)', '        renpy.save("1")', '        renpy.scene()', '        renpy.store.zed = 3', '        v = renpy.display_menu([("капша", None), ("да", 1), ("нет", 2)])', '        renpy.invoke_in_thread(len, [1])', '    scene black with flash', '    e "hero [hero.n] [zed] [v]"', '    return'].join('\n');
    const prog = plParseScript([{ path: 'game/a.rpy', text: src }]);
    const g = new PlGame(prog, { maxSteps: 5000 });
    let e = g.begin('start'); const says = []; let k = 0;
    while (e && (e.type === 'say' || e.type === 'pause') && k++ < 20) { if (e.type === 'say') says.push(e.text); e = g.advance(); }
    return { says, warns: prog.warns.concat(g.warns), r: JSON.parse(JSON.stringify(g.vars.r)), uv: g.userVars().map(x => x[0]), end: e && e.type };
  });
  ok(st.warns.length === 1 && /display_menu/.test(st.warns[0]) && st.end === 'end', 'заглушки Dissolve / Fade / Text / Image / SetVariable / Jump / im.* / ui.* / Gallery … и renpy.* не дают замечаний (кроме одного честного про меню)', st.warns);
  ok(st.says[0] === 'hero Кай 3 1', 'default hero = Hero("…") с классом из проекта вычисляется; renpy.store.zed, renpy.display_menu работают', st.says);
  ok(JSON.stringify(st.r) === '["Ren\'Py 8.3.0",false,false,false,0,null,null,false]', 'renpy.version(), is_skipping(), in_rollback(), exists(), get_game_runtime(), config.version', st.r);
  ok(!st.uv.includes('flash') && !st.uv.includes('slowd') && !st.uv.includes('pos2') && st.uv.includes('hero'), 'define flash = Fade(…) и подобные не засоряют «Переменные», а обычные объекты в них видны', st.uv);

  console.log('— вид объектов и справка');
  const vt = await ev(() => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: 'init python:\n    class A:\n        def __init__(self):\n            self.x = 1\n            self.me = self\n    class B:\n        def __repr__(self):\n            return "B!"\ndefault a = A()\ndefault b = B()\nlabel start:\n    e "x"\n    return' }]);
    const g = new PlGame(prog, { maxSteps: 5000 }); g.begin('start');
    const clone = plClone(g.vars);
    return { a: plVarText(g.vars.a).slice(0, 40), b: plVarText(g.vars.b), key: rntSer(g.vars), cyc: clone.a.d.me === clone.a, uv: g.userVars().map(x => x[0]) };
  });
  ok(/^A\(x=1, me=/.test(vt.a) && vt.b === 'B!', 'в «Переменных» объект выглядит как Имя(поле=значение, …), а со своим __repr__ — как задано', vt);
  ok(typeof vt.key === 'string' && vt.key.includes('OA') && vt.cyc, 'ключ состояния (тест случайных событий, автопрогон) и копирование переносят объект со ссылкой на самого себя', vt);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.74') && document.documentElement.innerHTML.includes('Since 1.7.74')), 'в справке есть пояснение про 1.7.74 (русский и английский вариант)');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
