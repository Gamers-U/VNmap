'use strict';
/* Файл проекта и память, повторная сборка, названия крестиков, закрытие вкладки (1.7.82), пять улучшений:
   1) «Собрать игру», «Играть», «Запустить в Ren'Py», «Проверка сюжета» не разбирают заново главы, которые не менялись: находки мини-Lint помнятся по тексту главы и спискам имён;
   2) программа для компьютера: большой проект, который не помещается в память браузера, не вызывает ложной ошибки «кончилось место», если он идёт в привязанный файл сам;
      нетронутый пример не привязывается к файлу прошлого сеанса (первая правка записала бы пример поверх проекта);
   3) файл, изменённый без программы (облако, другой компьютер), при запуске не перезаписывается молча: окно «Файл изменили вне программы» с выбором версии;
   4) крестики на фишках («normal», «smile»…) называются «Убрать «название»», у поля с подсказкой «0» есть настоящее название;
   5) в браузере закрытие вкладки после неудачной записи (и без сохранения в файл) переспрашивает.
   Запуск: python3 build.py && node tests/pf7.js */
const { launch, ok, done } = require('./lib');

/* подставная оболочка настольной версии; cfg: seed (проект в памяти браузера), marker (метка файла), quota, path, launcher, missing, share, noStat, fileProj, readyDelay */
const mkShell = cfg => ({ content: `(${function (cfg) {
  const calls = { save: [], unbind: 0, read: [], bind: [] }; window.__calls = calls; window.__sig = '100:5';
  const nop = () => Promise.resolve(null);
  const ns = o => new Proxy(o, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' && k !== 'then' ? (() => Promise.resolve(null)) : undefined)) });
  const path = cfg.path === undefined ? '/home/u/novel.vnmap' : cfg.path;
  try {
    if (!sessionStorage.getItem('pf7')) {
      sessionStorage.setItem('pf7', '1');
      if (cfg.seed) localStorage.setItem('vnmap.project.v1', JSON.stringify(cfg.seed));
      if (cfg.marker) localStorage.setItem('vnmap.desk.disk', JSON.stringify(cfg.marker));
      if (cfg.share) localStorage.setItem('vnmap.share.' + path, '1');
    }
  } catch (e) { }
  if (cfg.quota) {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vnmap.project.v1' && String(v).length > 5000) { const e = new Error('quota'); e.name = 'QuotaExceededError'; e.code = 22; throw e; } return orig.call(this, k, v); };
  }
  const fileProj = cfg.fileProj || { v: 1, uid: 'vn_filefilefilefile01', name: 'Файловый проект', nodes: [{ id: 'n1', type: 'chapter', title: 'Из файла', x: 10, y: 10, files: [] }, { id: 'n2', type: 'chapter', title: 'Вторая', x: 300, y: 10, files: [] }, { id: 'n3', type: 'chapter', title: 'Третья', x: 600, y: 10, files: [] }], edges: [] };
  const D = {
    isDesktop: true, platform: 'linux', version: '1.7.41', bridge: 12, frameless: false,
    onCommand() { }, onOpenFile() { }, setLang: nop, setState: nop, unbind: async () => { calls.unbind++; return true; }, bind: async p => { calls.bind.push(p); return p; },
    ready: () => new Promise(r => setTimeout(() => r({ version: '1.7.41', path, launcher: !!cfg.launcher }), cfg.readyDelay || 300)), openExternal: nop, recent: async () => [],
    readPath: async p => { calls.read.push(p); if (cfg.missing) return null; return { bytes: new TextEncoder().encode(JSON.stringify(fileProj)), name: 'novel.vnmap', path: p }; },
    saveProject: async (name, bytes) => { calls.save.push({ name, text: new TextDecoder().decode(bytes).slice(0, 4000) }); window.__sig = '200:' + calls.save.length; return { path, name: 'novel.vnmap' }; },
    win: ns({ info: () => Promise.resolve({ h: 15, platform: 'linux' }) }), sat: ns({ tools: [] }), gd: ns({ status: () => Promise.resolve({ signedIn: false }) }), update: ns({}), shellUpdate: ns({ onProgress: () => () => { } }),
  };
  if (!cfg.noStat) D.stat = async () => ({ sig: window.__sig });
  window.vnDesktop = ns(D);
}})(${JSON.stringify(cfg)});` });

