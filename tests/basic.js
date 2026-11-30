'use strict';
/* Базовые проверки сборки (1.7.28): страница открывается, каждому пункту «Инструментов» есть урок и слова для поиска,
   у версии есть запись в «Что нового». Запуск: python3 build.py && node tests/basic.js */
const { launch, ok, done } = require('./lib.js');
(async () => {
  const L = await launch(), p = L.page;
  const ev = (fn, arg) => p.evaluate(fn, arg);
  console.log('— запуск');
  ok(await ev(() => P && P.nodes.length > 0 && Array.isArray(P.bible)), 'страница открылась, проект загружен');
  console.log('— пункты «Инструментов»');
  const tools = await ev(() => {
    const ids = TOOL_ITEMS.map(x => x.id);
    return {
      n: ids.length, dup: ids.filter((x, i) => ids.indexOf(x) !== i),
      noLesson: ids.filter(id => !TOUR_LESSONS.some(l => l.tool === id || l.id === id)),
      noLabel: TOOL_ITEMS.filter(x => !x.key || !D[x.key]).map(x => x.id),
      noKw: TOOL_ITEMS.filter(x => !(x.kw && String(x.kw).trim()) && !PAL_INTENT[x.id]).map(x => x.id),
    };
  });
  ok(tools.n > 30 && !tools.dup.length, 'пункты не повторяются', tools.dup);
  ok(!tools.noLabel.length, 'у каждого пункта есть название', tools.noLabel);
  ok(!tools.noKw.length, 'у каждого пункта есть слова для поиска', tools.noKw);
  ok(!tools.noLesson.length, 'у каждого пункта есть урок', tools.noLesson);
  console.log('— тексты');
  const txt = await ev(() => ({ empty: Object.keys(D).filter(k => Array.isArray(D[k]) && (!String(D[k][0]).trim() || !String(D[k][1]).trim())).slice(0, 8) }));
  ok(!txt.empty.length, 'нет пустых строк перевода', txt.empty);
  console.log('— «Что нового»');
  const wn = await ev(() => ({ cur: APP_VERSION, first: CHANGELOG[0] && CHANGELOG[0].v, n: CHANGELOG.length }));
  ok(wn.n > 0 && wn.first === wn.cur, 'у текущей версии есть запись в «Что нового»', wn);
  console.log('— окна без ошибок');
  for (const id of ['bible', 'snippets', 'stats', 'checks']) {
    const r = await ev(async id => { try { const it = TOOL_ITEMS.find(x => x.id === id); if (!it) return 'нет пункта'; await it.run(); await new Promise(r => setTimeout(r, 250)); const n = document.querySelectorAll('.backdrop .modal').length; MODALS.slice().forEach(m => m.close()); return n; } catch (e) { return String(e); } }, id);
    ok(typeof r === 'number' && r >= 1, 'открывается «' + id + '»', r);
    await p.waitForTimeout(200);
  }
  done(L.errors);
})().catch(e => { console.error(e); process.exit(2); });
