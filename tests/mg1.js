'use strict';
/* Слияние смежных функций (1.7.65): функции со слишком схожей логикой и применением больше не стоят в «Инструментах» отдельными кнопками.
   1) «Сниппеты» и «Рецепты Ren'Py» — одно окно с двумя вкладками (общий узел окна с вкладками, tabwin.js);
   2) «Вес ресурсов» — вкладка «Вес» в «Реестре» рядом со «Сводкой»;
   3) «Запись озвучки» и «Актуальность озвучки» открываются из окна «Озвучка» (бывший «Лист для озвучки»), а не отдельными пунктами;
   4) «Кто что сделал» открывается из «Статистики».
   Старые функции не пропали: их по-прежнему находит Ctrl+K, уроки и закреплённые кнопки (они переезжают на новое место).
   Запуск: python3 build.py && node tests/mg1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— меню «Инструменты» и прежние функции');
  const m1 = await ev(() => {
    const listed = TOOL_ITEMS.filter(x => x.menu !== false && uiShow(x.id)).map(x => x.id);
    const old = ['recipes', 'weight', 'voicerec', 'voicefresh', 'whodid'];
    return {
      gone: old.filter(id => listed.includes(id)),
      kept: ['snippets', 'voicesheet', 'stats', 'team'].filter(id => !listed.includes(id)),
      exist: old.every(id => TOOL_ITEMS.some(x => x.id === id && typeof x.run === 'function')),
      alias: JSON.stringify(Object.entries(TOOL_ALIAS).filter(([k]) => old.includes(k) || k === 'whoami').sort()),      // слияния 1.7.66 проверяет mg2
      strip: UI_STRIP.flatMap(g => g.items).filter(id => old.includes(id)),
      aliasOk: Object.values(TOOL_ALIAS).every(id => TOOL_ITEMS.some(x => x.id === id)),
    };
  });
  ok(m1.gone.length === 0 && m1.kept.length === 0, 'в меню нет пяти слитых пунктов, а «Сниппеты», «Озвучка», «Статистика», «Команда» на месте', m1);
  ok(m1.exist && m1.strip.length === 0, 'старые пункты остаются в реестре функций (для Ctrl+K и уроков), но не в разделах панели', m1);
  ok(m1.alias === JSON.stringify([['recipes', 'snippets'], ['voicefresh', 'voicesheet'], ['voicerec', 'voicesheet'], ['weight', 'resources'], ['whoami', 'team'], ['whodid', 'stats']]) && m1.aliasOk, 'у каждой слитой функции указано, куда она слита, и такая функция есть в реестре функций', m1.alias);

  console.log('— закреплённые кнопки переезжают');
  const pin = await ev(() => {
    const c = barCfg(); const before = c.pins; c.pins = ['recipes', 'weight', 'snippets', 'voicefresh', 'voicerec'];
    const r = barPins(); c.pins = before; return r;
  });
  ok(JSON.stringify(pin) === '["snippets","voicesheet"]', 'закреплённые «Рецепты», «Актуальность» и «Запись озвучки» становятся «Сниппеты» и «Озвучка» без повторов; «Вес» уходит в «Реестр» (он и так на верхней панели), отдельной кнопки не оставляет', pin);

  console.log('— «Сниппеты и рецепты»: одно окно, две вкладки');
  await ev(() => openSnippets());
  await page.waitForTimeout(200);
  const w1 = await ev(() => ({
    wins: document.querySelectorAll('.modal.tw-m').length, title: document.querySelector('.modal.tw-m .m-title').textContent,
    tabs: [...document.querySelectorAll('.tw-tabs button')].map(b => b.dataset.tab + (b.classList.contains('on') ? '*' : '')),
    sp: !!document.querySelector('.tw-inner.sp-m #sp-new'), rc: !!document.querySelector('.rc-card'), heads: document.querySelectorAll('.modal.tw-m .m-head').length,
  }));
  ok(w1.wins === 1 && JSON.stringify(w1.tabs) === '["snips*","recipes"]' && w1.sp && !w1.rc, 'открывается вкладка «Мои сниппеты», вкладка «Рецепты» не построена', w1);
  ok(w1.heads === 1 && /Сниппеты и рецепты/.test(w1.title), 'у окна одна шапка с общим названием', w1);
  await page.fill('#sp-q', 'abc');
  await page.click('.tw-tabs button[data-tab="recipes"]');
  const w2 = await ev(() => ({ cards: document.querySelectorAll('.rc-card').length, on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab), sp: !!document.querySelector('#sp-q') }));
  ok(w2.cards === 4 && JSON.stringify(w2.on) === '["recipes"]' && !w2.sp, 'вкладка «Рецепты» показывает четыре готовых рецепта', w2);
  await page.click('.rc-add[data-id="stats"]');
  await page.waitForTimeout(200);
  const w3 = await ev(() => ({ btn: !!document.querySelector('.rc-open:not([hidden])'), n: P.snips ? P.snips.length : (typeof spList === 'function' ? spList().length : -1) }));
  ok(w3.btn && w3.n > 0, 'рецепт добавил сниппеты, появилась кнопка «Открыть сниппеты»', w3);
  await page.click('.rc-open:not([hidden])');
  const w4 = await ev(() => ({ wins: document.querySelectorAll('.modal.tw-m').length, on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab), q: document.querySelector('#sp-q').value, rows: document.querySelectorAll('.sp-list .sn-row, .sp-list .sp-row').length }));
  ok(w4.wins === 1 && JSON.stringify(w4.on) === '["snips"]' && w4.q === 'abc', 'кнопка «Открыть сниппеты» переключает вкладку, не закрывая окно; поиск, набранный до переключения, на месте', w4);
  await ev(() => { MODALS.slice().forEach(x => x.close()); });
  await page.waitForTimeout(250);
  ok((await ev(() => SPW)) === null && (await ev(() => MODALS.length)) === 0, 'закрытие окна сбрасывает связь со вкладкой сниппетов (SPW) и ничего не оставляет');

  await ev(() => TOOL_ITEMS.find(x => x.id === 'recipes').run());
  await page.waitForTimeout(200);
  const w5 = await ev(() => ({ on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab), wins: document.querySelectorAll('.modal.tw-m').length }));
  ok(JSON.stringify(w5.on) === '["recipes"]' && w5.wins === 1, 'прежний пункт «Рецепты» (Ctrl+K, урок) открывает то же окно на вкладке рецептов', w5);
  await ev(() => { MODALS.slice().forEach(x => x.close()); });
  await page.waitForTimeout(250);

  console.log('— «Вес» — вкладка реестра');
  const wt = await ev(() => {
    P.assets.push({ id: 'a_big', kind: 'bg', name: 'huge', path: 'images/huge.png', expr: [], files: { '': { size: 9 * 1048576, name: 'huge.png' } } });
    DATA_VER++;
    openWeight();
    return {
      tab: REG.tab, side: [...document.querySelectorAll('.reg-m .fitem .fn')].map(x => x.textContent).slice(0, 3),
      view: !!document.querySelector('.reg-m .wt-view .wt-body'), verdict: !!document.querySelector('#wt-verdict'), rows: document.querySelectorAll('.wt-row').length,
      count: regCount('weight'), warn: !!document.querySelector('.reg-m .fitem.on .count.warn'),
      windows: document.querySelectorAll('.wt-m').length,
    };
  });
  ok(wt.tab === 'weight' && JSON.stringify(wt.side) === '["Сводка","Вес","Персонажи"]' && wt.view && wt.verdict && wt.rows === 1, 'openWeight() открывает «Реестр» на вкладке «Вес» после «Сводки»: плитки, вывод и строка тяжёлого файла', wt);
  ok(wt.count === 1 && wt.warn && wt.windows === 0, 'у вкладки число тяжёлых файлов (1) с предупредительным цветом, отдельного окна нет', wt);
  await page.click('.wt-row .btn');
  const wt2 = await ev(() => ({ tab: REG.tab, q: REG.q, wins: document.querySelectorAll('.reg-m').length }));
  ok(wt2.tab === 'bg' && wt2.q === 'huge' && wt2.wins === 1, 'кнопка у файла ведёт на вкладку «Фоны» с поиском по имени, окно не закрывается', wt2);
  await ev(() => { MODALS.slice().forEach(x => x.close()); P.assets = P.assets.filter(a => a.id !== 'a_big'); });
  await page.waitForTimeout(250);

  console.log('— «Озвучка» и «Статистика»');
  await ev(() => { TOOL_ITEMS.find(x => x.id === 'voicesheet').run(); });
  await page.waitForTimeout(300);
  const vc = await ev(() => ({ title: (document.querySelector('.vc-m .m-title') || {}).textContent, fresh: !!document.querySelector('#vc-fbtn'), rec: !!document.querySelector('#vc-rec'), name: t('vc.btn') }));
  ok(vc.title === 'Озвучка' && vc.fresh && vc.rec && vc.name === 'Озвучка…', 'окно называется «Озвучка», из него открываются «Актуальность» и «Запись»', vc);
  await ev(() => { MODALS.slice().forEach(x => x.close()); });
  const sh = await ev(() => { setProject(emptyProject()); openStatsHub(); const b = !!document.querySelector('.sh-card[data-sh="proj"]'); return { proj: b, team: !!document.querySelector('.sh-card[data-sh="team"]'), who: typeof uiShow === 'function' && uiShow('whodid') }; });
  ok(sh.proj && sh.who, '«Статистика» остаётся единой точкой входа (карточка проекта на месте, «Кто что сделал» разрешён)', sh);
  await ev(() => { MODALS.slice().forEach(x => x.close()); });

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c65 = cl.find(x => x.v === '1.7.65');
  ok(c65 && (c65.fix || []).length === 4 && c65.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» четыре записи (русский и английский текст)', c65 && c65.fix && c65.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('с 1.7.65')), 'в справке есть пояснение про 1.7.65');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
