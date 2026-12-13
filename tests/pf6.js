'use strict';
/* Память истории, названия окон, устойчивая загрузка, заголовок вкладки, окно случайных событий (1.7.81), пять улучшений:
   1) история «Отменить / Повторить» хранит шаг кусками (голова проекта, каждый блок, каждый файл своего кода): неизменившийся кусок общий у всех шагов,
      поэтому в большом проекте остаётся до 100 шагов (раньше 5–30, потому что каждый шаг копировал проект целиком);
   2) у каждого окна и вопроса («Удалить?») есть название для программ чтения с экрана: берётся из .m-title или из первого заголовка h1–h3;
   3) проект с неверными типами значений (число вместо текста, null вместо координаты, запись-не-объект после чужой правки или слияния) открывается, а не ломает карту;
   4) заголовок вкладки браузера: «Название проекта — Карта новеллы» (в программе для компьютера его ведёт оболочка);
   5) «Проверка случайных событий» на большой карте (от 150 блоков) открывается сразу: сценарий читается по кнопке или при проверке.
   Запуск: python3 build.py && node tests/pf6.js */
const { launch, ok, done } = require('./lib');

(async () => {
  /* ====================== 1) история: общие куски ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; });
    const r = await ev(() => {
      /* проект с тяжёлым «своим кодом»: 8 файлов по 380 000 знаков ≈ 3 МБ в каждом снимке */
      P.code = Array.from({ length: 8 }, (_, i) => ({ id: 'o_big' + i, name: 'big' + i, text: ('строка ' + i + ' ').repeat(54000).slice(0, 380000), on: true, note: '', at: 0 }));
      reindex(); resetHistory();
      const base = P.nodes.map(n => n.title).join('|'), out = { snapKB: Math.round(snapJSON().length / 1024) };
      for (let k = 1; k <= 80; k++) { P.nodes[k % P.nodes.length].title = 'Правка ' + k; commit(true); }
      out.depth = HIST.stack.length; out.mb = +(histBytes() / 1e6).toFixed(1);
      const last = P.nodes.map(n => n.title).join('|');
      let steps = 0; while (HIST.i > 0) { undo(); steps++; }
      out.back = P.nodes.map(n => n.title).join('|') === base; out.steps = steps;
      out.codeBack = P.code.length === 8 && P.code.every(c => c.text.length === 380000);
      while (HIST.i < HIST.stack.length - 1) redo();
      out.fwd = P.nodes.map(n => n.title).join('|') === last;
      /* ничего не изменилось: нового шага нет */
      const n0 = HIST.stack.length; commit(true); commit(true); out.noop = HIST.stack.length === n0;
      /* правка одного файла кода: шаг есть, откат возвращает прежний текст, новый кусок только один */
      const before = P.code[3].text; P.code[3].text = before.slice(0, 1000) + 'ПРАВКА' + before.slice(1006); commit(true);
      const bytesAfter = histBytes();
      out.codeEdit = HIST.stack.length === n0 + 1 && P.code[3].text.includes('ПРАВКА');
      undo(); out.codeUndo = P.code[3].text === before;
      redo(); out.codeRedo = P.code[3].text.includes('ПРАВКА');
      out.grow = +((bytesAfter - out.mb * 1e6) / 1e6).toFixed(2);
      return out;
    });
    ok(r.snapKB > 2500, 'проверочный проект тяжёлый: один снимок больше 2,5 МБ', r.snapKB);
    ok(r.depth > 80, 'после 80 правок в тяжёлом проекте в истории больше 80 шагов (раньше при таком размере оставалось около 20)', r.depth);
    ok(r.mb < 12, 'все шаги вместе занимают меньше 12 млн знаков (раньше около 60)', r.mb);
    ok(r.back && r.steps === r.depth - 1, 'откат на каждый шаг назад возвращает исходные названия блоков', r);
    ok(r.codeBack, 'после отката свой код (8 файлов по 380 000 знаков) цел', r);
    ok(r.fwd, 'повтор всех шагов возвращает последнее состояние', r);
    ok(r.noop, 'команда без изменений не плодит шаги истории', r);
    ok(r.codeEdit && r.codeUndo && r.codeRedo, 'правка файла своего кода: шаг записан, «Отменить» возвращает прежний текст, «Повторить» — новый', r);
    ok(r.grow < 1, 'правка одного файла добавляет в память меньше миллиона знаков (а не ещё 3 МБ проекта)', r.grow);

    /* предел памяти по-прежнему работает: каждый шаг заменяет все 8 файлов целиком (≈ 3 млн знаков нового) */
    const lim = await ev(() => {
      resetHistory();
      for (let k = 0; k < 40; k++) { for (const c of P.code) c.text = (k + 'x').repeat(190000).slice(0, 380000); commit(true); }
      return { depth: HIST.stack.length, mb: +(histBytes() / 1e6).toFixed(1) };
    });
    ok(lim.depth < 40 && lim.depth >= 5, 'если каждый шаг приносит много нового, предел памяти срабатывает и старые шаги отбрасываются', lim);
    ok(lim.mb <= 63.5, 'и общий объём истории не выше предела 60 млн знаков (плюс один шаг)', lim.mb);
    /* добавление, удаление, перестановка блоков откатываются */
    const ad = await ev(() => {
      resetHistory(); const n0 = P.nodes.length, ids = P.nodes.map(n => n.id).join(',');
      P.nodes.push(normalize({ nodes: [{ id: 'n_new1', type: 'chapter', title: 'Новый', x: 5, y: 5 }] }).nodes[0]); commit(true);
      const a1 = P.nodes.length === n0 + 1;
      const rm = P.nodes.splice(0, 1)[0]; commit(true);
      const a2 = P.nodes.length === n0 && !P.nodes.some(n => n.id === rm.id);
      undo(); const a3 = P.nodes.some(n => n.id === rm.id) && P.nodes.length === n0 + 1;
      undo(); const a4 = P.nodes.map(n => n.id).join(',') === ids;
      redo(); redo(); const a5 = P.nodes.length === n0 && !P.nodes.some(n => n.id === rm.id) && P.nodes.some(n => n.id === 'n_new1');
      return { a1, a2, a3, a4, a5 };
    });
    ok(ad.a1 && ad.a2 && ad.a3 && ad.a4 && ad.a5, 'добавление и удаление блока откатываются и повторяются по шагам', ad);
    ok(errors.length === 0, 'ошибок в консоли нет (история)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 2) названия окон ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => false; window.prompt = () => ''; window.alert = () => { }; uiCfg().mode = 'pro'; buildChrome(); renderAll(); });
    const closeAll = () => ev(async () => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise(r => setTimeout(r, 150)); MODALS.length = 0; document.querySelectorAll('.backdrop').forEach(b => b.remove()); });
    const top = () => ev(() => { const ms = document.querySelectorAll('.modal'), m = ms[ms.length - 1]; return m ? { role: m.getAttribute('role'), modal: m.getAttribute('aria-modal'), label: m.getAttribute('aria-label') } : null; });
    await ev(() => { confirmDlg({ title: 'Удалить главу «Пролог»?', text: 'Её нельзя вернуть.', ok: 'Удалить', danger: true }); }); await page.waitForTimeout(150);
    let d = await top();
    ok(d && d.role === 'dialog' && d.modal === 'true' && d.label === 'Удалить главу «Пролог»?', 'вопрос с кнопками «Отмена / OK» назван по своему заголовку', d);
    await closeAll();
    await ev(() => { promptDlg({ title: 'Новое имя', label: 'Имя', value: 'x' }); }); await page.waitForTimeout(150);
    d = await top();
    ok(d && d.label === 'Новое имя', 'окно с одним полем ввода названо по заголовку', d);
    await closeAll();
    for (const [re, name] of [['^HTML-игра для тестеров', 'HTML-игра для тестеров'], ['^Недостающие файлы', 'Недостающие файлы'], ['^Проверка правок авторов', 'Проверка правок работает через GitHub'], ['^Открыть с GitHub', 'Открыть новеллу с GitHub'], ['^Настройки', null]]) {
      await ev(async re => { const i = palCommands().findIndex(c => new RegExp(re).test(c.title)); await palCommands()[i].run(); await new Promise(r => setTimeout(r, 500)); }, re);
      d = await top();
      ok(d && d.role === 'dialog' && !!d.label && (name ? d.label === name : d.label.length > 2), `окно «${re.slice(1)}» названо: «${d && d.label}»`, d);
      await closeAll();
    }
    /* окно без заголовка не ломается */
    await ev(() => { openModal({ cls: 'dlg', build: m => h('div', { class: 'dlg-body' }, h('p', 'без заголовка'), h('button', { class: 'btn', onclick: () => m.close() }, 'OK')) }); }); await page.waitForTimeout(100);
    d = await top();
    ok(d && d.role === 'dialog' && !d.label, 'окно вообще без заголовка открывается, названия просто нет', d);
    await closeAll();
    /* весь обход палитры: ни одно окно не осталось безымянным */
    const N = await ev(() => palCommands().length); let unnamed = [];
    for (let i = 0; i < N; i++) {
      const r = await ev(async i => { const c = palCommands()[i]; try { await c.run(); } catch (e) { return null; } await new Promise(r => setTimeout(r, 300)); const ms = document.querySelectorAll('.modal'); if (!ms.length) return null; const m = ms[ms.length - 1]; return m.getAttribute('aria-label') ? null : c.title; }, i);
      if (r) unnamed.push(r);
      await closeAll();
    }
    ok(unnamed.length === 0, 'ни одно окно палитры (' + N + ' команд) не осталось без названия', unnamed.slice(0, 6));
    ok(errors.length === 0, 'ошибок в консоли нет (названия окон)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 3) устойчивая загрузка проекта ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => false; window.prompt = () => ''; window.alert = () => { }; uiCfg().mode = 'pro'; buildChrome(); renderAll(); });
    const r = await ev(() => {
      const out = {};
      const junk = {
        name: 5, nodes: [null, 5, 'x', [], {
          id: 'a', type: 'chapter', title: 5, desc: { x: 1 }, x: null, y: true, color: 3, defaultCast: [1, 'a', null], prompt: 7,
          files: [null, 'f', { id: 'f1', title: 7, filename: 9, label: {}, summary: [], script: { s: 1 }, cast: [1, 'a'], assets: [null, 'b'], location: 4, notes: 5, visual: 6, text: 8 }]
        }, { id: 'b', type: 'ending', title: 'Б', x: '120', y: ' 7 ', files: [] }],
        edges: [null, 3, { from: 'a', to: 'b', title: 5, cond: 7, code: [], desc: false }, { from: 'a', to: 'a' }],
        characters: [null, 1, { id: 'c1', name: 5, tag: {}, aliases: 3, notes: [] }],
        assets: [7, null, { id: 'as1', name: {}, path: 4, notes: 5, expr: [1, 'x', null], kind: 'bg' }],
        vars: [null, { id: 'v1', name: 'v', notes: 9 }],
        view: { x: null, y: 1, k: '2' },
      };
      try { const p = normalize(JSON.parse(JSON.stringify(junk))); out.ok = true; out.nodes = p.nodes.length; out.a = p.nodes[0]; out.b = p.nodes[1]; out.edges = p.edges.length; out.e = p.edges[0]; out.ch = p.characters.length; out.c = p.characters[0]; out.as = p.assets.length; out.asset = p.assets[0]; out.vars = p.vars.length; out.view = p.view; out.name = p.name; }
      catch (e) { out.err = String(e).slice(0, 120); }
      return out;
    });
    ok(r.ok === true, 'проект с неверными типами значений нормализуется без исключения', r.err);
    ok(r.nodes === 2 && r.edges === 1 && r.ch === 1 && r.as === 1 && r.vars === 1, 'записи, которые не объекты (null, число, строка, массив), отброшены, остальные на месте', [r.nodes, r.edges, r.ch, r.as, r.vars]);
    ok(r.a && r.a.title === '5' && r.a.desc === '' && r.a.prompt === '7', 'число вместо названия становится строкой, объект вместо текста — пустой строкой', r.a && [r.a.title, r.a.desc, r.a.prompt]);
    ok(r.a && r.a.x === 0 && r.a.y === 0, 'null и true вместо координаты читаются как 0 (раньше блок получал «translate(400 null)»)', r.a && [r.a.x, r.a.y]);
    ok(r.b && r.b.x === 120 && r.b.y === 7, 'число в кавычках остаётся числом: «120» → 120', r.b && [r.b.x, r.b.y]);
    ok(r.a && r.a.files.length === 1 && r.a.files[0].title === '7' && r.a.files[0].filename === '9' && r.a.files[0].script === '' && r.a.files[0].summary === '' && r.a.files[0].label === '', 'у файлов главы тоже: строки там, где ждут строку', r.a && r.a.files[0]);
    ok(r.a && JSON.stringify(r.a.files[0].cast) === '["a"]' && JSON.stringify(r.a.files[0].assets) === '["b"]' && JSON.stringify(r.a.defaultCast) === '["a"]', 'в списках остаются только строки', r.a && [r.a.files[0].cast, r.a.files[0].assets, r.a.defaultCast]);
    ok(r.e && r.e.title === '5' && r.e.cond === '7' && r.e.code === '' && r.e.desc === '', 'у стрелки условие, код и подпись — строки', r.e);
    ok(r.c && r.c.name === '5' && r.c.tag === '' && r.c.aliases === '3' && r.c.notes === '', 'у персонажа имя, тег, псевдонимы, заметки — строки', r.c);
    ok(r.asset && r.asset.name === '' && r.asset.path === '4' && JSON.stringify(r.asset.expr) === '["x"]', 'у ресурса название, путь, образы — строки', r.asset);
    ok(r.view && r.view.x === 80 && r.view.y === 120 && r.view.k === 1, 'вид карты с null вместо числа сбрасывается на обычный', r.view);
    ok(typeof r.name === 'string' && r.name.length > 0, 'название проекта, которое не строка, заменяется названием по умолчанию', r.name);

    /* при чтении из хранилища убранные записи по-прежнему считаются, чтобы выдать сообщение и сохранить копию исходного текста (rescue.js) */
    const rl = await ev(() => {
      const bad = rsLoad(JSON.stringify({ nodes: [null, 5, { id: 'a', type: 'chapter', title: 'x', files: [null, { id: 'f', title: 'f' }] }], edges: [null], characters: ['q'] }));
      const good = rsLoad(JSON.stringify({ nodes: [{ id: 'a', type: 'chapter', title: 'x' }] }));
      return { fixed: bad.fixed, n: bad.p && bad.p.nodes.length, files: bad.p && bad.p.nodes[0].files.length, good: !!good.p && !good.fixed };
    });
    ok(rl.fixed === 5 && rl.n === 1 && rl.files === 1 && rl.good, 'rsLoad: убранные записи (2 блока, файл, стрелка, персонаж) посчитаны, здоровый проект без счёта', rl);

    /* нормальный проект проходит нормализацию без изменений (идемпотентность), числа в кавычках не ломают реестр */
    const idem = await ev(() => { const a = JSON.stringify(normalize(JSON.parse(JSON.stringify(P)))); const b = JSON.stringify(normalize(JSON.parse(a))); return a === b && a.length > 1000; });
    ok(idem, 'нормализация обычного проекта идемпотентна (второй проход ничего не меняет)', idem);

    /* испорченный проект открывается, карта рисуется, окна открываются */
    const open = await ev(async () => {
      const bad = { name: 'Испорченный', nodes: [{ id: 'a', type: 'chapter', title: 5, x: null, y: true, files: [{ id: 'f1', title: 7, script: { s: 1 }, summary: [], filename: 9 }] }, null, 'x', { id: 'b', type: 'ending', title: 'Б', x: 300, y: 10, files: [{ id: 'f2', title: 'Б', script: 'e "Привет"' }] }], edges: [{ from: 'a', to: 'b', title: 3, cond: 4 }], characters: [{ id: 'c', name: 5 }], assets: [{ id: 'as', name: 4, path: 3, expr: [1] }], vars: [{ id: 'v', name: 'v' }] };
      const miss = [];
      try { P = normalize(bad); reindex(); resetHistory(); renderAll(); fitAll && fitAll(); } catch (e) { return { err: 'карта: ' + String(e).slice(0, 100) }; }
      for (const re of ['^Реестр: Сводка', '^Проверки', '^Настройки', '^Озвучка', '^Литературный', '^Сводка', '^Редактор текста', '^Собрать игру']) {
        const i = palCommands().findIndex(c => new RegExp(re).test(c.title)); if (i < 0) { miss.push(re); continue; }
        try { await palCommands()[i].run(); await new Promise(r => setTimeout(r, 80)); } catch (e) { return { err: re + ': ' + String(e).slice(0, 100) }; }
        for (let k = 0; k < 4; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); MODALS.length = 0; document.querySelectorAll('.backdrop').forEach(b => b.remove());
      }
      return { miss, nodes: document.querySelectorAll('.node').length, bad: /null|NaN|undefined/.test(document.querySelector('#stage') ? document.querySelector('#stage').innerHTML.slice(0, 20000) : '') };
    });
    ok(!open.err, 'карта и окна открываются на проекте с неверными типами', open.err);
    ok(open.nodes === 2 && !open.bad, 'на карте два блока, в разметке нет «null», «NaN» и «undefined»', open);

    /* случайные искажения: 4 набора по 40 проектов, ни одной ошибки страницы */
    const fz = await ev(async () => {
      const base = snapJSON();
      let bad = 0, total = 0, first = '';
      for (let seed = 1; seed <= 4; seed++) {
        let s = seed * 2654435761 >>> 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pick = a => a[Math.floor(rnd() * a.length)];
        const leafs = (o, pre, out) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { const v = o[k]; if (v !== null && typeof v === 'object') leafs(v, pre.concat(k), out); else out.push(pre.concat(k)); } return out; };
        for (let it = 0; it < 40; it++) {
          const o = JSON.parse(base), ps = leafs(o, [], []);
          for (let m = 0, mm = 1 + Math.floor(rnd() * 4); m < mm; m++) { const p = pick(ps); let t = o; for (let i = 0; i < p.length - 1 && t != null; i++) t = t[p[i]]; if (t == null || typeof t !== 'object') continue; t[p[p.length - 1]] = pick([null, 0, 5, -3, '', 'x', true, [], {}]); }
          total++;
          try { P = normalize(o); reindex(); renderAll(); } catch (e) { bad++; if (!first) first = String(e).slice(0, 100); }
        }
      }
      return { bad, total, first };
    });
    ok(fz.bad === 0, `${fz.total} случайно испорченных проектов нормализуются и рисуются без исключений`, fz);
    ok(errors.length === 0, 'ошибок в консоли нет (устойчивая загрузка)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 4) заголовок вкладки ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const t0 = await ev(() => ({ title: document.title, name: P.name }));
    ok(t0.title === t0.name + ' — Карта новеллы', 'при открытии заголовок вкладки: «Название проекта — Карта новеллы»', t0);
    await ev(() => { P.name = 'Моя «новелла»'; commit(true); });
    ok(await ev(() => document.title) === 'Моя «новелла» — Карта новеллы', 'смена названия проекта меняет заголовок вкладки', await ev(() => document.title));
    await ev(() => setLang('en'));
    ok(await ev(() => document.title) === 'Моя «новелла» — Story Map', 'английский интерфейс: «… — Story Map»', await ev(() => document.title));
    await ev(() => { setLang('ru'); P.name = '   '; commit(true); });
    ok(await ev(() => document.title) === 'Карта новеллы', 'пустое название проекта: просто «Карта новеллы»', await ev(() => document.title));
    await ev(() => { P.name = 'ы'.repeat(200); commit(true); });
    const L = await ev(() => document.title.length);
    ok(L <= 60 + ' — Карта новеллы'.length, 'длинное название обрезано до 60 знаков', L);
    await ev(() => { P = normalize({ name: 'Другой проект', nodes: [], edges: [] }); reindex(); resetHistory(); onProjectReplaced(); });
    ok(await ev(() => document.title) === 'Другой проект — Карта новеллы', 'замена проекта (открыть, импорт) меняет заголовок', await ev(() => document.title));
    const src = require('fs').readFileSync(require('path').resolve(__dirname, '..', 'src', 'app.js'), 'utf8');
    ok(/function updateDocTitle\(\)\s*\{\s*if \(\(typeof DESK/.test(src), 'в программе для компьютера заголовок не трогаем (его ведёт оболочка): в коде есть проверка DESK');
    ok(errors.length === 0, 'ошибок в консоли нет (заголовок)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 5) окно случайных событий на большой карте ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; uiCfg().mode = 'pro'; buildChrome(); renderAll(); });
    const closeAll = () => ev(async () => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise(r => setTimeout(r, 150)); MODALS.length = 0; document.querySelectorAll('.backdrop').forEach(b => b.remove()); });
    const small = await ev(async () => { RNT_ENV = null; openRandomTest(); await new Promise(r => setTimeout(r, 1500)); const sc = document.querySelector('#rnt-scan'); return { n: P.nodes.length, btn: !!document.querySelector('#rnt-scan-load'), scan: sc ? sc.textContent.slice(0, 60) : null }; });
    ok(!small.btn && small.scan && /операц/.test(small.scan), 'маленький проект (' + small.n + ' блоков): список случайных операций читается сам, кнопки нет', small);
    await closeAll();
    await ev(() => { for (let i = 0; i < 160; i++) P.nodes.push(normalize({ nodes: [{ id: 'n_pad' + i, type: 'note', title: 'Заметка ' + i, x: (i % 20) * 60, y: 800 + Math.floor(i / 20) * 60 }] }).nodes[0]); reindex(); commit(true); RNT_ENV = null; });
    const big = await ev(async () => {
      const t0 = performance.now(); openRandomTest(); const t1 = performance.now() - t0; await new Promise(r => setTimeout(r, 400));
      return { n: P.nodes.length, ms: Math.round(t1), btn: !!document.querySelector('#rnt-scan-load'), hint: (document.querySelector('#rnt-scan .rnt-hint') || {}).textContent || '', env: !!RNT_ENV, go: !!document.querySelector('#rnt-go') };
    });
    ok(big.n >= 150 && big.btn && /не читается при открытии/.test(big.hint), 'большая карта (' + big.n + ' блоков): вместо списка кнопка «Прочитать сценарий» и пояснение', big);
    ok(!big.env, 'при открытии окна сценарий не читался (кэш пуст через 0,4 с)', big);
    ok(big.go, 'кнопка «Проверить» на месте', big);
    await ev(() => document.querySelector('#rnt-scan-load').click());
    const loaded = await ev(async () => { for (let i = 0; i < 80; i++) { await new Promise(r => setTimeout(r, 100)); if (!document.querySelector('#rnt-scan-load') && RNT_ENV) break; } const sc = document.querySelector('#rnt-scan'); return { env: !!RNT_ENV, btn: !!document.querySelector('#rnt-scan-load'), scan: sc ? sc.textContent.slice(0, 70) : null, status: (document.querySelector('#rnt-status') || {}).textContent }; });
    ok(loaded.env && !loaded.btn && loaded.scan && /операц/.test(loaded.scan), 'по кнопке сценарий читается и появляется список случайных операций', loaded);
    ok(!loaded.status, 'строка состояния «Готовлю сценарий…» после чтения убрана', loaded.status);
    await closeAll();
    /* второй раз кэш готов: окно открывается со списком сразу */
    const again = await ev(async () => { openRandomTest(); await new Promise(r => setTimeout(r, 300)); return { btn: !!document.querySelector('#rnt-scan-load'), scan: !!document.querySelector('#rnt-scan') }; });
    ok(!again.btn && again.scan, 'пока проект не менялся, повторное открытие сразу показывает список (кэш)', again);
    await closeAll();
    /* «Проверить» без предварительного чтения работает */
    await ev(() => { RNT_ENV = null; });
    const go = await ev(async () => { openRandomTest(); await new Promise(r => setTimeout(r, 200)); document.querySelector('#rnt-go').click(); for (let i = 0; i < 150; i++) { await new Promise(r => setTimeout(r, 100)); if (document.querySelector('#rnt-cards')) break; } return { cards: !!document.querySelector('#rnt-cards'), btn: !!document.querySelector('#rnt-scan-load'), warn: (document.querySelector('.bs-hint.warn') || {}).textContent || '' }; });
    ok(go.cards && !go.btn, '«Проверить» на большой карте без чтения: проверка проходит, кнопка чтения не мешает', go);
    ok(errors.length === 0, 'ошибок в консоли нет (случайные события)', errors.slice(0, 3));
    await close();
  }

  /* ====================== 6) выпуск ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const info = await ev(() => ({ ver: typeof APP_VERSION === 'string' ? APP_VERSION : '' }));
    const num = +(info.ver.split('.')[2] || 0);
    ok(/^1\.7\.\d+$/.test(info.ver) && num >= 81, 'версия страницы не ниже 1.7.81', info.ver);
    const fs = require('fs'), path = require('path');
    const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
    const e = cl.find(x => x.v === '1.7.81');
    ok(e && e.fix.length === 5, 'в журнале изменений 1.7.81 ровно пять пунктов', e && e.fix.length);
    ok(e && e.fix.every(p => p[0] && p[1] && !/[А-Яа-яЁё]/.test(p[1])), 'у каждого пункта есть русский и английский текст, английский без русских букв', e && e.fix.filter(p => !p[1] || /[А-Яа-яЁё]/.test(p[1])));
    const help = fs.readFileSync(path.resolve(__dirname, '..', 'src', 'helptools.js'), 'utf8');
    ok(help.includes('История, названия окон, испорченные проекты (1.7.81)') && help.includes('History, window names, damaged projects (1.7.81)'), 'в справке есть абзац про 1.7.81 (русский и английский)');
    const notes = fs.readFileSync(path.resolve(__dirname, '..', 'release-notes.md'), 'utf8');
    ok(/^## Карта новеллы 1\.7\.\d+/m.test(notes) && notes.includes('оболочка осталась 1.7.41'), 'в заметках к выпуску 1.7.81 сказано, что новый установщик не нужен', notes.slice(0, 80));
    const vj = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'version.json'), 'utf8'));
    ok(vj.update >= 81 && vj.shell === 41, 'version.json: страница 81, оболочка 41', vj);
    ok(errors.length === 0, 'ошибок в консоли нет (выпуск)', errors.slice(0, 3));
    await close();
  }

  done([]);
})().catch(e => { console.error(e); process.exit(1); });
