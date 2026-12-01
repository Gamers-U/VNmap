'use strict';
/* «Настоящие игры» и телефон, седьмой пакет (1.7.69). Четыре улучшения в одном обновлении:
   1) дополнительные параметры Character (kind=nvl, image=, what_prefix=…) не теряются при импорте из .rpy: поле «Доп. параметры» у героя, сборка пишет их в игру;
      у героев с kind=nvl проверка «реплика не влезет в окно» молчит;
   2) переменную «name» (имя игрока) можно объявить: слово больше не считается занятым;
   3) игра, которая переопределяет встроенный переход (define dissolve = Dissolve(0.25)), не теряет определение: оно уходит в «Свой код»;
   4) окна «Журнал прохождений», «Проверка случайных событий», «Автопрогон и концовки» не растягиваются на пустую высоту.
   Запуск: python3 build.py && node tests/rw7.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— разбор аргументов и цвета');
  const u = await ev(() => ({
    a: pySplitArgs('"Имя", kind=nvl, what_prefix="a, b", what_outlines=[ (.5, "#aFbFAA") ], callback=f(1, 2)'),
    b: !!pySplitArgs('x=1, y="не закрыта').bad, c: !!pySplitArgs('a=(1, 2').bad, a2: !!pySplitArgs('a=1, b="x"').bad, d: pySplitArgs(''),
    h: ['"#C8FFC8"', '\'fff\'', '"#FFF"', '"c8ffc8"', '"#c8ffc880"', 'color_var', '"red"'].map(pyHexColor),
  }));
  ok(JSON.stringify(u.a) === JSON.stringify(['"Имя"', 'kind=nvl', 'what_prefix="a, b"', 'what_outlines=[ (.5, "#aFbFAA") ]', 'callback=f(1, 2)']), 'запятые внутри строк и скобок не режут список', u.a);
  ok(u.b && u.c && !u.a2 && !u.d.length, 'незакрытая кавычка или скобка помечена, пустое — пустой список', [u.b, u.c, u.a2]);
  ok(JSON.stringify(u.h) === JSON.stringify(['#c8ffc8', '#ffffff', '#ffffff', '#c8ffc8', '', '', '']), 'цвет: «#FFF» и «fff» → «#ffffff», «#RRGGBB» без решётки тоже; с прозрачностью и имена не считаются', u.h);

  console.log('— импорт: параметры Character сохраняются');
  const imp = await ev(() => {
    setProject(emptyProject());
    const text = ['define gA = Character("Gwynedd", kind=nvl, color="#FF0000")',
      'define mw = Character("Минфую", color="#b9a3e3", what_prefix="「", what_suffix="」")',
      'define so = Character("Sofia", who_prefix = "[br1]", what_outlines=[ (2, "#2a425b") ], callback=meow_callback, image=\'sofia\')',
      'define n = Character("Нарратор", nvle)',
      'define ss = Character("Sensei", color="fff", what_color="#fff")',
      'define e = Character("Эйлин", color="#c8ffc8")',
      'label start:', '    gA "Раз."', '    return'].join('\n');
    const plan = rpiBuild([{ name: 'script.rpy', text }], { arrows: false });
    const rep = plan.report.filter(r => /Доп\. параметры|Extra parameters/.test(r.msg || r.text || '')).map(r => r.msg || r.text);
    rpiApply(plan, {});
    const by = tag => P.characters.find(c => c.tag === tag) || null;
    const j = c => c ? [c.gameColor || '', c.textColor || '', c.extra || ''] : null;
    return { rep, gA: j(by('gA')), mw: j(by('mw')), so: j(by('so')), n: j(by('n')), ss: j(by('ss')), e: j(by('e')), code: P.code.map(c => c.text).join('\n'), tags: P.characters.map(c => c.tag) };
  });
  ok(JSON.stringify(imp.gA) === JSON.stringify(['#ff0000', '', 'kind=nvl']), '«kind=nvl» в «Доп. параметрах», цвет в своём поле', imp.gA);
  ok(imp.mw && imp.mw[2] === 'what_prefix="「", what_suffix="」"' && imp.mw[0] === '#b9a3e3', 'what_prefix и what_suffix сохранены как есть', imp.mw);
  ok(imp.so && imp.so[2] === 'who_prefix="[br1]", what_outlines=[ (2, "#2a425b") ], callback=meow_callback, image=\'sofia\'', 'список со скобками и запятыми, callback и image сохранены (пробелы у «=» убраны)', imp.so);
  ok(imp.n && imp.n[2] === 'kind=nvle', 'второй позиционный аргумент Character (kind) записан как kind=…', imp.n);
  ok(imp.ss && imp.ss[0] === '#ffffff' && imp.ss[1] === '#ffffff' && imp.ss[2] === '', '«fff» и «#fff» стали «#ffffff» в полях цвета', imp.ss);
  ok(imp.e && imp.e[2] === '' && imp.e[0] === '#c8ffc8', 'герой без лишних параметров не получает «Доп. параметров»', imp.e);
  ok(imp.rep.length === 1 && /4/.test(imp.rep[0]) && /gA/.test(imp.rep[0]), 'в отчёте импорта одна строка про сохранённые параметры (4 героя)', imp.rep);

  console.log('— сборка: параметры идут в игру как есть');
  const bld = await ev(() => {
    const R = compileProject();
    const ch = R.files.find(f => f.path === 'game/characters.rpy').text;
    const lines = ch.split('\n').filter(l => l.startsWith('define'));
    P.characters.find(c => c.tag === 'e').extra = 'color="#112233", kind=nvl';
    P.characters.find(c => c.tag === 'mw').extra = 'what_prefix="a" what_suffix="b"';
    P.characters.find(c => c.tag === 'so').extra = 'callback=f(1, 2';
    const R2 = compileProject();
    const ch2 = R2.files.find(f => f.path === 'game/characters.rpy').text.split('\n').filter(l => l.startsWith('define'));
    return { lines, ch2, warns: R2.items.filter(i => /Доп\. параметрах/.test(i.msg)).map(i => i.msg.slice(0, 60)), dupColor: ch2.some(l => (l.match(/color=/g) || []).length > 1 && /^define e /.test(l)) };
  });
  ok(bld.lines.some(l => l === 'define gA = Character(_("Gwynedd"), color="#ff0000", kind=nvl)'), '«define gA = Character(…, kind=nvl)» в characters.rpy', bld.lines);
  ok(bld.lines.some(l => /^define mw = .*what_prefix="「", what_suffix="」"\)$/.test(l)), 'what_prefix и what_suffix в игре', bld.lines);
  ok(bld.ch2.some(l => l === 'define e = Character(_("Эйлин"), color="#112233", kind=nvl)') && !bld.dupColor, 'если в параметрах свой color, он заменяет цвет из поля (повторов нет: Python бы остановился)', bld.ch2);
  ok(bld.ch2.some(l => l === 'define mw = Character(_("Минфую"), color="#b9a3e3")') && bld.ch2.some(l => l === 'define so = Character(_("Sofia"), color="#ffffff")' || /^define so = Character\(_\("Sofia"\), color="#[0-9a-f]{6}"\)$/.test(l)) && !bld.ch2.some(l => /callback=f\(1, 2\)?$|what_prefix="a" what_suffix/.test(l)), 'ошибочные параметры (нет «=», скобка не закрыта) в игру не идут', bld.ch2);
  ok(bld.warns.length === 2, 'на каждый ошибочный набор — своё предупреждение в отчёте', bld.warns);

  console.log('— повторный импорт и «Реестр»');
  const again = await ev(() => {
    const text = ['define gA = Character("Gwynedd", kind=nvl, color="#FF0000")', 'label start:', '    gA "Раз."', '    return'].join('\n');
    const before = P.characters.length;
    rpiApply(rpiBuild([{ name: 'script.rpy', text }], { arrows: false }), {});
    return { before, after: P.characters.length, extras: P.characters.filter(c => c.tag === 'gA').map(c => c.extra) };
  });
  ok(again.before === again.after && again.extras.length === 1, 'повторный импорт героя не дублирует и не меняет параметры', again);
  const regUi = await ev(() => {
    setProject(emptyProject());
    P.characters.push({ id: 'cx', name: 'Тест', tag: 'tt', color: 'blue', aliases: '', always: false, notes: '', extra: 'kind=nvl' });
    openRegistry('chars');
    return new Promise(r => setTimeout(() => {
      const inp = Array.from(document.querySelectorAll('.reg-m input')).find(i => i.value === 'kind=nvl');
      const lab = Array.from(document.querySelectorAll('.reg-m .lbl, .reg-m label, .reg-m .fld-l, .reg-m .field > *')).some(x => /Доп\. параметры Character/.test(x.textContent));
      if (!inp) return r({ found: false });
      inp.value = 'kind=nvl, image="tt"'; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
      const ph = inp.placeholder; const mono = getComputedStyle(inp).fontFamily;
      r({ found: true, lab, now: P.characters.find(c => c.id === 'cx').extra, ph, mono: /mono|Mono|Consolas|Menlo|Courier/.test(mono) });
      MODALS.slice().forEach(x => x.close());
    }, 500));
  });
  ok(regUi.found && regUi.lab, 'в «Реестре» у героя есть поле «Доп. параметры Character» с текущим значением', regUi);
  ok(regUi.now === 'kind=nvl, image="tt"' && /kind=nvl/.test(regUi.ph), 'ввод попадает в героя; в подсказке пример', regUi);

  console.log('— NVL: окно диалога не для них');
  const fit = await ev(() => {
    setProject(emptyProject());
    const long = 'Очень длинная реплика, которая обязательно займёт много строк в окне диалога, потому что слов в ней очень много и они все вместе никак не влезают в одну-две строки, а тянутся и тянутся, пока не кончатся: раз, два, три, четыре, пять, шесть, семь, восемь, девять, десять, одиннадцать, двенадцать, тринадцать, четырнадцать, пятнадцать, шестнадцать, семнадцать, восемнадцать, девятнадцать, двадцать.';
    const text = ['define adv = Character("Эйлин")', 'define nv = Character("Лен", kind=nvl)', 'define nv2 = Character("Лея", kind=nv)',
      'label start:', '    adv "' + long + '"', '    nv "' + long + '"', '    nv2 "' + long + '"', '    nvn "' + long + '"', '    return'].join('\n');
    rpiApply(rpiBuild([{ name: 'script.rpy', text }], { arrows: false }), {});
    P.code = [{ id: 'cc1', name: 'chars', on: true, text: 'define nvn = Character(None, kind=nvl)\ndefine nv3 = Character("Туча", kind=nv2)\n' }];
    P.characters.find(c => c.tag === 'nv2').extra = 'kind=nv';
    P.characters.find(c => c.tag === 'nv').extra = 'kind=nvl';
    const tags = Array.from(cmpNvlTags()).sort();
    const R = compileProject();
    const m = R.items.find(i => /не влезают/.test(i.msg));
    return { tags, msg: m ? m.msg : '', n: R.items.filter(i => /не влезают/.test(i.msg)).length };
  });
  ok(JSON.stringify(fit.tags) === JSON.stringify(['nv', 'nv2', 'nv3', 'nvn']), 'NVL-героев находят по реестру и по «Своему коду», в том числе через другого героя (kind=nv…)', fit.tags);
  ok(fit.n === 1 && /реплики: 1\./.test(fit.msg) && /Строки скрипта: 1\./.test(fit.msg), 'замечание «не влезают» осталось только у обычного героя (одна реплика, строка 1), у четырёх NVL-героев молчит', fit.msg.slice(0, 220));

  console.log('— переменная «name»');
  const nme = await ev(() => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: 'label start:\n    "Привет, [name]!"\n    return\n' }], { arrows: false }), {});
    P.vars.push({ id: 'v1', name: 'name', value: '"Player"', notes: '', type: 'raw', values: [] });
    P.vars.push({ id: 'v2', name: 'max', value: '3', notes: '', type: 'number', values: [] });
    const R = compileProject();
    const vf = R.files.find(f => /variables/.test(f.path)) || { text: '' };
    return { def: /default name = "Player"/.test(vf.text), conflict: R.items.filter(i => /конфликтует/.test(i.msg)).map(i => i.msg), unknown: R.items.some(i => /\[name\]/.test(i.msg)), reserved: ['name', 'max', 'e'].map(x => RESERVED_TAGS.has(x)) };
  });
  ok(nme.def && !nme.unknown, '«default name = "Player"» попадает в игру, а «[name]» не считается неизвестным', nme);
  ok(JSON.stringify(nme.conflict) === JSON.stringify(['Переменная «max» конфликтует с другим именем и пропущена']), '«max» (встроенная функция Python) по-прежнему занято', nme.conflict);
  ok(JSON.stringify(nme.reserved) === '[false,true,false]', 'в списке занятых слов нет «name» и «e», но есть «max»', nme.reserved);

  console.log('— игра переопределяет встроенный переход');
  const fx = await ev(() => {
    setProject(emptyProject());
    const text = ['define dissolve = Dissolve(0.25)', 'define slowfade = Fade(1.0, 0.5, 1.0)', 'label start:', '    scene black', '    with dissolve', '    return'].join('\n');
    const plan = rpiBuild([{ name: 'script.rpy', text }], { arrows: false });
    const rep = plan.report.map(r => r.msg || r.text || '').filter(m => /переопределяет встроенные|redefines built-in/.test(m));
    rpiApply(plan, {});
    const R = compileProject();
    const files = R.files.map(f => f.path);
    const eff = (R.files.find(f => f.path === 'game/effects.rpy') || { text: '' }).text;
    const code = P.code.map(c => c.text).join('\n');
    const builtin = P.assets.find(a => a.kind === 'fx' && a.name === 'dissolve');
    const n1 = P.code.length, a1 = P.assets.length;
    rpiApply(rpiBuild([{ name: 'script.rpy', text }], { arrows: false }), {});
    return { rep, code, eff, builtinEmpty: !!builtin && !builtin.code, slow: P.assets.some(a => a.name === 'slowfade' && /Fade\(1\.0/.test(a.code)), same: P.code.length === n1 && P.assets.length === a1, hasFile: files.includes('game/custom_script.rpy') || files.some(f => /custom/.test(f)) };
  });
  ok(/define dissolve = Dissolve\(0\.25\)/.test(fx.code) && !/define dissolve\b/.test(fx.eff) && fx.builtinEmpty, 'переопределённый «dissolve» лежит в «Своём коде», встроенная запись не тронута', { code: fx.code, eff: fx.eff.slice(-120) });
  ok(fx.slow && !/slowfade/.test(fx.code), 'новый переход «slowfade» по-прежнему идёт в «Эффекты»', fx);
  ok(fx.rep.length === 1 && /dissolve/.test(fx.rep[0]), 'в отчёте импорта одна строка про переопределённые встроенные переходы', fx.rep);
  ok(fx.same && fx.hasFile, 'повторный импорт тех же файлов ничего не дублирует', fx);

  console.log('— окна подстраиваются по высоте');
  await page.setViewportSize({ width: 1400, height: 900 });
  const hh = async cmd => {
    await ev(() => { document.querySelectorAll('.backdrop').forEach(b => b.remove()); MODALS.length = 0; });
    await ev(n => { palCommands().find(c => c.title.startsWith(n)).run(); }, cmd);
    await page.waitForTimeout(600);
    return ev(() => { const ms = Array.from(document.querySelectorAll('.modal')); return Math.round(ms[ms.length - 1].getBoundingClientRect().height); });
  };
  const hl = await hh('Журнал прохождений'), hr = await hh('Проверка случайных событий'), ha = await hh('Автопрогон и концовки'), hg = await hh('Ветки и время');
  ok(hl >= 400 && hl <= 560, '«Журнал прохождений» без журналов: по высоте содержимого, не 800', hl);
  ok(hr >= 400 && hr <= 640, '«Проверка случайных событий» до запуска: не растянуто на весь экран', hr);
  ok(ha === 560, '«Автопрогон и концовки»: не ниже 560 и не выше содержимого', ha);
  ok(hg >= 780, '«Ветки и время» остались прежней высоты (там вкладки разной длины)', hg);
  await ev(() => { MODALS.slice().forEach(x => x.close()); });

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c69 = cl.find(x => x.v === '1.7.69');
  ok(c69 && (c69.fix || []).length === 4 && c69.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» четыре записи (русский и английский текст)', c69 && c69.fix && c69.fix.length);
  const hp = await ev(() => ({ ru: HELP.ru.some(s => s.items.some(x => x.includes('С 1.7.69'))), en: HELP.en.some(s => s.items.some(x => x.includes('Since 1.7.69'))) }));
  ok(hp.ru && hp.en, 'в справке есть пояснение про 1.7.69 на двух языках', hp);
  const en = await ev(() => { S.lang = 'en'; const r = ['char.extra', 'char.extra.hint', 'cmp.char.xpair', 'cmp.char.xbr', 'ri.r.charx', 'ri.r.fxover'].map(k => t(k)); S.lang = 'ru'; return r; });
  ok(en.every(x => !/[А-Яа-яЁё]/.test(x.replace(/«[^»]*»/g, ''))), 'английские тексты новых строк без русских слов', en);

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
