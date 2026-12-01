'use strict';
/* «Настоящие игры» и телефон, шестой пакет (1.7.68). Четыре улучшения в одном обновлении:
   1) цепочка недостижимых блоков называется одним замечанием («Проверка сюжета» и «Сборка»);
   2) таблица реплик и «Озвучка» на телефоне: текст реплики не сжимается;
   3) Ctrl+K: у слитых функций подписано окно, в котором они теперь лежат;
   4) «Сборка»: слова экранов и стилей и строки внутри блоков screen / show …: не реплики неизвестного персонажа.
   Запуск: python3 build.py && node tests/rw6.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— цепочка недостижимых блоков: одно замечание');
  const un = await ev(() => {
    setProject(emptyProject());
    const text = ['label start:', '    e "Привет."', '    jump b', 'label b:', '    e "Б."', '    return', 'label x:', '    e "Икс."', '    jump y', 'label y:', '    e "Игрек."', '    jump z', 'label z:', '    e "Зет."', '    return', 'label p:', '    e "Пэ."', '    jump q', 'label q:', '    e "Ку."', '    jump p', 'label lone:', '    e "Один."', '    return'].join('\n');
    rpiApply(rpiBuild([{ name: 'script.rpy', text }], { arrows: true }), { layout: true });
    const an = anChecks().filter(i => i.code === 'unreach').map(i => i.text);
    const cm = compileProject().items.filter(i => /недостижим от старта/.test(i.msg)).map(i => i.msg);
    return { an, cm };
  });
  const short = x => x.replace(/^Блок «(.*?)».*$/, '$1');
  ok(un.an.length === 3 && un.cm.length === 3, 'три корня: цепочка X→Y→Z, круг P↔Q и одиночный блок «Lone» — по одному замечанию на каждый (и в проверке, и в сборке)', un);
  const x = un.an.find(m => short(m) === 'X');
  ok(x && /ещё блоки.*: 2 \(«Y», «Z»\)/.test(x), 'у «X» сказано, что вместе с ним недостижимы ещё два блока и названы «Y» и «Z»', x);
  const lone = un.an.find(m => short(m) === 'Lone');
  ok(lone && !/Вместе с ним/.test(lone), 'у одиночного блока прежний короткий текст', lone);
  ok(un.cm.some(m => /Вместе с ним недостижимы ещё блоки.*: 2 /.test(m)) && un.cm.some(m => /: 1 /.test(m)), 'в отчёте «Сборка» то же: у цепочки «2», у круга «1»', un.cm);
  const en = await ev(() => { S.lang = 'en'; const r = anChecks().filter(i => i.code === 'unreach').map(i => i.text); S.lang = 'ru'; return r; });
  ok(en.some(m => /more blocks that follow only from it/.test(m)) && !en.some(m => /[А-Яа-яЁё]/.test(m.replace(/«[^»]*»/g, ''))), 'английский текст замечания есть и без русских слов', en);

  console.log('— таблица реплик на телефоне');
  await page.setViewportSize({ width: 420, height: 820 });
  await ev(() => { setProject(emptyProject()); rpiApply(rpiBuild([{ name: 'script.rpy', text: 'label start:\n    e "Ну вот и первый день в новой школе, подумала я и вздохнула."\n    return' }], { arrows: false }), {}); openReplicaTable(); });
  await page.waitForTimeout(500);
  const ph = await ev(() => { const td = document.querySelector('.rt-c-text'); const blk = document.querySelector('td.rt-c-blk'); const wrap = document.querySelector('.rt-wrap'); return { text: Math.round(td.getBoundingClientRect().width), blk: Math.round(blk.getBoundingClientRect().width), scroll: wrap.scrollWidth > wrap.clientWidth }; });
  ok(ph.text >= 225 && ph.blk <= 115 && ph.scroll, 'колонка текста не уже 225 px, «Блок» не шире 115 px, таблица прокручивается вбок', ph);
  await ev(() => { MODALS.slice().forEach(x => x.close()); });
  await page.setViewportSize({ width: 1400, height: 900 });

  console.log('— Ctrl+K: слитые функции подписаны');
  const pl = await ev(() => { const L = palCommands(); const get = id => (L.find(c => c.id === id) || {}).title || ''; return { digest: get('digest'), weight: get('weight'), recipes: get('recipes'), replicas: get('replicas'), whoami: get('whoami'), stats: get('stats'), endguide: get('endguide') }; });
  ok(/Выжимка для вычитки.*· в «Реплики и вычитка»/.test(pl.digest) && /Гайд по концовкам.*· в «Автопрогон и концовки»/.test(pl.endguide) && /Рецепты.*· в «Сниппеты и рецепты»/.test(pl.recipes), 'слитые «Выжимка», «Гайд», «Рецепты» подписаны окном, где они лежат', pl);
  ok(/· в «Реестр: Вес»/.test(pl.weight), '«Вес ресурсов» подписан вкладкой «Реестр: Вес»', pl.weight);
  ok(!/·/.test(pl.replicas) && !/·/.test(pl.stats) && !/·/.test(pl.whoami), 'у самих окон («Реплики и вычитка», «Статистика») подписи нет', pl);
  const found = await ev(() => { const L = palCommands().filter(c => c.kw.toLowerCase().includes('реплики и вычитка')).map(c => c.id).sort(); return L; });
  ok(found.includes('digest') && found.includes('replicas'), 'поиск по названию окна находит и слитые функции', found);

  console.log('— «Сборка»: слова экранов не реплики');
  const sp = await ev(() => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: ['label start:', '    scene bg room', '    show eileen happy:', '        blend "multiply"', '        xalign 0.5', '    zed "Привет."', '    idle_color "#ffffff"', '    textbutton "Меню"', '    return'].join('\n') }], { arrows: false }), {});
    return compileProject().items.filter(i => /Реплика от/.test(i.msg)).map(i => i.msg.replace(/^Реплика от «(.*?)».*$/, '$1')).sort();
  });
  ok(JSON.stringify(sp) === '["zed"]', 'неизвестным остался только настоящий «zed»; «blend» внутри «show …:», «idle_color» и «textbutton» не реплики', sp);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c68 = cl.find(x => x.v === '1.7.68');
  ok(c68 && (c68.fix || []).length === 4 && c68.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» четыре записи (русский и английский текст)', c68 && c68.fix && c68.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.68') && document.documentElement.innerHTML.includes('(с 1.7.68)')), 'в справке есть пояснения про 1.7.68');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
