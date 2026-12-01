'use strict';
/* Проверка «Литературного анализа» (1.7.33). Запуск: python3 build.py && node tests/la1.js */
const { launch, ok, done } = require('./lib.js');
(async () => {
  const L = await launch(), p = L.page;
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const closeAll = async () => { await ev(() => { closePopover(); MODALS.slice().forEach(m => m.close()); }); await p.waitForTimeout(200); };
  const idle = () => p.waitForFunction(() => !document.querySelector('.la-busy') && document.querySelector('#la-list'), null, { timeout: 15000 }).then(() => p.waitForTimeout(80));
  const tab = async k => { await p.click('#la-tab-' + k); await idle(); };

  console.log('— подключение');
  const wire = await ev(() => {
    const keys = Object.keys(D).filter(k => /^la\./.test(k)), bad = k => { const v = D[k][1]; return Array.isArray(v) ? v.some(x => /[А-Яа-яЁё]/.test(x)) : /[А-Яа-яЁё]/.test(v); };
    const lsn = TOUR_LESSONS.find(l => l.id === 'litan');
    return {
      tool: !!TOOL_ITEMS.find(x => x.id === 'litan'), cmd: palCommands().some(c => c.title === t('la.btn')), n: keys.length,
      en: keys.filter(bad), empty: keys.filter(k => !D[k][0] || !D[k][1] || (Array.isArray(D[k][0]) && !D[k][0].length)),
      lesson: !!lsn, spec: !!TW_SPEC.litan, steps: twBuild('litan').length, strip: UI_STRIP.some(g => g.items.includes('litan')), lvl: Array.isArray(UI_LVL.litan), kw: !!PAL_INTENT.litan,
      twMissing: [1, 2, 3, 4].filter(i => !D['tw.litan.' + i] || !D['tw.litan.' + i + '.p']).length, twTask: !!D['tw.litan.2.t'],
      twEn: Object.keys(D).filter(k => /^tw\.litan\./.test(k)).filter(k => /[А-Яа-яЁё]/.test(D[k][1])),
      lessonEn: lsn ? lsn.why[1] + lsn.tip[1] + lsn.how.map(x => x[1]).join('') : 'Я',
      help: HELP.ru.some(s => s.h === 'Инструменты для сюжета' && s.items.some(x => x.startsWith('Литературный анализ (1.7.33)'))) && HELP.en.some(s => s.h === 'Story tools' && s.items.some(x => x.startsWith('Text analysis (1.7.33)'))),
      helpEn: HELP.en.filter(s => s.h === 'Story tools').flatMap(s => s.items).filter(x => x.startsWith('Text analysis')).some(x => /[А-Яа-яЁё]/.test(x)),
      acl: ACL_META_AREA.lit,
    };
  });
  ok(wire.tool && wire.cmd, 'пункт в «Инструментах» и команда в Ctrl+K', wire); ok(wire.n > 120, 'тексты окна на месте', wire.n);
  ok(!wire.en.length && !wire.empty.length, 'в английских текстах нет кириллицы, пустых переводов нет', [wire.en, wire.empty]);
  ok(wire.lesson && wire.spec && wire.steps === 6 && wire.strip && wire.lvl && wire.kw, 'урок, практика (6 шагов), раздел «Тексты», режимы и слова поиска', wire);
  ok(wire.twMissing === 0 && wire.twTask && !wire.twEn.length && !/[А-Яа-яЁё]/.test(wire.lessonEn), 'тексты практики и урока на двух языках');
  ok(wire.help && !wire.helpEn, 'справка: абзац про анализ на двух языках'); ok(wire.acl === 'text', 'права: правка проекта в области «тексты глав»');

  /* ---------- маленькая новелла ---------- */
  const mk = () => ev(() => {
    P.nodes = []; P.edges = []; P.assets = []; P.characters = []; P.members = []; P.tl.langs = []; P.tl.rec = {}; P.lit = null; S.lit = null;
    createChar('Ева', 'eva'); createChar('Олег', 'olg'); commit(true);
    const a = addNode('chapter', 0, 0), b = addNode('chapter', 400, 0), c = addNode('chapter', 400, 200); a.title = 'Глава 1'; b.title = 'Глава 2'; c.title = 'Дождь';
    a.files[0].script = ['"Тень легла на стену, словно кто-то выключил свет."', '"Тени двигались по комнате, будто живые."', 'eva "Я не хочу туда идти, а он не хочет меня слушать."', 'olg "Пойдём. Пойдём же, прошу тебя."', 'eva "Это не страх, а усталость."', '"Вдруг тень шевельнулась."', 'olg "Ты всегда так говоришь."', 'eva "Ты всегда так говоришь!"'].join('\n');
    b.files[0].script = ['"Тенью покрылась вся стена, и тень не уходила."', 'eva "Тебе показалось, будто кто-то стоит за дверью."', 'olg "Ты всегда так говоришь... Правда, ты всегда так говоришь."', '"Он подошёл к окну. Он посмотрел на улицу. Он вздохнул."', 'eva "Я не хочу туда идти, а он не хочет меня слушать."'].join('\n');
    c.files[0].script = ['"Дождь стучал по крыше."', 'eva "Дождь, дождь, всё время дождь."', '"Он долго смотрел на старый дом у реки."', '"Он долго смотрел на старый дом возле реки."', 'menu:', '    "Идти домой":', '        "Он пошёл домой."', '    "Остаться":', '        "Он остался."'].join('\n');
    addEdge(a.id, b.id); const e2 = addEdge(a.id, c.id); P.startId = a.id; reindex(); commit(true);
    litSetCfg({ min: 2 });
    return { a: a.id, b: b.id, c: c.id };
  });
  const N = await mk();
  const SC = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' };
  const q = (fn, arg) => ev(([f, a, sc]) => { const sc2 = Object.assign({ mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, sc || {}); return eval('(' + f + ')')(sc2, litCfg(), a); }, [fn.toString(), arg && arg.a, arg && arg.sc]);

  console.log('— основы слов и служебные слова');
  const stem = await ev(() => ({
    f: ['тень', 'тени', 'тенью', 'тенях'].map(litStem), sh: ['он', 'так', 'дом'].map(litStem), v: [litStem('хочу'), litStem('хочет')], ey: litNorm('Ёлка'), stop: ['и', 'не', 'что', 'the'].every(litIsStop),
    keep: ['будто', 'словно', 'вдруг', 'чуть', 'почти'].filter(litIsStop), en: [litStem('walking'), litStem('walks'), litStem('walked')], pl: [litStem('рука'), litStem('руки'), litStem('руку')],
  }));
  ok(new Set(stem.f).size === 1 && stem.f[0] === 'тен', 'формы слова «тень» собираются в одну основу', stem.f);
  ok(stem.sh.join() === 'он,так,дом', 'короткие слова не режутся'); ok(stem.v[0] === stem.v[1], '«хочу» и «хочет» — одна основа', stem.v);
  ok(stem.ey === 'елка' && stem.stop, 'ё и е равны; служебные слова распознаются'); ok(!stem.keep.length, 'слова «будто, словно, вдруг, чуть, почти» служебными не считаются', stem.keep);
  ok(new Set(stem.en).size === 1 && new Set(stem.pl).size === 1, 'английские и другие формы тоже собираются', stem);

  console.log('— слова');
  const w = await ev(() => { const r = litWords({ mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, litCfg()); return { rows: r.rows.map(x => [x.label, x.n, x.forms.map(f => f[0]).sort().join('/'), x.blocks]), words: r.words, per: r.rows[0].per }; });
  const wr = k => w.rows.find(x => x[0] === k);
  ok(wr('тень') && wr('тень')[1] === 5 && wr('тень')[2] === 'тени/тень/тенью' && wr('тень')[3] === 2, 'слово «тень»: 5 раз в двух блоках, три формы', wr('тень'));
  ok(wr('хочу') && wr('хочу')[1] === 4, '«хочу/хочет» — 4 раза'); ok(wr('будто') && wr('будто')[1] === 2 && wr('словно') === undefined, 'будто: 2 раза; один раз встретившееся слово не показано (порог 2)');
  ok(wr('пойдём') !== undefined, 'слово показано с буквой «ё»', w.rows.map(x => x[0]).join()); ok(!w.rows.some(x => ['и', 'не', 'на', 'он'].includes(x[0])), 'служебные слова скрыты');
  ok(Math.abs(w.per - 5 * 1000 / w.words) < 0.06, 'число на 1000 слов посчитано', [w.per, w.words]);
  const w2 = await ev(() => { litSetCfg({ stop: false }); const a = litWords({ mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, litCfg()).rows.map(x => x.label); litSetCfg({ stop: true, merge: false }); const b = litWords({ mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, litCfg()).rows.map(x => x.label + ':' + x.n); litSetCfg({ merge: true, min: 4 }); const c = litWords({ mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, litCfg()).rows.length; litSetCfg({ min: 2 }); return { a, b, c }; });
  ok(w2.a.includes('так') && !w2.a.includes('он'), 'выключили «служебные слова»: «так» появилось (двухбуквенные по-прежнему короче порога)', w2.a); ok(w2.b.includes('тень:3') && !w2.b.includes('тень:5'), 'выключили «формы вместе»: «тень» считается отдельно (3, а не 5)', w2.b.slice(0, 12));
  ok(w2.c >= 3 && w2.c < 8, 'порог «не меньше 4 раз» оставляет только частые', w2.c);
  const occ = await ev(() => { const r = litWordOcc({ mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, litCfg(), litStem('тень')); return { n: r.n, o: r.occ.map(o => [o.block, o.line, o.snip.hit]), who: r.occ.map(o => o.who) }; });
  ok(occ.n === 5 && occ.o[0][1] === 1 && /^Тень$/.test(occ.o[0][2]) && occ.o[3][0].startsWith('Глава 2'), 'места слова: блок, строка и выдержка с подсветкой', occ.o);

  console.log('— исключения');
  const ex = await ev(() => {
    const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' };
    const before = litWords(sc, litCfg()).rows.length, st = litStem('тень');
    litExclude('w', st, 'тень'); const mid = litWords(sc, litCfg()); const dup = litExclude('w', st, 'тень');
    const saved = JSON.stringify(P.lit), has = mid.rows.some(x => x.label === 'тень'), hid = mid.hidden;
    undo(); const afterUndo = litWords(sc, litCfg()).rows.some(x => x.label === 'тень'); redo && 0;
    return { before, mid: mid.rows.length, has, hid, dup, saved, afterUndo };
  });
  ok(ex.mid === ex.before - 1 && !ex.has && ex.hid === 5, 'исключили слово: уходят все пять мест, число скрытых показано', ex); ok(ex.dup === false, 'второй раз то же самое не добавляется');
  ok(ex.afterUndo === true, 'отмена (Ctrl+Z) возвращает слово'); await ev(() => { P.lit = null; commit(true); });

  console.log('— словосочетания');
  const ph = await ev(() => { const r = litPhrases({ mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, litCfg()); return r.rows.map(x => [x.label, x.n, x.len]); });
  const pr = k => ph.find(x => x[0] === k);
  ok(pr('ты всегда так говоришь') && pr('ты всегда так говоришь')[1] === 4, '«ты всегда так говоришь» — 4 раза, одной строкой', ph.slice(0, 5));
  ok(!ph.some(x => x[0] === 'ты всегда'), 'короткий кусок, всегда входящий в длинную фразу, отдельно не показан');
  ok(pr('я не хочу туда идти, а он не хочет меня слушать') && pr('я не хочу туда идти, а он не хочет меня слушать')[2] === 11, 'целое повторяющееся предложение склеено в одну строку (11 слов)', ph.map(x => x[0]));
  ok(pr('не хочу') && pr('не хочу')[1] === 4, 'а короткое «не хочу» остаётся: оно встречается и в других местах', pr('не хочу'));
  const pocc = await ev(() => { const r = litPhraseOcc({ mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, litCfg(), litStem('ты') + ' всегда так говоришь'.replace(/всегда|так|говоришь/g, m => litStem(m))); return r.n; });
  ok(pocc === 4, 'места фразы находятся', pocc);
  const phx = await ev(() => { const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, r = litPhrases(sc, litCfg()), row = r.rows.find(x => x.label === 'не хочу'); litExclude('p', row.key, row.label); const a = litPhrases(sc, litCfg()).rows.some(x => x.label === 'не хочу'); P.lit = null; commit(true); return a; });
  ok(phx === false, 'исключённая фраза уходит из списка');

  console.log('— повторы рядом');
  const cl = await ev(() => { const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }; const a = litClose(sc, litCfg()).rows.map(x => [x.label, x.n, x.min]); litSetCfg({ win: 3 }); const b = litClose(sc, litCfg()).rows.map(x => x.label); litSetCfg({ win: 25 }); return { a, b }; });
  ok(cl.a.some(x => x[0] === 'всегда' && x[1] === 2 && x[2] === 4), '«всегда» два раза близко: расстояние 4 слова', cl.a); ok(!cl.a.some(x => ['он', 'не', 'я'].includes(x[0])), 'служебные слова не считаются');
  ok(!cl.b.includes('всегда') && cl.b.includes('пойдём'), 'окно соседства меняется в настройках', cl.b);

  console.log('— предложения');
  const sn = await ev(() => { const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }; const r = litSentences(sc, litCfg()); return { same: r.same.map(x => [x.label, x.n]), like: r.like.map(x => [x.label, x.n]), n: r.sentences }; });
  ok(sn.same.some(x => x[0].startsWith('Ты всегда так говоришь') && x[1] === 3), 'одинаковые предложения (регистр и знаки не важны): 3 раза', sn.same);
  ok(sn.same.some(x => x[0].startsWith('Я не хочу туда идти') && x[1] === 2), 'и длинное предложение два раза');
  ok(sn.like.length === 1 && sn.like[0][1] === 2 && /старый дом/.test(sn.like[0][0]), 'похожие: «…дом у реки» и «…дом возле реки»', sn.like);
  const sn2 = await ev(() => { const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }; litSetCfg({ sim: 95 }); const a = litSentences(sc, litCfg()).like.length; litSetCfg({ sim: 70 }); const r = litSentences(sc, litCfg()); litExclude('s', r.same[0].key, 'x'); const b = litSentences(sc, litCfg()).same.length, n0 = r.same.length; P.lit = null; commit(true); return { a, b, n0 }; });
  ok(sn2.a === 0, 'порог сходства 95%: похожих нет'); ok(sn2.b === sn2.n0 - 1, 'исключённое предложение уходит из списка');

  console.log('— длина, диалоги, герои');
  const ln = await ev(() => { const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }; const r = litLength(sc, litCfg()); litSetCfg({ sl: 8 }); const r2 = litLength(sc, litCfg()); litSetCfg({ sl: 35 }); return { s: r.sents, avg: r.avg, max: r.max, hist: r.hist.reduce((a, x) => a + x.n, 0), long: r.longSn, long8: r2.longSn, runs: r.runs.length, lines: r.lines }; });
  ok(ln.s > 20 && ln.hist === ln.s && ln.max >= 11 && ln.avg > 3 && ln.avg < 8, 'длина предложений: число, среднее, наибольшее; гистограмма сходится', ln);
  ok(ln.long === 0 && ln.long8 >= 2, 'порог «длинное предложение» меняется в настройках', ln);
  const bl = await ev(() => { const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }; const r = litBalance(sc), all = litPrep(sc); return { tot: r.tot, words: all.words, rows: r.rows.length, brs: r.brs.map(b => b.title), who: r.who.map(x => x.who) }; });
  ok(bl.tot.nar + bl.tot.say + bl.tot.cho === bl.words && bl.tot.say > 0 && bl.tot.nar > 0 && bl.tot.cho > 0, 'повествование, реплики и выборы вместе дают все слова', bl);
  ok(bl.brs.length === 2 && bl.who.includes('eva') && bl.rows === 3, 'по веткам (2) и блокам (3), и кто сколько говорит', bl);
  const ch = await ev(() => { const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }; const r = litChars(sc, litCfg()); const eva = r.rows.find(x => x.who === 'eva'), olg = r.rows.find(x => x.who === 'olg'), nar = r.rows.find(x => x.who === '*narr'); return { names: r.rows.map(x => x.name || 'narr'), eva: eva && [eva.words, eva.lines, eva.top.map(z => z.label)], sim: litSimilar(eva, eva), simEO: litSimilar(eva, olg), simEN: litSimilar(eva, nar), olgDist: olg.dist.map(z => z.label), div: olg.div }; });
  ok(ch.names.length === 3 && ch.eva[0] > 30 && ch.eva[1] === 6, 'герои: Ева, Олег и рассказчик; у Евы 6 реплик', ch);
  ok(ch.sim === 100 && ch.simEO >= 0 && ch.simEO < 100 && ch.simEN < 100, 'схожесть словаря: с собой 100%, с другими меньше', ch);
  ok(ch.eva[2].includes('хочу'), 'частые слова героя: «хочу»', ch.eva[2]);

  console.log('— знаки препинания');
  const pn = await ev(() => { const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }; const r = litPunct(sc); return { rows: Object.fromEntries(r.rows.map(x => [x.id, x.n])), mix: r.mixEll, occ: litPunctOcc(sc, 'excl').n, occ2: litPunctOcc(sc, 'ell3').occ.map(o => o.snip.hit) }; });
  ok(pn.rows.comma > 8 && pn.rows.excl === 1 && pn.rows.ell3 === 1 && pn.rows.quest === undefined, 'запятые, «!», многоточие из трёх точек посчитаны', pn.rows);
  ok(pn.occ === 1 && pn.occ2[0] === '...', 'места знака находятся'); ok(pn.mix[0] === 0 && pn.mix[1] === 1, 'виды многоточия считаются отдельно');

  console.log('— конструкции и свои правила');
  const rl = await ev(() => {
    const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, byId = r => Object.fromEntries(r.rows.map(x => [x.id, x]));
    const a = byId(litRules(sc));
    const mk = (kind, pat, max) => { const cur = litNormalize(P.lit) || { excl: [], rules: [] }; cur.rules.push({ id: 'lr_' + kind, name: kind, kind, pat, max, on: true }); P.lit = litNormalize(cur); };
    mk('word', 'тень, дождь', 0); mk('phrase', 'ты всегда', 0); mk('pattern', 'не * а *', 0); mk('regex', 'хо[чт]\\p{L}*', 0);
    const cur = litNormalize(P.lit); cur.rules.push({ id: 'lr_bad', name: 'bad', kind: 'regex', pat: '([', max: 0, on: true }, { id: 'lr_exact', name: 'exact', kind: 'word', pat: '=тени', max: 1.5, on: true }); P.lit = litNormalize(cur);
    const b = byId(litRules(sc));
    const o = litRuleOcc(sc, 'lr_word');
    const hid = (() => { litExclude('c', 'b_like', 'x'); const r = litRules(sc).rows.some(x => x.id === 'b_like'); litRestore('c', 'b_like'); return r; })();
    return { a: { ne: a.b_ne_a.n, like: a.b_like.n, sudden: a.b_sudden.n, seem: a.b_seem.n }, b: { word: b.lr_word.n, phrase: b.lr_phrase.n, pat: b.lr_pattern.n, re: b.lr_regex.n, bad: b.lr_bad.bad, exact: b.lr_exact.n, over: b.lr_exact.over, per: b.lr_exact.per }, occ: o.n, hid, rules: P.lit.rules.length };
  });
  ok(rl.a.ne === 3 && rl.a.like === 3 && rl.a.sudden === 1 && rl.a.seem === 0, 'готовые: «не X, а Y» 3, «будто/словно» 3, «вдруг» 1', rl.a);
  ok(rl.b.word === 5 + 4 && rl.b.phrase === 4 && rl.b.pat === 3 && rl.b.re === 4, 'свои правила: слова с окончаниями (тень 5 + дождь 4), фраза, шаблон со «*», регулярное выражение', rl.b);
  ok(rl.b.bad === true && rl.b.exact === 1, 'неверное выражение помечено, «=тени» ищет только эту форму'); ok(rl.b.over === true && rl.b.per > 1.5, 'порог на 1000 слов: превышение отмечено', rl.b);
  ok(rl.occ === 9 && rl.hid === false && rl.rules === 6, 'места правила находятся; готовую конструкцию можно скрыть и вернуть', rl);

  console.log('— область: ветка, блоки, герой, вид, язык');
  const scp = await ev(() => {
    const brs = brBranches(), side = brs.find(b => !b.isMain), ids = P.nodes.map(n => n.id);
    const base = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' };
    const n = sc => litWords(Object.assign({}, base, sc), Object.assign(litCfg(), { min: 1 })).words;
    return { all: n({}), br: brs.length, side: !!side, sideW: n({ mode: 'branch', branch: side.id }), mainW: n({ mode: 'branch', branch: brs.find(b => b.isMain).id }), nodes: n({ mode: 'nodes', nodes: [ids[1]] }), eva: n({ who: 'eva' }), nar: n({ kind: 'nar' }), say: n({ kind: 'say' }), narSay: n({ kind: 'nar' }) + n({ kind: 'say' }) };
  });
  ok(scp.br === 2 && scp.sideW > 0 && scp.mainW > 0 && scp.sideW + scp.mainW === scp.all, 'ветка: основная и боковая вместе дают весь текст', scp);
  ok(scp.nodes > 0 && scp.nodes < scp.all && scp.eva < scp.all && scp.nar + scp.say <= scp.all, 'выбранные блоки, один герой, повествование и реплики', scp);
  const tr = await ev(() => {
    const l = { id: 'l_en', code: 'en', name: 'English' }; P.tl.langs = [l]; P.tl.rec.l_en = {};
    const u = tlUnits().list.find(x => x.kind === 'say' && x.src.startsWith('Тень легла'));
    const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: 'l_en' };
    const none = litPrep(sc).lines.length;
    tlSetText('l_en', u, 'The shadow fell across the wall, as if someone had turned off the light.');
    const r = litPrep(sc), a = litWords(sc, Object.assign(litCfg(), { min: 1 })).rows.map(x => x.label);
    P.tl.langs = []; P.tl.rec = {}; commit(true);
    return { none, n: r.lines.length, a };
  });
  ok(tr.none === 0 && tr.n === 1 && tr.a.includes('shadow') && tr.a.includes('wall'), 'язык перевода: берутся только переведённые реплики, слова — из перевода', tr);

  console.log('— хранение, слияние, отмена');
  const st = await ev(() => {
    const c = JSON.parse(JSON.stringify(P));
    c.lit = { excl: [{ k: 'w', v: 'тен', l: 'тень' }, { k: 'w', v: 'тен', l: 'дубль' }, { k: 'zz', v: 'x' }, null, { k: 'p', v: '' }, { k: 's', v: 5 }], rules: [{ id: 'bad id', name: 5, kind: 'nope', pat: 'x' }, { kind: 'word', pat: ' ' }, { id: 'lr_ok', name: 'ok', kind: 'word', pat: 'тень', max: -3 }, 'мусор'] };
    const r = normalize(c).lit; const e = normalize(Object.assign(JSON.parse(JSON.stringify(P)), { lit: { excl: [], rules: [] } })).lit, g = normalize(Object.assign(JSON.parse(JSON.stringify(P)), { lit: 'мусор' })).lit, o = normalize(JSON.parse(JSON.stringify(Object.assign({}, P, { lit: undefined })))).lit;
    const big = { excl: Array.from({ length: 700 }, (_, i) => ({ k: 'w', v: 'w' + i, l: 'w' + i })), rules: Array.from({ length: 90 }, (_, i) => ({ id: 'lr_' + i, kind: 'word', pat: 'x' + i })) };
    const nb = litNormalize(big);
    return { excl: r.excl.length, rules: r.rules.length, rid: r.rules[0].id, max: r.rules[0].max, empty: e, junk: g, none: o, ne: nb.excl.length, nr: nb.rules.length };
  });
  ok(st.excl === 1 && st.rules === 1 && st.rid === 'lr_ok' && st.max === 0, 'мусор в исключениях и правилах отброшен', st); ok(st.empty === null && st.junk === null && st.none === null, 'пустое и чужое поле — null; у старых проектов поля нет');
  ok(st.ne === 500 && st.nr === 60, 'в проекте не больше 500 исключений и 60 правил', st);
  const mg = await ev(() => {
    const base = JSON.parse(JSON.stringify(P)); base.lit = null;
    const mine = JSON.parse(JSON.stringify(P)); mine.lit = { excl: [{ k: 'w', v: 'тен', l: 'тень' }], rules: [] };
    const theirs = JSON.parse(JSON.stringify(P)); theirs.lit = null;
    const r = mgMerge(base, mine, theirs), p2 = r.project;
    const m2 = JSON.parse(JSON.stringify(P)); m2.lit = { excl: [{ k: 'w', v: 'тен', l: 'тень' }], rules: [] }; const rt = normalize(m2);
    return { lit: p2.lit, conflicts: r.conflicts.length, keep: !!rt.lit && rt.lit.excl.length === 1 };
  });
  ok(mg.lit && mg.lit.excl.length === 1 && mg.keep, 'слияние версий: исключение, добавленное у меня, не теряется', mg);
  const emb = await ev(() => { P.lit = { excl: [{ k: 'w', v: 'тен', l: 'тень' }], rules: [] }; const R = compileProject({ includeSource: true }); const src = R.files.find(f => /^source\//.test(f.path)); const only = R.files.filter(f => /lit|analysis/i.test(f.path)).length; P.lit = null; return { src: !!src, only }; });
  ok(emb.src && emb.only === 0, 'в сборку игры отдельных файлов анализа не попадает');

  console.log('— окно');
  await closeAll();
  await ev(() => { Object.assign(LAS, { tab: 'words', mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '', q: '', sub: 'same', sel: {}, cmp: '' }); TOOL_ITEMS.find(x => x.id === 'litan').run(); });
  await idle();
  const w0 = await ev(() => ({ win: !!document.querySelector('.la-m'), tabs: document.querySelectorAll('.la-tab').length, rows: document.querySelectorAll('#la-list .la-row').length, det: document.querySelectorAll('#la-det .la-o').length, sum: document.getElementById('la-sum').textContent, first: (document.querySelector('#la-list .la-row') || {}).textContent }));
  ok(w0.win && w0.tabs === 9 && w0.rows > 5 && w0.det === 5 && /слов в тексте/.test(w0.sum) && /^тень/.test(w0.first), 'окно открылось: 9 вкладок, список слов, справа 5 мест слова «тень»', w0);
  await p.click('#la-q'); await p.fill('#la-q', 'хоч'); await p.waitForFunction(() => document.querySelectorAll('#la-list .la-row').length === 1, null, { timeout: 8000 }); await idle();
  ok(await ev(() => document.querySelector('#la-list .la-row').textContent.startsWith('хочу')), 'поиск по списку находит «хочу»'); await p.fill('#la-q', ''); await idle();
  await p.click('#la-list .la-row:nth-child(3)'); const sel2 = await ev(() => ({ on: document.querySelector('#la-list .la-row.on').textContent.slice(0, 12), head: document.querySelector('#la-det .la-dt b').textContent })); ok(sel2.head.length > 0 && sel2.on.startsWith(sel2.head.slice(0, 5)), 'нажатие на строку показывает места справа', sel2);

  console.log('   исключить слово из окна, вернуть через список');
  const topLabel = await ev(() => document.querySelector('#la-list .la-row .la-w').firstChild.textContent);
  await p.click('#la-list .la-row:nth-child(2)'); await p.click('#la-det .la-excl'); await idle();
  const exA = await ev(() => ({ label: document.querySelector('#la-list .la-row .la-w').firstChild.textContent, btn: document.getElementById('la-excl').textContent, ex: (P.lit && P.lit.excl.length) || 0, toast: !!document.querySelector('.toast.act') }));
  ok(exA.ex === 1 && /1/.test(exA.btn) && exA.toast, 'исключили слово: кнопка «Исключено: 1», появилась отмена', exA);
  await p.click('#la-excl'); await p.waitForSelector('.la-x'); const dlg = await ev(() => ({ n: document.querySelectorAll('.la-x').length, kind: document.querySelector('.la-x .chip').textContent }));
  ok(dlg.n === 1 && dlg.kind === 'слово', 'в списке исключений оно есть', dlg); await p.click('.la-x .la-xb'); await p.waitForTimeout(150);
  ok(await ev(() => P.lit === null), 'вернули: исключений нет'); await ev(() => MODALS.filter(m => m.card.classList.contains('la-xm')).forEach(m => m.close())); await idle();

  console.log('   вкладки');
  for (const k of ['phr', 'close', 'sent', 'len', 'bal', 'chars', 'punct', 'rules']) {
    await tab(k);
    const r = await ev(k2 => ({ busy: !!document.querySelector('.la-busy'), rows: document.querySelectorAll('#la-list .la-row').length, single: !!document.querySelector('#la-list .la-single'), det: document.querySelectorAll('#la-det .la-o, #la-det .la-card').length, empty: !!document.querySelector('#la-list .la-empty') }), k);
    ok(!r.busy && !r.empty && (r.single || (r.rows > 0 && r.det > 0)), 'вкладка «' + k + '»: есть данные', r);
  }
  await tab('sent'); await p.click('#la-sub button:nth-child(2)'); await idle();
  ok(await ev(() => /старый дом/.test(document.querySelector('#la-list .la-row .la-w').textContent)), 'предложения: переключение на «Похожие»');
  await tab('chars'); await p.selectOption('#la-cmp', { index: 1 }); await p.waitForSelector('.la-sim'); ok(await ev(() => /%/.test(document.querySelector('.la-sim').textContent)), 'герои: сравнение с другим героем показывает схожесть');
  await p.click('.la-chip:not(.off)'); await p.waitForSelector('.la-wocc .la-o'); ok(true, 'герои: слово открывает места');

  console.log('   область в окне');
  await tab('words');
  await p.selectOption('#la-area', 'branch'); await idle(); const brn = await ev(() => ({ sel: !!document.getElementById('la-branch'), sum: document.getElementById('la-sum').textContent })); ok(brn.sel, 'выбор ветки появился');
  await p.selectOption('#la-area', 'all'); await idle();
  await p.selectOption('#la-who', 'olg'); await idle(); const who1 = await ev(() => ({ kind: !!document.getElementById('la-kind'), rows: document.querySelectorAll('#la-list .la-row').length, sum: document.getElementById('la-sum').textContent })); ok(!who1.kind && who1.rows > 0, 'один герой: выбор «повествование/реплики» скрыт', who1);
  await p.selectOption('#la-who', ''); await idle(); await p.click('#la-kind button:nth-child(2)'); await idle();
  ok(await ev(() => !document.querySelector('#la-det .la-o-w')), 'только повествование: в местах нет реплик героев');
  await p.click('#la-kind button:nth-child(1)'); await idle();

  console.log('   настройки, блоки, правило');
  await p.click('#la-set'); await p.waitForSelector('#la-s-min'); await p.fill('#la-s-min', '4'); await p.dispatchEvent('#la-s-min', 'change'); await p.waitForTimeout(200);
  ok(await ev(() => litCfg().min === 4), 'настройки: порог «не меньше 4» сохранён'); await p.click('#la-sreset'); await p.waitForSelector('#la-s-min'); ok(await ev(() => litCfg().min === 3 && !S.lit), 'настройки сбрасываются'); await ev(() => { litSetCfg({ min: 2 }); MODALS.filter(m => m.card.classList.contains('la-sd')).forEach(m => m.close()); }); await idle();
  await p.selectOption('#la-area', 'nodes'); await p.waitForSelector('.la-bi'); await p.click('.la-bi:nth-child(2) input'); await p.click('#la-bok'); await idle();
  ok(await ev(() => LAS.mode === 'nodes' && LAS.nodes.length === 1), 'выбранные блоки: один блок'); await p.selectOption('#la-area', 'all'); await idle();
  await tab('rules'); await p.click('#la-rnew'); await p.waitForSelector('#la-rn');
  await p.fill('#la-rn', 'Тень часто'); await p.selectOption('#la-rkind', 'word'); await p.fill('#la-rp', 'тень'); await p.fill('#la-rm', '2'); await p.waitForFunction(() => /найдено мест: 5/.test(document.getElementById('la-rt').textContent), null, { timeout: 20000 });
  await p.click('#la-rsave'); await idle(); const rr = await ev(() => ({ row: [...document.querySelectorAll('#la-list .la-row')].find(e => e.textContent.includes('Тень часто')), saved: P.lit && P.lit.rules.length, over: !!document.querySelector('#la-list .la-row.over') }));
  ok(rr.saved === 1 && rr.over, 'правило создано в окне, превышение порога отмечено', rr);
  await p.click('#la-list .la-row.over'); await p.click('.la-redit'); await p.waitForSelector('#la-rn'); await p.fill('#la-rn', 'Тень реже'); await p.click('#la-rsave'); await idle(); ok(await ev(() => P.lit.rules[0].name === 'Тень реже'), 'правило можно изменить');
  await p.click('#la-list .la-row.over'); await p.click('.la-rdel'); await p.waitForSelector('.dlg-actions .danger-fill'); await p.click('.dlg-actions .danger-fill'); await p.waitForTimeout(250); await idle(); ok(await ev(() => P.lit === null), 'правило можно удалить');

  console.log('   кнопка «Спросить ИИ» (если ИИ настроен)');
  await tab('words');
  const noAi = await ev(() => !document.getElementById('la-ai')); ok(noAi, 'ИИ не настроен: кнопки «Спросить ИИ» нет');
  await ev(() => { window.__aiCall = null; window.__r0 = aiReady; window.__i0 = openIde; aiReady = () => true; openIde = o => { window.__aiCall = o; return null; }; });
  await tab('phr'); await tab('words');
  const ai = await ev(() => { const b = document.getElementById('la-ai'); if (!b) return { btn: false }; b.click(); const c = window.__aiCall; aiReady = window.__r0; openIde = window.__i0; return { btn: true, q: c && c.ask.q, it: c && c.ask.items[0].text, on: c && c.ask.on, ni: c && c.ask.items.length }; });
  ok(ai.btn && /«тень»/.test(ai.q) && /Глава 1/.test(ai.it) && ai.ni === 1 && ai.on.proj === false, 'ИИ настроен: вопрос и выдержки из текста уходят в чат, весь проект не отправляется', ai);

  console.log('   выгрузка и переход к строке');
  await tab('words'); const dl = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await p.click('#la-export'); await p.click('.menu .mi:nth-child(2), .menu button:nth-child(2)').catch(() => { }); const d = await dl; ok(d && /_analysis_words\.csv$/.test(d.suggestedFilename()), 'выгрузка вкладки в CSV', d && d.suggestedFilename());
  await p.click('#la-det .la-o-at'); await p.waitForTimeout(500);
  const jump = await ev(() => ({ closed: !document.querySelector('.la-m'), node: !!document.querySelector('#code-ta') }));
  ok(jump.closed && jump.node, 'нажатие на место закрывает окно и открывает строку в скрипте', jump);

  console.log('— большой текст');
  await closeAll();
  const big = await ev(() => {
    const words = 'тень свет дом ночь река город лес огонь вода ветер камень дорога небо звезда трава поле гора море остров башня'.split(' '), adj = 'старый тихий тёмный далёкий белый горячий'.split(' ');
    const lines = []; let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    for (let i = 0; i < 1800; i++) lines.push((i % 3 ? 'eva ' : '') + '"' + adj[rnd(adj.length)] + ' ' + words[rnd(words.length)] + ' и ' + words[rnd(words.length)] + ' ' + adj[rnd(adj.length)] + ' ' + words[rnd(words.length)] + ', а потом ' + words[rnd(words.length)] + ' не было ' + i % 7 + '."');
    P.nodes = []; P.edges = []; P.lit = null; const a = addNode('chapter', 0, 0); a.files[0].script = lines.join('\n'); P.startId = a.id; reindex(); commit(true);
    const sc = { mode: 'all', branch: '', nodes: [], who: '', kind: 'all', lang: '' }, cfg = litCfg(), t0 = performance.now(), res = {};
    for (const [k, f] of [['w', litWords], ['p', litPhrases], ['c', litClose], ['s', litSentences], ['l', litLength], ['ch', litChars], ['r', litRules]]) { const t1 = performance.now(); f(sc, cfg); res[k] = Math.round(performance.now() - t1); }
    return { total: Math.round(performance.now() - t0), res, words: litPrep(sc).words };
  });
  ok(big.words > 20000 && big.total < 20000, 'текст в ' + big.words + ' слов считается за ' + big.total + ' мс: ' + JSON.stringify(big.res), big);

  done(L.errors);
})();