const SEED = { v: 1, uid: 'vn_mymymymymymymy0001', name: 'Мой проект в программе', nodes: [{ id: 'a1', type: 'chapter', title: 'Глава А', x: 10, y: 10, files: [] }], edges: [] };
const MARK = sig => ({ path: '/home/u/novel.vnmap', sig });
const saveNames = s => s.map(c => (c.text.match(/"name": ?"([^"]*)"/) || [])[1] + (c.text.includes('ПРАВКА') ? '+правка' : ''));

(async () => {
  /* ====================== 1) память мини-Lint при сборке ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const r = await ev(async () => {
      window.confirm = () => true; window.prompt = () => ''; window.alert = () => { };
      /* 120 глав по 40 строк, в части — настоящие находки: незакрытый тег, имя не задано, «[имя]» не задано */
      for (let i = 0; i < 120; i++) {
        const lines = ['label pad_' + i + ':'];
        for (let k = 0; k < 36; k++) lines.push('    e "Строка ' + k + ' главы ' + i + '"');
        if (i % 10 === 0) { lines.push('    e "Тег {b}не закрыт"'); lines.push('    if no_such_flag_' + i + ' > 1:'); lines.push('        e "Привет, [no_such_name_' + i + ']"'); }
        lines.push('    return');
        P.nodes.push(normalize({ nodes: [{ id: 'n_pad' + i, type: 'chapter', title: 'Глава ' + i, x: (i % 12) * 80, y: 900 + Math.floor(i / 12) * 80, files: [{ id: 'f_pad' + i, title: 'Файл ' + i, script: lines.join('\n') }] }] }).nodes[0]);
      }
      reindex();
      const sig = res => JSON.stringify(res.items.map(x => [x.level, x.msg, x.nodeId, x.fileId, x.line, !!x.fix]));
      const o = {}; let calls = 0; const orig = window.mlLint; window.mlLint = (...a) => { calls++; return orig(...a); };
      ML_MEMO.clear();
      calls = 0; let t0 = performance.now(); const a = compileProject(); o.t1 = Math.round(performance.now() - t0); o.c1 = calls;
      calls = 0; t0 = performance.now(); const b = compileProject(); o.t2 = Math.round(performance.now() - t0); o.c2 = calls;
      o.same = sig(a) === sig(b); o.n = a.items.length; o.lint = a.items.filter(x => /тег|не задано|нет в проекте|Тег/i.test(x.msg)).length;
      /* правим одну главу так, чтобы новых имён не появилось */
      const f = P.nodes.find(n => n.id === 'n_pad5').files[0]; f.script += '\n    e "Ещё одна строка"';
      calls = 0; const c = compileProject(); o.c3 = calls;
      ML_MEMO.clear(); const d = compileProject(); o.sameEdit = sig(c) === sig(d);
      /* появилось новое известное имя: находки «имя не задано» и «[имя]» считаются заново и совпадают с полным пересчётом */
      P.vars.push({ id: 'v_zz', name: 'no_such_name_10', type: 'raw', value: '1' }); reindex();
      const e1 = compileProject(); ML_MEMO.clear(); const e2 = compileProject(); o.sameVar = sig(e1) === sig(e2); o.dropped = a.items.length - e1.items.length;
      /* замечания получили копии: отчёт, переписавший строку, не портит запомненное */
      ML_MEMO.clear(); compileProject(); const g1 = sig(compileProject()), g2 = sig(compileProject()); o.stable = g1 === g2;
      window.mlLint = orig;
      return o;
    });
    ok(r.n > 0 && r.lint > 0, 'в проверочном проекте есть настоящие находки мини-Lint (' + r.n + ' замечаний)', r);
    ok(r.c1 >= 120 * 3 - 5, 'первая сборка разбирает каждую главу по разу в каждом из трёх проходов (' + r.c1 + ' вызовов)', r.c1);
    ok(r.c2 === 0, 'вторая сборка без правок не разбирает ни одной главы (было ' + r.c1 + ' вызовов, стало ' + r.c2 + ')', r.c2);
    ok(r.same, 'замечания второй сборки те же, что у первой', r);
    ok(r.c3 > 0 && r.c3 <= 3, 'после правки одной главы разбирается только она (' + r.c3 + ' вызова вместо ' + r.c1 + ')', r.c3);
    ok(r.sameEdit, 'после правки замечания совпадают с полным пересчётом', r);
    ok(r.sameVar && r.dropped >= 0, 'появилось новое известное имя: замечания совпадают с полным пересчётом (одно «имя не задано» ушло)', r);
    ok(r.stable, 'повторные сборки дают один и тот же отчёт (копии находок, а не общие объекты)', r);
    console.log('  (время сборки на 120 главах: первая ' + r.t1 + ' мс, вторая ' + r.t2 + ' мс)');
    ok(errors.length === 0, 'ошибок в консоли нет (память мини-Lint)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 2) программа для компьютера: пример и файл, большой проект ====================== */
  {
    /* S1: в памяти браузера проекта нет, оболочка помнит файл, стартового экрана нет → открывается файл, пример не записывается */
    let { page, errors, close } = await launch({ init: mkShell({}) });
    let ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(1800);
    let s = await ev(() => ({ name: P.name, nodes: P.nodes.length, path: DS.path, read: window.__calls.read.length }));
    ok(s.name === 'Файловый проект' && s.nodes === 3 && s.path === '/home/u/novel.vnmap' && s.read === 1, 'нет проекта в памяти, нет стартового экрана: открыт файл прошлого сеанса и привязан', s);
    await ev(() => { P.nodes[0].title += ' ПРАВКА'; commit(true); });
    await page.waitForTimeout(3600);
    s = await ev(() => window.__calls.save);
    ok(JSON.stringify(saveNames(s)) === '["Файловый проект+правка"]', 'в файл записан проект из файла с правкой, а не пример', saveNames(s));
    await close();

    /* S2: то же, но стартовый экран — пример не привязан, файл не тронут */
    ({ page, errors, close } = await launch({ init: mkShell({ launcher: true }) }));
    ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(1800);
    s = await ev(() => ({ path: DS.path, unbind: window.__calls.unbind, first: UI.firstRun }));
    ok(s.first && s.path === '' && s.unbind >= 1, 'стартовый экран: нетронутый пример не привязан к файлу прошлого сеанса, привязка в оболочке снята', s);
    await ev(() => { P.nodes[0].title += ' ПРАВКА'; commit(true); });
    await page.waitForTimeout(3600);
    s = await ev(() => window.__calls.save.length);
    ok(s === 0, 'правка примера ничего не записывает в файл', s);
    await close();

    /* S3: файл прошлого сеанса исчез */
    ({ page, errors, close } = await launch({ init: mkShell({ missing: true }) }));
    ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(1800);
    s = await ev(() => ({ name: P.name, path: DS.path, unbind: window.__calls.unbind, read: window.__calls.read.length }));
    ok(s.name.startsWith('Осенний') && s.path === '' && s.unbind >= 1 && s.read === 1, 'файл исчез: остаётся пример без привязки', s);
    await close();

    /* S4: проект в памяти есть — всё как раньше */
    ({ page, errors, close } = await launch({ init: mkShell({ seed: SEED }) }));
    ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(1800);
    s = await ev(() => ({ name: P.name, path: DS.path, read: window.__calls.read.length, unbind: window.__calls.unbind }));
    ok(s.name === 'Мой проект в программе' && s.path === '/home/u/novel.vnmap' && s.read === 0 && s.unbind === 0, 'проект в памяти браузера есть: он остаётся и привязан к файлу, как раньше', s);
    await close();

    /* Q1: проект не помещается в память браузера, но идёт в привязанный файл */
    ({ page, errors, close } = await launch({ init: mkShell({ quota: true, seed: SEED }) }));
    ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(1500);
    await ev(() => { P.name = 'Большой ' + 'x'.repeat(6000); commit(true); });
    await page.waitForTimeout(3800);
    s = await ev(() => ({ state: UI.saveState, why: UI.saveWhy, stale: UI.lsStale, badge: document.querySelector('#save-badge').textContent, tip: document.querySelector('#save-badge').getAttribute('data-tip'), toasts: [...document.querySelectorAll('.toast')].map(x => x.textContent).join(' | '), ls: localStorage.getItem('vnmap.project.v1'), saves: window.__calls.save.length }));
    ok(s.state === 'saved' && s.why === 'file' && s.badge === 'Сохранено', 'не помещается в память, но идёт в файл: метка «Сохранено», а не «Не сохранено»', s);
    ok(!/кончилось место/.test(s.toasts), 'сообщения «в хранилище браузера кончилось место» нет', s.toasts);
    ok(/не помещается в память программы/.test(s.tip) && /novel\.vnmap/.test(s.tip), 'подсказка метки объясняет, что проект сохраняется в файл «novel.vnmap» сам', s.tip);
    ok(s.saves >= 1 && s.ls === null, 'файл записан, устаревшая копия в памяти браузера убрана (при запуске она не подменит файл)', { saves: s.saves, ls: s.ls && s.ls.length });
    await close();

    /* Q2: то же без файла — предупреждение остаётся */
    ({ page, errors, close } = await launch({ init: mkShell({ quota: true, seed: SEED, path: '' }) }));
    ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(1500);
    await ev(() => { P.name = 'Большой ' + 'x'.repeat(6000); commit(true); });
    await page.waitForTimeout(3800);
    s = await ev(() => ({ state: UI.saveState, why: UI.saveWhy, badge: document.querySelector('#save-badge').textContent, toasts: [...document.querySelectorAll('.toast')].map(x => x.textContent).join(' | ') }));
    ok(s.state === 'error' && s.why === 'quota' && s.badge === 'Не сохранено' && /кончилось место/.test(s.toasts), 'проект не привязан к файлу: «Не сохранено» и предупреждение про место остаются', s);
    await close();
  }

  /* ====================== 3) файл изменили вне программы ====================== */
  {
    const cases = [
      ['метка совпала', { seed: SEED, marker: MARK('100:5') }, null, { dlg: false, name: 'Мой проект в программе', path: true, saved: ['Мой проект в программе+правка'] }],
      ['файл изменён, берём версию из файла', { seed: SEED, marker: MARK('99:1') }, 'dd-file', { dlg: true, name: 'Файловый проект', path: true, saved: ['Файловый проект+правка'] }],
      ['файл изменён, оставляем версию программы', { seed: SEED, marker: MARK('99:1') }, 'dd-mine', { dlg: true, name: 'Мой проект в программе', path: true, saved: ['Мой проект в программе+правка'] }],
      ['файл изменён, решим позже', { seed: SEED, marker: MARK('99:1') }, 'dd-later', { dlg: true, name: 'Мой проект в программе', path: false, saved: [] }],
      ['файл изменён, Esc', { seed: SEED, marker: MARK('99:1') }, 'ESC', { dlg: true, name: 'Мой проект в программе', path: false, saved: [] }],
      ['файл тронут, содержимое то же', { seed: SEED, marker: MARK('99:1'), fileProj: SEED }, null, { dlg: false, name: 'Мой проект в программе', path: true, saved: ['Мой проект в программе+правка'] }],
      ['метки ещё не было', { seed: SEED }, null, { dlg: false, name: 'Мой проект в программе', path: true, saved: ['Мой проект в программе+правка'] }],
      ['общий файл (слияние само)', { seed: SEED, marker: MARK('99:1'), share: 1 }, null, { dlg: false, name: 'Мой проект в программе', path: true, saved: ['Мой проект в программе+правка'] }],
      ['старая оболочка без stat', { seed: SEED, marker: MARK('99:1'), noStat: 1 }, null, { dlg: false, name: 'Мой проект в программе', path: true, saved: ['Мой проект в программе+правка'] }],
    ];
    for (const [name, cfg, act, exp] of cases) {
      const { page, errors, close } = await launch({ init: mkShell(Object.assign({ readyDelay: 3600 }, cfg)) });
      const ev = (f, a) => page.evaluate(f, a);
      await page.waitForTimeout(4400);
      const dlg = await ev(() => { const m = document.querySelector('.modal'); return m ? { label: m.getAttribute('aria-label'), role: m.getAttribute('role'), btns: [...m.querySelectorAll('button')].map(b => b.id) } : null; });
      if (act === 'ESC') { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
      else if (act) { await page.click('#' + act); await page.waitForTimeout(1000); }
      await ev(() => { P.nodes[0].title += ' ПРАВКА'; commit(true); });
      await page.waitForTimeout(3600);
      const s = await ev(() => ({ name: P.name, path: !!DS.path, saves: window.__calls.save, marker: localStorage.getItem('vnmap.desk.disk'), modals: document.querySelectorAll('.modal').length }));
      ok(!!dlg === exp.dlg, name + ': окно выбора ' + (exp.dlg ? 'показано' : 'не показано'), dlg);
      if (exp.dlg) ok(dlg && dlg.role === 'dialog' && dlg.label === 'Файл изменили вне программы' && dlg.btns.join() === 'dd-later,dd-mine,dd-file', name + ': у окна название и три кнопки', dlg);
      ok(s.name === exp.name && s.path === exp.path && JSON.stringify(saveNames(s.saves)) === JSON.stringify(exp.saved), name + ': проект «' + exp.name + '», привязка ' + (exp.path ? 'есть' : 'снята') + ', записи в файл ' + JSON.stringify(exp.saved), { name: s.name, path: s.path, saves: saveNames(s.saves) });
      if (exp.path && exp.saved.length) {
        const noStat = !!cfg.noStat;
        ok(noStat ? /"sig":"99:1"/.test(s.marker || '') : /"sig":"200:1"/.test(s.marker || ''), name + (noStat ? ': без stat метка не трогается' : ': после записи метка файла обновлена'), s.marker);
      }
      ok(errors.length === 0, name + ': ошибок в консоли нет', errors.slice(0, 2));
      await close();
    }
  }

  /* ====================== 4) названия крестиков и полей ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => false; window.prompt = () => ''; window.alert = () => { }; uiCfg().mode = 'pro'; buildChrome(); renderAll(); });
    const closeAll = () => ev(async () => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise(r => setTimeout(r, 150)); MODALS.length = 0; document.querySelectorAll('.backdrop').forEach(b => b.remove()); });
    const open = re => ev(async re => { const i = palCommands().findIndex(c => new RegExp(re).test(c.title)); await palCommands()[i].run(); await new Promise(r => setTimeout(r, 900)); }, re);
    await open('^Реестр: Спрайты');
    let r = await ev(() => { const m = [...document.querySelectorAll('.modal')].pop(); const xs = [...m.querySelectorAll('.chip-x')]; return { n: xs.length, labels: xs.map(b => b.getAttribute('aria-label')), chipText: xs.map(b => b.parentElement.textContent.trim()) }; });
    ok(r.n >= 4 && r.labels.every((l, i) => l === 'Убрать «' + r.chipText[i] + '»'), 'в «Реестр: Спрайты» у каждого крестика на фишке название «Убрать «выражение»» (' + r.n + ' шт.)', r.labels.slice(0, 4));
    await closeAll();
    await open('^Реестр: Переменные');
    r = await ev(() => { const m = [...document.querySelectorAll('.modal')].pop(); const f = [...m.querySelectorAll('input')].filter(i => i.getAttribute('placeholder') === '0'); return { n: f.length, labels: f.map(i => i.getAttribute('aria-label')) }; });
    ok(r.n >= 1 && r.labels.every(l => l && l.length > 3), 'поле с подсказкой «0» названо по строке («Начальное значение»), а не числом', r);
    await closeAll();
    /* фишка с явной подсказкой тоже получает название с её текстом */
    r = await ev(async () => {
      const chip = h('span', { class: 'chip on static' }, 'вариант', h('button', { class: 'chip-x', 'data-tip': 'Убрать', onclick: () => { } }, icon('x', 11)));
      const box = h('div', { class: 'modal' }, chip); document.body.append(box); await new Promise(r => setTimeout(r, 400));
      const l = chip.querySelector('button').getAttribute('aria-label'); box.remove(); return l;
    });
    ok(r === 'Убрать «вариант»', 'крестик с подсказкой «Убрать» тоже называется с текстом фишки', r);
    r = await ev(async () => {
      const inp = h('input', { class: 'inp', placeholder: 'Введите значение' }), row = h('div', { class: 'field' }, h('div', { class: 'lbl' }, 'Подпись'), inp);
      document.body.append(row); await new Promise(r => setTimeout(r, 400)); const l = inp.getAttribute('aria-label'); row.remove(); return l;
    });
    ok(r === null, 'поле с подсказкой-словом остаётся без выдуманного названия (его заменяет подсказка)', r);
    ok(errors.length === 0, 'ошибок в консоли нет (названия)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 5) закрытие вкладки после неудачной записи ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const r = await ev(() => {
      const fire = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
      const o = { saved: fire() };
      UI.holdSave = true; UI.editedAt = 0; saveNow();
      o.errNoEdit = fire();                                                  // записи нет, но и правок нет
      P.nodes[0].title += ' x'; commit(true);
      o.errEdited = fire();                                                  // правки не записались и не выгружены в файл
      UI.lastBackup = Date.now() + 10;
      o.errExported = fire();                                                // после выгрузки файла вопрос не нужен
      UI.lastBackup = 0; P.nodes[0].title += 'y'; commit(true);
      o.errAgain = fire();
      UI.holdSave = false; saveNow(); o.back = UI.saveState;
      o.okAgain = fire();
      return o;
    });
    ok(r.saved === false && r.errNoEdit === false, 'всё записано, или записи нет, но и правок не было: вкладка закрывается без вопроса', r);
    ok(r.errEdited === true, 'правки не записались и в файл не выгружены: браузер переспросит перед закрытием', r);
    ok(r.errExported === false && r.errAgain === true, 'после выгрузки в файл вопроса нет, после новой правки он снова есть', r);
    ok(r.back === 'saved' && r.okAgain === false, 'запись снова удалась: вопроса нет', r);
    ok(errors.length === 0, 'ошибок в консоли нет (закрытие вкладки)', errors.slice(0, 3));
    await close();
    /* в настольной версии закрытием управляет оболочка */
    const d = await launch({ init: mkShell({ seed: SEED }) });
    await d.page.waitForTimeout(1500);
    const q = await d.page.evaluate(() => { UI.holdSave = true; P.nodes[0].title += ' x'; commit(true); const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return { state: UI.saveState, prevented: e.defaultPrevented }; });
    ok(q.state === 'error' && q.prevented === false, 'в программе для компьютера страница вопроса не задаёт (закрытие ведёт оболочка)', q);
    await d.close();
  }

  /* ====================== 6) выпуск ====================== */
  {
    const { page, errors, close } = await launch();
    const info = await page.evaluate(() => ({ ver: typeof APP_VERSION === 'string' ? APP_VERSION : '' }));
    const num = +(info.ver.split('.')[2] || 0);
    ok(/^1\.7\.\d+$/.test(info.ver) && num >= 82, 'версия страницы не ниже 1.7.82', info.ver);
    const fs = require('fs'), path = require('path');
    const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
    const e = cl.find(x => x.v === '1.7.82');
    ok(e && e.fix.length === 5, 'в журнале изменений 1.7.82 ровно пять пунктов', e && e.fix.length);
    ok(e && e.fix.every(p => p[0] && p[1] && !/[А-Яа-яЁё]/.test(p[1])), 'у каждого пункта есть русский и английский текст, английский без русских букв', e && e.fix.filter(p => !p[1] || /[А-Яа-яЁё]/.test(p[1])));
    const help = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'helptools.js'), 'utf8');
    ok(help.includes('Файл проекта, память, повторная сборка (1.7.82)') && help.includes('Project file, storage, repeat builds (1.7.82)'), 'в справке есть абзац про 1.7.82 (русский и английский)');
    const notes = fs.readFileSync(path.resolve(__dirname, '..', 'release-notes.md'), 'utf8');
    ok(/^## Карта новеллы 1\.7\.82/m.test(notes) && notes.includes('оболочка осталась 1.7.41'), 'в заметках к выпуску 1.7.82 сказано, что новый установщик не нужен', notes.slice(0, 80));
    const vj = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'version.json'), 'utf8'));
    ok(vj.update >= 82 && vj.shell === 41, 'version.json: страница 82, оболочка 41', vj);
    ok(errors.length === 0, 'ошибок в консоли нет (выпуск)', errors.slice(0, 3));
    await close();
  }

  done([]);
})().catch(e => { console.error(e); process.exit(1); });
