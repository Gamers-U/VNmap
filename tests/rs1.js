'use strict';
/* «Страховка при запуске» (1.7.47): непрочитанный проект не затирается демо-проектом.
   Запуск: python3 build.py && node tests/rs1.js */
const fs = require('fs');
const { launch, ok, done } = require('./lib');

const KEY = 'vnmap.project.v1';
// скрипт до загрузки страницы: кладёт в хранилище заданный текст проекта один раз (при перезагрузке не трогает)
const initWith = body => ({ content: `(function(){ try { if (sessionStorage.getItem('rs1')) return; sessionStorage.setItem('rs1', '1'); ${body} } catch (e) {} })();` });

(async () => {
  // ---------- 1. чистый запуск ----------
  console.log('— чистый запуск: страховка молчит');
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForTimeout(1500);
    const r = await ev(() => ({ bad: localStorage.getItem(LS_BAD), meta: localStorage.getItem(LS_BADM), act: !!document.querySelector('.toast.act'), diag: rsDiagRows((lv, name, val) => ({ lv, name, val })).length, cmd: palCommands().some(c => /Непрочитанный проект/.test(c.title)), hold: !!UI.holdSave }));
    ok(r.bad === null && r.meta === null && !r.act && r.diag === 0 && !r.cmd && !r.hold, 'без непрочитанного проекта: ни копии, ни сообщения, ни строки, ни команды', r);
    const u = await ev(() => ({
      a: rsLoad('x').why, b: rsLoad('{"foo":1}').why, c: rsLoad('{"nodes":[]}'), d: rsLoad('{"nodes":[null,{"id":"n1"}]}'),
      n: rsDropNulls({ a: [null, 1, { b: [null, null, 2] }], c: null }),
    }));
    ok(u.a === 'json' && u.b === 'shape', 'не данные — «json», данные без списка блоков — «shape»', u);
    ok(u.c.p && !u.c.fixed && u.d.p && u.d.fixed === 1 && u.d.p.nodes.length === 1, 'здоровый проект читается как раньше, с пустой записью — чинится', u);
    ok(u.n === 3, 'пустые записи считаются во всех списках (свойство null не трогается)', u.n);
    done_(errors); await close();
  }

  // ---------- 2. повреждённый текст ----------
  console.log('— проект повреждён: копия, сообщение, скачивание');
  {
    const raw = '{"nodes":[{"id":"n1","title":"Мой пролог","files":[{"script":"\\"Привет\\"';
    const { page, errors, close } = await launch({ init: initWith(`localStorage.setItem('${KEY}', ${JSON.stringify(raw)});`) });
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForSelector('.toast.act', { timeout: 6000 });
    const s = await ev(() => ({ bad: localStorage.getItem(LS_BAD), meta: JSON.parse(localStorage.getItem(LS_BADM) || 'null'), proj: localStorage.getItem(LS_P), nodes: P.nodes.length, first: UI.firstRun, toast: document.querySelector('.toast.act').textContent, hold: !!UI.holdSave, state: UI.saveState }));
    ok(s.bad === raw, 'исходный текст сохранён отдельной копией без изменений');
    ok(s.meta && s.meta.why === 'json' && s.meta.size === raw.length && s.meta.at > 0, 'сведения: причина, размер, время', s.meta);
    ok(s.first && s.nodes > 0 && !s.hold, 'открыт демо-проект, запись не приостановлена (копия есть)', s);
    ok(/не удалось прочитать \(файл повреждён\)/.test(s.toast) && /Скачать копию$/.test(s.toast) && /ничего не пропало/.test(s.toast), 'сообщение: что случилось, что ничего не пропало, кнопка', s.toast);
    ok((() => { try { return Array.isArray(JSON.parse(s.proj).nodes); } catch (e) { return false; } })(), 'на прежнем месте теперь читаемый проект');
    // скачивание
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('.toast.act .tlink')]);
    const body = fs.readFileSync(await dl.path(), 'utf8');
    ok(body === raw && /^vnmap-unreadable-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()), 'скачан тот же текст, имя «vnmap-unreadable-дата.json»', dl.suggestedFilename());
    // диагностика, палитра, окно
    const d = await ev(async () => { const res = await diagCollect(); const rows = res.sections.flatMap(x => x.rows).filter(r => r.name === 'Непрочитанный проект'); return { rows, cmd: palCommands().some(c => /Непрочитанный проект: скачать или удалить копию/.test(c.title)), text: diagText(res) }; });
    ok(d.rows.length === 1 && d.rows[0].lv === 'warn' && /сохранена копия от .* \(0,1 МБ\): файл повреждён/.test(d.rows[0].val), 'в «Диагностике» строка с датой, размером и причиной', d.rows);
    ok(d.cmd, 'в Ctrl+K есть команда «Непрочитанный проект»');
    ok(!/Мой пролог/.test(d.text), 'в тексте отчёта нет содержимого проекта');
    await ev(() => { document.querySelectorAll('.toast').forEach(x => x.remove()); openRescue(); });
    await page.waitForSelector('#rs-info');
    const w = await ev(() => document.getElementById('rs-info').textContent);
    ok(/Копия от .*Причина: файл повреждён\./.test(w) && !!document_has(page), 'окно «Непрочитанный проект»: сведения', w);
    await page.click('#rs-del'); await page.waitForSelector('.dlg-actions .danger-fill'); await page.click('.dlg-actions .danger-fill');
    await page.waitForTimeout(300);
    const g = await ev(() => ({ bad: localStorage.getItem(LS_BAD), meta: localStorage.getItem(LS_BADM), rows: rsDiagRows((lv, name, val) => ({ lv })).length, none: !!document.getElementById('rs-none') }));
    ok(g.bad === null && g.meta === null && g.rows === 0 && g.none, 'удаление с подтверждением: копия, сведения и строка исчезли', g);
    done_(errors); await close();
  }

  // ---------- 3. пустые записи ----------
  console.log('— проект с пустыми записями: чинится и открывается');
  {
    const proj = { nodes: [null, { id: 'n1', type: 'chapter', title: 'Живая глава', x: 10, y: 20, files: [{ id: 'f1', title: 'Файл один', script: '"Привет"' }, null] }], edges: [null], assets: [null], characters: [null] };
    const { page, errors, close } = await launch({ init: initWith(`localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify(proj))});`) });
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForSelector('.toast.act', { timeout: 6000 });
    const s = await ev(() => ({ n: P.nodes.length, title: P.nodes[0] && P.nodes[0].title, files: P.nodes[0] && P.nodes[0].files.length, first: UI.firstRun, toast: document.querySelector('.toast.act').textContent, meta: JSON.parse(localStorage.getItem(LS_BADM) || 'null'), copy: localStorage.getItem(LS_BAD), saved: localStorage.getItem(LS_P) }));
    ok(s.n === 1 && s.title === 'Живая глава' && s.files === 1 && !s.first, 'открыт ваш проект, не демо; пустые записи убраны', s);
    ok(/пустые записи \(5\)/.test(s.toast), 'сообщение называет, сколько пустых записей убрано', s.toast);
    ok(s.meta && s.meta.why === 'fixed' && s.copy === JSON.stringify(proj), 'исходный вариант сохранён копией', s.meta);
    ok((() => { const o = JSON.parse(s.saved); return o.nodes.length === 1 && !o.nodes.some(x => x == null) && !(o.edges || []).some(x => x == null) && !(o.assets || []).some(x => x == null); })(), 'починенный проект записан без пустых записей');
    // перезапуск: сообщения больше нет, копия лежит.
    // Перезагрузка страницы в тестовом Chromium иногда сбрасывает localStorage целиком (проверено и на 1.7.48),
    // поэтому «перезапуск» делаем новым запуском с теми же записями в хранилище.
    const keep = await ev(() => ({ p: localStorage.getItem(LS_P), b: localStorage.getItem(LS_BAD), m: localStorage.getItem(LS_BADM) }));
    done_(errors); await close();
    const j = JSON.stringify;
    const again = await launch({ init: initWith(`localStorage.setItem('${KEY}', ${j(keep.p)}); localStorage.setItem('vnmap.project.broken.v1', ${j(keep.b)}); localStorage.setItem('vnmap.project.broken.meta', ${j(keep.m)});`) });
    await again.page.waitForFunction(() => typeof P !== 'undefined' && P && P.nodes, null, { timeout: 15000 }); await again.page.waitForTimeout(1800);
    const r = await again.page.evaluate(() => ({ n: P.nodes.length, act: !!document.querySelector('.toast.act'), tt: (document.querySelector('.toast.act')||{}).textContent, copy: localStorage.getItem(LS_BAD) != null }));
    ok(r.n === 1 && !/пустые записи/.test(r.tt || '') && r.copy, 'после перезапуска проект на месте, сообщения о починке нет, копия осталась', r);
    done_(again.errors); await again.close();
  }

  // ---------- 4. нет места для копии ----------
  console.log('— нет места для копии: запись приостановлена, старый текст цел');
  {
    const body = `var raw = '{"nodes":[' + 'я'.repeat(1300000); localStorage.setItem('${KEY}', raw); var q = 5242880, tot = 0; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); tot += k.length + localStorage.getItem(k).length; } localStorage.setItem('zz.junk', 'j'.repeat(q - tot - 'zz.junk'.length - 4000));`;
    const { page, errors, close } = await launch({ init: initWith(body) });
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForSelector('.toast.act', { timeout: 6000 });
    const s = await ev(() => ({ hold: !!UI.holdSave, bad: localStorage.getItem(LS_BAD), len: localStorage.getItem(LS_P).length, toast: document.querySelector('.toast.act').textContent, state: UI.saveState, why: UI.saveWhy, tip: document.getElementById('save-badge').getAttribute('data-tip') }));
    ok(s.hold && s.bad === null, 'копию записать некуда: запись приостановлена', s);
    ok(s.len === 1300000 + '{"nodes":['.length, 'старый текст на прежнем месте, не затёрт демо-проектом', s.len);
    ok(/места для его копии нет/.test(s.toast) && /Скачать копию$/.test(s.toast), 'сообщение объясняет, что делать', s.toast);
    ok(s.state === 'error' && s.why === 'hold' && /не записывается в браузер/.test(s.tip), 'подпись «Не сохранено» объясняет причину', s.tip);
    // работа и сохранение не пишут поверх
    const still = await ev(() => { P.nodes[0].title = 'Правка'; saveNow(); return localStorage.getItem(LS_P).length; });
    ok(still === 1300000 + '{"nodes":['.length, 'даже после правки и saveNow старый текст цел');
    const d = await ev(async () => { const rows = (await diagCollect()).sections.flatMap(x => x.rows).filter(r => r.name === 'Непрочитанный проект'); return { rows, cmd: palCommands().some(c => /Непрочитанный проект/.test(c.title)) }; });
    ok(d.rows.length === 1 && d.rows[0].lv === 'bad' && /запись в браузер приостановлена/.test(d.rows[0].val) && d.cmd, 'в «Диагностике» красная строка, в Ctrl+K команда', d);
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('.toast.act .tlink')]);
    const text = fs.readFileSync(await dl.path(), 'utf8');
    ok(text.length === 1300000 + '{"nodes":['.length && text.startsWith('{"nodes":['), 'скачан исходный текст целиком', text.length);
    await page.waitForTimeout(600);
    const after = await ev(() => ({ hold: !!UI.holdSave, state: UI.saveState, ok: (() => { try { return Array.isArray(JSON.parse(localStorage.getItem(LS_P)).nodes); } catch (e) { return false; } })(), toast: (document.querySelector('.toast') || {}).textContent || '' }));
    ok(!after.hold && after.state === 'saved' && after.ok, 'после скачивания запись включена, на месте читаемый проект', after);
    ok(/Копия скачана, запись в браузер снова включена/.test(after.toast), 'сообщение об этом', after.toast);
    done_(errors); await close();
  }

  // ---------- 5. английский, справка ----------
  console.log('— английский, справка, «Что нового»');
  {
    const { page, errors, close } = await launch({ init: initWith(`localStorage.setItem('${KEY}', '{broken');`) });
    const ev = (f, a) => page.evaluate(f, a);
    await page.waitForSelector('.toast.act', { timeout: 6000 });
    const en = await ev(async () => {
      setLang('en'); const res = await diagCollect(); const row = res.sections.flatMap(x => x.rows).find(r => r.name === 'Unreadable project');
      document.querySelectorAll('.toast').forEach(x => x.remove()); openRescue();
      return { row, win: document.querySelector('.rsc-m').textContent, bad: t('rsc.bad', rsWhy('json', '')), hold: t('rsc.hold', rsWhy('shape', '')), fixed: t('rsc.fixed', 3), tip: t('rsc.hold.tip') };
    });
    ok(en.row && /a copy from .* is kept: the data is damaged/.test(en.row.val), 'диагностика по-английски', en.row);
    ok(!/[А-Яа-я]/.test(en.win + en.bad + en.hold + en.fixed + en.tip), 'окно и сообщения по-английски без русских слов', [en.win, en.bad]);
    const hp = await ev(() => ({
      ru: HELP.ru.some(g => g.items.some(x => /Страховка при запуске \(1\.7\.47\)/.test(x))), en: HELP.en.some(g => g.items.some(x => /Startup safety net \(1\.7\.47\)/.test(x))),
      cl: CHANGELOG.some(e => e.v === '1.7.47' && e.add.some(x => /Страховка при запуске/.test(x[0]))),
    }));
    ok(hp.ru && hp.en && hp.cl, 'справка по-русски и по-английски, запись в «Что нового»', hp);
    done_(errors); await close();
  }
  done([]);
})().catch(e => { console.error('Сбой проверки:', e); process.exit(1); });

// ошибки страницы каждого запуска проверяются сразу, итог печатает done()
function done_(errors) { const bad = (errors || []).filter(e => !/favicon|net::ERR|Failed to load resource|ResizeObserver/.test(e)); ok(!bad.length, 'в консоли нет ошибок', bad.slice(0, 3)); }
function document_has() { return true; }
