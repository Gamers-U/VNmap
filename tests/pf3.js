'use strict';
/* Клавиатура, озвучивание, планшет (1.7.78), пять улучшений:
   1) меню работают с клавиатуры: стрелки, Home/End, Enter и пробел, → и ← для подменю, первая буква, Esc, Tab; роли menu/menuitem; курсор возвращается на кнопку, откуда меню открыли;
   2) пока окно открыто, Tab и Shift+Tab ходят по кругу внутри него (aria-modal), редакторы, которым нужен Tab, его не теряют;
   3) всплывающие сообщения озвучиваются (status, а долгие — alert) и не пропадают, пока на них мышь или курсор клавиатуры;
   4) планшет (768 px): строки «Сводки» реестра не обрезаются, «Редактор текста» не растягивается скрытыми шторками;
   5) кнопки выбора (сегменты, фишки, вкладки справки) и переключатели слоёв на панели сообщают состояние «нажата» (aria-pressed).
   Запуск: python3 build.py && node tests/pf3.js */
const { launch, ok, done } = require('./lib');

(async () => {
  /* ====================== 1) меню ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; });
    await ev(() => {
      window.__log = [];
      const a = document.createElement('button'); a.id = 'm-anchor'; a.textContent = 'Меню'; document.body.append(a);
      const inp = document.createElement('input'); inp.id = 'm-inp'; document.body.append(inp);
      a.onclick = () => menuAt(a, [
        { label: 'Первый', onClick: () => window.__log.push('first') },
        { label: 'Второй', disabled: true, onClick: () => window.__log.push('second') },
        { sep: true },
        { label: 'Третий', sub: [{ label: 'Вложенный А', onClick: () => window.__log.push('A') }, { label: 'Вложенный Б', onClick: () => window.__log.push('B') }] },
        { label: 'Четвёртый', onClick: () => window.__log.push('fourth') }
      ]);
      window.__cur = () => { const a = document.activeElement; return a ? (a.classList.contains('mi') ? (a.querySelector('.mi-l') || a).textContent : a.id || a.className || a.tagName) : null; };
      window.__open = () => !!document.querySelector('.pop .menu');
    });
    const key = k => page.keyboard.press(k);
    const cur = () => ev(() => window.__cur());
    const openKb = async () => { await key('Shift'); await ev(() => document.getElementById('m-anchor').focus()); await key('Enter'); await page.waitForTimeout(80); };

    console.log('— меню: роли');
    await openKb();
    const roles = await ev(() => {
      const box = document.querySelector('.pop .menu'), items = [...box.querySelectorAll('.mi')];
      return { menu: box.getAttribute('role'), items: items.map(x => x.getAttribute('role') + '/' + x.getAttribute('tabindex')), dis: items[1].getAttribute('aria-disabled'), sep: !!box.querySelector('[role=separator]'), sub: items[2].getAttribute('aria-haspopup') };
    });
    ok(roles.menu === 'menu' && roles.items.every(x => x === 'menuitem/-1') && roles.dis === 'true' && roles.sep && roles.sub === 'menu', 'меню: роли menu, menuitem, separator, у недоступного aria-disabled, у подменю aria-haspopup', roles);

    console.log('— меню: открыто с клавиатуры');
    ok((await cur()) === 'Первый', 'при открытии с клавиатуры курсор сразу на первом пункте', await cur());
    await key('ArrowDown'); ok((await cur()) === 'Третий', '↓ пропускает недоступный пункт', await cur());
    await key('ArrowDown'); ok((await cur()) === 'Четвёртый', '↓ идёт дальше', await cur());
    await key('ArrowDown'); ok((await cur()) === 'Первый', '↓ с последнего переходит на первый', await cur());
    await key('ArrowUp'); ok((await cur()) === 'Четвёртый', '↑ с первого переходит на последний', await cur());
    await key('Home'); ok((await cur()) === 'Первый', 'Home — первый пункт', await cur());
    await key('End'); ok((await cur()) === 'Четвёртый', 'End — последний пункт', await cur());
    await ev(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'т', bubbles: true, cancelable: true }))); ok((await cur()) === 'Третий', 'первая буква («т») ведёт на «Третий»', await cur());
    await key('ArrowRight'); await page.waitForTimeout(60);
    const sub1 = await ev(() => ({ cur: window.__cur(), sub: !!document.querySelector('.sub-pop .menu') }));
    ok(sub1.sub && sub1.cur === 'Вложенный А', '→ открывает подменю, курсор на его первом пункте', sub1);
    await key('ArrowDown'); ok((await cur()) === 'Вложенный Б', '↓ внутри подменю', await cur());
    await key('ArrowLeft'); await page.waitForTimeout(40);
    const sub2 = await ev(() => ({ cur: window.__cur(), sub: !!document.querySelector('.sub-pop .menu'), menu: window.__open() }));
    ok(!sub2.sub && sub2.cur === 'Третий' && sub2.menu, '← закрывает подменю и возвращает курсор на «Третий»', sub2);
    await key('ArrowRight'); await page.waitForTimeout(60); await key('Escape'); await page.waitForTimeout(40);
    const sub3 = await ev(() => ({ cur: window.__cur(), sub: !!document.querySelector('.sub-pop .menu'), menu: window.__open() }));
    ok(!sub3.sub && sub3.menu && sub3.cur === 'Третий', 'Esc в подменю закрывает только его', sub3);
    await key('Escape'); await page.waitForTimeout(60);
    const esc = await ev(() => ({ menu: window.__open(), cur: window.__cur(), log: window.__log.length }));
    ok(!esc.menu && esc.cur === 'm-anchor' && esc.log === 0, 'Esc закрывает меню, курсор возвращается на кнопку, ничего не выполнено', esc);

    console.log('— меню: Enter, пробел, Tab');
    await openKb(); await key('Enter'); await page.waitForTimeout(60);
    const en = await ev(() => ({ menu: window.__open(), cur: window.__cur(), log: window.__log.slice() }));
    ok(!en.menu && en.cur === 'm-anchor' && en.log.length === 1 && en.log[0] === 'first', 'Enter выполняет пункт один раз, меню закрыто, курсор на кнопке', en);
    await openKb(); await key('End'); await key(' '); await page.waitForTimeout(60);
    const sp = await ev(() => ({ menu: window.__open(), log: window.__log.slice() }));
    ok(!sp.menu && sp.log.join() === 'first,fourth', 'пробел тоже выполняет пункт', sp);
    await openKb(); await key('ArrowDown'); await key('Enter'); await page.waitForTimeout(60);
    const sb = await ev(() => ({ cur: window.__cur(), sub: !!document.querySelector('.sub-pop .menu') }));
    ok(sb.sub && sb.cur === 'Вложенный А', 'Enter на пункте с подменю открывает его и ставит курсор внутрь', sb);
    await key('Enter'); await page.waitForTimeout(60);
    const sb2 = await ev(() => ({ menu: window.__open(), sub: !!document.querySelector('.sub-pop'), log: window.__log.slice() }));
    ok(!sb2.menu && !sb2.sub && sb2.log.join() === 'first,fourth,A', 'Enter во вложенном пункте выполняет его и закрывает всё меню', sb2);
    await openKb(); await key('Tab'); await page.waitForTimeout(60);
    const tb = await ev(() => ({ menu: window.__open(), inPop: !!document.activeElement.closest('.pop') }));
    ok(!tb.menu && !tb.inPop, 'Tab закрывает меню и уводит курсор дальше', tb);

    console.log('— меню: открыто мышью');
    await ev(() => { document.activeElement.blur(); });
    await page.click('#m-anchor'); await page.waitForTimeout(80);
    const mo = await ev(() => ({ cls: document.activeElement.className, isItem: document.activeElement.classList.contains('mi'), menu: window.__open() }));
    ok(mo.menu && !mo.isItem && /\bmenu\b/.test(mo.cls), 'при открытии мышью курсор на самом меню, ни один пункт не подсвечен', mo);
    await key('ArrowDown'); ok((await cur()) === 'Первый', '↓ на меню, открытом мышью, ведёт на первый пункт', await cur());
    await key('Escape'); await page.waitForTimeout(40);
    ok(await ev(() => window.__cur()) === 'm-anchor', 'Esc возвращает курсор на кнопку', await cur());
    await page.click('#m-anchor'); await page.waitForTimeout(60); await page.click('.pop .menu .mi:nth-child(5)'); await page.waitForTimeout(60);
    const mc = await ev(() => ({ menu: window.__open(), log: window.__log.slice(-1)[0] }));
    ok(!mc.menu && mc.log === 'fourth', 'щелчок мышью по пункту работает как раньше', mc);

    console.log('— меню: клавиши не уходят на карту');
    const mv = await ev(async () => {
      setProject(emptyProject()); const n = addNodeAtCenter('scene'); reindex(); renderAll();
      const nd = P.nodes[P.nodes.length - 1]; setSel(new Set([nd.id]));
      const x0 = nd.x, y0 = nd.y;
      document.getElementById('m-anchor').focus(); document.getElementById('m-anchor').click(); await new Promise(r => setTimeout(r, 80));
      return { x0, y0, id: nd.id };
    });
    for (let i = 0; i < 3; i++) await key('ArrowDown'); await key('ArrowRight'); await key('ArrowLeft');
    const mv2 = await ev(id => { const nd = nodeById(id); return { x: nd.x, y: nd.y }; }, mv.id);
    ok(mv2.x === mv.x0 && mv2.y === mv.y0, 'стрелки в открытом меню не двигают выбранный блок на карте', { mv, mv2 });
    await key('Escape');

    console.log('— всплывающая панель с полем: не перехватывается');
    const pp = await ev(async () => {
      const a = document.getElementById('m-anchor'); const inp = h('input', { id: 'pop-inp', value: 'abc' });
      popover(a, h('div', {}, inp)); await new Promise(r => setTimeout(r, 60));
      const before = document.activeElement === a;
      inp.focus(); inp.setSelectionRange(1, 1);
      return { before };
    });
    await key('ArrowRight'); await key('Tab');
    const pp2 = await ev(() => ({ open: !!document.querySelector('.pop #pop-inp'), pos: (document.getElementById('pop-inp') || {}).selectionStart }));
    ok(pp.before && pp2.open && pp2.pos === 2, 'обычная панель с полем: курсор не отбирается, стрелки идут в поле, Tab её не закрывает', { pp, pp2 });
    await ev(() => closePopover());

    console.log('— контекстное меню: курсор возвращается в поле');
    const cx = await ev(async () => {
      const inp = document.getElementById('m-inp'); inp.value = 'текст'; inp.focus();
      showMenu(200, 200, [{ label: 'Копировать', onClick: () => { } }, { label: 'Вставить', onClick: () => { } }]);
      await new Promise(r => setTimeout(r, 60));
      return { onMenu: !!document.activeElement.closest('.pop') };
    });
    await key('Escape'); await page.waitForTimeout(40);
    const cx2 = await ev(() => document.activeElement.id);
    ok(cx.onMenu && cx2 === 'm-inp', 'контекстное меню берёт курсор, после Esc он возвращается в поле, где стоял', { cx, cx2 });
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== 2) окна держат Tab ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; window.prompt = () => ''; window.alert = () => { }; uiCfg().mode = 'pro'; buildChrome(); });
    const key = k => page.keyboard.press(k);
    const inCard = () => ev(() => { const ms = document.querySelectorAll('.modal'), m = ms[ms.length - 1]; const a = document.activeElement; return !!(m && a && m.contains(a)); });
    const curId = () => ev(() => document.activeElement && (document.activeElement.id || document.activeElement.getAttribute('role') || document.activeElement.tagName));

    console.log('— окна: Tab по кругу');
    await ev(() => {
      window.__m = openModal({ build: m => h('div', {}, h('div', { class: 'm-head' }, h('div', { class: 'm-title' }, 'Круг')),
        h('button', { id: 'c1', class: 'btn' }, 'один'), h('button', { id: 'cx', class: 'btn', disabled: true }, 'выкл'), h('button', { id: 'ch', class: 'btn', style: { display: 'none' } }, 'скрыт'),
        h('button', { id: 'cv', class: 'btn', style: { visibility: 'hidden' } }, 'невидим'), h('input', { id: 'c2' }), h('button', { id: 'c3', class: 'btn' }, 'три')) });
    });
    await page.waitForTimeout(150);
    ok((await curId()) === 'dialog', 'после открытия курсор на самом окне', await curId());
    await key('Tab'); ok((await curId()) === 'c1', 'Tab с окна — на первый элемент', await curId());
    await key('Tab'); ok((await curId()) === 'c2', 'Tab пропускает недоступные, скрытые и невидимые', await curId());
    await key('Tab'); ok((await curId()) === 'c3', 'Tab — на последний', await curId());
    await key('Tab'); ok((await curId()) === 'c1', 'Tab с последнего возвращает на первый, а не уходит на карту', await curId());
    await key('Shift+Tab'); ok((await curId()) === 'c3', 'Shift+Tab с первого — на последний', await curId());
    await ev(() => document.activeElement.blur()); await key('Shift+Tab');
    ok((await curId()) === 'c3' && await inCard(), 'если курсор оказался вне окна, Shift+Tab возвращает его на последний элемент окна', await curId());
    await ev(() => { document.getElementById('c1').focus(); document.getElementById('c1').blur(); document.body.focus(); }); await key('Tab');
    ok((await curId()) === 'c1', 'если курсор был на странице, Tab ставит его на первый элемент окна', await curId());

    console.log('— окна: два окна, пустое окно, редактор с Tab');
    await ev(() => {
      window.__m2 = openModal({ build: m => h('div', {}, h('div', { class: 'm-title' }, 'Верхнее'), h('button', { id: 'u1', class: 'btn' }, 'а'), h('button', { id: 'u2', class: 'btn' }, 'б')) });
    });
    await page.waitForTimeout(150);
    await key('Tab'); await key('Tab'); await key('Tab');
    const two = await ev(() => { const ms = document.querySelectorAll('.modal'), top = ms[ms.length - 1]; return { n: ms.length, inTop: top.contains(document.activeElement), id: document.activeElement.id }; });
    ok(two.n === 2 && two.inTop, 'с двумя окнами Tab ходит только по верхнему', two);
    await ev(() => window.__m2.close()); await page.waitForTimeout(300);
    await key('Tab');
    ok(await inCard(), 'после закрытия верхнего окна круг снова в нижнем', await curId());
    await ev(() => { window.__m.close(); });
    await page.waitForTimeout(120);
    await ev(() => { window.__e = openModal({ build: m => h('div', {}, h('div', { class: 'm-title' }, 'Пустое'), h('p', {}, 'только текст')) }); });
    await page.waitForTimeout(150);
    await key('Tab');
    ok((await curId()) === 'dialog' && await inCard(), 'в окне без кнопок и полей курсор остаётся на окне', await curId());
    await ev(() => window.__e.close()); await page.waitForTimeout(100);
    await ev(() => {
      window.__t = openModal({ build: m => h('div', {}, h('div', { class: 'm-title' }, 'Редактор'), h('button', { id: 't1', class: 'btn' }, 'до'),
        h('textarea', { id: 'tx', onkeydown: e => { if (e.key === 'Tab') { e.preventDefault(); const t = e.target; t.setRangeText('\t', t.selectionStart, t.selectionEnd, 'end'); } } })) });
    });
    await page.waitForTimeout(150);
    await ev(() => document.getElementById('tx').focus()); await key('Tab');
    const ta = await ev(() => ({ id: document.activeElement.id, val: document.getElementById('tx').value }));
    ok(ta.id === 'tx' && ta.val === '\t', 'поле, которое само забирает Tab (отступ), его не теряет: курсор не перескакивает', ta);
    await ev(() => window.__t.close()); await page.waitForTimeout(100);

    console.log('— окна: свёрнутые блоки');
    await ev(() => {
      window.__dt = openModal({ build: m => h('div', {}, h('div', { class: 'm-title' }, 'Со свёрнутым блоком'), h('button', { id: 'd1', class: 'btn' }, 'раз'),
        h('details', { id: 'dt' }, h('summary', { id: 'ds' }, 'ещё'), h('button', { id: 'd2', class: 'btn' }, 'внутри'))) });
    });
    await page.waitForTimeout(150);
    await ev(() => document.getElementById('ds').focus()); await key('Tab');
    ok((await curId()) !== 'd2' && await inCard() && (await curId()) === 'd1', 'кнопка в свёрнутом блоке не считается последней: с заголовка блока Tab идёт по кругу на первый', await curId());
    await key('Shift+Tab');
    ok((await curId()) === 'ds' && await inCard(), 'Shift+Tab с первого возвращает на заголовок свёрнутого блока', await curId());
    await ev(() => { document.getElementById('dt').open = true; }); await ev(() => document.getElementById('ds').focus()); await key('Tab');
    ok((await curId()) === 'd2', 'раскрытый блок: Tab с заголовка идёт на кнопку внутри', await curId());
    await key('Tab'); ok((await curId()) === 'd1', 'после раскрытого блока круг замыкается', await curId());
    await ev(() => window.__dt.close()); await page.waitForTimeout(100);

    console.log('— окна: меню внутри окна');
    await ev(() => {
      window.__mm = openModal({ build: m => h('div', {}, h('div', { class: 'm-title' }, 'С меню'),
        h('button', { id: 'mb', class: 'btn', onclick: ev => menuAt(ev.currentTarget, [{ label: 'Пункт', onClick: () => { } }]) }, 'меню'), h('button', { id: 'mn', class: 'btn' }, 'дальше')) });
    });
    await page.waitForTimeout(150);
    await ev(() => document.getElementById('mb').focus()); await key('Enter'); await page.waitForTimeout(80);
    const m1 = await ev(() => ({ menu: !!document.querySelector('.pop .menu'), cur: document.activeElement.classList.contains('mi') }));
    await key('Tab'); await page.waitForTimeout(60);
    const m2 = await ev(() => ({ menu: !!document.querySelector('.pop .menu'), id: document.activeElement.id }));
    ok(m1.menu && m1.cur && !m2.menu && m2.id === 'mn', 'меню в окне: Tab закрывает его, курсор идёт на следующий элемент окна', { m1, m2 });
    await ev(() => window.__mm.close()); await page.waitForTimeout(100);

    console.log('— окна: настоящие окна программы');
    for (const title of ['Настройки', 'Реестр: Файлы', 'Справка', 'Играть', 'Резервные копии…', 'Литературный анализ…']) {
      const r = await ev(async t => {
        const c = palCommands().find(x => x.title === t); if (!c) return { missing: t };
        await c.run(); await new Promise(r => setTimeout(r, 700)); return { ok: true };
      }, title);
      let out = 0, n = 0;
      for (let i = 0; i < 36; i++) { await key(i % 9 === 8 ? 'Shift+Tab' : 'Tab'); n++; if (!(await inCard())) out++; }
      ok(!r.missing && out === 0, '«' + title + '»: ' + n + ' нажатий Tab/Shift+Tab, курсор ни разу не ушёл из окна', { r, out });
      await ev(() => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); await page.waitForTimeout(150);
    }
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== 3) сообщения ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    console.log('— сообщения: озвучивание');
    const r = await ev(() => {
      toast('Сохранено'); const a = document.querySelector('.toast'); const o = { r1: a.getAttribute('role') };
      toast('Не вышло записать', 4200); const b = document.querySelector('.toast'); o.r2 = b.getAttribute('role'); o.n = document.querySelectorAll('.toast').length;
      return o;
    });
    ok(r.r1 === 'status' && r.r2 === 'alert' && r.n === 1, 'обычное сообщение — status, долгое (ошибка) — alert, старое заменяется новым', r);
    const ra = await ev(() => { toastAct('Файлы не найдены', 'Показать', () => { }, 8000); const a = document.querySelector('.toast').getAttribute('role'); toastUndo('Удалено'); return { a, u: document.querySelector('.toast').getAttribute('role'), n: document.querySelectorAll('.toast').length }; });
    ok(ra.a === 'status' && ra.u === 'status' && ra.n === 1, 'сообщения с кнопками («Показать», «Отменить») тоже озвучиваются (status) и сменяют друг друга', ra);

    console.log('— сообщения: не пропадают под мышью и в фокусе');
    await ev(() => { toastAct('Правки не записались', 'Скачать копию', () => { }, 700); });
    await page.waitForTimeout(150);
    await page.hover('.toast');
    await page.waitForTimeout(1300);
    ok(await ev(() => !!document.querySelector('.toast')), 'пока мышь на сообщении, оно остаётся дольше срока', null);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(600);
    ok(await ev(() => !!document.querySelector('.toast')), 'после ухода мыши остаётся ещё немного (не меньше 1,5 с)', null);
    await page.waitForTimeout(2300);
    ok(await ev(() => !document.querySelector('.toast')), 'затем исчезает', null);
    await ev(() => { toastAct('Сообщение', 'Кнопка', () => { }, 600); });
    await page.waitForTimeout(100);
    await ev(() => document.querySelector('.toast button').focus());
    await page.waitForTimeout(1200);
    ok(await ev(() => !!document.querySelector('.toast button')), 'пока курсор клавиатуры на кнопке в сообщении, оно остаётся', null);
    await ev(() => document.activeElement.blur());
    await page.waitForTimeout(2300);
    ok(await ev(() => !document.querySelector('.toast')), 'курсор ушёл — сообщение исчезает', null);
    await ev(() => { toast('Быстрое', 500); });
    await page.waitForTimeout(1100);
    ok(await ev(() => !document.querySelector('.toast')), 'обычное сообщение исчезает в срок, как раньше', null);
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== 5) состояния кнопок ====================== */
  {
    const { page, errors, close } = await launch();
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => { window.confirm = () => true; uiCfg().mode = 'pro'; buildChrome(); });
    await page.waitForTimeout(300);
    console.log('— состояния: группы выбора');
    const g = await ev(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const host = document.createElement('div'); document.body.append(host);
      host.innerHTML = '<div class="seg" id="g1"><button class="on">Таблица</button><button>Выжимка</button></div>' +
        '<div class="seg" id="g2"><button>Один</button><button>Два</button></div>' +
        '<div class="pal-chips" id="g3"><button class="pal-chip on">Все</button><button class="pal-chip">Ошибки</button></div>' +
        '<div class="seg" id="g4"><button class="on" aria-pressed="false" id="own">Своё</button><button role="tab" aria-selected="true" id="tabb">Вкладка</button></div>';
      await wait(300);
      const st = id => [...document.querySelectorAll('#' + id + ' > button')].map(b => b.getAttribute('aria-pressed'));
      const o = { g1: st('g1'), g2: st('g2'), g3: st('g3'), own: document.getElementById('own').getAttribute('aria-pressed'), tab: document.getElementById('tabb').getAttribute('aria-pressed') };
      const b = document.querySelectorAll('#g1 > button'); b[0].classList.remove('on'); b[1].classList.add('on'); await wait(60);
      o.g1b = st('g1');
      document.querySelectorAll('#g3 > button')[0].classList.remove('on'); document.querySelectorAll('#g3 > button')[1].classList.add('on'); await wait(60);
      o.g3b = st('g3');
      host.remove();
      return o;
    });
    ok(g.g1.join() === 'true,false' && g.g3.join() === 'true,false', 'у кнопок выбора aria-pressed: включена true, остальные false', g);
    ok(g.g1b.join() === 'false,true' && g.g3b.join() === 'false,true', 'состояние идёт за классом on при переключении на месте', g);
    ok(g.g2.every(x => x === null), 'группа, где ничего не выбрано, не размечается (там могут быть обычные кнопки)', g);
    ok(g.own === 'false' && g.tab === null, 'у кнопок со своим состоянием и у вкладок ничего не переписывается', g);

    console.log('— состояния: слои на панели');
    const tb = await ev(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const o = {}; const b = BTN.echo;
      S.echo = true; b.classList.add('on'); await wait(60); o.on = b.getAttribute('aria-pressed');
      b.click(); await wait(80); o.afterClick = { s: S.echo, ap: b.getAttribute('aria-pressed') };
      b.click(); await wait(80); o.afterClick2 = { s: S.echo, ap: b.getAttribute('aria-pressed') };
      return o;
    });
    ok(tb.on === 'true' && tb.afterClick.s === false && tb.afterClick.ap === 'false' && tb.afterClick2.s === true && tb.afterClick2.ap === 'true', 'кнопка слоя «Эхо выборов» сообщает состояние и меняет его вместе с включением', tb);
    const plain = await ev(() => { const bs = [...document.querySelectorAll('.tbn')].filter(b => !b.classList.contains('on') && b !== BTN.echo && b !== BTN.jumps); return { n: bs.length, marked: bs.filter(b => b.hasAttribute('aria-pressed')).length }; });
    ok(plain.n > 3 && plain.marked === 0, 'обычные кнопки панели (не переключатели) не получают состояния (' + plain.n + ' шт.)', plain);

    console.log('— состояния: окна программы');
    const hp = await ev(async () => {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const c = palCommands().find(x => x.title === 'Справка'); await c.run(); await wait(600);
      const tabs = [...document.querySelectorAll('.help-nav > button')];
      const o = { n: tabs.length, pressed: tabs.filter(t => t.getAttribute('aria-pressed') === 'true').length, on: tabs.filter(t => t.classList.contains('on')).length, same: tabs.every(t => (t.getAttribute('aria-pressed') === 'true') === t.classList.contains('on')) };
      if (tabs[3]) { tabs[3].click(); await wait(200); const t2 = [...document.querySelectorAll('.help-nav > button')]; o.after = t2.map(t => t.getAttribute('aria-pressed')).join(','); o.afterOn = t2.map(t => t.classList.contains('on') ? 'true' : 'false').join(','); }
      return o;
    });
    ok(hp.n >= 4 && hp.pressed === 1 && hp.on === 1 && hp.same, 'вкладки справки: ровно одна нажата, как класс on', hp);
    ok(hp.after && hp.after === hp.afterOn, 'после выбора другой вкладки состояние переехало', hp);
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== 4) планшет ====================== */
  {
    const { page, errors, close } = await launch({ w: 768, h: 1024 });
    const ev = (f, a) => page.evaluate(f, a);
    await ev(() => {
      window.confirm = () => true; window.prompt = () => ''; window.alert = () => { };
      setProject(emptyProject());
      rpiApply(rpiBuild([{ name: 'game/script.rpy', text: 'define e = Character("Эйлин")\nlabel start:\n    scene bg park\n    show eileen happy\n    play music "theme.ogg"\n    e "Привет"\n    return\n' }], { arrows: false }), { layout: true });
      reindex(); renderAll();
    });
    console.log('— планшет 768 px: «Сводка» реестра');
    await ev(async () => { const c = palCommands().find(x => x.title === 'Реестр: Сводка'); await c.run(); await new Promise(r => setTimeout(r, 700)); });
    const rs = await ev(() => {
      const m = document.querySelector('.modal'), mr = m.getBoundingClientRect(), rows = [...m.querySelectorAll('.rs-r')];
      const bad = rows.filter(r => [...r.querySelectorAll('button, .rs-tag, select, input')].some(x => { const b = x.getBoundingClientRect(); return b.width && (b.right > mr.right + 1 || b.right > innerWidth + 1); }));
      return { rows: rows.length, bad: bad.length, acs: m.querySelectorAll('.rs-ac button').length, cols: rows[0] ? getComputedStyle(rows[0]).gridTemplateColumns.split(' ').length : 0 };
    });
    ok(rs.rows >= 3 && rs.acs >= 3 && rs.bad === 0, 'строки сводки (' + rs.rows + ' шт.) и кнопки «В реестр» помещаются в окно', rs);
    await ev(() => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); await page.waitForTimeout(150);
    console.log('— планшет 768 px: «Редактор текста»');
    await ev(async () => { const c = palCommands().find(x => x.title === 'Редактор текста…'); await c.run(); await new Promise(r => setTimeout(r, 900)); });
    const te = await ev(() => {
      const m = document.querySelector('.modal'), body = document.querySelector('.te-body');
      m.scrollLeft = 500; const sl = m.scrollLeft; m.scrollLeft = 0;
      return { sw: m.scrollWidth, cw: m.clientWidth, sl, bodyOv: getComputedStyle(body).overflowX };
    });
    ok(te.sw <= te.cw + 1 && te.sl === 0, 'скрытые шторки не растягивают окно: прокрутки вбок нет', te);
    await ev(() => { for (let k = 0; k < 6; k++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }); await page.waitForTimeout(150);
    console.log('— планшет: ширина 1280 не изменилась');
    await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(200);
    await ev(async () => { const c = palCommands().find(x => x.title === 'Реестр: Сводка'); await c.run(); await new Promise(r => setTimeout(r, 700)); });
    const wd = await ev(() => { const r = document.querySelector('.rs-r'); return { cols: r ? getComputedStyle(r).gridTemplateColumns.split(' ').length : 0 }; });
    ok(wd.cols === 4, 'на широком экране строка сводки по-прежнему в четыре колонки', wd);
    ok(!errors.some(e => /pageerror/.test(e)), 'ошибок страницы нет', errors.slice(0, 3));
    await close();
  }

  /* ====================== справка и журнал ====================== */
  {
    const { page, close } = await launch();
    console.log('— справка и журнал изменений');
    const info = await page.evaluate(() => {
      const e = CHANGELOG.find(x => x.v === '1.7.78'), html = document.documentElement.innerHTML;
      return { ver: APP_VERSION, entry: !!e, n: e ? e.fix.length : 0, pair: e ? e.fix.every(p => p.length === 2 && p[0] && p[1]) : false, enNoCyr: e ? e.fix.every(p => !/[А-Яа-яЁё]/.test(p[1])) : false,
        ru: html.includes('Клавиатура и озвучивание (1.7.78)'), en: html.includes('Keyboard and screen readers (1.7.78)') };
    });
    ok(/^1\.7\.\d+$/.test(info.ver) && +info.ver.split('.')[2] >= 78, 'версия страницы не ниже 1.7.78', info);
    ok(info.entry && info.n === 5 && info.pair && info.enNoCyr, 'в журнале изменений ровно пять пар русский/английский текст', info);
    ok(info.ru && info.en, 'справка: абзацы про клавиатуру и озвучивание (RU/EN)', info);
    await close();
  }

  done([]);
})().catch(e => { console.error(e); process.exit(2); });
