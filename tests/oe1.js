'use strict';
/* «else и elif без if» (1.7.54): мини-Lint находит лишний «else» и называет ближайший «if».
   Запуск: python3 build.py && node tests/oe1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— демо-проект и примеры (до правок скрипта)');
  const d = await ev(() => {
    let n = 0, hits = [];
    const chk = (name, text) => { n++; for (const x of mlLint(String(text || '').replace(/\r\n?/g, '\n').split('\n'), null)) if (x.code === 'orphan') hits.push(name + ':' + x.line); };
    for (const nd of P.nodes) for (const f of nd.files || []) chk('demo/' + nd.title, f.script);
    const cp = controlProject(); for (const nd of cp.nodes) for (const f of nd.files || []) chk('ctl/' + nd.title, f.script);
    return { n, hits };
  });
  ok(d.n > 10 && d.hits.length === 0, 'на демо-проекте и контрольной новелле ложных срабатываний нет', d);

  console.log('— что считается ошибкой');
  const a = await ev(() => {
    const orph = lines => mlLint(lines).filter(x => x.code === 'orphan').map(x => x.line + ':' + x.arg + (x.near ? '@' + x.near : ''));
    return {
      basic: orph(['label start:', '    if x:', '        e "a"', '    elif y:', '        e "b"', '    else:', '        e "c"', '    return']),
      nested: orph(['label start:', '    if x:', '        if y:', '            e "a"', '        else:', '            e "b"', '    else:', '        e "c"', '    return']),
      comment: orph(['label start:', '    if x:', '        e "a"', '    # пояснение', '', '    else:', '        e "c"', '    return']),
      multi: orph(['label start:', '    if (a and', '        b):', '        e "a"', '    else:', '        e "b"', '    return']),
      py: orph(['init python:', '    if x:', '        a = 1', '    else:', '        a = 2', 'label start:', '    return']),
      scr: orph(['screen s():', '    if x:', '        text "a"', '    else:', '        text "b"', 'label start:', '    return']),
      pyin: orph(['label start:', '    python:', '        if x:', '            a = 1', '        else:', '            a = 2', '    return']),
      between: orph(['label start:', '    if x:', '        e "a"', '    e "между"', '    else:', '        e "c"', '    return']),
      deep: orph(['label start:', '    if x:', '        e "a"', '        else:', '            e "c"', '    return']),
      first: orph(['label start:', '    else:', '        e "c"', '    return']),
      afterElse: orph(['label start:', '    if x:', '        e "a"', '    else:', '        e "b"', '    elif y:', '        e "c"', '    return']),
      twoLabels: orph(['label a:', '    if x:', '        e "a"', 'label b:', '    else:', '        e "b"']),
    };
  });
  ok(a.basic.length + a.nested.length + a.comment.length + a.multi.length === 0, 'if / elif / else, вложенные, с комментарием между, с условием на двух строках: всё в порядке', a);
  ok(a.py.length + a.scr.length + a.pyin.length === 0, 'python, экран и блок python внутри главы не трогаются', a);
  ok(JSON.stringify(a.between) === '["5:else"]' && JSON.stringify(a.first) === '["2:else"]' && JSON.stringify(a.afterElse) === '["6:elif"]' && JSON.stringify(a.twoLabels) === '["5:else"]', 'реплика между «if» и «else», «else» первым, «elif» после «else», «else» в другой метке: находятся', a);
  ok(JSON.stringify(a.deep) === '["4:else@2"]', 'лишний отступ: найден «else» и ближайший «if» слева (строка 2)', a);

  console.log('— сборка');
  const b = await ev(() => {
    const f = P.nodes[0].files[0];
    P.characters = [{ id: 'c1', name: 'Эйлин', tag: 'e', color: '#fff' }];
    f.script = ['label start:', '    if score > 3:', '        e "a"', '        else:', '            e "b"', '    if x:', '        e "c"', '    e "между"', '    else:', '        e "d"', '    return'].join('\n');
    const R = compileProject();
    const items = R.items.filter(i => /без «if»/.test(i.msg));
    return { n: items.length, lines: items.map(i => i.line), level: items.map(i => i.level), msgs: items.map(i => i.msg), fix: items.map(i => !!i.fix) };
  });
  ok(b.n === 2 && JSON.stringify(b.lines) === '[4,9]' && b.level.every(l => l === 'error'), 'две находки, ошибки, с номерами строк', b);
  ok(/Ближайший «if» на строке 2 стоит левее/.test(b.msgs[0]) && !/Ближайший/.test(b.msgs[1]), 'у первой названа строка «if», у второй (без подходящего «if» левее) нет', b.msgs);
  ok(b.fix.every(x => !x), 'кнопки «Исправить» нет: менять блок без спроса нельзя', b.fix);

  console.log('— подчёркивание в редакторе кода');
  const c = await ev(() => mlLint(['label start:', '    if x:', '        e "a"', '        else:', '            e "b"']).filter(x => x.code === 'orphan').map(x => ({ level: x.level, msg: mlMessage(x) })));
  ok(c.length === 1 && c[0].level === 'error' && /Строка 4: «else» без «if»/.test(c[0].msg), 'mlLint без списка имён тоже находит', c);

  console.log('— английский');
  const g = await ev(() => { setLang('en'); const f = mlLint(['label start:', '    if x:', '        e "a"', '        else:', '            e "b"']).find(y => y.code === 'orphan'); const x = mlMessage(f); setLang('ru'); return x; });
  ok(/^Line 4: “else” without an “if” at the same indent level\./.test(g) && /nearest “if” on line 2/.test(g) && !/[А-Яа-я]/.test(g), 'по-английски без русских слов', g);

  console.log('— справка и «Что нового»');
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.54 ещё «else» и «elif» без «if»')), 'в справке есть абзац');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c54 = cl.find(x => x.v === '1.7.54');
  ok(c54 && /else/.test(JSON.stringify(c54)), 'в «Что нового» запись есть', c54 && c54.v);

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
