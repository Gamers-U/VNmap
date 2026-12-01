'use strict';
/* «Настоящий код Ren'Py» (1.7.60): мини-Lint не ругается на допустимые приёмы, найденные в исходниках самого Ren'Py (644 файла, 272 598 строки).
   Запуск: python3 build.py && node tests/rc1.js
   Необязательная часть: если задана переменная RENPY_CORPUS (папка с клоном https://github.com/renpy/renpy), проверка прогоняется и по всем .rpy оттуда. */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

function walk(d, out) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (f.name === '.git') continue;
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p, out); else if (/\.rpy$/.test(f.name)) out.push(p);
  }
  return out;
}

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  /** Все находки мини-Lint по строкам (без списка известных имён). */
  const lint = lines => ev(ls => mlLint(ls, new Set()).map(x => x.code + ':' + x.line), lines);

  console.log('— допустимое, что раньше принималось за ошибку');
  ok(JSON.stringify(await lint(['label post_check:', 'label front_page:', '    "a"', '    return'])) === '[]', 'метка без блока перед следующей меткой');
  ok(JSON.stringify(await lint(['label start:', '    menu:', '        "A":', '            jump x', '        "B":', '            label inner:', '    return', 'label x:', '    return'])) === '[]', 'пустая метка в конце блока');
  ok(JSON.stringify(await lint(['label start hide:', '    return', 'label two(a, b=1) hide:', '    return'])) === '[]', '«label имя hide:» и «label имя(параметры) hide:»');
  ok(JSON.stringify(await lint(['label menu:', '    return', 'label show:', '    return', 'label image:', '    return', 'label jump:', '    return', 'label python:', '    return'])) === '[]', 'метки с именами menu, show, image, jump, python (служебные для метки только as, if, in, return, with, while)');
  ok(JSON.stringify(await lint(['label start:', '    "Eileen" "Привет, это реплика с именем в кавычках."', '    "Lucy" "Осторожно: Грю."', '    return'])) === '[]', '"Имя" "реплика" (говорящий в кавычках)');
  ok(JSON.stringify(await lint(['define gui.about = _p("""', 'Автор: Иван.', '', 'Сделано в [renpy.version_only].', '""")', 'define x = 1', 'label start:', '    return'])) === '[]', 'тройные кавычки внутри скобок (так начинается options.rpy в каждом проекте Ren\'Py)');
  ok(JSON.stringify(await lint(['init python hide:', '    import datetime', '    if True:', '        config.mouse = { "default" : [', '            ("a.png", 0, 0),', '        ] * 2 + [', '            ("b.png", 0, 0),', '        ] * 3', '}', 'label start:', '    return'])) === '[]', 'закрывающая скобка словаря в начале строки внутри python-блока');
  ok(JSON.stringify(await lint(['﻿label start:', '    return'])) === '[]', 'метка порядка байт (BOM) в начале файла');
  const ml = await lint(['label start:', '    e "Он вернулся домой, но', '       никого не нашёл."', '    e "Дальше."', '    return']);
  ok(JSON.stringify(ml) === '["multiline:2"]', 'реплика на двух строках: только предупреждение «продолжается на следующих строках», без «кавычка не закрыта» на второй строке', ml);
  const ml2 = await lint(['label start:', '    e "Он вернулся домой, но', '       никого не нашёл."', '        else:', '            e "x"']);
  ok(ml2.includes('multiline:2') && ml2.some(x => /^(indent|orphan):/.test(x)), 'после многострочной реплики настоящие ошибки по-прежнему находятся', ml2);
  ok(JSON.stringify(await lint(['label start:', '    show eileen happy:', '        linear 1.0 xalign 1.0', '        pause 0.5', '        repeat', '    scene bg room:', '        zoom 1.1', '    e "Привет."', '    return'])) === '[]', 'блок ATL после «show имя:» и «scene имя:»');
  ok(JSON.stringify(await lint(['testsuite global:', '    before testcase:', '        $ _test.timeout = 2.0', '        if not screen "main_menu":', '            run MainMenu(confirm=False)', 'label start:', '    return'])) === '[]', 'testsuite — тоже «чужой» блок');

  console.log('— то, что по-прежнему ошибка');
  ok(JSON.stringify(await lint(['label if:', '    return'])) === '["lbl:1"]', 'метка «if» (одно из шести слов, которые Ren\'Py не берёт как имя)');
  const bad = await lint(['label start:', '    menu:', '        "A":', '    return']);
  ok(bad.some(x => x.startsWith('noblock:')), 'пункт меню без блока — по-прежнему ошибка', bad);
  const bad2 = await lint(['label start:', '    if x:', '    return']);
  ok(bad2.some(x => x.startsWith('noblock:')), '«if» без блока — по-прежнему ошибка', bad2);
  const bad3 = await lint(['label start:', '    e "Он сказал "привет" и ушёл."', '    return']);
  ok(bad3.includes('inq:2'), 'прямые кавычки внутри реплики — по-прежнему ошибка', bad3);
  const bad4 = await lint(['define a = _p("""', 'текст', '""")', 'label start:', '    e "x"', '    return)']);
  ok(bad4.some(x => x.startsWith('paren:')), 'лишняя скобка после тройных кавычек — по-прежнему ошибка', bad4);

  console.log('— имена из Ren\'Py');
  const nm = await ev(() => { const known = new Set(); const defd = mlDefined([['label start:', '    $ menu = nvl_menu', '    $ x = help', '    return']], known); return mlLint(['label start:', '    $ menu = nvl_menu', '    $ x = help', '    $ y = unknown_thing', '    return'], known, defd).filter(x => x.code === 'undef').map(x => x.arg); });
  ok(JSON.stringify(nm) === '["unknown_thing"]', 'nvl_menu и help — свои, а неизвестное имя находится', nm);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c60 = cl.find(x => x.v === '1.7.60');
  ok(c60 && (c60.fix || []).length >= 2 && /options\.rpy|тройн/.test(JSON.stringify(c60)), 'в «Что нового» запись об исправлениях есть', c60 && c60.v);
  ok(await ev(() => document.documentElement.innerHTML.includes('одним из слов `as`, `if`, `in`, `return`, `with`, `while`')), 'в справке исправлен список слов для имён меток');

  const root = process.env.RENPY_CORPUS;
  if (root && fs.existsSync(root)) {
    console.log('— настоящий код Ren\'Py: ' + root);
    const files = walk(root, []);
    const by = {};
    let lines = 0;
    for (let i = 0; i < files.length; i += 40) {
      const chunk = files.slice(i, i + 40).map(f => ({ f: path.relative(root, f), t: fs.readFileSync(f, 'utf8') }));
      const r = await ev(c => c.map(x => { const ls = x.t.replace(/\r\n?/g, '\n').split('\n'); return { f: x.f, n: ls.length, found: mlLint(ls, new Set()).map(y => y.code) }; }), chunk);
      for (const x of r) { lines += x.n; for (const c of x.found) by[c] = (by[c] || 0) + 1; }
    }
    console.log('   файлов: ' + files.length + ', строк: ' + lines + ', находки: ' + JSON.stringify(by));
    const forbidden = ['lbl', 'paren', 'noblock', 'inq', 'nbsp', 'indent', 'dedent', 'colon', 'orphan', 'unclosed', 'eq', 'curly', 'tagmis', 'tagopen', 'brace', 'dollar', 'bracket'];
    const hit = forbidden.filter(c => by[c]);
    ok(files.length > 300 && hit.length === 0, 'в настоящем коде Ren\'Py нет находок видов, которые означают ошибку скрипта', { hit, by });
    ok((by.unknown || 0) <= 2 && (by.dead || 0) <= 2, 'неизвестных команд и мёртвого кода не больше, чем в самом Ren\'Py (тестовый язык testcase и один лишний return)', by);
  } else console.log('— (настоящий код Ren\'Py не подключён: задайте RENPY_CORPUS, чтобы прогнать и его)');

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
