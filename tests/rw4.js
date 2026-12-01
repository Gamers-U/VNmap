'use strict';
/* «Настоящие игры», четвёртый пакет (1.7.64): шум в отчёте «Сборка» на 48 настоящих играх (около 1,5 млн строк). Короткие примеры по найденным случаям.
   Пять улучшений в одном обновлении:
   1) «Блок никуда не ведёт и не концовка» не срабатывает, если из блока в тексте уходит jump, call или jump/call expression;
   2) «Из этого блока нет пути в …» для переменных видит переходы в тексте, «call сцена1», «call сцена2» подряд и не трогает метки, которые Ren'Py вызывает сам (after_load, splashscreen);
   3) тег «e» (главный герой учебника Ren'Py) не считается занятым;
   4) «определён дважды» в «Своём коде» не срабатывает, когда у файлов разная очерёдность init (init offset): так устроены стандартные gui.rpy, options.rpy, screens.rpy;
   5) отчёт читается: одна строка про стандартные файлы (вместо трёх) и без повторов имён в свёрнутой строке.
   Запуск: python3 build.py && node tests/rw4.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— блок с переходом в тексте не «тупик»');
  const r1 = await ev(() => {
    setProject(emptyProject());
    const text = ['label start:', '    e "Привет."', '    menu:', '        "A":', '            jump second', '        "B":', '            jump fourth', '        "C":', '            jump sixth', 'label second:', '    e "Второй."', '    call third', '    e "после"', 'label third:', '    e "Третий."', '    return', 'label sixth:', '    e "Шестой."', '    jump expression dest', 'label fourth:', '    e "Четвёртый."'].join('\n');
    rpiApply(rpiBuild([{ name: 'script.rpy', text }], { arrows: true }), {});
    const nd = ti => P.nodes.find(n => n.title === ti);
    P.edges = []; ['Second', 'Fourth', 'Sixth'].forEach(ti => addEdge(nd('Начало').id, nd(ti).id));
    return compileProject().items.filter(i => /никуда не ведёт/.test(i.msg)).map(i => i.msg.replace(/^Блок «(.*?)».*$/, '$1'));
  });
  ok(JSON.stringify(r1) === '["Fourth"]', 'блоки с «call третий» и «jump expression» в тексте не «тупики»; блок без выхода по-прежнему предупреждение', r1);

  console.log('— переменные: путь по тексту, call подряд, служебные метки');
  const imp = (text) => { setProject(emptyProject()); rpiApply(rpiBuild([{ name: 'script.rpy', text }], { arrows: false }), {}); return compileProject().items.filter(i => /нет пути/.test(i.msg)).map(i => i.msg.replace(/^«(.*?)» запоминается в «(.*?)».*в «(.*?)», где.*$/, '$1:$2>$3')); };
  const caseA = await ev(imp, ['label start:', '    $ mood = 1', '    jump a', 'label a:', '    e "a"', '    jump b', 'label b:', '    if mood > 0:', '        e "добрый"', '    return'].join('\n'));
  ok(caseA.length === 0, '«mood» задана в начале, проверяется через два jump в тексте: пути нет только на карте, в игре он есть', caseA);
  const caseB = await ev(imp, ['label main:', '    call scene1', '    call scene2', '    return', 'label scene1:', '    $ trust = 1', '    return', 'label scene2:', '    if trust > 0:', '        e "доверие"', '    return'].join('\n'));
  ok(caseB.length === 0, '«call сцена1», потом «call сцена2»: переменная из первой сцены доходит до второй', caseB);
  const caseC = await ev(imp, ['label main:', '    call scene1', '    call scene2', '    return', 'label scene1:', '    if trust > 0:', '        e "доверие"', '    return', 'label scene2:', '    $ trust = 1', '    return'].join('\n'));
  ok(JSON.stringify(caseC) === '["trust:Scene2>Scene1"]', 'в обратном порядке (проверяет первая сцена, задаёт вторая) предупреждение остаётся', caseC);
  const caseD = await ev(imp, ['label start:', '    $ seen = 1', '    e "hi"', '    return', 'label after_load:', '    if seen > 0:', '        e "снова"', '    return'].join('\n'));
  ok(caseD.length === 0, 'проверка в «after_load» (его вызывает сам Ren\'Py) не ждёт пути от старта', caseD);

  console.log('— тег «e»');
  const tag = await ev(() => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: 'label start:\n    e "Привет."\n    return' }], { arrows: false }), {});
    const run = tg => { P.characters = [{ id: 'c1', name: 'Эйлин', tag: tg, color: '#fff' }]; return compileProject().items.filter(i => /занят в Python/.test(i.msg)).map(i => i.msg.replace(/^Тег «(.*?)».*$/, '$1')); };
    return { e: run('e'), max: run('max'), list: run('list') };
  });
  ok(tag.e.length === 0 && JSON.stringify(tag.max) === '["max"]' && JSON.stringify(tag.list) === '["list"]', 'тег «e» свободен (так называется герой в учебнике Ren\'Py), «max» и «list» по-прежнему заняты', tag);

  console.log('— «определён дважды» и init offset');
  const dup = codes => ev(c => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: 'label start:\n    e "Привет."\n    return' }], { arrows: false }), {});
    P.code = c.map((x, i) => ({ id: 'cc' + i, name: x[0], text: x[1], on: true }));
    return compileProject().items.filter(i => /определён дважды/.test(i.msg)).map(i => i.msg.replace(/^Свой код: «(.*?)».*$/, '$1'));
  }, codes);
  const d1 = await dup([['options', 'define gui.about = _("x")\n'], ['screens', 'init offset = -1\ndefine gui.about = ""\n']]);
  ok(d1.length === 0, 'options.rpy и screens.rpy с «init offset = -1» (как в стандартном проекте): не повтор', d1);
  const d2 = await dup([['a', 'define z = 1\n'], ['b', 'define z = 2\n']]);
  ok(JSON.stringify(d2) === '["z"]', 'одно имя в двух файлах с одинаковой очерёдностью: предупреждение', d2);
  const d3 = await dup([['a', 'define q = 1\ndefine q = 2\n']]);
  ok(JSON.stringify(d3) === '["q"]', 'дважды в одном файле: предупреждение', d3);
  const d4 = await dup([['a', 'define -1 w = 1\n'], ['b', 'define w = 2\n']]);
  ok(d4.length === 0, 'явная очерёдность «define -1 имя» отличает определения', d4);
  const d5 = await dup([['a', 'init offset = -1\ndefine z = 1\n'], ['b', 'init offset = -1\ndefine z = 2\n']]);
  ok(JSON.stringify(d5) === '["z"]', 'одинаковый «init offset» в обоих файлах: по-прежнему повтор', d5);

  console.log('— отчёт читается');
  const std = await ev(() => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: 'label start:\n    e "Привет."\n    return' }], { arrows: false }), {});
    P.code = [['gui', 'define gui.x = 1\n'], ['options', 'define config.y = 1\n'], ['screens', 'define z = 1\n']].map((x, i) => ({ id: 'cc' + i, name: x[0], text: x[1], on: true }));
    return compileProject().items.filter(i => /заменят стандартные/.test(i.msg)).map(i => i.msg);
  });
  ok(std.length === 1 && /game\/gui\.rpy, game\/options\.rpy, game\/screens\.rpy/.test(std[0]), 'три стандартных файла: одна информационная строка с перечнем', std);
  const col = await ev(() => {
    const items = Array.from({ length: 40 }, (_, i) => ({ level: 'warn', msg: 'Строка ' + (i + 1) + ': имя «dup_name» нигде не задано', nodeId: null, fileId: null, line: 0, fix: null }));
    const out = cmpCollapseItems(items);
    const s = out.find(i => i.collapsed);
    return { n: out.length, msg: s ? s.msg : '' };
  });
  ok(col.n === 13 && (col.msg.match(/«dup_name»/g) || []).length === 1, 'свёрнутая строка называет одинаковое имя один раз, а не пять', col);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c64 = cl.find(x => x.v === '1.7.64');
  ok(c64 && (c64.fix || []).length === 5 && c64.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» пять записей (русский и английский текст)', c64 && c64.fix && c64.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.64')), 'в справке есть абзац про 1.7.64');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
