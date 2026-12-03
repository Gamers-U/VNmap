'use strict';
/* «Настоящие игры» и плеер, девятый пакет (1.7.73): плеер выполняет функции, написанные в самом проекте.
   Улучшения плеера:
   1) def в init python и в python-блоках: return, значения по умолчанию, именованные аргументы, *args / **kw, global, вложенные функции, lambda, try / except / finally;
   2) init python и python early выполняются при запуске игры по приоритету (init -1 раньше init 0), store.x, декораторы не мешают;
   3) встроенные sorted / min / max с key и reverse, list.sort, enumerate, zip, map, filter, getattr, isinstance и другие;
   4) длинные многострочные списки и словари (сотни строк) читаются целиком;
   5) ошибки функций (рекурсия без конца, лишний аргумент, нет аргумента) дают замечание, а не остановку.
   Запуск: python3 build.py && node tests/rw9.js */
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
    return { says, end: e && e.type, err: e && e.text, warns: prog.warns.concat(g.warns), vars: JSON.parse(JSON.stringify(g.vars, (k, v) => v instanceof Map ? Object.fromEntries(v) : v instanceof Set ? [...v] : typeof v === 'function' ? '<f>' : v)), uv: g.userVars().map(x => x[0]) };
  }, [src, opt]);
  const L = (...a) => a.join('\n');

  console.log('— def в init python');
  const f1 = await play(L('init python:', '    def total(a, b=10, *rest, scale=1):', '        s = a + b + sum(rest)', '        return s * scale', '    def fact(n):', '        if n <= 1:', '            return 1', '        return n * fact(n - 1)',
    'label start:', '    python:', '        r = [total(1), total(1, 2), total(1, 2, 3, 4), total(1, scale=3), total(a=2, b=3), fact(5)]', '    e "готово"', '    return'));
  ok(JSON.stringify(f1.vars.r) === '[11,3,10,33,5,120]' && f1.warns.length === 0, 'значения по умолчанию, *args, именованные аргументы и рекурсия: 11 3 10 33 5 и 120, без замечаний', f1);
  ok(!f1.uv.includes('total') && !f1.uv.includes('fact'), 'функции не попадают в список переменных', f1.uv);

  const f2 = await play(L('default hits = 0', 'init python:', '    def hit(n=1):', '        global hits', '        hits += n', '        return hits', '    def noglobal():', '        hits = 99', '        return hits',
    'label start:', '    $ hit()', '    $ hit(4)', '    $ noglobal()', '    e "[hits]"', '    return'));
  ok(f2.says[0] === '5' && f2.vars.hits === 5, 'global меняет переменную игры, а без global присваивание остаётся внутри функции', f2);

  const f3 = await play(L('init python:', '    def add_n(n):', '        return lambda x: x + n', '    def outer(v):', '        def inner(w):', '            return v * w', '        return inner(3) + 1',
    'label start:', '    python:', '        f = add_n(5)', '        lam = lambda a, b=2: a * b', '        r = [f(1), outer(4), lam(4), lam(4, 3)]', '    e "готово"', '    return'));
  ok(JSON.stringify(f3.vars.r) === '[6,13,8,12]' && f3.warns.length === 0, 'lambda помнит значение из внешней функции, вложенная def и lambda с умолчанием: 6 13 8 12', f3);

  const f4 = await play(L('init python:', '    done = []', '    def safe_div(a, b):', '        try:', '            r = a // b', '        except ZeroDivisionError as err:', '            r = -1', '        else:', '            r = r + 100', '        finally:', '            done.append(1)', '        return r',
    'label start:', '    $ x = safe_div(10, 2)', '    $ y = safe_div(1, 0)', '    e "готово"', '    return'));
  ok(f4.vars.x === 105 && f4.vars.y === -1 && f4.vars.done.length === 2 && f4.warns.length === 0, 'try / except / else / finally: деление на ноль ловится, else и finally срабатывают: 105 -1, finally дважды', f4);

  const f5 = await play(L('init python:', '    def rec(n):', '        return rec(n + 1)', '    def need(a, b):', '        return a', 'label start:', '    $ rec(0)', '    e "после рекурсии"', '    $ need(1)', '    e "после нехватки"', '    $ need(1, 2, 3)', '    $ need(1, c=3)', '    e "конец"', '    return'));
  ok(f5.says.join('|') === 'после рекурсии|после нехватки|конец' && f5.warns.some(w => /слишком глубоко/.test(w)) && f5.warns.some(w => /не передан аргумент «b»/.test(w)) && f5.warns.some(w => /лишних аргументов/.test(w)) && f5.warns.some(w => /нет параметра «c»/.test(w)), 'рекурсия без конца, нехватка и лишние аргументы: по замечанию на каждый случай, игра идёт дальше', f5);
  const f6 = await play(L('init python:', '    def boom():', '        x = 1', '        return x + len(5)', 'label start:', '    $ r = boom()', '    e "жив"', '    return'));
  ok(f6.says[0] === 'жив' && f6.warns.length >= 1 && f6.warns.some(w => /в функции «boom»/.test(w)), 'ошибка внутри функции не рушит сценарий, а замечание называет функцию', f6);

  const f7 = await play(L('label start:', '    python:', '        def twice(x):', '            return x * 2', '        r = twice(21)', '    $ q = twice(4)', '    e "готово"', '    return'));
  ok(f7.vars.r === 42 && f7.vars.q === 8 && f7.warns.length === 0, 'def прямо в python-блоке метки доступна и дальше в сценарии: 42 и 8', f7);

  const f8 = await play(L('label start:', '    python:', '        for i in range(100000):', '            for j in range(100000):', '                pass', '    e "жив"', '    return'));
  ok(f8.says[0] === 'жив' && f8.warns.some(w => /слишком много кругов цикла/.test(w)), 'вложенные циклы, которые не кончаются за разумное время, останавливаются с замечанием', f8.warns);

  console.log('— init python по приоритету, store, декораторы');
  const i1 = await play(L('define late = base_value() + 1', 'init -2 python:', '    def base_value():', '        return 41', 'init 5 python:', '    later = late * 2', 'default seen = 0',
    'init python:', '    @renpy.pure', '    def dec_fn():', '        return "ok"', '    store.viaStore = 7', 'label start:', '    $ r = [late, later, dec_fn(), viaStore, store.viaStore]', '    e "готово"', '    return'));
  ok(JSON.stringify(i1.vars.r) === '[42,84,"ok",7,7]' && i1.warns.length === 0, 'init -2 выполняется раньше define, init 5 — позже; декоратор не мешает; store.x — обычная переменная', i1);
  const i2 = await play(L('init python:', '    with open("x") as f:', '        pass', '    def fine():', '        return 3', '    bogus_call(1)', '    config.keymap["x"] = [1]', 'label start:', '    $ r = fine()', '    e "готово"', '    return'));
  ok(i2.vars.r === 3 && i2.warns.filter(w => /init python/.test(w)).length === 1 && i2.warns.some(w => /open: файлов в плеере нет \(строка 2\)/.test(w)), 'неудавшийся оператор в init python не лишает остальных функций; сбой — одно замечание на блок с номером строки, а config.… молча', i2.warns);
  const i3 = await play(L('init python:', '    pre = 1', '    def a_fn(x):', '        return x + pre', 'label start:', '    $ pre = 100', '    $ r1 = a_fn(1)', '    $ g = a_fn', '    $ r2 = g(2)', '    e "готово"', '    return'));
  ok(i3.vars.r1 === 101 && i3.vars.r2 === 102, 'функция читает переменные игры по их текущему значению и сама является значением: g = a_fn', i3);

  console.log('— служебные файлы программы');
  const gn = await ev(() => {
    const text = ['# Сгенерировано «Картой новеллы». Правки здесь пропадут при следующей сборке.', 'default persistent.endings = set()', 'init -2 python:', '    ENDINGS = [("a", "Финал")]', '    def reach_ending(key):', '        pass', 'init python:', '    cg_gallery = Gallery()', '    cg_gallery.x = 1'].join('\n');
    const prog = plParseScript([{ path: 'game/endings.rpy', text }, { path: 'game/s.rpy', text: 'label start:\n    $ reach_ending("a")\n    e "конец"\n    return' }]);
    const g = new PlGame(prog, { maxSteps: 500, endings: { list: [{ key: 'a', title: 'Финал' }], rules: {} }, persist: new Set() });
    const e1 = g.begin('start');
    return { type: e1.type, notices: (e1.notices || []).map(n => n.type + ':' + n.key), warns: prog.warns.concat(g.warns), uv: g.userVars().map(x => x[0]) };
  });
  ok(gn.notices.join() === 'ending:a', 'одноимённая def из служебного файла не заменяет встроенное открытие концовки: плеер видит «ending:a»', gn);
  ok(gn.warns.length === 0 && !gn.uv.includes('ENDINGS'), 'служебный файл программы (Gallery и т. п.) не даёт замечаний, а константы ENDINGS не засоряют «Переменные»', gn);

  console.log('— откат и повторный запуск');
  const r1 = await ev(() => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: ['default n = 0', 'init python:', '    def bump():', '        global n', '        n += 1', '        return n', 'label start:', '    $ bump()', '    e "один"', '    $ bump()', '    e "два"', '    $ bump()', '    e "три"', '    return'].join('\n') }]);
    const g = new PlGame(prog, { maxSteps: 5000 });
    let e = g.begin('start'); const seq = [];
    e = g.advance(); e = g.advance();                      // «один» → «два» → «три»
    seq.push(g.vars.n); e = g.back(); seq.push(g.vars.n); e = g.advance(); seq.push(g.vars.n);
    const e2 = g.begin('start'); seq.push(g.vars.n, e2.type);
    return { seq, warns: prog.warns.concat(g.warns) };
  });
  ok(JSON.stringify(r1.seq) === '[3,2,3,1,"say"]' && r1.warns.length === 0, 'после «Назад» функции работают, счёт переменной откатывается; новая игра заново выполняет init python', r1);

  console.log('— встроенные функции');
  const b1 = await play(L('define people = [["Аня", 30], ["Боря", 25], ["Вера", 30]]', 'label start:', '    python:', '        by_age = [p[0] for p in sorted(people, key=lambda p: p[1])]', '        by_age_r = [p[0] for p in sorted(people, key=lambda p: p[1], reverse=True)]', '        oldest = max(people, key=lambda p: p[1])[0]', '        youngest = min(people, key=lambda p: p[1])[0]', '        names = [p[0] for p in people]', '        names.sort(reverse=True)', '        num = max([], default=-1)', '    e "готово"', '    return'));
  ok(JSON.stringify([b1.vars.by_age, b1.vars.by_age_r, b1.vars.oldest, b1.vars.youngest, b1.vars.names, b1.vars.num]) === JSON.stringify([['Боря', 'Аня', 'Вера'], ['Аня', 'Вера', 'Боря'], 'Аня', 'Боря', ['Вера', 'Боря', 'Аня'], -1]) && b1.warns.length === 0, 'sorted / max / min с key и reverse, list.sort(reverse=True), max(default=): равные остаются в прежнем порядке, как в Python', b1);
  const b2 = await play(L('label start:', '    python:', '        a = [[i, x] for i, x in enumerate(["a", "b"], 1)]', '        z = list(zip([1, 2, 3], "xy"))', '        m = list(map(lambda v: v * v, [1, 2, 3]))', '        f = list(filter(lambda v: v % 2, range(6)))', '        rv = list(reversed([1, 2, 3]))',
    '        t = [isinstance(5, int), isinstance("s", str), isinstance([1], list), isinstance(5, str), isinstance(1, (str, int))]', '        dm = divmod(17, 5)', '        ch = chr(ord("A") + 1)', '    e "готово"', '    return'));
  ok(JSON.stringify([b2.vars.a, b2.vars.z, b2.vars.m, b2.vars.f, b2.vars.rv, b2.vars.t, b2.vars.dm, b2.vars.ch]) === JSON.stringify([[[1, 'a'], [2, 'b']], [[1, 'x'], [2, 'y']], [1, 4, 9], [1, 3, 5], [3, 2, 1], [true, true, true, false, true], [3, 2], 'B']) && b2.warns.length === 0, 'enumerate, zip, map, filter, reversed, isinstance, divmod, chr и ord', b2);

  console.log('— вызовы со звёздочкой');
  const s1 = await play(L('init python:', '    def three(a, b, c=0):', '        return a * 100 + b * 10 + c', 'label start:', '    python:', '        args = [1, 2]', '        kw = {"c": 3}', '        r = [three(*args), three(*args, **kw), three(**{"a": 4, "b": 5})]', '    e "готово"', '    return'));
  ok(JSON.stringify(s1.vars.r) === '[120,123,450]' && s1.warns.length === 0, 'f(*список) и f(**словарь)', s1);

  console.log('— длинные списки и словари');
  const big = ['init python:', '    icons = {'].concat(Array.from({ length: 300 }, (_, i) => "        'icon-" + i + "': u'\\ue" + String(900 + i) + "',")).concat(['    }', 'label start:', '    $ n = len(icons)', '    e "готово"', '    return']);
  const bg = await play(big.join('\n'));
  ok(bg.vars.n === 300 && bg.warns.length === 0, 'словарь на 300 строк внутри init python читается целиком, без замечаний на каждую строку', bg.warns.slice(0, 3));
  const un = await play(L('label start:', '    $ x = (1 +', '    e "Раз."', 'label two:', '    e "Два."', '    return'));
  ok(un.says[0] === 'Раз.' && un.warns.length >= 1 && un.warns.length <= 3, 'незакрытая скобка не уходит дальше следующей метки', un.warns);

  console.log('— то, что остаётся неподдержанным, по-прежнему одно замечание');
  const u1 = await play(L('init python:', '    class Hero:', '        def __init__(self):', '            self.hp = 3', '    with open("x") as f:', '        pass', 'label start:', '    e "дальше"', '    return'));
  ok(u1.says[0] === 'дальше' && u1.warns.filter(w => /«class»/.test(w)).length === 0 && u1.warns.filter(w => /open: файлов в плеере нет/.test(w)).length === 1, 'class выполняется, а сбой «with open(…)» (файлов в плеере нет) — одно замечание', u1.warns);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c73 = cl.find(x => x.v === '1.7.73');
  ok(c73 && (c73.fix || []).length >= 3 && c73.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» есть записи 1.7.73 (русский и английский текст)', c73 && c73.fix && c73.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.73')), 'в справке есть пояснение про 1.7.73');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
