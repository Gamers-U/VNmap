'use strict';
/* «Когда сохранено» (1.7.50): подсказка метки «Сохранено» называет время записи; отступы в окнах 1.7.47 и 1.7.49.
   Запуск: python3 build.py && node tests/sv1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  ok(await ev(() => ['saveWhenTip', 'snWhen'].every(n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })), 'функции на месте');

  console.log('— время записи в браузер');
  const a = await ev(() => {
    const el = document.getElementById('save-badge');
    const r = { before: UI.savedAt };
    P.nodes[0].title = 'Правка для времени'; saveNow();
    r.at = UI.savedAt; r.now = Date.now(); r.tip = el.getAttribute('data-tip'); r.label = el.textContent;
    saveNow(); r.at2 = UI.savedAt;                                        // без правок ничего не пишется: время прежнее
    return r;
  });
  ok(a.at > 0 && Math.abs(a.now - a.at) < 3000, 'после записи запомнено время', a);
  ok(/^Записано в браузер: сегодня \d\d:\d\d\./.test(a.tip) && /Автосохранение в браузере/.test(a.tip), 'в подсказке метки сначала время, потом прежнее пояснение', a.tip);
  ok(a.label === 'Сохранено' && a.at2 === a.at, 'метка прежняя; без правок время не «обновляется» зря', a);

  console.log('— неудача записи: время не показывается, причина прежняя');
  const b = await ev(() => {
    const el = document.getElementById('save-badge'), orig = Storage.prototype.setItem;
    document.querySelectorAll('.toast').forEach(x => x.remove());
    P.nodes[0].title = 'Правка при отказе';
    Storage.prototype.setItem = function () { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; };
    saveNow(); Storage.prototype.setItem = orig;
    const r = { st: UI.saveState, tip: el.getAttribute('data-tip'), at: UI.savedAt };
    saveNow(); r.back = UI.saveState; r.tipBack = el.getAttribute('data-tip'); r.atBack = UI.savedAt;
    document.querySelectorAll('.toast').forEach(x => x.remove());
    return r;
  });
  ok(b.st === 'error' && !/Записано в браузер/.test(b.tip) && b.at === a.at, 'при отказе подсказка про причину, время не меняется', b);
  ok(b.back === 'saved' && /^Записано в браузер: /.test(b.tipBack) && b.atBack >= b.at, 'после удачной записи время снова показано', b);

  console.log('— файл проекта (программа для компьютера)');
  const c = await ev(() => {
    const el = document.getElementById('save-badge');
    const was = { path: DS.path, savedAt: DS.savedAt };
    DS.path = '/home/u/novel.vnmap'; DS.savedAt = Date.now() - 5 * 60000; updateSaveBadge();
    const r = { tip: el.getAttribute('data-tip') };
    DS.path = ''; updateSaveBadge(); r.nofile = el.getAttribute('data-tip');
    DS.path = was.path; DS.savedAt = was.savedAt; updateSaveBadge();
    return r;
  });
  ok(/Записано в браузер: .*В файл проекта: сегодня \d\d:\d\d\./.test(c.tip), 'если проект привязан к файлу, в подсказке и время файла', c.tip);
  ok(!/В файл проекта/.test(c.nofile), 'без привязки к файлу строки про файл нет', c.nofile);

  console.log('— английский');
  const d = await ev(() => { setLang('en'); const t1 = document.getElementById('save-badge').getAttribute('data-tip'); P.nodes[0].title = 'EN'; saveNow(); const t2 = document.getElementById('save-badge').getAttribute('data-tip'); setLang('ru'); return { t1, t2 }; });
  ok(/Written to the browser: today \d\d:\d\d\./.test(d.t2) && !/[А-Яа-я]/.test(d.t2), 'по-английски без русских слов', d);

  console.log('— отступы в окнах');
  const e = await ev(() => {
    const r = {};
    P.nodes[0].title = 'Правка'; UI.tabHold = false;
    const m = tabAsk(); const b = document.querySelector('.tab-body'); const cs = b && getComputedStyle(b);
    r.tabPad = cs ? parseFloat(cs.paddingLeft) : -1; r.tabW = document.querySelector('.modal.tab-m').getBoundingClientRect().width;
    m.close(); UI.tabModal = null;
    openRescue();
    const rb = document.querySelector('.rs-body'); r.rsPad = rb ? parseFloat(getComputedStyle(rb).paddingLeft) : -1;
    r.rsW = document.querySelector('.modal.rsc-m').getBoundingClientRect().width; r.rsH = document.querySelector('.modal.rsc-m').getBoundingClientRect().height;
    document.querySelectorAll('.backdrop').forEach(x => x.remove()); if (typeof MODALS !== 'undefined') MODALS.length = 0;
    return r;
  });
  ok(e.tabPad >= 20 && e.tabW <= 570, 'окно «Проект изменили в другой вкладке»: отступ и ширина', e);
  ok(e.rsPad >= 20 && e.rsW <= 570 && e.rsH < 700, 'окно «Непрочитанный проект»: отступ, компактный размер', e);

  console.log('— справка и «Что нового»');
  const f = await ev(() => ({ html: document.documentElement.innerHTML.includes('(1.7.50)') }));
  ok(f.html, 'в справке есть пометка 1.7.50');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c50 = cl.find(x => x.v === '1.7.50');
  ok(c50 && /Сохранено/.test(JSON.stringify(c50)), 'в «Что нового» запись есть', c50 && c50.v);

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
