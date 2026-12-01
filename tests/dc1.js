'use strict';
/* «Код после jump и return» (1.7.59): мини-Lint находит строки, которые никогда не выполнятся.
   Запуск: python3 build.py && node tests/dc1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— демо-проект и примеры (до правок скрипта)');
  const d = await ev(() => {
    let n = 0, hits = [];
    const chk = (name, text) => { n++; for (const x of mlLint(String(text || '').replace(/\r\n?/g, '\n').split('\n'), null)) if (x.code === 'dead') hits.push(name + ':' + x.line + ':' + x.arg); };
    for (const nd of P.nodes) for (const f of nd.files || []) chk('demo/' + nd.title, f.script);
    const cp = controlProject(); for (const nd of cp.nodes) for (const f of nd.files || []) chk('ctl/' + nd.title, f.script);
    return { n, hits, items: compileProject().items.filter(i => /никогда не выполнит/.test(i.msg)).length };
  });
  ok(d.n > 10 && d.hits.length === 0 && d.items === 0, 'на демо-проекте и контрольной новелле ложных срабатываний нет', d);

  console.log('— что считается ошибкой');
  const a = await ev(() => {
    const dead = ls => mlLint(ls, new Set()).filter(x => x.code === 'dead').map(x => x.line + ':' + x.arg + '@' + x.near);
    return {
      jump: dead(['label start:', '    e "a"', '    jump end', '    e "мёртвая"', 'label end:', '    return']),
      ret: dead(['label start:', '    return', '    "рассказчик"']),
      dollar: dead(['label start:', '    jump end', '    $ x = 1']),
      oneOfRun: dead(['label start:', '    jump end', '    e "1"', '    e "2"', '    e "3"']),
      twoRuns: dead(['label start:', '    jump a', '    e "1"', '    return', '    e "2"']),
      nested: dead(['label start:', '    if x:', '        jump a', '        e "внутри"', '    e "снаружи"', '    return']),
      expr: dead(['label start:', '    jump expression "x"', '    e "dead"']),
      comment: dead(['label start:', '    jump end', '', '    # заметка', '    e "dead"']),
      noLabel: dead(['jump end', 'e "a"']),
    };
  });
  ok(JSON.stringify(a.jump) === '["4:jump@3"]' && JSON.stringify(a.ret) === '["3:return@2"]' && JSON.stringify(a.dollar) === '["3:jump@2"]', 'реплика, реплика рассказчика и «$» после jump и return', a);
  ok(JSON.stringify(a.oneOfRun) === '["3:jump@2"]' && JSON.stringify(a.twoRuns) === '["3:jump@2","5:return@4"]', 'одна находка на подряд идущие мёртвые строки; после нового jump или return снова', a);
  ok(JSON.stringify(a.nested) === '["4:jump@3"]', 'во вложенном блоке мёртво только то, что в этом же блоке (строка снаружи на другом уровне живая)', a.nested);
  ok(JSON.stringify(a.expr) === '["3:jump@2"]' && JSON.stringify(a.comment) === '["5:jump@2"]' && JSON.stringify(a.noLabel) === '["2:jump@1"]', 'jump expression, комментарии и пустые строки между ними, глава без метки', a);

  console.log('— что в порядке');
  const b = await ev(() => {
    const dead = ls => mlLint(ls, new Set()).filter(x => x.code === 'dead').map(x => x.line + ':' + x.arg);
    return {
      branches: dead(['label start:', '    if x:', '        jump a', '    else:', '        jump b', '    e "ok"', '    return', 'label a:', '    return', 'label b:', '    return']),
      menu: dead(['label start:', '    menu:', '        "A":', '            jump a', '        "B":', '            return', '    e "после меню"', 'label a:', '    return']),
      label: dead(['label start:', '    jump a', '    label .loc:', '        e "x"', '    return']),
      other: dead(['label start:', '    jump a', '    define q = 1', '    default z = 2', '    init python:', '        pass', '    screen s():', '        text "a"', '    return']),
      call: dead(['label start:', '    call a', '    e "после call"', '    return', 'label a:', '    return']),
      py: dead(['init python:', '    def f():', '        return 1', '        x = 2', 'label start:', '    return']),
      scr: dead(['screen s():', '    if x:', '        text "a"', '    action Return()', 'label start:', '    return']),
    };
  });
  ok(b.branches.length === 0 && b.menu.length === 0 && b.call.length === 0, 'ветки if/else, пункты меню, «call» (после него игра возвращается): мёртвых строк нет', b);
  ok(b.label.length === 0 && b.other.length === 0, 'метка, define, default, init, screen после jump не считаются', b);
  ok(b.py.length === 0 && b.scr.length === 0, 'return внутри python-блока и экрана не трогается', b);

  console.log('— сборка');
  const c = await ev(() => {
    const f = P.nodes[0].files[0];
    P.characters = [{ id: 'c1', name: 'Эйлин', tag: 'e', color: '#fff' }];
    f.script = ['label start:', '    e "a"', '    jump start', '    e "мёртвая 1"', '    e "мёртвая 2"', '    menu:', '        "Да":', '            return', '            e "мёртвая 3"', '        "Нет":', '            return'].join('\n');
    const R = compileProject();
    const it = R.items.filter(i => /никогда не выполнит/.test(i.msg));
    return { n: it.length, lines: it.map(i => i.line), level: it.map(i => i.level), fix: it.map(i => !!i.fix), msg: it[0] && it[0].msg };
  });
  ok(c.n === 2 && JSON.stringify(c.lines) === '[4,9]' && c.level.every(l => l === 'warn') && c.fix.every(x => !x), 'два предупреждения с номерами строк, без кнопки «Исправить»', c);
  ok(/Строка 4: эта строка стоит после «jump» \(строка 3\)/.test(c.msg || ''), 'в сообщении названа строка jump', c.msg);

  console.log('— подчёркивание в редакторе кода');
  const e1 = await ev(() => mlLint(['label start:', '    jump a', '    e "x"']).filter(x => x.code === 'dead').map(x => ({ level: x.level, msg: mlMessage(x) })));
  ok(e1.length === 1 && e1[0].level === 'warn' && /Строка 3: эта строка стоит после «jump»/.test(e1[0].msg), 'mlLint без списка имён тоже находит', e1);

  console.log('— английский');
  const g = await ev(() => { setLang('en'); const x = mlLint(['label start:', '    return', '    e "x"']).find(y => y.code === 'dead'); const m = mlMessage(x); setLang('ru'); return m; });
  ok(/^Line 3: this line comes after “return” \(line 2\)/.test(g) && !/[А-Яа-я]/.test(g.replace(/e "x"/, '')), 'по-английски без русских слов', g);

  console.log('— справка, «Что нового» и защита сборки');
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.59 ещё код после')), 'в справке есть абзац');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c59 = cl.find(x => x.v === '1.7.59');
  ok(c59 && /jump/.test(JSON.stringify(c59)) && (c59.chg || []).length === 1, 'в «Что нового» запись есть (добавлено и изменено)', c59 && c59.v);
  const src = fs.readdirSync(path.resolve(__dirname, '..', 'src')).filter(f => /\.(js|css|html|json)$/.test(f)).filter(f => fs.readFileSync(path.resolve(__dirname, '..', 'src', f), 'utf8').includes('�'));
  ok(src.length === 0, 'в исходниках нет знака замены U+FFFD', src);
  const bp = fs.readFileSync(path.resolve(__dirname, '..', 'build.py'), 'utf8');
  ok(/ufffd/.test(bp) && /U\+FFFD/.test(bp), 'проверка на U+FFFD есть в build.py');

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
