'use strict';
/* «Не записалось» (1.7.46): при неудачной записи проекта приходит сообщение с кнопкой «Сохранить в файл».
   Запуск: python3 build.py && node tests/st2.js */
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  console.log('— нехватка места');
  const q = await ev(() => {
    const r = {}; window.__saved = 0; window.exportJSON = async () => { window.__saved++; };
    const toast = () => document.querySelector('.toast');
    document.querySelectorAll('.toast').forEach(x => x.remove()); UI.saveWarnAt = 0;
    saveNow(); r.okToast = !!toast() && /Правки не записались/.test(toast().textContent);               // всё хорошо: сообщения нет
    const i = stoInfo(); localStorage.setItem('zz.junk', 'j'.repeat(i.quota - i.total - 'zz.junk'.length - 100));
    P.stoPad = 'я'.repeat(6000); document.querySelectorAll('.toast').forEach(x => x.remove());
    saveNow();
    r.state = UI.saveState; r.why = UI.saveWhy; const t1 = toast(); r.txt = t1 ? t1.textContent : ''; r.act = !!(t1 && t1.classList.contains('act'));
    r.btn = t1 && t1.querySelector('button') ? t1.querySelector('button').textContent : '';
    // второй сбой подряд: молчит
    document.querySelectorAll('.toast').forEach(x => x.remove()); saveNow(); r.again = !!toast();
    // через 5 минут снова
    UI.saveWarnAt = Date.now() - 301000; saveNow(); r.later = !!toast() && /Правки не записались/.test(toast().textContent);
    // кнопка делает то же, что Ctrl+S
    toast().querySelector('button').click(); r.clicked = window.__saved;
    // место освободилось: запись удалась, счётчик сброшен, следующий сбой снова сразу
    localStorage.removeItem('zz.junk'); delete P.stoPad; saveNow(); r.back = UI.saveState; r.warnAt = UI.saveWarnAt;
    document.querySelectorAll('.toast').forEach(x => x.remove());
    const i2 = stoInfo(); localStorage.setItem('zz.junk', 'j'.repeat(i2.quota - i2.total - 'zz.junk'.length - 100)); P.stoPad = 'я'.repeat(6000); saveNow();
    r.second = !!toast() && /Правки не записались/.test(toast().textContent);
    localStorage.removeItem('zz.junk'); delete P.stoPad; saveNow(); document.querySelectorAll('.toast').forEach(x => x.remove());
    return r;
  });
  ok(!q.okToast, 'пока всё записывается, сообщения нет');
  ok(q.state === 'error' && q.why === 'quota', 'неудача: подпись «Не сохранено», причина место', q);
  ok(/Правки не записались: в хранилище браузера кончилось место\./.test(q.txt) && q.act && q.btn === 'Сохранить в файл', 'сообщение про место с кнопкой «Сохранить в файл»', q);
  ok(q.again === false, 'при следующей такой же неудаче сообщение не повторяется', q);
  ok(q.later === true, 'через 5 минут неудач — напоминает снова', q);
  ok(q.clicked === 1, 'кнопка делает то же, что Ctrl+S (в браузере — скачивание проекта)', q);
  ok(q.back === 'saved' && q.warnAt === 0, 'после удачной записи счётчик предупреждений сброшен', q);
  ok(q.second === true, 'и новая неудача предупреждает сразу', q);

  console.log('— браузер не даёт писать');
  const b = await ev(() => {
    const r = {}; const orig = Storage.prototype.setItem;
    UI.saveWarnAt = 0; document.querySelectorAll('.toast').forEach(x => x.remove());
    P.stoPad = 'п' + Math.random();                                    // есть что записывать (без правок saveNow ничего не пишет)
    Storage.prototype.setItem = function () { const e = new Error('blocked'); e.name = 'SecurityError'; throw e; };
    saveNow(); Storage.prototype.setItem = orig;
    const t1 = document.querySelector('.toast'); r.txt = t1 ? t1.textContent : ''; r.why = UI.saveWhy;
    delete P.stoPad; saveNow(); r.back = UI.saveState; document.querySelectorAll('.toast').forEach(x => x.remove());
    return r;
  });
  ok(b.why === 'blocked' && /Правки не записались: браузер не даёт сохранять данные сайта\./.test(b.txt) && /Сохранить в файл/.test(b.txt), 'запрет браузера: своя причина в сообщении', b);
  ok(b.back === 'saved', 'после снятия запрета снова «Сохранено»');

  console.log('— в программе для компьютера и по-английски');
  const d = await ev(() => {
    const r = {}; const c = window.deskCommand; window.__cmd = null;
    const was = typeof DESK !== 'undefined' ? DESK : undefined;
    r.src = stoSaveFile.toString();
    P.stoPad = 'e' + Math.random();
    setLang('en'); const orig = Storage.prototype.setItem; UI.saveWarnAt = 0; document.querySelectorAll('.toast').forEach(x => x.remove());
    Storage.prototype.setItem = function () { const e = new Error('q'); e.name = 'QuotaExceededError'; throw e; };
    saveNow(); Storage.prototype.setItem = orig;
    const t1 = document.querySelector('.toast'); r.en = t1 ? t1.textContent : ''; setLang('ru'); delete P.stoPad; saveNow(); document.querySelectorAll('.toast').forEach(x => x.remove());
    return r;
  });
  ok(/DESK/.test(d.src) && /deskCommand\('save'\)/.test(d.src) && /exportJSON\(\)/.test(d.src), 'в программе для компьютера кнопка вызывает сохранение файла, в браузере скачивание', d.src);
  ok(/The changes were not written: the browser storage is out of space\..*Save to a file/.test(d.en) && !/[А-Яа-я]/.test(d.en), 'по-английски без русских слов', d.en);

  console.log('— справка и «Что нового»');
  const hp = await ev(() => ({
    ru: HELP.ru.some(g => g.items.some(x => /Сохранить в файл».*\(1\.7\.46\)/.test(x))), en: HELP.en.some(g => g.items.some(x => /Save to a file” button.*\(1\.7\.46\)/.test(x))),
    cl: CHANGELOG.some(e => e.v === '1.7.46' && e.add.some(x => /Сохранить в файл/.test(x[0]))),
  }));
  ok(hp.ru && hp.en, 'справка по-русски и по-английски', hp);
  ok(hp.cl, 'в «Что нового» запись есть');

  done(errors);
  await close();
})().catch(e => { console.error('Сбой проверки:', e); process.exit(1); });
