'use strict';
/* Проверка обновления на стороне страницы (1.7.39) на подставной оболочке: сколько раз спрашивается GitHub и скачивается архив.
   Запуск: python3 build.py && node tests/upd2.js
   Раньше проверка страницы каждый раз скачивала весь архив (2,8 МБ) и спрашивала GitHub отдельно от проверки оболочки: при открытии
   окна и нажатии «Обновить» это давало 2–3 скачивания. Теперь описание выпуска запрашивается один раз, а архив нужен, только когда
   выпуск новее вашей версии и страница не придёт внутри установщика. */
const { launch, ok, done } = require('./lib.js');

/** Подставная оболочка: считает вызовы; ответы GitHub задаются из страницы через window.__rel / __page / __fail. */
const FAKE = () => {
  const calls = { check: 0, fromUrl: [], apply: [], dl: 0, shApply: 0, info: 0, reset: 0, rollback: 0, satClose: 0, order: [] };
  window.__calls = calls;
  window.__delay = 0;
  window.__fail = {};
  window.__rel = { current: '1.7.38', latest: '1.7.38', tag: 'v1.7.38', newer: false, newLine: false, mode: 'installer', asset: { name: 'VNMap-linux-x86_64.AppImage', size: 1234567 }, size: 1234567, htmlUrl: 'https://github.com/Gamers-U/VNmap/releases/tag/v1.7.38', notes: '### Что нового\n+ проба\n---\n' };
  window.__page = { build: '20261201.1200', version: '1.7.39', cmp: 1, needs: 1, needsShell: false, size: 6659872, sha256: 'ab'.repeat(32), source: 'github.com/vnmap-update.zip' };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const nop = () => Promise.resolve(null);
  const ns = o => new Proxy(o, { get: (t, k) => (k in t ? t[k] : (typeof k === 'string' && k !== 'then' ? (() => Promise.resolve(null)) : undefined)) });
  window.vnDesktop = {
    isDesktop: true, platform: 'linux', version: '1.7.38', bridge: 12, frameless: false,
    onCommand() { }, onOpenFile() { }, setLang: nop, setState: nop, unbind: nop, ready: () => Promise.resolve({ version: '1.7.38' }), openExternal: nop,
    win: ns({ info: () => Promise.resolve({ h: 15, platform: 'linux' }) }), sat: ns({ tools: [], closeAll: async () => { calls.satClose++; calls.order.push('satClose'); return 2; } }), gd: ns({ status: () => Promise.resolve({ signedIn: false }) }), gh: ns({ status: () => Promise.resolve({ hasToken: false, login: '', app: {} }) }), pf: ns({}), snap: ns({}), notify: ns({}), renpy: ns({}), ai: ns({}), hw: ns({}), ol: ns({}),
    update: ns({
      info: () => { calls.info++; return Promise.resolve({ prev: window.__prev || null, active: window.__active || null, bundled: { build: '20261130.2357', version: '1.7.38' }, shell: '1.7.38', electron: '40.0.0', url: '' }); },
      fromUrl: async u => { calls.fromUrl.push(u); await wait(window.__delay); if (window.__fail.fromUrl) throw new Error(window.__fail.fromUrl); return Object.assign({ token: 'tok' + calls.fromUrl.length }, window.__page); },
      apply: async tok => { calls.apply.push(tok); calls.order.push('apply'); return true; },
      rollback: async () => { calls.rollback++; calls.order.push('rollback'); return { build: '20261201.1200', version: '1.7.39' }; },
      reset: async () => { calls.reset++; calls.order.push('reset'); return true; },
    }),
    shellUpdate: {
      check: async () => { calls.check++; await wait(window.__delay); if (window.__fail.check) throw new Error(window.__fail.check); return window.__rel; },
      download: async () => { calls.dl++; return { file: '/tmp/x', name: 'VNMap-linux-x86_64.AppImage', size: 1, verified: true, mode: window.__rel.mode }; },
      apply: async () => { calls.shApply++; return { quit: true }; },
      onProgress: () => () => { },
    },
  };
};

