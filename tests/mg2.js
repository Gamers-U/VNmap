'use strict';
/* Слияние смежных функций, второй пакет (1.7.66): три пары функций с одной работой стали окнами с вкладками.
   1) «Таблица реплик» + «Выжимка для вычитки» = «Реплики и вычитка»;
   2) «Автопрогон» + «Гайд по концовкам» = «Автопрогон и концовки» (гайд берёт тот же ход игры);
   3) «Импорт из Google Docs и Word» + «Импорт сценария из .rpy» = «Импорт сценария»;
   4) «Сборка»: блок, на который ведёт только Start("метка") в экране, не «недостижим».
   Старые функции не пропали: их по-прежнему находят Ctrl+K, уроки, меню «Экспорт» и кнопки редактора (они открывают нужную вкладку).
   Запуск: python3 build.py && node tests/mg2.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);
  const closeAll = async () => { await ev(() => { MODALS.slice().forEach(x => x.close()); }); await page.waitForTimeout(250); };

  console.log('— меню «Инструменты» и прежние функции');
  const m1 = await ev(() => {
    const listed = TOOL_ITEMS.filter(x => x.menu !== false && uiShow(x.id)).map(x => x.id);
    const old = ['digest', 'endguide', 'rpyimport'];
    return {
      gone: old.filter(id => listed.includes(id)),
      kept: ['replicas', 'autorun', 'docimport'].filter(id => !listed.includes(id)),
      exist: old.every(id => TOOL_ITEMS.some(x => x.id === id && typeof x.run === 'function')),
      alias: JSON.stringify(Object.entries(TOOL_ALIAS).filter(([k]) => old.includes(k)).sort()),
      strip: UI_STRIP.flatMap(g => g.items).filter(id => old.includes(id)),
      chain: Object.entries(TOOL_ALIAS).filter(([k, v]) => TOOL_ALIAS[v] || !TOOL_ITEMS.some(x => x.id === v)).map(x => x.join('>')),
      simple: ['replicas'].map(id => (UI_LVL[id] || []).includes('s')),
    };
  });
  ok(m1.gone.length === 0 && m1.kept.length === 0, 'в меню нет слитых «Выжимки», «Гайда по концовкам», «Импорта из .rpy», а «Реплики и вычитка», «Автопрогон и концовки», «Импорт сценария» на месте', m1);
  ok(m1.exist && m1.strip.length === 0, 'старые пункты остаются в реестре функций (для Ctrl+K и уроков), но не в разделах панели', m1);
  ok(m1.alias === JSON.stringify([['digest', 'replicas'], ['endguide', 'autorun'], ['rpyimport', 'docimport']]) && m1.chain.length === 0, 'у каждой слитой функции записано, куда она слита; цепочек и пропавших целей нет', [m1.alias, m1.chain]);
  ok(m1.simple[0] === true, 'окно «Реплики и вычитка» есть и в простом режиме (там раньше была выжимка)', m1.simple);

  console.log('— закреплённые кнопки переезжают');
  const pin = await ev(() => {
    const c = barCfg(); const before = c.pins; c.pins = ['digest', 'replicas', 'endguide', 'rpyimport', 'docimport'];
    const r = barPins(); c.pins = before; return r;
  });
  ok(JSON.stringify(pin) === '["replicas","autorun","docimport"]', 'закреплённые «Выжимка», «Гайд», «Импорт из .rpy» становятся «Репликами», «Автопрогоном», «Импортом» без повторов', pin);

  console.log('— «Реплики и вычитка»');
  await ev(() => openReplicaTable());
  await page.waitForTimeout(300);
  const a1 = await ev(() => ({
    wins: document.querySelectorAll('.modal.tw-m').length, wide: !!document.querySelector('.modal.tw-m.tw-wide'), title: document.querySelector('.modal.tw-m .m-title').textContent,
    tabs: [...document.querySelectorAll('.tw-tabs button')].map(b => b.dataset.tab + (b.classList.contains('on') ? '*' : '')), heads: document.querySelectorAll('.modal.tw-m .m-head').length,
    table: !!document.querySelector('.tw-inner .rt'), dg: !!document.querySelector('.dg-frame'),
  }));
  ok(a1.wins === 1 && a1.wide && JSON.stringify(a1.tabs) === '["table*","digest"]' && a1.table && !a1.dg, 'открывается вкладка «Таблица реплик», выжимка не построена', a1);
  ok(a1.heads === 1 && /Реплики и вычитка/.test(a1.title), 'у окна одна шапка с общим названием', a1);
  await page.fill('.tw-inner .rt-bar input', 'абв');
  await page.click('.tw-tabs button[data-tab="digest"]');
  await page.waitForTimeout(300);
  const a2 = await ev(() => ({ on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab), dg: !!document.querySelector('.dg-frame'), ctl: !!document.querySelector('.dg-ctl'), tableShown: !!document.querySelector('.rt-bar'), inner: document.querySelector('.tw-inner').getBoundingClientRect().height, host: document.querySelector('.modal.tw-m').getBoundingClientRect().height }));
  ok(JSON.stringify(a2.on) === '["digest"]' && a2.dg && a2.ctl && !a2.tableShown, 'вкладка «Выжимка для вычитки» показывает настройки и предпросмотр', a2);
  ok(a2.inner > 300 && a2.inner <= a2.host, 'вкладка занимает окно, а не вылезает за него', a2);
  await page.click('.tw-tabs button[data-tab="table"]');
  const a3 = await ev(() => ({ q: document.querySelector('.rt-bar input').value }));
  ok(a3.q === 'абв', 'поиск, набранный в таблице до переключения, на месте', a3);
  await closeAll();
  await ev(() => TOOL_ITEMS.find(x => x.id === 'digest').run());
  await page.waitForTimeout(300);
  const a4 = await ev(() => ({ on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab), wins: document.querySelectorAll('.modal.tw-m').length }));
  ok(JSON.stringify(a4.on) === '["digest"]' && a4.wins === 1, 'прежний пункт «Выжимка для вычитки» (Ctrl+K, меню «Экспорт») открывает то же окно на вкладке выжимки', a4);
  await closeAll();
  ok((await ev(() => MODALS.length)) === 0, 'закрытие окна ничего не оставляет');

  console.log('— «Автопрогон и концовки»');
  await ev(() => openAutorun());
  await page.waitForTimeout(300);
  const b1 = await ev(() => ({
    wins: document.querySelectorAll('.modal.tw-m').length, title: document.querySelector('.modal.tw-m .m-title').textContent,
    tabs: [...document.querySelectorAll('.tw-tabs button')].map(b => b.dataset.tab + (b.classList.contains('on') ? '*' : '')), go: !!document.querySelector('#ar-go'), eg: !!document.querySelector('#eg-go'),
    heads: document.querySelectorAll('.modal.tw-m .m-head').length,
  }));
  ok(b1.wins === 1 && JSON.stringify(b1.tabs) === '["time*","guide"]' && b1.go && !b1.eg && b1.heads === 1 && /Автопрогон и концовки/.test(b1.title), 'открывается вкладка «Время до блоков», гайд не построен, шапка одна', b1);
  await page.click('.tw-tabs button[data-tab="guide"]');
  await page.waitForTimeout(200);
  await page.click('#eg-go');
  await page.waitForSelector('.eg-card, .eg-lost, .empty', { timeout: 20000 });
  const b2 = await ev(() => ({ cards: document.querySelectorAll('.eg-card').length, on: [...document.querySelectorAll('.tw-tabs button.on')].map(x => x.dataset.tab) }));
  ok(b2.cards > 0 && JSON.stringify(b2.on) === '["guide"]', 'гайд по концовкам составляется внутри окна: у каждой концовки своя карточка', b2);
  await page.click('.tw-tabs button[data-tab="time"]');
  await page.click('.tw-tabs button[data-tab="guide"]');
  const b3 = await ev(() => document.querySelectorAll('.eg-card').length);
  ok(b3 === b2.cards, 'при возврате на вкладку составленный гайд остаётся', b3);
  await closeAll();
  await ev(() => TOOL_ITEMS.find(x => x.id === 'endguide').run());
  await page.waitForTimeout(300);
  const b4 = await ev(() => ({ on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab), wins: document.querySelectorAll('.modal.tw-m').length }));
  ok(JSON.stringify(b4.on) === '["guide"]' && b4.wins === 1, 'прежний пункт «Гайд по концовкам» открывает то же окно на вкладке гайда', b4);
  await closeAll();

  console.log('— «Импорт сценария»');
  await ev(() => openRpyImport());
  await page.waitForTimeout(300);
  const c1 = await ev(() => ({
    wins: document.querySelectorAll('.modal.tw-m').length, imp: !!document.querySelector('.modal.tw-m.tw-imp'), title: document.querySelector('.modal.tw-m .m-title').textContent,
    tabs: [...document.querySelectorAll('.tw-tabs button')].map(b => b.dataset.tab + (b.classList.contains('on') ? '*' : '')), pick: !!document.querySelector('#ri-pick'), di: !!document.querySelector('#di-ta'),
    heads: document.querySelectorAll('.modal.tw-m .m-head').length, tag: MODALS[MODALS.length - 1].tag,
  }));
  ok(c1.wins === 1 && c1.imp && JSON.stringify(c1.tabs) === '["doc","rpy*"]' && c1.pick && !c1.di && c1.heads === 1 && /Импорт сценария/.test(c1.title) && c1.tag === 'import', 'открывается вкладка «Из Ren\'Py (.rpy)», вкладка «Из Google Docs и Word» не построена', c1);
  const c2 = await ev(async () => {
    const m = MODALS[MODALS.length - 1]; await new Promise(r => setTimeout(r, 600));
    m.el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); m.el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    return { closed: m.closed };
  });
  ok(c2.closed === false, 'щелчок вне окна его не закрывает (недоделанный импорт не пропадёт)', c2);
  await page.click('.tw-tabs button[data-tab="doc"]');
  await page.waitForTimeout(200);
  const c3 = await ev(() => ({ di: !!document.querySelector('#di-ta'), go: !!document.querySelector('#di-go'), on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab), inner: document.querySelector('.tw-inner').getBoundingClientRect().height, host: document.querySelector('.modal.tw-m').getBoundingClientRect().height }));
  ok(c3.di && c3.go && JSON.stringify(c3.on) === '["doc"]' && c3.inner > 300 && c3.inner <= c3.host, 'вкладка «Из Google Docs и Word» на месте и помещается в окно', c3);
  await closeAll();
  await ev(() => openDocImport({ text: 'Глава 1\nПривет, мир.\n\nГлава 2\nПока.' }));
  await page.waitForTimeout(500);
  const c4 = await ev(() => ({ on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab), rows: document.querySelectorAll('.di-tbl tr, .di-tbl .di-row').length, ta: (document.querySelector('#di-ta') || {}).value }));
  ok(JSON.stringify(c4.on) === '["doc"]' && c4.rows > 0, 'кнопка «Импорт» в редакторе (openDocImport с текстом) открывает вкладку документов, текст разобран на главы', c4);
  await ev(() => openRpyImport());
  await page.waitForTimeout(300);
  const c5 = await ev(() => ({ wins: document.querySelectorAll('.modal.tw-m').length, on: [...document.querySelectorAll('.tw-tabs button.on')].map(b => b.dataset.tab) }));
  ok(c5.wins === 1 && JSON.stringify(c5.on) === '["rpy"]', 'повторное открытие не плодит окон: прежнее заменяется', c5);
  await closeAll();
  const c6 = await ev(() => {
    setProject(emptyProject());
    const plan = rpiBuild([{ name: 'script.rpy', text: 'label start:\n    e "Привет."\n    jump second\nlabel second:\n    e "Дальше."\n    return' }], { arrows: true });
    rpiApply(plan, {});
    return { nodes: P.nodes.map(n => n.title).sort(), start: P.nodes.some(n => /start|Начало/i.test(n.title)) };
  });
  ok(c6.nodes.length >= 2, 'сам импорт из .rpy работает так же, как раньше (две метки: два блока)', c6);

  console.log('— Start("метка") ведёт к блоку');
  const s1 = await ev(() => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: ['label start:', '    e "Привет."', '    return', 'label debug_start:', '    e "Отладка."', '    return', 'label orphan:', '    e "Никто не ведёт."', '    return'].join('\n') }], { arrows: false }), {});
    P.code = [{ id: 'cc1', name: 'screens', on: true, text: 'screen main_menu():\n    textbutton "Отладка" action Start("debug_start")\n' }];
    return compileProject().items.filter(i => /недостижим от старта/.test(i.msg)).map(i => i.msg.replace(/^Блок «(.*?)».*$/, '$1'));
  });
  ok(JSON.stringify(s1) === '["Orphan"]', 'блок «debug_start» (ведёт только Start("debug_start") в экране) не «недостижим», блок без ссылок остаётся предупреждением', s1);

  console.log('— уроки слитых функций называют новое место');
  const ls = await ev(() => {
    const host = { recipes: ['Сниппеты и рецепты', 'Snippets and recipes'], weight: ['Вес', 'Weight'], voicerec: ['Озвучка', 'Voice-over'], voicefresh: ['Озвучка', 'Voice-over'], whodid: ['Статистика', 'Statistics'], digest: ['Реплики и вычитка', 'Lines and proofreading'], endguide: ['Автопрогон и концовки', 'Auto-run and endings'], rpyimport: ['Импорт сценария', 'Import a script'] };
    const out = {};
    for (const [id, [ru, en]] of Object.entries(host)) {
      const l = TOUR_LESSONS.find(x => x.tool === id);
      out[id] = !!l && Array.isArray(l.where) && l.where[0].includes(ru) && l.where[1].includes(en) && tlLocate(l).text.includes(ru);
    }
    return out;
  });
  ok(Object.values(ls).every(Boolean) && Object.keys(ls).length === 8, 'у уроков всех восьми слитых функций (1.7.65 и 1.7.66) в «Где» стоит новое место, а не пункт «Инструментов», которого больше нет', ls);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c66 = cl.find(x => x.v === '1.7.66');
  ok(c66 && (c66.fix || []).length === 5 && c66.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» пять записей (русский и английский текст)', c66 && c66.fix && c66.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('с 1.7.66')), 'в справке есть пояснение про 1.7.66');
  const hp = await ev(() => ['«Реплики и вычитка…»', 'Вкладка «Выжимка для вычитки»', 'Автопрогон («Инструменты → Автопрогон и концовки»', 'Гайд по концовкам (1.6.7): вторая вкладка', 'Импорт сценария из .rpy («Инструменты → Импорт сценария»', 'Импорт из Google Docs и Word (вкладка окна'].map(p => HELP.ru.some(s => s.items.some(x => x.includes(p)))));
  ok(hp.every(Boolean), 'абзацы справки про все шесть слитых функций обновлены', hp);

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
