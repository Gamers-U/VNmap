'use strict';
/* «Настоящие игры» и плеер, одиннадцатый пакет (1.7.75), пять улучшений плеера:
   1) with в python-блоках: with открыто() as имя, несколько менеджеров, __enter__ / __exit__ у своих классов;
   2) дыры языка: «;» между операторами, «\» внутри python-блока, «\"» в сырой строке r"…", ключи-кортежи d["a", 1], словарь {**a, **b}, понятные тексты вместо ошибок JS;
   3) тише каскад: объект, который не удалось создать, остаётся заглушкой и сообщается одной строкой; имя transform можно передать в python-код; ещё заглушки Ren'Py;
   4) живое поле ввода: renpy.input спрашивает игрока (в плеере — окошко с полем), а не подставляет «Игрок»;
   5) NVL-страницы: персонажи kind=nvl копят строки на странице до nvl clear.
   Запуск: python3 build.py && node tests/rw11.js */
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);
  const play = (src, opt) => ev(([s, o]) => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: s }]);
    const g = new PlGame(prog, Object.assign({ maxSteps: 5000 }, o || {}));
    let e = g.begin('start'); const says = []; let n = 0;
    while (e && (e.type === 'say' || e.type === 'pause') && n++ < 200) { if (e.type === 'say') says.push(e.text); e = g.advance(); }
    const vars = {};
    for (const k of Object.keys(g.vars)) { try { vars[k] = JSON.parse(JSON.stringify(g.vars[k], (kk, v) => v instanceof Map ? Object.fromEntries(v) : v instanceof Set ? [...v] : v)); } catch (x) { vars[k] = '<цикл>'; } }
    return { says, end: e && e.type, err: e && e.text, warns: prog.warns.concat(g.warns), vars, uv: g.userVars().map(x => x[0]) };
  }, [src, opt]);
  const L = (...a) => a.join('\n');

  console.log('— with в python-блоках');
  const w1 = await play(L('init python:', '    class Box:', '        def __init__(self, log):', '            self.log = log', '        def __enter__(self):', '            self.log.append("in")', '            return self',
    '        def __exit__(self, a, b, c):', '            self.log.append("out")', '            return False', '        def say(self):', '            return "hi"',
    'default log = []', 'label start:', '    python:', '        with Box(log) as b:', '            r = b.say()', '            log.append(r)', '    return'));
  ok(JSON.stringify(w1.vars.log) === '["in","hi","out"]' && w1.vars.r === 'hi' && w1.warns.length === 0, 'with со своим классом: __enter__, тело, __exit__, имя после as', w1);
  const w2 = await play(L('init python:', '    class Quiet:', '        def __enter__(self):', '            return self', '        def __exit__(self, t, v, tb):', '            return True',
    'label start:', '    python:', '        a = 1', '        with Quiet():', '            a = 2', '            raise ValueError("x")', '            a = 3', '        b = a', '    return'));
  ok(w2.vars.b === 2 && w2.warns.length === 0, '__exit__ вернул True: ошибка внутри with подавлена, остальной код идёт дальше', w2);
  const w3 = await play(L('init python:', '    class T:', '        def __init__(self, n, log):', '            self.n = n', '            self.log = log', '        def __enter__(self):', '            self.log.append("+" + self.n)', '            return self',
    '        def __exit__(self, *a):', '            self.log.append("-" + self.n)', 'default log = []', 'label start:', '    python:', '        with T("a", log) as x, T("b", log) as y:', '            log.append(x.n + y.n)', '        with T("c", log):', '            pass',
    '    return'));
  ok(JSON.stringify(w3.vars.log) === '["+a","+b","ab","-b","-a","+c","-c"]', 'несколько менеджеров: закрываются в обратном порядке, одна строка «with T() :», тело pass', w3);
  const w4 = await play(L('label start:', '    python:', '        with open("x.txt") as f:', '            t = f.read()', '    python:', '        with renpy.file("y.txt") as g:', '            u = 1', '        v = 5', '    "[v]"', '    return'));
  ok(w4.says[0] === '5' && w4.warns.some(w => /open/.test(w)) && !w4.warns.some(w => /не поддерживается/.test(w)), 'with open(…) в плеере: файлов нет — одно замечание про open, остальной код работает, «with не поддерживается» нет', w4);
  const w5 = await play(L('init python:', '    class C:', '        def __init__(self):', '            self.n = 0', '        def __enter__(self):', '            return self', '        def __exit__(self, *a):', '            self.n += 100', 'default c = C()', 'default out = 0',
    'label start:', '    python:', '        for i in range(5):', '            with c:', '                if i == 3:', '                    break', '                out += 1', '    return'));
  ok(w5.vars.out === 3 && JSON.stringify(w5.vars.c).includes('"n":400'), 'break внутри with выходит из цикла, а __exit__ всё равно вызывается', w5);

  console.log('— дыры языка');
  const s1 = await play(L('label start:', '    python:', '        a = 1; b = 2; c = a + b', '        if c == 3: d = 10; e2 = 20', '        for i in range(3): a += i; b += 1', '    "[a] [b] [c] [d] [e2]"', '    $ x = 1; y = 2', '    "[x][y]"', '    return'));
  ok(s1.says[0] === '4 5 3 10 20' && s1.says[1] === '12' && s1.warns.length === 0, '«;» между операторами: в python-блоке, после «if …:», после «for …:» и в строке с $', s1);
  const s2 = await play(L('init python:', '    pat = r"(?P<w>\\b(\\$|[a-z]+)\\b)" + \\', '        r"|(?P<s>\\"([^\\"]|\\\\.)*\\")" + \\', '        r"|(?P<c>#.*)"', '    total = 1 + \\', '        2 + \\', '        3',
    'label start:', '    python:', '        n = len(pat)', '        t = total', '    "[n] [t]"', '    return'));
  ok(s2.warns.length === 0 && /^\d+ 6$/.test(s2.says[0]), 'сырая строка r"…\\"…" и «\\» в конце строки внутри init python: склеиваются, строка не обрывается на \\"', s2);
  const s3 = await play(L('define cfg = {}', 'init python:', '    m = {}', '    m["a", True, False] = 1', '    m["b", 2] = 5', '    m["a", True, False] += 4', '    first = {**{"x": 1}, **{"y": 2}, "z": 3}', '    merged = {**first, "x": 9}',
    'label start:', '    python:', '        k = m["a", True, False]', '        has = ("b", 2) in m', '        g = m.get(("b", 2), 0)', '        n = len(m)', '        mm = merged', '        del m["b", 2]', '        n2 = len(m)', '    return'));
  ok(s3.vars.k === 5 && s3.vars.has === true && s3.vars.g === 5 && s3.vars.n === 2 && s3.vars.n2 === 1 && JSON.stringify(s3.vars.mm) === '{"x":9,"y":2,"z":3}' && s3.warns.length === 0, 'ключ-кортеж d["a", 1] читается, меняется, ищется через in/get/del; {**a, **b} раскрывает словари', s3);
  const s4 = await play(L('label start:', '    python:', '        import os', '        p = os.path.join(None, "a")', '    $ q = 7', '    "[q]"', '    return'));
  ok(s4.says[0] === '7' && s4.warns.length >= 1 && s4.warns.every(w => !/Cannot read|properties of/.test(w)), 'внутренняя ошибка JS не показывается: вместо «Cannot read properties of null» понятный текст', s4);
  const s5 = await play(L('init python:', '    a = 1', '    q = 5 +', '    b = 2', 'label start:', '    "ok"', '    return'));
  ok(s5.says[0] === 'ok', 'сбой одной строки init python не лишает игру остального', s5);
  const s6 = await play(L('init python:', '    x = 1', '    y = 5 / 0', '    z = 3', 'label start:', '    "[z]"', '    return'));
  ok(s6.warns.some(w => /строка 3/.test(w) && /init python/.test(w)), 'замечание про init python называет строку оператора, который не выполнился', s6.warns);

  console.log('— тише каскад');
  const q1 = await play(L('init python:', '    class Ach:', '        def __init__(self, id):', '            self.id = id', '            self.t = Missing.Thing(1)', '        def grant(self):', '            return 1',
    'define first = Ach("a")', 'define second = Ach("b")', 'default solid = Ach("c")', 'label start:', '    $ first.grant()', '    $ second.grant()', '    $ solid.grant()', '    $ solid.t.update(5)', '    "[first.id]"', '    "дальше"', '    return'));
  ok(q1.says.length === 2 && q1.says[1] === 'дальше', 'объект не создался: игра идёт дальше', q1);
  ok(q1.warns.length === 1 && /объекты не созданы \(3\)/.test(q1.warns[0]) && /«first»/.test(q1.warns[0]) && /Missing/.test(q1.warns[0]), 'неудача создания объектов — одна строка с именами и причиной, а не по замечанию на каждый вызов', q1.warns);
  ok(!q1.uv.includes('first') && !q1.uv.includes('second'), 'заглушки не попадают в «Переменные»', q1.uv);
  const q2 = await play(L('init python:', '    class Ach:', '        def __init__(self, id):', '            self.id = id', 'default one = Ach("a")', 'label start:', '    "[one.id]"', '    return'));
  ok(q2.says[0] === 'a' && q2.warns.length === 0, 'удачно созданный объект работает как раньше', q2);
  const q3 = await play(L('transform genpos:', '    xalign 0.5', 'transform ripos(d=1):', '    xalign 0.9', 'init python:', '    class Spr:', '        def show(self, mood, pos):', '            return mood + "@" + str(pos is not None)', 'default hero = Spr()',
    'label start:', '    $ r = hero.show("idle", genpos)', '    $ r2 = hero.show("sad", ripos)', '    "[r] [r2]"', '    return'));
  ok(q3.says[0] === 'idle@True sad@True' && q3.warns.length === 0, 'имя transform из проекта годится как значение в python-коде (hero.show("idle", genpos)): «имя не определено» нет', q3);
  ok(!q3.uv.includes('genpos'), 'имена transform не попадают в «Переменные»', q3.uv);
  const q4 = await play(L('init python:', '    p = Placeholder(base="girl", text="x")', '    l = Live2D("a")', '    d = Drag(drag_name="a")', '    s = SpriteManager()', 'label start:', '    "ok"', '    return'));
  ok(q4.says[0] === 'ok' && q4.warns.length === 0, 'Placeholder, Live2D, Drag, SpriteManager — безвредные заглушки', q4);

  console.log('— живое поле ввода');
  const live = (src, answers) => ev(([s, ans]) => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: s }]);
    const g = new PlGame(prog, { maxSteps: 5000, liveInput: true });
    let e = g.begin('start'); const log = []; let ai = 0, n = 0;
    while (e && n++ < 60) {
      if (e.type === 'say') { log.push('say:' + e.text); e = g.advance(); }
      else if (e.type === 'input') { log.push('input:' + e.prompt + '|' + e.value + '|' + e.length); e = g.answerInput(ans[ai++] === undefined ? '' : ans[ai - 1]); }
      else break;
    }
    return { log, end: e && e.type, warns: prog.warns.concat(g.warns), vars: JSON.parse(JSON.stringify(g.vars, (k, v) => v instanceof Map ? Object.fromEntries(v) : v)), uv: g.userVars().map(x => x[0]) };
  }, [src, answers]);
  const i1 = await live(L('default name = "Аня"', 'default hits = 0', 'label start:', '    "Привет!"', '    python:', '        hits += 1', '        name = renpy.input("Как тебя зовут, [hits]?", default="Аня", length=12)', '        name = name.strip() or "Аня"',
    '    "Приятно, [name]. Счёт [hits]."', '    return'), ['  Боб ']);
  ok(JSON.stringify(i1.log) === '["say:Привет!","input:Как тебя зовут, 1?|Аня|12","say:Приятно, Боб. Счёт 1."]' && i1.warns.length === 0, 'renpy.input: плеер спрашивает игрока, ответ попадает в переменную, оператор до вопроса выполняется один раз (счёт 1), [hits] в вопросе подставлен', i1);
  const i2 = await live(L('default a = ""', 'default b = ""', 'label start:', '    python:', '        a = renpy.input("Имя?")', '        b = renpy.input("Фамилия?", "Иванов")', '    "[a] [b]"', '    return'), ['Ли', 'Вонг']);
  ok(JSON.stringify(i2.log) === '["input:Имя?||0","input:Фамилия?|Иванов|0","say:Ли Вонг"]', 'два вопроса в одном python-блоке: спрашивает по очереди, ответы не путаются', i2);
  const i3 = await live(L('define e = Character("Э")', 'default n = ""', 'label start:', '    e "один"', '    $ n = renpy.input("Имя?")', '    e "два [n]"', '    return'), ['Зоя']);
  ok(i3.log.join('/') === 'say:один/input:Имя?||0/say:два Зоя', 'вопрос между репликами', i3);
  const i4 = await ev(() => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: 'default n = ""\nlabel start:\n    "один"\n    $ n = renpy.input("Имя?")\n    "два [n]"\n    return' }]);
    const g = new PlGame(prog, { maxSteps: 5000, liveInput: true });
    let e = g.begin('start'); e = g.advance();
    const t1 = e.type, back1 = g.canBack;
    e = g.back(); const t2 = e.type + ':' + e.text;
    e = g.advance(); const t3 = e.type;
    e = g.answerInput('Ким'); const t4 = e.type + ':' + e.text;
    e = g.back(); const t5 = e.type + ':' + (e.text || '');
    return { t1, back1, t2, t3, t4, t5 };
  });
  ok(i4.t1 === 'input' && i4.back1 === true && i4.t2 === 'say:один' && i4.t3 === 'input' && i4.t4 === 'say:два Ким' && i4.t5 === 'input:Имя?', '«Назад» с вопроса возвращает к реплике, снова вперёд — вопрос задаётся заново; «Назад» с реплики после ответа — к вопросу', i4);
  const i5 = await play(L('default n = ""', 'label start:', '    python:', '        n = renpy.input("Имя?", default="Мира")', '    "[n]"', '    return'));
  ok(i5.says[0] === 'Мира' && i5.warns.length === 1 && /renpy\.input/.test(i5.warns[0]), 'без живого ввода (автопрогон, тесты) всё как раньше: подставляется значение по умолчанию и одно замечание', i5);
  const i6 = await live(L('label start:', '    python:', '        x = 1', '        renpy.notify("привет")', '        n = renpy.input("Имя?")', '    "[n]"', '    return'), ['Я']);
  ok(i6.log.join('/') === 'input:Имя?||0/say:Я', 'уведомление до вопроса не пропадает при повторном выполнении', i6);

  console.log('— страницы NVL');
  const nv = (src, picks) => ev(([s, pk]) => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: s }]);
    const g = new PlGame(prog, { maxSteps: 5000 });
    let e = g.begin('start'); const out = []; let n = 0;
    while (e && n++ < 40) {
      if (e.type === 'say') { out.push({ t: 'say', x: e.text, page: e.nvl ? e.nvl.map(y => y.text) : null }); e = g.advance(); }
      else if (e.type === 'menu') { out.push({ t: 'menu', page: e.page ? e.page.map(y => y.text) : null }); e = g.choose(0); }
      else break;
    }
    return { out, warns: prog.warns.concat(g.warns) };
  }, [src, picks]);
  const n1 = await nv(L('define n = Character("Нэнси", kind=nvl, color="#cc3333")', 'define p = Character("Пит")', 'label start:', '    n "Первая."', '    n "Вторая."', '    p "Обычная."', '    nvl clear', '    n "Новая страница."',
    '    menu:', '        "Да":', '            n "Ответ."', '    return'));
  const pg = n1.out.map(o => o.t + ':' + (o.page ? o.page.join('|') : '-'));
  ok(pg.join(' / ') === 'say:Первая. / say:Первая.|Вторая. / say:- / say:Новая страница. / menu:Новая страница. / say:Новая страница.|Ответ.' && n1.warns.length === 0, 'персонаж kind=nvl копит реплики на странице, обычная реплика страницу не трогает, «nvl clear» её очищает, а меню получает текущую страницу', pg);
  const n2 = await nv(L('define n = Character("Н", kind=nvl)', 'label start:', '    n "Раз"', '    extend " два"', '    n "Три"', '    return'));
  ok(n2.out.map(o => o.page.join('|')).join(' / ') === 'Раз / Раз два / Раз два|Три', 'extend дописывает последнюю строку страницы', n2.out);
  const n3 = await nv(L('define narrator = Character(None, kind=nvl)', 'define nvl_narrator = Character(None, kind=nvl)', 'label start:', '    "Рассказчик раз."', '    "Рассказчик два."', '    $ nvl_clear()', '    nvl_narrator "После очистки."', '    return'));
  ok(n3.out.map(o => o.page.join('|')).join(' / ') === 'Рассказчик раз. / Рассказчик раз.|Рассказчик два. / После очистки.' && n3.warns.length === 0, 'рассказчик в NVL, $ nvl_clear() и nvl_narrator', n3);
  const n4 = await nv(L('label start:', '    $ q = Character("Квинн", kind=nvl)', '    $ w = NVLCharacter("Вэл")', '    q "Первая."', '    w "Вторая."', '    return'));
  ok(n4.out.map(o => o.page.join('|')).join(' / ') === 'Первая. / Первая.|Вторая.' && n4.warns.length === 0, 'персонажи, созданные в коде: Character(kind=nvl) и NVLCharacter', n4);
  const n5 = await ev(() => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: 'define n = Character("Н", kind=nvl)\nlabel start:\n    n "а"\n    n "б"\n    n "в"\n    nvl clear\n    n "г"\n    return' }]);
    const g = new PlGame(prog, { maxSteps: 500 });
    let e = g.begin('start'); e = g.advance(); e = g.advance(); const at3 = e.nvl.length; e = g.advance(); const at4 = e.nvl.length;
    e = g.back(); const b1 = e.nvl.map(x => x.text).join('|'); e = g.back(); const b2 = e.nvl.map(x => x.text).join('|');
    return { at3, at4, b1, b2 };
  });
  ok(n5.at3 === 3 && n5.at4 === 1 && n5.b1 === 'а|б|в' && n5.b2 === 'а|б', '«Назад» возвращает страницу: после nvl clear и обратно', n5);
  const n6 = await nv(L('define n = Character("Н", kind=nvl)', 'label start:', '    n "а"', '    nvl hide', '    nvl show', '    n "б"', '    return'));
  ok(n6.out.map(o => o.page.join('|')).join(' / ') === 'а / а|б', 'nvl show и nvl hide страницу не очищают', n6.out);

  console.log('— в окне плеера: поле ввода и страница NVL');
  const ui1 = await ev(async () => {
    const text = ['define e = Character("Эйлин")', 'default name = ""', 'label start:', '    e "Привет."', '    python:', '        name = renpy.input("Как тебя зовут?", default="Аня", length=10)', '    e "Рада, [name]!"', '    return'].join('\n');
    setProject(emptyProject()); rpiApply(rpiBuild([{ name: 'game/script.rpy', text }], { arrows: true }), { layout: true });
    openPlayer(); await new Promise(r => setTimeout(r, 1800));
    const o = { first: PLAY.ev.type + ':' + PLAY.ev.text };
    plNext(PLAY); await new Promise(r => setTimeout(r, 120));
    const f = document.querySelector('.pl-input .pl-in-field');
    o.type = PLAY.ev.type; o.field = !!f; o.val = f && f.value; o.max = f && f.maxLength; o.q = (document.querySelector('.pl-in-q') || {}).textContent; o.focus = document.activeElement === f;
    o.back = PLAY.g.canBack;
    return o;
  });
  ok(ui1.first === 'say:Привет.' && ui1.type === 'input' && ui1.field && ui1.val === 'Аня' && ui1.max === 10 && ui1.q === 'Как тебя зовут?' && ui1.focus, 'в плеере после реплики появляется окошко с вопросом, полем (значение по умолчанию, предел знаков) и фокусом', ui1);
  await page.fill('.pl-in-field', 'Мира');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => PLAY && PLAY.ev && PLAY.ev.type === 'say' && /Рада/.test(PLAY.ev.text), null, { timeout: 5000 });
  const ui2 = await ev(() => ({ say: PLAY.ev.text, v: PLAY.g.vars.name, field: !!document.querySelector('.pl-in-field'), menuHidden: document.querySelector('.pl-menu').hidden, log: PLAY.g.log.map(x => x.text).join(' | ') }));
  ok(ui2.say === 'Рада, Мира!' && ui2.v === 'Мира' && !ui2.field && ui2.menuHidden, 'Enter отправляет ответ: игра идёт дальше с введённым именем, окошко исчезает', ui2);
  ok(/Мира/.test(ui2.log), 'ответ попадает в историю', ui2.log);
  await ev(() => { plBack(PLAY); });
  await page.waitForFunction(() => PLAY && PLAY.ev && PLAY.ev.type === 'input', null, { timeout: 4000 });
  ok(await ev(() => !!document.querySelector('.pl-in-field') && document.querySelector('.pl-in-field').value === 'Аня'), '«Назад» с реплики после ответа возвращает к вопросу', null);
  await ev(() => { PLAY.m.close(); });

  const ui3 = await ev(async () => {
    const text = ['define n = Character("Нэнси", kind=nvl, color="#cc3333")', 'define p = Character("Пит")', 'label start:', '    n "Первая строка."', '    n "Вторая строка."', '    p "Обычная реплика."', '    n "Третья."', '    nvl clear', '    n "Чистая страница."', '    return'].join('\n');
    setProject(emptyProject()); rpiApply(rpiBuild([{ name: 'game/script.rpy', text }], { arrows: true }), { layout: true });
    openPlayer(); await new Promise(r => setTimeout(r, 1800));
    const snap = () => ({ nvl: !document.querySelector('.pl-nvl').hidden, lines: [...document.querySelectorAll('.pl-nvl-line')].map(x => x.textContent), box: !document.querySelector('.pl-box').hidden, st: document.querySelector('.pl-stage').classList.contains('nvl') });
    const seq = [];
    for (let i = 0; i < 5; i++) { if (PLAY.typing) plFinishTyping(PLAY); seq.push(snap()); plNext(PLAY); await new Promise(r => setTimeout(r, 90)); if (PLAY.typing) plFinishTyping(PLAY); }
    return seq;
  });
  ok(ui3[0].nvl && !ui3[0].box && ui3[0].lines.length === 1 && /^Нэнси\s*Первая строка\.$/.test(ui3[0].lines[0]) && ui3[1].lines.length === 2 && ui3[1].st, 'NVL в плеере: полотно со страницей, имя и строка, вторая реплика добавляется под первой', ui3.slice(0, 2));
  ok(!ui3[2].nvl && ui3[2].box && !ui3[2].st, 'обычная реплика — снова обычное окно диалога, полотно скрыто', ui3[2]);
  ok(ui3[3].nvl && ui3[3].lines.length === 3 && ui3[4].lines.length === 1 && /Чистая страница/.test(ui3[4].lines[0]), 'страница после обычной реплики продолжается (3 строки), а после nvl clear начинается заново', ui3.slice(3));
  await ev(() => { PLAY.m.close(); });

  console.log('— справка');
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.75') && document.documentElement.innerHTML.includes('Since 1.7.75')), 'в справке есть пояснение про 1.7.75 (русский и английский)');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
