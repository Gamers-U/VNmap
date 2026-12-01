'use strict';
/* «Чем вы пользуетесь» (1.7.42): счётчик нажатий и экран с итогом. Запуск: python3 build.py && node tests/us1.js
   Проверяет: считаются функции (все входы одним ключом), кнопки панели, пункты меню и команды Ctrl+K; закреплённая кнопка не считается дважды;
   выключатель и сброс; записывается отложенно и не теряет чужое (два окна); хранилище не растёт без предела; данные не попадают в проект,
   настройки и диагностику; экран, подсказки «часто, а на панели нет» и «закреплено, но не нужно», кнопки «Закрепить», «Открыть», «Скопировать», «Сбросить». */
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = f => page.evaluate(f);
  const KEY = 'vnmap.usage.v1';
  const lsUse = () => ev(() => { try { return JSON.parse(localStorage.getItem('vnmap.usage.v1') || 'null'); } catch (e) { return 'bad'; } });

  console.log('— подготовка: своя функция, чистое хранилище');
  await ev(() => {
    localStorage.removeItem('vnmap.usage.v1'); useReset();
    window.__ran = 0;
    TOOL_ITEMS.push({ id: 'zz1', group: 'story', ic: 'wand', key: 'use.title', run: () => { window.__ran++; } });
    TOOL_ITEMS.push({ id: 'zz2', group: 'story', ic: 'wand', key: 'use.set', run: () => { window.__ran++; } });
    S.useOff = false; saveSettings();
  });
  ok(await ev(() => useOn() === true), 'счёт включён по умолчанию');
  ok(await ev(() => typeof useTick === 'function' && typeof toolRun === 'function' && typeof openUsage === 'function' && typeof useText === 'function'), 'функции модуля на месте');

  console.log('— функция из «Инструментов»: один ключ для всех входов');
  await ev(() => { const it = TOOL_ITEMS.find(x => x.id === 'zz1'); toolRun(it, null); toolRun(it, null); });
  ok(await ev(() => window.__ran === 2), 'toolRun запускает функцию');
  await ev(() => useFlush());
  let u = await lsUse();
  ok(u && u.d['tool:zz1'] && u.d['tool:zz1'].n === 2 && u.d['tool:zz1'].k === 'tool', 'в хранилище tool:zz1 = 2', u && u.d);
  ok(u && u.since > 0, 'записано, с какого времени считается');
  // из меню (как пункт «Инструментов»)
  await ev(() => { const it = TOOL_ITEMS.find(x => x.id === 'zz1'); const a = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'zz-anchor', textContent: 'a' })); menuAt(a, [toolEntry(it, a)]); });
  await page.click('.menu .mi');
  await page.waitForTimeout(150);
  ok(await ev(() => window.__ran === 3), 'пункт меню запускает функцию');
  await ev(() => useFlush()); u = await lsUse();
  ok(u.d['tool:zz1'].n === 3, 'пункт меню прибавляет к тому же ключу tool:zz1', u.d['tool:zz1']);
  ok(!Object.keys(u.d).some(k => k.startsWith('menu:') && /Чем вы пользуетесь/.test(k)), 'и не считается второй раз как пункт меню');
  // закреплённая кнопка
  await ev(() => { const b = pinButton('zz1'); b.id = 'zz-pin'; document.body.appendChild(b); });
  await page.click('#zz-pin');
  await page.waitForTimeout(100);
  await ev(() => useFlush()); u = await lsUse();
  ok(u.d['tool:zz1'].n === 4, 'закреплённая кнопка прибавляет к tool:zz1', u.d['tool:zz1']);
  ok(!Object.keys(u.d).some(k => /pin-btn/.test(k)), 'и не считается как кнопка панели');
  // Ctrl+K
  const kk = await ev(() => { const c = palCommands().find(x => x.id === 'zz2'); c.run(); return !!c; });
  ok(kk && await ev(() => window.__ran === 5), 'команда Ctrl+K запускает функцию');
  await ev(() => useFlush()); u = await lsUse();
  ok(u.d['tool:zz2'] && u.d['tool:zz2'].n === 1 && !Object.keys(u.d).some(k => k.startsWith('cmd:') && /zz2/.test(k)), 'функция из Ctrl+K считается как tool:zz2, не как команда', u.d);

  console.log('— кнопки панели, пункты меню и команды');
  await ev(() => { const b = tbtn('save', 'Тестовая кнопка', 'подсказка', () => { window.__bar = 1; }, 'zz-bar'); b.id = 'zz-b'; document.body.appendChild(b); });
  await page.click('#zz-b');
  await ev(() => { const a = document.getElementById('zz-anchor'); menuAt(a, [{ label: 'Тестовый пункт', icon: 'save', onClick: () => { window.__mi = 1; } }, { label: 'Пункт без значка', onClick: () => { } }]); });
  await page.click('.menu .mi >> nth=0');
  await page.waitForTimeout(100);
  await ev(() => { const c = palCommands().find(x => x.id === 'dgn.none' || /Тема|Theme|тему|theme/i.test(x.title)) || palCommands().find(x => !x.id); window.__cmdTitle = c.title; });
  const cmdTitle = await ev(() => window.__cmdTitle);
  await ev(() => { const c = palCommands().find(x => x.title === window.__cmdTitle); const keep = window.toggleTheme; c.run(); });
  await ev(() => useFlush()); u = await lsUse();
  // кнопки без своего класса: ключ из значка и названия (значок plus есть и у «Блок», и у «Приблизить»; тема и «горит» не плодят ключи)
  await ev(() => {
    const mk = (ic, label, tip, cls) => { const b = tbtn(ic, label, tip, () => { }, cls); document.body.appendChild(b); b.click(); };
    mk('plus', 'Блок', 'Добавить блок', ''); mk('plus', '', 'Приблизить', ''); mk('sun', '', 'Тема', ''); mk('moon', '', 'Тема', ''); mk('flag', '', 'Эхо', 'on'); mk('flag', '', 'Эхо', '');
    mk('help', '', 'Справка (?)', ''); useFlush();
  });
  u = await lsUse();
  const bk = Object.keys(u.d).filter(k => k.startsWith('bar:')).sort();
  ok(u.d['bar:plus:Блок'] && u.d['bar:plus:Приблизить'], 'значок plus у «Блок» и «Приблизить»: два разных ключа', bk);
  ok(u.d['bar:theme:Тема'] && u.d['bar:theme:Тема'].n === 2, 'значки солнца и луны: один ключ темы', bk);
  ok(u.d['bar:flag:Эхо'] && u.d['bar:flag:Эхо'].n === 2, 'класс on («горит») не меняет ключ', bk);
  ok(u.d['bar:help:Справка'] && u.d['bar:help:Справка'].nm === 'Справка', 'в имени нет сочетания клавиш в скобках', u.d['bar:help:Справка']);
  ok(u.d['bar:zz-bar'] && u.d['bar:zz-bar'].n === 1 && u.d['bar:zz-bar'].nm === 'Тестовая кнопка' && u.d['bar:zz-bar'].k === 'bar', 'кнопка панели: ключ, имя и вид', u.d['bar:zz-bar']);
  ok(u.d['menu:Тестовый пункт'] && u.d['menu:Тестовый пункт'].n === 1 && u.d['menu:Тестовый пункт'].k === 'menu', 'пункт меню со значком считается', Object.keys(u.d));
  ok(await ev(() => window.__bar === 1 && window.__mi === 1), 'действия кнопки и пункта выполнились как прежде');
  ok(u.d['cmd:' + cmdTitle] && u.d['cmd:' + cmdTitle].k === 'cmd', 'команда Ctrl+K вне «Инструментов» считается: ' + cmdTitle, Object.keys(u.d).filter(k => k.startsWith('cmd:')));
  await ev(() => { if (S.theme !== 'dark') toggleTheme(); });
  ok(!Object.keys(u.d).some(k => /Пункт без значка/.test(k)), 'пункт меню без значка (скорее всего список данных) не считается');
  // открытие поиска
  await ev(() => { openSearch(); });
  await page.keyboard.press('Escape');
  await ev(() => useFlush()); u = await lsUse();
  ok(u.d['cmd:search'] && u.d['cmd:search'].n >= 1, 'открытие поиска Ctrl+K считается (cmd:search)', Object.keys(u.d));

  console.log('— выключатель, сброс, отложенная запись');
  const before = await ev(() => useData().total);
  await ev(() => { S.useOff = true; saveSettings(); useTick('tool:zzoff', 'не должно считаться', 'tool'); useFlush(); });
  u = await lsUse();
  ok(!u.d['tool:zzoff'] && (await ev(() => useData().total)) === before, 'при выключенном счёте нажатия не записываются');
  await ev(() => { S.useOff = false; saveSettings(); useTick('tool:zzlate', 'отложенное', 'tool'); });
  u = await lsUse();
  ok(!u.d['tool:zzlate'], 'запись отложена (в хранилище ещё нет)');
  ok(await ev(() => useData().items.some(x => x.key === 'tool:zzlate')), 'но экран уже видит нажатие');
  await page.waitForTimeout(3300);
  u = await lsUse();
  ok(u.d['tool:zzlate'] && u.d['tool:zzlate'].n === 1, 'через 3 секунды записано само');
  await ev(() => { useReset(); });
  ok((await lsUse()) === null && (await ev(() => useData().total)) === 0, 'сброс: хранилище пусто, итог нулевой');

  console.log('— два окна пишут в один ключ и не теряют друг друга');
  await ev(() => { useReset(); useTick('tool:aaa', 'А', 'tool'); useTick('tool:aaa', 'А', 'tool'); });
  await ev(() => { localStorage.setItem('vnmap.usage.v1', JSON.stringify({ v: 1, since: 1000, d: { 'tool:aaa': { n: 5, t: 2000, nm: 'А', k: 'tool' }, 'tool:bbb': { n: 7, t: 3000, nm: 'Б', k: 'tool' } } })); useFlush(); });
  u = await lsUse();
  ok(u.d['tool:aaa'].n === 7 && u.d['tool:bbb'].n === 7 && u.since === 1000, 'чужие записи сохранились, свои прибавились (5 + 2, 7)', u);

  console.log('— предел размера');
  await ev(() => { useReset(); for (let i = 0; i < 400; i++) { useTick('menu:Пункт ' + i, 'Пункт ' + i, 'menu'); } for (let j = 0; j < 20; j++) useTick('tool:частый', 'Частый', 'tool'); useFlush(); });
  u = await lsUse();
  ok(Object.keys(u.d).length <= 300, 'записей не больше 300', Object.keys(u.d).length);
  ok(u.d['tool:частый'] && u.d['tool:частый'].n === 20, 'частое при очистке не потерялось');

  console.log('— данные не попадают в проект, настройки и диагностику');
  await ev(() => { useReset(); useTick('tool:секретная-метка-us1', 'Метка', 'tool'); useFlush(); });
  const leak = await ev(async () => {
    const out = {};
    out.proj = JSON.stringify(P).includes('секретная-метка-us1');
    out.sett = localStorage.getItem('vnmap.settings.v1').includes('секретная-метка-us1');
    out.projLs = (localStorage.getItem('vnmap.project.v1') || '').includes('секретная-метка-us1');
    let d = ''; try { d = diagText(await diagCollect()); } catch (e) { d = 'ERR ' + e.message; }
    out.diag = d.includes('секретная-метка-us1') || /vnmap\.usage/.test(d);
    out.diagOk = d.length > 100;
    return out;
  });
  ok(!leak.proj && !leak.sett && !leak.projLs, 'в проекте и в настройках счётчика нет', leak);
  ok(leak.diagOk && !leak.diag, 'в отчёте диагностики счётчика нет', leak);

  console.log('— экран «Чем вы пользуетесь»');
  await ev(() => {
    useReset(); const now = Date.now(), DAY = 864e5;
    localStorage.setItem('vnmap.usage.v1', JSON.stringify({ v: 1, since: now - 40 * DAY, d: {
      'tool:zz1': { n: 12, t: now - 3600e3, nm: 'Х', k: 'tool' },
      'tool:zz2': { n: 2, t: now - 50 * DAY, nm: 'У', k: 'tool' },
      'bar:zz-bar': { n: 4, t: now - DAY, nm: 'Тестовая кнопка', k: 'bar' },
      'menu:Тестовый пункт': { n: 1, t: now - 2 * DAY, nm: 'Тестовый пункт', k: 'menu' } } }));
  });
  await ev(() => { if (barPinned('zz1')) barPinToggle('zz1'); if (!barPinned('zz2')) barPinToggle('zz2'); });
  ok(await ev(() => barPinned('zz2') && !barPinned('zz1')), 'подготовка: zz2 закреплена, zz1 нет');
  await ev(() => openUsage());
  await page.waitForSelector('.use-m #use-list');
  const rows = await ev(() => [...document.querySelectorAll('#use-list .use-row')].map(r => ({ k: r.dataset.key, n: r.querySelector('.use-n').textContent, name: r.querySelector('.use-name b').textContent, badges: [...r.querySelectorAll('.use-badge')].map(b => b.className.replace('use-badge ', '')), pin: !!r.querySelector('[data-pin]'), tag: r.querySelector('.use-tag').textContent })));
  ok(rows.length === 4 && rows[0].k === 'tool:zz1' && rows[0].n === '12×', 'четыре строки, первая самая частая: 12×', rows.map(r => r.k + ' ' + r.n));
  ok(rows[0].badges.includes('often') && rows[0].pin, 'у частой функции без кнопки на панели пометка «часто, а на панели нет» и кнопка закрепления', rows[0]);
  const r2 = rows.find(r => r.k === 'tool:zz2');
  ok(r2 && r2.badges.includes('stale') && r2.pin, 'у закреплённой, которой не пользовались 50 дней, пометка «давно не нужна»', r2);
  ok(rows.find(r => r.k === 'bar:zz-bar').pin === false && rows.find(r => r.k === 'bar:zz-bar').tag === 'кнопка панели', 'у кнопки панели нет кнопки закрепления, вид подписан');
  ok(/С \d.*записано нажатий: 19, разных функций и кнопок: 4/.test(await ev(() => document.getElementById('use-sum').textContent)), 'итог: 19 нажатий, 4 записи', await ev(() => document.getElementById('use-sum').textContent));
  // закрепить из экрана
  await page.click('#use-list .use-row[data-key="tool:zz1"] [data-pin]');
  await page.waitForTimeout(250);
  ok(await ev(() => barPinned('zz1')), '«Закрепить на панели» закрепляет функцию');
  ok(await ev(() => !document.querySelector('.use-row[data-key="tool:zz1"] .use-badge.often') && /Открепить/.test(document.querySelector('.use-row[data-key="tool:zz1"] [data-pin]').textContent)), 'после закрепления пометка ушла, кнопка «Открепить»');
  await page.click('#use-list .use-row[data-key="tool:zz2"] [data-pin]');
  await page.waitForTimeout(250);
  ok(await ev(() => !barPinned('zz2')), '«Открепить» убирает с панели');
  // ни разу не открывали
  await ev(() => { TOOL_ITEMS.unshift({ id: 'zz3', group: 'story', ic: 'wand', key: 'use.pal', run: () => { window.__ran3 = (window.__ran3 || 0) + 1; } }); USW.paint(); });
  ok(await ev(() => !!document.querySelector('#use-never [data-tool="zz3"]') && !document.querySelector('#use-never [data-tool="zz1"]') && !document.querySelector('#use-never [data-tool="zz2"]')), '«Ни разу не открывали»: есть zz3, нет открытых zz1 и zz2');
  ok(await ev(() => !document.querySelector('#use-never [data-tool="usage"]') && document.querySelectorAll('#use-never .use-nrow').length > 10), 'в списке много функций режима');
  await page.click('#use-never [data-open="zz3"]');
  await page.waitForTimeout(250);
  ok(await ev(() => window.__ran3 === 1 && !document.querySelector('.use-m')), '«Открыть» закрывает окно и запускает функцию');
  await ev(() => useFlush());
  ok((await lsUse()).d['tool:zz3'].n === 1, 'запуск из экрана тоже считается');
  // выключатель на экране
  await ev(() => openUsage());
  await page.waitForSelector('#use-on');
  await page.click('#use-on');
  await page.waitForTimeout(100);
  ok(await ev(() => S.useOff === true && !!document.getElementById('use-off') && !document.getElementById('use-on').checked), 'галочка выключает счёт, видна пометка «Счётчик выключен»');
  await page.click('#use-on');
  await page.waitForTimeout(100);
  ok(await ev(() => S.useOff === false && !document.getElementById('use-off')), 'и включает обратно');
  // скопировать как текст
  await page.click('#use-copy');
  await page.waitForTimeout(300);
  const txt = await ev(() => useText());
  ok(/^Карта новеллы: чем пользуются/.test(txt) && /×/.test(txt) && /Ни разу не открывали:/.test(txt), 'текстовый отчёт: заголовок, строки, список неоткрытого', txt.slice(0, 200));
  ok(!/секретная-метка|vnmap\.usage|http|\\|C:/.test(txt), 'в тексте нет путей и адресов');
  // сбросить
  await ev(() => { window.__c = confirmDlg; });
  await page.click('#use-reset');
  await page.waitForSelector('.dlg .danger-fill');
  await page.click('.dlg .danger-fill');
  await page.waitForTimeout(250);
  ok(await ev(() => useData().total === 0 && !!document.getElementById('use-empty')), '«Сбросить счётчики» с подтверждением: пусто, экран показывает «Пока пусто»');
  // отмена сброса
  await ev(() => { useTick('tool:keep', 'К', 'tool'); useFlush(); USW.paint(); });
  await page.click('#use-reset');
  await page.waitForSelector('.dlg');
  await page.click('.dlg .btn:not(.danger-fill)');
  await page.waitForTimeout(250);
  ok(await ev(() => useData().total === 1), 'отмена в подтверждении ничего не сбрасывает');
  await ev(() => MODALS.slice().forEach(m => m.close()));

  console.log('— входы: Ctrl+K, «Настройки», урок, справка, карта функций');
  await ev(() => { openSearch('чем пользуюсь'); });
  await page.waitForTimeout(250);
  ok(await ev(() => /Чем вы пользуетесь/.test(document.querySelector('.search-list .sr.on, .search-list .sr').textContent)), 'Ctrl+K находит «Чем вы пользуетесь» по словам «чем пользуюсь»');
  await ev(() => { openSearch(); });
  await ev(() => MODALS.slice().forEach(m => m.close()));
  await ev(() => openSettingsWindow());
  await page.waitForSelector('#set-use');
  await page.click('#set-use');
  await page.waitForSelector('.use-m');
  ok(true, 'кнопка «Чем пользуетесь» в окне «Настройки» открывает экран');
  await ev(() => MODALS.slice().forEach(m => m.close()));
  const les = await ev(() => { const l = TOUR_LESSONS.find(x => x.id === 'usage'); return l && { g: l.g, how: l.how.length, ru: !!l.why[0] && !!l.why[1], open: typeof l.open, tw: typeof TW_SPEC !== 'undefined' && !!TW_SPEC.usage }; });
  ok(les && les.g === 'start' && les.how === 3 && les.open === 'function' && les.tw, 'есть урок и практика', les);
  const help = await ev(() => ({ ru: HELP.ru.some(g => g.items.some(x => /Чем вы пользуетесь \(1\.7\.42\)/.test(x))), en: HELP.en.some(g => g.items.some(x => /What you use \(1\.7\.42\)/.test(x))) }));
  ok(help.ru && help.en, 'справка есть по-русски и по-английски', help);
  ok(await ev(() => CHANGELOG[0].v === '1.7.42' && CHANGELOG[0].add.some(a => /Чем вы пользуетесь/.test(a[0]))), 'в «Что нового» запись про счётчик');

  console.log('— английский интерфейс');
  await ev(() => { setLang('en'); openUsage(); });
  await page.waitForTimeout(500);                                    // прежние окна успевают убраться после закрытия
  const en = await ev(() => [...document.querySelectorAll('.use-m')].pop().innerText);
  ok(/What you use/.test(en) && /Never opened/.test(en) && /on this computer/.test(en) && !/[А-Яа-я]{4,}/.test(en.replace(/Х|У/g, '')), 'экран по-английски без русских слов', en.slice(0, 160));
  await ev(() => { MODALS.slice().forEach(m => m.close()); setLang('ru'); });

  await ev(() => { useReset(); });
  done(errors);
  await close();
})().catch(e => { console.error('Сбой проверки:', e); process.exit(1); });
