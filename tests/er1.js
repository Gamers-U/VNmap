'use strict';
/* «Сообщение о сбое» (1.7.51): непредвиденная ошибка один раз сообщается с кнопкой «Диагностика»; без шума.
   Запуск: python3 build.py && node tests/er1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);
  const toastText = () => ev(() => { const t = document.querySelector('.toast'); return t ? t.textContent : ''; });
  const clear = () => ev(() => { document.querySelectorAll('.toast').forEach(x => x.remove()); });
  const boom = msg => ev(m => { setTimeout(() => { throw new Error(m); }, 0); }, msg);

  ok(await ev(() => ['diagNotify'].every(n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })), 'функция на месте');

  console.log('— обычная ошибка: одно сообщение с кнопкой');
  await clear(); await boom('Проверка сбоя номер один');
  await page.waitForSelector('.toast.act', { timeout: 4000 });
  const t1 = await toastText();
  ok(/В программе произошёл сбой: Проверка сбоя номер один\./.test(t1) && /Диагностика$/.test(t1), 'сообщение называет ошибку и даёт кнопку «Диагностика»', t1);
  await page.click('.toast.act .tlink'); await page.waitForSelector('.diag-m', { timeout: 4000 });
  const d1 = await ev(() => ({ errs: DIAG.errs.map(e => e.msg).filter(m => /Проверка сбоя/.test(m)).length }));
  ok(d1.errs === 1, 'кнопка открывает «Диагностику», ошибка в журнале', d1);
  await ev(() => { document.querySelectorAll('.backdrop').forEach(x => x.remove()); if (typeof MODALS !== 'undefined') MODALS.length = 0; DGW = null; });

  console.log('— не шумим');
  await clear(); await boom('Проверка сбоя номер два');
  await page.waitForTimeout(900);
  ok(!(await toastText()), 'вторая ошибка сразу после первой: нового сообщения нет (раз в 10 минут)', await toastText());
  ok(await ev(() => DIAG.errs.filter(e => /Проверка сбоя номер два/.test(e.msg)).length === 1), 'но в журнале она есть');

  await ev(() => { DIAGN.at = Date.now() - 11 * 60000; });
  await clear(); await boom('Failed to fetch');
  await boom('ResizeObserver loop completed with undelivered notifications.');
  await ev(() => { Promise.reject(new Error('The user aborted a request')); Promise.reject(new TypeError('NetworkError when attempting to fetch resource.')); Promise.reject(undefined); });
  await page.waitForTimeout(900);
  ok(!(await toastText()), 'нет связи, отмена запроса, пустые отказы и ResizeObserver за сбой не считаются', await toastText());

  await ev(() => { DIAGN.at = Date.now() - 11 * 60000; toast('Правки не записались: проба', 20000); });
  await boom('Проверка сбоя при чужом сообщении');
  await page.waitForTimeout(900);
  ok(/Правки не записались/.test(await toastText()), 'чужое сообщение не затёрто', await toastText());
  ok(await ev(() => DIAGN.n === 1), 'и счётчик не потрачен впустую', await ev(() => DIAGN.n));

  await clear(); await ev(() => { DIAGN.at = Date.now() - 11 * 60000; });
  await boom('Проверка сбоя три');
  await page.waitForSelector('.toast.act', { timeout: 4000 });
  ok(/Проверка сбоя три/.test(await toastText()), 'через 10 минут новое сообщение приходит');

  await clear(); await ev(() => { DIAGN.at = Date.now() - 11 * 60000; });
  await boom('Проверка сбоя четыре');
  await page.waitForSelector('.toast.act', { timeout: 4000 });
  await clear(); await ev(() => { DIAGN.at = Date.now() - 11 * 60000; });
  await boom('Проверка сбоя пять');
  await page.waitForTimeout(900);
  ok(!(await toastText()) && await ev(() => DIAGN.n === 3), 'больше трёх за запуск не приходит', { t: await toastText(), n: await ev(() => DIAGN.n) });

  console.log('— английский');
  await clear(); await ev(() => { DIAGN.n = 0; DIAGN.at = 0; setLang('en'); });
  await boom('English check');
  await page.waitForSelector('.toast.act', { timeout: 4000 });
  const en = await toastText();
  ok(/^The program hit an error: English check\. Diagnostics will collect a report for the developer\.Diagnostics$/.test(en), 'по-английски', en);
  await ev(() => setLang('ru'));

  console.log('— справка и «Что нового»');
  ok(await ev(() => document.documentElement.innerHTML.includes('Сообщение о сбое (1.7.51)')), 'в справке есть абзац «Сообщение о сбое (1.7.51)»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c = cl.find(x => x.v === '1.7.51');
  ok(c && /сбое/.test(JSON.stringify(c)), 'в «Что нового» запись есть', c && c.v);

  done(errors.filter(e => !/Проверка сбоя|English check|Failed to fetch|ResizeObserver|aborted|NetworkError|undefined/.test(e)));
})().catch(e => { console.error(e); process.exit(2); });
