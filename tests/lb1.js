'use strict';
/* «Имена меток» (1.7.58): мини-Lint находит имена меток, которые Ren'Py не примет (цифра в начале, дефис, пробел, служебное слово);
   ложные «такой метки нет» на «jump expression» и «call screen» ушли.
   Запуск: python3 build.py && node tests/lb1.js */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);

  ok(await ev(() => ['mlLabelName', 'mlLabelCheck', 'mlLabelHint'].every(n => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })), 'функции на месте');

  console.log('— демо-проект и примеры (до правок скрипта)');
  const d = await ev(() => {
    let n = 0, hits = [];
    const chk = (name, text) => { n++; for (const x of mlLint(String(text || '').replace(/\r\n?/g, '\n').split('\n'), null)) if (x.code === 'lbl') hits.push(name + ':' + x.line + '@' + x.arg); };
    for (const nd of P.nodes) for (const f of nd.files || []) chk('demo/' + nd.title, f.script);
    const cp = controlProject(); for (const nd of cp.nodes) for (const f of nd.files || []) chk('ctl/' + nd.title, f.script);
    return { n, hits, items: compileProject().items.filter(i => /им(?:я|ени) метки|служебное слово|нет имени/.test(i.msg)).length };
  });
  ok(d.n > 10 && d.hits.length === 0 && d.items === 0, 'на демо-проекте и контрольной новелле ложных срабатываний нет', d);

  console.log('— разбор имени');
  const a = await ev(() => {
    const nm = s => { const r = mlLabelName(s); return r ? r.kind + (r.ch ? ':' + r.ch : '') : ''; };
    return {
      ok: ['start', 'day_2', '_x', 'Start', 'день_2', 'a1', 'menu_main', 'show_it', 'a.b', '.loc', 'day_ночь', 'menu', 'show', 'hide', 'scene', 'jump', 'call', 'python', 'init', 'image', 'label', 'expression'].map(nm),
      digit: ['2nd_day', '1', '1_prologue', 'a.2b'].map(nm),
      chars: ['day-2', 'a$b', 'a..b', 'a.', 'день-2', "it's"].map(nm),
      kw: ['as', 'if', 'in', 'return', 'with', 'while'].map(nm),
      hint: [mlLabelHint('2nd_day', 'digit'), mlLabelHint('day-2', 'chars'), mlLabelHint('if', 'kw'), mlLabelHint('a$b', 'chars'), mlLabelHint('день-2', 'chars')],
    };
  });
  ok(a.ok.every(x => x === ''), 'допустимые имена проходят (кириллица, «_x», «a.b», «.loc», а также «menu», «show», «image», «jump»: служебными Ren\'Py считает только as, if, in, return, with, while)', a.ok);
  ok(a.digit.every(x => x === 'digit'), 'имя с цифры, в том числе после точки', a.digit);
  ok(JSON.stringify(a.chars) === '["chars:-","chars:$","chars:.","chars:.","chars:-","chars:\'"]', 'недопустимые знаки называются', a.chars);
  ok(a.kw.every(x => x === 'kw'), 'служебные слова Ren\'Py', a.kw);
  ok(JSON.stringify(a.hint) === '["l_2nd_day","day_2","if_label","a_b","день_2"]', 'подсказка с похожим допустимым именем', a.hint);

  console.log('— что считается ошибкой в строках');
  const b = await ev(() => {
    const f = ls => mlLint(ls, new Set()).filter(x => x.code === 'lbl').map(x => x.line + ':' + x.kind + ':' + x.arg + (x.hint ? '>' + x.hint : ''));
    return {
      label: f(['label 2nd_day:', '    return', 'label day-2:', '    return', 'label day two:', '    return', 'label if:', '    return', 'label :', '    return']),
      okLabel: f(['label start:', '    return', 'label greet(who, n=1):', '    return', 'label day_2 :', '    return', 'label start: # заметка', 'label .loop:', 'label день_2:', '    return']),
      jump: f(['label start:', '    jump 2nd_day', '    jump day-2', '    call day-2', '    call 1st from back', '    return']),
      okJump: f(['label start:', '    jump start', '    jump expression "a-b"', '    call screen my_screen', '    call greet("x") from back', '    call expression "x" pass (1)', '    jump start # note', '    jump .loop', '    return']),
      inPy: f(['init python:', '    label = 3', 'label start:', '    return']),
      str: f(['label start:', '    "label x-y"', '    return']),
    };
  });
  ok(JSON.stringify(b.label) === '["1:digit:2nd_day>l_2nd_day","3:chars:day-2>day_2","5:space:day>day_two","7:kw:if>if_label","9:empty:"]', 'метки: цифра, дефис, пробел, служебное слово («if»), без имени', b.label);
  ok(b.okLabel.length === 0, 'метки с параметрами, пробелом перед двоеточием, комментарием, локальная и кириллическая в порядке', b.okLabel);
  ok(JSON.stringify(b.jump) === '["2:digit:2nd_day>l_2nd_day","3:chars:day-2>day_2","4:chars:day-2>day_2","5:digit:1st>l_1st"]', 'jump и call на такие имена', b.jump);
  ok(b.okJump.length === 0, 'jump expression, call screen, вызов с параметрами и «from», комментарий, локальная метка в порядке', b.okJump);
  ok(b.inPy.length === 0 && b.str.length === 0, 'внутри python-блока и в тексте реплики ничего не находится', { py: b.inPy, str: b.str });

  console.log('— сборка');
  const c = await ev(() => {
    const f = P.nodes[0].files[0];
    P.characters = [{ id: 'c1', name: 'Эйлин', tag: 'e', color: '#fff' }];
    f.script = ['label start:', '    e "a"', '    jump day-2', '    jump expression "x"', '    call screen my_screen', '    jump day_ночь', '    jump nowhere', 'label 2nd_day:', '    return'].join('\n');
    const R = compileProject();
    const lbl = R.items.filter(i => /им(?:я|ени) метки/.test(i.msg));
    const miss = R.items.filter(i => /такой метки нет/.test(i.msg)).map(i => i.msg.slice(0, 30));
    return { n: lbl.length, lines: lbl.map(i => i.line), level: lbl.map(i => i.level), fix: lbl.map(i => !!i.fix), miss };
  });
  ok(c.n === 2 && JSON.stringify(c.lines) === '[3,8]' && c.level.every(l => l === 'error') && c.fix.every(x => !x), 'две ошибки с номерами строк, без кнопки «Исправить»', c);
  ok(c.miss.length === 1 && /jump nowhere/.test(c.miss[0]), '«такой метки нет» только на настоящий «jump nowhere» (не на «day-2», «expression», «screen», «day_ночь»)', c.miss);

  console.log('— подчёркивание в редакторе кода');
  const e1 = await ev(() => mlLint(['label 2nd_day:', '    return']).filter(x => x.code === 'lbl').map(x => ({ level: x.level, msg: mlMessage(x) })));
  ok(e1.length === 1 && e1[0].level === 'error' && /Строка 1: имя метки «2nd_day» начинается с цифры/.test(e1[0].msg) && /«l_2nd_day»/.test(e1[0].msg), 'mlLint без списка имён тоже находит', e1);

  console.log('— английский');
  const g = await ev(() => { setLang('en'); const r = ['label day-2:', 'label if:', 'label day two:', 'label 2x:', 'label :'].map(l => { const x = mlLint([l, '    return']).find(y => y.code === 'lbl'); return mlMessage(x); }); setLang('ru'); return r; });
  ok(g.every(x => /^Line 1: /.test(x) && !/[А-Яа-я]/.test(x)), 'по-английски без русских слов', g);
  ok(/not allowed: “-”/.test(g[0]) && /keyword/.test(g[1]) && /space/.test(g[2]) && /starts with a digit/.test(g[3]) && /no name/.test(g[4]), 'все пять видов', g.map(x => x.slice(0, 60)));

  console.log('— справка и «Что нового»');
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.58 ещё имена меток')), 'в справке есть абзац');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c58 = cl.find(x => x.v === '1.7.58');
  ok(c58 && /label 2nd_day/.test(JSON.stringify(c58)) && (c58.fix || []).length === 1, 'в «Что нового» запись есть (добавлено и исправлено)', c58 && c58.v);

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
