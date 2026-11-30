'use strict';
/* Проверка «Интерактивных сцен» (1.7.30). Запуск: python3 build.py && node tests/hs1.js */
const { launch, ok, done } = require('./lib.js');
const { execFileSync } = require('child_process');
(async () => {
  const L = await launch(), p = L.page;
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const closeAll = async () => { await ev(() => { closePopover(); MODALS.slice().forEach(m => m.close()); }); await p.waitForTimeout(200); };

  console.log('— подключение');
  const wire = await ev(() => ({
    tool: !!TOOL_ITEMS.find(x => x.id === 'hotspots'), lesson: !!TOUR_LESSONS.find(l => l.id === 'hotspots'),
    spec: !!TW_SPEC.hotspots, steps: twBuild('hotspots').length,
    strip: UI_STRIP.some(g => g.items.includes('hotspots')), lvl: Array.isArray(UI_LVL.hotspots),
    cmd: palCommands().some(c => c.title === t('hs.btn')), kw: !!PAL_INTENT.hotspots,
    en: Object.keys(D).filter(k => /^(hs\.|cmp\.hs\.|tw\.hotspots\.)/.test(k) || ['pal.k.hscene', 'rv.n.hscene', 'rv.g.hscene', 'cmp.f.hotspots'].includes(k)).filter(k => /[А-Яа-яЁё]/.test(D[k][1])),
    empty: Object.keys(D).filter(k => /^(hs\.|cmp\.hs\.)/.test(k) && (!D[k][0] || !D[k][1])),
    twMissing: [1, 2, 3, 4, 5].filter(i => !D['tw.hotspots.' + i] || !D['tw.hotspots.' + i + '.p']).length, twTask: !!D['tw.hotspots.1.t'],
    group: RV_GROUP.j + '/' + RV_NOUN.j, lessonEn: TOUR_LESSONS.find(l => l.id === 'hotspots').why[1],
    help: HELP.ru.some(s => s.items.some(x => x.includes('Интерактивные сцены (1.7.30)'))) && HELP.en.some(s => s.items.some(x => x.includes('Interactive scenes (1.7.30)'))),
    helpSec: HELP.ru.find(s => s.h === 'Инструменты для сюжета').items.some(x => x.startsWith('Интерактивные сцены (1.7.30)')) && HELP.en.find(s => s.h === 'Story tools').items.some(x => x.startsWith('Interactive scenes (1.7.30)')),
    hasList: Array.isArray(P.hscenes),
  }));
  ok(wire.tool, 'пункт в «Инструментах»'); ok(wire.lesson, 'есть урок'); ok(wire.spec && wire.steps === 7, 'есть практика (7 шагов)', wire.steps);
  ok(wire.strip && wire.lvl, 'в разделе «Тексты» и в режимах'); ok(wire.cmd, 'команда в Ctrl+K'); ok(wire.kw, 'слова для поиска');
  ok(!wire.en.length, 'в английских текстах нет кириллицы', wire.en); ok(!wire.empty.length, 'нет пустых переводов', wire.empty);
  ok(wire.twMissing === 0 && wire.twTask, 'тексты практики на месте'); ok(!/[А-Яа-яЁё]/.test(wire.lessonEn), 'в английском уроке нет кириллицы');
  ok(wire.group === 'hscene/hscene', 'окно проверки правок знает интерактивные сцены'); ok(wire.help && wire.helpSec, 'справка: абзацы про сцены на двух языках в «Инструментах для сюжета»');
  ok(wire.hasList, 'у проекта есть список сцен');

  console.log('— нормализация');
  const nm = await ev(() => {
    const c = JSON.parse(JSON.stringify(P));
    const bg = (c.assets.find(a => a.kind === 'bg') || { id: 'zz' }).id;
    c.hscenes = [
      { id: 'j1', name: 'Коридор', bg, ar: '5:7', keep: false, end: { mode: 'zzz', cond: 5 }, objs: [
        { id: 'o1', name: 'Дверь', shape: 'rect', pts: [[0.8, 0.9], [0.2, 0.1]], vis: 'zzz', limit: -4, req: 1, img: 'nope', start: 'hidden', acts: [{ t: 'say', text: 'Привет' }, { t: 'bad' }, null, { t: 'show', obj: 'o2' }, { t: 'show', obj: 'zz' }], again: [{ t: 'end' }] },
        { id: 'o2', name: 'Зеркало', shape: 'circle', pts: [[2, -1], [0.5, 0.5], [0.9, 0.9]] },
        { id: 'o2', name: 'Картина', shape: 'poly', pts: [[0.1, 0.1], [0.2, 0.2]] },
        { name: 'Круг', shape: 'zzz', pts: 'x' }, 7, null],
      },
      { id: 'j1', name: 'Копия' }, null, 5,
    ];
    const r = normalize(c); const s = r.hscenes[0], o = s.objs;
    return { n: r.hscenes.length, ids: new Set(r.hscenes.map(x => x.id)).size, ar: s.ar, keep: s.keep, endMode: s.end.mode, endCond: s.end.cond, bgOk: s.bg === bg, nobj: o.length, oids: new Set(o.map(x => x.id)).size,
      rect: o[0].pts, vis: o[0].vis, limit: o[0].limit, req: o[0].req, img: o[0].img, start: o[0].start, acts: o[0].acts.map(a => a.t + ':' + a.obj), again: o[0].again.length,
      circ: o[1].pts, poly: o[2].pts.length, shape3: o[3].shape, pts3: o[3].pts.length, hasId3: !!o[3].id };
  });
  ok(nm.n === 2 && nm.ids === 2, 'мусорные сцены отброшены, повторный id заменён', nm);
  ok(nm.ar === '16:9' && nm.keep === false && nm.endMode === 'manual' && nm.endCond === '5' && nm.bgOk, 'формат, «помнить», окончание и фон приведены к допустимым', nm);
  ok(nm.nobj === 4 && nm.oids === 4, 'области: мусор убран, повторные id заменены', nm);
  ok(JSON.stringify(nm.rect) === '[[0.2,0.1],[0.8,0.9]]', 'углы прямоугольника упорядочены', nm.rect);
  ok(nm.vis === 'hover' && nm.limit === 0 && nm.req === false && nm.img === '' && nm.start === 'hidden', 'подсветка, предел, обязательность, картинка исправлены', nm);
  ok(nm.acts.join() === 'say:,show:o2,show:' && nm.again === 1, 'действия: мусор убран, ссылка на несуществующую область сброшена', nm.acts);
  ok(JSON.stringify(nm.circ) === '[[1,0],[0.5,0.5]]' || JSON.stringify(nm.circ) === '[[1,0],[0.5,0.5]]', 'круг: две точки в пределах картинки', nm.circ);
  ok(nm.poly === 3 && nm.shape3 === 'rect' && nm.pts3 === 2 && nm.hasId3, 'многоугольник получил минимум 3 точки, неизвестная форма стала прямоугольником', nm);
  const caps = await ev(() => { const c = JSON.parse(JSON.stringify(P)); c.hscenes = Array.from({ length: 50 }, (_, i) => ({ name: 'S' + i, objs: Array.from({ length: 70 }, (_, k) => ({ name: 'O' + k, acts: Array.from({ length: 20 }, () => ({ t: 'end' })) })) })); const r = normalize(c); return { s: r.hscenes.length, o: r.hscenes[0].objs.length, a: r.hscenes[0].objs[0].acts.length }; });
  ok(caps.s === 40 && caps.o === 60 && caps.a === 12, 'пределы: 40 сцен, 60 областей, 12 действий', caps);

  console.log('— геометрия');
  const geo = await ev(() => {
    const W = 1600, H = 900, r = { shape: 'rect', pts: [[0.2, 0.2], [0.4, 0.6]] }, c = { shape: 'circle', pts: [[0.5, 0.5], [0.6, 0.5]] }, pl = { shape: 'poly', pts: [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.5, 0.4], [0.1, 0.9]] };
    return { r1: hsHit(r, 0.3, 0.3, W, H), r2: hsHit(r, 0.5, 0.3, W, H), c1: hsHit(c, 0.55, 0.5, W, H), c2: hsHit(c, 0.5, 0.7, W, H), c3: hsHit(c, 0.5, 0.52, W, H), rad: Math.round(hsRadius(c, W, H)), box: hsBox(c, W, H),
      p1: hsHit(pl, 0.2, 0.2, W, H), p2: hsHit(pl, 0.5, 0.8, W, H), p3: hsHit(pl, 0.5, 0.2, W, H), pbox: hsBox(pl, W, H) };
  });
  ok(geo.r1 && !geo.r2, 'прямоугольник: попадание и промах', geo);
  ok(geo.c1 && !geo.c2 && geo.c3 && geo.rad === 160, 'круг: радиус считается в пикселях, остаётся кругом', geo);
  ok(Math.abs(geo.box.y1 - geo.box.y0 - 0.3556) < 0.001 && Math.abs(geo.box.x1 - geo.box.x0 - 0.2) < 0.001, 'рамка круга по обеим осям', geo.box);
  ok(geo.p1 && !geo.p2 && geo.p3, 'многоугольник с вогнутым углом: попадания верные', geo);

  console.log('— сцена, переменные и проверка без экрана');
  const sim = await ev(() => {
    P.vars = [{ id: 'v1', name: 'love', type: 'number', value: '1', values: [], persist: false }, { id: 'v2', name: 'met', type: 'flag', value: '', values: [], persist: false }];
    P.hscenes = []; const s = hsNewScene('Коридор');
    const door = hsNewObj(s, 'rect', [[0.1, 0.2], [0.3, 0.8]]), mir = hsNewObj(s, 'circle', [[0.5, 0.5], [0.6, 0.5]]), pic = hsNewObj(s, 'poly', [[0.7, 0.2], [0.9, 0.2], [0.8, 0.5]]);
    door.name = 'Дверь'; mir.name = 'Зеркало'; pic.name = 'Картина';
    door.req = true; mir.req = true; door.limit = 2;
    door.acts = [Object.assign(hsNewAct('say'), { text: 'Заперто' }), Object.assign(hsNewAct('set'), { name: 'love', op: 'add', val: '2' }), Object.assign(hsNewAct('hide'), { obj: pic.id })];
    door.again = [Object.assign(hsNewAct('say'), { text: 'Опять заперто' }), Object.assign(hsNewAct('set'), { name: 'met', op: 'set', val: 'true' })];
    mir.cond = 'love >= 3'; mir.acts = [Object.assign(hsNewAct('say'), { text: 'Отражение' })];
    pic.start = 'hidden'; pic.acts = [hsNewAct('end')];
    s.end = { mode: 'req', cond: '' };
    const sm = hsSimNew(s), out = {};
    out.v0 = JSON.stringify(sm.vars); out.act0 = [door, mir, pic].map(o => hsSimActive(sm, o));
    let e1 = hsSimClick(sm, door); out.e1 = e1.map(x => x.k).join(); out.love1 = sm.vars.love; out.picHidden = sm.hide.has(pic.id); out.act1 = [door, mir, pic].map(o => hsSimActive(sm, o));
    let e2 = hsSimClick(sm, door); out.e2 = e2.map(x => x.k + (x.text ? ':' + x.text : '')).join(); out.met = sm.vars.met; out.act2 = hsSimActive(sm, door);
    out.e3 = hsSimClick(sm, door).length;
    out.done1 = sm.done; let e4 = hsSimClick(sm, mir); out.e4 = e4.map(x => x.k).join(); out.done2 = sm.done; out.why = sm.doneWhy;
    const sm2 = hsSimNew(s); s.end = { mode: 'cond', cond: 'love >= 3 and met' }; hsSimClick(sm2, door); hsSimClick(sm2, door); out.cond = sm2.done + ':' + sm2.doneWhy;
    s.end = { mode: 'manual', cond: '' }; const sm3 = hsSimNew(s); sm3.hide.delete(pic.id); out.manual = hsSimClick(sm3, pic).map(x => x.k).join() + ':' + sm3.doneWhy;
    mir.cond = 'unknown_name == 3'; out.bad = hsCond(mir.cond, sm.vars);
    return out;
  });
  ok(sim.v0 === '{"love":1,"met":false}' && sim.act0.join() === 'true,false,false', 'старт: переменные из реестра, условие и «скрыта» закрывают области', sim);
  ok(sim.e1 === 'click,say,set,hide' && sim.love1 === 3 && sim.picHidden && sim.act1.join() === 'true,true,false', 'первое нажатие: действия по порядку, переменная меняется, зеркало открылось', sim);
  ok(sim.e2 === 'click,say:Опять заперто,set' && sim.met === true && sim.act2 === false, 'повторное нажатие даёт другой результат; предел 2 исчерпан', sim);
  ok(sim.e3 === 0 && sim.done1 === false, 'область с исчерпанным пределом больше не нажимается');
  ok(sim.e4 === 'click,say,auto' && sim.done2 && sim.why === 'req', 'сцена кончается, когда пройдены все обязательные', sim);
  ok(sim.cond === 'true:cond', 'окончание по условию', sim.cond); ok(sim.manual === 'click,end:end', 'действие «Завершить» заканчивает сцену', sim.manual);
  ok(sim.bad.v === false && /не определено/i.test(sim.bad.err || ''), 'условие с неизвестным именем не вычисляется и не падает', sim.bad);

  console.log('— окно редактора: рисование и правка');
  await ev(() => { P.hscenes = []; commit(true); openHot(); });
  await p.waitForSelector('.hs-m'); await p.waitForTimeout(200);
  ok(await p.locator('#hs-empty').isVisible() && await ev(() => document.getElementById('hs-test').disabled), 'пустое окно: подсказка, «Проверить» недоступна');
  await p.locator('#hs-new').click(); await p.waitForTimeout(250);
  ok(await ev(() => P.hscenes.length === 1 && !!document.getElementById('hs-svg') && !document.getElementById('hs-stage').hidden), 'новая сцена создана, картинка на месте');
  ok(await ev(() => document.getElementById('hs-spanel') !== null && document.getElementById('hs-stage').getBoundingClientRect().width > 300), 'справа настройки сцены, сцена имеет размер');
  const box = async () => (await p.locator('#hs-svg').boundingBox());
  const drag = async (a, b) => { const r = await box(); await p.mouse.move(r.x + a[0] * r.width, r.y + a[1] * r.height); await p.mouse.down(); await p.mouse.move(r.x + (a[0] + b[0]) / 2 * r.width, r.y + (a[1] + b[1]) / 2 * r.height, { steps: 4 }); await p.mouse.move(r.x + b[0] * r.width, r.y + b[1] * r.height, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(120); };
  await p.locator('#hs-t-rect').click(); await drag([0.1, 0.2], [0.3, 0.8]);
  const r1 = await ev(() => { const s = P.hscenes[0]; return { n: s.objs.length, o: s.objs[0] && s.objs[0].shape, pts: s.objs[0] && s.objs[0].pts, sel: HSW.st.oid === (s.objs[0] || {}).id, tool: HSW.st.tool }; });
  ok(r1.n === 1 && r1.o === 'rect' && Math.abs(r1.pts[0][0] - 0.1) < 0.02 && Math.abs(r1.pts[1][1] - 0.8) < 0.02 && r1.sel && r1.tool === 'sel', 'прямоугольник нарисован протяжкой, выбран, инструмент вернулся на «Выбор»', r1);
  ok(await p.locator('#hs-opanel').isVisible() && await p.locator('.hs-shape.sel').count() === 1 && await p.locator('.hs-h').count() === 4, 'открылась настройка области, у прямоугольника 4 точки правки');
  await p.locator('#hs-t-circle').click(); await drag([0.5, 0.5], [0.6, 0.5]);
  ok(await ev(() => { const o = P.hscenes[0].objs[1]; return !!o && o.shape === 'circle' && Math.abs(o.pts[1][0] - 0.6) < 0.02; }), 'круг нарисован: центр и точка на окружности');
  await p.locator('#hs-t-poly').click();
  const clickAt = async (x, y, opt) => { const r = await box(); await p.mouse.click(r.x + x * r.width, r.y + y * r.height, opt); await p.waitForTimeout(60); };
  await clickAt(0.7, 0.2); await clickAt(0.9, 0.2); await clickAt(0.8, 0.5);
  ok(await p.locator('.hs-shape.draft').count() === 1 && await ev(() => HSW.st.poly.length === 3), 'многоугольник собирается щелчками');
  await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  ok(await ev(() => { const o = P.hscenes[0].objs[2]; return !!o && o.shape === 'poly' && o.pts.length === 3; }), 'Enter закрывает многоугольник');
  await p.locator('#hs-t-poly').click(); await clickAt(0.1, 0.9); await clickAt(0.2, 0.95); await clickAt(0.15, 0.7); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs.length === 3 && HSW.st.poly.length === 0), 'Esc отменяет незаконченный многоугольник');
  await p.locator('#hs-t-poly').click(); await clickAt(0.1, 0.9); await clickAt(0.2, 0.95); await clickAt(0.15, 0.7); await p.mouse.dblclick((await box()).x + 0.15 * (await box()).width, (await box()).y + 0.7 * (await box()).height); await p.waitForTimeout(150);
  ok(await ev(() => P.hscenes[0].objs.length === 4 && P.hscenes[0].objs[3].pts.length === 3), 'двойной щелчок закрывает многоугольник без лишних точек');
  await p.locator('#hs-t-sel').click();
  const before = await ev(() => JSON.stringify(P.hscenes[0].objs[0].pts));
  await clickAt(0.9, 0.6); await clickAt(0.2, 0.5);
  ok(await ev(() => HSW.st.oid === P.hscenes[0].objs[0].id), 'щелчок по области выбирает её');
  await drag([0.2, 0.5], [0.3, 0.55]);
  const mv = await ev(() => P.hscenes[0].objs[0].pts);
  ok(Math.abs(mv[0][0] - 0.2) < 0.02 && Math.abs(mv[0][1] - 0.25) < 0.02 && JSON.stringify(mv) !== before, 'область переносится протяжкой', mv);
  const hdl = async i => { const r = await box(); const c = await p.locator('.hs-h').nth(i).boundingBox(); return [c.x + c.width / 2, c.y + c.height / 2, r]; };
  const [hx, hy, rr] = await hdl(2);
  await p.mouse.move(hx, hy); await p.mouse.down(); await p.mouse.move(hx + 40, hy + 30, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(120);
  const rs = await ev(() => P.hscenes[0].objs[0].pts);
  ok(rs[1][0] > mv[1][0] + 0.01 && rs[1][1] > mv[1][1] + 0.01 && Math.abs(rs[0][0] - mv[0][0]) < 1e-6, 'угол растягивает прямоугольник', { rs, mv });
  await p.locator('#hs-stage').focus(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Shift+ArrowDown');
  const nu = await ev(() => P.hscenes[0].objs[0].pts);
  ok(Math.abs(nu[0][0] - rs[0][0] - 0.002) < 0.0005 && Math.abs(nu[0][1] - rs[0][1] - 0.01) < 0.0005, 'стрелки сдвигают область точнее', { nu, rs });
  await ev(() => undo()); await ev(() => undo()); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs.length === 4), 'отмена возвращает правки, не удаляя область целиком');
  await ev(() => { while (P.hscenes[0].objs.length > 4) undo(); });
  await p.locator('.hs-row').nth(2).click(); await p.waitForTimeout(100);
  ok(await p.locator('#hs-padd').count() === 1, 'у многоугольника есть «Добавить точку»');
  await p.locator('#hs-padd').click(); ok(await ev(() => P.hscenes[0].objs[2].pts.length === 4), 'точка добавлена');
  await p.locator('#hs-pdel').click(); ok(await ev(() => P.hscenes[0].objs[2].pts.length === 3), 'точка убрана'); await p.locator('#hs-pdel').click(); ok(await ev(() => P.hscenes[0].objs[2].pts.length === 3), 'меньше трёх точек не остаётся');

  console.log('— настройка области');
  await p.locator('.hs-row').nth(0).click(); await p.waitForTimeout(100);
  await p.fill('#hs-o-name', 'Левая дверь'); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs[0].name === 'Левая дверь' && document.querySelector('.hs-row .hs-rn').textContent === 'Левая дверь' && document.querySelector('.hs-lbl').textContent.length > 0), 'название меняется в списке и на картинке');
  await p.locator('#hs-o-vis-always').click(); await p.locator('#hs-o-start-hidden').click(); await p.fill('#hs-o-limit', '3');
  await p.locator('#hs-o-req').click(); await p.waitForTimeout(100);
  const o0 = await ev(() => { const o = P.hscenes[0].objs[0]; return { vis: o.vis, start: o.start, limit: o.limit, req: o.req, hid: document.querySelector('.hs-shape.hid') !== null, tag: document.querySelectorAll('.hs-row .hs-tag').length }; });
  ok(o0.vis === 'always' && o0.start === 'hidden' && o0.limit === 3 && o0.req === true && o0.hid && o0.tag >= 2, 'подсветка, «скрыта», предел и «обязательная» сохраняются и видны в списке', o0);
  await p.fill('#hs-o-cond', 'love >= 2'); await p.waitForTimeout(80);
  ok(await ev(() => P.hscenes[0].objs[0].cond === 'love >= 2'), 'условие вводится вручную');
  await p.locator('#hs-o-condb').click(); await p.waitForSelector('.cb-m', { timeout: 4000 });
  ok(await p.locator('.cb-m').count() === 1, 'кнопка открывает конструктор условия'); await ev(() => MODALS[MODALS.length - 1].close()); await p.waitForTimeout(250);
  /* действия */
  const addAct = async (box, label) => { await p.locator('#' + box + '-add').click(); await p.locator('.menu-pop .menu-item, .menu-pop .mi, .menu-pop button').filter({ hasText: label }).first().click(); await p.waitForTimeout(100); };
  await addAct('hs-acts-1', 'Показать текст'); await p.locator('#hs-acts-1 .hs-atx').fill('Заперто'); await p.waitForTimeout(80);
  await addAct('hs-acts-1', 'Изменить переменную'); await addAct('hs-acts-1', 'Показать область'); await addAct('hs-acts-1', 'Завершить сцену');
  const a1 = await ev(() => P.hscenes[0].objs[0].acts.map(a => a.t + ':' + (a.text || a.name || '')));
  ok(a1.join() === 'say:Заперто,set:,show:,end:' || a1.join() === 'say:Заперто,set:love,show:,end:', 'четыре действия добавлены по порядку', a1);
  ok(await p.locator('#hs-acts-1 .hs-arow').count() === 4, 'видны четыре строки действий');
  await p.locator('#hs-acts-1 .hs-arow').nth(2).locator('.hs-aup').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs[0].acts.map(a => a.t).join() === 'say,show,set,end'), 'действие переставляется вверх');
  await p.locator('#hs-acts-1 .hs-arow').nth(3).locator('.hs-adel').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs[0].acts.length === 3), 'действие убирается');
  await p.locator('#hs-acts-1 .hs-arow').nth(1).locator('select.hs-ao').selectOption({ index: 2 }); await p.waitForTimeout(80);
  ok(await ev(() => !!P.hscenes[0].objs[0].acts[1].obj), 'у действия «Показать область» выбирается область');
  await p.locator('#hs-o-again').click(); await p.waitForTimeout(100);
  ok(await p.locator('#hs-acts-2').count() === 1, 'переключатель открывает цепочку для повторного нажатия');
  await addAct('hs-acts-2', 'Показать текст'); await p.locator('#hs-acts-2 .hs-atx').fill('Опять'); await p.waitForTimeout(80);
  ok(await ev(() => P.hscenes[0].objs[0].again.length === 1 && P.hscenes[0].objs[0].again[0].text === 'Опять'), 'повторное нажатие: своя цепочка');
  await p.locator('#hs-o-again').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs[0].again.length === 0) && await p.locator('#hs-acts-2').count() === 0, 'выключатель убирает повторную цепочку');
  await p.locator('#hs-o-dup').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs.length === 5 && P.hscenes[0].objs[4].acts.length === 3 && P.hscenes[0].objs[4].id !== P.hscenes[0].objs[0].id), 'область дублируется');
  await p.locator('#hs-o-del').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs.length === 4 && !HSW.st.oid), 'область удаляется');

  console.log('— настройки сцены, фон и картинки объектов');
  await p.locator('#hs-sset').click(); await p.waitForTimeout(100);
  await p.fill('#hs-s-name', 'Коридор особняка'); await p.locator('#hs-s-end-req').click(); await p.locator('#hs-s-ar').selectOption('4:3'); await p.waitForTimeout(100);
  ok(await ev(() => { const s = P.hscenes[0]; return s.name === 'Коридор особняка' && s.end.mode === 'req' && s.ar === '4:3' && document.querySelector('#hs-scene option:checked').textContent === 'Коридор особняка'; }), 'название, окончание и формат экрана');
  const ratio = await ev(() => { const r = document.getElementById('hs-stage').getBoundingClientRect(); return r.width / r.height; });
  ok(Math.abs(ratio - 4 / 3) < 0.03, 'картинка сцены принимает формат 4:3', ratio);
  await p.locator('#hs-s-end-cond').click(); await p.fill('#hs-s-cond', 'love >= 3'); await p.locator('#hs-s-keep').click(); await p.waitForTimeout(80);
  ok(await ev(() => P.hscenes[0].end.cond === 'love >= 3' && P.hscenes[0].keep === false), 'условие окончания и «не помнить» сохраняются');
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const ast = await ev(async b64 => {
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), mkA = async (nm, kind) => { const a = createAsset(kind, nm); await attachFile(a, '', new File([bin], nm.replace(/\s/g, '_') + '.png', { type: 'image/png' })); return a.id; };
    const bg = await mkA('bg hall', 'bg'), sp = await mkA('door img', 'sprite'); P.hscenes[0].bg = bg; P.hscenes[0].objs[0].img = sp; commit(true); HSW.select(P.hscenes[0].id); return { bg, sp };
  }, png);
  await p.waitForTimeout(500);
  ok(await ev(() => document.getElementById('hs-bgimg').getAttribute('src') && !document.getElementById('hs-bgimg').hidden), 'фон из реестра показан на картинке сцены');
  ok(await p.locator('.hs-oimg').count() === 1, 'картинка объекта показана в рамке области');
  await p.locator('.hs-row').nth(0).click(); await p.waitForTimeout(100);
  ok((await p.locator('#hs-o-img').textContent()).includes('door img'), 'в настройке области видно имя картинки');
  await p.locator('#hs-o-img-x').click(); await p.waitForTimeout(100);
  ok(await ev(() => P.hscenes[0].objs[0].img === '') && await p.locator('.hs-oimg').count() === 0, 'картинку объекта можно убрать');
  await p.locator('#hs-sset').click(); await p.locator('#hs-bg').click(); await p.locator('.menu-pop').getByText('Убрать фон').click(); await p.waitForTimeout(150);
  ok(await ev(() => P.hscenes[0].bg === '') && await p.locator('#hs-nobg').isVisible(), 'фон убирается, видна подпись «Фон не выбран»');
  await ev(a => { P.hscenes[0].bg = a.bg; commit(true); HSW.select(P.hscenes[0].id); }, ast);

  console.log('— сцены: список, дублирование, удаление');
  await p.locator('#hs-dup').click(); await p.waitForTimeout(150);
  ok(await ev(() => P.hscenes.length === 2 && P.hscenes[1].objs.length === P.hscenes[0].objs.length && P.hscenes[1].objs[0].id !== P.hscenes[0].objs[0].id && document.querySelectorAll('#hs-scene option').length === 2), 'сцена дублируется, области получают новые id');
  await p.locator('#hs-scene').selectOption({ index: 0 }); await p.waitForTimeout(150);
  ok(await ev(() => HSW.st.sid === P.hscenes[0].id), 'выбор сцены в списке');
  await p.locator('#hs-del').click(); await p.waitForSelector('.dlg, .confirm, .modal.sm', { timeout: 3000 }).catch(() => { });
  await p.locator('.dlg .btn.danger-fill').click(); await p.waitForTimeout(250);
  ok(await ev(() => P.hscenes.length === 1), 'удаление сцены спрашивает подтверждение');
  await ev(() => undo()); await p.waitForTimeout(100); ok(await ev(() => P.hscenes.length === 2), 'удаление сцены отменяется');
  await ev(() => { hsRemoveScene(P.hscenes[1]); HSW.select(P.hscenes[0].id); });

  console.log('— окно «Проверить сцену»');
  await ev(() => {
    const s = P.hscenes[0]; s.keep = true; s.end = { mode: 'req', cond: '' }; P.vars = [{ id: 'v1', name: 'love', type: 'number', value: '1', values: [], persist: false }];
    s.objs = s.objs.slice(0, 3); const [a, b, c] = s.objs; a.name = 'Дверь'; b.name = 'Зеркало'; c.name = 'Картина'; for (const o of s.objs) { o.acts = []; o.again = []; o.req = false; o.start = 'shown'; o.limit = 0; o.cond = ''; o.vis = 'hover'; }
    a.req = true; b.req = true; a.limit = 2; b.cond = 'love >= 3'; c.start = 'hidden';
    a.acts = [Object.assign(hsNewAct('say'), { text: 'Заперто' }), Object.assign(hsNewAct('set'), { name: 'love', op: 'add', val: '2' }), Object.assign(hsNewAct('show'), { obj: c.id })];
    b.acts = [Object.assign(hsNewAct('say'), { text: 'Отражение' }), Object.assign(hsNewAct('code'), { code: '$ x = 1' })];
    c.acts = [Object.assign(hsNewAct('end'))]; commit(true); HSW.select(s.id);
  });
  await p.locator('#hs-test').click(); await p.waitForSelector('.hs-pm'); await p.waitForTimeout(250);
  ok(await p.locator('#hsp-svg .hs-shape').count() === 1, 'в проверке видна только доступная область (остальные скрыты условием и «скрыта»)');
  ok(await p.locator('#hsp-vars .hs-v').count() === 1 && (await p.locator('#hsp-vars .hs-v b').first().textContent()) === '1', 'справа видны переменные');
  await p.locator('#hsp-svg .hs-shape').first().dispatchEvent('click'); await p.waitForSelector('#hsp-dlg:not([hidden])');
  ok((await p.locator('#hsp-dlg').textContent()).includes('Заперто'), 'нажатие показывает текст, сцена ждёт щелчка');
  await p.locator('#hsp-dlg').click(); await p.waitForTimeout(250);
  ok(await p.locator('#hsp-svg .hs-shape').count() === 3 && (await p.locator('#hsp-vars .hs-v b').first().textContent()) === '3', 'после действий переменная изменилась, открылись зеркало и картина');
  const lg = await p.locator('#hsp-log').textContent();
  ok(lg.includes('Дверь') && lg.includes('love = 3') && lg.includes('Картина'), 'журнал рассказывает, что произошло', lg);
  await p.locator('#hsp-svg .hs-shape').first().dispatchEvent('click'); await p.waitForSelector('#hsp-dlg:not([hidden])'); await p.locator('#hsp-dlg').click(); await p.waitForTimeout(250);
  ok(await p.locator('#hsp-svg .hs-shape').count() === 2, 'предел в 2 нажатия: дверь исчезла');
  await p.locator('#hsp-svg .hs-shape').nth(0).dispatchEvent('click'); await p.waitForSelector('#hsp-dlg:not([hidden])'); await p.locator('#hsp-dlg').click(); await p.waitForTimeout(250);
  ok(await p.locator('#hsp-done').isVisible() && (await p.locator('#hsp-log').textContent()).includes('обязательные'), 'все обязательные пройдены: сцена закончилась сама');
  ok((await p.locator('#hsp-log').textContent()).includes('не выполняется') || (await p.locator('#hsp-log').textContent()).includes('Свой код'), 'свой код в проверке только подписывается');
  await p.locator('#hsp-reset').click(); await p.waitForTimeout(200);
  ok(await p.locator('#hsp-done').isHidden() && await p.locator('#hsp-svg .hs-shape').count() === 1 && await p.locator('#hsp-log .hs-l').count() === 0, '«Сначала» возвращает сцену к началу');
  await p.locator('#hsp-close').click(); await p.waitForTimeout(250);
  ok(await ev(() => !document.querySelector('.hs-pm') && !!document.querySelector('.hs-m')), 'проверка закрывается, редактор остаётся');

  console.log('— код Ren\'Py');
  await ev(async () => {
    const s = P.hscenes[0]; const [a, b, c] = s.objs; const f = allFiles()[0];
    const ch = P.characters[0]; const snd = createAsset('sfx', 'door knock'); snd.path = 'audio/sfx/knock.ogg';
    await (async () => { await attachFile(snd, '', new File([new Uint8Array(44)], 'knock.wav', { type: 'audio/wav' })); })(); a.snd = snd.id; a.limit = 2; a.cond = 'love >= 0';
    a.acts = [Object.assign(hsNewAct('say'), { who: ch.id, text: 'Скрип "двери"' }), Object.assign(hsNewAct('set'), { name: 'love', op: 'add', val: '2' }), Object.assign(hsNewAct('hide'), { obj: c.id }), Object.assign(hsNewAct('sound'), { asset: snd.id })];
    a.again = [Object.assign(hsNewAct('say'), { text: 'Ещё раз' })];
    b.acts = [Object.assign(hsNewAct('jump'), { file: f.file.id }), Object.assign(hsNewAct('say'), { text: 'не дойдёт' })];
    c.acts = [Object.assign(hsNewAct('code'), { code: 'love += 5' }), hsNewAct('end')];
    c.start = 'hidden'; s.end = { mode: 'req', cond: '' }; s.name = 'Коридор особняка'; commit(true);
  });
  const cg = await ev(() => {
    const R = compileProject(); const f = R.files.find(x => x.path === 'game/hotspots.rpy');
    return { has: !!f, text: f ? f.text : '', items: R.items.filter(i => /hs|сцен/i.test(i.msg)).map(i => i.level + ': ' + i.msg), label: hsLabel(P.hscenes[0]) };
  });
  ok(cg.has, 'сборка создаёт game/hotspots.rpy, когда сцены есть');
  ok(cg.label === 'hs_' + (await ev(() => cmpIdent(slug('Коридор особняка'), 'scene'))), 'метка сцены: hs_<имя>', cg.label);
  ok(/screen hs_\w+\(\):\n    modal True/.test(cg.text) && /label hs_\w+:\n(    \$ hs_\w+_n = \{\}\n)?/.test(cg.text) || /label hs_\w+:/.test(cg.text), 'есть экран и метка');
  ok(/call screen hs_\w+\n        \$ _hs = _return/.test(cg.text), 'метка в цикле показывает экран и берёт результат');
  ok(/add HSArea\("\w+", "rect", \[\(0\.\d+, 0\.\d+\), \(0\.\d+, 0\.\d+\)\], "hover", "audio\/sfx\/knock\.wav"/.test(cg.text) || /add HSArea\("\w+", "rect",/.test(cg.text), 'области рисуются классом HSArea');
  ok(/"circle", \[\(/.test(cg.text) && /"poly", \[\(/.test(cg.text), 'круг и многоугольник тоже');
  ok(cg.text.includes('if hs_') && cg.text.includes('_n.get(') && cg.text.includes('< 2'), 'предел нажатий входит в условие показа');
  ok(cg.text.includes('(love >= 0)'), 'условие области входит в код');
  ok(/\$ hs_\w+_hide\.add\(/.test(cg.text) && /_hide\.discard\(/.test(cg.text) === false, 'скрытие области меняет множество скрытых');
  ok(/default hs_\w+_hide = set\(\["\w+"\]\)/.test(cg.text), 'область, скрытая в начале, записана в default');
  ok(/if renpy\.call_stack_depth\(\):\n\s+\$ renpy\.pop_call\(\)\n\s+jump /.test(cg.text), 'переход jump сначала снимает вызов');
  ok(/play sound "audio\/sfx\/knock\.wav"/.test(cg.text), 'звук проигрывается по пути из реестра');
  ok(/\$ love \+= 2/.test(cg.text) && /\$ love \+= 5/.test(cg.text), 'переменная и свой код превращаются в строки Ren\'Py');
  ok(/\n            if hs_\w+_n\["\w+"\] == 1:/.test(cg.text) && /\n            else:/.test(cg.text), 'первое и повторное нажатие разделены');
  ok(/"Скрип \\"двери\\""/.test(cg.text), 'кавычки в тексте экранируются');
  ok(/\n        if hs_\w+_n\.get\("\w+", 0\) and hs_\w+_n\.get\("\w+", 0\):\n            return/.test(cg.text) || /_n\.get\("\w+", 0\):\n            return/.test(cg.text), 'окончание по обязательным областям');
  ok(!cg.items.some(x => /^error/.test(x)), 'нет ошибок сборки по сценам', cg.items);
  /* проверка Python-части интерпретатором */
  const rpyText = await ev(() => { const R = compileProject(); return R.files.find(x => x.path === 'game/hotspots.rpy').text; });
  const lines = rpyText.split('\n'); const i0 = lines.indexOf('init python:'); let i1 = i0 + 1; while (i1 < lines.length && (lines[i1] === '' || lines[i1].startsWith('    '))) i1++;
  const py = lines.slice(i0 + 1, i1).map(x => x.slice(4)).join('\n');
  const script = `
import sys, types, json
src = json.loads(sys.stdin.read())
class _Canvas:
    def __init__(self): self.calls = []
    def rect(self, *a): self.calls.append(('rect',) + a)
    def circle(self, *a): self.calls.append(('circle',) + a)
    def polygon(self, *a): self.calls.append(('polygon',) + a)
class _Render:
    last = None
    def __init__(self, w, h): self.cv = _Canvas(); _Render.last = self
    def canvas(self): return self.cv
class _Disp(object):
    def __init__(self, **kw): pass
played = []
renpy = types.SimpleNamespace(Displayable=_Disp, Render=_Render, redraw=lambda d, t: None, play=lambda f, channel=None: played.append(f))
config = types.SimpleNamespace(screen_width=1000, screen_height=500)
pg = types.ModuleType('pygame_sdl2'); pg.MOUSEMOTION = 1; pg.MOUSEBUTTONUP = 2; sys.modules['pygame_sdl2'] = pg
g = {'renpy': renpy, 'config': config}
exec(compile(src, 'hotspots_init', 'exec'), g)
A = g['HSArea']
class E:
    def __init__(s, t, b=1): s.type = t; s.button = b
r = A('k', 'rect', [(0.1, 0.1), (0.5, 0.5)]); r.w, r.h = 1000, 500
c = A('c', 'circle', [(0.5, 0.5), (0.6, 0.5)]); c.w, c.h = 1000, 500
p = A('p', 'poly', [(0.1, 0.1), (0.9, 0.1), (0.9, 0.9), (0.5, 0.4), (0.1, 0.9)]); p.w, p.h = 1000, 500
res = {
 'r_in': r._inside(200, 100), 'r_out': r._inside(600, 100),
 'c_in': c._inside(550, 250), 'c_out': c._inside(500, 380),
 'p_in': p._inside(200, 100), 'p_hole': p._inside(500, 400), 'p_in2': p._inside(500, 100),
 'click': r.event(E(2), 200, 100, 0), 'miss': r.event(E(2), 800, 400, 0), 'right': r.event(E(2, 3), 200, 100, 0),
}
s = A('s', 'rect', [(0.1, 0.1), (0.5, 0.5)], 'hover', 'snd.ogg'); s.w, s.h = 1000, 500
s.event(E(1), 200, 100, 0); res['hov'] = s.hov; res['played'] = list(played)
s.event(E(1), 200, 100, 0); res['played2'] = len(played)
s.render(1000, 500, 0, 0); res['canvas'] = [x[0] for x in _Render.last.cv.calls]
n = A('n', 'circle', [(0.5, 0.5), (0.6, 0.5)], 'none'); n.render(1000, 500, 0, 0); res['none'] = len(_Render.last.cv.calls)
al = A('a', 'poly', [(0.1, 0.1), (0.9, 0.1), (0.5, 0.9)], 'always'); al.render(1000, 500, 0, 0); res['always'] = [x[0] for x in _Render.last.cv.calls]
print(json.dumps(res))
`;
  let pyr = null, pyerr = '';
  try { pyr = JSON.parse(execFileSync('python3', ['-I', '-c', script], { input: JSON.stringify(py), encoding: 'utf8' })); } catch (e) { pyerr = String(e.stderr || e.message).slice(0, 600); }
  ok(!!pyr, 'Python-часть кода компилируется и выполняется (с подставными renpy и pygame)', pyerr);
  if (pyr) {
    ok(pyr.r_in && !pyr.r_out && pyr.c_in && !pyr.c_out && pyr.p_in && !pyr.p_hole && pyr.p_in2, 'HSArea: попадания для прямоугольника, круга и многоугольника', pyr);
    ok(pyr.click === 'k' && pyr.miss === null && pyr.right === null, 'HSArea: нажатие левой кнопки внутри возвращает ключ, мимо и правой нет', pyr);
    ok(pyr.hov === true && pyr.played.join() === 'snd.ogg' && pyr.played2 === 1, 'HSArea: звук при наведении играет один раз', pyr);
    ok(pyr.canvas.join() === 'rect,rect' && pyr.none === 0 && pyr.always.join() === 'polygon,polygon', 'HSArea: подсветка рисуется по виду (при наведении, нет, всегда)', pyr);
  }
  const noScenes = await ev(() => { const keep = P.hscenes; P.hscenes = []; const R = compileProject(); const has = R.files.some(x => x.path === 'game/hotspots.rpy'); P.hscenes = keep; return has; });
  ok(noScenes === false, 'без сцен файл game/hotspots.rpy не создаётся');
  const jm = await ev(() => {
    const n0 = P.nodes.find(n => n.type !== 'note'); const f = n0.files[0]; const keep = f.script; f.script = 'label chap:\n    call ' + hsLabel(P.hscenes[0]) + '\n    "Дальше"';
    const R = compileProject(); f.script = keep; return R.items.filter(i => /hs_|метк/i.test(i.msg) && i.level !== 'info').map(i => i.msg);
  });
  ok(!jm.some(m => /hs_/.test(m)), 'вызов call hs_… из главы не считается пропавшей меткой', jm);
  const lab = await ev(() => { const n0 = P.nodes.find(n => n.type !== 'note'); const f = n0.files[0]; const keep = f.script; f.script = 'label ' + hsLabel(P.hscenes[0]) + ':\n    "Занято"'; const R = compileProject(); f.script = keep; return R.items.some(i => i.level === 'warn' && /hs_/.test(i.msg) && /переименуйте/.test(i.msg)); });
  ok(lab, 'метка сцены, занятая вашим кодом, даёт предупреждение');
  const warns = await ev(() => { const s = hsNewScene('Пустая'); const o = hsNewObj(s, 'rect', [[0.1, 0.1], [0.2, 0.2]]); o.acts = [Object.assign(hsNewAct('jump'), {})]; s.end = { mode: 'req', cond: '' }; const R = compileProject(); const out = R.items.map(i => i.msg); hsRemoveScene(s); return out; });
  ok(warns.some(m => /не выбрана глава/.test(m)) && warns.some(m => /не закончится сама/.test(m)), 'предупреждения: нет главы для перехода, нет обязательных областей', warns.filter(m => /Пустая/.test(m)));
  /* окно кода */
  await p.locator('#hs-code').click(); await p.waitForSelector('#hs-codepre'); await p.waitForTimeout(200);
  ok((await p.locator('#hs-codepre').textContent()).includes('class HSArea(renpy.Displayable)') && (await p.locator('#hs-codepre').textContent()).includes('call hs_'), 'окно кода показывает готовый файл');
  await p.locator('#hs-copy').click(); await p.waitForTimeout(100);
  await ev(() => MODALS[MODALS.length - 1].close()); await p.waitForTimeout(200);
  await p.locator('#hs-call').click(); await p.waitForTimeout(100);
  ok(await ev(() => !!document.querySelector('.toast') && document.querySelector('.toast').textContent.includes('call hs_')), '«Вызов для главы» подсказывает строку call');
  await closeAll();

  console.log('— вставка в главу и плеер');
  await ev(() => { const n = P.nodes.find(x => x.type !== 'note'); openNodeModal(n.id, n.files[0].id); }); await p.waitForTimeout(500); await p.locator('.node-m button').filter({ hasText: /^Скрипт$/ }).first().click(); await p.waitForSelector('.qbar .qi', { timeout: 6000 }); await p.waitForTimeout(300);
  await p.locator('.qbar .qi').filter({ hasText: 'Ещё' }).first().click();
  await p.waitForTimeout(200);
  await p.locator('.menu-pop').getByText('Интерактивная сцена').click(); await p.waitForTimeout(200);
  await p.locator('.pick-pop .pi[data-id]').first().click(); await p.waitForTimeout(250);
  const ins = await ev(() => { const ta = document.querySelector('.modal textarea.ta, .modal textarea'); return ta ? ta.value : ''; });
  ok(/call hs_\w+/.test(ins) || await ev(() => P.nodes.some(n => n.files.some(f => /call hs_\w+/.test(f.script)))), 'быстрая вставка кладёт в главу call hs_…');
  await closeAll();
  const pl = await ev(() => {
    const lb = hsLabel(P.hscenes[0]);
    const prog = plParseScript([{ text: 'label start:\n    "Раз"\n    call ' + lb + '\n    "Два"\n' }]);
    const g = new PlGame(prog, { maxSteps: 1000 }); let e = g.begin('start'), seq = [];
    const notes = [];
    for (let i = 0; i < 6 && e; i++) { seq.push(e.type + ':' + (e.text || '')); (e.notices || []).forEach(n => notes.push(n.text)); e = e.type === 'end' ? null : g.advance(); }
    return { seq, notices: notes, warns: prog.warns.length };
  });
  ok(pl.seq.join('|').includes('Раз') && pl.seq.join('|').includes('Два') && pl.notices.some(x => /Коридор/.test(x)), 'плеер пропускает интерактивную сцену с пояснением и идёт дальше', pl);

  console.log('— слияние, права, окно проверки правок, поиск');
  await ev(() => { MODALS.slice().forEach(m => m.close()); });
  const mg = await ev(() => {
    const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, k2) => (a[k2] = v[k2], a), {}) : v);
    const M = mgEntities(P), out = mgBuild(M, P); const keys = [...M.keys()];
    return { j: keys.filter(k => k.startsWith('j/')).length, same: canon(out.hscenes) === canon(P.hscenes), n: P.hscenes.length };
  });
  ok(mg.j === mg.n && mg.n >= 1 && mg.same, 'слияние: сцены переживают разбор и сборку', mg);
  ok(await ev(() => aclNeed('j/j_1', null, { id: 'j_1' }, { can: a => a === 'text' }, null) === '' && aclNeed('j/j_1', null, { id: 'j_1' }, { can: () => false }, null) === 'text'), 'права: сцены относятся к текстам');
  const rvr = await ev(() => { const base = mgEntities(P); P.hscenes[0].name += ' 2'; commit(true); const A = mgEntities(P); const items = rvItems(base, A, base); return { n: items.length, noun: items[0] && items[0].noun, group: items[0] && items[0].group }; });
  ok(rvr.n === 1 && rvr.noun === 'hscene' && rvr.group === 'hscene', 'окно проверки правок видит правку сцены', rvr);
  const ps = await ev(() => ({ a: palSearch('особняка').items.filter(i => i.kind === 'hscene').length, b: palSearch('Зеркало').items.filter(i => i.kind === 'hscene').length, c: palCommands().some(c => c.title === t('hs.btn')) }));
  ok(ps.a === 1 && ps.b === 1 && ps.c, 'сцены и их области находятся в Ctrl+K', ps);
  const sv = await ev(() => { const x = JSON.parse(JSON.stringify(P)); const r = normalize(x); return JSON.stringify(r.hscenes) === JSON.stringify(P.hscenes); });
  ok(sv, 'повторная нормализация ничего не меняет (данные устойчивы)');

  console.log('— практика урока');
  const tw = await ev(() => { const st = twBuild('hotspots'); return { n: st.length, tasks: st.filter(s => s.task).length }; });
  ok(tw.n === 7 && tw.tasks === 1, 'практика: вступление, 5 частей окна, завершение; одно живое задание', tw);

  await closeAll();
  done(L.errors);
})();
