'use strict';
/* «Подстановки [имя] в репликах» (1.7.52): мини-Lint находит имена, которых нет в проекте, и умеет исправлять.
   Запуск: python3 build.py && node tests/ip1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  ok(await ev(() => ['mlInterps', 'mlFixInterp', 'mlInterpReport', 'mlUnknownName'].every(n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })), 'функции на месте');

  console.log('— разбор подстановок');
  const a = await ev(() => ({
    one: mlInterps('Привет, [hero]!').map(x => x.name),
    dbl: mlInterps('Он сказал: [[тихо] и ушёл.').length,
    nested: mlInterps('Список [inv[0]] и [len(inv)].').map(x => x.name),
    cyr: mlInterps('[смеётся] Ну и ну.').map(x => x.name),
    fmt: mlInterps('[name!t] и [hero.name] и [ score ]').map(x => x.name),
    num: mlInterps('Ответ [1+2] и [ "a" ]').length,
    open: mlInterps('Скобка [без конца').length,
  }));
  ok(JSON.stringify(a.one) === '["hero"]' && a.dbl === 0, 'обычная подстановка находится, «[[» не считается', a);
  ok(JSON.stringify(a.nested) === '["inv","len"]' && JSON.stringify(a.cyr) === '["смеётся"]', 'вложенные скобки и кириллица', a);
  ok(JSON.stringify(a.fmt) === '["name","hero","score"]' && a.num === 0 && a.open === 0, 'формат «!t», точка, пробелы; выражения без имени и незакрытая скобка не считаются', a);

  console.log('— сборка: что считается известным');
  const b = await ev(() => {
    const f = P.nodes[0].files[0];
    P.vars = [{ name: 'score', type: 'int', value: '0' }];
    P.characters = [{ id: 'c1', name: 'Эйлин', tag: 'e', color: '#fff' }];
    f.script = [
      'define narr_name = "Рассказчик"',
      'default coins = 0',
      'label start:',
      '    $ hp = 10',
      '    e "Привет, [e]! Очки [score], монеты [coins], здоровье [hp], [narr_name]."',
      '    e "Всего [persistent.total] и [renpy.version_string] и [len(items)]."',
      '    e "[смеётся] Ну и ну."',
      '    e "Он сказал: [[тихо] и ушёл."',
      '    "Выбор [x]":',
      '        pass',
      '    $ y = "[ignored]"',
      '    return',
    ].join('\n');
    const R = compileProject();
    const items = R.items.filter(i => /должна быть|подстановк|NameError|в тексте стоит «\[/.test(i.msg));
    return { msgs: items.map(i => i.msg), lines: items.map(i => i.line), level: items.map(i => i.level), hasFix: items.map(i => !!i.fix), fixLabel: items[0] && items[0].fix && items[0].fix.label };
  });
  ok(b.msgs.length === 2, 'предупреждения только про [смеётся] и [x]; героя, переменные, define, default, $, persistent, renpy и len не трогают', b.msgs);
  ok(b.msgs.some(m => /«\[смеётся\]»/.test(m)) && b.msgs.some(m => /«\[x\]»/.test(m)), 'каждое называет своё имя', b.msgs);
  ok(b.level.every(l => l === 'warn') && b.hasFix[0] && b.fixLabel === 'Исправить в главе', 'предупреждения, а не ошибки; у первого кнопка «Исправить в главе» (она чинит все)', b);
  ok(b.lines.every(n => n > 0), 'у каждого есть номер строки', b.lines);

  console.log('— кнопка «Исправить в главе»');
  const c = await ev(() => {
    const f = P.nodes[0].files[0];
    const R = compileProject();
    const it = R.items.find(i => /«\[смеётся\]»/.test(i.msg));
    it.fix.run();
    const R2 = compileProject();
    return {
      script: f.script, left: R2.items.filter(i => /в тексте стоит «\[/.test(i.msg)).map(i => i.msg),
    };
  });
  ok(/e "\[\[смеётся\] Ну и ну\."/.test(c.script) && /"Выбор \[\[x\]":/.test(c.script) && /\[len\(items\)\]/.test(c.script), 'неизвестные скобки стали «[[…»', c.script);
  ok(/Привет, \[e\]! Очки \[score\], монеты \[coins\]/.test(c.script) && /\$ y = "\[ignored\]"/.test(c.script) && /Он сказал: \[\[тихо\] и ушёл\./.test(c.script), 'известные подстановки, python-строка и уже экранированная скобка не тронуты', c.script);
  ok(c.left.length === 0, 'после исправления предупреждений нет', c.left);

  console.log('— много находок сворачиваются');
  const d = await ev(() => {
    const f = P.nodes[0].files[0];
    f.script = 'label start:\n' + Array.from({ length: 9 }, (_, i) => '    e "Реплика [нет' + i + ']"').join('\n') + '\n    return';
    const R = compileProject();
    return { n: R.items.filter(i => /в тексте стоит «\[/.test(i.msg)).length, more: R.items.some(i => /ещё 3 находок/.test(i.msg)) };
  });
  ok(d.n === 6 && d.more, 'показаны первые шесть, остальные «…и ещё 3 находок»', d);

  console.log('— английский');
  const e = await ev(() => {
    setLang('en'); const f = P.nodes[0].files[0]; f.script = 'label start:\n    e "[laughs] Well."\n    return';
    const R = compileProject(); const m = R.items.map(i => i.msg).find(x => /the text has “\[laughs\]”/.test(x)); setLang('ru');
    return { m: m || '' };
  });
  ok(/Line 2: the text has “\[laughs\]”, but there is no name “laughs” in the project\./.test(e.m) && !/[А-Яа-я]/.test(e.m.replace(/“\[laughs\]”/g, '')), 'по-английски без русских слов', e.m);

  console.log('— справка и «Что нового»');
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.52 ещё подстановки')), 'в справке есть абзац про подстановки');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c52 = cl.find(x => x.v === '1.7.52');
  ok(c52 && /NameError/.test(JSON.stringify(c52)), 'в «Что нового» запись есть', c52 && c52.v);

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
