'use strict';
/* Проверка «Профилей тестирования» (1.7.31). Запуск: python3 build.py && node tests/tp1.js */
const { launch, ok, done } = require('./lib.js');
(async () => {
  const L = await launch(), p = L.page;
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const closeAll = async () => { await ev(() => { closePopover(); MODALS.slice().forEach(m => m.close()); }); await p.waitForTimeout(200); };

  console.log('— подключение');
  const wire = await ev(() => ({
    tool: !!TOOL_ITEMS.find(x => x.id === 'tprof'), lesson: !!TOUR_LESSONS.find(l => l.id === 'tprof'),
    spec: !!TW_SPEC.tprof, steps: twBuild('tprof').length,
    strip: UI_STRIP.some(g => g.items.includes('tprof')), lvl: Array.isArray(UI_LVL.tprof),
    cmd: palCommands().some(c => c.title === t('tp.btn')), kw: !!PAL_INTENT.tprof,
    en: Object.keys(D).filter(k => /^(tp\.|tw\.tprof\.)/.test(k) || ['pal.k.tprof', 'rv.n.tprof', 'rv.g.tprof', 'pl.tab.chg'].includes(k)).filter(k => /[А-Яа-яЁё]/.test(D[k][1])),
    empty: Object.keys(D).filter(k => /^tp\./.test(k) && (!D[k][0] || !D[k][1])),
    twMissing: [1, 2, 3, 4, 5].filter(i => !D['tw.tprof.' + i] || !D['tw.tprof.' + i + '.p']).length, twTask: !!D['tw.tprof.1.t'],
    group: RV_GROUP.t + '/' + RV_NOUN.t, lessonEn: TOUR_LESSONS.find(l => l.id === 'tprof').why[1] + TOUR_LESSONS.find(l => l.id === 'tprof').tip[1],
    help: HELP.ru.some(s => s.h === 'Встроенный плеер' && s.items.some(x => x.startsWith('Профили тестирования (1.7.31)'))) && HELP.en.some(s => s.h === 'Built-in player' && s.items.some(x => x.startsWith('Test profiles (1.7.31)'))),
    hasList: Array.isArray(P.tprofiles), tabs: PL_TABS.join(','),
  }));
  ok(wire.tool, 'пункт в «Инструментах»'); ok(wire.lesson, 'есть урок'); ok(wire.spec && wire.steps === 7, 'есть практика (7 шагов)', wire.steps);
  ok(wire.strip && wire.lvl, 'в разделе «Игра» и в режимах'); ok(wire.cmd, 'команда в Ctrl+K'); ok(wire.kw, 'слова для поиска');
  ok(!wire.en.length, 'в английских текстах нет кириллицы', wire.en); ok(!wire.empty.length, 'нет пустых переводов', wire.empty);
  ok(wire.twMissing === 0 && wire.twTask, 'тексты практики на месте'); ok(!/[А-Яа-яЁё]/.test(wire.lessonEn), 'в английском уроке нет кириллицы');
  ok(wire.group === 'tprof/tprof', 'окно проверки правок знает профили'); ok(wire.help, 'справка: абзацы про профили на двух языках в разделе плеера');
  ok(wire.hasList, 'у проекта есть список профилей'); ok(wire.tabs === 'vars,chg,hist,warn', 'в плеере есть вкладка «Изменения»', wire.tabs);

  console.log('— нормализация');
  const nm = await ev(() => {
    const c = JSON.parse(JSON.stringify(P));
    c.tprofiles = [
      { id: 't1', name: 'Первый', desc: 5, start: { nid: 'n1' }, vars: { trust: 3, ok: true, name: 'Макс', none: null, bad: { a: 1 }, 'x y': 1, f: () => 1, big: 1e999, arr: [1] }, pers: { seen: true, '1bad': 2 }, endings: ['a', 'a', 7, '', 'b'], ach: 'нет', at: 'x' },
      { id: 't1', name: 'Повтор id' }, null, 5, 'x', { name: 'Без id', start: 3, vars: 5 },
    ];
    const r = normalize(c), a = r.tprofiles[0];
    return { n: r.tprofiles.length, ids: new Set(r.tprofiles.map(x => x.id)).size, desc: a.desc, nid: a.start.nid, vars: Object.keys(a.vars).sort().join(','), pers: Object.keys(a.pers).join(','), endings: a.endings.join(','), ach: a.ach.length,
      at: typeof a.at, nid3: r.tprofiles[2].start.nid, v3: Object.keys(r.tprofiles[2].vars).length, id3: !!r.tprofiles[2].id, trust: a.vars.trust, nm: a.vars.name, none: a.vars.none };
  });
  ok(nm.n === 3 && nm.ids === 3, 'мусорные записи отброшены, повторные id заменены', nm);
  ok(nm.vars === 'name,none,ok,trust', 'в значениях остались только флаги, числа, строки и None, имена проверены', nm.vars);
  ok(nm.trust === 3 && nm.nm === 'Макс' && nm.none === null, 'значения сохранились как были');
  ok(nm.pers === 'seen' && nm.endings === 'a,b' && nm.ach === 0, 'постоянные, концовки и достижения приведены в порядок', nm);
  ok(nm.desc === '5' && nm.nid === 'n1' && nm.at === 'number' && nm.nid3 === '' && nm.v3 === 0 && nm.id3, 'остальные поля исправлены', nm);

  console.log('— движок: подстановка значений');
  const eng = await ev(() => {
    const prog = plParseScript([{ text: 'default trust = 0\ndefault met = False\ndefault persistent.runs = 5\nlabel start:\n    "Раз"\n    $ trust += 1\n    "Два"\n    $ persistent.runs += 1\n    $ reach_ending("e1")\n    return\n' }]);
    const g = new PlGame(prog, { initVars: { trust: 7, met: true, extra: 'x' }, persistVars: { runs: 40, other: false }, persist: new Set(['e0']), notifyAll: true, maxSteps: 1000 });
    const o = {};
    let e = g.begin('start'); o.say1 = e.type; o.v1 = JSON.stringify([g.vars.trust, g.vars.met, g.vars.extra]); o.runs0 = g.persistent.runs; o.other = g.persistent.other;
    e = g.advance(); o.v2 = g.vars.trust; e = g.advance(); o.runs = g.persistent.runs; o.endings = [...g.persistent.endings].sort().join(',');
    o.again = (() => { g.persistent.endings.add('e1'); g.begin('start'); g.advance(); const x = g.advance(); return (x.notices || []).some(n => n.type === 'ending' && n.key === 'e1'); })();
    g.begin('start'); o.restart = JSON.stringify([g.vars.trust, g.vars.met]); o.runsKeep = g.persistent.runs;
    const g2 = new PlGame(prog, { maxSteps: 1000 }); g2.begin('start'); o.plain = JSON.stringify([g2.vars.trust, g2.vars.met, g2.persistent.runs]);
    const g3 = new PlGame(prog, { persist: new Set(['e1']), maxSteps: 1000 }); g3.begin('start'); g3.advance(); const y = g3.advance(); o.silent = !(y.notices || []).some(n => n.type === 'ending');
    return o;
  });
  ok(eng.v1 === '[7,true,"x"]', 'начальные значения профиля подставлены поверх default', eng.v1);
  ok(eng.runs0 === 40 && eng.other === false, 'постоянные значения профиля стоят до запуска (default persistent не затирает)', [eng.runs0, eng.other]);
  ok(eng.v2 === 8 && eng.runs === 41, 'игра дальше считает от значений профиля', [eng.v2, eng.runs]);
  ok(eng.endings === 'e0,e1', 'открытая заранее концовка сохраняется, новая добавляется', eng.endings);
  ok(eng.again, 'с notifyAll сообщается и о концовке, открытой заранее');
  ok(eng.restart === '[7,true]' && eng.runsKeep === 42, 'повторный запуск: переменные снова из профиля, постоянные помнятся', eng);
  ok(eng.plain === '[0,false,5]', 'без профиля всё как раньше', eng.plain); ok(eng.silent, 'без notifyAll о заранее открытой концовке не сообщается');

  /* маленькая новелла: три главы, число, флаг, финал */
  const mk = () => ev(() => {
    P.nodes = []; P.edges = []; P.vars = []; P.tprofiles = []; P.hscenes = [];
    const vt = { id: uid('v'), name: 'trust', value: '0', type: 'number', notes: '' }, vm = { id: uid('v'), name: 'met', value: 'False', type: 'flag', notes: '' };
    P.vars.push(vt, vm);
    const a = addNode('chapter', 0, 0), b = addNode('chapter', 400, 0), c = addNode('ending', 800, 0);
    a.title = 'Глава 1'; b.title = 'Глава 2'; c.title = 'Финал';
    a.files[0].script = '"Начало."\n$ trust += 2\n$ met = True\n"Конец первой."';
    b.files[0].script = '"Середина."\n$ trust += 1\n"Конец второй."';
    c.files[0].script = '"Развязка."\nif trust >= 3:\n    "Тёплый финал."\nelse:\n    "Холодный финал."';
    addEdge(a.id, b.id); addEdge(b.id, c.id); P.startId = a.id; reindex(); commit(true);
    return { a: a.id, b: b.id, c: c.id, vt: vt.id };
  });
  const ids = await mk();

  console.log('— создание, копия, лимит, отмена');
  const crud = await ev(ids => {
    const o = {};
    const x = tpAdd({ name: 'Первый', vars: { trust: 1 } }), y = tpAdd({});
    o.n = tpList().length; o.defName = y.name; o.prefix = x.id[0];
    const d = tpDup(x); o.dup = d.name + '|' + d.id !== x.id + '|' + JSON.stringify(d.vars) + '|' + (d.id !== x.id);
    d.vars.trust = 9; o.indep = x.vars.trust;
    tpRemove(d.id); o.afterDel = tpList().length;
    for (let i = 0; i < 70; i++) tpAdd({}); o.max = tpList().length;
    P.tprofiles = []; commit(true);
    return o;
  }, ids);
  ok(crud.n === 2 && crud.prefix === 't' && /\d/.test(crud.defName), 'профили создаются, id с буквой t, название по умолчанию', crud);
  ok(crud.dup && crud.indep === 1, 'копия независима от оригинала', crud); ok(crud.afterDel === 2, 'удаление работает');
  ok(crud.max === 60, 'больше 60 профилей не бывает', crud.max);
  const und = await ev(() => { const x = tpAdd({ name: 'Отмена' }); commit(true); const n1 = tpList().length; undo(); return { n1, n2: tpList().length }; });
  ok(und.n1 === 1 && und.n2 === 0, 'Ctrl+Z убирает профиль', und);

  console.log('— старт с середины: чего не хватает');
  const mid = await ev(ids => {
    const o = {};
    const none = tpAdd({ name: 'С начала' }); o.rows0 = tpMissing(none).rows.length;
    const fin = tpAdd({ name: 'Финал', start: { nid: ids.c } });
    const M = tpMissing(fin); o.names = M.rows.map(r => r.v.name).sort().join(','); o.singles = JSON.stringify(M.rows.map(r => [r.v.name, r.single]).sort());
    o.text = tpMissText(M.rows);
    fin.vars.trust = 3; o.after1 = tpMissing(fin).rows.map(r => r.v.name).join(',');
    const n = tpFillUsual(fin); o.filled = n; o.vars = JSON.stringify(fin.vars); o.after2 = tpMissing(fin).rows.length;
    const b = tpAdd({ name: 'Вторая', start: { nid: ids.b } }); o.bRows = JSON.stringify(tpMissing(b).rows.map(r => [r.v.name, r.single]).sort());
    const gone = tpAdd({ name: 'Нет блока', start: { nid: 'nope' } }); o.gone = tpMissing(gone).rows.length + '/' + tpMissing(gone).unreach;
    o.start = JSON.stringify([tpStartOf(tpInfo().blocks, none), tpStartOf(tpInfo().blocks, gone), (tpStartOf(tpInfo().blocks, fin) || {}).title]);
    return o;
  }, ids);
  ok(mid.rows0 === 0, 'при старте с начала предупреждать не о чем');
  ok(mid.names === 'met,trust' && mid.singles === '[["met",true],["trust",3]]', 'к финалу игра уже меняет доверие и флаг; программа знает обычные значения', mid);
  ok(mid.text.includes('trust') && mid.text.includes('3') && mid.text.includes('True'), 'текст предупреждения называет переменные и обычные значения', mid.text);
  ok(mid.after1 === 'met', 'заданное в профиле из предупреждения пропадает', mid.after1);
  ok(mid.filled === 1 && JSON.parse(mid.vars).met === true && mid.after2 === 0, '«Подставить обычные значения» подставляет однозначные', mid);
  ok(mid.bRows === '[["met",true],["trust",2]]', 'для второй главы свои обычные значения', mid.bRows);
  ok(mid.gone === '0/false', 'у несуществующего блока предупреждений нет'); ok(mid.start === '[null,{"missing":true},"Финал"]', 'старт: пусто / блока нет / название блока', mid.start);

  console.log('— запуск в плеере');
  await ev(() => { P.tprofiles = []; });
  const prof = await ev(ids => { const x = tpAdd({ name: 'Вторая глава', start: { nid: ids.b }, vars: { trust: 2, met: true }, pers: { seen: true }, endings: ['old'], ach: [] }); return x.id; }, ids);
  await ev(id => { openPlayer({ profile: id }); }, prof);
  await p.waitForFunction(() => PLAY && PLAY.g && PLAY.ev, null, { timeout: 15000 });
  const pl0 = await ev(() => ({ name: tpName(PLAY.profile), where: PLAY.where.textContent, vars: JSON.stringify([PLAY.g.vars.trust, PLAY.g.vars.met]), seen: PLAY.g.persistent.seen, ends: [...PLAY.persist].join(','), glob: [...(PL_ENDINGS[P.name || 'project'] || [])].join(','),
    btn: document.getElementById('pl-prof') && document.getElementById('pl-prof').textContent, say: PLAY.ev.type + ':' + PLAY.ev.text, startVars: JSON.stringify(PLAY.startVars), toast: (document.querySelector('.toast') || {}).textContent || '' }));
  ok(pl0.where.includes('Глава 2') && pl0.say === 'say:Середина.', 'плеер начал с блока профиля', pl0);
  ok(pl0.vars === '[2,true]' && pl0.seen === true, 'значения профиля на месте, постоянное задано', pl0);
  ok(pl0.ends === 'old' && pl0.glob === '', 'концовки профиля свои, общие не тронуты', pl0);
  ok(pl0.btn.includes('Вторая глава'), 'в шапке плеера видно профиль', pl0.btn); ok(pl0.toast.includes('Вторая глава') && pl0.toast.includes('Глава 2'), 'при запуске подпись с названием профиля и блока', pl0.toast);
  ok(pl0.startVars === '{"trust":2,"met":true}', 'для вкладки «Изменения» запомнены исходные значения', pl0.startVars);

  // идём дальше до конца
  const run = await ev(async () => {
    const o = { steps: 0 };
    while (PLAY.ev && PLAY.ev.type !== 'end' && o.steps++ < 40) { plNext(PLAY); await new Promise(r => setTimeout(r, 30)); }
    o.type = PLAY.ev && PLAY.ev.type; o.trust = PLAY.g.vars.trust;
    o.log = JSON.stringify(PLAY.vlog.map(x => [x.k, x.a, x.b]));
    return o;
  });
  ok(run.type === 'end' && run.trust === 3, 'игра дошла до конца от значений профиля (2 + 1)', run);
  ok(run.log === '[["trust",2,3]]', 'журнал изменений записал «доверие 2 → 3»', run.log);
  const chg = await ev(async () => { plPanel(PLAY, true); const ps = plPS(); ps.tab = 'chg'; plSide(PLAY); await new Promise(r => setTimeout(r, 100));
    return { sum: (document.getElementById('tp-chg-sum') || {}).textContent, row: (document.querySelector('#tp-chg-tbl .pl-var') || {}).textContent, log: (document.getElementById('tp-chg-log') || {}).textContent, reset: !!document.getElementById('tp-chg-reset') }; });
  ok(chg.sum && chg.sum.includes('1') && /trust/.test(chg.row) && chg.row.includes('2') && chg.row.includes('3'), 'вкладка «Изменения»: итог и строка «было → стало»', chg);
  ok(/trust/.test(chg.log || '') && chg.reset, 'в журнале есть строка, есть кнопка сброса', chg);
  // сброс
  const rs = await ev(async () => {
    PLAY.g.vars.trust = 99; PLAY.persist.add('x'); PLAY.g.persistent.seen = false; PLAY.g.persistent.junk = 1;
    document.getElementById('tp-chg-reset').click(); await new Promise(r => setTimeout(r, 200));
    return { trust: PLAY.g.vars.trust, ends: [...PLAY.persist].join(','), seen: PLAY.g.persistent.seen, junk: PLAY.g.persistent.junk, where: PLAY.where.textContent, say: PLAY.ev.text, vlog: PLAY.vlog.length };
  });
  ok(rs.trust === 2 && rs.ends === 'old' && rs.seen === true && rs.junk === undefined, 'сброс к значениям профиля: переменные, концовки, постоянные', rs);
  ok(rs.where.includes('Глава 2') && rs.say === 'Середина.' && rs.vlog === 0, 'после сброса старт заново с блока профиля, журнал пуст', rs);
  // кнопка «Начать заново» тоже с профиля
  const rr = await ev(async () => { PLAY.g.vars.trust = 50; document.getElementById('pl-restart').click(); await new Promise(r => setTimeout(r, 150)); return { trust: PLAY.g.vars.trust, where: PLAY.where.textContent }; });
  ok(rr.trust === 2 && rr.where.includes('Глава 2'), '«Заново» в плеере возвращает к профилю', rr);

  console.log('— сохранить состояние как профиль');
  const fr = await ev(async () => {
    // дойдём до середины главы 2 и поменяем значение: профиль берёт значения на входе в блок
    plNext(PLAY); await new Promise(r => setTimeout(r, 60));
    PLAY.g.persistent.seen2 = 'да';
    const d = tpFromRun(PLAY);
    return { start: d.start.nid, vars: JSON.stringify(d.vars), pers: JSON.stringify(d.pers), ends: d.endings.join(','), skipped: d.skipped.length };
  });
  ok(fr.start === ids.b, 'профиль «из прохождения»: старт с текущего блока', fr);
  ok(fr.vars === '{"trust":2,"met":true}', 'значения берутся на входе в блок и только отличающиеся от проекта', fr.vars);
  ok(JSON.parse(fr.pers).seen === true && JSON.parse(fr.pers).seen2 === 'да' && fr.ends === 'old', 'постоянные и концовки в профиле', fr);
  const sv = await ev(async () => {
    const pr = tpSaveFromRun(PLAY);
    await new Promise(r => setTimeout(r, 120));
    const inp = document.querySelector('.dlg input'); inp.value = 'Снимок'; [...document.querySelectorAll('.dlg .btn.primary')].pop().click();
    const x = await pr; return { name: x && x.name, n: tpList().length, nid: x && x.start.nid };
  });
  ok(sv.name === 'Снимок' && sv.n === 2 && sv.nid === ids.b, 'через кнопку создан профиль «Снимок»', sv);
  // меню профиля в плеере
  const menu = await ev(async () => { document.getElementById('pl-prof').click(); await new Promise(r => setTimeout(r, 120)); const t0 = [...document.querySelectorAll('.pop .mi .mi-l')].map(x => x.textContent); closePopover(); return t0; });
  ok(menu.some(x => x.includes('Сбросить')) && menu.some(x => x.includes('Сохранить состояние')) && menu.some(x => x === 'Снимок') && menu.some(x => x.includes('Обычный запуск')), 'меню «Профиль» в плеере', menu);
  // закрытие плеера запоминает постоянные значения
  const keep = await ev(() => { const id = PLAY.profile.id; PLAY.g.persistent.later = 'запомни'; PLAY.m.close(); const s = tpStore(tpById(id)); return { later: s.pers.later, seen: s.pers.seen, ends: [...s.endings].join(',') }; });
  ok(keep.later === 'запомни' && keep.seen === true && keep.ends === 'old', 'после закрытия плеера постоянные значения запомнены для следующего запуска', keep);
  const reopen = await ev(async id => { openPlayer({ profile: id }); await new Promise(r => setTimeout(r, 1500)); const v = PLAY && PLAY.g && PLAY.g.persistent.later; const o = { later: v }; if (PLAY) PLAY.m.close(); return o; }, prof);
  ok(reopen.later === 'запомни', 'следующий запуск профиля начинает с запомненных постоянных значений', reopen);
  const edit1 = await ev(id => { const x = tpById(id); x.pers = { seen: false }; commit(true); const s = tpStore(x); return { later: s.pers.later, seen: s.pers.seen }; }, prof);
  ok(edit1.later === undefined && edit1.seen === false, 'если профиль изменили, запомненное состояние берётся заново', edit1);

  console.log('— плеер: без профиля и смена профиля');
  const sw = await ev(async id => {
    openPlayer(); await new Promise(r => setTimeout(r, 1500));
    const o = { prof0: PLAY.profile, trust0: PLAY.g.vars.trust, where0: PLAY.where.textContent, glob: PLAY.persist === (PL_ENDINGS[P.name || 'project']) };
    openPlayer({ profile: id }); await new Promise(r => setTimeout(r, 1800));
    o.prof1 = PLAY.profile && PLAY.profile.id === id; o.trust1 = PLAY.g.vars.trust; o.where1 = PLAY.where.textContent; o.one = MODALS.filter(m => m.tag !== 'hsplay').length;
    openPlayer({ profile: '' }); await new Promise(r => setTimeout(r, 1800));
    o.prof2 = PLAY.profile; o.trust2 = PLAY.g.vars.trust; o.where2 = PLAY.where.textContent;
    PLAY.m.close(); return o;
  }, prof);
  ok(sw.prof0 === null && sw.trust0 === 0 && sw.where0.includes('Глава 1') && sw.glob, 'обычный запуск не меняется: начало игры, общие концовки', sw);
  ok(sw.prof1 && sw.trust1 === 2 && sw.where1.includes('Глава 2'), 'другой профиль открывает плеер заново', sw);
  ok(sw.prof2 === null && sw.trust2 === 0 && sw.where2.includes('Глава 1') && sw.one === 1, '«Без профиля» возвращает обычный запуск, окно одно', sw);
  const stale = await ev(async () => { const x = tpAdd({ name: 'Устаревший', start: { nid: 'deleted' } }); openPlayer({ profile: x.id }); await new Promise(r => setTimeout(r, 1800));
    const o = { where: PLAY.where.textContent, warns: PLAY.g.warns.join('|'), toast: (document.querySelector('.toast') || {}).textContent || '' }; PLAY.m.close(); return o; });
  ok(stale.where.includes('Глава 1') && stale.warns.includes('нет на карте'), 'если блока нет, старт с начала игры и пометка в предупреждениях', stale);
  const warnRun = await ev(async ids => { const x = tpAdd({ name: 'Без значений', start: { nid: ids.c } }); openPlayer({ profile: x.id }); await new Promise(r => setTimeout(r, 1800));
    const o = { warns: PLAY.g.warns.join('|'), toast: (document.querySelector('.toast') || {}).textContent || '', trust: PLAY.g.vars.trust }; PLAY.m.close(); return o; }, ids);
  ok(warnRun.warns.includes('trust') && warnRun.warns.includes('met') && warnRun.toast.includes('trust'), 'старт с середины: предупреждение о незаданных переменных в плеере', warnRun);
  ok(warnRun.trust === 0, 'и значения не подставляются сами (профиль честно задаёт только своё)', warnRun.trust);

  console.log('— автопрогон с профилем');
  const ar = await ev(async ids => {
    P.tprofiles = [];
    const none = await arCompute(Object.assign({}, arCfg(), { prof: '', voice: false }), { status() { }, cancelled: () => false });
    const warm = tpAdd({ name: 'Тёплый', start: { nid: ids.c }, vars: { trust: 3, met: true } });
    const cold = tpAdd({ name: 'Холодный', start: { nid: ids.c }, vars: { trust: 0, met: false } });
    const first = tpAdd({ name: 'Позже', start: { nid: ids.b }, vars: { trust: 2 }, endings: ['preopen'] });
    const rw = await arCompute(Object.assign({}, arCfg(), { prof: warm.id, voice: false }), { status() { }, cancelled: () => false });
    const rc = await arCompute(Object.assign({}, arCfg(), { prof: cold.id, voice: false }), { status() { }, cancelled: () => false });
    const rb = await arCompute(Object.assign({}, arCfg(), { prof: first.id, voice: false }), { status() { }, cancelled: () => false });
    const t = r => r.blocks.map(b => b.title + ':' + (b.t == null ? '-' : 'ok')).join(',');
    return { none: t(none), warm: t(rw), cold: t(rc), later: t(rb), p0: none.profile, pw: rw.profile, pb: rb.profile, endsNone: none.endRows.length, endsW: rw.endRows.length, tw: rw.endRows.map(x => x.vars && x.vars.trust).join(','), tc: rc.endRows.map(x => x.vars && x.vars.trust).join(',') };
  }, ids);
  ok(ar.none === 'Глава 1:ok,Глава 2:ok,Финал:ok' && ar.p0 === null, 'без профиля автопрогон как прежде', ar.none);
  ok(ar.warm === 'Глава 1:-,Глава 2:-,Финал:ok' && ar.pw && ar.pw.mid && ar.pw.start === 'Финал', 'с профилем считается от его блока', ar);
  ok(ar.tw === '3' && ar.tc === '0', 'значения профиля доходят до результата (тёплый 3, холодный 0)', ar);
  ok(ar.later === 'Глава 1:-,Глава 2:ok,Финал:ok' && ar.pb.name === 'Позже', 'старт со второй главы: считаются вторая и финал', ar.later);
  // окно автопрогона: выбор профиля и запись в результате
  const arUi = await ev(async ids => {
    const pr = tpList().find(x => x.name === 'Позже'); arCfg().prof = pr.id; saveSettings();
    openAutorun(); await new Promise(r => setTimeout(r, 300));
    const sel = document.querySelector('.ar-m select.ar-prof'); const o = { sel: !!sel, val: sel && sel.value === pr.id, opts: sel ? sel.options.length : 0 };
    document.getElementById('ar-go').click(); await new Promise(r => setTimeout(r, 2500));
    const n = document.getElementById('ar-prof-note'); o.note = n ? n.textContent : ''; o.lost = !!document.querySelector('.ar-m .bs-hint.warn');
    return o;
  }, ids);
  ok(arUi.sel && arUi.val && arUi.opts === 4, 'в настройках автопрогона есть выбор профиля (выбранный запомнен)', arUi);
  ok(arUi.note.includes('Позже') && arUi.note.includes('Глава 2'), 'в результате написано, с каким профилем считали', arUi.note);
  ok(!arUi.lost, 'блоки до стартового не считаются «потерянными»', arUi);
  await closeAll();
  const arDel = await ev(async () => { const pr = tpList().find(x => x.name === 'Позже'); tpRemove(pr.id); return { prof: arCfg().prof }; });
  ok(arDel.prof === '', 'удалённый профиль снимается с настройки автопрогона', arDel);

  console.log('— окно профилей');
  await ev(() => { P.tprofiles = []; commit(true); });
  await ev(() => TOOL_ITEMS.find(x => x.id === 'tprof').run()); await p.waitForTimeout(400);
  ok(await ev(() => !!document.querySelector('.tp-m') && !!document.getElementById('tp-empty')), 'окно открылось, пустой список с пояснением');
  await p.click('#tp-new'); await p.waitForTimeout(250);
  const w1 = await ev(() => ({ n: tpList().length, name: document.getElementById('tp-name').value, rows: document.querySelectorAll('#tp-list .bb-row').length, start: !!document.getElementById('tp-startsec'), end: !!document.getElementById('tp-sec-end'), run: !!document.getElementById('tp-run'), count: document.getElementById('tp-count').textContent }));
  ok(w1.n === 1 && w1.rows === 1 && w1.start && w1.end && w1.run && /Профиль/.test(w1.name), 'кнопка «Новый профиль» создаёт и выбирает профиль', w1);
  await p.fill('#tp-name', 'Проверка'); await p.waitForTimeout(150);
  await p.fill('#tp-desc', 'для финала'); await p.waitForTimeout(150);
  ok(await ev(() => tpList()[0].name === 'Проверка' && tpList()[0].desc === 'для финала' && document.querySelector('#tp-list .bb-rt').textContent === 'Проверка'), 'название и заметка правятся, список обновляется');
  // старт с блока
  await p.click('.tp-startseg button:nth-child(2)'); await p.waitForTimeout(250);
  const w2 = await ev(ids => ({ nid: tpList()[0].start.nid, pick: !!document.getElementById('tp-start-pick'), miss: !!document.getElementById('tp-miss') || !!document.getElementById('tp-miss-ok') }), ids);
  ok(w2.nid && w2.pick, 'переключатель «С блока» выбирает первый достижимый блок', w2);
  await p.click('#tp-start-pick'); await p.waitForTimeout(200);
  const picks = await ev(() => [...document.querySelectorAll('.pick-pop .pi .pi-n')].map(x => x.textContent));
  ok(picks.join(',') === 'Глава 1,Глава 2,Финал', 'в списке блоков все блоки новеллы', picks);
  await p.click('.pick-pop .pi[data-id="' + ids.c + '"]'); await p.waitForTimeout(250);
  const w3 = await ev(ids => ({ nid: tpList()[0].start.nid, miss: (document.getElementById('tp-miss') || {}).textContent || '', fill: !!document.getElementById('tp-miss-fill'), rowName: document.querySelector('#tp-list .bb-rc').textContent }), ids);
  ok(w3.nid === ids.c && w3.miss.includes('trust') && w3.miss.includes('met') && w3.fill, 'старт с финала: предупреждение называет trust и met и есть кнопка подстановки', w3);
  ok(w3.rowName.includes('Финал'), 'в списке слева видно, куда ведёт профиль', w3.rowName);
  await p.click('#tp-miss-fill'); await p.waitForTimeout(300);
  const w4 = await ev(() => ({ vars: JSON.stringify(tpList()[0].vars), rows: document.querySelectorAll('#tp-vars .tp-vr').length, ok: !!document.getElementById('tp-miss-ok'), miss: !!document.getElementById('tp-miss') }));
  ok(w4.vars === '{"trust":3,"met":true}' && w4.rows === 2 && w4.ok && !w4.miss, '«Подставить обычные значения»: переменные в списке, предупреждение ушло', w4);
  // правка значений
  await p.fill('#tp-vars .tp-vr[data-n="trust"] input.tp-val', '7'); await p.waitForTimeout(200);
  await p.selectOption('#tp-vars .tp-vr[data-n="met"] select', 'false'); await p.waitForTimeout(200);
  ok(await ev(() => tpList()[0].vars.trust === 7 && tpList()[0].vars.met === false), 'значения числа и флага правятся в окне');
  ok(await ev(() => document.querySelector('#tp-vars .tp-vr[data-n="trust"] .tp-vp').textContent.includes('0')), 'рядом видно значение из проекта');
  // добавление переменной
  await p.click('#tp-vars-add'); await p.waitForTimeout(200);
  const addItems = await ev(() => [...document.querySelectorAll('.pop .mi .mi-l')].map(x => x.textContent));
  ok(addItems.includes('Своё имя…') && addItems.some(x => x.includes('Все переменные реестра')), 'в меню «Добавить переменную» нет уже добавленных, есть «Своё имя…»', addItems);
  await ev(() => closePopover());
  // постоянные: переменных «помнить между играми» в реестре нет, остаётся «Своё имя…»
  await p.click('#tp-pers-add'); await p.waitForTimeout(200);
  const addP = await ev(() => [...document.querySelectorAll('.pop .mi .mi-l')].map(x => x.textContent));
  ok(addP.includes('Своё имя…'), 'у постоянных значений есть «Своё имя…»', addP);
  await p.click('.pop .mi:has-text("Своё имя")'); await p.waitForTimeout(200);
  await p.fill('.dlg input', 'seen'); await p.click('.dlg .btn.primary'); await p.waitForTimeout(300);
  ok(await ev(() => tpList()[0].pers.seen === 0 && document.querySelectorAll('#tp-pers .tp-vr').length === 1), 'своё имя постоянной переменной добавлено', await ev(() => JSON.stringify(tpList()[0].pers)));
  await p.click('#tp-pers-add'); await p.click('.pop .mi:has-text("Своё имя")'); await p.waitForTimeout(200);
  await p.fill('.dlg input', '1 bad'); await p.click('.dlg .btn.primary'); await p.waitForTimeout(300);
  ok(await ev(() => Object.keys(tpList()[0].pers).join() === 'seen' && (document.querySelector('.toast') || {}).textContent.includes('латинские')), 'неверное имя отклоняется с подсказкой');
  // концовки
  const e1 = await ev(() => ({ n: document.querySelectorAll('#tp-endings input').length, ach: !!document.getElementById('tp-sec-ach') }));
  ok(e1.n === 1 && !e1.ach, 'концовки проекта в списке, раздела достижений нет, пока их нет', e1);
  await p.click('#tp-endings-all'); await p.waitForTimeout(200);
  ok(await ev(() => tpList()[0].endings.length === 1 && document.querySelector('#tp-endings input').checked), 'кнопка «Все» отмечает все концовки');
  await p.click('#tp-endings-none'); await p.waitForTimeout(200);
  ok(await ev(() => tpList()[0].endings.length === 0 && !document.querySelector('#tp-endings input').checked), 'кнопка «Ни одной» снимает отметки');
  await p.click('#tp-endings input'); await p.waitForTimeout(200);
  ok(await ev(() => tpList()[0].endings.length === 1), 'галочка у концовки сохраняется');
  const gone = await ev(() => { tpList()[0].endings.push('исчезла'); tpAfterReplace(); return [...document.querySelectorAll('#tp-endings .tp-ck')].map(x => x.className + ':' + x.textContent); });
  ok(gone.length === 2 && gone[1].includes('gone'), 'концовка, которой нет в проекте, остаётся в списке с пометкой', gone);
  await ev(() => { tpList()[0].endings = tpList()[0].endings.filter(x => x !== 'исчезла'); tpAfterReplace(); });
  // команды Ren'Py
  const cmd = await ev(() => tpCommands(tpList()[0]));
  ok(/\$ trust = 7/.test(cmd) && /\$ met = False/.test(cmd) && /persistent\.endings\.add\(/.test(cmd) && /jump /.test(cmd), 'команды Ren\'Py: значения, концовки, переход', cmd);
  ok(cmd.startsWith('# '), 'первая строка — комментарий «только для проверки»');
  // копия, удаление
  await p.click('#tp-dup'); await p.waitForTimeout(250);
  ok(await ev(() => tpList().length === 2 && tpList()[1].name.includes('копия')), 'кнопка «Копия»');
  await p.click('#tp-del'); await p.waitForTimeout(250); await p.click('.dlg .btn.danger-fill'); await p.waitForTimeout(300);
  ok(await ev(() => tpList().length === 1 && document.querySelectorAll('#tp-list .bb-row').length === 1), 'удаление с подтверждением');
  // отмена правок перерисовывает окно
  await ev(() => { undo(); }); await p.waitForTimeout(250);
  ok(await ev(() => tpList().length === 2 && document.querySelectorAll('#tp-list .bb-row').length === 2), 'Ctrl+Z возвращает профиль и окно обновляется');
  await ev(() => { redo && redo(); }); await p.waitForTimeout(150);
  // запуск из окна
  await ev(() => { const x = tpList()[0]; TPW.select(x.id); });
  await p.click('#tp-run'); await p.waitForFunction(() => PLAY && PLAY.g, null, { timeout: 15000 });
  ok(await ev(() => PLAY.profile && PLAY.profile.name === 'Проверка' && PLAY.where.textContent.includes('Финал')), 'кнопка «Запустить в плеере» открывает профиль');
  await ev(() => PLAY.m.close()); await p.waitForTimeout(200);
  // «из прохождения» без плеера
  await ev(() => { TPW && TPW.m && !TPW.m.closed; });
  await closeAll();
  await ev(() => TOOL_ITEMS.find(x => x.id === 'tprof').run()); await p.waitForTimeout(300);
  await p.click('#tp-fromrun'); await p.waitForTimeout(200);
  ok(await ev(() => (document.querySelector('.toast') || {}).textContent.includes('Плеер сейчас не открыт')), '«Из прохождения» без плеера подсказывает, что делать');

  console.log('— образцы');
  await ev(ids => { P.tprofiles = []; P.vars.push({ id: uid('v'), name: 'died', value: 'False', type: 'flag', notes: '' }); const n = nodeById(ids.a); n.files[0].script += '\n$ died = True'; commit(true); }, ids);
  const tpl = await ev(() => { const T = tpTemplates(); return { base: T.base.map(x => x.name), nums: T.nums.map(x => x.name), flags: T.flags.map(x => x.name) }; });
  ok(tpl.base.length === 2 && tpl.base[0] === 'Первое прохождение' && tpl.base[1] === 'Все концовки открыты', 'образцы: первое прохождение и все концовки', tpl.base);
  ok(tpl.nums.length === 2 && tpl.nums[0].includes('trust') && tpl.nums[0].includes('максимум'), 'для числа есть максимум и минимум', tpl.nums);
  ok(tpl.flags.length === 4 && tpl.flags.some(x => x.includes('died') && x.includes('включён')), 'для флагов: включён / выключен («персонаж погиб»)', tpl.flags);
  const made = await ev(() => { const T = tpTemplates(); const out = {};
    for (const x of [...T.base, ...T.nums, ...T.flags]) { const p = tpAdd(Object.assign({}, x.make(), { desc: x.desc || '' })); if (!p.name || p.name === 'Профиль 1') p.name = x.name; out[x.id] = JSON.stringify([p.name, p.vars, p.endings]); }
    return out; });
  ok(JSON.parse(made['max:' + ids.vt])[1].trust === 3, 'образец «максимум»: доверие 3 (наибольшее по карте)', made);
  ok(JSON.parse(made['min:' + ids.vt])[1].trust === 0, 'образец «минимум»: доверие 0');
  ok(JSON.parse(made.ends)[2].length === 1, 'образец «все концовки» отмечает концовки проекта');
  await closeAll();

  console.log('— файл: экспорт, импорт, перенос между проектами');
  const io = await ev(async ids => {
    P.tprofiles = [];
    const x = tpAdd({ name: 'Переносимый', start: { nid: ids.b }, vars: { trust: 2 }, pers: { seen: true }, endings: ['k1'], ach: ['a1'] });
    const obj = JSON.parse(JSON.stringify(tpExportObj([x])));
    const o = { fmt: obj.format, title: obj.profiles[0].startTitle, cnt: obj.profiles.length };
    const file = new File([JSON.stringify(obj)], 'p.vnprofiles.json', { type: 'application/json' });
    const n = await tpImport([file]); o.n = n; o.list = tpList().length; o.copy = tpList()[1] && JSON.stringify([tpList()[1].name, tpList()[1].start.nid === ids.b, tpList()[1].vars, tpList()[1].pers, tpList()[1].endings, tpList()[1].ach]);
    o.newId = tpList()[1].id !== x.id;
    // другой проект: блока с таким id нет, но есть с таким названием
    obj.profiles[0].start = { nid: 'other-project-id' }; obj.profiles[0].startTitle = 'Глава 2';
    await tpImport([new File([JSON.stringify(obj)], 'q.json')]); o.byTitle = tpList()[2].start.nid === ids.b;
    obj.profiles[0].start = { nid: 'zzz' }; obj.profiles[0].startTitle = 'Неведомая';
    const MSG = [], toast0 = toast; window.toast = (m, ms) => { MSG.push(String(m)); return toast0(m, ms); };
    await tpImport([new File([JSON.stringify(obj)], 'q2.json')]); o.lost = tpList()[3].start.nid === '' && MSG.some(x => x.includes('Неведомая'));
    window.toast = toast0;
    // мусор
    const bad = await tpImport([new File(['не json'], 'bad.json')]); o.bad = bad + '|' + ((document.querySelector('.toast') || {}).textContent || '');
    const arr = await tpImport([new File([JSON.stringify([{ name: 'Голый массив', vars: { a: 1 } }])], 'arr.json')]); o.arr = arr;
    const emp = await tpImport([new File([JSON.stringify({ format: 'vnmap-tprofiles', profiles: [] })], 'e.json')]); o.emp = emp;
    return o;
  }, ids);
  ok(io.fmt === 'vnmap-tprofiles' && io.title === 'Глава 2' && io.cnt === 1, 'экспорт: формат и название блока рядом с id', io);
  ok(io.n === 1 && io.list === 2 && io.newId, 'импорт добавляет профиль новым, существующий не затирается', io);
  ok(io.copy === JSON.stringify(['Переносимый', true, { trust: 2 }, { seen: true }, ['k1'], ['a1']]), 'импортированный профиль совпадает с исходным', io.copy);
  ok(io.byTitle, 'профиль из другого проекта находит блок по названию'); ok(io.lost, 'если блока нет, профиль стартует с начала и об этом сообщается');
  ok(io.bad.startsWith('0|') && io.bad.includes('bad.json'), 'файл не из программы: сообщение, ничего не добавлено', io.bad);
  ok(io.arr === 1 && io.emp === 0, 'голый массив принимается, пустой файл нет', [io.arr, io.emp]);
  // скачивание через интерфейс
  await ev(() => TOOL_ITEMS.find(x => x.id === 'tprof').run()); await p.waitForTimeout(300);
  await ev(() => { P.name = 'demo'; tpList().forEach(x => { x.name = 'probe'; }); TPW.repaint(); });
  const dl = p.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await p.click('#tp-file'); await p.waitForTimeout(150);
  await p.click('.pop .mi:has-text("Экспорт в файл")'); const d = await dl;
  ok(!!d && /vnprofiles\.json$/.test(d.suggestedFilename()), 'экспорт скачивает файл .vnprofiles.json', d && d.suggestedFilename());
  await closeAll();

  console.log('— синхронизация, права, проверка правок, поиск');
  const sy = await ev(() => {
    P.tprofiles = []; const x = tpAdd({ name: 'Общий' }); const M = mgEntities(P);
    const o = { inM: M.has('t/' + x.id) };
    const back = mgBuild(M, P); o.back = back.tprofiles && back.tprofiles.length === 1 && back.tprofiles[0].name === 'Общий';
    const y = JSON.parse(JSON.stringify(P)); y.tprofiles[0].name = 'Чужое имя'; const base = JSON.parse(JSON.stringify(P));
    const mg = mgMerge(base, P, y); o.merge = mg.project.tprofiles[0].name; o.conf = mg.conflicts.length;
    o.pal = palSearch('Общий').items.some(i => i.kind === 'tprof'); o.pal2 = palSearch('Общий').items.filter(i => i.kind === 'tprof').map(i => i.title).join(',');
    return o;
  });
  ok(sy.inM && sy.back, 'профили входят в общие правки (префикс t) и собираются обратно', sy);
  ok(sy.pal, 'Ctrl+K находит профиль по названию', sy.pal2);
  ok(sy.merge === 'Чужое имя' && sy.conf === 0, 'чужая правка профиля сливается без конфликта', sy);

  console.log('— общая сборка не меняется');
  const build = await ev(() => { const x = tpAdd({ name: 'В игру не попадёт', vars: { trust: 99 }, endings: ['zzz'] }); const R = compileProject({ includeSource: true }); const all = R.files.map(f => f.text).join('\n'); const src = R.files.find(f => /^source\//.test(f.path));
    const R2 = compileProject({ includeSource: true, includeProfiles: true }); const src2 = R2.files.find(f => /^source\//.test(f.path));
    return { hit: all.includes('В игру не попадёт') || all.includes('trust = 99') || all.includes('zzz'), hasSrc: !!src && JSON.parse(src.text).nodes.length === 3, srcProf: JSON.parse(src.text).tprofiles.length, srcProf2: JSON.parse(src2.text).tprofiles.length, files: R.files.map(f => f.path).filter(f => /prof|tprof/i.test(f)).length, dflt: /default trust = 0/.test(all), val: P.vars.find(v => v.name === 'trust').value }; });
  ok(!build.hit && build.files === 0 && build.hasSrc && build.srcProf === 0, 'профили не попадают в файлы игры и в исходник проекта в сборке', build);
  ok(build.srcProf2 >= 1, 'только если автор сам включил переключатель, они кладутся в исходник', build); ok(build.dflt && build.val === '0', 'настоящие начальные значения проекта не тронуты', build);

  console.log('— обычные запуски не сломаны');
  const base = await ev(async () => { await new Promise(r => setTimeout(r, 100)); openPlayer(); await new Promise(r => setTimeout(r, 1800)); const o = { prof: PLAY.profile, btn: document.getElementById('pl-prof').textContent, ev: PLAY.ev.type }; PLAY.m.close(); return o; });
  ok(base.prof === null && base.btn.trim() === 'Профиль' && base.ev === 'say', 'плеер без профиля работает как раньше, кнопка «Профиль»', base);

  done(L.errors);
})();
