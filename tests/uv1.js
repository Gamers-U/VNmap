'use strict';
/* «Имя нигде не задано» (1.7.55): мини-Lint находит опечатки в именах переменных в условиях и «$».
   Запуск: python3 build.py && node tests/uv1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  ok(await ev(() => ['mlNames', 'mlDefined', 'mlNear', 'mlUndefined', 'mlUndefReport'].every(n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })), 'функции на месте');

  console.log('— демо-проект до правок скрипта');
  const d0 = await ev(() => compileProject().items.filter(i => /нигде в проекте не задано/.test(i.msg)).map(i => i.msg.slice(0, 120)));
  ok(d0.length === 0, 'на демо-проекте ложных срабатываний нет', d0);

  console.log('— разбор имён');
  const a = await ev(() => ({
    plain: mlNames('score > 3 and coins >= 2'),
    attr: mlNames('inv.items.count > 1 and persistent.done'),
    kw: mlNames('renpy.notify(message=1, n=2) or flag'),
    num: mlNames('x1 + 0x1f + 2nd + 3e5'),
    eq: mlNames('a == b and c != d and e <= f'),
    cyr: mlNames('доверие > 3'),
    near1: mlNear('scor', new Set(['score', 'coins', 'if'])),
    near2: mlNear('qqqq', new Set(['score', 'coins'])),
    near3: mlNear('ab', new Set(['abc'])),
    undef: mlUndefined('len(x) > 1 and True and Quest.done and _hidden and renpy.x and typo', new Set(['x'])),
    defd: [...mlDefined([['$ a, b = 1, 2', 'for i, j in pairs:', '    with open(p) as fh:', 'import os.path', 'from m import g as h, k', 'def f(p, q=2, *args):', 'x = lambda u, v: u', 'global gg', '$ if (w := 5):', 'label greet(who, n=1):', 'store.sx = 1', 'y += 1', '# zz = 1']], new Set(['kn']))].sort().join(','),
  }));
  ok(JSON.stringify(a.plain) === '["score","coins"]' && JSON.stringify(a.attr) === '["inv","persistent"]', 'имена из выражения: атрибуты после точки не считаются', a);
  ok(JSON.stringify(a.kw) === '["renpy","flag"]' && JSON.stringify(a.num) === '["x1"]' && JSON.stringify(a.eq) === '["a","b","c","d","e","f"]' && JSON.stringify(a.cyr) === '["доверие"]', 'именованные аргументы, числа, сравнения, кириллица', a);
  ok(a.near1 === 'score' && a.near2 === '' && a.near3 === '', 'подсказка: «scor» → «score»; далёкое и совсем короткое не предлагаются', a);
  ok(JSON.stringify(a.undef) === '["typo"]', 'встроенные, слова Python, имена с большой буквы, «_имя», атрибуты и известные не считаются', a.undef);
  ok(a.defd === 'a,args,b,fh,g,gg,h,i,j,k,kn,n,os,p,q,sx,u,v,w,who,x', 'что задаётся в проекте: присваивания, for, as, import, параметры, global, :=, store.x', a.defd);
  ok(!/\by\b/.test(a.defd) && !/\bzz\b/.test(a.defd), '«y += 1» и строка-комментарий ничего не задают', a.defd);

  console.log('— сборка: опечатки и объявленное');
  const b = await ev(() => {
    const f = P.nodes[0].files[0];
    P.vars = [{ name: 'score', type: 'int', value: '0' }, { name: 'items', type: 'raw', value: '[]' }];
    P.characters = [{ id: 'c1', name: 'Эйлин', tag: 'e', color: '#fff' }];
    f.script = [
      'default coins = 0',
      'label start:',
      '    if scor > 3:',
      '        e "a"',
      '    $ trust_aileen += 1',
      '    if score > 3 and coins >= 2 and len(items) > 0 and renpy.seen_label("x") and persistent.done:',
      '        e "b"',
      '    $ coins += 1',
      '    $ renpy.notify(message="Привет")',
      '    python:',
      '        total = 0',
      '        for i in range(3):',
      '            total += i',
      '    if total > 2 and Quest.done:',
      '        e "c"',
      '    menu:',
      '        "Выбор" if skor > 1:',
      '            pass',
      '    if scor > 4:',
      '        pass',
      '    $ scor += 1',
      '    return',
    ].join('\n');
    const R = compileProject();
    const items = R.items.filter(i => /нигде в проекте не задано/.test(i.msg));
    return { n: items.length, lines: items.map(i => i.line), level: items.map(i => i.level), msgs: items.map(i => i.msg), fix: items.map(i => !!i.fix) };
  });
  ok(b.n === 3 && JSON.stringify(b.lines) === '[3,5,17]' && b.level.every(l => l === 'warn'), 'три предупреждения (scor, trust_aileen, skor), одно имя в главе даёт одну находку', b);
  ok(/«scor».*Возможно, вы имели в виду «score»/.test(b.msgs[0]) && /повторов этого имени в главе: 2/.test(b.msgs[0]), 'у «scor» подсказка «score» и число повторов', b.msgs[0]);
  ok(/«trust_aileen» нигде в проекте не задано \(ни в «Переменных»/.test(b.msgs[1]) && !/Возможно/.test(b.msgs[1]), 'у «trust_aileen» подсказки нет: похожего имени нет', b.msgs[1]);
  ok(/«skor».*«score»/.test(b.msgs[2]), 'пункт выбора с условием проверяется', b.msgs[2]);
  ok(b.fix.every(x => x), 'кнопки «Исправить в главе» нет (не понять, что имел в виду автор); есть только «Имя задано вне проекта» (проверка tests/ex1.js)', b.fix);

  console.log('— имя задано в своём коде и в другой главе');
  const c = await ev(() => {
    const f = P.nodes[0].files[0];
    P.code = [{ id: 'cc1', name: 'helpers', on: true, text: 'init python:\n    def has_item(n):\n        return n in items\n    bonus = 3\n' }];
    f.script = ['label start:', '    if has_item("a") and bonus > 1 and later_var > 0:', '        e "a"', '    return'].join('\n');
    const second = P.nodes[1] && P.nodes[1].files && P.nodes[1].files[0];
    if (second) second.script = 'label other:\n    $ later_var = 5\n    return';
    const items = compileProject().items.filter(i => /нигде в проекте не задано/.test(i.msg)).map(i => i.msg.slice(0, 80));
    P.code = [];
    return { items, hasSecond: !!second };
  });
  ok(c.hasSecond && c.items.length === 0, 'функция и переменная из «Своего кода», а также имя, заданное в другой главе, считаются известными', c);

  console.log('— английский');
  const e = await ev(() => {
    setLang('en'); const f = P.nodes[0].files[0]; f.script = 'label start:\n    if scor > 3:\n        pass\n    return';
    const m = compileProject().items.map(i => i.msg).find(x => /the name “scor”/.test(x)); setLang('ru'); return m || '';
  });
  ok(/^Line 2: the name “scor” is not set anywhere in the project\. Maybe you meant “score”\./.test(e) && !/[А-Яа-я]/.test(e.replace(/if scor > 3:/, '')), 'по-английски без русских слов', e);

  console.log('— справка и «Что нового»');
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.55 ещё имена')), 'в справке есть абзац');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c55 = cl.find(x => x.v === '1.7.55');
  ok(c55 && /NameError/.test(JSON.stringify(c55)), 'в «Что нового» запись есть', c55 && c55.v);

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
