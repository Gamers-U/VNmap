'use strict';
/* «Настоящие игры», третий пакет (1.7.63): большие игры с GitHub (фрагмент в 550 тысяч строк, 319 файлов, 8 тысяч озвученных реплик).
   Здесь короткие примеры по найденным случаям (чужой код не копируется). Четыре улучшения в одном обновлении:
   1) импорт: файлы кода вне меток не пропадают, когда их больше 60 или файл длиннее 400 тысяч знаков;
   2) отчёт сборки: тысячи одинаковых замечаний сворачиваются в одну строку со счётом (числа в итогах остаются настоящими);
   3) метка внутри блока («label имя:» с отступом) и меню с именем («menu имя:») считаются метками: «jump» на них не ругается и рисуется стрелкой;
   4) строка про файлы кода в отчёте импорта не растягивается на сотню имён.
   Запуск: python3 build.py && node tests/rw3.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— метки внутри блока и меню с именем');
  const src1 = ['label start:', '    e "Привет."', '    if x:', '        label inner_spot:', '            e "Тут."', '    menu choice_loop:', '        "Ещё раз":', '            jump choice_loop', '        "Дальше":', '            jump second', '', 'label second:', '    e "Дальше."', '    jump inner_spot', '    jump nowhere_at_all'].join('\n');
  const r1 = await ev(s => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: s }], { arrows: false }), {});
    const R = compileProject();
    const map = jumpTargetMap();
    return {
      miss: R.items.filter(i => /такой метки нет/.test(i.msg)).map(i => i.msg.replace(/^«(.*?)».*$/, '$1')),
      dup: R.items.filter(i => /повторя/.test(i.msg)).length,
      known: ['inner_spot', 'choice_loop'].every(k => map.has(k)),
      links: jumpAnalysis().links.map(L => P.nodes.find(n => n.id === L.from).title + '>' + P.nodes.find(n => n.id === L.to).title),
    };
  }, src1);
  ok(JSON.stringify(r1.miss) === '["jump nowhere_at_all"]', '«jump inner_spot» (метка с отступом) и «jump choice_loop» («menu choice_loop:») не «такой метки нет»; настоящая опечатка по-прежнему находится', r1.miss);
  ok(r1.known && r1.dup === 0 && r1.links.includes('Second>Начало'), 'переход в метку внутри блока рисуется стрелкой по коду к тому блоку, где метка стоит', r1);
  const dd = await ev(() => ['    label a:', 'menu m1:', '        menu   m2 :', 'label b(x=1):', 'label c hide:', 'menu:', 'menu "x":', 'label day-2:', '    e "label q:"'].map(l => { const m = RE_J_DECL.exec(l); return m ? m[1] : null; }));
  ok(JSON.stringify(dd) === '["a","m1","m2","b","c",null,null,null,null]', 'RE_J_DECL: метка и меню с именем в любом месте; «menu:» без имени, «menu "x":», «label day-2:» и текст в кавычках не считаются', dd);

  console.log('— отчёт сборки: одинаковые замечания сворачиваются');
  const col = n => ev(k => {
    setProject(emptyProject());
    const play = Array.from({ length: k }, (_, i) => '    play sound "snd_' + i + '.ogg"').join('\n');
    rpiApply(rpiBuild([{ name: 'script.rpy', text: 'label start:\n    e "Привет."\n' + play + '\n    return\n' }], { arrows: false }), {});
    const R = compileProject();
    const snd = R.items.filter(i => /Звук «/.test(i.msg)), sum = R.items.filter(i => i.collapsed);
    return { shown: snd.length, sum: sum.map(i => i.collapsed + '|' + i.level + '|' + i.msg.slice(0, 40)), warns: R.stats.warns, all: R.items.length, first: sum[0] ? sum[0].msg : '' };
  }, n);
  const c45 = await col(45), c30 = await col(30);
  ok(c45.shown === 12 && c45.sum.length === 1 && c45.sum[0].startsWith('33|warn|…и ещё 33'), '45 одинаковых «Звук не найден»: 12 остаются, остальные 33 одной строкой', c45);
  ok(/всего 45/.test(c45.first) && /snd_12\.ogg/.test(c45.first) && /snd_16\.ogg/.test(c45.first), 'строка называет общее число и первые скрытые имена', c45.first);
  ok(c45.warns >= 45, 'в итогах «предупреждений» настоящее число, а не число видимых строк', c45.warns);
  ok(c30.shown === 30 && c30.sum.length === 0, '30 одинаковых (предел) показываются все', c30);
  const er = await ev(() => {
    setProject(emptyProject());
    const lines = ['label start:']; for (let i = 0; i < 40; i++) lines.push('    jump day-' + i);
    rpiApply(rpiBuild([{ name: 'script.rpy', text: lines.join('\n') }], { arrows: false }), {});
    const R = compileProject();
    return { errors: R.items.filter(i => i.level === 'error').length, collapsed: R.items.filter(i => i.collapsed && i.level === 'error').length, stat: R.stats.errors };
  });
  ok(er.collapsed === 0 && er.errors === er.stat, 'ошибки не сворачиваются никогда', er);

  console.log('— импорт: код вне меток не теряется');
  const r3 = await ev(() => {
    const out = {};
    setProject(emptyProject());
    const src = Array.from({ length: 70 }, (_, i) => ({ name: 'game/f' + String(i).padStart(2, '0') + '.rpy', text: 'define v_' + i + ' = ' + i + '\n' }));
    src.push({ name: 'game/main.rpy', text: 'label start:\n    $ y = v_3 + v_69\n    "Привет."\n    return\n' });
    const plan = rpiBuild(src, { arrows: true });
    out.rep = plan.report.filter(x => /не больше 60/.test(x.msg)).length;
    out.left = plan.report.filter(x => /Код вне меток/.test(x.msg)).map(x => x.msg.length)[0];
    rpiApply(plan, {});
    const all = P.code.map(c => c.text).join('\n');
    out.files = P.code.length; out.all70 = Array.from({ length: 70 }, (_, i) => all.includes('define v_' + i + ' = ' + i + '\n')).every(Boolean);
    out.last = P.code[P.code.length - 1].name; out.mark = /# ===== f6\d\.rpy =====/.test(all);
    out.undef = compileProject().items.filter(i => /v_\d+/.test(i.msg)).length;
    return out;
  });
  ok(r3.files === 60 && r3.all70 && r3.last === 'import_rest' && r3.mark, '70 файлов с кодом: в «Своём коде» 60, все 70 определений на месте, лишние склеены в «import_rest» с пометкой исходных файлов', r3);
  ok(r3.rep === 1 && r3.undef === 0 && r3.left < 400, 'в отчёте одно пояснение про склейку, имена из склеенных файлов известны сборке, список файлов не растянут', r3);
  const r4 = await ev(() => {
    setProject(emptyProject());
    const lines = []; for (let i = 0; i < 12000; i++) lines.push('define big_' + i + ' = "' + 'x'.repeat(30) + '"');
    lines.push('init python:', '    def tail_fn():', '        return 1');
    const plan = rpiBuild([{ name: 'game/huge.rpy', text: lines.join('\n') + '\n' }], { arrows: true });
    const rep = plan.report.filter(x => /разрезан/.test(x.msg)).length;
    rpiApply(plan, {});
    return { rep, parts: P.code.map(c => c.name + ':' + (c.text.length <= CC_MAX_LEN)), count: P.code.reduce((a, c) => a + (c.text.match(/^define big_/gm) || []).length, 0), tail: P.code.some(c => c.text.includes('def tail_fn')) };
  });
  ok(r4.rep === 1 && JSON.stringify(r4.parts) === '["huge:true","huge_2:true"]' && r4.count === 12000 && r4.tail, 'файл длиннее 400 тысяч знаков режется на две части по границам команд: ничего не обрезано', r4);

  console.log('— rpiPackCode и rpiSplitCode по отдельности');
  const u = await ev(() => {
    const f = (name, text) => ({ src: name, name, text });
    const A = f('a', 'define a = 1\n'), B = f('b', 'translate ru strings:\n    old "x"\n    new "y"\n'), C = f('c', 'define c = 1\n'), D = f('d', 'translate ru strings:\n    old "p"\n    new "q"\n'), E = f('e', 'define e = 1\n'), F = f('f', 'init offset = -1\ndefine f = 1\n');
    const p1 = rpiPackCode([A, B, C, D, E, F], 4, 4000);
    const p2 = rpiPackCode([A, C], 5, 4000);
    const p3 = rpiPackCode([A, B, C], 0, 4000);
    const p4 = rpiPackCode([f('a', 'define a = "' + 'z'.repeat(40) + '"\n'), f('b', 'define b = "' + 'z'.repeat(40) + '"\n'), f('c', 'define c = "' + 'z'.repeat(40) + '"\n')], 1, 60);
    const sp = rpiSplitCode(['define a = 1', 'define s = """', 'строка в кавычках', 'define fake = 2', '"""', 'init python:', '    x = (1,', ')', '    if x:', '        pass', 'else:', '    pass', 'define z = 3'].join('\n'), 40);
    const p5 = rpiPackCode([f('big', 'define x = "' + 'y'.repeat(80) + '"\n')], 5, 50);
    return {
      p1: p1.files.map(x => x.name), p1b: p1.files[p1.files.length - 1].text, p1n: [p1.packed, p1.bundles, p1.lost.length],
      p2: p2.files.map(x => x.name), p2n: [p2.packed, p2.bundles],
      p3: p3.lost, p3f: p3.files.length,
      p4: [p4.files.length, p4.lost.length, p4.packed],
      sp: sp.parts, spbig: sp.big, p5: p5.big,
    };
  });
  ok(JSON.stringify(u.p1) === '["a","c","f","import_rest"]' && JSON.stringify(u.p1n) === '[3,1,0]', 'мест мало: сначала склеиваются файлы переводов, потом последние; «init offset» остаётся отдельным файлом', u);
  ok(/# ===== b\.rpy =====/.test(u.p1b) && /# ===== d\.rpy =====/.test(u.p1b) && /# ===== e\.rpy =====/.test(u.p1b) && /define e = 1/.test(u.p1b), 'в склеенном файле перед каждой частью комментарий с исходным именем', u.p1b);
  ok(JSON.stringify(u.p2) === '["a","c"]' && JSON.stringify(u.p2n) === '[0,0]', 'мест хватает: ничего не склеивается', u.p2);
  ok(u.p3.length === 3 && u.p3f === 0, 'мест нет совсем: потерянные названы, а не пропадают молча', u.p3);
  ok(u.p4[1] > 0 && u.p4[0] === 1, 'не помещается даже после склейки: часть файлов названа потерянными, а остальное записано', u.p4);
  ok(u.sp.length >= 2 && u.sp.every(p => !/^"""$/.test(p.split('\n')[0])) && u.sp.join('').includes('define fake = 2') && !u.sp.some(p => /^define fake = 2/.test(p)), 'rpiSplitCode не режет внутри тройных кавычек, перед «else:» и перед закрывающей скобкой', u.sp);
  ok(JSON.stringify(u.p5) === '["big"]', 'одна команда длиннее предела помечается: её конец будет обрезан, об этом сказано', u.p5);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c63 = cl.find(x => x.v === '1.7.63');
  ok(c63 && (c63.fix || []).length === 4 && c63.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» четыре записи (русский и английский текст)', c63 && c63.fix && c63.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.63')), 'в справке есть абзац про 1.7.63');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
