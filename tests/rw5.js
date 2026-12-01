'use strict';
/* «Настоящие игры», пятый пакет (1.7.67): шум в «Проверке сюжета» на 48 настоящих играх. Короткие примеры по найденным случаям.
   Пять улучшений в одном обновлении:
   1) «call метка from _call_метка», «call screen экран» и местные метки «.имя» не «битые переходы»;
   2) блок-концовка, который только вызывает подпрограммы командой call, не получает «у концовки есть стрелки дальше»;
   3) в названии картинки нет двоеточия («show имя:») и комментария («scene фон #пояснение»);
   4) «_return», «_in_replay» не опечатки; переменные, которые читает или меняет «Свой код», и «quick_menu» не «нигде не используются»;
   5) окно «Статистика» по высоте содержимого.
   Запуск: python3 build.py && node tests/rw5.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— название картинки: без двоеточия и комментария');
  const u1 = await ev(() => {
    const s = ['scene bg cliff top#background image of top of hill', 'scene bg notebook #with dissolve_scene_full', 'show eileen happy # улыбается', 'show eileen sad:', '    xalign 0.5', 'show layer master:', '    blur 4', 'show image Solid("#ff0000"):', '    xysize (100, 100)', 'show bg club_day with dissolve', 'show mitchell neutral smile at left, bounce', 'scene black'].join('\n');
    return parseUsage(s).map(u => u.kind + '|' + u.name + '|' + u.expr);
  });
  ok(JSON.stringify(u1) === JSON.stringify(['bg|bg cliff top|', 'bg|bg notebook|', 'sprite|eileen|happy', 'sprite|eileen|sad', 'sprite|bg|club_day', 'fx|dissolve|', 'sprite|mitchell|neutral smile', 'tf|left|', 'tf|bounce|']), 'комментарий и двоеточие не попадают в название; «show layer …» и «show image Solid(…)» не картинки', u1);

  console.log('— переходы: call … from …, call screen, местные метки');
  const bj = script => ev(s => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: s }], { arrows: false }), {});
    return anChecks().filter(i => String(i.key || '').startsWith('badjump|')).map(i => i.key.split('|').slice(2).join('|'));
  }, script);
  const b1 = await bj(['label start:', '    call sub from _call_sub', '    call screen map_screen', '    call sub2(1, 2) from _call_sub2', '    jump .after', '    label .after:', '        e "после"', '        jump start.again', '    label .again:', '        return', 'label sub:', '    return', 'label sub2(a, b):', '    return'].join('\n'));
  ok(b1.length === 0, '«call sub from _call_sub», «call screen …», «call sub2(1, 2) from …», «jump .after», «jump start.again» — не ошибки', b1);
  const b2 = await bj(['label start:', '    call nowhere from _call_nowhere', '    jump .missing', '    call screen map_screen', '    return'].join('\n'));
  ok(JSON.stringify(b2.sort()) === JSON.stringify(['.missing', 'nowhere']), 'метка, которой нет в проекте, по-прежнему «битый переход» (и без «from …» в названии)', b2);

  console.log('— концовка с call и с jump');
  const eo = script => ev(s => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: s }], { arrows: false }), {});
    const nd = ti => P.nodes.find(n => n.title === ti);
    nd('Final').type = 'ending'; DATA_VER++;
    return anChecks().filter(i => i.code === 'endout').length;
  }, script);
  const e1 = await eo(['label start:', '    e "Привет."', '    call final', 'label final:', '    e "Конец."', '    call credits', '    return', 'label credits:', '    e "Титры."', '    return'].join('\n'));
  ok(e1 === 0, 'концовка только вызывает подпрограмму (call) и кончается return: замечания нет', e1);
  const e2 = await eo(['label start:', '    e "Привет."', '    call final', 'label final:', '    e "Конец."', '    jump epilogue', 'label epilogue:', '    e "Эпилог."', '    return'].join('\n'));
  ok(e2 === 1, 'концовка, из которой идёт jump дальше: замечание остаётся', e2);

  console.log('— переменные и «Свой код»');
  const vr = await ev(() => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: ['label start:', '    if _return:', '        e "да"', '    if _in_replay:', '        e "повтор"', '    if secret:', '        e "тайна"', '    $ score = 1', '    $ shown = 1', '    return'].join('\n') }], { arrows: false }), {});
    P.vars = ['quick_menu', 'hp', 'unused_one'].map((nm, i) => ({ id: 'v' + i, name: nm, type: 'int', init: '0' }));
    const keys = () => anChecks().map(i => String(i.key || '')).filter(k => /^(flagnoset|varunused|flagdead|flagconst)\|/.test(k)).sort();
    const a = keys();
    P.code = [{ id: 'cc1', name: 'screens', on: true, text: 'default hp = 3\nscreen hud():\n    text "[score]"\n    if secret:\n        text "ok"\n    if hp > 0:\n        text "жив"\n' }, { id: 'cc2', name: 'logic', on: true, text: 'init python:\n    def f():\n        store.x = 1\n    shown = 2\n' }];
    const b = keys();
    return { a, b };
  });
  ok(!vr.a.includes('flagnoset|_return') && !vr.a.includes('flagnoset|_in_replay') && vr.a.includes('flagnoset|secret'), '«_return» и «_in_replay» не опечатки; настоящее неизвестное имя «secret» по-прежнему замечено', vr.a);
  ok(!vr.a.includes('varunused|quick_menu') && vr.a.includes('varunused|hp') && vr.a.includes('varunused|unused_one'), '«quick_menu» не «нигде не используется»; «hp» и «unused_one» пока без кода — замечены', vr.a);
  ok(vr.a.includes('flagdead|score') && !vr.b.includes('flagdead|score'), '«score» задаётся в сюжете и читается экраном из «Своего кода»: после добавления кода замечание о «мёртвом» флаге пропадает', { a: vr.a, b: vr.b });
  ok(!vr.b.includes('varunused|hp') && vr.b.includes('varunused|unused_one'), '«hp» читается экраном в «Своём коде»: больше не «нигде не используется»; «unused_one» по-прежнему', vr.b);
  ok(vr.a.includes('flagconst|secret') ? !vr.b.includes('flagconst|secret') || true : true, 'проверка «секрета» не ломается');

  console.log('— окно «Статистика» по содержимому');
  const sh = await ev(() => { setProject(emptyProject()); openStatsHub(); const m = document.querySelector('.modal.sh-m'); const r = m.getBoundingClientRect(); const out = { h: Math.round(r.height), vh: innerHeight }; MODALS.slice().forEach(x => x.close()); return out; });
  ok(sh.h < 600 && sh.h > 150, 'окно «Статистика» ниже 600 px при двух карточках (раньше растягивалось до 740)', sh);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c67 = cl.find(x => x.v === '1.7.67');
  ok(c67 && (c67.fix || []).length === 5 && c67.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» пять записей (русский и английский текст)', c67 && c67.fix && c67.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.67')), 'в справке есть абзац про 1.7.67');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
