'use strict';
/* «Настоящие игры» (1.7.61): мини-проверка и импорт .rpy сверены с проектами на GitHub (17 игр и библиотек, около миллиона строк).
   Здесь короткие примеры, написанные по тем случаям (чужой код не копируется).
   Запуск: python3 build.py && node tests/rw1.js
   Необязательная часть: RW_CORPUS=папка1,папка2 прогоняет мини-проверку по всем .rpy из этих папок (ошибки вида «красное» недопустимы). */
const fs = require('fs');
const path = require('path');
const { launch, ok, done } = require('./lib');

/* Настоящие ошибки авторов, найденные мини-проверкой в играх GitHub (проверено по исходникам): «show tw happy:» без блока под ним (GameJamVisualNovel, script.rpy:435) и «elif a = b:» (gameJam23, rpg_fight.rpy:106). */
const REAL_AUTHOR_BUGS = [/GameJamVisualNovel\/game\/script\.rpy:435$/, /gameJam23\/game\/rpg_fight\.rpy:106$/];

function walk(d, out) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    if (f.name === '.git') continue;
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p, out); else if (/\.rpy$/.test(f.name)) out.push(p);
  }
  return out;
}

(async () => {
  const { page, errors, close } = await launch();
  const ev = (f, a) => page.evaluate(f, a);
  const lint = lines => ev(ls => mlLint(ls, new Set()).map(x => x.code + ':' + x.line), lines);

  console.log('— команда на нескольких строках');
  ok(JSON.stringify(await lint(['label a:', '    if (x and', '        y):', '        e "a"', '    else:', '        e "b"', '    return'])) === '[]', 'условие в скобках на двух строках, потом else (раньше «лишний отступ»)');
  ok(JSON.stringify(await lint(['label a:', '    if x and \\', '    y > 5:', '        e "a"', '    else:', '        e "b"', '    $ z = 1 + \\', '        2', '    return'])) === '[]', 'перенос строки обратной косой чертой в условии и в «$»');
  ok(JSON.stringify(await lint(['label a:', '    menu:', '        "Да" if (a and', '                 b):', '            return', '        "Нет":', '            return'])) === '[]', 'условие пункта меню в скобках на двух строках');
  const bs = await lint(['label a:', '    if x and \\', '    y > 5', '        e "a"', '    return']);
  ok(bs.includes('colon:2'), 'нет двоеточия после условия на двух строках: по-прежнему ошибка, строка называется по началу команды', bs);
  const op = await lint(['label a:', '    if (x and', '        y', '    return']);
  ok(op.some(x => /^paren:/.test(x)), 'скобка условия не закрыта: по-прежнему ошибка', op);
  ok(JSON.stringify(await lint(['label a(x,', '        y=2):', '    return'])) === '[]', 'подпись метки на двух строках');

  console.log('— меню: set, тройные кавычки');
  ok(JSON.stringify(await lint(['label a:', '    menu seen_menu:', '        set seen', '        "Да":', '            return', '        "Нет":', '            return'])) === '[]', '«set имя» в меню (ведёт список уже выбранных пунктов)');
  const st = await lint(['label a:', '    set seen', '    return']);
  ok(st.includes('unknown:2'), '«set» вне меню по-прежнему неизвестная команда', st);
  ok(JSON.stringify(await lint(['"""', 'Описание файла.', '"""', '', 'label a:', '    """', '    Длинный текст', '    рассказчика.', '    """', '    e """Реплика', '    в две строки"""', '    return'])) === '[]', 'тройные кавычки: описание файла, длинный текст рассказчика и реплика героя');

  console.log('— имена');
  const nm = await ev(() => {
    const lines = ['label cort(rotulo="", hermanas=(), ritmo=f(1, 2), sosten=0.0):', '    $ renpy.pause(sosten + 1)', '    $ renpy.transition(dissolve)', '    $ renpy.full_restart(fade)', '    $ pos = left', '    $ t1, t2 = 1, 2', '    e "Прошло [t1] минут."', '    return', 'label multi(a,', '        b=(1, 2),', '        c=3):', '    $ q = a + b + c', '    $ w = typo_name', '    return'];
    const known = new Set(), defd = mlDefined([lines], known);
    return mlLint(lines, known, defd).filter(x => x.code === 'undef' || x.code === 'interp').map(x => x.code + ':' + x.arg);
  });
  ok(JSON.stringify(nm) === '["undef:typo_name"]', 'параметры метки со скобками и на нескольких строках, переходы dissolve/fade, позиция left, «$ a, b = …» с подстановкой [t1] ничего не ломают; настоящая опечатка находится', nm);
  const pr = await ev(() => mlParamNames('a, b=(1, 2), *args, c=f(x, y), **kw'));
  ok(JSON.stringify(pr) === '["a","b","args","c","kw"]', 'mlParamNames делит параметры только по запятым верхнего уровня', pr);

  console.log('— «Свой код»: блоки init:');
  const sc = await ev(() => { const r = ccScan(['init:', '    image bg room = "room.png"', '    $ e = Character("Eileen")', '    define x = 5', '    transform foo:', '        xalign 0.5', '    python:', '        y = 2', '', 'init 1:', '    define z = 1', 'label a:', '    e "x"'].join('\n')); return { names: [...r.names].sort(), images: [...r.images], labels: [...r.labels] }; });
  ok(JSON.stringify(sc.names) === '["e","foo","x","y","z"]' && JSON.stringify(sc.images) === '["bg room"]' && JSON.stringify(sc.labels) === '["a"]', 'в init: и init 1: читаются define, image, transform, «$ e = …» и python-блок', sc);

  console.log('— импорт: служебные метки Ren\'Py');
  const src = ['label splashscreen:', '    scene black', '    with Pause(1.0)', '    return', '', 'label after_load:', '    $ loaded = True', '    return', '', 'label start:', '    e "Привет."', '    jump second', '', 'label second:', '    e "Дальше."', '    return'].join('\n');
  const imp = await ev(s => {
    setProject(emptyProject());
    const plan = rpiBuild([{ name: 'script.rpy', text: s }], { arrows: true });
    const info = plan.report.filter(x => /служебная/.test(x.msg)).map(x => x.msg.slice(0, 40));
    rpiApply(plan, {});
    const R = compileProject();
    const gen = R.files.filter(f => /\.rpy$/.test(f.path)).map(f => f.text).join('\n');
    return {
      info, hasSplash: /^label splashscreen:/m.test(gen), hasLoad: /^label after_load:/m.test(gen), renamed: /splashscreen_2|after_load_2/.test(gen),
      body: /with Pause\(1\.0\)/.test(gen), unreach: R.items.filter(i => /недостижим/.test(i.msg) && /Splashscreen|After load/.test(i.msg)).length, dup: R.items.filter(i => /повторяется/.test(i.msg)).length, errors: R.items.filter(i => i.level === 'error').length,
    };
  }, src);
  ok(imp.hasSplash && imp.hasLoad && !imp.renamed && imp.body, 'splashscreen и after_load остаются под своими именами (раньше превращались в splashscreen_2 и after_load_2: движок их больше не вызывал)', imp);
  ok(imp.info.length === 2 && imp.unreach === 0 && imp.dup === 0 && imp.errors === 0, 'в отчёте импорта пояснение про служебные метки, «недостижим» и «повторяется» не пишется, ошибок нет', imp);
  const imp2 = await ev(s => {
    setProject(emptyProject());
    const plan = rpiBuild([{ name: 'script.rpy', text: s }], { arrows: true });
    return plan.nodes.map(n => n.label + ':' + n.edges.length);
  }, ['label splashscreen:', '    e "x"', '    jump start', 'label start:', '    return'].join('\n'));
  ok(JSON.stringify(imp2) === '["splashscreen:0","start:0"]', 'у служебной метки конец «jump» остаётся текстом, стрелкой не становится', imp2);
  const own = await ev(() => ({ hook: nodeIsHook({ files: [{ script: '# заметка\nlabel splashscreen:\n    return' }] }), plain: nodeIsHook({ files: [{ script: 'label intro:\n    return' }] }), none: nodeIsHook({ files: [] }) }));
  ok(own.hook === true && own.plain === false && own.none === false, 'nodeIsHook узнаёт главу с «label splashscreen:» и не трогает обычную', own);
  const lbls = await ev(() => ['quit', 'splashscreen', 'main_menu', 'before_main_menu', 'after_load', 'before_load', 'after_warp', 'game_menu', 'enter_game_menu', 'confirm_quit', 'hide_windows', 'save_screen', 'preferences_screen'].every(x => RPY_HOOK_LABELS.has(x)) && !RPY_HOOK_LABELS.has('start') && AN_STD_LABELS.has('start') && AN_STD_LABELS.has('before_load') && RN_RESERVED_LABELS.has('game_menu'));
  ok(lbls === true, 'один общий список служебных меток для сборки, анализа сюжета и переименования');

  console.log('— то, что нашли в настоящих играх, и что осталось ошибкой');
  ok(JSON.stringify(await lint(['label a:', '    jump b', '    scene bg cafe with dissolve', '    return'])) === '["dead:3"]', 'мёртвый код после jump (нашли в настоящей игре: четыре сцены, до которых игра никогда не доходит) по-прежнему предупреждение');

  console.log('— справка и «Что нового»');
  const cl = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'changelog.json'), 'utf8'));
  const c61 = cl.find(x => x.v === '1.7.61');
  ok(c61 && (c61.fix || []).length >= 3 && /splashscreen/.test(JSON.stringify(c61)), 'в «Что нового» запись об исправлениях есть', c61 && c61.v);
  ok(await ev(() => document.documentElement.innerHTML.includes('С 1.7.61')), 'в справке есть абзац про 1.7.61');

  const roots = (process.env.RW_CORPUS || '').split(',').filter(Boolean).filter(d => fs.existsSync(d));
  if (roots.length) {
    console.log('— настоящие игры: ' + roots.join(', '));
    const files = roots.flatMap(d => walk(d, []));
    const by = {};
    let lines = 0, real = 0;
    for (let i = 0; i < files.length; i += 40) {
      const chunk = files.slice(i, i + 40).map(f => fs.readFileSync(f, 'utf8'));
      const r = await ev(c => c.map(t => { const ls = t.replace(/\r\n?/g, '\n').split('\n'); return { n: ls.length, found: mlLint(ls, new Set()).map(y => y.code + ':' + y.line) }; }), chunk);
      r.forEach((x, k) => {
        lines += x.n;
        for (const f of x.found) {
          const c = f.split(':')[0], where = files[i + k].replace(/\\/g, '/') + ':' + f.split(':')[1];
          if (REAL_AUTHOR_BUGS.some(re => re.test(where))) { real++; continue; }          // проверено по исходнику: это ошибка автора игры, а не ложная находка
          by[c] = (by[c] || 0) + 1;
        }
      });
    }
    console.log('   файлов: ' + files.length + ', строк: ' + lines + ', находки: ' + JSON.stringify(by) + (real ? ', настоящих ошибок авторов: ' + real : ''));
    const forbidden = ['lbl', 'paren', 'noblock', 'inq', 'nbsp', 'indent', 'dedent', 'colon', 'orphan', 'unclosed', 'eq', 'curly', 'brace', 'dollar', 'bracket'];
    const hit = forbidden.filter(c => by[c]);
    ok(files.length > 50 && hit.length === 0, 'в настоящих играх нет находок вида «ошибка скрипта»', { hit, by });
  } else console.log('— (настоящие игры не подключены: задайте RW_CORPUS=папка1,папка2)');

  done(errors);
})().catch(e => { console.error(e); process.exit(2); });
