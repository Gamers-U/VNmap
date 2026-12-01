'use strict';
/* «Две вкладки» (1.7.49): старая вкладка не затирает свежую работу из другой.
   Запуск: python3 build.py && node tests/tb1.js */
const path = require('path');
const fs = require('fs');
const { launch, ok, done } = require('./lib');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'vnmap.html');

async function second(ctxPage) {
  const b = await ctxPage.context().newPage();
  const errors = [];
  b.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await b.goto(URL);
  await b.waitForFunction(() => typeof P !== 'undefined' && P && Array.isArray(P.nodes), null, { timeout: 15000 });
  await b.waitForTimeout(1200);
  await b.evaluate(() => { document.querySelectorAll('.backdrop').forEach(x => x.remove()); if (typeof MODALS !== 'undefined') MODALS.length = 0; });
  return { b, errors };
}

(async () => {
  const { browser, page: A, errors, close } = await launch();
  const evA = (f, a) => A.evaluate(f, a);

  ok(await evA(() => ['tabCheck', 'tabKey', 'tabAsk', 'tabMine', 'tabTheirs', 'tabKeep'].every(n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })), 'функции модуля на месте');

  // вкладка A открыта, проект записан
  const a0 = await evA(() => { P.nodes[0].title = 'Из вкладки A'; saveNow(); return { stored: localStorage.getItem(LS_P).includes('Из вкладки A'), same: UI.lastStored === localStorage.getItem(LS_P), hold: UI.tabHold }; });
  ok(a0.stored && a0.same && !a0.hold, 'вкладка A записала проект и знает, что лежит в хранилище', a0);

  // повторная запись без правок ничего не пишет
  const a1 = await evA(() => { const orig = Storage.prototype.setItem; let n = 0; Storage.prototype.setItem = function (k) { if (k === LS_P) n++; return orig.apply(this, arguments); }; saveNow(); saveNow(); Storage.prototype.setItem = orig; return { n, state: UI.saveState }; });
  ok(a1.n === 0 && a1.state === 'saved', 'без правок saveNow ничего не пишет, подпись «Сохранено»', a1);

  console.log('— вкладка B пишет, вкладка A устарела');
  let { b: B, errors: errB } = await second(A);
  // запись из одной вкладки доходит до другой не мгновенно (передача через процесс браузера): ждём, пока вкладка A увидит то же, что лежит у B
  const LSV = () => localStorage.getItem(LS_P);
  const evB = async (f, a) => {
    const r = await B.evaluate(f, a);
    const s = await B.evaluate(LSV);
    await A.waitForFunction(x => localStorage.getItem(LS_P) === x, s, { timeout: 8000, polling: 50 }).catch(() => {});
    return r;
  };
  // вкладка B открывается заново, как будто пользователь открыл проект в новой вкладке: она читает то, что лежит сейчас
  const reopenB = async () => {
    const s = await A.evaluate(LSV);
    await B.close();
    const r = await second(A);
    await r.b.waitForFunction(x => localStorage.getItem(LS_P) === x, s, { timeout: 8000, polling: 50 }).catch(() => {});
    B = r.b; errB.push(...r.errors);
  };
  const b0 = await evB(() => { P.nodes[0].title = 'Из вкладки B'; saveNow(); return { title: P.nodes[0].title, stored: localStorage.getItem(LS_P).includes('Из вкладки B') }; });
  ok(b0.stored, 'вкладка B записала свою версию', b0);

  const a2 = await evA(() => {
    const before = localStorage.getItem(LS_P);
    saveNow();
    const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e);
    document.dispatchEvent(new Event('visibilitychange'));
    return { kept: localStorage.getItem(LS_P) === before, hasB: before.includes('Из вкладки B'), hold: UI.tabHold, modal: !!document.querySelector('.tab-m'), prevented: e.defaultPrevented, state: UI.saveState, still: P.nodes[0].title };
  });
  ok(a2.kept && a2.hasB, 'старая вкладка без правок не затёрла чужую работу при saveNow, закрытии и уходе из окна', a2);
  ok(!a2.hold && !a2.modal && !a2.prevented, 'при этом ни окна, ни запроса «уйти со страницы?»', a2);
  ok(a2.state === 'saved', 'подпись «Сохранено»', a2);

  console.log('— правки с обеих сторон');
  const a3 = await evA(() => {
    P.nodes[0].title = 'Правка A'; saveNow();
    const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e);
    const el = document.getElementById('save-badge');
    return { hold: UI.tabHold, why: UI.saveWhy, state: UI.saveState, stored: localStorage.getItem(LS_P).includes('Из вкладки B') && !localStorage.getItem(LS_P).includes('Правка A'), modal: !!document.querySelector('.tab-m'), prevented: e.defaultPrevented, tip: el.getAttribute('data-tip'), label: el.textContent, pal: palCommands().some(c => /Другая вкладка/.test(c.title)) };
  });
  ok(a3.hold && a3.why === 'tab' && a3.state === 'error' && a3.stored, 'конфликт: запись остановлена, чужая версия цела', a3);
  ok(a3.modal, 'открылось окно выбора версии', a3);
  ok(/Проект изменили в другой вкладке/.test(a3.tip) && /Ctrl\+S/.test(a3.tip) && a3.label === 'Не сохранено', 'подпись «Не сохранено» объясняет причину', a3);
  ok(a3.prevented, 'при закрытии вкладки браузер спросит, уходить ли со страницы', a3);
  ok(a3.pal, 'в Ctrl+K есть команда «Другая вкладка»', a3);

  // пока выбор не сделан, ничего не пишется, даже после ещё одной правки
  const a4 = await evA(() => { P.nodes[0].title = 'Правка A 2'; saveNow(); return { stored: localStorage.getItem(LS_P).includes('Из вкладки B'), modals: document.querySelectorAll('.tab-m').length }; });
  ok(a4.stored && a4.modals === 1, 'пока не выбрали версию, запись стоит, окно одно', a4);
  const txt = await evA(() => document.getElementById('tab-lead').textContent);
  ok(/Настройки → Копии/.test(txt), 'окно называет место, где лежит проигравшая версия', txt);

  console.log('— «Записать мою версию»');
  await A.click('#tab-mine');
  await A.waitForTimeout(700);
  const m1 = await evA(async () => {
    const metas = await snList(P.uid); const tabs = metas.filter(x => x.why === 'tab');
    let json = null; if (tabs[0]) json = await snGet(tabs[0].id);
    return { hold: UI.tabHold, stored: localStorage.getItem(LS_P).includes('Правка A 2'), n: tabs.length, kind: tabs[0] && tabs[0].kind, hasB: !!json && json.includes('Из вкладки B'), modal: !!document.querySelector('.tab-m'), state: UI.saveState };
  });
  ok(!m1.hold && m1.stored && m1.state === 'saved' && !m1.modal, 'моя версия записана, окно закрыто', m1);
  ok(m1.n === 1 && m1.kind === 'safe' && m1.hasB, 'версия из другой вкладки лежит в «Копиях»', m1);

  console.log('— «Открыть версию из другой вкладки»');
  await reopenB();
  await evB(() => { P.nodes[0].title = 'Из вкладки B 2'; saveNow(); });
  await evA(() => { P.nodes[0].title = 'Правка A 3'; saveNow(); });
  await A.waitForSelector('#tab-theirs', { timeout: 4000 });
  await A.click('#tab-theirs');
  await A.waitForTimeout(900);
  const t1 = await evA(async () => {
    const metas = await snList(P.uid);
    let mine = false; for (const m of metas) { const j = await snGet(m.id); if (j && j.includes('Правка A 3')) mine = true; }
    return { hold: UI.tabHold, title: P.nodes[0].title, stored: localStorage.getItem(LS_P).includes('Из вкладки B 2'), mine, modal: !!document.querySelector('.tab-m'), state: UI.saveState, toast: [...document.querySelectorAll('.toast')].map(x => x.textContent).join('|') };
  });
  ok(!t1.hold && t1.title === 'Из вкладки B 2' && t1.stored && !t1.modal, 'открыта версия из другой вкладки, хранилище не тронуто', t1);
  ok(t1.mine, 'правки из этой вкладки сохранены в «Копиях»', t1);
  ok(/Открыта версия из другой вкладки/.test(t1.toast), 'сообщение о том, что произошло', t1.toast);
  // после выбора вкладка снова работает как обычно
  const t2 = await evA(() => { P.nodes[0].title = 'Дальше пишу из A'; saveNow(); return { stored: localStorage.getItem(LS_P).includes('Дальше пишу из A'), hold: UI.tabHold }; });
  ok(t2.stored && !t2.hold, 'после выбора вкладка снова пишет', t2);

  console.log('— копию своей версии сделать некуда');
  await reopenB();
  await evB(() => { P.nodes[0].title = 'B для отказа'; saveNow(); });
  await evA(() => { window.__snDb = snDb; window.__rsKeep = rsKeep; window.snDb = () => Promise.resolve(null); window.rsKeep = () => false; P.nodes[0].title = 'A для отказа'; saveNow(); });
  await A.waitForSelector('#tab-theirs', { timeout: 4000 });
  await A.click('#tab-theirs'); await A.waitForTimeout(600);
  const f1 = await evA(() => ({ hold: UI.tabHold, title: P.nodes[0].title, modal: !!document.querySelector('.tab-m'), stored: localStorage.getItem(LS_P).includes('B для отказа'), toast: [...document.querySelectorAll('.toast')].map(x => x.textContent).join('|') }));
  ok(f1.hold && f1.title === 'A для отказа' && f1.modal && f1.stored && /версия из другой вкладки не открыта/.test(f1.toast), 'копии сделать некуда: чужая версия не открывается, ваши правки на месте', f1);
  await evA(() => { window.rsKeep = window.__rsKeep; });                     // IndexedDB по-прежнему недоступен, но отдельная запись возможна
  await A.click('#tab-theirs'); await A.waitForTimeout(600);
  const f2 = await evA(() => ({ hold: UI.tabHold, title: P.nodes[0].title, copy: (localStorage.getItem(LS_BAD) || '').includes('A для отказа'), why: (rsMeta() || {}).why, modal: !!document.querySelector('.tab-m') }));
  ok(!f2.hold && f2.title === 'B для отказа' && f2.copy && f2.why === 'tab' && !f2.modal, 'запасной путь: ваша версия лежит отдельной записью, открыта чужая', f2);
  await evA(() => { window.snDb = window.__snDb; localStorage.removeItem(LS_BAD); localStorage.removeItem(LS_BADM); });

  console.log('— положение карты не считается расхождением');
  await reopenB();
  await evB(() => { P.view = Object.assign({}, P.view, { x: (P.view && P.view.x || 0) + 123 }); saveNow(); });
  const v1 = await evA(() => { const before = localStorage.getItem(LS_P); P.nodes[0].title = 'Правка после сдвига'; saveNow(); return { hold: UI.tabHold, stored: localStorage.getItem(LS_P).includes('Правка после сдвига'), changed: localStorage.getItem(LS_P) !== before }; });
  ok(!v1.hold && v1.stored && v1.changed, 'в другой вкладке сдвинули только карту: здесь запись идёт без вопросов', v1);

  console.log('— пустое хранилище');
  const e1 = await evA(() => { localStorage.removeItem(LS_P); P.nodes[0].title = 'После очистки'; saveNow(); return { hold: UI.tabHold, stored: (localStorage.getItem(LS_P) || '').includes('После очистки') }; });
  ok(!e1.hold && e1.stored, 'хранилище очистили: свою работу возвращаем без вопросов', e1);

  console.log('— английский, справка, «Что нового»');
  await reopenB();
  await evB(() => { P.nodes[0].title = 'B again'; saveNow(); });
  const en = await evA(() => {
    setLang('en'); P.nodes[0].title = 'A again'; saveNow();
    const lead = (document.getElementById('tab-lead') || {}).textContent || '';
    const btn = ['tab-mine', 'tab-theirs', 'tab-later'].map(i => (document.getElementById(i) || {}).textContent || '').join('|');
    const head = (document.querySelector('.tab-m .m-head, .tab-m h2, .tab-m .mh') || {}).textContent || '';
    const tip = document.getElementById('save-badge').getAttribute('data-tip');
    const pal = palCommands().find(c => /another tab/i.test(c.title));
    const r = { lead, btn, head, tip, pal: !!pal };
    document.querySelectorAll('.backdrop').forEach(x => x.remove());
    setLang('ru');
    return r;
  });
  ok(en.lead && !/[А-Яа-я]/.test(en.lead + en.btn + en.tip) && /Save my version/.test(en.btn) && /Open the version from the other tab/.test(en.btn), 'по-английски без русских слов', en);
  ok(en.pal, 'команда в Ctrl+K по-английски', en);

  const hp = await evA(() => { const s = (typeof HELP_TOOLS !== 'undefined' ? JSON.stringify(HELP_TOOLS) : '') + document.documentElement.innerHTML.length; return { src: /Две вкладки \(1\.7\.49\)/.test(document.documentElement.innerHTML) }; });
  ok(hp.src, 'в справке есть абзац «Две вкладки (1.7.49)»', hp);
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c49 = cl.find(x => x.v === '1.7.49');
  ok(c49 && /вкладк/.test(JSON.stringify(c49)), 'в «Что нового» запись есть', c49 && c49.v);

  await B.close();
  done([...errors, ...errB]);
})().catch(e => { console.error(e); process.exit(2); });
