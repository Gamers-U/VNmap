'use strict';
/* Большие карты (1.7.76), пять улучшений:
   1) «Анализ переменных» (flagAnalysis) быстрее: связи «call» подряд считаются цепочкой, соседи без повторов; результат тот же;
   2) выбор блока не пересобирает «эхо» и «переходы из текста»: меняется только приглушение;
   3) плотная карта (больше 500 стрелок каждого вида): стрелки рисуются только у выбранных блоков, кнопка получает рамку и подсказку;
   4) «Проверка сюжета» показывает замечания порциями (100, потом по 200);
   5) «Играть», автопрогон, тест случайных событий, профили собирают игру без проверок скрипта (skipChecks), «Сборка» проверяет как раньше.
   Запуск: python3 build.py && node tests/pf1.js */
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);
  const L = (...a) => a.join('\n');
  await ev(() => { uiCfg().mode = 'pro'; buildChrome(); });
  const load = text => ev(t => {
    window.confirm = () => true;
    setProject(emptyProject()); rpiApply(rpiBuild([{ name: 'game/script.rpy', text: t }], { arrows: false }), { layout: true });
    reindex(); renderAll();
    return { nodes: P.nodes.length, titles: P.nodes.map(n => n.title) };
  }, text);

  console.log('— анализ переменных: те же пути, что у прямого обхода');
  // случайный проект: блоки с цепочками call и jump; сравниваем достижимость с прямым обходом по старому правилу
  const gen = (() => { let s = 12345; const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; const N = 26; const out = ['default gate = 0'];
    for (let i = 0; i < N; i++) { out.push('label b' + i + ':'); if (i % 3 === 0) out.push('    $ gate = ' + i); if (i % 4 === 1) out.push('    if gate > 3:', '        pass'); const k = 2 + Math.floor(r() * 5); for (let j = 0; j < k; j++) out.push('    ' + (r() < 0.55 ? 'call' : 'jump') + ' b' + Math.floor(r() * N)); out.push('    return'); }
    return out.join('\n'); })();
  await load(gen);
  const eq = await ev(() => {
    const FA = flagAnalysis(), J = jumpAnalysis();
    const adj = new Map(), link = (x, y) => { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x).add(y); };
    for (const e of P.edges) link(e.from, e.to);
    for (const l of J.links) link(l.from, l.to);
    const seq = new Map();
    for (const l of J.links) { if (!seq.has(l.from)) seq.set(l.from, []); seq.get(l.from).push(...l.items); }
    for (const [from, arr] of seq) {
      const fl = nodeById(from).files || [];
      arr.sort((a, b) => (fl.indexOf(a.file) - fl.indexOf(b.file)) || a.line - b.line);
      arr.forEach((it, i) => { if (it.stmt === 'call' && it.toNode) for (let j = i + 1; j < arr.length; j++) if (arr[j].toNode) link(it.toNode.id, arr[j].toNode.id); });
    }
    const reachRef = id => { const seen = new Set([id]), q = [id]; while (q.length) { const x = q.shift(); for (const y of adj.get(x) || []) if (!seen.has(y)) { seen.add(y); q.push(y); } } return seen; };
    let pairs = 0, bad = 0;
    for (const a of P.nodes) { const R = FA.reach(a.id), Q = reachRef(a.id); for (const b of P.nodes) { pairs++; if (R.has(b.id) !== Q.has(b.id)) bad++; } }
    return { pairs, bad, calls: J.links.reduce((n, l) => n + l.items.filter(i => i.stmt === 'call').length, 0), links: FA.links.length };
  });
  ok(eq.pairs > 600 && eq.bad === 0 && eq.calls > 20, 'достижимость по всем парам блоков (' + eq.pairs + ') совпадает с прямым обходом по правилу «после call идёт ко всем следующим переходам»', eq);

  console.log('— выбор блока: «эхо» не пересобирается');
  const small = L('default gate = 0', 'default lamp = 0', 'label a:', '    $ gate = 1', '    $ lamp = 1', '    return', 'label b:', '    if gate:', '        pass', '    return', 'label c:', '    if lamp:', '        pass', '    return', 'label d:', '    if gate:', '        pass', '    return');
  await load(small);
  const s1 = await ev(() => {
    const id = t => P.nodes.find(n => n.title.toLowerCase() === t).id;
    const els = () => [...document.querySelectorAll('#echoes .echo')];
    const before = els(); const keep = new Map(before.map(e => [e.getAttribute('data-echo'), e]));
    setSel(new Set([id('b')]));
    const after = els();
    const same = after.length === before.length && after.every(e => keep.get(e.getAttribute('data-echo')) === e);
    const rel = e => e.getAttribute('data-echo').split('>').includes(id('b'));
    const dimOk = after.every(e => e.classList.contains('dim') === !rel(e)), someDim = after.some(e => e.classList.contains('dim'));
    setSel(new Set());
    const clear = els().every(e => !e.classList.contains('dim'));
    return { n: before.length, same, dimOk, clear, capped: !!(BTN.echo && BTN.echo.classList.contains('capped')), someDim };
  });
  ok(s1.n >= 3 && s1.same, 'после выбора блока те же самые элементы «эхо» (' + s1.n + ' шт.), не пересозданные', s1);
  ok(s1.dimOk && s1.someDim && s1.clear, 'связи не выбранных блоков приглушены, без выбора приглушения нет', s1);
  ok(!s1.capped, 'на обычной карте рамки у кнопки нет', s1);

  console.log('— плотная карта: стрелки только у выбранных блоков');
  const dense = (() => { const o = ['default gate = 0']; for (let i = 0; i < 40; i++) o.push('label s' + i + ':', '    $ gate = ' + i, '    return'); for (let i = 0; i < 15; i++) o.push('label u' + i + ':', '    if gate:', '        pass', '    return'); return o.join('\n'); })();
  await load(dense);
  const d1 = await ev(() => {
    const id = t => P.nodes.find(n => n.title.toLowerCase() === t).id;
    const cnt = () => document.querySelectorAll('#echoes .echo').length;
    const o = { total: flagAnalysis().links.length, none: cnt(), capped: !!(BTN.echo && BTN.echo.classList.contains('capped')), tip: BTN.echo && BTN.echo.getAttribute('data-tip') };
    setSel(new Set([id('s3')])); o.s3 = cnt(); o.tipSel = BTN.echo.getAttribute('data-tip');
    setSel(new Set([id('u2')])); o.u2 = cnt();
    setSel(new Set([id('s3'), id('s4')])); o.two = cnt();
    setSel(new Set()); o.back = cnt();
    S.echo = false; renderEchoes(); o.off = cnt(); S.echo = true; renderEchoes();
    return o;
  });
  ok(d1.total === 600 && d1.none === 0 && d1.capped, 'карта с 600 стрелками «эхо»: без выбора их нет, у кнопки рамка', d1);
  ok(d1.s3 === 15 && d1.u2 === 40 && d1.two === 30 && d1.back === 0 && d1.off === 0, 'выбран блок: рисуются только его связи (15, 40, 30), после снятия выбора снова нет; выключатель «эхо» работает', d1);
  ok(/600/.test(d1.tip) && /15/.test(d1.tipSel), 'подсказка кнопки называет, сколько показано и сколько всего', d1);
  await load(small);
  const d2 = await ev(() => ({ capped: !!BTN.echo.classList.contains('capped'), tip: BTN.echo.getAttribute('data-tip'), tipRu: t('tb.echo'), n: document.querySelectorAll('#echoes .echo').length }));
  ok(!d2.capped && d2.n > 0 && d2.tip === d2.tipRu, 'на обычной карте рамка и подсказка возвращаются к прежним', d2);

  console.log('— переходы из текста: то же правило');
  const jmp = (() => { const o = []; const N = 30; for (let i = 0; i < N; i++) { o.push('label j' + i + ':'); for (let k = 1; k <= 20; k++) o.push('    jump j' + ((i + k) % N)); } return o.join('\n'); })();
  await load(jmp);
  const j1 = await ev(() => {
    const id = t => P.nodes.find(n => n.title.toLowerCase() === t).id;
    const links = jumpAnalysis().links, cnt = () => document.querySelectorAll('#jumps .jlink').length;
    const o = { total: links.length, none: cnt(), capped: !!(BTN.jumps && BTN.jumps.classList.contains('capped')), tip: BTN.jumps && BTN.jumps.getAttribute('data-tip') };
    const sel = id('j0'); setSel(new Set([sel])); o.sel = cnt(); o.expect = links.filter(l => l.from === sel || l.to === sel).length;
    setSel(new Set()); o.back = cnt();
    return o;
  });
  ok(j1.total === 600 && j1.none === 0 && j1.capped, '600 переходов из текста: без выбора их нет, у кнопки рамка', j1);
  ok(j1.sel === j1.expect && j1.sel >= 20 && j1.back === 0 && /600/.test(j1.tip || ''), 'выбран блок: рисуются только его переходы; подсказка называет число', j1);
  await load(L('label a:', '    jump b', 'label b:', '    jump a'));
  const j2 = await ev(() => {
    const cnt = () => document.querySelectorAll('#jumps .jlink').length, els = [...document.querySelectorAll('#jumps .jlink')];
    setSel(new Set([P.nodes[0].id]));
    const same = [...document.querySelectorAll('#jumps .jlink')].every((e, i) => e === els[i]);
    return { n: els.length, same, capped: BTN.jumps.classList.contains('capped') };
  });
  ok(j2.n === 2 && j2.same && !j2.capped, 'на обычной карте стрелки при выборе остаются теми же элементами', j2);

  console.log('— «Проверка сюжета» порциями');
  const sc = await ev(async () => {
    const orig = window.anChecks, rows = [];
    window.anChecks = () => { const a = []; for (let i = 0; i < 350; i++) a.push({ code: 'unreach', sev: 'warn', key: 'k' + i, text: 'Блок №' + i, nodeId: null, fileId: null }); return a; };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      openStoryChecks(); await wait(300);
      const grp = () => document.querySelector('.sc-m .sc-g'), n = () => document.querySelectorAll('.sc-m .sc-g .sc-r').length;
      const btn = () => document.querySelector('.sc-m .sc-more');
      rows.push({ n: n(), btn: btn() && btn().textContent });
      btn().click(); await wait(50); rows.push({ n: n(), btn: btn() && btn().textContent });
      btn().click(); await wait(50); rows.push({ n: n(), btn: btn() ? btn().textContent : null });
      rows.push({ count: grp().querySelector('.sc-gc').textContent });
      document.querySelector('.sc-m .m-x, .sc-m .btn.close, .sc-m [data-close]') && 0;
    } finally { window.anChecks = orig; MODALS.slice().forEach(m => m.close && m.close()); }
    return rows;
  });
  ok(sc[0].n === 100 && /200/.test(sc[0].btn) && /250/.test(sc[0].btn), 'сначала 100 строк группы и кнопка «Показать ещё 200 (осталось 250)»', sc);
  ok(sc[1].n === 300 && /50/.test(sc[1].btn), 'после нажатия 300 строк и кнопка с остатком 50', sc);
  ok(sc[2].n === 350 && sc[2].btn === null && sc[3].count === '350', 'после второго нажатия все 350 строк, кнопки нет, число в заголовке группы верное', sc);

  console.log('— сборка без проверок скрипта там, где отчёт не нужен');
  await load(L('define e = Character("Эйлин")', 'label start:', '    e "Он сказал "привет" и ушёл."', '    return'));
  const ck = await ev(() => {
    const R1 = compileProject({ mode: 'split', includeDocs: false, includeSource: false, includeUnreachable: true }, new Map());
    const R2 = compileProject({ mode: 'split', includeDocs: false, includeSource: false, includeUnreachable: true, skipChecks: true }, new Map());
    const txt = R => R.files.map(f => f.path + '\n' + f.text).join('\n----\n');
    return { with: R1.items.length, without: R2.items.length, same: txt(R1) === txt(R2), lint: R1.items.some(i => /кавыч|quote/i.test(i.msg)), lint2: R2.items.some(i => /кавыч|quote/i.test(i.msg)), nfiles: R1.files.length };
  });
  ok(ck.lint && !ck.lint2 && ck.without < ck.with, 'с skipChecks замечаний мини-проверки нет, без него есть', ck);
  ok(ck.same && ck.nfiles > 3, 'сами файлы игры при этом те же, до символа', ck);
  const callers = await ev(async () => {
    const seen = []; const orig = window.compileProject;
    window.compileProject = function (over, blobs) { seen.push({ who: new Error().stack.split('\n')[2].trim().slice(0, 60), skip: !!(over && over.skipChecks) }); return orig.apply(this, arguments); };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    try {
      openPlayer(); await wait(1500); const pl = seen.slice(); if (typeof PLAY !== 'undefined' && PLAY && PLAY.m) PLAY.m.close();
      seen.length = 0; openBuild(); await wait(1500); const bd = seen.slice(); MODALS.slice().forEach(m => m.close && m.close());
      return { pl, bd };
    } finally { window.compileProject = orig; }
  });
  ok(callers.pl.length >= 1 && callers.pl.every(x => x.skip), 'окно «Играть» собирает игру без проверок скрипта', callers);
  ok(callers.bd.length >= 1 && callers.bd.every(x => !x.skip), 'окно «Сборка» проверяет скрипт как раньше', callers);

  console.log('— простой режим интерфейса: пояснение в меню «Ещё» и разовое сообщение');
  const sm = await ev(async () => {
    uiCfg().mode = 'simple'; buildChrome();
    window.confirm = () => true;
    const said = []; const orig = window.toast; window.toast = (m, ms) => { said.push(String(m)); };
    try {
      const o = ['default gate = 0']; for (let i = 0; i < 40; i++) o.push('label s' + i + ':', '    $ gate = ' + i, '    return'); for (let i = 0; i < 15; i++) o.push('label u' + i + ':', '    if gate:', '        pass', '    return');
      setProject(emptyProject()); rpiApply(rpiBuild([{ name: 'game/script.rpy', text: o.join('\n') }], { arrows: false }), { layout: true }); reindex(); renderAll();
      const first = said.filter(m => /600/.test(m)).length;
      renderEchoes(); renderEchoes(); setSel([P.nodes[1].id]); setSel([]);
      const again = said.filter(m => /600/.test(m)).length;
      return { first, again, btn: BTN.echo === null, label: echoMenuLabel(), msg: said.find(m => /600/.test(m)) || '' };
    } finally { window.toast = orig; uiCfg().mode = 'pro'; buildChrome(); }
  });
  ok(sm.first === 1 && sm.again === 1 && /600/.test(sm.msg), 'на плотной карте сообщение появляется один раз и называет число стрелок', sm);
  ok(sm.btn && /0.*600/.test(sm.label), 'в простом режиме кнопки слоя нет, зато пункт меню «Ещё» говорит, сколько показано', sm);

  console.log('— справка и журнал');
  const hp = await ev(() => ({ ru: document.documentElement.innerHTML.includes('Стрелки на большой карте (1.7.76)'), en: document.documentElement.innerHTML.includes('Arrows on a big map (1.7.76)'), cl: (CHANGELOG.find(x => x.v === '1.7.76') || {}).fix?.length }));
  ok(hp.ru && hp.en, 'в справке есть пояснение про 1.7.76 (русский и английский)', hp);
  ok(hp.cl === 5, 'в журнале изменений версия 1.7.76 с пятью пунктами', hp);

  done(errors);
})();
