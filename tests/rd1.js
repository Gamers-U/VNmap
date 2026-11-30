'use strict';
/* Проверка «Проверки случайных событий» (1.7.34). Запуск: python3 build.py && node tests/rd1.js */
const { launch, ok, done } = require('./lib.js');
(async () => {
  const L = await launch(), p = L.page;
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const closeAll = async () => { await ev(() => { closePopover(); MODALS.slice().forEach(m => m.close()); }); await p.waitForTimeout(200); };

  console.log('— подключение');
  const wire = await ev(() => {
    const keys = Object.keys(D).filter(k => /^(rnt\.|tw\.rndtest\.)/.test(k)), bad = k => { const v = D[k][1]; return Array.isArray(v) ? v.some(x => /[А-Яа-яЁё]/.test(x)) : /[А-Яа-яЁё]/.test(v); };
    const lsn = TOUR_LESSONS.find(l => l.id === 'rndtest');
    return {
      tool: !!TOOL_ITEMS.find(x => x.id === 'rndtest'), cmd: palCommands().some(c => c.title === t('rnt.btn')), n: keys.length,
      en: keys.filter(bad), empty: keys.filter(k => !D[k][0] || !D[k][1]),
      lesson: !!lsn, spec: !!TW_SPEC.rndtest, steps: twBuild('rndtest').length, strip: UI_STRIP.some(g => g.id === 'play' && g.items.includes('rndtest')), lvl: Array.isArray(UI_LVL.rndtest), kw: !!PAL_INTENT.rndtest,
      twMissing: [1, 2, 3, 4].filter(i => !D['tw.rndtest.' + i] || !D['tw.rndtest.' + i + '.p']).length, twTask: !!D['tw.rndtest.1.t'] && !!D['tw.rndtest.2.t'] && !!D['tw.rndtest.4.t'],
      lessonEn: lsn ? lsn.why[1] + lsn.tip[1] + lsn.how.map(x => x[1]).join('') : 'Я',
      help: HELP.ru.some(s => s.h === 'Встроенный плеер' && s.items.some(x => x.startsWith('Проверка случайных событий (1.7.34)'))) && HELP.en.some(s => s.h === 'Built-in player' && s.items.some(x => x.startsWith('Random event check (1.7.34)'))),
      helpEn: HELP.en.filter(s => s.h === 'Built-in player').flatMap(s => s.items).filter(x => x.startsWith('Random event check')).some(x => /[А-Яа-яЁё]/.test(x)),
    };
  });
  ok(wire.tool && wire.cmd, 'пункт в «Инструментах» и команда в Ctrl+K', wire); ok(wire.n > 100, 'тексты окна на месте', wire.n);
  ok(!wire.en.length && !wire.empty.length, 'в английских текстах нет кириллицы, пустых переводов нет', [wire.en, wire.empty]);
  ok(wire.lesson && wire.spec && wire.steps === 6 && wire.strip && wire.lvl && wire.kw, 'урок, практика (6 шагов), раздел «Игра», режимы и слова поиска', wire);
  ok(wire.twMissing === 0 && wire.twTask && !/[А-Яа-яЁё]/.test(wire.lessonEn), 'тексты практики и урока на двух языках');
  ok(wire.help && !wire.helpEn, 'справка: абзац про проверку на двух языках в разделе плеера');

  console.log('— движок: случайные функции');
  const eng = await ev(() => {
    const run = (src, fn, o) => { const prog = plParseScript([{ path: 'game/a.rpy', text: src }]); const g = new PlGame(prog, Object.assign({ maxSteps: 1000 }, o || {})); const e = g.begin('start'); return { g, e, e2: g.advance() }; };
    const o = {};
    const src = 'label start:\n    $ a = renpy.random.randint(1, 3)\n    $ b = random.choice(["x","y"])\n    $ l = [1,2,3,4]\n    $ random.shuffle(l)\n    $ u = renpy.random.random()\n    "[a] [b] [l] [u]"\n    $ s = random.sample([1,2,3], 2)\n    $ r = random.randrange(10, 20, 5)\n    "[s] [r]"\n    return\n';
    const plain = run(src); o.plain = /^\d [xy] \[.*\] 0\.\d+$/.test(plain.e.text) && /^\[\d, \d\] (10|15)$/.test(plain.e2.text);
    const seq = [2, 1, 5, 0.25, 3, 1]; const f = run(src, null, { rndFn: () => seq.shift() });
    o.forced = f.e.text; o.forced2 = f.e2.text; o.warns = f.g.warns.length;
    const bad = run('label start:\n    $ x = renpy.random.randint(5, 1)\n    "после"\n    return\n'); o.badWarn = bad.g.warns.some(w => /пустой диапазон/.test(w)) && bad.e.text === 'после';
    const pr = plParseScript([{ path: 'game/a.rpy', text: 'label start:\n    $ x = renpy.random.randint(1, 2)\n    return\n' }]);
    o.line = pr.labels.get('start').body[0].line; o.file = pr.labels.get('start').body[0].file;
    o.uses = [plUsesRandom({ k: 'py', code: 'x = renpy.random.randint(1,2)' }), plUsesRandom({ k: 'py', code: 'x = 5' }), plUsesRandom({ k: 'pyblock' })];
    return o;
  });
  ok(eng.plain, 'без подсказок случайные функции работают как раньше (randint, choice, shuffle, random, sample, randrange)', eng);
  ok(eng.forced === '3 y [1, 4, 3, 2] 0.25' && eng.forced2 === '[2, 3] 15' && eng.warns === 0, 'подсказанные исходы подставляются точно (в том числе перетасовка и выборка)', [eng.forced, eng.forced2]);
  ok(eng.badWarn, 'пустой диапазон даёт замечание, игра идёт дальше'); ok(eng.line === 2 && eng.file === 'game/a.rpy', 'у оператора запомнены файл и строка');
  ok(eng.uses.join() === 'true,false,true', 'операторы со случайностью распознаются');

  console.log('— просмотр случайных мест');
  const scan = await ev(() => {
    const rows = rntScan([{ path: 'game/a.rpy', text: 'label start:\n    $ a = renpy.random.randint(1, 6)\n    $ b = random.choice(["x", "y", "z"])  # комментарий\n    # $ c = random.randint(1, 2)\n    $ d = random.gauss(0, 1)\n    $ random.seed(5)\n    $ e = renpy.random.random()\ninit python:\n    import random\n' }, { path: 'game/tl/ru.rpy', text: '$ x = random.randint(1,2)' }]);
    return rows.map(r => r.call + ':' + r.line + ':' + (r.supported ? 's' : r.ignored ? 'i' : 'u') + ':' + r.n + ':' + r.label).join('|');
  });
  ok(scan === 'randint:2:s:6:start|choice:3:s:3:start|gauss:5:u:null:start|seed:6:u:null:start|random:7:s:null:start' || scan === 'randint:2:s:6:start|choice:3:s:3:start|gauss:5:u:null:start|seed:6:i:null:start|random:7:s:null:start', 'просмотр находит вызовы, не трогает комментарии, переводы и import', scan);

  /* ---------- ядро ---------- */
  console.log('— полный перебор');
  const core = await ev(async () => {
    const out = {};
    const mk = (src, o) => rntEnvFrom(plParseScript([{ path: 'game/a.rpy', text: src }]), Object.assign({ files: [{ path: 'game/a.rpy', text: src }], scan: rntScan([{ path: 'game/a.rpy', text: src }]) }, o || {}));
    const cfg = Object.assign({}, RNT_DEF, { seed: 7 });
    const EL = { list: [{ key: 'a', title: 'Концовка А' }, { key: 'b', title: 'Концовка Б' }, { key: 'c', title: 'Концовка В' }], rules: {} };
    let res = await rntExplore(mk('label start:\n    $ r = renpy.random.randint(1, 3)\n    if r == 1:\n        "Раз"\n        $ reach_ending("a")\n    elif r == 2:\n        "Два"\n        $ reach_ending("b")\n    else:\n        "Три"\n    return\n', { endingsData: EL }), cfg, null);
    out.t1 = { cert: res.cert, nodes: res.nodes, ends: res.ends.map(e => e.key + ':' + e.len).join(','), miss: res.endsMissing.map(e => e.key).join(','), prob: res.problems.map(x => x.kind).join(','), trap: !!res.trap };
    res = await rntExplore(mk('label start:\n    jump loop\nlabel loop:\n    $ r = renpy.random.randint(1, 2)\n    if r == 1:\n        "Идём"\n        jump loop\n    else:\n        "Тупик"\n        jump trap\nlabel trap:\n    "Вечно"\n    $ k = renpy.random.randint(1, 2)\n    jump trap\n'), cfg, null);
    out.t2 = { cert: res.cert, nodes: res.nodes, trap: res.trap && { count: res.trap.count, dead: res.trap.dead }, canEnd: res.startCanEnd, reasons: res.reasons.map(x => x.code) };
    res = await rntExplore(mk('label start:\n    $ r = renpy.random.randint(1, 3)\n    if r == 2:\n        jump bad\n    "Хорошо"\n    $ reach_ending("a")\n    return\nlabel bad:\n    "Плохо"\n    jump bad\n', { endingsData: EL }), cfg, null);
    out.t2b = { trap: res.trap && res.trap.count, canEnd: res.startCanEnd, probs: res.problems.map(x => x.kind).join(',') };
    const env3 = mk('label start:\n    menu:\n        "Бросить":\n            $ r = random.randint(1, 4)\n            if r > 2:\n                "Повезло"\n                $ reach_ending("a")\n            else:\n                "Нет"\n        "Уйти":\n            "Ушёл"\n    return\n', { endingsData: EL });
    res = await rntExplore(env3, cfg, null);
    const dec = rntDecOf(res.ends[0].path), rp = rntReplay(env3, cfg, { dec });
    out.t3 = { cert: res.cert, nodes: res.nodes, dec: JSON.stringify(dec), noend: res.problems.some(x => x.kind === 'noend'), replay: rp.term + ':' + rp.ends.join(',') + ':' + rp.trace.map(x => x.t).join('>'), code: rntPathParse(rntPathCode(dec, 5)) };
    const rp2 = rntReplay(env3, cfg, { forced: { 'game/a.rpy:4:randint': ['4'] }, cfg: { choices: 'first' } });
    out.t3f = { ends: rp2.ends.join(','), roll: (rp2.trace.find(x => x.t === 'roll') || {}).text };
    res = await rntExplore(mk('label start:\n    $ u = renpy.random.random()\n    $ l = [1,2,3]\n    $ renpy.random.shuffle(l)\n    if u < 0.3:\n        "Редко"\n    else:\n        "Часто"\n    return\n'), cfg, null);
    out.t5 = { cert: res.cert, nodes: res.nodes, reasons: res.reasons.map(x => x.code).join(','), sites: res.sites.map(s => s.kind + ':' + s.outcomes + ':' + s.forks).join(',') };
    res = await rntExplore(mk('label start:\n    $ r = renpy.random.randint(1, 100)\n    if r > 50:\n        "Много"\n    return\n'), cfg, null);
    out.t5b = { cert: res.cert, reasons: res.reasons.map(x => x.code).join(','), nodes: res.nodes };
    res = await rntExplore(mk('label start:\n    $ x = 0\n    while True:\n        $ x += 1\n    return\n'), cfg, null);
    out.t6 = { prob: res.problems.map(x => x.kind).join(',') };
    res = await rntExplore(mk('label start:\n    $ y = undefined_name + 1\n    "ок"\n    return\n'), cfg, null);
    out.t7 = res.problems.map(x => x.kind + ':' + /undefined_name/.test(x.text)).join(',');
    // счётчик без предела: предел ситуаций, затем «не различать»
    const src8 = 'label start:\n    $ n = 0\n    jump loop\nlabel loop:\n    $ n += 1\n    $ r = renpy.random.randint(1, 2)\n    if r == 1:\n        "Ещё"\n        jump loop\n    "Конец"\n    $ reach_ending("a")\n    return\n';
    res = await rntExplore(mk(src8, { endingsData: EL }), Object.assign({}, cfg, { maxStates: 100 }), null);
    out.t8 = { cert: res.cert, reasons: res.reasons.map(x => x.code).join(','), growth: res.growth.map(g => g.name).join(',') };
    res = await rntExplore(mk(src8, { endingsData: EL }), Object.assign({}, cfg, { ignore: 'n' }), null);
    out.t8b = { cert: res.cert, reasons: res.reasons.map(x => x.code).join(','), nodes: res.nodes, canEnd: res.startCanEnd, trap: !!res.trap, ends: res.ends.map(e => e.key).join(',') };
    // правило «всегда первый вариант»
    res = await rntExplore(env3, Object.assign({}, cfg, { choices: 'first' }), null);
    out.t9 = { cert: res.cert, reasons: res.reasons.map(x => x.code).join(','), nodes: res.nodes };
    // неподдерживаемая операция
    res = await rntExplore(mk('label start:\n    $ x = random.gauss(0, 1)\n    "ок"\n    return\n'), cfg, null);
    out.t10 = { cert: res.cert, reasons: res.reasons.map(x => x.code).join(','), unsup: res.unsup.length };
    // ранняя остановка по первой находке
    res = await rntExplore(mk('label start:\n    $ y = undefined_name + 1\n    $ r = renpy.random.randint(1, 3)\n    $ z = another_name\n    "ок"\n    return\n'), Object.assign({}, cfg, { stopErr: true }), null);
    out.t11 = { cert: res.cert, reasons: res.reasons.map(x => x.code).join(',') };
    // отмена
    let k = 0; res = await rntExplore(mk(src8), Object.assign({}, cfg, { maxStates: 100000 }), { cancelled: () => ++k > 3, status: () => { } });
    out.t12 = { cert: res.cert, reasons: res.reasons.map(x => x.code).join(',') };
    res = await rntExplore(mk('label start:\n    jump a\nlabel a:\n    $ r = renpy.random.randint(1, 2)\n    call a\n    return\n'), Object.assign({}, cfg, { maxStates: 300 }), null);
    out.t13 = { reasons: res.reasons.map(x => x.code).join(','), stack: res.stackDepth };
    return out;
  });
  ok(core.t1.cert === 'complete' && core.t1.nodes === 1 && core.t1.ends === 'a:1,b:1' && core.t1.miss === 'c', 'бросок на три исхода: полный перебор, концовки найдены, недостижимая названа', core.t1);
  ok(core.t1.prob === 'noend' && !core.t1.trap, 'исход без концовки назван «концом без концовки», а не ловушкой', core.t1);
  ok(core.t2.trap && core.t2.trap.count > 0 && !core.t2.canEnd && core.t2.cert === 'complete', 'ловушка найдена: из цикла нельзя дойти до конца', core.t2);
  ok(core.t2b.probs === 'loop' && core.t2b.canEnd && !core.t2b.trap, 'бесконечная реплика за одним из исходов найдена как зацикливание, хотя из начала конец достижим', core.t2b);
  ok(core.t3.cert === 'complete' && core.t3.nodes === 2 && core.t3.dec === '{"m":[0],"r":[2]}' && core.t3.noend, 'меню и бросок: путь к концовке записан как выбор и исход', core.t3);
  ok(core.t3.replay === 'end:a:label>pick>roll>say>end', 'путь проигрывается заново: блок, выбор, бросок, реплика, конец', core.t3.replay);
  ok(core.t3.code && core.t3.code.seed === 5 && core.t3.code.dec.r[0] === 2, 'путь превращается в текст и обратно');
  ok(core.t3f.ends === 'a' && core.t3f.roll === '4', 'ручная подстановка: назначенный исход выпадает', core.t3f);
  ok(core.t5.cert === 'limited' && /cont/.test(core.t5.reasons) && core.t5.sites === 'random:8:1,shuffle:6:8', 'дробное число и перетасовка: перебор помечен неполным', core.t5);
  ok(core.t5b.cert === 'limited' && /range/.test(core.t5b.reasons) && core.t5b.nodes === 1, 'большой диапазон проверен выборочно и помечен неполным', core.t5b);
  ok(core.t6.prob === 'loop', 'бесконечный цикл без реплик назван зацикливанием', core.t6);
  ok(core.t7 === 'warn:true', 'ошибка сценария (неизвестное имя) попадает в находки', core.t7);
  ok(core.t8.cert === 'limited' && /states/.test(core.t8.reasons) && core.t8.growth === 'n', 'растущий счётчик: упёрлись в предел, названа переменная-виновник', core.t8);
  ok(core.t8b.cert === 'limited' && /ignored/.test(core.t8b.reasons) && core.t8b.nodes < 10 && core.t8b.canEnd && !core.t8b.trap && core.t8b.ends === 'a', '«не различать счётчик»: перебор закончился, но помечен неполным', core.t8b);
  ok(core.t9.cert === 'limited' && /choices/.test(core.t9.reasons) && core.t9.nodes === 1, 'выборы не перебирались: помечено неполным', core.t9);
  ok(core.t10.cert === 'limited' && /unsupported/.test(core.t10.reasons) && core.t10.unsup === 1, 'неподдерживаемая операция названа, результат неполный', core.t10);
  ok(core.t11.cert === 'limited' && /early/.test(core.t11.reasons), 'остановка на первой находке помечена неполной', core.t11);
  ok(/states/.test(core.t13.reasons) && core.t13.stack >= 30, 'бесконечная рекурсия через call: названа причина (рост стека вызовов)', core.t13);
  ok(core.t12.cert === 'limited' && /cancel/.test(core.t12.reasons), 'отмена пользователем помечена неполной', core.t12);

  console.log('— статистика');
  const st = await ev(async () => {
    const out = {};
    const mk = (src, o) => rntEnvFrom(plParseScript([{ path: 'game/a.rpy', text: src }]), Object.assign({ files: [{ path: 'game/a.rpy', text: src }], scan: rntScan([{ path: 'game/a.rpy', text: src }]) }, o || {}));
    const EL = { list: [{ key: 'a', title: 'А' }, { key: 'b', title: 'Б' }], rules: {} };
    const env = mk('label start:\n    $ r = renpy.random.randint(1, 6)\n    if r == 6:\n        "Шесть"\n        $ reach_ending("a")\n    else:\n        "Не шесть"\n        $ reach_ending("b")\n    return\n', { endingsData: EL });
    const cfg = Object.assign({}, RNT_DEF, { seed: 7, runs: 1200, choices: 'rnd' });
    const a = await rntSimulate(env, cfg, null), b = await rntSimulate(env, cfg, null), c = await rntSimulate(env, Object.assign({}, cfg, { seed: 8 }), null);
    out.a = { cert: a.cert, runs: a.runs, ends: a.ends.map(e => e.key + ':' + e.count).join(','), same: JSON.stringify(a.ends.map(e => e.count)) === JSON.stringify(b.ends.map(e => e.count)), diff: JSON.stringify(a.ends.map(e => e.count)) !== JSON.stringify(c.ends.map(e => e.count)), siteN: a.sites[0].counts.length, tot: a.sites[0].counts.reduce((x, y) => x + y[1], 0), seed: a.seed, shareA: (a.ends.find(e => e.key === 'a') || {}).share };
    // ошибка в статистике воспроизводится
    const env2 = mk('label start:\n    $ r = renpy.random.randint(1, 4)\n    if r == 4:\n        $ x = nope + 1\n        "плохо"\n    "дальше"\n    return\n');
    const s2 = await rntSimulate(env2, Object.assign({}, cfg, { runs: 200 }), null);
    const pr = s2.problems.find(x => x.kind === 'warn'), rp = pr ? rntReplay(env2, cfg, { dec: pr.dec, seed: rntMix(cfg.seed, pr.run) }) : null;
    out.err = { found: !!pr, count: pr && pr.count, replay: !!rp && rp.warns.some(w => /nope/.test(w)), roll: rp && (rp.trace.find(x => x.t === 'roll') || {}).text };
    // ранняя остановка по всем концовкам
    const s3 = await rntSimulate(env, Object.assign({}, cfg, { runs: 5000, stopEnds: true }), null);
    out.early = { runs: s3.runs, reasons: s3.reasons.map(x => x.code).join(',') };
    // профиль не нужен; выбор «первый/последний» работает
    const env4 = mk('label start:\n    menu:\n        "Первый":\n            "один"\n        "Второй":\n            "два"\n    return\n');
    const f = await rntSimulate(env4, Object.assign({}, cfg, { runs: 20, choices: 'first' }), null), l = await rntSimulate(env4, Object.assign({}, cfg, { runs: 20, choices: 'last' }), null);
    out.pick = { f: f.lenAvg, l: l.lenAvg, ok: f.terms.end === 20 };
    return out;
  });
  ok(st.a.cert === 'stat' && st.a.runs === 1200 && st.a.seed === 7, 'статистика: 1200 прогонов, помечена как выборка, seed назван', st.a);
  ok(st.a.same && st.a.diff, 'тот же seed даёт тот же результат, другой — другой');
  ok(st.a.tot === 1200 && st.a.siteN === 6 && st.a.shareA > 0.1 && st.a.shareA < 0.23, 'частоты исходов близки к ожидаемым (шестёрка около 1/6)', st.a);
  ok(st.err.found && st.err.count > 20 && st.err.replay && st.err.roll === '4', 'ошибка, найденная статистикой, повторяется по записи: выпала четвёрка', st.err);
  ok(st.early.runs < 100 && /early/.test(st.early.reasons), 'остановка, когда найдены все концовки', st.early);
  ok(st.pick.ok && st.pick.f === st.pick.l, 'правила «первый» и «последний» работают', st.pick);

  console.log('— окно');
  const mk = () => ev(() => {
    P.nodes = []; P.edges = []; P.vars = []; P.tprofiles = []; P.hscenes = [];
    P.vars.push({ id: uid('v'), name: 'hp', value: '3', type: 'number', notes: '' });
    const a = addNode('chapter', 0, 0), b = addNode('chapter', 400, 0), c = addNode('ending', 800, 0), d = addNode('chapter', 400, 250);
    a.title = 'Глава 1'; b.title = 'Испытания'; c.title = 'Финал'; d.title = 'Забытая комната';
    a.files[0].script = '"Начало пути."\n$ round = 0\nmenu:\n    "Идти смело":\n        $ hp += 1\n    "Идти осторожно":\n        pass';
    addEdge(a.id, b.id); addEdge(b.id, c.id); P.startId = a.id; reindex(); commit(true);
    const R = compileProject({ mode: 'split', includeDocs: false, includeSource: false, includeUnreachable: true }, new Map());
    const lb = R.blockLabels.find(x => x.id === b.id).label;
    b.files[0].script = '$ pool = ["волк", "гроза", "мост"]\n$ ev = renpy.random.choice(pool)\n"Испытание: [ev]."\n$ roll = renpy.random.randint(1, 6)\nif roll >= 4:\n    "Справились."\nelse:\n    $ hp -= 1\n    "Тяжело. hp=[hp]"\n$ round += 1\nif hp <= 0:\n    "Конец сил."\n    return\nif round < 3:\n    jump ' + lb + '\n';
    c.files[0].script = '"Финал."';
    commit(true); return { a: a.id, b: b.id, c: c.id, d: d.id };
  });
  const ids = await mk();
  await closeAll();
  await ev(() => { RNT_LAST = null; RNT_ENV = null; S.rnt = null; TOOL_ITEMS.find(x => x.id === 'rndtest').run(); });
  await p.waitForSelector('#rnt-go'); await p.waitForFunction(() => document.getElementById('rnt-scan'), null, { timeout: 8000 });
  const w1 = await ev(() => ({ modal: !!document.querySelector('.rnt-m'), seg: [...document.querySelectorAll('#rnt-seg button')].map(b => b.textContent).join('|'), scan: document.getElementById('rnt-scan').innerText, more: !!document.getElementById('rnt-more') }));
  ok(w1.modal && w1.seg === 'Полный перебор|Статистика|Вручную', 'окно открылось, три режима', w1.seg);
  ok(/Найдено операций: 2/.test(w1.scan) && !w1.more, 'до запуска видно, сколько в сценарии случайных операций; дополнительные пределы скрыты', w1.scan);
  await p.click('#rnt-go'); await p.waitForSelector('#rnt-cert', { timeout: 30000 });
  const r1 = await ev(() => ({ cert: document.getElementById('rnt-cert').className, text: document.getElementById('rnt-cert').innerText, cards: document.getElementById('rnt-cards').innerText, none: !!document.getElementById('rnt-none'), found: document.getElementById('rnt-found').innerText, ends: !!document.getElementById('rnt-ends'), lost: (document.getElementById('rnt-lost') || {}).innerText || '', sites: document.getElementById('rnt-sites').querySelectorAll('.rnt-site').length }));
  ok(/complete/.test(r1.cert) && /Полный перебор/.test(r1.text), 'полный перебор помечен «Полный перебор»', r1.text.slice(0, 60));
  ok(/Ситуаций\s*\d+/.test(r1.cards) && r1.none && /Ловушек, зацикливаний и ошибок не найдено/.test(r1.found), 'написано, что находок нет, и сказано, на каком основании (перебор полный)', r1.found);
  ok(r1.ends && /Забытая комната/.test(r1.lost) && r1.sites === 2, 'концовки, недостижимый блок и два случайных места показаны', [r1.lost, r1.sites]);
  // карточка пути у концовки
  await p.click('#rnt-ends .ar-row .btn.sm');
  const pth = await ev(() => document.querySelector('#rnt-ends .rnt-trwrap') ? document.querySelector('#rnt-ends .rnt-trwrap').innerText : '');
  ok((pth.match(/Блок «Глава 1»/g) || []).length === 1 && !/Блок «start»/.test(pth), 'в записи пути блок не повторяется и служебная метка start не мешает', pth.slice(0, 200));
  ok(/Блок «Глава 1»/.test(pth) && /Выбор:/.test(pth) && /Бросок (choice|randint)/.test(pth) && /Конец:/.test(pth), 'путь к концовке: блок, выбор, броски и конец', pth.slice(0, 200));
  // ограничение: предел 50 ситуаций → неполный
  await ev(() => { rntCfg().maxStates = 50; });
  await p.click('#rnt-more-tg'); await p.waitForSelector('#rnt-more');
  await ev(() => { document.getElementById('rnt-s-maxStates'); });
  await p.fill('#rnt-s-maxStates', '50').catch(() => { });
  await p.click('#rnt-go'); await p.waitForFunction(() => /limited/.test((document.getElementById('rnt-cert') || {}).className || ''), null, { timeout: 30000 });
  const r2 = await ev(() => ({ cert: document.getElementById('rnt-cert').innerText, none: (document.getElementById('rnt-none') || {}).innerText || '' }));
  ok(/Перебор неполный/.test(r2.cert) && /предел ситуаций/i.test(r2.cert), 'при пределе ситуаций окно честно пишет «Перебор неполный» и причину', r2.cert.slice(0, 140));
  ok(!/Перебор полный: во всех/.test(r2.none), 'в неполном переборе нет слов «во всех возможных прохождениях»', r2.none);
  // статистика
  await p.click('#rnt-seg button:nth-child(2)'); await p.waitForSelector('#rnt-s-runs');
  await p.fill('#rnt-s-runs', '300'); await p.dispatchEvent('#rnt-s-runs', 'change');
  await p.click('#rnt-go'); await p.waitForFunction(() => /stat/.test((document.getElementById('rnt-cert') || {}).className || ''), null, { timeout: 30000 });
  const r3 = await ev(() => ({ cert: document.getElementById('rnt-cert').innerText, cards: document.getElementById('rnt-cards').innerText, bars: document.querySelectorAll('#rnt-sites .rnt-bar').length, none: (document.getElementById('rnt-none') || {}).innerText || '' }));
  ok(/Статистика/.test(r3.cert) && /300/.test(r3.cert) && /не доказывает/.test(r3.cert), 'статистика помечена выборкой, число прогонов названо', r3.cert.slice(0, 120));
  ok(/Прогонов\s*300/.test(r3.cards) && r3.bars >= 6, 'видны число прогонов и частоты исходов', r3.bars);
  ok(/не значит/.test(r3.none) || r3.none === '', 'в статистике нет утверждения «ошибок нет»', r3.none);
  // вручную
  await p.click('#rnt-seg button:nth-child(3)'); await p.waitForSelector('#rnt-mi-1');
  await p.fill('#rnt-mi-0', '2'); await p.fill('#rnt-mi-1', '6,6,6');
  await p.click('#rnt-man-run'); await p.waitForSelector('#rnt-man-out', { timeout: 15000 });
  const r4 = await ev(() => document.getElementById('rnt-man-out').innerText);
  ok(/Бросок choice: выпало №2 из 3/.test(r4) && /Бросок randint: выпало 6/.test(r4), 'ручной режим: назначенные исходы выпали', r4.slice(0, 300));
  // вставка пути
  await p.fill('#rnt-paste', '{"m":[0],"r":[0,0,0,0,0,0,0,0]}'); await p.click('#rnt-man-run'); await p.waitForFunction(() => /выпало №1 из 3/.test((document.getElementById('rnt-man-out') || {}).innerText || ''), null, { timeout: 15000 });
  await p.fill('#rnt-paste', 'мусор'); await p.click('#rnt-man-run'); await p.waitForTimeout(500);
  const bad = await ev(() => document.getElementById('rnt-body').innerText);
  ok(/Не удалось разобрать путь/.test(bad), 'испорченный путь не ломает окно, пишется понятная причина');
  await closeAll();

  console.log('— профиль тестирования');
  const prof = await ev(async () => {
    P.tprofiles = [{ id: 'tp_x', name: 'Мало здоровья', desc: '', start: { nid: '' }, vars: { hp: 1 }, pers: {}, endings: [], ach: [], at: 0 }]; commit(true);
    const env = await rntSetup(Object.assign({}, rntCfg(), { prof: 'tp_x' }), null);
    const cfg = Object.assign({}, RNT_DEF, { seed: 3 });
    const r = await rntExplore(env, cfg, null);
    const base = await rntExplore(await rntSetup(Object.assign({}, rntCfg(), { prof: '' }), null), cfg, null);
    return { prof: !!env.prof, nodes: r.nodes, base: base.nodes, hasEnd: r.ends.length };
  });
  ok(prof.prof && prof.nodes !== prof.base, 'профиль меняет стартовые значения: перебор идёт иначе', prof);

  console.log('— проект и экспорт');
  const exp = await ev(() => { const R = compileProject({ includeSource: true }); return { leak: R.files.some(f => /rnt|rndtest|RNT_/.test(f.text) && /\.rpy$/.test(f.path)), saved: JSON.stringify(P).includes('RNT_') }; });
  ok(!exp.leak && !exp.saved, 'в игру и в проект ничего лишнего не попадает');

  done(L.errors);
})();
