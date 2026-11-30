'use strict';
/* Проверка «Практики» в обучении (1.7.36): шаги не пропускаются молча, счётчик идёт по порядку, «Назад» ведёт на предыдущий шаг, ожидание короткое.
   Запуск: python3 build.py && node tests/wk1.js
   Раньше шаг, у которого не нашлась часть окна (например, у проекта без ресурсов нет выбора блока в «Сводке ресурсов»), молча пропускался после ожидания 1,6 с:
   человек попадал сразу на шаг 3, а «Назад» вёл на шаг 1. */
const { launch, ok, done } = require('./lib.js');

(async () => {
  const { page: p, errors, close } = await launch();
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const clean = () => ev(() => { try { tourStop('restart'); } catch (e) { } closePopover(); MODALS.slice().forEach(m => { try { m.close(); } catch (e) { } }); document.querySelectorAll('.backdrop,.tour-card,.tour-dim,.tour-block').forEach(b => b.remove()); MODALS.length = 0; });
  await ev(() => {
    window.__log = [];
    const _show = window.tourShow, _paint = window.tourPaint;
    window.tourShow = function (i, dir) { window.__log.push('s' + i); return _show.apply(this, arguments); };
    window.tourPaint = function (i) { window.__log.push('p' + i); return _paint.apply(this, arguments); };
  });
  const painted = async (ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 6000)) { const s = await ev(() => ({ act: tourActive(), last: window.__log[window.__log.length - 1] || '' })); if (!s.act) return false; if (/^p/.test(s.last)) return true; await p.waitForTimeout(40); } return false; };
  const snap = () => ev(() => { const c = document.querySelector('.tour-card'), d = document.querySelector('.tour-dim'); return { n: +(((c && c.querySelector('.tour-count') || {}).textContent || '').match(/\d+/) || [0])[0], hl: !!(d && !d.hidden), gone: !!(c && c.querySelector('.tour-gone')), task: !!(c && c.querySelector('.tour-task')), h: c && c.querySelector('.tour-h').textContent, goneTxt: c && (c.querySelector('.tour-gone') || {}).textContent }; });
  const click = id => ev(id => { const b = document.getElementById(id); if (!b) return false; b.click(); return true; }, id);
  const emptyProject = () => ev(() => { P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = []; reindex(); commit(true); });
  const richProject = () => ev(() => {
    P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = [];
    createChar('Ева', 'eva'); createChar('Макс', 'mx'); let prev = null;
    for (let i = 0; i < 20; i++) { const n = addNode('chapter', (i % 10) * 260, Math.floor(i / 10) * 200); n.title = 'Глава ' + (i + 1); n.files[0].script = 'scene bg room' + (i % 5) + '\nshow eva happy\nplay music "calm.ogg"\neva "Привет ' + i + '."\nmx "Ответ."\nmenu:\n    "Да":\n        jump x' + i + '\n    "Нет":\n        pass\nlabel x' + i + ':\n    "Конец."'; if (prev) addEdge(prev.id, n.id); prev = n; }
    P.startId = P.nodes[0].id; reindex(); commit(true);
  });

  console.log('— подключение');
  const wire = await ev(() => ({
    keys: ['tour.gone', 'tw.gone.win', ...Object.keys(D).filter(k => /^tw\.[a-z0-9]+\.gone$/.test(k))].every(k => D[k] && D[k][0] && D[k][1] && !/[А-Яа-яЁё]/.test(D[k][1])),
    gk: Object.keys(D).filter(k => /^tw\.[a-z0-9]+\.gone$/.test(k)).length,
    soft: /soft:\s*true/.test(String(tlWalkRun)),
    lessons: TOUR_LESSONS.length, walks: TOUR_LESSONS.filter(l => tlWalkOf(l)).length,
  }));
  ok(wire.keys && wire.gk >= 5, 'тексты пояснения есть на двух языках, в английском нет русских букв (особые пояснения: ' + wire.gk + ')', wire);
  ok(wire.soft, 'практика запускается в «мягком» режиме (шаги не пропускаются)');
  ok(wire.lessons > 50 && wire.walks === wire.lessons, 'у каждого урока есть практика', [wire.lessons, wire.walks]);

  console.log('— «Сводка ресурсов» в проекте без ресурсов (случай из жалобы)');
  await emptyProject(); await clean();
  const t0 = Date.now();
  await ev(() => { window.__log.length = 0; tlWalkRun(TOUR_LESSONS.find(x => x.id === 'resources')); });
  ok(await painted(), 'практика открылась');
  const s1 = await snap(), tFirst = Date.now() - t0;
  ok(s1.n === 1, 'начинается с шага 1, а не с шага 3', s1);
  ok(tFirst < 2500, 'первый шаг показан быстро: ' + tFirst + ' мс', tFirst);
  await ev(() => { window.__log.length = 0; }); await click('tour-next'); ok(await painted(), 'шаг 2 нарисован');
  const s2 = await snap();
  ok(s2.n === 2 && /Где смотреть/.test(s2.h) && s2.gone && !s2.task && /ни одного ресурса/.test(s2.goneTxt || ''), 'шаг 2 «Где смотреть» на месте, с пояснением, что ресурсов в проекте пока нет, и без невыполнимого задания', s2);
  await ev(() => { window.__log.length = 0; }); await click('tour-next'); ok(await painted(), 'шаг 3 нарисован');
  const s3 = await snap(); ok(s3.n === 3 && /Список ресурсов/.test(s3.h), 'шаг 3 «Список ресурсов»', s3);
  await ev(() => { window.__log.length = 0; }); await click('tour-back'); ok(await painted(), 'после «Назад» шаг нарисован');
  const sb = await snap(); ok(sb.n === 2, '«Назад» ведёт на шаг 2, а не на шаг 1', sb);
  await ev(() => { window.__log.length = 0; }); await click('tour-back'); await painted();
  const sb1 = await snap(); ok(sb1.n === 1, 'ещё «Назад»: шаг 1', sb1);
  const skipped = await ev(() => window.__log.join(' '));
  ok(!/s\d+ s\d+ /.test(skipped), 'в журнале нет пропущенных шагов', skipped);
  await clean();

  console.log('— то же в проекте с ресурсами: подсветка и задание работают');
  await richProject(); await clean();
  await ev(() => { window.__log.length = 0; tlWalkRun(TOUR_LESSONS.find(x => x.id === 'resources')); });
  ok(await painted(), 'практика открылась'); await click('tour-next'); await painted();
  const r2 = await snap();
  ok(r2.n === 2 && r2.hl && r2.task && !r2.gone, 'шаг 2: выбор блока подсвечен, задание на месте, пояснения «нет данных» нет', r2);
  await clean();

  console.log('— позднее появление части окна: подсветка догоняет');
  await ev(() => {
    window.__late = null;
    const mk = () => { const d = document.createElement('div'); d.id = 'wk-late'; d.style.cssText = 'position:fixed;left:200px;top:200px;width:200px;height:60px;background:#468'; document.body.append(d); };
    tourStart([{ target: null, h: 'Первый', p: 'Раз' }, { target: '#wk-late', late: true, h: 'Второй', p: 'Два', setup: () => { setTimeout(mk, 1100); } }, { target: null, h: 'Третий', p: 'Три' }], { soft: true });
  });
  await painted(); await click('tour-next'); await p.waitForTimeout(700);
  const l1 = await snap(); ok(l1.n === 2 && l1.gone && !l1.hl, 'пока части нет: шаг показан с пояснением, без подсветки', l1);
  await p.waitForTimeout(1200);
  const l2 = await snap(); ok(l2.n === 2 && l2.hl && !l2.gone, 'когда часть появилась: подсветка и пояснение убраны', l2);
  await ev(() => { const d = document.getElementById('wk-late'); if (d) d.remove(); }); await clean();

  console.log('— общий тур по-прежнему пропускает шаги без цели');
  await ev(() => { tourStart([{ target: null, h: 'А', p: 'а' }, { target: '#нет-такого', late: true, h: 'Б', p: 'б' }, { target: null, h: 'В', p: 'в' }]); window.__log.length = 0; });
  await painted(); await ev(() => { window.__log.length = 0; }); await click('tour-next');
  await p.waitForTimeout(2200);
  const g = await snap(); ok(g.n === 3 && g.h === 'В', 'без «мягкого» режима шаг без цели пропускается (как было)', g);
  await clean();

  console.log('— все практики: по порядку, быстро, «Назад» по одному шагу');
  for (const [kind, setup] of [['пустой проект', emptyProject], ['проект с ресурсами', richProject]]) {
    await setup();
    const ids = await ev(() => TOUR_LESSONS.filter(l => tlWalkOf(l)).map(l => l.id));
    const bad = []; let slowest = 0, goneN = 0, total = 0;
    for (const id of ids) {
      await clean(); await p.waitForTimeout(60);
      const n = await ev(id => { window.__log.length = 0; const l = TOUR_LESSONS.find(x => x.id === id); const n = tlWalkOf(l)().length; tlWalkRun(l); return n; }, id);
      const seq = []; let tClick = Date.now(), maxMs = 0, g2 = 0;
      for (let k = 0; k < n + 2; k++) {
        if (!(await painted(4000))) break;
        const s = await snap(); seq.push(s.n); maxMs = Math.max(maxMs, Date.now() - tClick); if (s.gone) g2++;
        await ev(() => { window.__log.length = 0; }); tClick = Date.now();
        if (!(await click('tour-next'))) break; await p.waitForTimeout(30);
        if (!(await ev(() => tourActive()))) break;
      }
      slowest = Math.max(slowest, maxMs); goneN += g2; total += n;
      const expect = Array.from({ length: n }, (_, i) => i + 1).join(',');
      // назад: до последнего шага, затем по одному
      await clean(); await p.waitForTimeout(60);
      await ev(id => { window.__log.length = 0; tlWalkRun(TOUR_LESSONS.find(x => x.id === id)); }, id);
      const back = [];
      for (let k = 0; k < n - 1; k++) { if (!(await painted(4000))) break; await ev(() => { window.__log.length = 0; }); if (!(await click('tour-next'))) break; await p.waitForTimeout(30); }
      for (let k = 0; k < n; k++) { if (!(await painted(4000))) break; const s = await snap(); back.push(s.n); await ev(() => { window.__log.length = 0; }); if (!(await click('tour-back'))) break; await p.waitForTimeout(30); }
      const expBack = Array.from({ length: n }, (_, i) => n - i).join(',');
      if (seq.join(',') !== expect) bad.push(id + ' вперёд ' + seq.join(','));
      else if (back.join(',') !== expBack) bad.push(id + ' назад ' + back.join(','));
      else if (maxMs > 1200) bad.push(id + ' медленно ' + maxMs + ' мс');
    }
    ok(!bad.length, kind + ': ' + ids.length + ' практик, ' + total + ' шагов, без пропусков и скачков, самый долгий шаг ' + slowest + ' мс, шагов с пояснением «нет данных» ' + goneN, bad);
    await clean();
  }

  console.log('— сборка на пустом проекте не падает (нашлось при обходе)');
  await emptyProject();
  const cp = await ev(() => { try { const R = compileProject({ mode: 'split', includeDocs: false }, new Map()); return { ok: true, err: R.items.filter(i => i.level === 'error').length, blocks: R.stats.blocks, files: R.files.length }; } catch (e) { return { ok: false, e: String(e.message) }; } });
  ok(cp.ok && cp.err === 1 && cp.blocks === 0 && cp.files === 0, 'compileProject на пустом проекте возвращает одну ошибку «проект пуст», без падения', cp);
  await ev(() => { const it = TOOL_ITEMS.find(x => x.id === 'renpy'); if (it) it.run(); }); await p.waitForTimeout(600);
  ok(await ev(() => !!document.querySelector('.build-m')), 'окно «Сборка» открывается на пустом проекте');
  await clean();

  done(errors);
})().catch(e => { console.error(e); process.exit(1); });
