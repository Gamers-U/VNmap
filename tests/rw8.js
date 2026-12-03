'use strict';
/* «Настоящие игры» и плеер, восьмой пакет (1.7.70): 48 открытых игр прогнаны через встроенный плеер.
   Улучшения плеера:
   1) команда на нескольких строках (скобки, «\» в конце, тройные кавычки) читается целиком;
   2) стандартный gui.rpy («define bubble.frame = Frame(…)»), переходы и классы показа не дают замечаний;
      «renpy.input», «renpy.transition», «config» и другие частые обращения к Ren'Py понятны плееру;
   3) python-блоки с if / elif / else, while, for, break, continue;
   4) списки, множества и словари «из выражения»: [x for x in … if …];
   5) замечаний плеера не больше 400.
   Запуск: python3 build.py && node tests/rw8.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);
  // играет сценарий: список реплик, переменные и замечания
  const play = (src, opt) => ev(([s, o]) => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: s }]);
    const g = new PlGame(prog, Object.assign({ maxSteps: 5000 }, o || {}));
    let e = g.begin('start'); const says = []; let n = 0;
    while (e && e.type === 'say' && n++ < 200) { says.push(e.text); e = g.advance(); }
    return { says, end: e && e.type, err: e && e.text, warns: prog.warns.concat(g.warns), vars: JSON.parse(JSON.stringify(g.vars, (k, v) => v instanceof Map ? Object.fromEntries(v) : v instanceof Set ? [...v] : v)) };
  }, [src, opt]);

  console.log('— команда на нескольких строках');
  const m1 = await play(['define e = Character(', '    "Эйлин",', '    color="#c8ffc8",', ')', 'default items = [', '    "ключ",', '    "карта",  # комментарий со скобкой (', ']', 'default total = 1 + \\', '    2', 'label start:', '    e "Всего [total], в списке [items[1]]."', '    $ n = len(', '        items', '    )', '    e "Предметов: [n]."', '    return'].join('\n'));
  ok(m1.says.join('|') === 'Всего 3, в списке карта.|Предметов: 2.' && m1.warns.length === 0, 'персонаж, список и сумма на нескольких строках, «\\» в конце, комментарий со скобкой и вызов на трёх строках: без замечаний', m1);
  const m2 = await play(['label start:', '    e """Первая строка', '    вторая строка', '', '    и "кавычки" внутри."""', '    e "Дальше."', '    return'].join('\n'));
  ok(m2.says.length === 2 && m2.says[0] === 'Первая строка вторая строка и "кавычки" внутри.' && m2.says[1] === 'Дальше.', 'реплика в тройных кавычках на нескольких строках: один текст без лишних пробелов, внутренние кавычки целы', m2.says);
  const m3 = await play(['label start:', '    e "Раз."', '    $ x = (1 +', '    e "Два."', '    return'].join('\n'));
  ok(m3.says[0] === 'Раз.' && m3.warns.length >= 1, 'скобка, которая так и не закрылась, не съедает остаток файла: следующая реплика на месте, замечание есть', m3);

  const m4 = await play(['label start:', '    narrador "Он замолчал и стал медленно', '    считать до десяти,', '    потом ещё раз."', '    narrador \'Одинарные\'', '    e "Дальше."', '    return'].join('\n'));
  ok(m4.says[0] === 'Он замолчал и стал медленно считать до десяти, потом ещё раз.' && m4.says[1] === 'Одинарные' && m4.says[2] === 'Дальше.' && m4.warns.length === 0, 'обычная строка в кавычках, как и в Ren\'Py, может идти на нескольких строках: одна реплика, пробелы сжаты, без замечаний', m4);
  const m5 = await play(['label start:', '    e "Раз."', '    e "Два.', '    return'].join('\n'));
  ok(m5.says[0] === 'Раз.' && m5.warns.length >= 1, 'строка, которая так и не закрылась, не съедает остаток файла', m5);

  console.log('— стандартный gui.rpy и Ren\'Py-имена');
  const g1 = await play(['define gui.text_font = "x.ttf"', 'define bubble.frame = Frame("gui/bubble.png", 55, 55, 55, 95)', 'define bubble.properties = {"bubble": {"window_background": Transform("gui/bubble.png")}}', 'define bubble.expand_area = {"thought": (0, 0, 0, 0)}', 'define audio.t1 = "<loop 1.0>bgm.ogg"', 'define slow = Dissolve(1.0)', 'define flash = Fade(0.1, 0.0, 0.5, color="#fff")', 'default persistent.seen = 0', 'label start:', '    $ renpy.transition(dissolve)', '    $ renpy.show_screen("hud")', '    $ config.developer = True', '    $ name = renpy.input("Как тебя зовут?")', '    e "Привет, [name]. [persistent.seen]"', '    with slow', '    return'].join('\n'));
  ok(g1.says.length === 1 && g1.says[0] === 'Привет, Игрок. 0', 'стандартные define-строки и вызовы renpy.* идут без замечаний (кроме одного про поле ввода)', g1);
  ok(g1.warns.length === 1 && /renpy\.input/.test(g1.warns[0]), 'единственное замечание — «renpy.input: подставлено «Игрок»»', g1.warns);
  const g2 = await play('label start:\n    $ n = renpy.input("Имя?", "Аня")\n    e "[n]"\n    return');
  ok(g2.says[0] === 'Аня', 'если у renpy.input есть значение по умолчанию, берётся оно', g2.says);

  console.log('— python-блоки с if / for / while');
  const p1 = await play(['label start:', '    python:', '        total = 0', '        for i in range(1, 6):', '            if i == 2:', '                continue', '            if i == 5:', '                break', '            total += i', '        k = 0', '        while k < 3:', '            k += 1', '        if total > 100:', '            tag = "много"', '        elif total > 5:', '            tag = "средне"', '        else:', '            tag = "мало"', '        if k == 3: flag = True', '    e "[total] [k] [tag] [flag]"', '    return'].join('\n'));
  ok(p1.says[0] === '8 3 средне True' && p1.warns.length === 0, 'for с continue и break, while, if / elif / else и «if …: …» в одной строке считают верно: 1+3+4 = 8', p1);
  const p2 = await play(['label start:', '    python:', '        d = {"a": 1, "b": 2}', '        s = 0', '        for k, v in d.items():', '            for j in range(v):', '                s += v', '    e "[s]"', '    python:', '        with open("x") as f:', '            pass', '        z = 5', '    e "дальше"', '    return'].join('\n'));
  ok(p2.says[0] === '5' && p2.says[1] === 'дальше' && p2.warns.some(w => /«with»/.test(w)) && p2.warns.filter(w => /«with»/.test(w)).length === 1, 'вложенные циклы и словарь: 1·1 + 2·2 = 5; «with» пропущен вместе с телом одним замечанием, остальной код блока и сценарий идут дальше', p2);
  const p3 = await play(['label start:', '    python:', '        n = 0', '        while True:', '            n += 1', '    e "дальше"', '    return'].join('\n'));
  ok(p3.says[0] === 'дальше' && p3.warns.some(w => /цикл while не кончается/.test(w)), 'бесконечный while останавливается с замечанием (после 100 000 кругов), игра не зависает и идёт дальше', p3);

  console.log('— одинаковые замечания сворачиваются');
  const k1 = await play(['init python:', '    class Make:', '        pass', 'define a = make("a")', 'define b = make("b")', 'define c = make("c")', 'default d = make("d")', 'label start:', '    if make(1):', '        e "Раз."', '    e "Два."', '    return'].join('\n'));
  ok(k1.warns.filter(w => /значения не вычислены \(4\): «a», «b», «c», «d»/.test(w)).length === 1 && k1.warns.filter(w => /не вычислено/.test(w) && /^значение/.test(w)).length === 0, 'четыре определения через функцию, которой нет (она в class, а class плеер не выполняет), дают одно замечание со всеми именами', k1.warns);
  ok(k1.warns.some(w => /условие \(строка 9\) не вычислено/.test(w)), 'у замечания про условие указана строка', k1.warns);

  console.log('— renpy.jump / renpy.call / renpy.return_statement');
  const j1 = await play(['default hp = 0', 'label start:', '    e "Старт."', '    $ renpy.call("sub")', '    e "После вызова, hp=[hp]."', '    python:', '        hp += 10', '        if hp > 5:', '            renpy.jump("finish")', '        hp = 999', '    e "Не должны сюда попасть."', 'label sub:', '    $ hp = 1', '    e "В подпрограмме."', '    return', 'label finish:', '    e "Финиш, hp=[hp]."', '    $ renpy.return_statement()', '    e "И сюда не попасть."'].join('\n'));
  ok(j1.says.join('|') === 'Старт.|В подпрограмме.|После вызова, hp=1.|Финиш, hp=11.' && j1.warns.length === 0, 'renpy.call возвращается на следующий оператор, renpy.jump из python-блока обрывает блок и переходит на метку, renpy.return_statement() заканчивает игру', j1);

  console.log('— списки «из выражения»');
  const c1 = await play(['default nums = [1, 2, 3, 4, 5, 6]', 'default words = ["а", "бв", "где"]', 'label start:', '    python:', '        ev = [x * x for x in nums if x % 2 == 0]', '        pairs = [(a, b) for a in range(2) for b in range(2) if a != b]', '        lens = {w: len(w) for w in words}', '        st = {x % 3 for x in nums}', '        x = 99', '    e "[ev] [len(pairs)] [lens[\'где\']] [len(st)] [x] [sum(n for n in nums)] [any(n > 5 for n in nums)]"', '    return'].join('\n'));
  ok(c1.says[0] === '[4, 16, 36] 2 3 3 99 21 True' && c1.warns.length === 0, 'список с условием, два «for», словарь, множество, переменная цикла не портит одноимённую x, sum(… for …), any(… for …)', c1);

  console.log('— вкладка «Замечания» плеера: кнопка «Скопировать»');
  await ev(async () => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: 'label start:\n    $ x = unknown_fn(1)\n    e "Привет."\n    return' }], { arrows: false }), {});
    const c = palCommands().find(c => /^(Плеер|Играть)/.test(c.title)); c.run();
    await new Promise(r => setTimeout(r, 800));
  });
  await page.keyboard.press('h');
  const cp = await ev(async () => {
    await new Promise(r => setTimeout(r, 200));
    document.querySelector('.pl-tab[data-k="warn"]').click();
    await new Promise(r => setTimeout(r, 300));
    const btn = document.querySelector('.pl-wbar button[data-k="warncopy"]');
    let got = null; const old = window.copyText; window.copyText = async t => { got = t; return true; };
    if (btn) btn.click();
    await new Promise(r => setTimeout(r, 200)); window.copyText = old;
    const rows = document.querySelectorAll('.pl-w').length;
    const txt = (document.querySelector('.pl-w span') || {}).textContent || '';
    const go = document.querySelector('.pl-w button[data-k="warngo"]');
    if (go) go.click();
    await new Promise(r => setTimeout(r, 300));
    const closed = !document.querySelector('.pl-tab');
    MODALS.slice().forEach(x => x.close());
    return { btn: !!btn, rows, got, txt, go: !!go, closed };
  });
  ok(cp.btn && cp.rows >= 1 && /unknown_fn/.test(cp.got || ''), 'во вкладке «Замечания» есть кнопка «Скопировать замечания», она копирует их текстом', cp);
  ok(/^Блок «[^»]+»: имя «unknown_fn» не определено/.test(cp.txt) && cp.go && cp.closed, 'вместо «[метка]» замечание называет блок; кнопка у замечания закрывает плеер и показывает блок на карте', cp);

  console.log('— замечаний не больше 400');
  const w1 = await ev(() => {
    const prog = plParseScript([{ path: 'game/a.rpy', text: 'label start:\n    "Раз"\n    return' }]);
    const g = new PlGame(prog, { maxSteps: 1000 });
    for (let i = 0; i < 1000; i++) g.warn('замечание ' + i);
    return { n: g.warns.length, last: g.warns[g.warns.length - 1] };
  });
  ok(w1.n === 401 && /дальше замечания не записываются/.test(w1.last), 'после 400 замечаний остаётся одна строка «дальше не записываются»', w1);

  console.log('— сборка своего проекта идёт без замечаний');
  const pj = await ev(() => {
    setProject(emptyProject());
    rpiApply(rpiBuild([{ name: 'script.rpy', text: ['define e = Character("Эйлин", color="#c8ffc8")', 'default gold = 3', 'label start:', '    e "Привет."', '    menu:', '        "Да":', '            $ gold += 1', '            jump end', '        "Нет":', '            jump end', 'label end:', '    e "Золота: [gold]."', '    return'].join('\n') }], { arrows: true }), { layout: true });
    const R = compileProject({ mode: 'split', includeDocs: false, includeSource: false, includeUnreachable: true }, {});
    const prog = plParseScript(R.files.filter(f => /\.rpy$/.test(f.path) && !/^game\/tl\//.test(f.path)));
    const g = new PlGame(prog, { endings: R.endingsData, persist: new Set(), maxSteps: 5000 });
    let e = g.begin("start"), says = 0, guard = 0, texts = [];
    while (e && guard++ < 100) { if (e.type === "say") { says++; texts.push(e.text); e = g.advance(); } else if (e.type === 'menu') e = g.choose(0); else break; }
    return { says, texts, end: e && e.type, warns: prog.warns.concat(g.warns) };
  });
  ok(pj.texts[0] === 'Привет.' && pj.texts[1] === 'Золота: 4.' && pj.end === 'end' && pj.warns.length === 0, 'импорт → сборка → плеер: «Привет.», выбор, «Золота: 4.», конец, ноль замечаний', pj);

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c70 = cl.find(x => x.v === '1.7.70');
  ok(c70 && (c70.fix || []).length >= 3 && c70.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» есть записи 1.7.70 (русский и английский текст)', c70 && c70.fix && c70.fix.length);
  const fcs = await ev(async () => {
    const a = document.createElement('input'), b = document.createElement('input'); const m = openModal({ build: () => { const d = document.createElement('div'); d.append(a, b); return d; } });
    focusSoon(a, 30); b.focus(); await new Promise(r => setTimeout(r, 120)); const stay = document.activeElement === b;
    const c = document.createElement('input'); c.id = 'fs-c'; m.card.append(c); b.blur(); focusSoon(c, 30); await new Promise(r => setTimeout(r, 120)); const got = document.activeElement === c; m.close();
    return { stay, got };
  });
  ok(fcs.stay && fcs.got, 'focusSoon: не отбирает курсор у поля, куда человек уже встал, и ставит его, когда никто не встал', fcs);
  const c71 = cl.find(x => x.v === '1.7.71');
  ok(c71 && (c71.fix || []).length === 4 && c71.fix.every(x => x.length === 2 && !/[А-Яа-яЁё]/.test(x[1])), 'в «Что нового» есть записи 1.7.71 (русский и английский текст)', c71 && c71.fix && c71.fix.length);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.70') && document.documentElement.innerHTML.includes('С 1.7.71')), 'в справке есть пояснение про 1.7.70 и 1.7.71');

  done(errors);
  await close();
})().catch(e => { console.error(e); process.exit(2); });
