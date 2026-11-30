'use strict';
/* Проверка «Хронологии событий» (1.7.29). Запуск: python3 build.py && node tests/chr1.js */
const { launch, ok, done } = require('./lib.js');
(async () => {
  const L = await launch(), p = L.page;
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const click = sel => p.locator(sel).first().click();
  const sel = async i => '.chr-ev[data-id="' + await ev(i => P.tevents[i].id, i) + '"]';
  const closeAll = async () => { await ev(() => { closePopover(); MODALS.slice().forEach(m => m.close()); }); await p.waitForTimeout(200); };

  console.log('— подключение');
  const wire = await ev(() => ({
    tool: !!TOOL_ITEMS.find(x => x.id === 'chron'),
    lesson: !!TOUR_LESSONS.find(l => l.id === 'chron'),
    spec: !!TW_SPEC.chron, steps: twBuild('chron').length,
    strip: UI_STRIP.some(g => g.items.includes('chron')), lvl: Array.isArray(UI_LVL.chron),
    cmd: palCommands().some(c => c.title === t('chr.btn')),
    kw: !!PAL_INTENT.chron,
    en: Object.keys(D).filter(k => k.startsWith('chr.') || k.startsWith('tw.chron.') || ['pal.k.chron', 'rv.n.chron', 'rv.g.chron', 'rv.n.tline', 'rv.g.tline', 'rv.f.cal'].includes(k)).filter(k => /[А-Яа-яЁё]/.test(D[k][1])),
    empty: Object.keys(D).filter(k => k.startsWith('chr.') && (!D[k][0] || !D[k][1])),
    twMissing: [1, 2, 3, 4, 5].filter(i => !D['tw.chron.' + i] || !D['tw.chron.' + i + '.p']).length, twTask: !!D['tw.chron.1.t'],
    group: RV_GROUP.h + '/' + RV_GROUP.i, noun: RV_NOUN.h + '/' + RV_NOUN.i,
    lessonEn: TOUR_LESSONS.find(l => l.id === 'chron').why[1],
    help: HELP.ru.some(s => s.items.some(x => x.includes('Хронология событий (1.7.29)'))) && HELP.en.some(s => s.items.some(x => x.includes('Event timeline (1.7.29)'))),
    bibHelpRu: HELP.ru.find(s => s.h === 'Инструменты для сюжета').items.some(x => x.startsWith('Библия проекта (1.7.28)')),
    bibHelpEn: HELP.en.find(s => s.h === 'Story tools').items.some(x => x.startsWith('Project bible (1.7.28)')),
    bibHelpMis: HELP.ru.find(s => s.h === 'Настройки и режимы интерфейса').items.some(x => x.startsWith('Project bible') || x.startsWith('Библия проекта')),
  }));
  ok(wire.tool, 'пункт в «Инструментах»'); ok(wire.lesson, 'есть урок'); ok(wire.spec && wire.steps === 7, 'есть практика (7 шагов)', wire.steps);
  ok(wire.strip && wire.lvl, 'в разделе «Тексты» и в режимах'); ok(wire.cmd, 'команда в Ctrl+K'); ok(wire.kw, 'слова для поиска');
  ok(!wire.en.length, 'в английских текстах нет кириллицы', wire.en); ok(!wire.empty.length, 'нет пустых переводов', wire.empty);
  ok(wire.twMissing === 0 && wire.twTask, 'тексты практики на месте'); ok(!/[А-Яа-яЁё]/.test(wire.lessonEn), 'в английском уроке нет кириллицы');
  ok(wire.group === 'chron/chron' && wire.noun === 'chron/tline', 'окно проверки правок знает события и линии');
  ok(wire.help, 'справка: абзацы про хронологию на двух языках');
  ok(wire.bibHelpRu && wire.bibHelpEn && !wire.bibHelpMis, 'справка про Библию лежит в «Инструментах для сюжета»', wire);

  console.log('— нормализация');
  const nm = await ev(() => {
    const c = JSON.parse(JSON.stringify(P)); const ch = c.characters[0].id, nd = c.nodes[0].id;
    c.tlines = [{ id: 'i1', name: 'A', color: 'zzz', kind: 'bad' }, { id: 'i1', name: 'B' }, null, 5];
    c.bible = [{ id: 'b9', title: 'Статья' }];
    c.cal = { type: 'custom', era: 'Э', months: [{ n: 'Ян', d: 30 }, { n: 'Фев', d: 0 }, null] };
    c.tevents = [
      { id: 'h1', title: 'Один', kind: 'zzz', y: '1500', m: 99, d: -5, line: 'nope', chars: [ch, 'no', ch], nodes: [nd], arts: ['b9', 'q'], story: true, rel: { to: 'h1', n: -4, u: 'q', dir: 7 }, after: ['h1', 'h2', 'zz'], before: ['h2'], role: 'birth', rc: 'ghost' },
      { id: 'h2', title: 'Два', kind: 'rel', story: true, rel: { to: 'h1', n: 3, u: 'mo', dir: -1, from: 'end' }, role: 'death', rc: ch, line: 'i1' },
      { id: 'h1', title: 'Три', kind: 'range', y: 10, ey: 'x' }, 7, null, { title: 'Без id', kind: 'zero' },
    ];
    const r = normalize(c);
    return { n: r.tevents.length, ids: new Set(r.tevents.map(e => e.id)).size, kind: r.tevents[0].kind, y: r.tevents[0].y, m: r.tevents[0].m, d: r.tevents[0].d, line: r.tevents[0].line, chars: r.tevents[0].chars.length, nodes: r.tevents[0].nodes.length, arts: r.tevents[0].arts.length,
      relSelf: r.tevents[0].rel.to, relN: r.tevents[0].rel.n, relU: r.tevents[0].rel.u, relDir: r.tevents[0].rel.dir, after: r.tevents[0].after, before: r.tevents[0].before, role0: r.tevents[0].role, rc0: r.tevents[0].rc,
      stories: r.tevents.filter(e => e.story).length, relOk: r.tevents[1].rel.to === 'h1' && r.tevents[1].rel.from === 'end' && r.tevents[1].rel.dir === -1, line1: r.tevents[1].line, role1: r.tevents[1].role, ey: r.tevents[2].ey, id3: !!r.tevents[3].id,
      lines: r.tlines.length, lcol: r.tlines[0].color, lkind: r.tlines[0].kind, cal: r.cal, calOff: (() => { const d = JSON.parse(JSON.stringify(c)); d.cal = { type: 'custom', months: [] }; const x = normalize(d).cal; d.cal = { type: 'greg', era: 'Эра' }; const y = normalize(d).cal; d.cal = 'x'; return [x, y, normalize(d).cal]; })(),
    };
  });
  ok(nm.n === 4 && nm.ids === 4, 'мусорные записи отброшены, повторные id заменены', nm);
  ok(nm.kind === 'exact' && nm.y === 1500 && nm.m === 48 && nm.d === 0, 'вид, год, месяц и день приведены к допустимым', nm);
  ok(nm.line === '' && nm.chars === 1 && nm.nodes === 1 && nm.arts === 1, 'связи с несуществующим выброшены, повторы убраны', nm);
  ok(nm.relSelf === '' && nm.relN === 0 && nm.relU === 'y' && nm.relDir === 1, 'относительная связь: сам на себя нельзя, число и единица исправлены', nm);
  ok(nm.after.length === 1 && nm.after[0] === 'h2' && nm.before.length === 1, '«после/до»: только существующие события, не сам на себя', nm);
  ok(nm.role0 === '' && nm.rc0 === '', 'роль без героя сбрасывается');
  ok(nm.stories === 1, '«начало сюжета» только одно'); ok(nm.relOk && nm.role1 === 'death', 'относительное событие и роль сохраняются');
  ok(nm.ey === null && nm.id3, 'пустой конец промежутка → пусто, у события без id появился id');
  ok(nm.lines === 2 && nm.lcol === 'blue' && nm.lkind === 'other', 'линии: повторные id заменены, цвет и вид исправлены', nm);
  ok(nm.cal && nm.cal.type === 'custom' && nm.cal.months.length === 2 && nm.cal.months[1].d === 1, 'календарь: месяцы очищены', nm.cal);
  ok(nm.calOff[0] === null && nm.calOff[1].type === 'greg' && nm.calOff[1].era === 'Эра' && nm.calOff[2] === null, 'календарь: пустой своим не считается, подпись эры сохраняется', nm.calOff);

  console.log('— календарь: расчёт');
  const cal = await ev(() => {
    P.cal = null;
    const o = {};
    o.d1 = chrAbs(1970, 1, 1) - chrAbs(1969, 12, 31); o.y0 = chrAbs(0, 1, 1);
    o.rt = [[2024, 2, 29], [1900, 3, 1], [2000, 12, 31], [-45, 7, 9], [1, 1, 1]].every(([y, m, d]) => { const q = chrParts(chrAbs(y, m, d)); return q.y === y && q.m === m && q.d === d; });
    o.leap = [chrDim(2024, 2), chrDim(1900, 2), chrDim(2000, 2), chrDim(2023, 2), chrDim(2023, 4)].join(',');
    o.yearSpan = chrSpan(2024, 0, 0)[1] - chrSpan(2024, 0, 0)[0] + 1; o.monthSpan = chrSpan(2023, 2, 0)[1] - chrSpan(2023, 2, 0)[0] + 1;
    o.addMo = chrFmtAbs(chrAdd(chrAbs(2024, 1, 31), 1, 'mo')); o.addY = chrFmtAbs(chrAdd(chrAbs(2024, 2, 29), 1, 'y')); o.addD = chrFmtAbs(chrAdd(chrAbs(2024, 12, 31), 1, 'd')); o.addNeg = chrFmtAbs(chrAdd(chrAbs(2024, 3, 31), -1, 'mo'));
    o.years = [chrYearsBetween(chrAbs(1480, 5, 2), chrAbs(1495, 9, 1)), chrYearsBetween(chrAbs(1480, 5, 2), chrAbs(1495, 5, 2)), chrYearsBetween(chrAbs(1480, 5, 2), chrAbs(1495, 5, 1))].join(',');
    o.fmt = [chrFmtDate(1500, 3, 5), chrFmtDate(1500, 3, 0), chrFmtDate(1500, 0, 0), chrFmtDate(-12, 0, 0)];
    P.cal = { type: 'custom', era: 'Э', months: [{ n: 'Альфа', d: 30 }, { n: 'Бета', d: 20 }, { n: 'Гамма', d: 10 }] };
    o.c = { m: chrM(), yl: chrYL(), a: chrAbs(2, 2, 5), back: chrParts(chrAbs(2, 2, 5)), dim: chrDim(5, 2), fmt: chrFmtDate(2, 2, 5), add: chrFmtAbs(chrAdd(chrAbs(1, 3, 10), 1, 'mo')), addY: chrFmtAbs(chrAdd(chrAbs(1, 2, 20), 3, 'y')), span: chrSpan(3, 0, 0)[1] - chrSpan(3, 0, 0)[0] + 1, neg: chrParts(chrAbs(-1, 3, 4)), year: chrYearTxt(7) };
    P.cal = null;
    return o;
  });
  ok(cal.d1 === 1 && cal.y0 === 0, 'обычный календарь: сутки и нулевой год', [cal.d1, cal.y0]);
  ok(cal.rt, 'обычный календарь: дата → день → дата без потерь, включая високосные и отрицательные годы');
  ok(cal.leap === '29,28,29,28,30', 'длина месяцев по правилам високосных лет', cal.leap);
  ok(cal.yearSpan === 366 && cal.monthSpan === 28, 'год и месяц без точной даты занимают весь промежуток', [cal.yearSpan, cal.monthSpan]);
  ok(cal.addMo.startsWith('29 февраля') && cal.addY.startsWith('28 февраля 2025') && cal.addD.startsWith('1 января 2025') && cal.addNeg.startsWith('29 февраля 2024'), 'сдвиг на месяцы и годы подрезает день по длине месяца', [cal.addMo, cal.addY, cal.addD, cal.addNeg]);
  ok(cal.years === '15,15,14', 'полные годы между датами', cal.years);
  ok(cal.fmt[0] === '5 марта 1500 г.' && cal.fmt[1] === 'Март 1500 г.' && cal.fmt[2] === '1500 г.' && cal.fmt[3].startsWith('−12'), 'подписи дат', cal.fmt);
  ok(cal.c.m === 3 && cal.c.yl === 60 && cal.c.a === 154 && cal.c.back.y === 2 && cal.c.back.m === 2 && cal.c.back.d === 5, 'свой календарь: день ↔ дата', cal.c);
  ok(cal.c.dim === 20 && cal.c.fmt === '5 Бета 2 Э' && cal.c.add === '10 Альфа 2 Э' && cal.c.addY === '20 Бета 4 Э' && cal.c.span === 60 && cal.c.year === '7 Э', 'свой календарь: длина месяца, подписи, сдвиги', cal.c);
  ok(cal.c.neg.y === -1 && cal.c.neg.m === 3 && cal.c.neg.d === 4, 'свой календарь: отрицательные годы', cal.c.neg);
  const pl = await ev(() => [1, 2, 3, 5, 11, 12, 14, 21, 22, 25, 101].map(n => n + ' ' + chrUnit(n, 'y')).join('|') + '#' + chrUnit(1, 'mo') + chrUnit(2, 'mo') + chrUnit(5, 'mo') + chrUnit(21, 'd'));
  ok(pl === '1 год|2 года|3 года|5 лет|11 лет|12 лет|14 лет|21 год|22 года|25 лет|101 год#месяцмесяцамесяцевдень', 'русские формы «год, года, лет»', pl);

  console.log('— расчёт времени и проблемы');
  const sv = await ev(() => {
    P.tevents = []; P.tlines = []; P.cal = null;
    const al = P.characters[0].id, mx = P.characters[1].id, o = {};
    const z = chrAdd1({ title: 'Старт', kind: 'zero', story: true });
    const ap = chrAdd1({ title: 'Орден', kind: 'approx', y: 1200, tol: 20, tolu: 'y' });
    const ex = chrAdd1({ title: 'Школа', kind: 'exact', y: 1495, m: 9, d: 1, chars: [al] });
    const rg = chrAdd1({ title: 'Война', kind: 'range', y: 1490, ey: 1497 });
    const rb = chrAdd1({ title: 'За десять лет', kind: 'rel' }); rb.rel = { to: z.id, n: 10, u: 'y', dir: -1, from: 'start' };
    const ra = chrAdd1({ title: 'После войны', kind: 'rel' }); ra.rel = { to: rg.id, n: 1, u: 'y', dir: 1, from: 'end' };
    const r3 = chrAdd1({ title: 'Третий день', kind: 'rel' }); r3.rel = { to: ex.id, n: 2, u: 'd', dir: 1, from: 'start' };
    const sol = chrSolve(), g = e => sol.get(e.id);
    o.z = g(z).sa; o.apSa = g(ap).sa === chrAbs(1180, 1, 1) && g(ap).eb === chrAbs(1220, 12, 31);
    o.exact = g(ex).sa === g(ex).eb && g(ex).sa === chrAbs(1495, 9, 1);
    o.rg = g(rg).sa === chrAbs(1490, 1, 1) && g(rg).sb === chrAbs(1490, 12, 31) && g(rg).ea === chrAbs(1497, 1, 1) && g(rg).eb === chrAbs(1497, 12, 31);
    o.rb = g(rb).sa === chrAbs(-10, 1, 1); o.ra = g(ra).sa === chrAbs(1498, 1, 1) && g(ra).sb === chrAbs(1498, 12, 31); o.r3 = g(r3).sa === chrAbs(1495, 9, 3);
    o.labels = [chrLabel(z), chrLabel(ap), chrLabel(ex), chrLabel(rg), chrLabel(rb), chrLabel(ra), chrLabel(r3)];
    o.mixRel = chrRelMode();
    o.p0 = chrProblems(sol).length;
    // противоречия
    const bad = (mk) => { const e = chrAdd1(mk); const pr = chrProblems().filter(x => x.ev === e.id || x.other === e.id).map(x => x.code); P.tevents = P.tevents.filter(x => x !== e); return pr; };
    const cyc1 = chrAdd1({ title: 'К1', kind: 'rel' }), cyc2 = chrAdd1({ title: 'К2', kind: 'rel' });
    cyc1.rel = { to: cyc2.id, n: 1, u: 'y', dir: 1, from: 'start' }; cyc2.rel = { to: cyc1.id, n: 1, u: 'y', dir: 1, from: 'start' };
    const dep = chrAdd1({ title: 'Зависит', kind: 'rel' }); dep.rel = { to: cyc1.id, n: 1, u: 'y', dir: 1, from: 'start' };
    const solC = chrSolve(); o.cyc = [solC.get(cyc1.id).bad, solC.get(cyc2.id).bad, solC.get(dep.id).bad];
    o.cycCodes = chrProblems(solC).map(x => x.code).sort().join(',');
    P.tevents = P.tevents.filter(x => ![cyc1, cyc2, dep].includes(x));
    o.nodate = bad({ title: 'Без года', kind: 'exact' }); o.relmiss = bad({ title: 'Без цели', kind: 'rel' }); o.range = bad({ title: 'Перевёрнуто', kind: 'range', y: 1500, ey: 1490 });
    // рождение и смерть
    const b = chrAdd1({ title: 'Рождение Алисы', kind: 'exact', y: 1480, m: 5, d: 2, role: 'birth', rc: al, chars: [al] });
    const d = chrAdd1({ title: 'Смерть Алисы', kind: 'exact', y: 1520, role: 'death', rc: al, chars: [al] });
    o.ageOk = chrAgeTxt(chrAge(al, ex, chrSolve())); o.noAge = chrAge(mx, ex, chrSolve());
    const yb = chrAdd1({ title: 'Год рождения', kind: 'exact', y: 1500, role: 'birth', rc: mx }); const e2 = chrAdd1({ title: 'Событие', kind: 'exact', y: 1515, m: 6, d: 1, chars: [mx] });
    o.ageRange = chrAgeTxt(chrAge(mx, e2, chrSolve())); P.tevents = P.tevents.filter(x => x !== yb && x !== e2);
    o.before = bad({ title: 'Раньше рождения', kind: 'exact', y: 1470, chars: [al] }); o.after = bad({ title: 'Позже смерти', kind: 'exact', y: 1530, chars: [al] });
    const early = chrAdd1({ title: 'Ребёнок до', kind: 'exact', y: 1479, chars: [al] }); o.unborn = chrAgeTxt(chrAge(al, early, chrSolve())); P.tevents = P.tevents.filter(x => x !== early);
    o.inside = bad({ title: 'Внутри жизни', kind: 'exact', y: 1500, chars: [al] });
    o.twob = bad({ title: 'Второе рождение', kind: 'exact', y: 1481, role: 'birth', rc: al }); o.death0 = (() => { P.tevents = P.tevents.filter(x => x !== d); return bad({ title: 'Смерть раньше', kind: 'exact', y: 1400, role: 'death', rc: al }); })();
    // порядок
    o.ordOk = bad({ title: 'После школы', kind: 'exact', y: 1496, after: [ex.id] }); o.ordBad = bad({ title: 'Раньше школы', kind: 'exact', y: 1494, after: [ex.id] });
    o.ord2Ok = bad({ title: 'До школы', kind: 'exact', y: 1494, before: [ex.id] }); o.ord2Bad = bad({ title: 'Позже школы', kind: 'exact', y: 1496, before: [ex.id] });
    o.ordApprox = bad({ title: 'Пересекается', kind: 'approx', y: 1495, tol: 2, tolu: 'y', after: [ex.id] });
    o.ovl = chrOverlap(chrSolve().get(ex.id), chrSolve().get(rg.id)); o.ovl2 = chrOverlap(chrSolve().get(ex.id), chrSolve().get(ap.id));
    o.cats = chrCats();
    return o;
  });
  ok(sv.z === 0, 'точка отсчёта = день 0'); ok(sv.apSa, 'примерная дата ±20 лет шире на обе стороны'); ok(sv.exact, 'точная дата: один день');
  ok(sv.rg, 'промежуток: начало и конец заданы годами, поэтому оба берутся с запасом на год');
  ok(sv.rb && sv.ra && sv.r3, 'относительные: «за 10 лет до», «через год после конца», «третий день»');
  ok(sv.labels[0] === 'точка отсчёта' && sv.labels[1] === 'около 1200 г. (±20 лет)' && sv.labels[2] === '1 сентября 1495 г.' && sv.labels[3] === '1490 г. – 1497 г.' && sv.labels[4] === '10 лет до «Старт»' && sv.labels[5] === '1 год после «Война»' && sv.labels[6] === '2 дня после «Школа»', 'словесные подписи времени', sv.labels);
  ok(sv.mixRel === false, 'есть календарные даты → ось в датах, не в смещениях');
  ok(sv.p0 === 0, 'в нормальных данных противоречий нет', sv.p0);
  ok(sv.cyc[0] === 'cycle' && sv.cyc[1] === 'cycle' && sv.cyc[2] === 'dep' && sv.cycCodes === 'cycle,cycle,dep', 'круг из относительных событий и зависимость от него', [sv.cyc, sv.cycCodes]);
  ok(sv.nodate.join() === 'nodate' && sv.relmiss.join() === 'relmiss' && sv.range.join() === 'range', 'нет года, нет цели, конец раньше начала', [sv.nodate, sv.relmiss, sv.range]);
  ok(sv.ageOk === '15 лет' && sv.noAge === null, 'возраст по событию «Рождение»; без рождения возраста нет', [sv.ageOk, sv.noAge]);
  ok(sv.ageRange === '14–15 лет', 'возраст, если рождение известно только по году: от и до', sv.ageRange);
  ok(sv.before.join() === 'birth' && sv.after.join() === 'death' && sv.inside.length === 0, 'до рождения и после смерти; внутри жизни всё в порядке', [sv.before, sv.after, sv.inside]);
  ok(sv.unborn === 'ещё не родился(ась)', 'возраст до рождения', sv.unborn);
  ok(sv.twob.join() === 'twob' && sv.death0.includes('death0'), 'два рождения; смерть раньше рождения', [sv.twob, sv.death0]);
  ok(sv.ordOk.length === 0 && sv.ordBad.join() === 'order' && sv.ord2Ok.length === 0 && sv.ord2Bad.join() === 'order2', 'условия «после» и «до» проверяются по датам', [sv.ordOk, sv.ordBad, sv.ord2Ok, sv.ord2Bad]);
  ok(sv.ordApprox.length === 0, 'примерная дата, которая может быть и после, не считается противоречием', sv.ordApprox);
  ok(sv.ovl === true && sv.ovl2 === false, 'параллельность по промежуткам', [sv.ovl, sv.ovl2]); ok(sv.cats.length === 0, 'категории пусты, пока не заданы');
  const relOnly = await ev(() => { P.tevents = P.tevents.filter(e => e.kind === 'zero' || e.kind === 'rel'); const m = chrRelMode(); const t1 = chrOffsetTxt(chrAbs(5, 1, 1), 'y'), t2 = chrOffsetTxt(chrAbs(-3, 1, 1), 'y'), t3 = chrOffsetTxt(0, 'y'); return [m, t1, t2, t3]; });
  ok(relOnly[0] === true && relOnly[1] === '+5 лет' && relOnly[2] === '−3 года' && relOnly[3] === '0 лет', 'только относительные события → ось в смещениях от точки отсчёта', relOnly);

  console.log('— окно: пусто и первое событие');
  await ev(() => { P.tevents = []; P.tlines = []; P.cal = null; });
  await ev(() => { openChron(); });
  await p.waitForSelector('#chr-empty');
  ok(await p.locator('.chr-m').count() === 1, 'окно открылось'); ok(await p.locator('#chr-nosel').count() === 1, 'справа подсказка «выберите событие»');
  ok(await ev(() => { const a = openChron(), b = openChron(); return a === b && document.querySelectorAll('.chr-m').length === 1; }), 'повторное открытие не плодит окна');
  await click('#chr-new'); await p.waitForSelector('#chr-title'); await p.waitForTimeout(120);
  ok(await ev(() => P.tevents.length === 1 && P.tevents[0].kind === 'exact'), '«Новое событие» создало событие'); ok(await p.locator('#chr-empty').count() === 0, 'пустое состояние ушло');
  await p.fill('#chr-title', 'Основание школы');
  await p.fill('#chr-d1-y', '1495'); await p.selectOption('#chr-d1-m', '9'); await p.fill('#chr-d1-d', '1');
  await p.waitForTimeout(150);
  const e1 = await ev(() => ({ ti: P.tevents[0].title, y: P.tevents[0].y, m: P.tevents[0].m, d: P.tevents[0].d, calc: document.getElementById('chr-calc').textContent, ev: [...document.querySelectorAll('.chr-ev')].map(x => x.textContent) }));
  ok(e1.ti === 'Основание школы' && e1.y === 1495 && e1.m === 9 && e1.d === 1, 'название и дата записались', e1);
  ok(/1 сентября 1495/.test(e1.calc), 'расчёт показывает дату словами', e1.calc); ok(e1.ev.length === 1 && /Основание школы/.test(e1.ev[0]), 'событие нарисовано на шкале', e1.ev);
  ok(await p.locator('#chr-count').textContent().then(x => /1/.test(x)), 'счётчик событий');
  await p.fill('#chr-desc', 'Описание школы');
  ok(await ev(() => P.tevents[0].desc === 'Описание школы'), 'описание записалось');

  console.log('— виды времени');
  const kinds = ['Примерная', 'Промежуток', 'Относительная', 'Точка отсчёта', 'Точная'];
  const seen = [];
  for (const k of kinds) { await p.locator('#chr-kind button', { hasText: k }).click(); await p.waitForTimeout(80); seen.push(await ev(() => ({ k: P.tevents[0].kind, tol: !!document.getElementById('chr-tol'), d2: !!document.getElementById('chr-d2-y'), rel: !!document.getElementById('chr-relto'), y: !!document.getElementById('chr-d1-y') }))); }
  ok(seen[0].k === 'approx' && seen[0].tol && seen[0].y, 'примерная: поле «Точность ±»', seen[0]);
  ok(seen[1].k === 'range' && seen[1].d2, 'промежуток: поля конца', seen[1]);
  ok(seen[2].k === 'rel' && seen[2].rel && !seen[2].y, 'относительная: выбор события', seen[2]);
  ok(seen[3].k === 'zero' && !seen[3].y && !seen[3].rel, 'точка отсчёта: без даты', seen[3]); ok(seen[4].k === 'exact' && seen[4].y, 'вернулась «Точная»', seen[4]);
  await p.locator('#chr-kind button', { hasText: 'Примерная' }).click(); await p.fill('#chr-tol', '5'); await p.selectOption('#chr-tolu', 'mo'); await p.waitForTimeout(100);
  ok(await ev(() => P.tevents[0].tol === 5 && P.tevents[0].tolu === 'mo' && /около/.test(chrLabel(P.tevents[0])) && /±5 мес/.test(chrLabel(P.tevents[0]))), 'точность ± хранится числом и единицей');
  await p.locator('#chr-kind button', { hasText: 'Точная' }).click();

  console.log('— вторая запись, относительная связь');
  await click('#chr-new'); await p.waitForSelector('#chr-title'); await p.waitForTimeout(120); await p.fill('#chr-title', 'Побег');
  await p.locator('#chr-kind button', { hasText: 'Относительная' }).click(); await p.waitForSelector('#chr-relto');
  await click('#chr-relto'); await p.waitForSelector('.pick-pop .pi'); await click('.pick-pop .pi');
  await p.fill('#chr-reln', '2'); await p.selectOption('#chr-relu', 'y'); await p.locator('#chr-reldir button', { hasText: 'после' }).click(); await p.waitForTimeout(150);
  const r1 = await ev(() => { const e = P.tevents[1]; return { to: e.rel.to === P.tevents[0].id, n: e.rel.n, u: e.rel.u, dir: e.rel.dir, calc: document.getElementById('chr-calc').textContent, label: chrLabel(e) }; });
  ok(r1.to && r1.n === 2 && r1.u === 'y' && r1.dir === 1, 'цель, число, единица и направление записаны', r1);
  ok(/1 сентября 1497/.test(r1.calc) && r1.label === '2 года после «Основание школы»', 'расчёт и подпись', r1);
  await p.locator('#chr-relfrom button', { hasText: 'от конца' }).click(); await p.waitForTimeout(80);
  ok(await ev(() => P.tevents[1].rel.from === 'end'), 'отсчёт от конца события');

  console.log('— линии, категории, фильтры');
  await click('#chr-lines'); await p.waitForSelector('#chr-line-new');
  await click('#chr-line-new'); await click('#chr-line-new');
  const names = p.locator('#chr-linelist .chr-linerow input[type=text]');
  await names.nth(0).fill('Мир'); await names.nth(1).fill('Алиса');
  ok(await ev(() => P.tlines.length === 2 && P.tlines[0].name === 'Мир' && P.tlines[1].name === 'Алиса'), 'две линии созданы и названы');
  await p.locator('#chr-linelist .chr-linerow select').nth(1).selectOption('char');
  ok(await ev(() => P.tlines[1].kind === 'char'), 'вид линии');
  await p.locator('#chr-linelist .chr-linerow:nth-child(2) button.btn.icon:not(.danger)').click();     // «вверх» у второй линии
  ok(await ev(() => P.tlines[0].name === 'Алиса'), 'порядок линий меняется'); await closeAll();
  await ev(() => { openChron({ sel: P.tevents[0].id }); }); await p.waitForSelector('#chr-line');
  await p.selectOption('#chr-line', { index: 1 });
  await p.fill('#chr-cat', 'школа'); await p.waitForTimeout(150);
  ok(await ev(() => P.tevents[0].line === P.tlines[0].id && P.tevents[0].cat === 'школа'), 'линия и категория события выбраны');
  ok(await p.locator('.chr-lane').count() >= 2, 'на шкале есть линии');
  const fl = await ev(() => { const o = {}; o.lanes = [...document.querySelectorAll('.chr-ll .chr-ln')].map(x => x.textContent); return o; });
  ok(fl.lanes.includes('Алиса') && fl.lanes.includes('Общая линия'), 'подписи линий, события без линии в «Общей линии»', fl.lanes);
  await p.selectOption('#chr-fline', await ev(() => P.tlines[0].id)); await p.waitForTimeout(150);
  ok(await p.locator('.chr-ev').count() === 1, 'фильтр по линии');
  await p.selectOption('#chr-fline', ''); await p.waitForTimeout(100); ok(await p.locator('.chr-ev').count() === 2, 'фильтр снят');
  await p.selectOption('#chr-fcat', 'школа'); await p.waitForTimeout(100); ok(await p.locator('.chr-ev').count() === 1, 'фильтр по категории');
  await p.selectOption('#chr-fcat', '\u0000'); await p.waitForTimeout(100); ok(await p.locator('.chr-ev').count() === 1, 'фильтр «Без категории»');
  await p.selectOption('#chr-fcat', ''); await p.waitForTimeout(100);

  console.log('— связи');
  await click('#chr-add-chars'); await p.waitForSelector('.pick-pop .pi'); await click('.pick-pop .pi'); await p.waitForTimeout(150);
  await click('#chr-add-nodes'); await p.waitForSelector('.pick-pop .pi'); await click('.pick-pop .pi'); await p.waitForTimeout(150);
  ok(await ev(() => P.tevents[0].chars.length === 1 && P.tevents[0].nodes.length === 1), 'персонаж и блок привязаны');
  ok(await p.locator('.chr-chip').count() === 2, 'связи видны чипами');
  const chId = await ev(() => P.tevents[0].chars[0]);
  await p.selectOption('#chr-fchar', chId); await p.waitForTimeout(100); ok(await p.locator('.chr-ev').count() === 1, 'фильтр по персонажу');
  await p.selectOption('#chr-fchar', ''); await p.waitForTimeout(100);
  await p.locator('.chr-chip[data-kind=chars] .bb-chip-x').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.tevents[0].chars.length === 0), 'связь снимается крестиком');
  await click('#chr-add-chars'); await p.waitForSelector('.pick-pop .pi'); await click('.pick-pop .pi');
  ok(await ev(() => { const a = bbAdd({ title: 'Школа' }); P.tevents[0].arts = [a.id]; commit(true); return true; }), 'статья Библии создана и привязана');
  await closeAll(); await ev(() => { openChron({ sel: P.tevents[0].id }); }); await p.waitForSelector('#chr-title');
  ok(await p.locator('.chr-chip[data-kind=arts]').count() === 1, 'связь со статьёй Библии видна');

  console.log('— альтернативы, роли, начало сюжета');
  await p.fill('#chr-alt', 'исход'); await p.waitForTimeout(100);
  await p.locator(await sel(1)).click(); await p.waitForSelector('#chr-alt'); await p.fill('#chr-alt', 'исход'); await p.waitForTimeout(150);
  ok(await p.locator('.chr-ev.alt').count() === 2, 'события одной группы помечены как альтернативы'); ok(await p.locator('.chr-altlist .chip').count() === 1, 'в карточке видна вторая альтернатива');
  ok(await p.locator('#chr-par').count() === 0, 'альтернативы не считаются параллельными');
  await p.fill('#chr-alt', ''); await p.waitForTimeout(100);
  await p.locator('#chr-role button', { hasText: 'Рождение' }).click(); await p.waitForSelector('#chr-rc');
  await p.selectOption('#chr-rc', { index: 1 }); await p.waitForTimeout(100);
  ok(await ev(() => P.tevents[1].role === 'birth' && P.tevents[1].rc === P.characters[0].id), 'роль «Рождение» и герой');
  await p.locator(await sel(0)).click(); await p.waitForSelector('#chr-title'); await p.waitForTimeout(100);
  ok(await p.locator('#chr-ages .chr-age').count() === 1, 'у события героя виден его возраст', await p.locator('#chr-side').textContent());
  await p.locator('#chr-side .switch').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.tevents.filter(e => e.story).length === 1 && P.tevents[0].story), '«Начало сюжета» поставлено');
  ok(await p.locator('.chr-story').count() === 1, 'черта начала сюжета на шкале');
  await p.locator(await sel(1)).click(); await p.waitForSelector('#chr-title'); await p.locator('#chr-side .switch').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.tevents.filter(e => e.story).length === 1 && P.tevents[1].story && !P.tevents[0].story), 'начало сюжета переходит на другое событие, а не двоится');
  await ev(() => { P.tevents[1].story = false; commit(true); });

  console.log('— проблемы');
  await ev(() => { const e = chrAdd1({ title: 'До рождения', kind: 'exact', y: 1400, chars: [P.characters[0].id] }); e.line = ''; commit(true); });
  await closeAll(); await ev(() => { openChron(); }); await p.waitForSelector('#chr-probs');
  ok(await p.locator('#chr-probs.warn').count() === 1, 'кнопка «Проблемы» подсвечена');
  await click('#chr-probs'); await p.waitForSelector('#chr-pl .chr-pr');
  const pr = await ev(() => ({ n: document.querySelectorAll('#chr-pl .chr-pr').length, m: chrProblems().length, t: document.querySelector('#chr-pl .chr-pr').textContent }));
  ok(pr.n === pr.m && pr.n >= 1 && /до рождения/.test(pr.t), 'список проблем совпадает с расчётом', pr);
  await click('#chr-pl .chr-pr'); await p.waitForSelector('#chr-title'); await p.waitForTimeout(100);
  ok(await ev(() => { const first = document.querySelector('.chr-pr'); return !first || document.getElementById('chr-title').value.length > 0; }) && await p.locator('#chr-bads .chr-bad').count() >= 1, 'нажатие открывает событие, в карточке видна причина');
  ok(await p.locator('.chr-ev.bad').count() >= 1, 'событие с проблемой помечено на шкале');
  await ev(() => { P.tevents = P.tevents.filter(e => e.title !== 'До рождения'); commit(true); });

  console.log('— масштаб');
  await closeAll(); await ev(() => { openChron(); }); await p.waitForSelector('#chr-cv');
  const w0 = await ev(() => document.getElementById('chr-cv').offsetWidth);
  await click('#chr-zin'); await p.waitForTimeout(100); const w1 = await ev(() => document.getElementById('chr-cv').offsetWidth);
  await click('#chr-zout'); await click('#chr-zout'); await p.waitForTimeout(100); const w2 = await ev(() => document.getElementById('chr-cv').offsetWidth);
  ok(w1 > w0, 'приблизить: шкала шире', [w0, w1]); ok(w2 < w1, 'отдалить: шкала уже', [w1, w2]);
  await click('#chr-fit'); await p.waitForTimeout(100); ok(await ev(() => document.getElementById('chr-cv').offsetWidth) === w0, '«Показать всё» возвращает общий вид');
  await ev(() => { document.getElementById('chr-scroll').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, clientX: 600, clientY: 300, bubbles: true, cancelable: true })); });
  await p.waitForTimeout(100); ok(await ev(() => document.getElementById('chr-cv').offsetWidth) > w0, 'Ctrl+колесо приближает');
  await click('#chr-fit');
  const ax = await ev(() => ({ ticks: document.querySelectorAll('.chr-tick').length, txt: [...document.querySelectorAll('.chr-tick span')].map(x => x.textContent).slice(0, 3) }));
  ok(ax.ticks >= 2 && /г\./.test(ax.txt[0]), 'ось подписана годами', ax);

  console.log('— список');
  await p.locator('#chr-view button').nth(1).click(); await p.waitForSelector('#chr-tbl');
  ok(await p.locator('#chr-tbl .chr-row').count() === await ev(() => P.tevents.length), 'в списке все события');
  const sorted = await ev(() => { const s = chrSolve(); return [...document.querySelectorAll('#chr-tbl .chr-row')].map(r => s.get(r.dataset.id).sa).every((v, i, a) => !i || a[i - 1] <= v); });
  ok(sorted, 'список по времени');
  await p.locator('#chr-tbl .chr-row').first().click(); await p.waitForSelector('#chr-title'); ok(await p.locator('#chr-tbl .chr-row.on').count() === 1, 'строка выбирается, карточка справа');
  await p.locator('#chr-view button').nth(0).click(); await p.waitForSelector('#chr-cv');

  console.log('— календарь окном');
  await click('#chr-calbtn'); await p.waitForSelector('#chr-caltype');
  await p.locator('#chr-caltype button', { hasText: 'Свой' }).click(); await p.waitForSelector('.chr-calrow');
  ok(await p.locator('.chr-calrow').count() === 12, 'шаблон: 12 месяцев'); await p.fill('#chr-cal-era', 'г. Империи');
  await p.locator('.chr-calrow input[type=text]').nth(0).fill('Первоцвет'); await p.locator('.chr-calrow input[type=number]').nth(0).fill('25');
  await click('#chr-cal-add'); ok(await p.locator('.chr-calrow').count() === 13, 'месяц добавляется');
  await click('#chr-cal-ok'); await p.waitForTimeout(200);
  const ca = await ev(() => ({ c: P.cal, lab: chrFmtDate(1500, 1, 5), m: chrM() }));
  ok(ca.c && ca.c.type === 'custom' && ca.c.months.length === 13 && ca.c.months[0].n === 'Первоцвет' && ca.c.months[0].d === 25 && ca.c.era === 'г. Империи', 'свой календарь сохранён', ca.c);
  ok(ca.lab === '5 Первоцвет 1500 г. Империи' && ca.m === 13, 'подписи по своему календарю', ca.lab);
  await ev(() => { P.cal = { type: 'greg', era: 'Э', months: [] }; commit(true); });
  ok(await ev(() => chrFmtDate(1500, 3, 5) === '5 марта 1500 Э'), 'обычный календарь с подписью эры'); await ev(() => { P.cal = null; commit(true); });

  console.log('— дублировать и удалить');
  await closeAll(); await ev(() => { openChron({ sel: P.tevents[0].id }); }); await p.waitForSelector('#chr-dup');
  const n0 = await ev(() => P.tevents.length);
  await click('#chr-dup'); await p.waitForTimeout(150); ok(await ev(n0 => P.tevents.length === n0 + 1 && !P.tevents[P.tevents.length - 1].story && P.tevents[P.tevents.length - 1].id !== P.tevents[0].id, n0), 'копия события', n0);
  await click('#chr-del'); await p.waitForSelector('.dlg-actions .danger-fill'); await click('.dlg-actions .danger-fill'); await p.waitForTimeout(150);
  ok(await ev(n0 => P.tevents.length === n0, n0), 'удаление с вопросом');
  const refTo = await ev(() => { const a = P.tevents[0], b = P.tevents[1]; b.kind = 'rel'; b.rel = { to: a.id, n: 1, u: 'y', dir: 1, from: 'start' }; b.after = [a.id]; chrRemove(a); return [b.rel.to, b.after.length, P.tevents.length]; });
  ok(refTo[0] === '' && refTo[1] === 0 && refTo[2] === n0 - 1, 'после удаления ссылки на событие очищены', refTo);
  await closeAll();
  ok(await ev(() => { const n = P.tevents.length; chrAdd1({ title: 'Лишнее' }); const n1 = P.tevents.length; undo(); return n1 === n + 1 && P.tevents.length === n; }), 'отмена Ctrl+Z убирает добавленное событие');

  console.log('— файлы');
  await ev(() => { P.tevents = []; P.tlines = []; P.cal = null; const al = P.characters[0], nd = P.nodes[0];
    P.tlines = [{ id: 'i_m', name: 'Мир', color: 'green', kind: 'world' }];
    const z = chrAdd1({ title: 'Старт «сюжета»', kind: 'zero', story: true, line: 'i_m' });
    const a = chrAdd1({ title: 'Рождение; Алисы', kind: 'exact', y: 1480, m: 5, d: 2, role: 'birth', rc: al.id, chars: [al.id], nodes: [nd.id], cat: 'семья', desc: 'Строка "с кавычками"' });
    const b = chrAdd1({ title: 'Позже', kind: 'rel', alt: 'вар', after: [a.id] }); b.rel = { to: z.id, n: 3, u: 'mo', dir: 1, from: 'end' };
    chrAdd1({ title: 'Школа', kind: 'exact', y: 1495, chars: [al.id] }); });
  const files = await ev(() => { const out = {}, keep = saveFile; window.saveFile = async (n, d) => { out[n] = d; }; chrExportJson(); saveFile(chrFileBase() + '.csv', chrToCsv()); window.saveFile = keep; return out; });
  const fn = Object.keys(files), js = JSON.parse(files[fn.find(x => x.endsWith('.json'))]), csv = files[fn.find(x => x.endsWith('.csv'))];
  ok(js.vnmapTimeline === 1 && js.events.length === 4 && js.lines[0].name === 'Мир', 'файл .json: события и линии', js.events.length);
  ok(js.events[1].chars[0] === 'Алиса' && js.events[1].rc === 'Алиса' && js.events[1].nodes.length === 1 && js.events[1].line === '', 'связи записаны названиями, а не id', js.events[1]);
  ok(csv.charCodeAt(0) === 0xFEFF && csv.split('\r\n').length === 6 && /Рождение; Алисы/.test(csv) && /"Строка ""с кавычками"""/.test(csv), 'файл .csv: заголовок, строки, кавычки', csv.split('\r\n').length);
  ok(/Алиса: 14\u201315 лет/.test(csv), '.csv: возраст героя');
  const imp = await ev((txt) => {
    const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, k2) => (a[k2] = v[k2], a), {}) : v);
    P.tevents = []; P.tlines = [];
    const r1 = chrImportText(txt), n1 = P.tevents.length, r2 = chrImportText(txt), n2 = P.tevents.length, bad = chrImportText('{"x":1}'), bad2 = chrImportText('не json');
    const b = P.tevents.find(e => e.title === 'Позже'), z = P.tevents.find(e => e.kind === 'zero'), a = P.tevents.find(e => e.role === 'birth');
    return { r1, r2, n1, n2, bad, bad2, rel: b.rel.to === z.id && b.rel.n === 3 && b.rel.u === 'mo' && b.rel.from === 'end', after: b.after[0] === a.id, rc: a.rc === P.characters[0].id, nodes: a.nodes[0] === P.nodes[0].id, line: z.line === P.tlines[0].id, story: P.tevents.filter(e => e.story).length, lines: P.tlines.length, norm: canon(normalize(JSON.parse(JSON.stringify(P))).tevents) === canon(P.tevents) };
  }, files[fn.find(x => x.endsWith('.json'))]);
  ok(imp.r1.add === 4 && imp.r1.skip === 0 && imp.n1 === 4, 'загрузка: события добавлены', imp);
  ok(imp.r2.add === 0 && imp.r2.skip === 4 && imp.n2 === 4 && imp.lines === 1, 'повторная загрузка пропускает повторы', imp);
  ok(imp.bad === null && imp.bad2 === null, 'чужой файл отвергается');
  ok(imp.rel && imp.after && imp.rc && imp.nodes && imp.line, 'ссылки на события, героя, блок и линию восстановлены', imp);
  ok(imp.story === 1 && imp.norm, 'начало сюжета одно, данные проходят проверку при открытии');

  console.log('— слияние, права, окно проверки правок, поиск');
  const mg = await ev(() => {
    const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, k2) => (a[k2] = v[k2], a), {}) : v);
    P.cal = { type: 'custom', era: 'Э', months: [{ n: 'А', d: 30 }, { n: 'Б', d: 30 }] };
    const M = mgEntities(P), out = mgBuild(M, P);
    const keys = [...M.keys()];
    const o = { h: keys.filter(k => k.startsWith('h/')).length, i: keys.filter(k => k.startsWith('i/')).length, ev: canon(out.tevents) === canon(P.tevents), ln: canon(out.tlines) === canon(P.tlines), cal: canon(out.cal) === canon(P.cal), meta: !!M.get('meta').cal };
    P.cal = null; return o;
  });
  ok(mg.h === 4 && mg.i === 1 && mg.ev && mg.ln && mg.cal && mg.meta, 'слияние: события, линии и календарь переживают разбор и сборку', mg);
  ok(await ev(() => aclNeed('h/h_1', null, { id: 'h_1' }, { can: a => a === 'text' }, null) === '' && aclNeed('i/i_1', null, { id: 'i_1' }, { can: a => a === 'chars' }, null) === '' && aclNeed('h/h_1', null, { id: 'h_1' }, { can: () => false }, null) === 'text'), 'права: правят те, у кого есть доступ к текстам или персонажам');
  ok(await ev(() => ACL_META_AREA.cal === 'text'), 'права: календарь относится к текстам');
  const rvr = await ev(() => { const base = mgEntities(P); P.tevents[0].title += ' 2'; chrAdd1({ title: 'Новое' }); P.tlines[0].name += '!'; commit(true); const A = mgEntities(P); const items = rvItems(base, A, base); return { n: items.length, nouns: items.map(i => i.noun).sort(), groups: rvGroups(items, A, base).map(g => g.title) }; });
  ok(rvr.n === 3 && rvr.nouns.join() === 'chron,chron,tline', 'окно проверки правок видит правки событий и линий', rvr);
  ok(rvr.groups.includes('Хронология'), 'группа «Хронология» в окне проверки правок', rvr.groups);
  const ps = await ev(() => ({ a: palSearch('Школа').items.filter(i => i.kind === 'chron').length, b: palSearch('сентября').items.filter(i => i.kind === 'chron').length, c: palSearch('кавычками').items.filter(i => i.kind === 'chron').length, d: palSearch('хронология').items.some(i => i.kind === 'cmd'), tag: palSearch('Школа').items.find(i => i.kind === 'chron').crumb }));
  ok(ps.a >= 1 && ps.c === 1 && ps.d, 'события находятся в Ctrl+K: по названию, описанию; команда «Хронология»', ps);

  console.log('— карточки блока и статьи Библии');
  await closeAll();
  await ev(() => { P.tevents[1].nodes = [P.nodes[0].id]; P.tevents[1].arts = [bbAdd({ title: 'Алиса-статья' }).id]; commit(true); });
  await ev(() => { openNodeModal(P.nodes[0].id); }); await p.waitForSelector('#chr-node', { timeout: 5000 }).catch(() => { });
  ok(await p.locator('#chr-node .chr-nc').count() >= 1, 'в «Обзоре» блока есть «События хронологии»');
  await p.locator('#chr-node .chr-nc').first().click(); await p.waitForSelector('.chr-m'); await p.waitForSelector('#chr-title');
  ok(await ev(() => document.querySelectorAll('.modal').length >= 1 && document.getElementById('chr-title').value.length > 0 && !!document.querySelector('.chr-m')), 'нажатие открывает хронологию на этом событии');
  await closeAll();
  const artId = await ev(() => P.tevents[1].arts[0]);
  await ev(id => { openBible({ sel: id }); }, artId); await p.waitForSelector('#bb-chr', { timeout: 5000 }).catch(() => { });
  ok(await p.locator('#bb-chr .bb-mr').count() === 1, 'в карточке статьи Библии есть «События в хронологии»');
  await p.locator('#bb-chr .chr-aopen').click(); await p.waitForSelector('.chr-m'); await p.waitForTimeout(150);
  ok(await ev(() => !document.querySelector('.bb-m') && !!document.getElementById('chr-title')), 'нажатие закрывает Библию и открывает событие');
  await closeAll();
  await ev(() => { const x = P.nodes[1] || P.nodes[0]; P.tevents.forEach(e => { e.nodes = e.nodes.filter(n => n !== x.id); }); });
  ok(await ev(() => chrNodeField({ id: 'zzz' }) === null && chrArtField({ id: 'zzz' }) === null), 'без событий карточки ничего не рисуют');

  console.log('— практика урока');
  const tw = await ev(() => { const st = twBuild('chron'); return { n: st.length, tasks: st.filter(s => s.task).length }; });
  ok(tw.n === 7 && tw.tasks === 1, 'практика: вступление, 5 частей окна, завершение; одно живое задание', tw);

  await closeAll();
  done(L.errors);
})();
