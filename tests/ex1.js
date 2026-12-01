'use strict';
/* «Имя задано вне проекта» (1.7.56): кнопка в отчёте запоминает имя, список виден во вкладке «Переменные».
   Запуск: python3 build.py && node tests/ex1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— хранение в проекте');
  const a = await ev(() => {
    const q = normalize(Object.assign(JSON.parse(JSON.stringify(P)), { extNames: ['alpha', 'beta', 'alpha', '1x', 'x y', 5, null, 'доверие', 'a-b'] }));
    const empty = normalize(Object.assign(JSON.parse(JSON.stringify(P)), { extNames: 'oops' }));
    const none = normalize((() => { const c = JSON.parse(JSON.stringify(P)); delete c.extNames; return c; })());
    return { ext: q.extNames, empty: empty.extNames, none: none.extNames };
  });
  ok(JSON.stringify(a.ext) === '["alpha","beta","доверие"]', 'в проекте остаются только настоящие имена, без повторов', a.ext);
  ok(Array.isArray(a.empty) && a.empty.length === 0 && Array.isArray(a.none) && a.none.length === 0, 'у старого проекта и при мусоре — пустой список', a);

  console.log('— кнопка в отчёте');
  const b = await ev(() => {
    const f = P.nodes[0].files[0];
    P.extNames = [];
    P.vars = [{ name: 'score', type: 'int', value: '0' }];
    P.characters = [{ id: 'c1', name: 'Эйлин', tag: 'e', color: '#fff' }];
    f.script = ['label start:', '    if gm_level > 3:', '        e "a"', '    $ gm_bonus += 1', '    e "Уровень [gm_level]."', '    return'].join('\n');
    const R = compileProject();
    const findU = () => compileProject().items.filter(i => /нигде в проекте не задано|в тексте стоит «\[gm_level\]»/.test(i.msg));
    const items = R.items.filter(i => /нигде в проекте не задано/.test(i.msg));
    const out = { n: items.length, labels: items.map(i => i.fix && i.fix.label), interp: R.items.filter(i => /в тексте стоит «\[gm_level\]»/.test(i.msg)).length };
    items[0].fix.run();
    const R2 = compileProject();
    out.afterOne = { undef: R2.items.filter(i => /нигде в проекте не задано/.test(i.msg)).map(i => /«(\w+)»/.exec(i.msg)[1]), interp: R2.items.filter(i => /в тексте стоит «\[gm_level\]»/.test(i.msg)).length, ext: P.extNames.slice() };
    R2.items.filter(i => /нигде в проекте не задано/.test(i.msg))[0].fix.run();
    out.afterTwo = { left: findU().length, ext: P.extNames.slice() };
    out.stored = (() => { saveNow(); return (localStorage.getItem(LS_P) || '').includes('"extNames":["gm_level","gm_bonus"]'); })();
    return out;
  });
  ok(b.n === 2 && b.labels.every(l => /^Имя «\w+» задано вне проекта$/.test(l)), 'у каждого предупреждения своя кнопка «Имя «…» задано вне проекта»', b);
  ok(b.interp === 1, 'подстановка «[gm_level]» в реплике тоже жаловалась на то же имя', b);
  ok(JSON.stringify(b.afterOne.undef) === '["gm_bonus"]' && b.afterOne.interp === 0 && JSON.stringify(b.afterOne.ext) === '["gm_level"]', 'после нажатия имя больше не жалуется (в условии и в подстановке), второе осталось', b.afterOne);
  ok(b.afterTwo.left === 0 && JSON.stringify(b.afterTwo.ext) === '["gm_level","gm_bonus"]', 'после второго нажатия предупреждений нет', b.afterTwo);
  ok(b.stored, 'список записан в хранилище вместе с проектом', b);

  console.log('— список во вкладке «Переменные»');
  const c = await ev(() => {
    openRegistry('vars');
    const box = document.querySelector('.reg-ext');
    return { has: !!box, title: box && box.querySelector('b') && box.querySelector('b').textContent, chips: box ? [...box.querySelectorAll('.chip')].map(x => x.textContent) : [], hint: box && box.querySelector('.hint') && box.querySelector('.hint').textContent.length > 20 };
  });
  ok(c.has && c.title === 'Имена, заданные вне проекта' && JSON.stringify(c.chips) === '["gm_level","gm_bonus"]' && c.hint, 'блок с именами и пояснением показан', c);
  await page.click('.reg-ext .chip-x');
  await page.waitForTimeout(300);
  const d = await ev(() => ({ ext: P.extNames.slice(), chips: [...document.querySelectorAll('.reg-ext .chip')].map(x => x.textContent), left: compileProject().items.filter(i => /нигде в проекте не задано/.test(i.msg)).map(i => /«(\w+)»/.exec(i.msg)[1]) }));
  ok(JSON.stringify(d.ext) === '["gm_bonus"]' && JSON.stringify(d.chips) === '["gm_bonus"]' && JSON.stringify(d.left) === '["gm_level"]', 'крестик убирает имя из списка, и проверка снова на него жалуется', d);
  await ev(() => { document.querySelectorAll('.backdrop').forEach(x => x.remove()); if (typeof MODALS !== 'undefined') MODALS.length = 0; P.extNames = []; });

  console.log('— английский');
  const e = await ev(() => {
    setLang('en'); const f = P.nodes[0].files[0]; f.script = 'label start:\n    if gm_level > 3:\n        pass\n    return';
    const it = compileProject().items.find(i => /the name “gm_level”/.test(i.msg)); const lab = it && it.fix && it.fix.label;
    P.extNames = ['zz']; const view = regView({ tab: 'vars', q: '', main: document.createElement('div') }); const title = (view.querySelector('.reg-ext b') || {}).textContent;
    P.extNames = []; setLang('ru');
    return { lab, title };
  });
  ok(e.lab === 'The name “gm_level” is set outside the project' && e.title === 'Names set outside the project', 'по-английски', e);

  console.log('— справка и «Что нового»');
  ok(await ev(() => document.documentElement.innerHTML.includes('«Имя задано вне проекта»')), 'в справке есть абзац');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c56 = cl.find(x => x.v === '1.7.56');
  ok(c56 && /вне проекта/.test(JSON.stringify(c56)), 'в «Что нового» запись есть', c56 && c56.v);

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
