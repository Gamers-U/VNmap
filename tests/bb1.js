'use strict';
/* Проверка «Библии проекта» (1.7.28). Запуск: python3 build.py && node tests/bb1.js */
const { launch, ok, done } = require('./lib.js');
(async () => {
  const L = await launch(), p = L.page;
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const click = sel => p.locator(sel).first().click();

  console.log('— данные и подключение');
  const wire = await ev(() => ({
    tool: !!TOOL_ITEMS.find(x => x.id === 'bible'),
    lesson: !!TOUR_LESSONS.find(l => l.id === 'bible'),
    spec: !!TW_SPEC.bible,
    steps: twBuild('bible').length,
    strip: UI_STRIP.some(g => g.items.includes('bible')),
    lvl: Array.isArray(UI_LVL.bible),
    kw: typeof PAL_INTENT_KW === 'undefined' ? 'skip' : true,
    cmd: palCommands().some(c => c.title === t('bb.btn')),
    en: Object.keys(D).filter(k => k.startsWith('bb.') || k.startsWith('tw.bible.') || ['pal.k.bible', 'rv.n.bible', 'rv.g.bible'].includes(k)).filter(k => /[А-Яа-яЁё]/.test(D[k][1])),
    twMissing: [1, 2, 3, 4].filter(i => !D['tw.bible.' + i] || !D['tw.bible.' + i + '.p']).length,
    group: RV_GROUP.b, noun: RV_NOUN.b,
  }));
  ok(wire.tool, 'пункт в «Инструментах»'); ok(wire.lesson, 'есть урок'); ok(wire.spec && wire.steps === 6, 'есть практика (6 шагов)', wire.steps);
  ok(wire.strip && wire.lvl, 'в разделе «Тексты» и в режимах'); ok(wire.cmd, 'команда в Ctrl+K');
  ok(!wire.en.length, 'в английских текстах нет кириллицы', wire.en); ok(wire.twMissing === 0, 'тексты практики на месте');
  ok(wire.group === 'bible' && wire.noun === 'bible', 'окно проверки правок знает статьи Библии');

  console.log('— нормализация');
  const nm = await ev(() => {
    const c = JSON.parse(JSON.stringify(P)); const ch = c.characters[0].id, nd = c.nodes[0].id;
    c.bible = [{ id: 'x1', parent: 'x2', title: 'A', st: 'zzz', chars: [ch, 'nope'], nodes: [nd, nd], vars: ['no'], hist: [{ at: 1, title: 'o', text: 't', st: 'bad' }, null] }, { id: 'x2', parent: 'x1', title: 'B' }, { id: 'x1', parent: 'ghost', title: 'C' }, 5, null];
    const r = normalize(c).bible;
    return { n: r.length, ids: new Set(r.map(e => e.id)).size, st: r[0].st, chars: r[0].chars.length, nodes: r[0].nodes.length, vars: r[0].vars.length, hist: r[0].hist.length, hs: r[0].hist[0].st, cyc: r[0].parent === '' || r[1].parent === '', parent3: r[2].parent };
  });
  ok(nm.n === 3 && nm.ids === 3, 'мусорные записи отброшены, повторные id заменены', nm);
  ok(nm.st === 'draft' && nm.hs === 'draft', 'неизвестный статус → «Предварительно»');
  ok(nm.chars === 1 && nm.nodes === 1 && nm.vars === 0, 'связи с несуществующим выброшены, повторы убраны', nm);
  ok(nm.cyc && nm.parent3 === '', 'замкнутая цепочка «лежит в» разорвана, чужой родитель сброшен', nm);

  console.log('— окно: создание и дерево');
  await ev(() => TOOL_ITEMS.find(x => x.id === 'bible').run());
  await p.waitForSelector('.bb-m');
  ok(await p.locator('#bb-empty').count() === 1 && await p.locator('#bb-nosel').count() === 1, 'пустая Библия: подсказки');
  await click('#bb-new');
  await p.waitForSelector('#bb-title');
  await p.waitForSelector('.bb-row.on'); await p.waitForTimeout(200);                    // окно перерисовывается после выбора новой статьи: поля вписываем в уже готовые
  await p.fill('#bb-title', 'Алиса'); await p.fill('#bb-cat', 'Персонажи'); await p.fill('#bb-alias', 'Аля');
  await p.fill('#bb-ta', '## Кто это\nГлавная героиня.\n\n- первое\n- второе\n\n| Возраст | Рост |\n|---|---|\n| 16 | 165 |\n\nСм. [[Школа]] и **жирный**, *курсив*, https://example.com/x и [сайт](https://example.org).');
  ok(await ev(() => P.bible.length === 1 && P.bible[0].title === 'Алиса' && P.bible[0].cat === 'Персонажи' && P.bible[0].alias === 'Аля'), 'статья создана, поля сохраняются');
  ok(await p.locator('.bb-row.on .bb-rt').innerText() === 'Алиса', 'название сразу в списке слева');
  await click('#bb-mode button:nth-child(1)');
  const view = await ev(() => { const d = document.querySelector('.bb-doc'); return { h2: !!d.querySelector('h3'), ul: d.querySelectorAll('ul li').length, tbl: d.querySelectorAll('table.bb-tbl tr').length, b: !!d.querySelector('b'), i: !!d.querySelector('i'), miss: !!d.querySelector('a.bb-xl.miss'), urls: d.querySelectorAll('a.bb-url').length }; });
  ok(view.h2 && view.ul === 2 && view.tbl === 2 && view.b && view.i && view.miss && view.urls === 2, 'оформление: заголовок, список, таблица, жирный, курсив, ссылки', view);
  await p.locator('a.bb-xl.miss').click();
  await p.waitForTimeout(100);
  ok(await ev(() => P.bible.length === 2 && P.bible[1].title === 'Школа'), 'ссылка на несуществующую статью создаёт её');
  await p.waitForSelector('#bb-title');
  await click('#bb-sub');
  await p.fill('#bb-title', 'Кабинет химии');
  ok(await ev(() => { const k = P.bible[2]; return k.parent === P.bible[1].id && k.title === 'Кабинет химии'; }), 'вложенная статья лежит в выбранной');
  ok(await p.locator('.bb-row').count() === 3, 'в дереве три строки');
  const pad = await ev(() => [...document.querySelectorAll('.bb-row')].map(r => parseInt(r.style.paddingLeft)));
  ok(pad[2] > pad[1] && pad[1] === pad[0], 'вложенная статья сдвинута вправо', pad);
  await p.locator('.bb-row').nth(1).locator('.bb-tg').click();
  ok(await p.locator('.bb-row').count() === 2, 'ветку можно свернуть');
  await p.locator('.bb-row').nth(1).locator('.bb-tg').click();

  console.log('— поиск и фильтры');
  await p.fill('#bb-q', 'химии'); ok(await p.locator('.bb-row:not(.dim)').count() === 1 && await p.locator('.bb-row').count() === 2, 'поиск показывает находку и её «родителей»');
  await p.fill('#bb-q', 'героиня'); ok(await p.locator('.bb-row:not(.dim) .bb-rt').first().innerText() === 'Алиса', 'поиск идёт и по тексту');
  await p.fill('#bb-q', 'ничего-такого'); ok(await p.locator('#bb-nofind').count() === 1, 'пустой результат');
  await p.fill('#bb-q', '');
  await p.selectOption('#bb-fcat', 'Персонажи'); ok(await p.locator('.bb-row:not(.dim)').count() === 1, 'фильтр по категории');
  await p.selectOption('#bb-fcat', ''); await p.selectOption('#bb-fst', 'ok'); ok(await p.locator('.bb-row').count() === 0 || await p.locator('#bb-nofind').count() === 1, 'фильтр по статусу'); await p.selectOption('#bb-fst', '');

  console.log('— статус, порядок, дублирование');
  await p.locator('.bb-row .bb-rt', { hasText: 'Алиса' }).click();
  await p.locator('#bb-st button').nth(1).click();
  ok(await ev(() => P.bible[0].st === 'ok'), 'статус «Утверждено»');
  await click('#bb-down');
  ok(await ev(() => P.bible[0].title === 'Школа' || P.bible.findIndex(e => e.title === 'Алиса') === 1), 'порядок можно менять');
  await click('#bb-dup');
  ok(await ev(() => P.bible.filter(e => e.title === 'Алиса 2').length === 1), 'дублирование');

  console.log('— упоминания и карточка блока');
  const men = await ev(() => { const e = P.bible.find(x => x.title === 'Алиса'); return { m: bbMentions(e).length, re: ['Алиса', 'Алисы', 'Алисе', 'Алису', 'Алисой'].every(w => bbRe(['Алиса']).test(w) || (bbRe(['Алиса']).lastIndex = 0, false)), no: !/Алиса/.test('Алисия') }; });
  ok(men.m > 0, 'названия статьи найдены в главах', men);
  ok(await ev(() => { const r = () => bbRe(['Алиса']); return ['Алиса', 'Алисы', 'Алисе', 'Алису', 'Алисой'].every(w => r().test(w)) && !r().test('Алисабон') && !r().test('налиса') && r().test('Ирина') === false; }), 'окончания находятся, чужие слова нет');
  ok(await ev(() => { const r = () => bbRe(['Макс']); return r().test('Максу') && r().test('Максом') && !r().test('Максимум') && !bbRe(['ИИ']).test('ИИИ'); }), 'длинные «хвосты» не цепляются');
  ok(await ev(() => { const r = bbRe(['Ирина Сергеевна']); return ['Ирина Сергеевна', 'Ирине Сергеевне', 'Ирины  Сергеевны'].every(w => (r.lastIndex = 0, r.test(w))); }), 'названия из нескольких слов склоняются по словам');
  await p.locator('.bb-row .bb-rt', { hasText: /^Алиса$/ }).click();
  await p.locator('#bb-men .bb-mopen').first().click();
  await p.waitForSelector('#bb-node', { timeout: 5000 });
  ok(await p.locator('#bb-node .bb-nc').count() >= 1, 'в окне блока видна карточка «Из Библии»');
  await ev(() => { MODALS.slice().forEach(m => m.close()); });
  await p.waitForTimeout(200);
  ok(await ev(() => { const n = P.nodes.find(x => x.type !== 'note'); return Array.isArray(bbForNode(n)); }), 'bbForNode работает');

  console.log('— связи');
  await ev(() => openBible({ sel: P.bible.find(e => e.title === 'Алиса').id }));
  await p.waitForSelector('#bb-title');
  await click('#bb-add-chars'); await p.locator('.pick-pop .pi').first().click();
  await click('#bb-add-nodes'); await p.locator('.pick-pop .pi').first().click();
  ok(await ev(() => { const e = P.bible.find(x => x.title === 'Алиса'); return e.chars.length === 1 && e.nodes.length === 1; }), 'связь с персонажем и блоком');
  ok(await p.locator('#bb-links .bb-chip').count() === 2, 'связи показаны чипами');
  await p.locator('#bb-links .bb-chip-x').first().click();
  ok(await ev(() => P.bible.find(x => x.title === 'Алиса').chars.length === 0), 'связь снимается');
  ok(await p.locator('#bb-rel .bb-rl').count() >= 1, 'видны связанные статьи');

  console.log('— история изменений');
  const h0 = await ev(() => P.bible.find(x => x.title === 'Алиса').hist.length);
  await click('#bb-mode button:nth-child(2)');
  await p.fill('#bb-ta', 'Новый текст про Алису.');
  await p.locator('.bb-row .bb-rt', { hasText: 'Школа' }).click();
  ok(await ev(h0 => P.bible.find(x => x.title === 'Алиса').hist.length === h0 + 1, h0), 'прежняя версия попала в историю');
  await p.locator('.bb-row .bb-rt', { hasText: 'Алиса' }).first().click();
  await click('#bb-hist');
  await p.waitForSelector('.bb-hr');
  await p.locator('.bb-hshow').first().click(); ok(await p.locator('.bb-hr-full').count() === 1, 'прежнюю версию можно просмотреть');
  await p.locator('.bb-hrest').first().click();
  await p.waitForTimeout(150);
  ok(await ev(h0 => { const e = P.bible.find(x => x.title === 'Алиса'); return /Главная героиня/.test(e.text) && e.hist.length === h0 + 1 && /Новый текст/.test(e.hist[0].text); }, h0), 'версия возвращена, текущая ушла в историю');

  console.log('— файлы');
  const exp = await ev(async () => {
    const out = {}; const keep = saveFile; window.saveFile = async (n, d) => { out[n] = d; };
    bbExportJson(); bbExportMd(); window.saveFile = keep; return out;
  });
  const names = Object.keys(exp);
  ok(names.length === 2 && names.some(n => n.endsWith('.json')) && names.some(n => n.endsWith('.md')), 'сохранение в .json и .md', names);
  const js = exp[names.find(n => n.endsWith('.json'))], md = exp[names.find(n => n.endsWith('.md'))];
  ok(/^# Алиса|\n# Алиса/.test(md) && /## Кабинет химии/.test(md), 'в .md вложенность — заголовки');
  const imp = await ev(async js => {
    const before = P.bible.length, again = bbImportText(js, 'b.json');
    const saved = JSON.parse(JSON.stringify(P.bible)); P.bible = [];
    const r = bbImportText(js, 'b.json');
    const k = P.bible.find(e => e.title === 'Кабинет химии'), sch = P.bible.find(e => e.title === 'Школа');
    return { before, again, r, n: P.bible.length, nested: !!k && !!sch && k.parent === sch.id, bad: bbImportText('{"x":1}', 'q.json'), md: (() => { P.bible = []; const m = bbImportText('# Мир\nтекст\n## Город\nещё\n### Район\nи ещё\n# Второй', 'm.md'); return { m, ps: P.bible.map(e => bbById(e.parent) ? bbById(e.parent).title : '-') }; })(), saved: saved.length };
  }, js);
  ok(imp.again.add === 0 && imp.again.skip === imp.before, 'повторная загрузка ничего не дублирует', imp.again);
  ok(imp.r.add === imp.saved && imp.n === imp.saved && imp.nested, 'загрузка в пустую Библию восстанавливает вложенность', imp);
  ok(imp.bad === null, 'чужой файл отвергается');
  ok(imp.md.m.add === 4 && imp.md.ps.join() === '-,Мир,Город,-', 'обычный .md превращается в дерево по заголовкам', imp.md);

  console.log('— поиск Ctrl+K, слияние, права, отмена');
  await ev(() => { P.bible = []; bbAdd({ title: 'Алиса', text: 'Героиня истории' }); bbAdd({ title: 'Дом', text: 'про Алису' }); });
  ok(await ev(() => palSearch('алис').items.filter(i => i.kind === 'bible').length === 2), 'статьи находятся в Ctrl+K');
  ok(await ev(() => { const M = mgEntities(P), out = mgBuild(M, P); return JSON.stringify(out.bible) === JSON.stringify(P.bible) && [...M.keys()].filter(k => k.startsWith('b/')).length === 2; }), 'слияние: статьи переживают разбор и сборку');
  ok(await ev(() => aclNeed('b/b_1', null, { id: 'b_1' }, { can: a => a === 'text' }, null) === '' && aclNeed('b/b_1', null, { id: 'b_1' }, { can: () => false }, null) === 'text'), 'права: правят те, у кого есть доступ к текстам');
  const und = await ev(() => { const n0 = P.bible.length; bbAdd({ title: 'Лишняя' }); const n1 = P.bible.length; undo(); return [n0, n1, P.bible.length]; });
  ok(und[1] === und[0] + 1 && und[2] === und[0], 'создание статьи отменяется', und);

  console.log('— строка над главой и окно проверки правок');
  const strip = await ev(async () => {
    const n = P.nodes.find(x => x.files.some(f => /Алис/.test(f.script || '') || /Алис/.test(f.summary || ''))) || P.nodes[0];
    const f = n.files.find(f => /Алис/.test((f.script || '') + (f.summary || ''))) || n.files[0];
    const el = bbFileStrip(n, f); return { has: !!el, n: el ? el.querySelectorAll('.bb-nc').length : 0, hasFile: !!f };
  });
  ok(strip.hasFile && strip.has && strip.n >= 1, 'над текстом главы видна строка «Из Библии»', strip);
  await ev(() => { const n = P.nodes.find(x => x.files.some(f => /Алис/.test((f.script || '') + (f.summary || '')))); const f = n.files.find(f => /Алис/.test((f.script || '') + (f.summary || ''))); openNodeModal(n.id, f.id); });
  await p.waitForSelector('#bb-strip', { timeout: 5000 }).catch(() => { });
  ok(await p.locator('#bb-strip .bb-nc').count() >= 1, 'строка «Из Библии» есть в окне главы');
  await ev(() => { MODALS.slice().forEach(m => m.close()); });
  await p.waitForTimeout(200);
  const rvr = await ev(() => { const base = mgEntities(P); const a = P.bible[0]; a.text = (a.text || '') + ' ещё'; bbAdd({ title: 'Новая' }); commit(true); const A = mgEntities(P); const items = rvItems(base, A, base); return { n: items.length, ok: items.every(i => i.noun === 'bible' && i.group === 'bible'), g: rvGroups(items, A, base).map(g => g.title) }; });
  ok(rvr.n === 2 && rvr.ok && rvr.g[0] === 'Библия проекта', 'окно проверки правок собирает статьи в группу «Библия проекта»', rvr);

  console.log('— удаление');
  await ev(() => { P.bible = []; const a = bbAdd({ title: 'Корень' }); bbAdd({ title: 'Ветка', parent: a.id }); openBible({ sel: a.id }); });
  await p.waitForSelector('#bb-del');
  const open = await ev(() => !!document.querySelector('.bb-m'));
  ok(open, 'окно открыто повторно');
  await click('#bb-del'); await p.waitForSelector('.dlg-actions .danger-fill'); await click('.dlg-actions .danger-fill');
  await p.waitForTimeout(200);
  ok(await ev(() => P.bible.length === 0), 'удаление уносит вложенные статьи');
  ok(await p.locator('#bb-empty').count() === 1, 'после удаления пустое состояние');

  console.log('— ошибки консоли');
  done(L.errors);
})().catch(e => { console.error(e); process.exit(2); });
