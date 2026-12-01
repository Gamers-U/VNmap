'use strict';
/* «Прямые кавычки внутри реплики» (1.7.53): мини-Lint находит их и умеет исправлять.
   Запуск: python3 build.py && node tests/iq1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  ok(await ev(() => ['mlInnerQuote', 'mlFixInq'].every(n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })), 'функции на месте');

  console.log('— что считается ошибкой');
  const a = await ev(() => {
    const bad = lines => mlLint(lines).filter(x => x.code === 'inq').map(x => x.line);
    return {
      say: bad(['label start:', '    e "Он сказал "привет" и ушёл."', '    return']),
      narr: bad(['label start:', '    "Она ответила "нет" и закрыла дверь."', '    return']),
      menu: bad(['label start:', '    menu:', '        "Сказать "да"":', '            pass', '    return']),
      start: bad(['label start:', '    e ""Привет", — сказал он."', '    return']),
      adj: bad(['label start:', '    e "a""b"', '    return']),
      okWith: bad(['label start:', '    e "Привет" with dissolve', '    return']),
      okIf: bad(['label start:', '    menu:', '        "Выбор" if score == "a":', '            pass', '    return']),
      okEsc: bad(['label start:', '    e "Он сказал \\"привет\\" и ушёл."', '    return']),
      okArgs: bad(['label start:', '    e "Привет" (what_color="#fff")', '    return']),
      okAttr: bad(['label start:', '    e happy "Привет, мир"', '    return']),
      okSingle: bad(['label start:', "    e 'Он сказал \"привет\"'", '    return']),
      okPy: bad(['label start:', '    $ x = "a" + "b"', '    return']),
      okPyBlock: bad(['init python:', '    s = "a" "b"', 'label start:', '    return']),
    };
  });
  ok(JSON.stringify(a.say) === '[2]' && JSON.stringify(a.narr) === '[2]' && JSON.stringify(a.menu) === '[3]', 'реплика героя, рассказчика и пункт выбора с кавычками внутри находятся', a);
  ok(JSON.stringify(a.start) === '[2]' && JSON.stringify(a.adj) === '[2]', 'кавычка в начале реплики и две строки подряд находятся', a);
  ok(a.okWith.length + a.okIf.length + a.okEsc.length + a.okArgs.length + a.okAttr.length + a.okSingle.length + a.okPy.length + a.okPyBlock.length === 0, '«with», «if» со строкой, экранированные кавычки, аргументы, атрибуты, одинарные кавычки, python — не трогаются', a);

  console.log('— исправление одной строки');
  const b = await ev(() => ({
    say: mlFixInq('    e "Он сказал "привет" и ушёл."'),
    menu: mlFixInq('        "Сказать "да"":'),
    withx: mlFixInq('    e "Он сказал "привет"" with dissolve'),
    cond: mlFixInq('        "Он сказал "да"" if score > 3:'),
    esc: mlFixInq('    e "Уже \\"так\\" и "эдак" тоже"'),
    tricky: mlFixInq('    "Он "да" if x == "y":'),
    plain: mlFixInq('    e "Привет"'),
  }));
  ok(b.say === '    e "Он сказал \\"привет\\" и ушёл."', 'реплика: внутренние кавычки получили «\\»', b.say);
  ok(b.menu === '        "Сказать \\"да\\"":' && b.withx === '    e "Он сказал \\"привет\\"" with dissolve' && b.cond === '        "Он сказал \\"да\\"" if score > 3:', 'пункт выбора, «with» и условие «if» после реплики сохранены', b);
  ok(b.esc === '    e "Уже \\"так\\" и \\"эдак\\" тоже"', 'уже экранированные кавычки не удваиваются', b.esc);
  ok(b.tricky === null && b.plain === null, 'непонятная форма строки и строка без лишних кавычек: исправления нет', b);

  console.log('— сборка и кнопка «Исправить в главе»');
  const c = await ev(() => {
    const f = P.nodes[0].files[0];
    P.characters = [{ id: 'c1', name: 'Эйлин', tag: 'e', color: '#fff' }];
    f.script = [
      'label start:',
      '    e "Он сказал "привет" и ушёл."',
      '    e "Спокойная реплика."',
      '    menu:',
      '        "Сказать "да"":',
      '            pass',
      '        "Выбор" if score == "a":',
      '            pass',
      '    e "Она сказала "нет" два раза: "нет"."',
      '    return',
    ].join('\n');
    const R = compileProject();
    const items = R.items.filter(i => /прямые кавычки/.test(i.msg));
    const out = { n: items.length, lines: items.map(i => i.line), level: items.map(i => i.level), fix: items[0] && items[0].fix && items[0].fix.label, only1: items.slice(1).every(i => !i.fix) };
    items[0].fix.run();
    out.script = f.script;
    out.left = compileProject().items.filter(i => /прямые кавычки/.test(i.msg)).length;
    return out;
  });
  ok(c.n === 3 && c.level.every(l => l === 'error') && JSON.stringify(c.lines) === '[2,5,9]', 'три строки, ошибки, с номерами', c);
  ok(c.fix === 'Исправить в главе' && c.only1, 'у первой находки кнопка «Исправить в главе»', c);
  ok(/e "Он сказал \\"привет\\" и ушёл\."/.test(c.script) && /"Сказать \\"да\\"":/.test(c.script) && /e "Она сказала \\"нет\\" два раза: \\"нет\\"\."/.test(c.script), 'кавычки внутри реплик, пункта выбора и реплики с двумя вставками исправлены', c.script);
  ok(/"Выбор" if score == "a":/.test(c.script) && /e "Спокойная реплика\."/.test(c.script) && c.left === 0, 'остальные строки не тронуты, предупреждений не осталось', c);

  console.log('— после исправления строка читается как одна реплика');
  const d = await ev(() => { const r = mlScan(['    e "Он сказал \\"привет\\" и ушёл."'])[0]; return { n: r.strs.length, text: r.strs[0] && r.strs[0].text }; });
  ok(d.n === 1, 'сканер видит одну строку с экранированными кавычками', d);

  console.log('— подчёркивание в редакторе кода берёт то же правило');
  const e = await ev(() => mlLint(['label start:', '    e "Он сказал "привет" и ушёл."']).filter(x => x.code === 'inq').map(x => ({ level: x.level, fix: typeof x.fix, msg: mlMessage(x) })));
  ok(e.length === 1 && e[0].level === 'error' && e[0].fix === 'function' && /Строка 2: внутри реплики стоят прямые кавычки/.test(e[0].msg), 'mlLint без списка имён тоже находит и даёт исправление', e);

  console.log('— английский');
  const g = await ev(() => { setLang('en'); const x = mlMessage(mlLint(['label start:', '    e "He said "hi" and left."']).find(y => y.code === 'inq')); setLang('ru'); return x; });
  ok(/^Line 2: straight quotes " inside the line\./.test(g) && !/[А-Яа-я]/.test(g.replace(/e "He said "hi" and left\."/, '')), 'по-английски без русских слов', g);

  console.log('— справка и «Что нового»');
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.53 ещё прямые кавычки')), 'в справке есть абзац про прямые кавычки');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c53 = cl.find(x => x.v === '1.7.53');
  ok(c53 && /кавычки/.test(JSON.stringify(c53)), 'в «Что нового» запись есть', c53 && c53.v);

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
