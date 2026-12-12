'use strict';
/* Скорость анализа, телефон, названия для читалок и окна как диалоги (1.7.77), пять улучшений:
   1) анализ переменных и переходов запоминает разбор каждого текста: после правки одной главы читается только она, результат тот же;
   2) на узком экране (360 px) шапки реестров, команда, «Играть», «Редактор кода» и окна настроек не вылезают за край;
   3) «Редактор кода» на телефоне начинается со скрытым списком файлов, после выбора файла список убирается, в пустом окне есть кнопка «Показать список файлов»;
   4) у кнопок-значков, переключателей и полей без подписи появляются названия (из подсказки или текста строки) — для программ чтения с экрана;
   5) окна открываются как диалоги: role=dialog, название из заголовка, курсор клавиатуры возвращается туда, откуда окно открыли.
   Запуск: python3 build.py && node tests/pf2.js */
const { launch, ok, done } = require('./lib');

(async () => {
  const L = (...a) => a.join('\n');

  /* ====================== 1) память разбора ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    const load = text => ev(t => {
      window.confirm = () => true;
      setProject(emptyProject()); rpiApply(rpiBuild([{ name: 'game/script.rpy', text: t }], { arrows: false }), { layout: true });
      reindex(); renderAll();
      return P.nodes.length;
    }, text);
    // отпечаток всего, что считают анализы: ссылки, достижимость, имена, переходы
    await ev(() => {
      window.__sig = () => {
        const FA = flagAnalysis(), JA = jumpAnalysis();
        const ids = P.nodes.map(n => n.id), ix = new Map(ids.map((id, i) => [id, i]));
        const nx = x => ix.get(x.id);
        const links = FA.links.map(l => ix.get(l.from) + '>' + ix.get(l.to) + ':' + (l.bad ? 1 : 0) + ':' + l.names.join(',')).sort().join('|');
        let reach = ''; for (const a of ids) { const R = FA.reach(a); reach += ix.get(a) + ':' + ids.filter(b => R.has(b)).map(b => ix.get(b)).join(',') + ';'; }
        const names = [...FA.names.values()].map(r => [r.name, r.setters.map(x => nx(x.node) + ':' + x.via + ':' + x.val + ':' + x.py).join(','), r.users.map(x => nx(x.node) + ':' + x.cond).join(','), r.hint].join('#')).sort().join('|');
        const decl = [...FA.declared].sort().join(',');
        const jl = JA.links.map(l => ix.get(l.from) + '>' + ix.get(l.to) + ':' + l.items.map(it => [it.stmt, it.to, it.conds.join('/'), it.branch, it.line, it.text, ix.get(it.toNode.id)].join(';')).join('~')).sort().join('|');
        return JSON.stringify({ links, reach, names, decl, jl });
      };
      // «с нуля»: забыть всё запомненное и пересчитать
      window.__cold = () => { SCRIPT_MEMO.clear(); SCRIPT_MEMO_LEN = 0; reindex(); return window.__sig(); };
    });
    const game = (() => {
      const o = ['default gate = 0', 'default lamp = False', 'define e = Character("Эйлин")'];
      for (let i = 0; i < 14; i++) {
        o.push('label c' + i + ':');
        if (i % 3 === 0) o.push('    $ gate = ' + i);
        if (i % 4 === 1) o.push('    $ lamp = True');
        if (i % 2 === 0) o.push('    if gate > 3:', '        jump c' + ((i + 3) % 14), '    elif lamp:', '        call c' + ((i + 5) % 14), '    else:', '        jump c' + ((i + 1) % 14));
        else o.push('    menu:', '        "Идти":', '            jump c' + ((i + 2) % 14), '        "Остаться" if lamp:', '            call c' + ((i + 7) % 14));
        o.push('    return');
      }
      return o.join('\n');
    })();

    console.log('— память разбора: те же результаты, что при чтении с нуля');
    const n = await load(game);
    ok(n >= 10, 'проект собран (' + n + ' блоков)', n);
    const cold1 = await ev(() => window.__cold());
    const warm1 = await ev(() => { reindex(); return window.__sig(); });
    const parsed = JSON.parse(cold1);
    ok(parsed.jl.length > 100 && parsed.links.length > 5 && parsed.names.length > 10, 'в проекте есть переходы, связи и переменные для сравнения', { jl: parsed.jl.length, links: parsed.links.length });
    ok(cold1 === warm1, 'повторный пересчёт из памяти даёт тот же отпечаток, что чтение с нуля', { same: cold1 === warm1 });

    const edit = await ev(() => {
      const nd = P.nodes.find(x => x.files && x.files.length), f = nd.files[0], old = f.script;
      f.script = old + '\n$ extra_flag = 1\nif extra_flag:\n    jump ' + (P.nodes.find(x => x !== nd).title) + '\n';
      reindex();
      const sizeBefore = SCRIPT_MEMO.size;
      const warm = window.__sig();
      const sizeAfter = SCRIPT_MEMO.size;
      const cold = window.__cold();
      return { same: warm === cold, hasNew: JSON.parse(warm).names.includes('extra_flag'), grew: sizeAfter, sizeBefore };
    });
    ok(edit.same && edit.hasNew, 'после правки одной главы результат из памяти равен чтению с нуля, новая переменная видна', edit);
    ok(edit.grew <= edit.sizeBefore + 1 + 2, 'правка добавила в память только свой текст, остальные главы не перечитывались', edit);

    const edit2 = await ev(() => {
      const nd = P.nodes.find(x => x.files && x.files.length), f = nd.files[0];
      f.script = String(f.script).replace(/jump /g, 'call '); reindex();
      const warm = window.__sig(); const cold = window.__cold();
      return { same: warm === cold };
    });
    ok(edit2.same, 'замена jump → call: память и чтение с нуля совпадают', edit2);

    const lang = await ev(() => {
      const first = jumpAnalysis().links.flatMap(l => l.items).find(i => i.conds.length);
      const ru = first && first.conds.join('|');
      const was = S.lang; const other = was === 'ru' ? 'en' : 'ru'; setLang(other);
      const second = jumpAnalysis().links.flatMap(l => l.items).find(i => i.conds.length);
      const o = second && second.conds.join('|'); const memoLang = SCRIPT_MEMO_LANG;
      setLang(was);
      return { ru, other: o, memoLang, was, back: jumpAnalysis().links.flatMap(l => l.items).find(i => i.conds.length).conds.join('|') };
    });
    ok(lang.memoLang && lang.ru === lang.back, 'после смены языка и возврата подписи условий те же (память не липнет к чужому языку)', lang);

    console.log('— общие переменные (persistent) не берутся из памяти');
    await load(L('default seen = False', 'label a:', '    $ persistent.seen = True', '    return', 'label b:', '    if persistent.seen:', '        pass', '    return'));
    const pers = await ev(() => {
      const count = () => { const FA = flagAnalysis(); const r = FA.names.get('seen'); return { has: !!r, setters: r ? r.setters.length : 0, users: r ? r.users.length : 0 }; };
      const none = count();
      P.vars.push({ id: uid('v'), name: 'seen', value: 'False', notes: '', values: [], persist: true }); reindex();
      const withP = count();
      const warmP = window.__sig(); const coldP = window.__cold();
      P.vars.pop(); reindex();
      const back = count();
      return { none, withP, back, samePersist: warmP === coldP };
    });
    ok(pers.withP.has && pers.withP.setters >= 1 && pers.withP.users >= 1, 'с общей переменной persistent.seen анализ видит запись и проверку', pers);
    ok(pers.samePersist, 'с общими переменными память и чтение с нуля дают то же', pers);
    ok(JSON.stringify(pers.back) === JSON.stringify(pers.none), 'после удаления общей переменной результат такой же, как был (память не испорчена)', pers);

    console.log('— первая строка кода блока (nodeIsHook)');
    const hook = await ev(() => {
      const nd = t => ({ files: [{ script: t }] });
      return {
        crlf: nodeIsHook(nd('# заметка\r\n\r\n  \r\nlabel splashscreen:\r\n    return')),
        comments: nodeIsHook(nd('\n\n# one\n  # two\nlabel after_load:\n    return')),
        plain: nodeIsHook(nd('label chapter_one:\n    return')),
        empty: nodeIsHook(nd('')), blank: nodeIsHook(nd('   \n \n')), none: nodeIsHook({ files: [] }),
        first1: firstCodeLine('a\nb'), first2: firstCodeLine('\n\n  x = 1  \n'), first3: firstCodeLine('# a\r\n# b'), first4: firstCodeLine('\r\n\r\nz')
      };
    });
    ok(hook.crlf && hook.comments, 'метка-хук находится после пустых строк и комментариев, в том числе с CRLF', hook);
    ok(!hook.plain && !hook.empty && !hook.blank && !hook.none, 'обычная метка и пустые тексты не считаются хуком', hook);
    ok(hook.first1 === 'a' && hook.first2 === '  x = 1  ' && hook.first3 === undefined && hook.first4 === 'z', 'firstCodeLine отдаёт первую непустую строку не-комментарий', hook);
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== 2–3) телефон ====================== */
  {
    const { page, errors, close } = await launch({ w: 360, h: 740 });
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => {
      window.confirm = () => true; window.prompt = () => ''; window.alert = () => { };
      setProject(emptyProject());
      rpiApply(rpiBuild([{ name: 'game/script.rpy', text: 'label start:\n    "Привет"\n    return\n' }], { arrows: false }), { layout: true });
      reindex(); renderAll();
      // проверка окна: влезает ли оно и всё ли в нём видно
      window.__fit = async title => {
        const c = palCommands().find(x => x.title === title); if (!c) return { missing: title };
        await c.run(); await new Promise(r => setTimeout(r, 500));
        const vw = innerWidth, vh = innerHeight, ms = [...document.querySelectorAll('.modal')], m = ms[ms.length - 1];
        if (!m) return { none: title };
        const mr = m.getBoundingClientRect(), bad = [];
        for (const el of m.querySelectorAll('button, input, select, textarea, .btn')) {
          const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
          const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
          let p = el.parentElement, cut = false;
          while (p && p !== document.body) { const pr = p.getBoundingClientRect(); const ov = getComputedStyle(p).overflowX; if (r.right > pr.right + 2 && (ov === 'hidden' || ov === 'clip')) { cut = true; break; } if (ov === 'auto' || ov === 'scroll') break; p = p.parentElement; }
          if (cut || r.right > vw + 2 || r.left < -2) bad.push((el.textContent || el.getAttribute('data-tip') || el.id || el.tagName).trim().slice(0, 24));
        }
        const res = { w: Math.round(mr.width), vw, left: Math.round(mr.left), right: Math.round(mr.right), bottom: Math.round(mr.bottom), vh, hs: m.scrollWidth - m.clientWidth, bad };
        return res;
      };
      window.__closeAll = () => { for (let i = 0; i < 6; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); };
    });
    console.log('— телефон 360 px: окна влезают');
    for (const title of ['Реестр: Спрайты', 'Реестр: Участники', 'Настройки', 'Резервные копии…', 'Реестр: Файлы', 'Реестр: Переменные']) {
      const r = await ev(t => window.__fit(t), title);
      ok(!r.missing && !r.none && r.left >= -1 && r.right <= r.vw + 1 && r.bottom <= r.vh + 1 && r.hs <= 2 && r.bad.length === 0, '«' + title + '»: влезает по ширине, всё видно', r);
      await ev(() => window.__closeAll()); await page.waitForTimeout(150);
    }
    // шапка реестра: кнопки «Добавить» и поле поиска переносятся, а не прячутся
    await ev(() => palCommands().find(x => x.title === 'Реестр: Участники').run()); await page.waitForTimeout(400);
    const reg = await ev(() => {
      const top = document.querySelector('.modal .reg-top'); if (!top) return { none: true };
      const cs = getComputedStyle(top), kids = [...top.querySelectorAll('button')].filter(b => b.getBoundingClientRect().width);
      return { wrap: cs.flexWrap, n: kids.length, inside: kids.every(b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; }) };
    });
    ok(reg.wrap === 'wrap' && reg.n >= 1 && reg.inside, 'шапка реестра переносится строками, кнопки на экране', reg);
    await ev(() => window.__closeAll()); await page.waitForTimeout(150);

    console.log('— телефон: «Играть»');
    await ev(() => palCommands().find(x => x.title === 'Играть').run()); await page.waitForTimeout(900);
    const pl = await ev(() => {
      const head = document.querySelector('.pl-head'); if (!head) return { none: true };
      const bs = [...head.querySelectorAll('.btn')].filter(b => b.getBoundingClientRect().width);
      const spans = [...head.querySelectorAll('.btn:not(.icon) span')].filter(s => getComputedStyle(s).display !== 'none' && s.getBoundingClientRect().width);
      const hr = head.getBoundingClientRect();
      return { n: bs.length, inside: bs.every(b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth + 1 && r.left >= -1; }), spans: spans.length, hs: head.scrollWidth - head.clientWidth, hw: Math.round(hr.width) };
    });
    ok(!pl.none && pl.n >= 3 && pl.inside && pl.hs <= 2, 'шапка плеера: все кнопки на экране', pl);
    ok(pl.spans === 0, 'в шапке плеера на телефоне остались одни значки (подписи спрятаны)', pl);
    await ev(() => window.__closeAll()); await page.waitForTimeout(200);

    console.log('— телефон: «Редактор кода»');
    await ev(() => { ccAdd({ name: 'extra', text: 'label extra:\n    return\n', silent: true }); ccAdd({ name: 'second', text: 'define x = 1\n', silent: true }); });
    await ev(() => openIde()); await page.waitForTimeout(900);
    const ide1 = await ev(() => {
      const side = document.querySelector('.ide-side'), m = document.querySelector('.modal.ide-m'), mr = m ? m.getBoundingClientRect() : null;
      const heads = m ? [...m.querySelectorAll('.m-head .btn')].filter(x => x.getBoundingClientRect().width) : [];
      const st = document.querySelector('.ide-status'), sb = document.getElementById('ide-side');
      const sbr = sb && sb.getBoundingClientRect();
      return { side: !!side, hidden: side && side.classList.contains('hide'), tabs: document.querySelectorAll('.ide-tab').length,
        fits: mr && mr.right <= innerWidth + 1 && mr.left >= -1, headOk: heads.length >= 1 && heads.every(x => { const r = x.getBoundingClientRect(); return r.right <= innerWidth + 1; }), hs: m ? m.scrollWidth - m.clientWidth : 99,
        stripOk: st && getComputedStyle(st).overflowX === 'auto' && getComputedStyle(st).flexWrap !== 'wrap' && sbr && sbr.right <= innerWidth && !!document.querySelector('.ide-status .ide-sr') };
    });
    ok(ide1.side && ide1.hidden && ide1.tabs === 1, 'на телефоне список файлов сначала закрыт, первый файл открыт', ide1);
    ok(ide1.fits && ide1.headOk && ide1.hs <= 2, 'окно редактора и его шапка влезают в экран, окно не прокручивается вбок', ide1);
    ok(ide1.stripOk, 'строка состояния не переносится и прокручивается, кнопка списка файлов на виду', ide1);
    await ev(() => document.querySelector('.ide-tab .ide-tx').click()); await page.waitForTimeout(300);
    const ide1b = await ev(() => { const e = document.querySelector('.ide-empty'), b = document.querySelector('.ide-empty-files'); return { tabs: document.querySelectorAll('.ide-tab').length, empty: !!e && getComputedStyle(e).display !== 'none', btn: !!b && getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().width > 0 }; });
    ok(ide1b.tabs === 0 && ide1b.empty && ide1b.btn, 'в пустом окне есть кнопка «Показать список файлов»', ide1b);
    await ev(() => document.querySelector('.ide-empty-files').click()); await page.waitForTimeout(250);
    const ide2 = await ev(() => { const side = document.querySelector('.ide-side'); return { shown: side && !side.classList.contains('hide'), rows: document.querySelectorAll('.ide-virt').length }; });
    ok(ide2.shown && ide2.rows >= 2, 'кнопка открывает список файлов (' + ide2.rows + ' файла)', ide2);
    await ev(() => document.querySelectorAll('.ide-virt')[1].click()); await page.waitForTimeout(500);
    const ide3 = await ev(() => { const side = document.querySelector('.ide-side'); return { hidden: side && side.classList.contains('hide'), tabs: document.querySelectorAll('.ide-tab').length }; });
    ok(ide3.hidden && ide3.tabs === 1, 'после выбора файла список убирается, файл открыт во вкладке', ide3);
    await ev(() => document.getElementById('ide-side').click()); await page.waitForTimeout(150);
    const ide4 = await ev(() => !document.querySelector('.ide-side').classList.contains('hide'));
    ok(ide4, 'кнопка в строке состояния возвращает список', ide4);
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }
  {
    const { page, errors, close } = await launch({ w: 1400, h: 900 });
    const ev = (f, a) => page.evaluate(f, a);
    console.log('— компьютер: список файлов открыт сразу');
    await ev(() => { window.confirm = () => true; ccAdd({ name: 'extra', text: 'label extra:\n    return\n', silent: true }); ccAdd({ name: 'second', text: 'define x = 1\n', silent: true }); });
    await ev(() => openIde()); await page.waitForTimeout(900);
    const d = await ev(() => { const side = document.querySelector('.ide-side'), b = document.querySelector('.ide-empty-files'), st = document.querySelector('.ide-status'); return { open: side && !side.classList.contains('hide'), btn: b ? getComputedStyle(b).display : 'нет', stOv: st && getComputedStyle(st).overflowX, mapShown: !!document.getElementById('ide-map') && getComputedStyle(document.getElementById('ide-map')).display !== 'none' }; });
    ok(d.open && d.btn === 'none', 'на широком экране список файлов открыт, кнопки «Показать список» не видно', d);
    ok(d.stOv !== 'auto', 'на широком экране строка состояния как была (без прокрутки)', d);
    await ev(() => document.querySelectorAll('.ide-virt')[1].click()); await page.waitForTimeout(400);
    const d2 = await ev(() => !document.querySelector('.ide-side').classList.contains('hide'));
    ok(d2, 'после выбора файла на широком экране список остаётся', d2);
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== 4) названия для читалок ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; uiCfg().mode = 'pro'; buildChrome(); });
    await page.waitForTimeout(400);
    console.log('— названия: кнопки-значки главного окна');
    const tb = await ev(() => {
      const bs = [...document.querySelectorAll('button')].filter(b => b.getAttribute('data-tip') && !(b.textContent || '').trim() && b.getBoundingClientRect().width);
      const bad = bs.filter(b => b.getAttribute('aria-label') !== b.getAttribute('data-tip') && !b.getAttribute('aria-label')).map(b => b.id || b.className);
      return { n: bs.length, bad: bad.slice(0, 6), nbad: bad.length };
    });
    ok(tb.n >= 8 && tb.nbad === 0, 'у всех кнопок-значков с подсказкой есть название (' + tb.n + ' шт.)', tb);

    console.log('— названия: новые элементы подхватываются, чужие названия не трогаются');
    const dyn = await ev(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const host = document.createElement('div'); host.id = 'a11y-host'; document.body.append(host);
      host.innerHTML = '<button id="t1" data-tip="Закрыть вкладку"></button>' +
        '<button id="t2" data-tip="Подсказка" aria-label="Своё название"></button>' +
        '<button id="t3" data-tip="Подсказка"> Текст </button>' +
        '<div class="row"><span>Показывать сетку</span><button id="t4" class="switch" role="switch"></button></div>' +
        '<div class="row"><span>Выбор цвета</span><select id="t5"><option>a</option></select></div>' +
        '<div class="row"><span>Число шагов</span><input id="t6" type="number"></div>' +
        '<label>Имя <input id="t7"></label>' +
        '<div class="row"><span>Подпись</span><input id="t8" placeholder="введите имя"></div>' +
        '<div><input id="t9"></div>' +
        '<div class="row"><span>Заголовок</span><button id="t10" class="btn"></button></div>';
      await wait(300);
      const g = id => document.getElementById(id), a = id => g(id).getAttribute('aria-label');
      const o = { t1: a('t1'), t2: a('t2'), t3: a('t3'), t4: a('t4'), t5: a('t5'), t6: a('t6'), t7: a('t7'), t8: a('t8'), t9: a('t9'), t10: a('t10') };
      g('t1').setAttribute('data-tip', 'Закрыть всё'); await wait(30); o.t1b = a('t1');
      g('t1').removeAttribute('data-tip'); await wait(30); o.t1c = a('t1');
      host.remove();
      return o;
    });
    ok(dyn.t1 === 'Закрыть вкладку', 'кнопка без текста получает название из подсказки', dyn);
    ok(dyn.t1b === 'Закрыть всё' && dyn.t1c === null, 'название следует за подсказкой, а без подсказки пропадает', dyn);
    ok(dyn.t2 === 'Своё название' && dyn.t3 === null, 'своё название и кнопка с текстом не меняются', dyn);
    ok(dyn.t4 === 'Показывать сетку' && dyn.t5 === 'Выбор цвета' && dyn.t6 === 'Число шагов', 'переключатель, список и поле называются по тексту строки', dyn);
    ok(dyn.t7 === null && dyn.t8 === null, 'поле внутри label и поле с подсказкой в самом поле остаются как были', dyn);
    ok(dyn.t9 === null && dyn.t10 === null, 'если рядом нет подходящего текста, название не придумывается', dyn);

    console.log('— названия: окна целиком');
    const names = ['Настройки', 'Реестр: Файлы', 'Реестр: Переменные', 'Резервные копии…', 'Литературный анализ…', 'Озвучка…', 'Играть'];
    for (const title of names) {
      const r = await ev(async title => {
        const c = palCommands().find(x => x.title === title); if (!c) return { missing: title };
        await c.run(); await new Promise(r => setTimeout(r, 800));
        const ms = [...document.querySelectorAll('.modal')], m = ms[ms.length - 1]; if (!m) return { none: title };
        const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width && r.height && cs.visibility !== 'hidden' && cs.display !== 'none'; };
        const named = el => el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || (el.textContent || '').trim() || el.closest('label') || (el.id && document.querySelector('label[for="' + el.id + '"]')) || (/^(INPUT|TEXTAREA)$/.test(el.tagName) && el.getAttribute('placeholder'));
        const btn = [...m.querySelectorAll('button')].filter(vis).filter(b => !named(b));
        const fld = [...m.querySelectorAll('input:not([type=hidden]):not([type=file]), select, textarea')].filter(vis).filter(f => !named(f));
        const count = m.querySelectorAll('button, input, select, textarea').length;
        return { count, btn: btn.length, btnEx: btn.slice(0, 3).map(b => b.id || b.className), fld: fld.length, fldEx: fld.slice(0, 3).map(b => b.id || b.className) };
      }, title);
      ok(!r.missing && !r.none && r.btn === 0 && r.fld === 0, '«' + title + '»: все видимые кнопки и поля с названием (' + (r.count || 0) + ' элементов)', r);
      await ev(() => { for (let i = 0; i < 6; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); await page.waitForTimeout(150);
    }
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== 5) окна как диалоги ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; });
    console.log('— окна: роль, название, возврат курсора');
    const r = await ev(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const mk = (title, extra) => openModal({ build: m => h('div', {}, h('div', { class: 'm-head' }, h('div', { class: 'm-title' }, title)), extra ? extra(m) : null, h('button', { class: 'btn', id: 'dlg-ok' }, 'Ладно')) });
      const o = {};
      const opener = document.createElement('button'); opener.id = 'op1'; opener.textContent = 'Открыть'; document.body.append(opener); opener.focus();
      const m = mk('Проверочное окно');
      o.role = m.card.getAttribute('role'); o.label = m.card.getAttribute('aria-label'); o.tab = m.card.tabIndex;
      await wait(150);
      o.cardFocus = document.activeElement === m.card;
      o.notOpener = document.activeElement !== opener;
      m.close(); await wait(30);
      o.back = document.activeElement === opener;

      // курсор уже в поле окна: не отбирается
      opener.focus();
      let inp; const m2 = mk('Окно с полем', () => { inp = h('input', { id: 'dlg-in' }); return inp; });
      inp.focus(); await wait(150);
      o.keepField = document.activeElement === inp;
      m2.close(); await wait(30);
      o.back2 = document.activeElement === opener;

      // курсор ушёл в другое место: возвращать нечего
      const other = document.createElement('input'); other.id = 'other'; document.body.append(other);
      opener.focus(); const m3 = mk('Третье окно'); await wait(150);
      other.focus(); m3.close(); await wait(30);
      o.keepOther = document.activeElement === other;

      // кнопка, откуда открыли, пропала: без ошибки
      const gone = document.createElement('button'); document.body.append(gone); gone.focus();
      const m4 = mk('Четвёртое окно'); await wait(100); gone.remove();
      let err = ''; try { m4.close(); } catch (e) { err = String(e); }
      o.goneOk = !err;

      // окно без заголовка: названия нет, роль есть
      const m5 = openModal({ build: () => h('div', {}, h('button', { class: 'btn' }, 'Один')) });
      o.noTitle = m5.card.getAttribute('aria-label'); o.noTitleRole = m5.card.getAttribute('role'); m5.close();
      // два окна друг на друге: закрытие верхнего возвращает курсор в нижнее
      opener.focus();
      const a = mk('Нижнее'); await wait(120);
      const bb = mk('Верхнее'); await wait(120);
      bb.close(); await wait(30);
      o.stack = document.activeElement === a.card || a.card.contains(document.activeElement);
      a.close(); await wait(30);
      o.stackBack = document.activeElement === opener;
      other.remove(); opener.remove();
      return o;
    });
    ok(r.role === 'dialog' && r.label === 'Проверочное окно' && r.tab === -1, 'окно — диалог с названием из заголовка', r);
    ok(r.cardFocus && r.notOpener, 'курсор клавиатуры переходит на окно (не остаётся на кнопке под ним)', r);
    ok(r.back && r.back2, 'после закрытия курсор возвращается на ту кнопку, откуда окно открыли', r);
    ok(r.keepField, 'курсор, уже стоящий в поле окна, не отбирается', r);
    ok(r.keepOther, 'если курсор ушёл в другое поле, при закрытии его не трогают', r);
    ok(r.goneOk, 'если кнопки-источника уже нет, закрытие проходит без ошибок', r);
    ok(r.noTitle === null && r.noTitleRole === 'dialog', 'окно без заголовка остаётся диалогом без выдуманного названия', r);
    ok(r.stack && r.stackBack, 'два окна друг на друге: курсор возвращается по цепочке', r);

    console.log('— окна: клавиши работают как раньше');
    const k = await ev(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const o = {};
      const n0 = MODALS.length;
      openModal({ build: m => h('div', {}, h('div', { class: 'm-title' }, 'Окно Esc'), h('button', { class: 'btn' }, 'x')) });
      await wait(150); o.opened = MODALS.length === n0 + 1;
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await wait(50); o.escClosed = MODALS.length === n0;
      // Enter на источнике открывает окно один раз, повторный Enter на окне не открывает второе
      let opens = 0; const b = document.createElement('button'); b.textContent = 'Открыть окно'; b.onclick = () => { opens++; openModal({ build: () => h('div', {}, h('div', { class: 'm-title' }, 'Один раз'), h('button', { class: 'btn' }, 'ок')) }); };
      document.body.append(b); b.focus(); b.click(); await wait(150);
      document.activeElement && document.activeElement.click && document.activeElement === b && b.click();   // курсор больше не на кнопке-источнике
      o.opens = opens; o.modals = MODALS.length - n0; o.onB = document.activeElement === b;
      for (const m of MODALS.slice()) m.close(); b.remove();
      return o;
    });
    ok(k.opened && k.escClosed, 'Esc закрывает окно, на которое перешёл курсор', k);
    ok(!k.onB && k.opens === 1 && k.modals === 1, 'курсор ушёл с кнопки: Enter/пробел не откроют второе окно', k);
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== справка и журнал ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    console.log('— справка и журнал изменений');
    const info = await ev(() => {
      const e = CHANGELOG.find(x => x.v === '1.7.77'), html = document.documentElement.innerHTML;
      return { ver: APP_VERSION, entry: !!e, n: e ? e.fix.length : 0, pair: e ? e.fix.every(p => p.length === 2 && p[0] && p[1]) : false, enNoCyr: e ? e.fix.every(p => !/[А-Яа-яЁё]/.test(p[1])) : false,
        ru: html.includes('Телефон, клавиатура и читалки с экрана (1.7.77)'), en: html.includes('Phone, keyboard and screen readers (1.7.77)'),
        ruIde: html.includes('убирается после выбора файла (1.7.77)'), enIde: html.includes('hides after a file is picked (1.7.77)') };
    });
    ok(/^1\.7\.(\d+)$/.test(info.ver) && +info.ver.split('.')[2] >= 77, 'версия страницы не старше 1.7.77', info);
    ok(info.entry && info.n === 5 && info.pair && info.enNoCyr, 'в журнале изменений ровно пять пар русский/английский текст', info);
    ok(info.ru && info.en && info.ruIde && info.enIde, 'справка: абзацы про телефон, клавиатуру и читалки (RU/EN) и строка про редактор кода', info);
    await close();
  }

  done([]);
})().catch(e => { console.error(e); process.exit(2); });