(async () => {
  const { page: p, errors, close } = await launch({ init: FAKE });
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const reset = () => ev(() => {
    window.__calls.check = 0; window.__calls.fromUrl.length = 0; window.__calls.apply.length = 0; window.__calls.dl = 0; window.__calls.shApply = 0; window.__calls.rollback = 0; window.__calls.satClose = 0; window.__calls.order.length = 0; window.__prev = null; window.__active = null;
    window.__fail = {}; window.__delay = 0; UPD_REL.p = null; UPD_REL.at = 0; UPD.cand = null; UPD.avail = null; UPD.shell = null; S.updRepo = ''; S.updChecked = 0; S.updSeen = ''; S.shSeen = '';
    window.__rel.latest = APP_VERSION; window.__rel.current = APP_VERSION; window.__rel.newer = false; window.__rel.newLine = false; window.__rel.mode = 'installer';
    window.__page.cmp = 1; window.__page.needsShell = false; window.__page.version = APP_VERSION.replace(/\d+$/, n => +n + 1);   // по умолчанию найденная страница на единицу новее запущенной
    MODALS.slice().forEach(m => { try { m.close(); } catch (e) { } }); document.querySelectorAll('.backdrop').forEach(b => b.remove());
  });
  const calls = () => ev(() => ({ check: window.__calls.check, fromUrl: window.__calls.fromUrl.length, apply: window.__calls.apply.slice(), dl: window.__calls.dl, shApply: window.__calls.shApply }));
  const settle = ms => p.waitForTimeout(ms || 300);

  console.log('— подключение');
  const wire = await ev(() => ({ desk: !!DESK, up: typeof updRelease === 'function' && typeof updSkipPage === 'function' && typeof updVerCmp === 'function', ver: APP_VERSION, hasSu: !!DESK.shellUpdate }));
  ok(wire.desk && wire.up && wire.hasSu, 'страница видит подставную оболочку и новые функции', wire);
  ok(/^\d+\.\d+\.\d+$/.test(wire.ver), 'у страницы есть номер версии', wire.ver);

  console.log('— сравнение номеров версий');
  const vc = await ev(() => [updVerCmp('1.7.38', '1.7.38'), updVerCmp('v1.8.0', '1.7.99'), updVerCmp('1.7.9', '1.7.38'), updVerCmp('1.7', '1.7.0'), updVerCmp('x', '1.7.0'), updVerCmp('1.7.38', ''), updVerCmp('v2.0.0', '1.99.99')]);
  ok(JSON.stringify(vc) === JSON.stringify([0, 1, -1, 0, null, null, 1]), 'updVerCmp: равные, новее, старее, короткая запись, непонятное', vc);

  console.log('— версия не изменилась: архив не качается');
  await reset();
  let r = await ev(async () => { const x = await updCheckBoth(); return { pg: x.pg, pgErr: !!x.pgErr, su: !!x.su, avail: UPD.avail, cand: UPD.cand, chk: S.updChecked > 0 }; });
  let c = await calls();
  ok(r.pg === null && !r.pgErr && r.su && r.avail === null && r.cand === null, 'страницы нового нет, ошибки нет', r);
  ok(c.check === 1 && c.fromUrl === 0, 'GitHub спрошен один раз, архив не скачан', c);
  ok(r.chk, 'время последней проверки записано');
  r = await ev(async () => { const x = await updCheck(); return { x, avail: UPD.avail }; });
  c = await calls();
  ok(r.x === null && c.fromUrl === 0 && c.check === 1, 'повторная проверка в ту же минуту берёт описание выпуска из памяти', c);
  await ev(() => { window.__rel.latest = '1.0.0'; });
  r = await ev(async () => { await updRelease(true); const x = await updCheck(); return x; });
  c = await calls();
  ok(r === null && c.fromUrl === 0 && c.check === 2, 'выпуск старее установленной версии тоже не качается (принудительный запрос это второй вызов)', c);

  console.log('— вышла новая версия страницы');
  await reset();
  await ev(() => { window.__rel.latest = '1.7.99'; window.__rel.newer = true; });
  r = await ev(async () => { const x = await updCheckBoth(); return { token: x.pg && x.pg.token, avail: !!UPD.avail, shell: !!UPD.shell }; });
  c = await calls();
  ok(r.token === 'tok1' && r.avail && !r.shell, 'найдена новая страница, оболочка не нужна', r);
  ok(c.check === 1 && c.fromUrl === 1, 'один запрос к GitHub и одно скачивание архива', c);

  console.log('— окно «Обновить»: проверка при открытии и кнопка');
  await reset();
  await ev(() => { window.__rel.latest = '1.7.99'; window.__rel.newer = true; window.__page.version = '1.7.99'; openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 });
  await p.waitForFunction(() => !document.querySelector('.upd .upd-busy'), null, { timeout: 5000 });
  await settle(200);
  c = await calls();
  ok(c.check === 1 && c.fromUrl === 1, 'при открытии окна: один запрос и одно скачивание', c);
  const planTxt = await ev(() => (document.querySelector('.upd-plan') || {}).textContent || '');
  ok(/1\.7\.99/.test(planTxt), 'окно пишет, что вышла версия 1.7.99', planTxt.slice(0, 120));
  await ev(() => document.getElementById('upd-go').click());
  await settle(600);
  c = await calls();
  ok(c.apply.length === 1 && c.apply[0] === 'tok1', 'кнопка «Обновить» ставит кандидата из проверки при открытии окна', c);
  ok(c.check === 1 && c.fromUrl === 1, 'после нажатия новых запросов к GitHub и скачиваний нет', c);

  console.log('— кнопка нажата, пока идёт проверка при открытии окна');
  await reset();
  await ev(() => { window.__rel.latest = '1.7.99'; window.__rel.newer = true; window.__delay = 400; openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 });
  await ev(() => document.getElementById('upd-go').click());
  await p.waitForFunction(() => window.__calls.apply.length >= 1, null, { timeout: 8000 });
  c = await calls();
  ok(c.fromUrl === 1 && c.check === 1 && c.apply[0] === 'tok1', 'нажатие ждёт проверку и не качает архив второй раз', c);

  console.log('— после выбора файла или ссылки прежняя проверка недействительна');
  await reset();
  await ev(() => { window.__rel.latest = '1.7.99'; window.__rel.newer = true; openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 });
  await p.waitForFunction(() => !document.querySelector('.upd .upd-busy'), null, { timeout: 5000 });
  const st1 = await ev(() => { const el = document.querySelector('.upd-url input.mono'); return !!el; });
  ok(st1, 'поле ссылки в окне есть');
  await ev(async () => {
    const det = document.querySelector('.upd-other'); if (det) det.open = true;
    const inp = document.querySelectorAll('.upd-url input.mono')[1] || document.querySelector('.upd-url input.mono');
    inp.value = 'https://example.com/x.zip'; inp.dispatchEvent(new Event('input', { bubbles: true }));
    const btn = [...document.querySelectorAll('.upd-other .btn')].find(b => /Скачать|Fetch|Загрузить|Download/i.test(b.textContent)) || document.querySelectorAll('.upd-other .btn')[1];
    btn.click();
  });
  await settle(500);
  const before = await calls();
  await ev(() => document.getElementById('upd-go').click());
  await settle(700);
  c = await calls();
  ok(c.fromUrl > before.fromUrl, 'после «своей» ссылки кнопка «Обновить» проверяет GitHub заново (кандидат оболочки теперь другой)', [before, c]);

  console.log('— вышла новая оболочка (новая линия, ставится сама)');
  await reset();
  await ev(() => { Object.assign(window.__rel, { latest: '1.8.0', tag: 'v1.8.0', newer: true, newLine: true, mode: 'installer' }); });
  r = await ev(async () => { const x = await updCheckBoth(); return { pg: x.pg, shell: !!UPD.shell, plan: (() => { const q = updPlan(x.pg, x.su); return { shAuto: q.shAuto, doPage: q.doPage, any: q.any }; })() }; });
  c = await calls();
  ok(r.pg === null && r.shell && r.plan.shAuto && !r.plan.doPage && r.plan.any, 'оболочка нужна и ставится сама, страница не нужна отдельно', r);
  ok(c.fromUrl === 0, 'архив страницы не качается: страница приходит внутри установщика', c);
  await ev(() => { openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 });
  await p.waitForFunction(() => !document.querySelector('.upd .upd-busy'), null, { timeout: 5000 });
  await ev(() => document.getElementById('upd-go').click());
  await p.waitForFunction(() => window.__calls.shApply >= 1, null, { timeout: 8000 });
  c = await calls();
  ok(c.dl === 1 && c.shApply === 1 && c.apply.length === 0 && c.fromUrl === 0, 'скачан установщик и запущена замена, архив страницы не трогали', c);

  console.log('— новая оболочка, которую человек ставит сам (portable): страница обновляется сразу');
  await reset();
  await ev(() => { Object.assign(window.__rel, { latest: '1.8.0', tag: 'v1.8.0', newer: true, newLine: true, mode: 'portable' }); });
  r = await ev(async () => { const x = await updCheckBoth(); const q = updPlan(x.pg, x.su); return { tok: x.pg && x.pg.token, shFile: q.shFile, doPage: q.doPage }; });
  c = await calls();
  ok(r.tok === 'tok1' && r.shFile && r.doPage && c.fromUrl === 1, 'файл оболочки скачивается, страница тоже проверена один раз', [r, c]);

  console.log('— сбой одной из проверок не мешает другой');
  await reset();
  await ev(() => { window.__fail.check = 'su-net'; window.__rel.latest = '1.7.99'; });
  r = await ev(async () => { const x = await updCheckBoth(); return { tok: x.pg && x.pg.token, suErr: x.suErr && x.suErr.message, su: x.su }; });
  c = await calls();
  ok(r.tok === 'tok1' && r.suErr === 'su-net' && r.su === null, 'GitHub не ответил оболочке: страница проверяется по-старому (скачиванием архива)', r);
  ok(c.fromUrl === 1, 'архив скачан один раз', c);
  await reset();
  await ev(() => { window.__fail.fromUrl = 'http-fail'; window.__rel.latest = '1.7.99'; window.__rel.newer = true; });
  r = await ev(async () => { const x = await updCheckBoth(); return { pg: x.pg, pgErr: x.pgErr && x.pgErr.message, su: !!x.su }; });
  ok(r.pg === null && r.pgErr === 'http-fail' && r.su, 'архив не скачался: ошибка страницы видна, оболочка проверена', r);
  await reset();
  await ev(() => { window.__fail.check = 'su-http'; window.__fail.fromUrl = 'http-fail'; });
  r = await ev(async () => { const x = await updCheckBoth(); return { pg: x.pg, pgErr: !!x.pgErr, suErr: !!x.suErr }; });
  ok(r.pg === null && r.pgErr && r.suErr, 'обе проверки упали: обе ошибки переданы окну', r);
  await reset();
  await ev(() => { window.__fail.check = 'su-http'; });
  await ev(async () => { try { await updRelease(true); } catch (e) { } });
  await ev(() => { window.__fail = {}; });
  const memo = await ev(async () => { const a = await updRelease(); return !!a; });
  ok(memo, 'сбой запроса не запоминается: следующий запрос пробует снова');

  console.log('— прочее');
  await reset();
  await ev(() => { S.updRepo = 'someone/else'; });
  r = await ev(async () => { const x = await updCheckBoth(); return { tok: x.pg && x.pg.token }; });
  c = await calls();
  ok(r.tok === 'tok1' && c.fromUrl === 1, 'чужой репозиторий: описание выпуска оболочки к нему не относится, архив скачивается как раньше', [r, c]);
  await reset();
  await ev(() => { const s = DESK.shellUpdate; window.__saveSu = s; DESK.shellUpdate = undefined; });
  r = await ev(async () => { const x = await updCheckBoth(); return { tok: x.pg && x.pg.token, su: x.su }; });
  c = await calls();
  ok(r.tok === 'tok1' && r.su === null && c.fromUrl === 1 && c.check === 0, 'старая оболочка без обновления оболочки: работает как раньше', [r, c]);
  await ev(() => { DESK.shellUpdate = window.__saveSu; });
  await reset();
  await ev(() => { window.__page.cmp = 0; window.__page.version = APP_VERSION; window.__rel.latest = '1.7.99'; });
  r = await ev(async () => { const x = await updCheckBoth(); return { avail: UPD.avail, pg: !!x.pg }; });
  ok(r.pg && r.avail === null, 'архив той же сборки: найден, но «обновление доступно» не показывается', r);

  console.log('— сравнение: сначала номер версии, потом отметка сборки (1.7.40)');
  const cm = await ev(() => {
    const cur = APP_VERSION, next = cur.replace(/\d+$/, n => +n + 1), prev = cur.replace(/\d+$/, n => Math.max(0, +n - 1));
    return [
      updCmp({ version: next, cmp: -1 }),            // номер новее, отметка старее: новее
      updCmp({ version: prev, cmp: 1 }),             // номер старее, отметка новее: старее
      updCmp({ version: cur, cmp: 1 }),              // номер тот же, отметка новее: пересобранный выпуск, новее
      updCmp({ version: cur, cmp: 0 }),              // номер и отметка те же: та же сборка
      updCmp({ version: cur, cmp: -1 }),             // номер тот же, отметка старее
      updCmp({ cmp: 1 }), updCmp({ cmp: -1 }),       // номера нет (свой файл): по отметке
      updCmp({ version: 'abc', cmp: 1 }),            // номер непонятный: по отметке
      updCmp(null), updCmp({}),                      // нечего сравнивать: «та же»
      updCmp({ version: 'v' + next, cmp: -1 }),      // с буквой v
    ];
  });
  ok(JSON.stringify(cm) === JSON.stringify([1, -1, 1, 0, -1, 1, -1, 1, 0, 0, 1]), 'updCmp: номер важнее отметки, при равных номерах решает отметка', cm);
  const fx = await ev(() => { const a = { version: APP_VERSION, cmp: 1 }; const b = updFix(a); const n = updFix(null); return [b === a, a.cmp, n]; });
  ok(fx[0] && fx[1] === 1 && fx[2] === null, 'updFix правит cmp у самого найденного объекта и пропускает пустой', fx);
  for (const [name, ver, shellCmp, avail, cmp] of [
    ['версия новее, а отметка старее: предлагается', 'next', -1, true, 1],
    ['версия старее, а отметка новее: не предлагается', 'prev', 1, false, -1],
    ['та же версия, отметка новее (выпуск пересобран): предлагается', 'cur', 1, true, 1],
    ['та же версия и та же отметка: не предлагается', 'cur', 0, false, 0],
    ['номера у сборки нет: решает отметка', '', 1, true, 1]]) {
    await reset();
    await ev(([v, sc]) => {
      const cur = APP_VERSION;
      window.__page.version = v === 'next' ? cur.replace(/\d+$/, n => +n + 1) : v === 'prev' ? cur.replace(/\d+$/, n => Math.max(0, +n - 1)) : v === 'cur' ? cur : '';
      window.__page.cmp = sc;
    }, [ver, shellCmp]);
    const r2 = await ev(async () => { const x = await updCheck({ su: null }); return { cmp: x && x.cmp, avail: !!UPD.avail }; });
    ok(r2.cmp === cmp && r2.avail === avail, name, r2);
  }
  await reset();
  await ev(() => { window.__page.version = APP_VERSION.replace(/\d+$/, n => +n + 1); window.__page.cmp = -1; window.__rel.latest = window.__page.version; window.__rel.newer = true; });
  r = await ev(async () => { const x = await updCheckBoth(); return { pg: x.pg && x.pg.cmp, avail: !!UPD.avail }; });
  ok(r.pg === 1 && r.avail, 'через «Обновить»: версия новее при старой отметке тоже ставится', r);

  console.log('— откат на прошлое обновление и закрытие окон (1.7.41)');
  const dlgTxt = () => ev(() => (document.querySelector('.upd-m') || {}).innerText || '');
  const btnTxt = () => ev(() => [...document.querySelectorAll('.upd-m button')].map(b => b.textContent.trim()));
  await reset();
  await ev(() => { window.__prev = { build: '20261201.1200', version: '1.7.39', needs: 1 }; window.__active = { build: '20261201.1300', version: '1.7.40', needs: 1, source: 'x', time: new Date().toISOString(), booted: true }; openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 });
  await settle(300);
  let bt = await btnTxt();
  ok(bt.some(x => /Вернуться на предыдущую \(1\.7\.39\)/.test(x)) && bt.some(x => /Вернуть встроенную/.test(x)), 'есть запасное обновление: две кнопки, «предыдущая (1.7.39)» и «встроенная»', bt);
  await ev(() => { window.__confirmed = []; window.__confirm0 = confirmDlg; confirmDlg = async o => { window.__confirmed.push(o && o.title); return true; }; });
  await ev(() => [...document.querySelectorAll('.upd-m button')].find(b => /Вернуться на предыдущую/.test(b.textContent)).click());
  await p.waitForFunction(() => window.__calls.rollback >= 1, null, { timeout: 5000 });
  const cf = await ev(() => ({ asked: window.__confirmed, order: window.__calls.order.slice(), roll: window.__calls.rollback }));
  ok(/1\.7\.39/.test(cf.asked[0] || '') && cf.roll === 1, 'перед возвратом спрашивает подтверждение с номером версии, возврат вызван один раз', cf);
  ok(JSON.stringify(cf.order) === '["satClose","rollback"]', 'сначала закрываются окна второго монитора, потом идёт возврат', cf.order);
  await ev(() => { MODALS.slice().forEach(m => { try { m.close(); } catch (e) { } }); });
  await ev(() => { window.__calls.order.length = 0; window.__calls.rollback = 0; window.__calls.satClose = 0; window.__calls.reset = 0; });
  await ev(() => { openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 }); await settle(300);
  await ev(() => [...document.querySelectorAll('.upd-m button')].find(b => /Вернуть встроенную/.test(b.textContent)).click());
  await p.waitForFunction(() => window.__calls.reset >= 1, null, { timeout: 5000 });
  ok(JSON.stringify(await ev(() => window.__calls.order.slice())) === '["satClose","reset"]', 'возврат на встроенную тоже сначала закрывает вынесенные окна');
  await ev(() => { confirmDlg = window.__confirm0; });
  await reset();
  await ev(() => { window.__prev = null; window.__active = { build: '20261201.1300', version: '1.7.40', needs: 1, source: 'x', time: new Date().toISOString(), booted: true }; openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 }); await settle(300);
  bt = await btnTxt();
  ok(!bt.some(x => /предыдущую/.test(x)) && bt.some(x => /Вернуть встроенную/.test(x)), 'запасного обновления нет: кнопки «предыдущая» нет, «встроенная» есть', bt);
  await reset();
  await ev(() => { window.__prev = { build: '20261201.1200', version: '1.7.39', needs: 1 }; window.__saveRb = DESK.update.rollback; delete DESK.update.rollback; DESK.update.rollback = undefined; openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 }); await settle(300);
  bt = await btnTxt();
  ok(!bt.some(x => /предыдущую/.test(x)), 'старая оболочка без отката: кнопки «предыдущая» нет, ошибки нет');
  await ev(() => { DESK.update.rollback = window.__saveRb; });
  await reset();
  const noApi = await ev(async () => {
    const closeAll = DESK.sat.closeAll, was = SAT.tool;
    DESK.sat.closeAll = undefined; const a = await satCloseForUpdate();
    DESK.sat.closeAll = closeAll; SAT.tool = 'text'; const b = await satCloseForUpdate(); SAT.tool = was;
    DESK.sat.closeAll = async () => { throw new Error('boom'); }; const c = await satCloseForUpdate(); DESK.sat.closeAll = closeAll;
    return [a, b, c, await satCloseForUpdate()];
  });
  ok(JSON.stringify(noApi) === '[0,0,0,2]', 'закрытие окон: старая оболочка, само вынесенное окно и сбой дают 0 без ошибки; при обычной работе число закрытых', noApi);

  console.log('— сообщения после запуска (откат, возврат)');
  const msgs = await ev(() => {
    const out = []; const was = toast; toast = (m) => { out.push(m); };
    deskNotice({ back: '20261201.1200', version: '1.7.39' });
    deskNotice({ rolledBack: '20261201.1300', version: '1.7.40', to: { build: '20261201.1200', version: '1.7.39' } });
    deskNotice({ rolledBack: '20261201.1300', version: '1.7.40', to: null });
    deskNotice({ rolledBack: '20261201.1300', version: '1.7.40', to: { build: '20261201.1200', version: '1.7.39' }, auto: true });
    deskNotice({ rolledBack: '20261201.1300', version: '1.7.40', to: null, auto: true });
    deskNotice({ updated: '20261201.1300', version: '1.7.40' }); deskNotice({ reset: true });
    toast = was; return out;
  });
  ok(/Вернулась предыдущая версия 1\.7\.39/.test(msgs[0]), 'после возврата: «Вернулась предыдущая версия 1.7.39»', msgs[0]);
  ok(/не запустилось.*вернулась предыдущая версия 1\.7\.39/.test(msgs[1]), 'при запуске не пошло, есть запасное: сказано, какая версия вернулась', msgs[1]);
  ok(/не запустилось.*встроенная/.test(msgs[2]), 'при запуске не пошло, запасного нет: работает встроенная', msgs[2]);
  ok(/не откликнулась за 20 секунд.*вернулась предыдущая версия 1\.7\.39/.test(msgs[3]) && /не откликнулась за 20 секунд.*встроенная/.test(msgs[4]), 'страж запуска: сообщения про «не откликнулась за 20 секунд» (с запасным и без)', [msgs[3], msgs[4]]);
  ok(msgs.length === 7 && /обновлена/.test(msgs[5]) && /встроенная/.test(msgs[6]), 'прежние сообщения (обновлено, вернулась встроенная) на месте', msgs.length);

  console.log('— лимит GitHub и сумма');
  const rate = await ev(() => {
    const soon = Math.floor(Date.now() / 1000) + 1800, hh = new Date(soon * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return { a: suErr(new Error('su-rate:' + soon)), b: suErr(new Error("Error invoking remote method 'su:check': Error: su-rate")), c: suErr(new Error('su-http')), hh };
  });
  ok(/GitHub временно ограничил/.test(rate.a) && rate.a.includes(rate.hh) && /60 в час/.test(rate.a), 'su-rate со временем: сказано про лимит и «после ЧЧ:ММ»', rate.a);
  ok(/позже/.test(rate.b) && !/su-rate/.test(rate.b), 'su-rate без времени (через мост): «позже», без кода ошибки', rate.b);
  ok(/не отдал файл/.test(rate.c), 'обычная ошибка GitHub прежняя', rate.c);
  await reset();
  await ev(() => { window.__page.verified = true; openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 }); await settle(300);
  await ev(() => { document.querySelector('.upd-other').open = true; });
  await p.fill('.upd-other .upd-url input.mono:not(.sm)', 'https://github.com/Gamers-U/VNmap'); await p.getByRole('button', { name: 'Скачать и проверить' }).click();
  await p.waitForSelector('.upd-cand', { timeout: 5000 });
  ok(await ev(() => !!document.querySelector('.upd-cand .upd-ver')), 'сумма сверена с GitHub: в найденной сборке есть пометка');
  await ev(() => { window.__page.verified = false; MODALS.slice().forEach(m => { try { m.close(); } catch (e) { } }); document.querySelectorAll('.backdrop').forEach(b => b.remove()); openUpdateDialog(); });
  await p.waitForSelector('#upd-go', { timeout: 5000 }); await settle(300);
  await ev(() => { document.querySelector('.upd-other').open = true; });
  await p.fill('.upd-other .upd-url input.mono:not(.sm)', 'https://example.com/x.zip'); await p.getByRole('button', { name: 'Скачать и проверить' }).click();
  await p.waitForSelector('.upd-cand', { timeout: 5000 });
  ok(await ev(() => !document.querySelector('.upd-cand .upd-ver')), 'чужой адрес без суммы GitHub: пометки нет');
  await reset();

  console.log('— тихая проверка при запуске');
  await reset();
  await ev(() => { window.__rel.latest = '1.7.99'; window.__rel.newer = true; S.updChecked = 0; updAutoStart(); updShellAuto(); });
  await p.waitForFunction(() => window.__calls.fromUrl.length >= 1, null, { timeout: 12000 });
  await settle(3500);
  c = await calls();
  const seen = await ev(() => ({ avail: !!UPD.avail, seen: S.updSeen }));
  ok(c.check === 1 && c.fromUrl === 1, 'при запуске страница и оболочка вместе делают один запрос и одно скачивание', c);
  ok(seen.avail && seen.seen === '20261201.1200', 'сообщение о новой версии запомнено один раз на сборку', seen);
  await reset();
  await ev(() => { S.updChecked = 0; updAutoStart(); updShellAuto(); });
  await settle(10500);
  c = await calls();
  ok(c.check === 1 && c.fromUrl === 0, 'при запуске без новой версии: один запрос, архив не качается', c);

  done(errors);
  await close();
})().catch(e => { console.log('СБОЙ ТЕСТА', e); process.exit(2); });
