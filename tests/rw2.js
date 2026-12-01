'use strict';
/* «Настоящие игры», второй пакет (1.7.62): ещё 22 игры с GitHub (около 90 тысяч строк). Здесь короткие примеры по найденным случаям (чужой код не копируется).
   Пять улучшений в одном обновлении:
   1) блок, к которому ведёт только «jump» или «call» в тексте главы (или Jump("…") в экране), больше не «недостижим»;
   2) «call имя from _call_имя» и «call имя(аргументы)» читаются как переход к метке;
   3) текст в тройных кавычках не рвёт метку при импорте и не получает отступ при сборке;
   4) подстановка [_return] не считается неизвестным именем;
   5) одинокий «return» после «jump» не «мёртвый код».
   Запуск: python3 build.py && node tests/rw2.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— переходы в тексте главы делают блок достижимым');
  const src1 = ['label start:', '    e "Привет."', '    jump second', '', 'label second:', '    e "Дальше."', '    call third from _call_third', '    return', '', 'label third:', '    e "Ещё."', '    return', '', 'label fourth:', '    e "Экран."', '    return', '', 'label orphan:', '    e "Никто не зовёт."', '    return'].join('\n');
  const r1 = await ev(s => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: s }], { arrows: false }), {});
    const noScreen = compileProject().items.filter(i => i.level === 'warn' && /недостижим/.test(i.msg)).map(i => i.msg.replace(/^Блок «(.*?)».*$/, '$1'));
    P.code = [{ id: 'cc1', name: 'screens_x', text: 'screen menu_x():\n    textbutton "Вперёд" action Jump("fourth")\n', on: true }];
    const R = compileProject();
    return {
      noScreen, warn: R.items.filter(i => i.level === 'warn' && /недостижим/.test(i.msg)).map(i => i.msg.replace(/^Блок «(.*?)».*$/, '$1')),
      info: R.items.filter(i => i.level === 'info' && /только переходы в тексте/.test(i.msg)).map(i => (i.msg.match(/: (\d+)\./) || [])[1]),
      links: jumpAnalysis().links.map(L => P.nodes.find(n => n.id === L.from).title + '>' + P.nodes.find(n => n.id === L.to).title),
    };
  }, src1);
  ok(JSON.stringify(r1.noScreen) === '["Fourth","Orphan"]', 'блоки, на которые ведут «jump» и «call … from …» в тексте, не «недостижимы»; без экрана предупреждение остаётся у «fourth» и «orphan»', r1.noScreen);
  ok(JSON.stringify(r1.warn) === '["Orphan"]', 'Jump("fourth") в «Своём коде» делает «fourth» достижимым; блок без единой ссылки по-прежнему предупреждение', r1.warn);
  ok(JSON.stringify(r1.info) === '["3"]', 'в отчёте одна информационная строка про 3 блока, достижимых только по тексту', r1.info);
  ok(r1.links.includes('Начало>Second') && r1.links.includes('Second>Third'), '«call third from _call_third» читается как переход к «third» (стрелка по коду)', r1.links);

  const r1b = await ev(() => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: ['label start:', '    call helper(1, 2)', '    return', 'label helper(a, b):', '    return', 'label tail:', '    e "хвост"', '    return'].join('\n') }], { arrows: false }), {});
    return jumpAnalysis().links.map(L => P.nodes.find(n => n.id === L.from).title + '>' + P.nodes.find(n => n.id === L.to).title);
  });
  ok(JSON.stringify(r1b) === '["Начало>Helper"]', '«call helper(1, 2)» с аргументами тоже находит метку', r1b);

  console.log('— тройные кавычки: импорт и сборка');
  const tri = ['label start:', '    e "Привет."', '    python:', '        note_text = renpy.substitute("""\\', 'Первая строка', '    вторая с отступом', '', '# не комментарий', 'label not_a_label:', '""")', '    e "После."', '    jump second', '', 'label second:', '    e """Первая', '      вторая строка', '    третья"""', '    return'].join('\n');
  const r2 = await ev(s => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: s }], { arrows: true }), {});
    const R = compileProject();
    const gen = R.files.filter(f => /\.rpy$/.test(f.path) && /story/.test(f.path)).map(f => f.text).join('\n');
    return { nodes: P.nodes.length, errs: R.items.filter(i => i.level === 'error').map(i => i.msg), gen };
  }, tri);
  ok(r2.nodes === 2 && r2.errs.length === 0, 'строки «label not_a_label:» и «# не комментарий» внутри """…""" не рвут метку: два блока, ошибок сборки нет', { nodes: r2.nodes, errs: r2.errs });
  ok(r2.gen.includes('\nПервая строка\n    вторая с отступом\n\n# не комментарий\nlabel not_a_label:\n""")\n'), 'строки внутри тройных кавычек остаются дословными (и в нулевой колонке, и с отступом, и пустая)');
  ok(r2.gen.includes('    e """Первая\n      вторая строка\n    третья"""\n'), 'реплика в несколько строк при сборке не получает лишний отступ');
  const mask = await ev(() => rpyTriMask(['a = 1', 'x = """', 'внутри', '"""', 'b = 2  # """ в комментарии', "y = '\"\"\"'", 'z = 3', "w = '''", 'q', "'''"]));
  ok(JSON.stringify(mask) === '[false,false,true,true,false,false,false,false,true,true]', 'rpyTriMask: строки внутри тройных кавычек; кавычки в комментарии и в обычной строке не в счёт', mask);

  console.log('— мини-проверка');
  const lint = lines => ev(ls => mlLint(ls, new Set()).map(x => x.code + ':' + x.line + (x.arg ? '@' + x.arg : '')), lines);
  ok(JSON.stringify(await lint(['label a:', '    jump b', '    return', 'label b:', '    return'])) === '[]', 'одинокий «return» после «jump» больше не «мёртвый код»');
  ok(JSON.stringify(await lint(['label a:', '    jump b', '    pass', 'label b:', '    return'])) === '[]', 'и одинокий «pass» тоже');
  ok(JSON.stringify(await lint(['label a:', '    jump b', '    scene bg cafe with dissolve', '    return', 'label b:', '    return'])) === '["dead:3@jump"]', 'настоящая команда после «jump» остаётся предупреждением, а «return» за ней отдельно не считается');
  ok(JSON.stringify(await lint(['label a:', '    return', '    return 5'])) === '["dead:3@return"]', '«return» со значением после «return» по-прежнему мёртвый код');
  const ip = await ev(() => { const known = new Set(['hp']); return mlLint(['label a:', '    "Урон [_return], здоровье [hp], [typo_name]."', '    "[_last_say_who] молчит."', '    return'], known).filter(x => x.code === 'interp').map(x => x.arg); });
  ok(JSON.stringify(ip) === '["typo_name"]', '[_return] и [_last_say_who] не «неизвестные имена»; настоящая опечатка находится', ip);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c62 = cl.find(x => x.v === '1.7.62');
  ok(c62 && (c62.fix || []).length === 5 && c62.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» пять записей (русский и английский текст)', c62 && c62.fix && c62.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.62')), 'в справке есть абзац про 1.7.62');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
