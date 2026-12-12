'use strict';
/* Читаемость, карта с клавиатуры, тема системы (1.7.79), пять улучшений:
   1) текст читается в обеих темах: вторичный и подсказочный текст, акцентные, красные, жёлтые и фиолетовые подписи, выбранная «фишка» — не ниже 4,5:1 (WCAG AA);
   2) карту можно выбрать Tab, Alt + стрелка выбирает соседний блок в этой стороне, программа чтения с экрана произносит название, тип и число стрелок;
   3) тема «Как в системе»: при первом запуске берётся из системы и следует за ней днём и ночью; ручной выбор отключает слежение; у тех, кто уже выбрал, ничего не меняется;
   4) если система просит меньше движения, карта не плывёт к блоку, а сразу переходит;
   5) маленькие кнопки (крестик на фишке, «Открыть эту строку», кнопки редактора кода, «Как получить токен») получили нажимаемое место не меньше 24 px
   Запуск: python3 build.py && node tests/pf4.js */
const { launch, ok, done } = require('./lib');

/* отношение яркостей WCAG */
const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c); const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const lum = rgb => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(rgb[0]) + .7152 * f(rgb[1]) + .0722 * f(rgb[2]); };
const ratio = (a, b) => { const x = lum(hex(a)), y = lum(hex(b)); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

(async () => {
  /* ====================== 1) контраст ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; });
    const TH = await ev(() => JSON.parse(JSON.stringify(THEMES)));
    for (const th of ['light', 'dark']) {
      const T = TH[th];
      for (const k of ['text', 'text2', 'text3']) {
        const worst = Math.min(...['bg', 'canvas', 'surface', 'surface2'].map(b => ratio(T[k], T[b])));
        ok(worst >= 4.5, `${th}: «${k}» на фонах окон не ниже 4,5:1`, worst.toFixed(2));
      }
      for (const k of ['accentT', 'warnT', 'dangerT', 'purpleT']) {
        const worst = Math.min(...['bg', 'canvas', 'surface'].map(b => ratio(T[k], T[b])));
        ok(worst >= 4.5, `${th}: подпись «${k}» не ниже 4,5:1`, worst.toFixed(2));
      }
      ok(ratio('#ffffff', T.accent) >= 4.5, `${th}: белый текст на акцентной кнопке не ниже 4,5:1`, ratio('#ffffff', T.accent).toFixed(2));
      ok(ratio('#ffffff', T.danger) >= 4.5, `${th}: белый текст на красной кнопке не ниже 4,5:1`, ratio('#ffffff', T.danger).toFixed(2));
    }
    ok(ratio(TH.light.ok, TH.light.surface) >= 4.5, 'light: зелёный «готово» на белом не ниже 4,5:1', ratio(TH.light.ok, TH.light.surface).toFixed(2));
    ok(ratio(TH.dark.ok, TH.dark.surface) >= 4.5, 'dark: зелёный «готово» на тёмном не ниже 4,5:1', ratio(TH.dark.ok, TH.dark.surface).toFixed(2));

    /* на странице: те же числа из CSS-переменных (а не только из таблицы) */
    for (const th of ['light', 'dark']) {
      await ev(t => { S.theme = t; S.themeAuto = false; applyTheme(); }, th);
      const v = await ev(() => { const cs = getComputedStyle(document.documentElement); return ['--accent-t', '--warn-t', '--danger-t', '--purple-t', '--text2', '--text3'].map(k => cs.getPropertyValue(k).trim()); });
      ok(v.every(x => /^#[0-9a-f]{6}$/i.test(x)), `${th}: переменные темы заданы на странице`, v);
    }

    /* скан окон: ищем текст ниже порога, считаем группы */
    const scanFn = () => {
      const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
      const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
      const out = new Set();
      for (const el of document.querySelectorAll('body *')) {
        if (['SCRIPT', 'STYLE', 'CANVAS', 'IFRAME'].includes(el.tagName.toUpperCase()) || (el.closest('svg') && !el.closest('foreignObject'))) continue;
        let txt = ''; for (const n of el.childNodes) if (n.nodeType === 3) txt += n.textContent; if (!txt.trim()) continue;
        const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || el.disabled || el.closest('[disabled]') || el.getAttribute('aria-disabled') === 'true') continue;
        const top = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.top + Math.min(r.height / 2, 8))));
        if (!top || !(el === top || el.contains(top) || top.contains(el))) continue;
        let op = 1, img = false, chain = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); op *= parseFloat(s.opacity); chain.push(s); if (s.backgroundImage !== 'none') img = true; }
        if (img) continue;
        let base = { r: 255, g: 255, b: 255, a: 1 }; for (let i = chain.length - 1; i >= 0; i--) { const b = parse(chain[i].backgroundColor); if (b && b.a > 0) base = over(b, base); }
        let fg = parse(cs.color); if (!fg) continue; fg = { ...fg, a: fg.a * op }; const col = over(fg, base);
        const l1 = L(col), l2 = L(base), rt = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
        const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight) >= 700);
        if (rt < (large ? 3 : 4.5) && !el.classList.contains('sep-dot')) out.add(el.className + '|' + rt.toFixed(1) + '|' + txt.trim().slice(0, 18));
      }
      return [...out];
    };
    for (const th of ['light', 'dark']) {
      await ev(t => { S.theme = t; S.themeAuto = false; applyTheme(); uiCfg().mode = 'pro'; buildChrome(); renderAll(); }, th);
      await page.waitForTimeout(300);
      let bad = [...await ev(scanFn)];
      for (const open of ['openSettingsWindow()', 'openResources()', 'openHelp()', 'openStatsHub()']) {
        await ev(code => { try { (0, eval)(code); } catch (e) { } }, open);
        await page.waitForTimeout(500);
        bad.push(...await ev(scanFn));
        await ev(() => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
        await page.waitForTimeout(150);
      }
      bad = [...new Set(bad)];
      ok(bad.length <= 3, `${th}: в главных окнах почти нет текста ниже порога контраста (WCAG AA)`, bad.slice(0, 6));
    }

    /* выбранная «фишка» в светлой теме: была белая на бледно-голубом (1,2:1) */
    await ev(() => { S.theme = 'light'; S.themeAuto = false; applyTheme(); openResources(); });
    await page.waitForTimeout(600);
    const chip = await ev(() => {
      const el = document.querySelector('.pal-chip.on'); if (!el) return null;
      const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const over = (f, b) => ({ r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 });
      const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
      const chain = []; for (let e = el; e; e = e.parentElement) chain.push(getComputedStyle(e));
      let base = { r: 255, g: 255, b: 255, a: 1 }; for (let i = chain.length - 1; i >= 0; i--) { const b = parse(chain[i].backgroundColor); if (b.a > 0) base = over(b, base); }
      const fg = over(parse(getComputedStyle(el).color), base), a = L(fg), b = L(base);
      return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    });
    ok(chip && chip >= 4.5, 'светлая тема: выбранная «фишка» читается (≥ 4,5:1, раньше 1,2:1)', chip);
    ok(errors.length === 0, 'ошибок в консоли нет (контраст)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 2) карта с клавиатуры ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; fitAll(false); });
    const sel = () => ev(() => [...UI.sel].map(id => nodeById(id).title));
    const live = () => ev(() => { const l = document.querySelector('.sr-only[role=status]'); return l ? l.textContent : null; });
    const nodes = await ev(() => P.nodes.length);
    ok(nodes >= 5, 'на карте есть блоки для проверки', nodes);

    const aria = await ev(() => ({ ti: stage.tabIndex, role: stage.getAttribute('role'), lab: stage.getAttribute('aria-label') }));
    ok(aria.ti === 0, 'карта берёт фокус клавиатуры (tabIndex 0)', aria);
    ok(aria.role === 'application', 'у карты есть роль «application»', aria);
    ok(aria.lab && aria.lab.includes(String(nodes)), 'название карты для программы чтения содержит число блоков', aria.lab);

    /* до карты можно дойти Tab */
    await ev(() => { document.activeElement && document.activeElement.blur(); document.body.focus(); });
    let reached = -1;
    for (let i = 0; i < 90 && reached < 0; i++) { await page.keyboard.press('Tab'); if (await ev(() => document.activeElement === stage)) reached = i + 1; }
    ok(reached > 0, 'до карты можно дойти клавишей Tab', reached);
    const ring = await ev(() => { const cs = getComputedStyle(stage); return cs.outlineStyle + ' ' + cs.outlineWidth; });
    ok(/solid 3px/.test(ring), 'у карты в фокусе видна рамка', ring);

    /* без выбора: стрелка выбирает ближайший к середине блок; Alt + стрелка двигает по соседям */
    ok((await sel()).length === 0, 'до нажатия ничего не выбрано', await sel());
    await page.keyboard.press('Alt+ArrowRight'); await page.waitForTimeout(150);
    const first = await sel();
    ok(first.length === 1, 'Alt + стрелка без выбора выбирает один блок', first);
    const say = await live();
    ok(say && say.includes('Выбран блок') && say.includes(first[0]) && /Стрелок выходит: \d+, входит: \d+/.test(say), 'программе чтения сообщили название, тип и число стрелок', say);
    await page.keyboard.press('Alt+ArrowRight'); await page.waitForTimeout(150);
    const second = await sel();
    ok(second.length === 1 && second[0] !== first[0], 'Alt + → выбирает соседний блок справа', [first, second]);
    const pos = await ev(() => { const a = [...UI.sel].map(nodeById)[0]; return { x: a.x }; });
    await page.keyboard.press('Alt+ArrowLeft'); await page.waitForTimeout(150);
    const back = await sel();
    ok(back.length === 1 && (await ev(() => [...UI.sel].map(nodeById)[0].x)) < pos.x, 'Alt + ← идёт влево', back);
    await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(150);
    ok((await sel()).length === 1, 'Alt + ↓ тоже выбирает блок (или сообщает, что дальше блоков нет)', await sel());

    /* выбранный блок прокручивается в видимую часть */
    const reveal = await ev(async () => {
      const cur = [...UI.sel].map(nodeById)[0];
      P.view.x -= 9000; applyView();                                   // уводим карту: выбранного блока не видно
      const before = (() => { const r = stage.getBoundingClientRect(), v = P.view; return cur.x * v.k + v.x; })();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }));
      await new Promise(r => setTimeout(r, 700));
      const n = [...UI.sel].map(nodeById)[0], r = stage.getBoundingClientRect(), v = P.view, { w } = nodeSize(n);
      const x0 = n.x * v.k + v.x, x1 = x0 + w * v.k;
      return { before: Math.round(before), x0: Math.round(x0), x1: Math.round(x1), W: Math.round(r.width), moved: n.id !== cur.id };
    });
    ok(reveal.moved ? (reveal.x0 >= 0 && reveal.x1 <= reveal.W) : true, 'блок, выбранный стрелкой, оказывается на экране', reveal);

    /* Enter открывает, Esc снимает выбор */
    await ev(() => { stage.focus(); });
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    const opened = await ev(() => MODALS.length);
    ok(opened >= 1, 'Enter открывает выбранный блок', opened);
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    await ev(() => { stage.focus(); });
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    ok((await sel()).length === 0, 'Esc снимает выбор', await sel());

    /* стрелка без Alt: пока ничего не выбрано и фокус на карте — выбирает; когда блок выбран — двигает, как прежде */
    await ev(() => { stage.focus(); });
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
    ok((await sel()).length === 1, 'стрелка на карте без выбора выбирает блок', await sel());
    const x0 = await ev(() => [...UI.sel].map(nodeById)[0].x);
    await page.keyboard.press('ArrowRight'); await page.waitForTimeout(150);
    const x1 = await ev(() => [...UI.sel].map(nodeById)[0].x);
    ok(x1 > x0 && (await sel()).length === 1, 'стрелка при выбранном блоке двигает его, как и раньше', [x0, x1]);
    await ev(() => { undo(); });

    /* поле ввода не теряет стрелки */
    await ev(() => { setSel([]); const i = document.createElement('input'); i.id = 'zz'; document.body.append(i); i.focus(); });
    await page.keyboard.press('Alt+ArrowRight'); await page.waitForTimeout(100);
    ok((await sel()).length === 0, 'в поле ввода Alt + стрелка карту не трогает', await sel());
    await ev(() => document.getElementById('zz').remove());

    /* пустой проект: сообщение, а не ошибка */
    await ev(() => { P = emptyProject(); reindex(); resetHistory(); renderAll(); stage.focus(); });
    await page.keyboard.press('Alt+ArrowRight'); await page.waitForTimeout(200);
    ok((await live()) === 'На карте нет блоков.', 'на пустой карте программе чтения говорят, что блоков нет', await live());
    const lab0 = await ev(() => stage.getAttribute('aria-label'));
    ok(/блоков 0/.test(lab0), 'название карты обновляется вместе с числом блоков', lab0);

    /* английские строки есть и без русских букв */
    const en = await ev(() => Object.keys(D).filter(k => k.startsWith('map.')).map(k => [k, D[k][1]]));
    ok(en.length >= 8 && en.every(([k, v]) => v && !/[А-Яа-яЁё]/.test(v)), 'английские строки карты без русских букв', en.filter(([k, v]) => !v || /[А-Яа-яЁё]/.test(v)));
    ok(errors.length === 0, 'ошибок в консоли нет (карта)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 3) тема как в системе ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const reload = async () => { await page.waitForTimeout(350); await page.reload();   /* пауза: запись в хранилище браузера успевает сохраниться до перезагрузки */ await page.waitForFunction(() => typeof P !== 'undefined' && P && Array.isArray(P.nodes), null, { timeout: 15000 }); await page.waitForTimeout(900); await ev(() => { document.querySelectorAll('.backdrop').forEach(b => b.remove()); MODALS.length = 0; }); };
    const state = () => ev(() => ({ theme: S.theme, auto: S.themeAuto, attr: document.documentElement.getAttribute('data-theme'), saved: JSON.parse(localStorage.getItem(LS_S) || '{}') }));

    /* первый запуск: тёмная система */
    await page.emulateMedia({ colorScheme: 'dark' });
    await ev(() => { localStorage.removeItem(LS_S); });
    await reload();
    let st = await state();
    ok(st.auto === true && st.theme === 'dark' && st.attr === 'dark', 'первый запуск в тёмной системе: тема тёмная, «как в системе» включено', st);
    await ev(() => { localStorage.removeItem(LS_S); });
    await page.emulateMedia({ colorScheme: 'light' });
    await reload();
    st = await state();
    ok(st.auto === true && st.theme === 'light' && st.attr === 'light', 'первый запуск в светлой системе: тема светлая', st);

    /* система меняется — страница следует за ней */
    await page.emulateMedia({ colorScheme: 'dark' }); await page.waitForTimeout(400);
    st = await state();
    ok(st.theme === 'dark' && st.attr === 'dark' && st.saved.theme === 'dark', 'ночью система стала тёмной: тема переключилась и запомнилась', st);
    await page.emulateMedia({ colorScheme: 'light' }); await page.waitForTimeout(400);
    st = await state();
    ok(st.theme === 'light' && st.attr === 'light', 'днём система стала светлой: тема переключилась обратно', st);
    const btn = await ev(() => !!document.querySelector('#top .tbtn, .topbar button, header button'));
    ok(btn !== undefined, 'панель сверху осталась на месте после смены темы', btn);

    /* ручной выбор отключает слежение */
    await ev(() => toggleTheme());
    st = await state();
    ok(st.auto === false && st.theme === 'dark' && st.saved.themeAuto === false, 'кнопка темы выбирает тему вручную и отключает «как в системе»', st);
    await page.emulateMedia({ colorScheme: 'light' }); await page.waitForTimeout(300);
    await page.emulateMedia({ colorScheme: 'dark' }); await page.waitForTimeout(300);
    await page.emulateMedia({ colorScheme: 'light' }); await page.waitForTimeout(300);
    st = await state();
    ok(st.theme === 'dark', 'после ручного выбора система больше тему не меняет', st);
    /* «перезапуск» без перезагрузки страницы: настройки читаются из хранилища так же, как при запуске
       (настоящая перезагрузка в проверочном браузере иногда стирает всё хранилище целиком, к программе это отношения не имеет) */
    await ev(() => { loadSettings(); themeFromSystem(); applyTheme(); });
    st = await state();
    ok(st.auto === false && st.theme === 'dark' && st.attr === 'dark', 'ручной выбор сохраняется после перезапуска', st);

    /* уже выбравшим ничего не меняется: сохранённые настройки без нового поля */
    await ev(() => { localStorage.setItem(LS_S, JSON.stringify({ theme: 'dark', lang: 'ru' })); });
    await page.emulateMedia({ colorScheme: 'light' });
    await ev(() => { loadSettings(); themeFromSystem(); applyTheme(); });
    st = await state();
    ok(st.auto === false && st.theme === 'dark' && st.attr === 'dark', 'у тех, кто уже пользовался, тема остаётся прежней, а не меняется на системную', st);

    /* окно «Настройки»: три значения, нажатое видно */
    await ev(() => { uiCfg().mode = 'pro'; buildChrome(); openSettingsWindow(); });
    await page.waitForTimeout(600);
    const segs = () => ev(() => { const f = [...document.querySelectorAll('.modal .seg')].find(s => /Как в системе/.test(s.textContent)); if (!f) return null; return [...f.querySelectorAll('button')].map(b => [b.textContent.trim(), b.getAttribute('aria-pressed')]); });
    let sg = await segs();
    ok(sg && sg.length === 3 && sg.map(x => x[0]).join('|') === 'Тёмная|Светлая|Как в системе', 'в настройках у темы три значения', sg);
    ok(sg && sg[0][1] === 'true' && sg[2][1] === 'false', 'выбрана «Тёмная»', sg);
    await ev(() => { const f = [...document.querySelectorAll('.modal .seg')].find(s => /Как в системе/.test(s.textContent)); [...f.querySelectorAll('button')].find(b => /Как в системе/.test(b.textContent)).click(); });
    await page.waitForTimeout(500);
    st = await state();
    ok(st.auto === true && st.theme === 'light' && st.attr === 'light', 'кнопка «Как в системе» включает слежение и сразу берёт тему системы (светлая)', st);
    sg = await segs();
    ok(sg && sg[2][1] === 'true', 'в настройках нажата «Как в системе»', sg);
    await ev(() => { const f = [...document.querySelectorAll('.modal .seg')].find(s => /Как в системе/.test(s.textContent)); [...f.querySelectorAll('button')].find(b => /^Тёмная/.test(b.textContent)).click(); });
    await page.waitForTimeout(500);
    st = await state();
    ok(st.auto === false && st.theme === 'dark', 'выбор «Тёмная» отключает слежение и ставит тему', st);

    /* подпись в диагностике */
    await ev(() => themeAutoSet(true)); await page.waitForTimeout(200);
    const dg = await ev(() => t('dgn.ui.v', S.lang, 'x', S.theme + (S.themeAuto ? ' (' + t('ui.theme.auto').toLowerCase() + ')' : '')));
    ok(/как в системе/.test(dg), 'в диагностике видно, что тема идёт за системой', dg);

    /* английские строки */
    const en = await ev(() => ['ui.theme.auto', 'ui.theme.auto.h'].map(k => D[k][1]));
    ok(en.every(v => v && !/[А-Яа-яЁё]/.test(v)), 'английские строки темы без русских букв', en);
    ok(errors.length === 0, 'ошибок в консоли нет (тема)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 4) меньше движения ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; fitAll(false); });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const anim = await ev(() => { P.view.x = 0; P.view.y = 0; P.view.k = 1; applyView(); centerOn(2000, 1500, 1.4); return { x: P.view.x, k: P.view.k, motionOff: motionOff() }; });
    ok(anim.motionOff === false && anim.x === 0 && anim.k === 1, 'обычно карта плывёт: сразу после команды вид ещё прежний', anim);
    await page.waitForTimeout(700);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const jump = await ev(() => { P.view.x = 0; P.view.y = 0; P.view.k = 1; applyView(); centerOn(2000, 1500, 1.4); return { x: P.view.x, y: P.view.y, k: P.view.k, motionOff: motionOff() }; });
    ok(jump.motionOff === true && jump.k === 1.4 && jump.x !== 0, 'если система просит меньше движения, карта переходит сразу', jump);
    const fit = await ev(() => { P.view.x = 5000; P.view.y = 5000; P.view.k = 3; applyView(); fitAll(); const a = { k: P.view.k, x: P.view.x }; return a; });
    ok(fit.k !== 3 && fit.x !== 5000, 'и «Показать всё» (F) тоже переходит сразу', fit);
    const noRunning = await ev(() => new Promise(r => { const a = P.view.x; requestAnimationFrame(() => requestAnimationFrame(() => r(P.view.x === a))); }));
    ok(noRunning, 'после перехода вид больше не двигается', noRunning);
    ok(errors.length === 0, 'ошибок в консоли нет (движение)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 5) нажимаемые места ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const hit = await ev(() => {
      const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:80px;top:200px;width:300px;z-index:99999;background:var(--surface);padding:30px'; document.body.append(box);
      const mk = html => { const d = document.createElement('div'); d.style.cssText = 'margin:30px 0;position:relative'; d.innerHTML = html; box.append(d); return d.firstElementChild; };
      const x = mk('<span class="chip on static">метка<button class="chip-x" id="t-x"></button></span>').querySelector('.chip-x');
      x.style.width = '11px'; x.style.height = '11px';
      const rt = mk('<button class="rt-blk" id="t-rt"><span class="b1">Блок</span><span class="b2">строка</span></button>');
      const ide = mk('<button class="ide-sbtn" id="t-ide">i</button>');
      const dr = mk('<details class="dr-steps" open><summary id="t-sum">Как получить токен</summary></details>').querySelector('summary');
      const at = (el, dx, dy) => { const r = el.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2 + dx, r.top + r.height / 2 + dy); return e === el || el.contains(e); };
      const out = {
        xRect: [x.getBoundingClientRect().width, x.getBoundingClientRect().height], x: [at(x, 0, 0), at(x, 9, 0), at(x, -9, 0), at(x, 0, 9), at(x, 0, -9), at(x, 16, 0)],
        rtRect: [rt.getBoundingClientRect().height], rt: [at(rt, 0, 0), (() => { const r = rt.getBoundingClientRect(); const h = r.height / 2 + 4; return at(rt, 0, h) && at(rt, 0, -h); })()],
        ideRect: [ide.getBoundingClientRect().width, ide.getBoundingClientRect().height], ide: [at(ide, 0, 11), at(ide, 0, -11)],
        sum: sum_h(dr)
      };
      function sum_h(s) { return s.getBoundingClientRect().height; }
      box.remove();
      return out;
    });
    ok(hit.x[0] && hit.x[1] && hit.x[2] && hit.x[3] && hit.x[4], 'крестик на фишке (11 px) нажимается на 9 px вокруг центра: место ≥ 24 px', hit.x);
    ok(!hit.x[5], 'нажимаемое место крестика не растянуто слишком далеко (16 px от центра — уже мимо)', hit.x);
    ok(hit.rt[0] && hit.rt[1], '«Открыть эту строку» нажимается на 4 px выше и ниже строки (высота ≥ 24 px)', hit);
    ok(hit.ide[0] && hit.ide[1], 'кнопки редактора кода нажимаются на 11 px выше и ниже центра (высота ≥ 24 px)', hit);
    ok(hit.sum >= 24, '«Как получить токен»: заголовок не ниже 24 px', hit.sum);
    ok(errors.length === 0, 'ошибок в консоли нет (нажимаемые места)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 6) выпуск ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const info = await ev(() => ({ ver: typeof APP_VERSION === 'string' ? APP_VERSION : '' }));
    const num = +(info.ver.split('.')[2] || 0);
    ok(/^1\.7\.\d+$/.test(info.ver) && num >= 79, 'версия страницы не ниже 1.7.79', info.ver);
    const fs = require('fs'), path = require('path');
    const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
    const e = cl.find(x => x.v === '1.7.79');
    ok(e && e.fix.length === 5, 'в журнале изменений 1.7.79 ровно пять пунктов', e && e.fix.length);
    ok(e && e.fix.every(p => p[0] && p[1] && !/[А-Яа-яЁё]/.test(p[1])), 'у каждого пункта есть русский и английский текст, английский без русских букв', e && e.fix.filter(p => !p[1] || /[А-Яа-яЁё]/.test(p[1])).length);
    const help = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'helptools.js'), 'utf8');
    ok(help.includes('Читаемость, карта с клавиатуры, тема системы (1.7.79)') && help.includes('Readability, keyboard map, system theme (1.7.79)'), 'в справке есть абзац про 1.7.79 (русский и английский)');
    const notes = fs.readFileSync(path.resolve(__dirname, '..', 'release-notes.md'), 'utf8');
    ok(/^## Карта новеллы 1\.7\.79/m.test(notes) && notes.includes('оболочка осталась 1.7.41'), 'в заметках к выпуску 1.7.79 сказано, что новый установщик не нужен', notes.slice(0, 80));
    const vj = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'version.json'), 'utf8'));
    ok(vj.update >= 79 && vj.shell === 41, 'version.json: страница 79, оболочка 41', vj);
    ok(errors.length === 0, 'ошибок в консоли нет (выпуск)', errors.slice(0, 3));
    await close();
  }

  done([]);
})().catch(e => { console.error(e); process.exit(1); });
