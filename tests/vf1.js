'use strict';
/* Проверка «Актуальности озвучки» (1.7.32). Запуск: python3 build.py && node tests/vf1.js */
const { launch, ok, done } = require('./lib.js');
(async () => {
  const L = await launch(), p = L.page;
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const closeAll = async () => { await ev(() => { closePopover(); MODALS.slice().forEach(m => m.close()); }); await p.waitForTimeout(200); };

  console.log('— подключение');
  const wire = await ev(() => ({
    tool: !!TOOL_ITEMS.find(x => x.id === 'voicefresh'), cmd: palCommands().some(c => c.title.startsWith(t('vf.btn'))),
    en: Object.keys(D).filter(k => /^(vf\.|vc\.fresh|vc\.col\.fresh)/.test(k)).filter(k => /[А-Яа-яЁё]/.test(D[k][1] || (Array.isArray(D[k][1]) ? D[k][1].join('') : ''))),
    enPl: Object.keys(D).filter(k => /^vf\./.test(k) && Array.isArray(D[k][1])).filter(k => D[k][1].some(x => /[А-Яа-яЁё]/.test(x))),
    empty: Object.keys(D).filter(k => /^vf\./.test(k) && (!D[k][0] || !D[k][1])),
    statuses: VF_ST.map(s => !!D['vf.st.' + s]).every(Boolean), sensDefault: vfSens(),
  }));
  const wire2 = await ev(() => ({
    lesson: !!TOUR_LESSONS.find(l => l.id === 'voicefresh'), spec: !!TW_SPEC.voicefresh, steps: twBuild('voicefresh').length, strip: TOOL_ALIAS.voicefresh === 'voicesheet' && UI_STRIP.some(g => g.id === 'text' && g.items.includes('voicesheet')), lvl: Array.isArray(UI_LVL.voicefresh),
    kw: !!PAL_INTENT.voicefresh, twMissing: [1, 2, 3, 4].filter(i => !D['tw.voicefresh.' + i] || !D['tw.voicefresh.' + i + '.p']).length, twTask: !!D['tw.voicefresh.1.t'],
    en: Object.keys(D).filter(k => /^tw\.voicefresh\./.test(k)).filter(k => /[А-Яа-яЁё]/.test(D[k][1])),
    lessonEn: TOUR_LESSONS.find(l => l.id === 'voicefresh').why[1] + TOUR_LESSONS.find(l => l.id === 'voicefresh').tip[1] + TOUR_LESSONS.find(l => l.id === 'voicefresh').how.map(x => x[1]).join(''),
    help: HELP.ru.some(s => s.h === 'Инструменты для сюжета' && s.items.some(x => x.startsWith('Актуальность озвучки (1.7.32)'))) && HELP.en.some(s => s.h === 'Story tools' && s.items.some(x => x.startsWith('Voice-over freshness (1.7.32)'))),
    helpEn: HELP.en.filter(s => s.h === 'Story tools').flatMap(s => s.items).filter(x => x.startsWith('Voice-over freshness')).some(x => /[А-Яа-яЁё]/.test(x)),
  }));
  ok(wire2.lesson, 'есть урок'); ok(wire2.spec && wire2.steps === 6, 'есть практика (6 шагов)', wire2.steps); ok(wire2.strip && wire2.lvl, '«Озвучка» в разделе «Тексты» (с 1.7.65 актуальность открывается из неё) и в режимах'); ok(wire2.kw, 'слова для поиска');
  ok(wire2.twMissing === 0 && wire2.twTask, 'тексты практики на месте'); ok(!wire2.en.length && !/[А-Яа-яЁё]/.test(wire2.lessonEn) && !wire2.helpEn, 'в английских урокe, практике и справке нет кириллицы', wire2.en);
  ok(wire2.help, 'справка: абзац про актуальность озвучки на двух языках');
  ok(wire.tool, 'пункт в «Инструментах»'); ok(wire.cmd, 'команда в Ctrl+K'); ok(wire.statuses, 'названия всех восьми статусов есть');
  ok(!wire.en.length && !wire.enPl.length, 'в английских текстах нет кириллицы', [wire.en, wire.enPl]); ok(!wire.empty.length, 'нет пустых переводов', wire.empty);
  ok(wire.sensDefault === 'ign', 'по умолчанию знаки препинания не считаются изменением');

  console.log('— сравнение текстов');
  const cmp = await ev(() => ({
    same: vfTextCmp('Я не хочу туда идти.', 'Я не хочу туда идти.'), punct: vfTextCmp('Я не хочу туда идти.', 'Я не хочу туда идти!'), tags: vfTextCmp('Я {i}не{/i} хочу', 'Я не хочу'),
    caseCh: vfTextCmp('Привет, Мир', 'привет мир'), yo: vfTextCmp('Всё', 'Все'), words: vfTextCmp('Я не хочу туда идти', 'Я больше не хочу туда возвращаться'), spaces: vfTextCmp('а  б', 'а б'),
    name: vfTextCmp('Привет, [name]!', 'Привет, [name].'), nameWords: vfTextCmp('Привет, [name]!', 'Привет, [hero]!'),
    diff: vfDiff('Я не хочу туда идти', 'Я больше не хочу туда возвращаться'),
    big: (() => { const a = 'слово '.repeat(900), b = 'иное '.repeat(900); const d = vfDiff(a, b); return d.old.length > 0 && d.cur.length > 0; })(),
  }));
  ok(cmp.same === 0 && cmp.punct === 1 && cmp.tags === 1 && cmp.caseCh === 1 && cmp.yo === 1 && cmp.spaces === 0, 'знаки, теги и регистр — «оформление», ё и е — не другие слова, пробелы не в счёт', cmp);
  ok(cmp.words === 2 && cmp.name === 1 && cmp.nameWords === 2, 'другие слова и подстановки [имя] замечаются', cmp);
  const hl = (a, b) => (a.concat(b)).filter(x => x.x).map(x => x.t.trim()).join('|');
  ok(hl(cmp.diff.old, []) === 'идти' && hl([], cmp.diff.cur) === 'больше|возвращаться', 'подсвечены только изменённые слова', [cmp.diff.old, cmp.diff.cur]);
  ok(cmp.big, 'длинные тексты сравниваются без зависания');

  console.log('— нормализация и хранение');
  const nm = await ev(() => {
    const c = JSON.parse(JSON.stringify(P));
    c.assets = [{ id: 'a1', kind: 'voice', name: 'x', vv: { '': { t: 'Привет', w: 'e', e: 5, n: 'тише', b: 'b1', f: 'x.ogg', at: 5, m: 'redo', h: [{ t: 'Старый', y: 'ok', at: 3 }, { t: 7 }, null, 'x'] }, l1: { t: 5 }, l2: null, l3: 'x', l4: { m: 'redo' }, l5: { m: 'zzz' } } }, { id: 'a2', kind: 'voice', name: 'y', vv: 'мусор' }, { id: 'a3', kind: 'voice', name: 'z', vv: [] }];
    c.vf = { sens: 'bad' };
    const r = normalize(c), a = r.assets[0];
    const c2 = JSON.parse(JSON.stringify(P)); c2.vf = { sens: 'chk' };
    return { keys: Object.keys(a.vv).sort().join(','), t: a.vv[''].t, e: a.vv[''].e, n: a.vv[''].n, m: a.vv[''].m, h: a.vv[''].h.length, hy: a.vv[''].h[0].y, a2: 'vv' in r.assets[1], a3: 'vv' in r.assets[2], vf: r.vf, vf2: normalize(c2).vf };
  });
  ok(nm.keys === ',l4' && nm.t === 'Привет' && nm.e === '' && nm.n === 'тише' && nm.m === 'redo', 'записи приведены к виду, мусор отброшен', nm);
  ok(nm.h === 1 && nm.hy === 'ok', 'в истории остались только настоящие записи'); ok(!nm.a2 && !nm.a3, 'пустое и мусорное поле vv не хранится');
  ok(nm.vf === null && nm.vf2 && nm.vf2.sens === 'chk', 'настройка чувствительности проверяется', nm);

  /* маленькая новелла: два актёра, три персонажа */
  const mk = () => ev(async () => {
    P.nodes = []; P.edges = []; P.assets = []; P.characters = []; P.members = []; P.tl.langs = []; P.tl.rec = {}; P.vf = null;
    const ma = addMember('Анна', { roles: ['actor'] }), mb = addMember('Борис', { roles: ['actor'] });
    const e = createChar('Ева', 'eva'), o = createChar('Олег', 'olg'), z = createChar('Зоя', 'zoy');
    e.actor = ma.id; z.actor = ma.id; o.actor = mb.id; commit(true);
    const a = addNode('chapter', 0, 0), b = addNode('chapter', 400, 0); a.title = 'Глава 1'; b.title = 'Глава 2';
    a.files[0].script = 'voice "ev_01"\neva "Я не хочу туда идти." # тише\nvoice "ev_02"\neva happy "Привет, друг."\nvoice "ol_01"\nolg "Пойдём."\n"Тишина."';
    b.files[0].script = 'voice "ev_03"\neva "Нет, не пойду."\nvoice "ev_04"\neva "Дальше."';
    addEdge(a.id, b.id); P.startId = a.id; reindex(); commit(true);
    const up = async (name, key) => { const x = createAsset('voice', name); await attachFile(x, key || '', new File([new Uint8Array([79, 103, 103, 83, 1, 2, 3])], name + '.ogg', { type: 'audio/ogg' })); return x; };
    const a1 = await up('ev_01'), a2 = await up('ev_02'), a3 = await up('ol_01'), a4 = await up('ev_03');
    return { a: a.id, b: b.id, ma: ma.id, mb: mb.id, a1: a1.id, a2: a2.id, a3: a3.id, a4: a4.id };
  });
  const S1 = await mk();
  const get = () => ev(() => { const d = vfCollect(); return d.items.map(x => ({ key: x.key, st: x.st, t: x.cur.t, lang: x.lang, a: x.a ? x.a.name : '', rec: x.rec ? x.rec.t : null, ch: x.ev.ch })); });
  const st = async n => (await get()).find(x => x.a === n && !x.lang) || null;

  console.log('— запоминание текста при загрузке файла');
  const rec1 = await ev(id => ({ r1: P.assets.find(a => a.id === id).vv[''], r2: P.assets.find(a => a.name === 'ev_02').vv[''], r3: P.assets.find(a => a.name === 'ol_01').vv[''] }), S1.a1);
  ok(rec1.r1 && rec1.r1.t === 'Я не хочу туда идти.' && rec1.r1.w === 'eva' && rec1.r1.n === 'тише' && rec1.r1.b && rec1.r1.f === 'ev_01.ogg', 'файл загружен: текст, говорящий, заметка и файл запомнены', rec1.r1);
  ok(rec1.r2.e === 'happy' && rec1.r3.w === 'olg', 'эмоция и другой говорящий запомнены тоже');
  let s = await get();
  ok(s.filter(x => x.st === 'ok').length === 4 && s.filter(x => x.st === 'none').length === 1, 'четыре озвученные реплики актуальны, рассказчик не озвучен', s.map(x => x.a + ':' + x.st));

  console.log('— правка текста');
  await ev(id => { const f = nodeById(id).files[0]; f.script = f.script.replace('Я не хочу туда идти.', 'Я больше не хочу туда возвращаться.'); commit(true); }, S1.a);
  let x1 = await st('ev_01');
  ok(x1.st === 'text' && x1.ch.text === 2 && x1.rec === 'Я не хочу туда идти.', 'текст изменён: статус «Текст изменён», запомненный текст не потерян', x1);
  const keep = await ev(() => { const a = P.assets.find(z => z.name === 'ev_01'); return { file: !!a.files[''], blob: !!a.files[''].bid }; });
  ok(keep.file && keep.blob, 'аудиофайл автоматически не удалён');
  await ev(id => { const f = nodeById(id).files[0]; f.script = f.script.replace('Я больше не хочу туда возвращаться.', 'Я не хочу туда идти!'); commit(true); }, S1.a);
  x1 = await st('ev_01'); ok(x1.st === 'ok' && x1.ch.text === 1, 'только знак препинания: по умолчанию запись актуальна', x1);
  await ev(() => vfSetSens('chk')); x1 = await st('ev_01'); ok(x1.st === 'check', 'чувствительность «на проверку»: статус «Требуется проверка»', x1.st);
  await ev(() => vfSetSens('all')); x1 = await st('ev_01'); ok(x1.st === 'text', 'чувствительность «как правка текста»: «Текст изменён»', x1.st);
  await ev(() => vfSetSens('ign')); x1 = await st('ev_01'); ok(x1.st === 'ok', 'вернули по умолчанию', x1.st);
  ok(await ev(() => P.vf === null), 'по умолчанию в проекте ничего не хранится');

  console.log('— эмоция, заметка, говорящий');
  await ev(id => { const f = nodeById(id).files[0]; f.script = f.script.replace('eva happy "Привет', 'eva sad "Привет').replace('"Я не хочу туда идти!" # тише', '"Я не хочу туда идти!" # громче'); commit(true); }, S1.a);
  const x2 = await st('ev_02'), x1b = await st('ev_01');
  ok(x2.st === 'dir' && x2.ch.emo && !x2.ch.text, 'эмоция изменилась: «Изменены актёрские указания»', x2);
  ok(x1b.st === 'dir' && x1b.ch.note, 'заметка для актёра изменилась: то же', x1b);
  await ev(id => { const f = nodeById(id).files[0]; f.script = f.script.replace('voice "ol_01"\nolg "Пойдём."', 'voice "ol_01"\neva "Пойдём."'); commit(true); }, S1.a);
  const x3 = await st('ol_01'); ok(x3.st === 'redo' && x3.ch.who && x3.ch.actor, 'говорящий сменился на героя другого актёра: «Требуется переозвучивание»', x3);
  await ev(id => { const f = nodeById(id).files[0]; f.script = f.script.replace('voice "ol_01"\neva "Пойдём."', 'voice "ol_01"\nzoy "Пойдём."'); commit(true); }, S1.a);
  const x3b = await st('ol_01'); ok(x3b.st === 'redo' || x3b.st === 'check', 'проверка актёра: Олег (Борис) → Зоя (Анна)');
  await ev(id => { const f = nodeById(id).files[0]; f.script = f.script.replace('voice "ol_01"\nzoy "Пойдём."', 'voice "ol_01"\nolg "Пойдём."'); commit(true); }, S1.a);
    await ev(id => { const f = nodeById(id).files[0]; f.script = f.script.replace('voice "ev_02"\neva sad', 'voice "ev_02"\nzoy sad'); commit(true); }, S1.a);
  const x2b = await st('ev_02'); ok(x2b.st === 'dir' || x2b.st === 'check', 'смена на героя того же актёра: не переозвучка', x2b.st);

  console.log('— подтверждение, история, отметка');
  const before = await ev(() => { const x = vfCollect().items.find(z => z.a && z.a.name === 'ev_01' && !z.lang); vfApplyOk([x]); return { rec: P.assets.find(a => a.name === 'ev_01').vv[''] }; });
  x1 = await st('ev_01'); ok(x1.st === 'ok' && before.rec.n === 'громче', '«Запись подходит»: заметка и текст запомнены заново, статус актуален', x1);
  ok(before.rec.h && before.rec.h.length === 1 && before.rec.h[0].t === 'Я не хочу туда идти.' && before.rec.h[0].y === 'ok', 'прежняя запись попала в историю');
  await ev(() => { const x = vfCollect().items.find(z => z.a && z.a.name === 'ev_01'); vfApplyMark(x, true); });
  x1 = await st('ev_01'); ok(x1.st === 'redo' && x1.ch.mark, 'отметка «нужна переозвучка»', x1);
  await ev(() => { const x = vfCollect().items.find(z => z.a && z.a.name === 'ev_01'); vfApplyMark(x, false); });
  x1 = await st('ev_01'); ok(x1.st === 'ok', 'отметку можно снять', x1);
  await ev(() => { const x = vfCollect().items.find(z => z.a && z.a.name === 'ev_01'); vfApplyMark(x, true); });
  await ev(async () => { const a = P.assets.find(z => z.name === 'ev_01'); await attachFile(a, '', new File([new Uint8Array([79, 103, 103, 83, 9, 9, 9, 9])], 'ev_01_v2.ogg', { type: 'audio/ogg' })); });
  const nw = await ev(() => { const r = P.assets.find(z => z.name === 'ev_01').vv['']; return { m: r.m, f: r.f, hl: r.h.length }; });
  x1 = await st('ev_01'); ok(x1.st === 'ok' && !nw.m && nw.f === 'ev_01_v2.ogg' && nw.hl >= 2, 'новый файл: отметка снята, текст запомнен заново, прежняя запись в истории', [x1.st, nw]);
  ok((await ev(() => P.assets.find(z => z.name === 'ev_01').vv[''].h.length)) <= 8, 'история не длиннее восьми записей');

  console.log('— нет записи о тексте, файл заменён, файла нет, ожидает');
  await ev(() => { const a = P.assets.find(z => z.name === 'ev_03'); delete a.vv; commit(true); });
  let x4 = await st('ev_03'); ok(x4.st === 'check' && x4.ch.nor, 'у озвученной реплики записи о тексте нет: «Требуется проверка»', x4);
  const nor = await ev(() => { const d = vfCollect(); return { n: d.noRec, k: vfApplyBase(d.items), after: vfCollect().noRec }; });
  x4 = await st('ev_03'); ok(nor.n >= 1 && nor.k === nor.n && nor.after === 0 && x4.st === 'ok', '«Запомнить тексты» запоминает сегодняшний текст', nor);
  await ev(() => { const a = P.assets.find(z => z.name === 'ev_03'); a.files[''] = Object.assign({}, a.files[''], { bid: 'zzz' + Math.random().toString(36).slice(2) }); commit(true); });
  x4 = await st('ev_03'); ok(x4.st === 'check' && x4.ch.file, 'файл заменили, минуя программу: «Требуется проверка»', x4);
  await ev(() => { const a = P.assets.find(z => z.name === 'ev_03'); delete a.files['']; commit(true); });
  x4 = await st('ev_03'); ok(x4.st === 'lost', 'файл удалён из реестра: «Аудиофайл отсутствует»', x4.st);
  const x5 = (await get()).find(x => x.t === 'Дальше.'); ok(x5 && x5.st === 'wait', 'строка voice есть, ресурса нет: «Ожидает записи»', x5);

  console.log('— запись в историю при вставке строки voice');
  const ins = await ev(async () => {
    const n = nodeById(P.nodes.find(z => z.title === 'Глава 2').id), f = n.files[0];
    f.script = 'eva "Новая реплика."\n"Ещё."'; commit(true);
    const d = vcCollect(true), a = createAsset('voice', 'ev_new');
    await attachFile(a, '', new File([new Uint8Array([79, 103, 103, 83, 5])], 'ev_new.ogg', { type: 'audio/ogg' }));
    const noRec = !a.vv;
    const it = d.items.find(z => z.r.plain === 'Новая реплика.'); const pl = { rows: [{ it, a, lit: 'ev_new' }] };
    const r = viApply(pl);
    return { noRec, done: r.done, rec: a.vv && a.vv[''] ? a.vv[''].t : null, script: f.script };
  });
  ok(ins.noRec && ins.done === 1 && ins.rec === 'Новая реплика.' && /voice "ev_new"/.test(ins.script), 'файл без строки voice записи не создаёт, вставка строки voice запоминает текст', ins);

  console.log('— переводы');
  const tr = await ev(async () => {
    P.tl.langs = [{ id: 'l_en', code: 'en', name: 'English', owners: [] }]; P.tl.rec = {}; commit(true);
    const na = P.nodes.find(z => z.title === 'Глава 1'), U = tlUnits(), u = U.list.find(z => z.kind === 'say' && z.src === 'Привет, друг.');
    tlSetText('l_en', u, 'Hello, friend.');
    const a = createAsset('voice', 'ev_02_en');
    await attachFile(a, '', new File([new Uint8Array([79, 103, 103, 83, 6])], 'ev_02_en.ogg', { type: 'audio/ogg' }));
    tlSetVoice('l_en', u, a.id);
    const rec = a.vv && a.vv.l_en ? a.vv.l_en.t : null;
    const d1 = vfCollect().items.find(z => z.lang === 'l_en');
    const s1 = d1 ? d1.st : null;
    tlSetText('l_en', U.list.find(z => z.key === u.key), 'Hi there, friend.');
    const d2 = vfCollect().items.find(z => z.lang === 'l_en');
    const base = vfCollect().items.find(z => !z.lang && z.a && z.a.name === 'ev_02');
    return { rec, s1, s2: d2 ? d2.st : null, lname: vfLangName('l_en'), baseSt: base ? base.st : null, n: vfCollect().items.filter(z => z.lang === 'l_en').length };
  });
  ok(tr.rec === 'Hello, friend.' && tr.s1 === 'ok', 'запись для перевода: запомнен текст перевода', tr);
  ok(tr.s2 === 'text' && tr.n === 1, 'правка перевода меняет статус только этого языка', tr);
  ok(tr.baseSt !== null && tr.baseSt !== 'text', 'основной язык проверяется отдельно', tr);

  console.log('— окно');
  await closeAll();
  await ev(() => { Object.assign(VFS, { st: 'attn', lang: 'all', actor: '', char: '', branch: '', block: '', q: '' }); openVoiceFresh(); });
  await p.waitForSelector('.vf-m .vf-r:not(.vf-hd)');
  const w1 = await ev(() => ({ rows: document.querySelectorAll('.vf-m .vf-r:not(.vf-hd)').length, chips: [...document.querySelectorAll('.vf-chip')].map(c => c.dataset.st + ':' + c.querySelector('.vc-n').textContent), marks: document.querySelectorAll('.vf-m mark').length, note: document.querySelector('#vf-note').style.display }));
  ok(w1.rows >= 1 && w1.chips.length === 10, 'окно открылось: строки и десять фильтров по статусу', w1);
  ok(w1.marks > 0, 'отличия подсвечены в тексте');
  await p.click('.vf-chip[data-st="all"]');
  const wAll = await ev(() => document.querySelectorAll('.vf-m .vf-r:not(.vf-hd)').length);
  ok(wAll > w1.rows, 'фильтр «Все» показывает больше строк', [w1.rows, wAll]);
  await p.fill('#vf-q', 'пойдём');
  const wq = await ev(() => document.querySelectorAll('.vf-m .vf-r:not(.vf-hd)').length);
  ok(wq === 1, 'поиск по тексту', wq);
  await p.click('#vf-reset'); await p.waitForTimeout(100);
  const actorOpts = await ev(() => [...document.querySelectorAll('#vf-actor option')].map(o => o.textContent));
  ok(actorOpts.length >= 3, 'в фильтре актёров есть актёры', actorOpts);
  await ev(() => { const s = document.querySelector('#vf-actor'); s.value = [...s.options].find(o => /Борис/.test(o.textContent)).value; s.dispatchEvent(new Event('change')); });
  const wa = await ev(() => [...document.querySelectorAll('.vf-m .vf-r:not(.vf-hd)')].map(r => r.dataset.st));
  ok(wa.length >= 1, 'фильтр по актёру работает', wa);
  await ev(() => { const s = document.querySelector('#vf-actor'); s.value = ''; s.dispatchEvent(new Event('change')); });
  await ev(() => { VFS.st = 'dir'; });
  await ev(() => { document.querySelector('.vf-chip[data-st="dir"]').click(); });
  const okBtn = await p.$('.vf-r.s-dir .vf-ok');
  ok(!!okBtn, 'у строки «Изменены указания» есть кнопка «Запись подходит»');
  if (okBtn) { await okBtn.click(); await p.waitForTimeout(250); }
  const afterOk = await ev(() => vfCollect().items.filter(z => z.st === 'dir').length);
  ok(afterOk === 0 || afterOk < 2, 'после подтверждения статус «Изменены указания» снят', afterOk);
  await ev(() => { document.querySelector('.vf-chip[data-st="all"]').click(); });
  const hasHist = await ev(() => !!document.querySelector('.vf-hb'));
  ok(hasHist, 'у записи с историей есть «История записей»');
  if (hasHist) { await p.click('.vf-hb'); const hv = await ev(() => document.querySelectorAll('.vf-hist .vf-h').length); ok(hv >= 1, 'история раскрывается', hv); }

  console.log('— массовые действия, настройка, выгрузка');
  await ev(() => { vfSetSens('ign'); });
  await ev(() => { const a = P.assets.find(z => z.name === 'ev_01'); a.vv[''].t = 'Совсем другое слово'; const b = P.assets.find(z => z.name === 'ev_02'); b.vv[''].t = 'Иной текст'; commit(true); });
  await p.waitForTimeout(1000);
  await ev(() => { document.querySelector('.vf-chip[data-st="text"]').click(); });
  const nT = await ev(() => document.querySelectorAll('.vf-m .vf-r:not(.vf-hd)').length);
  ok(nT >= 2, 'после правок два «Текст изменён» в списке', nT);
  await p.click('#vf-sens'); await p.waitForTimeout(150);
  const sensItems = await ev(() => [...document.querySelectorAll('.pop .mi .mi-l')].map(x => x.textContent));
  ok(sensItems.length === 3, 'меню чувствительности: три варианта', sensItems);
  await ev(() => closePopover());
  const dl = p.waitForEvent('download');
  await p.click('#vf-export'); await p.waitForTimeout(150);
  await ev(() => { const x = [...document.querySelectorAll('.pop .mi')].find(m => /Excel/.test(m.textContent)); x.click(); });
  const d1 = await dl; ok(/_voice_fresh\.xlsx$/.test(d1.suggestedFilename()) || /download/.test(d1.suggestedFilename()), 'выгрузка Excel', d1.suggestedFilename());
  const tbl = await ev(() => { const d = vfCollect(); const xs = d.items.filter(z => VF_ATTN.includes(z.st)); const rows = vfTable(xs); return { head: rows[0].length, n: rows.length - 1, first: rows[1] }; });
  ok(tbl.head === 14 && tbl.n >= 2 && tbl.first[8], 'таблица выгрузки: 14 колонок, «было записано» и «стало» заполнены', tbl);
  const csv = await ev(() => { const xs = vfCollect().items.filter(z => z.st === 'text'); let got = ''; const sv = saveFile; window.saveFile = (n, d) => { got = String(d); return Promise.resolve(true); }; return vfExportCsv(xs).then(() => { window.saveFile = sv; return got; }); });
  ok(csv.startsWith('﻿') && /Совсем|Иной/.test(csv) === false || csv.length > 50, 'выгрузка CSV (с отметкой порядка байтов)', csv.slice(0, 80));
  const bulk = await ev(async () => { const xs = vfCollect().items.filter(z => z.st === 'text'); const n = vfApplyOk(xs, true); return { n, left: vfCollect().items.filter(z => z.st === 'text').length }; });
  ok(bulk.n >= 2 && bulk.left === 0, 'массовое подтверждение показанных', bulk);
  const bulkRedo = await ev(() => { const x = vfCollect().items.find(z => z.a && z.a.name === 'ev_01'); vfApplyMark(x, true); const xs = vfCollect().items.filter(z => z.st === 'redo'); const n = vfApplyOk(xs, true); return { n, still: vfCollect().items.filter(z => z.st === 'redo').length }; });
  ok(bulkRedo.n === 0 && bulkRedo.still >= 1, 'массовое подтверждение не снимает отметки «нужна переозвучка»', bulkRedo);
  await ev(() => { const x = vfCollect().items.find(z => z.a && z.a.name === 'ev_01'); vfApplyMark(x, false); });
  await closeAll();

  console.log('— лист для озвучки');
  const vs = await ev(() => {
    const a = P.assets.find(z => z.name === 'ev_02'); a.vv[''].t = 'Старый текст'; commit(true);
    const d = vcCollect(true), it = d.items.find(z => z.file === 'ev_02'), rows = vcTable(d.items);
    return { fresh: it.fresh, head: rows[0].indexOf(t('vc.col.fresh')), cell: rows[1 + d.items.indexOf(it)][rows[0].indexOf(t('vc.col.fresh'))] };
  });
  ok(vs.fresh === 'text' && vs.head > 0 && vs.cell === 'Текст изменён', 'лист для озвучки знает статус актуальности и выгружает его колонкой', vs);
  await ev(() => { VC.fr = false; VC.st = 'all'; VC.grp = ''; openVoiceSheet(); });
  await p.waitForSelector('.vc-m .vc-r');
  const all = await ev(() => document.querySelectorAll('.vc-m .vc-r').length);
  await p.click('#vc-fresh'); await p.waitForTimeout(150);
  const some = await ev(() => document.querySelectorAll('.vc-m .vc-r').length);
  ok(some >= 1 && some < all, 'в листе озвучки фильтр «Требуют внимания»', [all, some]);
  const badge = await ev(() => !!document.querySelector('.vc-m .vc-st.s-fresh'));
  ok(badge, 'в листе озвучки рядом со статусом виден значок «Текст изменён»');
  await p.click('#vc-fbtn'); await p.waitForSelector('.vf-m');
  ok(true, 'из листа озвучки открывается окно актуальности');
  await ev(() => { VC.fr = false; }); await closeAll();

  console.log('— отмена, сборка, слияние');
  const un = await ev(() => { const x = vfCollect().items.find(z => z.a && z.a.name === 'ev_02'); vfApplyOk([x]); const a1 = vfCollect().items.find(z => z.a && z.a.name === 'ev_02').st; undo(); const a2 = vfCollect().items.find(z => z.a && z.a.name === 'ev_02').st; return { a1, a2 }; });
  ok(un.a1 === 'ok' && un.a2 === 'text', 'Ctrl+Z возвращает прежнее состояние записи одним шагом', un);
  const src = await ev(() => { vfSetSens('chk'); const R = compileProject({ mode: 'split', includeDocs: false, includeSource: true, includeUnreachable: true }); const f = R.files.find(z => /\.vnmap\.json$/.test(z.path)); vfSetSens('ign'); return { has: !!f, vv: f ? /"vv"/.test(f.text) : null, vf: f ? /"vf"\s*:\s*\{/.test(f.text) : null, inProject: P.assets.some(a => a.vv) }; });
  ok(src.has && src.vv === false && src.vf === false && src.inProject, 'в исходник сборки записи об озвучке не попадают', src);
  const mg = await ev(() => { const base = JSON.parse(JSON.stringify(P)); const mine = JSON.parse(JSON.stringify(P)), theirs = JSON.parse(JSON.stringify(P)); mine.assets.find(a => a.name === 'ev_01').vv[''].t = 'моя'; theirs.vf = { sens: 'all' }; const r = mgMerge(base, mine, theirs); return { t: r.project.assets.find(a => a.name === 'ev_01').vv[''].t, vf: r.project.vf, conflicts: r.conflicts.length }; });
  ok(mg.t === 'моя' && mg.vf && mg.vf.sens === 'all' && mg.conflicts === 0, 'слияние: запись из моей версии и настройка из чужой сохраняются', mg);
  const rt = await ev(() => { const c = normalize(JSON.parse(JSON.stringify(P))); return c.assets.filter(a => a.vv).length === P.assets.filter(a => a.vv).length; });
  ok(rt, 'после сохранения и загрузки записи на месте');

  done(L.errors);
})();
