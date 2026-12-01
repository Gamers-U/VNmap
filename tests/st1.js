'use strict';
/* «Место в хранилище браузера» (1.7.44): подсчёт, уровни, самоуборка при нехватке места, предупреждения, подпись «Не сохранено», «Диагностика».
   Запуск: python3 build.py && node tests/st1.js */
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— подсчёт и уровни');
  ok(await ev(() => ['stoInfo', 'stoLevel', 'stoMB', 'stoName', 'stoWatch', 'stoMakeRoom', 'stoDiagRows', 'lsQuotaErr'].every(n => typeof window[n] === 'function' || (() => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })())), 'функции модуля на месте');
  const a = await ev(() => {
    localStorage.setItem('zz.a', 'x'.repeat(1000)); localStorage.setItem('zz.b', 'y'.repeat(300));
    const i = stoInfo(); let sum = 0; for (let k = 0; k < localStorage.length; k++) { const key = localStorage.key(k); sum += key.length + localStorage.getItem(key).length; }
    const ks = i.keys.map(x => x.size);
    return { quota: i.quota, total: i.total, sum, proj: i.proj, projReal: LS_P.length + (localStorage.getItem(LS_P) || '').length, sorted: ks.every((v, j) => j === 0 || ks[j - 1] >= v), first: i.keys[0].key, other: i.other, pct: i.pct };
  });
  ok(a.quota === 5242880, 'место измеряется в 5 242 880 знаков (как в Chromium)', a.quota);
  ok(a.total === a.sum && a.sorted, 'сумма по ключам совпадает с настоящей, список по убыванию', a);
  ok(a.proj === a.projReal && a.other === a.total - a.proj, 'проект отдельно от остального', a);
  const lv = await ev(() => [stoLevel(0), stoLevel(0.699), stoLevel(0.7), stoLevel(0.899), stoLevel(0.9), stoLevel(1.4)]);
  ok(JSON.stringify(lv) === '["ok","ok","warn","warn","bad","bad"]', 'уровни: до 70 % спокойно, от 70 % предупреждение, от 90 % тревога', lv);
  const mb = await ev(() => [stoMB(0), stoMB(1048576), stoMB(1572864), stoMB(10 * 1048576), stoMB(5242880)]);
  ok(JSON.stringify(mb) === '["0","1","1,5","10","5"]', 'размер в мегабайтах: «1,5», целые для больших', mb);
  const nm = await ev(() => [stoName(LS_P), stoName(LS_S), stoName(LS_IDE_BAK), stoName('vnmap.logs.v1.abc'), stoName(LS_USE), stoName(LS_AI), stoName('vnmap.foo')]);
  ok(nm[0] === 'проект' && nm[1] === 'настройки' && /копии несохранённых файлов/.test(nm[2]) && nm[3] === 'журналы прохождений' && /Чем вы пользуетесь/.test(nm[4]) && nm[5] === 'подключение ИИ' && nm[6] === 'foo', 'ключи называются по-человечески, чужие без префикса', nm);

  console.log('— запись не удалась: почему');
  const q = await ev(() => {
    const i = stoInfo(); const pad = i.quota - i.total - 'zz.junk'.length - 40;
    localStorage.setItem('zz.junk', 'j'.repeat(pad));
    const r1 = lsSet('zz.x', 'q'.repeat(400)); const e1 = lsQuotaErr(), n1 = LS_ERR && LS_ERR.key;
    const r2 = lsSet('zz.ok', 'ok'); localStorage.removeItem('zz.ok');
    localStorage.removeItem('zz.junk');
    return { r1, e1, n1, r2 };
  });
  ok(q.r1 === false && q.e1 === true && q.n1 === 'zz.x', 'при переполнении запись не удаётся, причина «кончилось место», ключ запомнен', q);
  ok(q.r2 === true, 'маленькая запись при этом проходит');

  console.log('— самоуборка при нехватке места');
  const clean = await ev(() => {
    // что должно пережить уборку
    lsSet(LS_AI, '{"keep":1}'); lsSet(LS_D, '{"keep":2}'); lsSet(LS_GH, '{"keep":3}'); localStorage.setItem(LS_S, JSON.stringify(S));
    lsSet('vnmap.logs.v1.zz', 'L'.repeat(3000)); lsSet(LS_USE, JSON.stringify({ v: 1, since: 1, d: { 'tool:a': { n: 1, t: 1, nm: 'a', k: 'tool' } } }));
    saveNow(); const before = localStorage.getItem(LS_P).length;
    localStorage.removeItem(LS_IDE_BAK);
    const i = stoInfo(); const pad = i.quota - i.total - LS_IDE_BAK.length - 3000;     // после копии остаётся ~3000 знаков запаса
    lsSet(LS_IDE_BAK, 'b'.repeat(pad));
    P.stoPad = 'я'.repeat(9000);                                       // проект вырос больше запаса: без уборки не влезет
    document.querySelectorAll('.toast').forEach(x => x.remove());
    saveNow();
    return {
      before, after: localStorage.getItem(LS_P).length, hasPad: localStorage.getItem(LS_P).includes('я'.repeat(9000)),
      bak: localStorage.getItem(LS_IDE_BAK), logs: localStorage.getItem('vnmap.logs.v1.zz') != null, use: localStorage.getItem(LS_USE) != null,
      keep: [LS_AI, LS_D, LS_GH, LS_S].every(k => localStorage.getItem(k) != null), state: UI.saveState, why: UI.saveWhy,
      toast: (document.querySelector('.toast') || {}).textContent || '',
    };
  });
  ok(clean.hasPad && clean.after > clean.before && clean.state === 'saved' && clean.why === '', 'проект сохранён, хотя места не хватало', clean);
  ok(clean.bak === null, 'убраны копии файлов редактора кода');
  ok(clean.logs && clean.use, 'журналы и счётчики остались: места хватило, а лишнего не убирают', clean);
  ok(clean.keep, 'настройки, ключ ИИ, вход GitHub и Диск целы');
  ok(/убрала то, что можно восстановить: копии несохранённых файлов редактора кода\. Проект сохранён/.test(clean.toast), 'о том, что убрано, сказано', clean.toast);

  console.log('— убирается по порядку, пока не хватит');
  const order = await ev(() => {
    delete P.stoPad; saveNow();
    lsSet(LS_IDE_BAK, 'b'.repeat(500)); lsSet('vnmap.logs.v1.zz', 'L'.repeat(3000)); lsSet(LS_USE, JSON.stringify({ v: 1, since: 1, d: { 'tool:a': { n: 1, t: 1, nm: 'a', k: 'tool' } } })); lsSet(LS_GHR, '["a"]');
    // немного заполняем, чтобы без уборки журналов и копий не влезло
    const i = stoInfo(); localStorage.setItem('zz.junk', 'j'.repeat(i.quota - i.total - 'zz.junk'.length - 200));
    P.stoPad = 'я'.repeat(3000);
    const freed = stoMakeRoom(JSON.stringify(P));
    UI.lastStored = localStorage.getItem(LS_P);                        // stoMakeRoom записал проект в обход saveNow
    const res = { freed, ide: localStorage.getItem(LS_IDE_BAK) != null, logs: localStorage.getItem('vnmap.logs.v1.zz') != null, use: localStorage.getItem(LS_USE) != null, rec: localStorage.getItem(LS_GHR) != null, proj: localStorage.getItem(LS_P).includes('я'.repeat(3000)) };
    localStorage.removeItem('zz.junk'); delete P.stoPad;
    return res;
  });
  ok(order.proj, 'после уборки проект записан', order);
  ok(order.freed[0] === 'sto.n.ide' && order.freed.includes('sto.n.logs') && !order.ide && !order.logs, 'сначала копии редактора, потом журналы', order);
  ok(JSON.stringify(order.freed) === JSON.stringify(['sto.n.ide', 'sto.n.logs']) ? order.use && order.rec : true, 'как только места хватило, остальное не трогают', order);

  console.log('— убирать нечего: подпись говорит правду');
  const bad = await ev(async () => {
    ['vnmap.logs.v1.zz', LS_IDE_BAK, LS_USE, LS_GHR].forEach(k => localStorage.removeItem(k));
    saveNow(); const prev = localStorage.getItem(LS_P);
    const i = stoInfo(); localStorage.setItem('zz.junk', 'j'.repeat(i.quota - i.total - 'zz.junk'.length - 100));   // место занято чужим, убрать нечего
    P.stoPad = 'я'.repeat(6000);
    saveNow();
    const el = document.getElementById('save-badge');
    const r = { state: UI.saveState, why: UI.saveWhy, label: el.textContent, tip: el.getAttribute('data-tip'), keptOld: localStorage.getItem(LS_P) === prev, settings: localStorage.getItem(LS_S) != null };
    // не по месту, а по запрету браузера
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; };
    saveNow(); r.why2 = UI.saveWhy; r.tip2 = el.getAttribute('data-tip');
    Storage.prototype.setItem = orig;
    localStorage.removeItem('zz.junk'); delete P.stoPad; saveNow();
    r.back = UI.saveState; r.tip3 = el.getAttribute('data-tip');
    return r;
  });
  ok(bad.state === 'error' && bad.why === 'quota' && bad.label === 'Не сохранено', 'не влезло: «Не сохранено», причина — место', bad);
  ok(/не осталось места/.test(bad.tip) && /\d,?\d* МБ/.test(bad.tip) && /Ctrl\+S/.test(bad.tip) && /Диагностика/.test(bad.tip), 'подсказка про место, размер проекта, Ctrl+S и Диагностику', bad.tip);
  ok(bad.keptOld && bad.settings, 'прежний сохранённый проект и настройки на месте');
  ok(bad.why2 === 'blocked' && /Браузер не даёт сохранять/.test(bad.tip2), 'запрет браузера по-прежнему описан прежними словами', [bad.why2, bad.tip2]);
  ok(bad.back === 'saved' && !/не осталось места/.test(bad.tip3), 'после освобождения места подпись снова «Сохранено»', bad);

  console.log('— предупреждения заранее');
  const w = await ev(() => {
    const fill = pct => { localStorage.removeItem('zz.junk'); const i = stoInfo(); const want = Math.round(i.quota * pct) - i.total; localStorage.setItem('zz.junk', 'j'.repeat(Math.max(0, want - 'zz.junk'.length))); };
    const toastTxt = () => (document.querySelector('.toast') || {}).textContent || '';
    const clear = () => document.querySelectorAll('.toast').forEach(x => x.remove());
    const r = {};
    STO_AT = 0; STO_SEEN = ''; clear(); fill(0.5); r.low = stoWatch(true); r.lowToast = toastTxt();
    fill(0.75); r.warn = stoWatch(true); r.warnToast = toastTxt();
    clear(); r.again = stoWatch(true); r.againToast = toastTxt();
    fill(0.93); clear(); r.bad = stoWatch(true); r.badToast = toastTxt();
    fill(0.75); clear(); r.back = stoWatch(true); r.backToast = toastTxt();         // после тревоги про 70 % снова не говорят
    r.throttle = stoWatch(); STO_AT = 0;
    STO_SEEN = ''; clear(); r.pct = stoInfo().pct;
    localStorage.removeItem('zz.junk');
    return r;
  });
  ok(w.low === 'ok' && w.lowToast === '', 'до 70 % молчит', w);
  ok(w.warn === 'warn' && /занимают около \d+(,\d)? МБ из примерно 5 МБ/.test(w.warnToast) && /Ctrl\+S/.test(w.warnToast), 'от 70 %: напоминание сохранить в файл', w.warnToast);
  ok(w.again === 'warn' && w.againToast === '', 'одно и то же предупреждение второй раз не показывается', w);
  ok(w.bad === 'bad' && /почти не осталось/.test(w.badToast), 'от 90 %: тревога, она другая и настойчивее', w.badToast);
  ok(w.backToast === '', 'после тревоги про 90 % не напоминают про 70 %', w);
  ok(w.throttle === null, 'без «force» проверка не чаще раза в минуту', w);

  console.log('— предел измеряется, а не предполагается');
  const pr = await ev(() => {
    const r = {}; localStorage.removeItem('zz.junk');
    STO_Q = 0; stoInfo(); r.smallQ = STO_Q;                                         // мало занято: не меряем
    stoInfo(true); r.forcedQ = STO_Q;                                               // по просьбе меряем: тут предел обычный, 5 МБ
    r.nomQ = stoInfo().quota; r.noProbeLeft = localStorage.getItem('vnmap.probe') === null;
    r.over = stoProbe(LS_QUOTA * 1.3);                                              // занято больше старых пределов: пробная запись не нужна
    // подставной браузер с большим пределом: пробная запись проходит
    const orig = Storage.prototype.setItem, origRm = Storage.prototype.removeItem; let wrote = 0, removed = 0;
    Storage.prototype.setItem = function (k, v) { if (k === 'vnmap.probe') { wrote = v.length; return; } return orig.call(this, k, v); };
    Storage.prototype.removeItem = function (k) { if (k === 'vnmap.probe') { removed++; return; } return origRm.call(this, k); };
    STO_Q = 0; const i = stoInfo(true);
    Storage.prototype.setItem = orig; Storage.prototype.removeItem = origRm;
    r.big = { q: i.quota, measured: i.measured, wrote, removed, lv: stoLevel(i.pct), mb: stoMB(i.quota) };
    STO_Q = 0; return r;
  });
  ok(pr.smallQ === 0 && pr.forcedQ === 5242880 && pr.nomQ === 5242880, 'мало занято: не меряем; по просьбе меряем, здесь предел 5 МБ', pr);
  ok(pr.noProbeLeft, 'пробная запись не остаётся в хранилище');
  ok(pr.over === 52428800, 'если занято больше старого предела, больший предел ясен без записи', pr.over);
  ok(pr.big.q === 52428800 && pr.big.measured && pr.big.wrote > 1000000 && pr.big.removed === 1 && pr.big.lv === 'ok' && pr.big.mb === '50', 'браузер пустил пробную запись: предел 50 МБ, проба удалена, тревоги нет', pr.big);

  console.log('— «Диагностика»');
  const dg = await ev(async () => {
    const fill = pct => { localStorage.removeItem('zz.junk'); const i = stoInfo(); const want = Math.round(i.quota * pct) - i.total; localStorage.setItem('zz.junk', 'j'.repeat(Math.max(0, want - 'zz.junk'.length))); };
    const rows = res => res.sections.flatMap(s => s.rows);
    const out = {};
    fill(0.2); let res = await diagCollect(); out.ok = rows(res).find(r => r.name === 'Место в хранилище');
    fill(0.8); res = await diagCollect(); out.warn = rows(res).find(r => r.name === 'Место в хранилище'); out.top = rows(res).find(r => r.name === 'Больше всего места');
    out.text = diagText(res); out.sum = diagSummary(res);
    fill(0.95); res = await diagCollect(); out.bad = rows(res).find(r => r.name === 'Место в хранилище');
    fill(0.2);
    return out;
  });
  ok(dg.ok && dg.ok.lv === 'ok' && /занято около .* из примерно 5 МБ \(\d+ %\): проект .* МБ, всё остальное .* МБ/.test(dg.ok.val) && !/Сохраните/.test(dg.ok.val), 'строка «Место в хранилище», пока места много', dg.ok);
  ok(dg.warn && dg.warn.lv === 'warn' && /\(8\d %\)/.test(dg.warn.val) && /Сохраните проект в файл/.test(dg.warn.val), 'при 80 % жёлтая, с советом', dg.warn);
  ok(dg.bad && dg.bad.lv === 'bad', 'при 95 % красная', dg.bad);
  ok(dg.top && /zz\.junk \d/.test(dg.top.val), 'строка «Больше всего места»: самая большая запись по названию', dg.top);
  ok(!/jjjjjjjj/.test(dg.text) && /Больше всего места/.test(dg.text), 'в тексте отчёта нет содержимого записей, только названия и размеры');
  ok(dg.sum.lv === 'warn' || dg.sum.lv === 'bad', 'сводка диагностики тоже предупреждает', dg.sum);
  // окно
  await ev(() => { localStorage.removeItem('zz.junk'); openDiag(); });
  await page.waitForSelector('.diag-row', { timeout: 8000 });
  await page.waitForFunction(() => !document.getElementById('dn-busy'), null, { timeout: 8000 });
  const win = await ev(() => [...document.querySelectorAll('.diag-row')].map(r => r.textContent));
  ok(win.some(x => /Место в хранилище/.test(x) && /МБ/.test(x)), 'в окне диагностики строка про место есть', win.slice(0, 12));
  await ev(() => { document.querySelectorAll('.backdrop').forEach(b => b.remove()); MODALS.length = 0; DGW = null; });

  console.log('— английский');
  const en = await ev(async () => {
    setLang('en');
    const fill = pct => { localStorage.removeItem('zz.junk'); const i = stoInfo(); const want = Math.round(i.quota * pct) - i.total; localStorage.setItem('zz.junk', 'j'.repeat(Math.max(0, want - 'zz.junk'.length))); };
    fill(0.8); const res = await diagCollect(); const rows = res.sections.flatMap(s => s.rows);
    const a = rows.find(r => r.name === 'Storage space'), b = rows.find(r => r.name === 'Takes the most');
    STO_AT = 0; STO_SEEN = ''; document.querySelectorAll('.toast').forEach(x => x.remove()); stoWatch(true);
    const tw = (document.querySelector('.toast') || {}).textContent || '';
    UI.saveSize = 2500000; const tip = t('save.error.quota', stoMB(2500000)); const fr = t('sto.freed', ['sto.n.ide', 'sto.n.logs'].map(k => t(k)).join(', '));
    localStorage.removeItem('zz.junk'); setLang('ru');
    return { a, b, tw, tip, fr };
  });
  ok(en.a && /about .* of roughly 5 MB used \(8\d %\)/.test(en.a.val) && en.b && /MB/.test(en.b.val) && !/[А-Яа-я]/.test(en.a.val + en.b.val), 'диагностика по-английски', en);
  ok(/about [\d.]+ MB of the roughly 5 MB/.test(en.tw) && !/[А-Яа-я]/.test(en.tw), 'предупреждение по-английски', en.tw);
  ok(/no room left/.test(en.tip) && /2\.4 MB|2\.5 MB/.test(en.tip) && !/[А-Яа-я]/.test(en.tip + en.fr), 'подпись и сообщение об уборке по-английски', [en.tip, en.fr]);

  console.log('— справка и «Что нового»');
  const hp = await ev(() => ({
    ru: HELP.ru.some(g => g.items.some(x => /Место в хранилище \(1\.7\.44\)/.test(x))), en: HELP.en.some(g => g.items.some(x => /Storage space \(1\.7\.44\)/.test(x))),
    cl: CHANGELOG.some(e => e.v === '1.7.44' && e.add.some(x => /Место в хранилище/.test(x[0]))),
  }));
  ok(hp.ru && hp.en, 'справка по-русски и по-английски', hp);
  ok(hp.cl, 'в «Что нового» запись есть');

  // проект не пострадал
  const pj = await ev(() => ({ saved: UI.saveState, keys: Object.keys(localStorage).filter(k => k.indexOf('zz.') === 0) }));
  ok(pj.saved === 'saved', 'в конце проект сохранён', pj);
  await ev(() => { ['zz.a', 'zz.b'].forEach(k => localStorage.removeItem(k)); });

  done(errors);
  await close();
})().catch(e => { console.error('Сбой проверки:', e); process.exit(1); });
