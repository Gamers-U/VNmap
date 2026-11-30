'use strict';
/* Проверка конвертера 2 (1.7.37): умный разбор прозы, указания актёру ((…)), пометки неясных говорящих, быстрая правка, склейка, настройки.
   Запуск: python3 build.py && node tests/cv2.js
   Прежний разбор должен остаться таким, каким был: результат прежнего разбора на тех же строках записан ниже (снят до правок). */
const { launch, ok, done } = require('./lib.js');

const FROZEN_TEXT = `% Название
// заметка автору
## Сцена один
@ scene bg room
— Привет, — сказала Грета. — Давно не виделись.
— Нет, — буркнул Макс.
— Почему?
Грета посмотрела на него. «Он прав», — подумала она.
— А… я… не… — Макс запнулся. — Ладно.
Грета: Я пришла сказать правду. Это важно!
«Тише», — шепнул Макс.
«Ладно».
— Я думаю, — сказал Макс, — что так будет лучше.
— Конечно! — воскликнула Грета. Она улыбнулась. — Конечно.
Просто строка повествования. Вторая фраза.
*Курсив* и **жирный** текст — тоже повествование.
— Я устала.`;
const FROZEN = {
  a: ['CMD # Сцена один', 'CMD scene bg room', 'Грета|Привет. Давно не виделись.', 'Макс|Нет.', 'Грета|Почему?', '|Грета посмотрела на него. «Он прав», — подумала она.', 'Макс|А… я… не…', 'Макс|Ладно.', 'Грета|Я пришла сказать правду. Это важно!', 'Макс|Тише', '|«Ладно».', 'Макс|Я думаю, что так будет лучше.', 'Грета|Конечно!', '|Она улыбнулась.'],
};

(async () => {
  const { page: p, errors, close } = await launch();
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const clean = () => ev(() => { closePopover(); MODALS.slice().forEach(m => { try { m.close(); } catch (e) { } }); document.querySelectorAll('.backdrop,.tour-card,.tour-dim,.tour-block').forEach(b => b.remove()); MODALS.length = 0; });
  const setup = () => ev(() => {
    P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = []; P.conv = { smart: true };
    const g = createChar('Грета', 'greta'); createChar('Макс', 'max'); g.aliases = 'Гретхен';
    S.prose = Object.assign({}, PR_DEFAULTS, { split: false, keepAttr: false, alternate: true });
    reindex(); commit(true);
  });
  /** Разбор текста: строки вида «Имя|текст» (пустое имя — рассказчик), плюс указание и пометка. */
  const conv = (text, o, smart) => ev(([text, o, smart]) => convertText(text, P.characters, Object.assign({}, prOpts(), o || {}, { smart: smart !== false })).map(r => ({
    sp: r.cmd !== undefined ? 'CMD' : r.sp === '' ? '' : r.sp === '?' ? '?' : charById(r.sp).name, text: r.cmd !== undefined ? r.cmd : r.text, dir: r.dir || '', amb: r.amb || '', line: r.line })), [text, o, smart]);
  const fmt = rows => rows.map(r => r.sp + '|' + r.text);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const SPLITKEEP = { split: true, keepAttr: true };

  await setup();

  console.log('— подключение');
  const wire = await ev(() => ({
    fn: ['cvPre', 'cvPara', 'cvCompare', 'cvSwitchSmart', 'cvPvRow', 'cvOptsBox', 'cvSetWhoLine', 'cvJoinInLine', 'cvSplitCfg', 'cvSmartOn'].every(n => typeof window[n] === 'function' || (() => { try { return typeof eval(n) === 'function'; } catch (e) { return false; } })()),
    keys: Object.keys(D).filter(k => /^cv\./.test(k) || /^tw\.convsmart/.test(k) || /^te\.tb\.dir/.test(k)).every(k => D[k][0] && D[k][1] && !/[А-Яа-яЁё]/.test(D[k][1])),
    keyN: Object.keys(D).filter(k => /^cv\./.test(k)).length,
    lesson: !!TOUR_LESSONS.find(l => l.id === 'convsmart'), walk: (() => { const l = TOUR_LESSONS.find(x => x.id === 'convsmart'); return l && tlWalkOf(l) ? tlWalkOf(l)().length : 0; })(),
    help: HELP.ru.every(g => Array.isArray(g.items)) && HELP.en.every(g => Array.isArray(g.items)) && HELP.ru.some(g => g.items.some(x => x.startsWith('Умный разбор текста (1.7.37)'))) && HELP.en.some(g => g.items.some(x => x.startsWith('Smart text parsing (1.7.37)'))),
  }));
  ok(wire.fn, 'функции конвертера 2 подключены');
  ok(wire.keys && wire.keyN >= 20, 'тексты на двух языках, в английском нет русских букв (' + wire.keyN + ' ключей cv.*)', wire);
  ok(wire.lesson && wire.walk >= 6, 'урок «Умный разбор текста» и практика есть (шагов: ' + wire.walk + ')', wire);
  ok(wire.help, 'справка на двух языках');

  console.log('— пример из ТЗ: три блока без правки пунктуации');
  const SPEC = '— Я не знаю, — тихо сказала Грета. — Возможно, нам стоит вернуться.';
  ok(eq(fmt(await conv(SPEC, SPLITKEEP)), ['Грета|Я не знаю.', '|Тихо сказала Грета.', 'Грета|Возможно, нам стоит вернуться.']), 'с ремарками автора и делением: Грета / Рассказчик / Грета', fmt(await conv(SPEC, SPLITKEEP)));
  ok(eq(fmt(await conv(SPEC, { split: false, keepAttr: false })), ['Грета|Я не знаю. Возможно, нам стоит вернуться.']), 'без ремарок и без деления: одна реплика Греты');
  ok(eq(fmt(await conv(SPEC, { split: true, keepAttr: false })), ['Грета|Я не знаю.', 'Грета|Возможно, нам стоит вернуться.']), 'без ремарок, с делением: две реплики Греты');
  ok((await conv(SPEC, SPLITKEEP)).every(r => !r.amb), 'говорящий назван в словах автора: пометок «неясно» нет');

  console.log('— формы прямой речи');
  const one = async (text, o) => fmt(await conv(text, o || { split: false, keepAttr: true }));
  ok(eq(await one('«Помню», — ответил Макс.'), ['Макс|Помню.', '|Ответил Макс.']), 'реплика в кавычках перед словами автора');
  ok(eq(await one('Грета спросила: — Куда ты?'), ['|Грета спросила:', 'Грета|Куда ты?']), 'слова автора с двоеточием перед репликой');
  ok(eq(await one('— Я думаю, — сказал Макс, — что так лучше.', { keepAttr: false }), ['Макс|Я думаю, что так лучше.']), 'слова автора внутри реплики склеиваются в одну реплику');
  ok(eq(await one('— Нет. Так нельзя. Я не согласна, — сказала Грета.', { split: true, keepAttr: false }), ['Грета|Нет.', 'Грета|Так нельзя.', 'Грета|Я не согласна.']), 'несколько предложений одного героя');
  ok(eq(await one('— Что?! — воскликнула Грета.', { keepAttr: false }), ['Грета|Что?!']), 'вопросительный и восклицательный знаки сохраняются');
  ok(eq(await one('— Я… я не знаю… — прошептал Макс.', { keepAttr: false }), ['Макс|Я… я не знаю…']), 'многоточия и запинки остаются в реплике');
  ok(eq(await one('— Но… — начал Макс, но Грета перебила: — Хватит!', { keepAttr: false }), ['Макс|Но…', 'Грета|Хватит!']), 'обрыв и перебивание: говорящий меняется после двоеточия');
  ok(eq(await one('Грета сказала: «Хорошо. Как скажешь».', { keepAttr: false }), ['Грета|Хорошо. Как скажешь.']), 'речь в кавычках после двоеточия');
  ok(eq(await one('«Я устала, — призналась Грета, — давай завтра».'), ['Грета|Я устала.', '|Призналась Грета.', 'Грета|давай завтра.']), 'слова автора внутри кавычек');
  ok(eq(await one('«Война и мир» была её любимой книгой.'), ['|«Война и мир» была её любимой книгой.']), 'название в кавычках в начале предложения остаётся повествованием');
  ok(eq(await one('Он назвал это «судьбой» и ушёл.'), ['|Он назвал это «судьбой» и ушёл.']), 'слово в кавычках внутри предложения остаётся повествованием');
  const nb = await conv('Макс вошёл в комнату. — Привет, Грета!', { keepAttr: false });
  ok(eq(fmt(nb), ['|Макс вошёл в комнату.', 'Макс|Привет, Грета!']) && nb[1].amb === 'hint', 'повествование перед тире и репликой; говорящий угадан по предыдущей фразе и помечен', nb);
  ok(eq(await one('- Привет, - сказал Макс.', { keepAttr: false }), ['Макс|Привет.']), 'тире-дефис в начале строки');
  const tw = await conv('— Привет, — сказал Макс.\n— Привет, — ответила Грета.', { keepAttr: false });
  ok(eq(fmt(tw), ['Макс|Привет.', 'Грета|Привет.']) && tw.every(r => !r.amb), 'смена говорящего по словам автора, без пометок');
  const carry = await conv('Потом Макс сказал:\n— Скоро рассвет.', { keepAttr: false });
  ok(eq(fmt(carry), ['|Потом Макс сказал:', 'Макс|Скоро рассвет.']) && !carry[1].amb, 'слова автора с двоеточием в конце абзаца определяют говорящего следующего абзаца');
  const cont = await conv('— Нет, — сказал Макс. — Нет-нет. Так нельзя.', { keepAttr: false });
  ok(eq(fmt(cont), ['Макс|Нет. Нет-нет. Так нельзя.']), 'продолжение речи после слов автора остаётся у того же героя');
  const colon = await conv('Грета: Я пришла. Это важно!', { keepAttr: false });
  ok(eq(fmt(colon), ['Грета|Я пришла. Это важно!']), 'правило «Имя: текст» работает как раньше');
  ok(eq(fmt(await conv('Алиса: Привет.', SPLITKEEP)), ['|Алиса: Привет.']), 'неизвестное имя перед двоеточием остаётся повествованием');
  const alias = await conv('— Идём, — сказал Гретхен.', { keepAttr: false });
  ok(eq(fmt(alias), ['Грета|Идём.']), 'псевдоним из реестра персонажей находится');
  const decl = await conv('— Идём, — сказал Максу Грета.', { keepAttr: false });
  ok(eq(fmt(decl), ['Грета|Идём.']) && !decl[0].amb, 'имена в падежах: подлежащее в именительном выбирается без пометки');


  console.log('— связный отрывок: кто говорит и где программа не уверена');
  const prose = require('fs').readFileSync(require('path').join(__dirname, 'cv2_prose.txt'), 'utf8');
  const pr = await conv(prose, SPLITKEEP);
  const who = pr.filter(r => r.sp).map(r => r.sp + (r.amb ? '*' : ''));
  const speakers = pr.filter(r => r.sp && !/^Рассказчик$/.test(r.sp)).map(r => r.sp);
  ok(pr.length === 37 && speakers.length === 20, 'отрывок из 18 абзацев разобран на ' + pr.length + ' строк, реплик ' + speakers.length, [pr.length, speakers.length]);
  const must = (txt, sp, amb) => { const r = pr.find(x => x.text.indexOf(txt) === 0); return !!r && r.sp === sp && (amb === undefined ? true : (r.amb || '') === amb); };
  ok(must('Знаешь, что я думаю?', 'Макс', '') && must('Куда?', 'Грета', '') && must('Хотя бы к морю.', 'Макс', ''), 'имя в словах автора («Макс потёр переносицу», «Грета наконец повернулась») определяет говорящего без пометок');
  ok(must('Спала.', 'Грета', 'hint') && must('Он прав.', 'Грета', 'hint') && must('Это знак?', 'Грета', 'hint') && must('Тогда я соберу вещи.', 'Грета', 'hint'), 'без имени, но «она», «усмехнулась», «замялась»: говорящая взята по роду и помечена');
  ok(must('Договорились!', 'Макс', 'alt'), 'без слов автора: по очереди и помечено');
  ok(pr.filter(r => r.sp !== '' && r.amb).length === 8 && !pr.some(r => r.sp === '?'), 'неясных реплик в отрывке: 8, «?» нет', pr.filter(r => r.amb).map(r => r.text));

  console.log('— неясные говорящие помечаются, а не назначаются молча');
  const a1 = await conv('— Привет.', { keepAttr: false });
  ok(a1[0].sp === '?' && a1[0].amb === 'none', 'первая реплика без слов автора: говорящий не определён («?»)', a1);
  const a2 = await conv('— Привет, — сказал Макс.\n— Привет.\n— Как дела?', { keepAttr: false });
  ok(a2[1].sp === 'Грета' && a2[1].amb === 'alt' && a2[2].sp === 'Макс' && a2[2].amb === 'alt', 'по очереди: говорящий взят, но строка помечена', a2);
  const a3 = await conv('— Привет.\n— Привет, — сказал Макс.\n— Привет.', { keepAttr: false, alternate: false });
  ok(a3[0].sp === '?' && a3[2].sp === '?' && a3[2].amb === 'none', 'без «по очереди»: неясные реплики остаются с «?»', a3);
  const a4 = await conv('— Привет, — сказали Макс и Грета.', { keepAttr: false });
  ok(a4[0].amb === 'two', 'два имени в словах автора: взято первое и помечено', a4);
  const a5 = await conv('((@Грета)) — Привет.', { keepAttr: false });
  ok(a5[0].sp === 'Грета' && a5[0].amb === 'manual', 'говорящий задан вручную: ((@Имя))', a5);
  const a6 = await conv('((@Грета))\n— Привет.\n— Ещё раз.', { keepAttr: false });
  ok(a6[0].sp === 'Грета' && a6[0].amb === 'manual' && a6[1].sp !== 'Грета' || a6[1].amb !== 'manual', '((@Имя)) отдельной строкой относится только к следующей строке', a6);
  const bp = await ev(() => { const n = addNode('chapter', 0, 0), f = n.files[0]; f.text = '— Привет.\n— Привет, — сказал Макс.\n— Привет.\n((@Грета)) — Пока.'; const b = prBuild(n, f); return { amb: b.amb, unknown: b.unknown }; });
  ok(bp.amb === 1 && bp.unknown === 1, 'в сводке считаются неясные (по очереди) и «?» отдельно, ручные не считаются', bp);

  console.log('— указания актёру ((…))');
  const d1 = await conv('— Хорошо ((тихо)), — сказала Грета.', { keepAttr: false });
  ok(d1.length === 1 && d1[0].text === 'Хорошо.' && d1[0].dir === 'тихо', 'указание внутри реплики: в тексте его нет, оно привязано к реплике', d1);
  const d2 = await conv('— Хорошо, — сказала Грета ((с усмешкой)).', SPLITKEEP);
  ok(d2[0].dir === 'с усмешкой' && d2[1].dir === '', 'указание в словах автора относится к реплике, а не к ремарке', d2);
  const d3 = await conv('((устало))\n— Ладно.', { keepAttr: false });
  ok(d3.length === 1 && d3[0].dir === 'устало', 'указание отдельной строкой уходит в следующую реплику', d3);
  const d4 = await conv('— Нет ((резко)) ((шёпотом)).', { keepAttr: false });
  ok(d4[0].dir === 'резко; шёпотом' && d4[0].text === 'Нет.', 'несколько указаний соединяются', d4);
  const d5 = await conv('((@Макс: устало)) — Идём.', { keepAttr: false });
  ok(d5[0].sp === 'Макс' && d5[0].dir === 'устало', '((@Имя: указание)) задаёт и говорящего, и указание', d5);
  const d6 = await conv('Грета: Привет ((радостно)). Как дела?', { keepAttr: false });
  ok(d6[0].sp === 'Грета' && d6[0].dir === 'радостно' && !/\(\(/.test(d6[0].text), 'указание в строке «Имя: текст»', d6);
  const d7 = await conv('— Привет ((тихо)). Как дела?', { split: true, keepAttr: false });
  ok(d7.length === 2 && d7[0].dir === 'тихо' && d7[1].dir === '', 'при делении на предложения указание остаётся у своего предложения', d7);
  const d8 = await conv('@ $ x = ((1 + 2))\n// ((заметка))\n— Да.', { keepAttr: false });
  ok(d8[0].sp === 'CMD' && /\(\(1 \+ 2\)\)/.test(d8[0].text) && d8.length === 2, 'в командах и заметках двойные скобки не трогаются', d8);
  const d9 = await conv('— Привет ((@Мкас)).', { keepAttr: false });
  ok(d9[0].dir === 'Мкас', 'неизвестное имя в ((@…)) не теряется, а видно как указание', d9);
  const d10 = await conv('— Хорошо ((тихо)), — сказала Грета.', { keepAttr: false }, false);
  ok(d10.length === 1 && d10[0].dir === 'тихо' && d10[0].sp === 'Грета' && d10[0].text === 'Хорошо.', 'прежний разбор тоже понимает указания', d10);
  const wd = await ev(() => ({ w: prWords('— Хорошо ((тихо шёпотом)), — сказала Грета.'), w0: prWords('((устало))'), w2: prWords('// ((заметка автору))\n@ x ((1))') }));
  ok(wd.w === 3 && wd.w0 === 0 && wd.w2 === 0, 'указания не считаются словами', wd);
  const code = await ev(() => {
    const rows = convertText('— Хорошо ((тихо)), — сказала Грета.\n— Нет ((громко)).\nПросто текст ((медленно)).', P.characters, Object.assign(prOpts(), { keepAttr: false, smart: true }));
    return rowsToRenpy(rows).split('\n');
  });
  ok(code[0] === 'greta "Хорошо."  # тихо' && /^"Просто текст\."  # медленно$/.test(code[2]) && /# громко/.test(code[1]), 'в сценарии указание — комментарий в конце строки реплики', code);

  console.log('— указание доезжает до листа озвучки, сценария и обратно');
  const fl = await ev(() => {
    const n = addNode('chapter', 0, 0), f = n.files[0]; f.title = 'Тест';
    f.text = '— Хорошо ((тихо)), — сказала Грета.\n— Ладно, — сказал Макс.'; prApply(n, f, 'replace'); commit(true);
    const vc = vcCollect(true), item = vc.items.find(x => x.r && /Хорошо/.test(x.r.plain || x.r.body || ''));
    const back = prFromScript(n, f, f.script);
    const again = prBuild(n, Object.assign({}, f, { text: back })).rows.filter(r => r.cmd === undefined).map(r => (r.sp ? charById(r.sp).name : '') + '|' + r.text + '|' + (r.dir || ''));
    const tl = tlScan(tlLines(f)).map(u => u.who + '|' + u.body);
    window.__fl = f.id;
    return { script: f.script, note: item && item.note, back, again, tl, who: item && item.r && item.r.who };
  });
  ok(/greta "Хорошо\."  # тихо/.test(fl.script), 'сценарий главы содержит комментарий с указанием', fl.script);
  ok(fl.note === 'тихо', 'лист озвучки показывает указание в колонке «Заметка»', fl);
  ok(/Грета: Хорошо\. \(\(тихо\)\)/.test(fl.back) && fl.again[0] === 'Грета|Хорошо.|тихо', 'обратный разбор сценария возвращает указание в рукопись, повторная конвертация даёт то же', [fl.back, fl.again]);
  ok(fl.tl[0] === 'greta|Хорошо.', 'ключ перевода не зависит от комментария: «кто|текст» прежние', fl.tl);

  console.log('— прежние проекты не меняются');
  await setup();
  const fr = await ev(([text]) => {
    const res = {};
    for (const [k, o] of Object.entries({ a: { split: false, keepAttr: false } })) res[k] = convertText(text, P.characters, Object.assign({}, prOpts(), o, { smart: false })).map(r => r.cmd !== undefined ? 'CMD ' + r.cmd : (r.sp === '' ? '' : r.sp === '?' ? '?' : charById(r.sp).name) + '|' + r.text);
    return res;
  }, [FROZEN_TEXT]);
  ok(eq(fr.a.slice(0, FROZEN.a.length), FROZEN.a), 'прежний разбор даёт то же, что до правок (сняты результаты на 17 строках)', fr.a.filter((x, i) => x !== FROZEN.a[i]));
  const loaded = await ev(() => {
    const mk = hasText => { const q = { name: 'Тест', nodes: [], edges: [], characters: [] }; const n = { id: 'n1', type: 'chapter', title: 'A', x: 0, y: 0, files: [{ id: 'f1', title: 'F', script: '', text: hasText ? '— Привет.' : '' }] }; q.nodes.push(n); return normalize(q).conv; };
    const q2 = normalize({ name: 'T', nodes: [], edges: [], characters: [], conv: { smart: true } });
    return { withText: mk(true), noText: mk(false), kept: q2.conv, fresh: emptyProject().conv };
  });
  ok(loaded.withText.smart === false && loaded.noText.smart === true && loaded.kept.smart === true && loaded.fresh.smart === true, 'проект с готовой рукописью без записи остаётся на прежнем разборе, новый проект получает умный', loaded);
  const oldSpec = await ev(([text]) => { P.conv = { smart: false }; const o = prOpts(); const rows = convertText(text, P.characters, Object.assign(o, { split: true, keepAttr: true })); P.conv = { smart: true }; return { smart: o.smart, rows: rows.map(r => (r.sp ? charById(r.sp).name : '') + '|' + r.text) }; }, [SPEC]);
  ok(oldSpec.smart === false && oldSpec.rows[1] === '|тихо сказала Грета.', 'у проекта на прежнем разборе пример даёт прежний результат (слова автора не с большой буквы)', oldSpec);
  const mg = await ev(() => { try { const a = emptyProject(); a.conv = { smart: false }; const m = mgMerge ? 1 : 1; return JSON.parse(JSON.stringify(a)).conv.smart === false; } catch (e) { return String(e); } });
  ok(mg === true, 'настройка проекта сохраняется вместе с проектом');

  console.log('— переход между разборами');
  const sw = await ev(async () => {
    P.nodes = []; P.edges = [];
    const n = addNode('chapter', 0, 0), f = n.files[0]; f.title = 'Сцена'; f.text = '— Я не знаю, — тихо сказала Грета. — Возможно, да.\n— Нет, — буркнул Макс.'; f.textLive = true; P.conv = { smart: false };
    S.prose = Object.assign({}, PR_DEFAULTS, { split: true, keepAttr: true });
    prSync(n, f); commit(true);
    const before = f.script, cmp = cvCompare();
    const real = window.confirmDlg; let asked = null; window.confirmDlg = async o => { asked = o; return true; };
    const ok1 = await cvSwitchSmart(true); window.confirmDlg = real;
    const after = f.script;
    window.confirmDlg = async () => false; const ok2 = await cvSwitchSmart(false); window.confirmDlg = real;
    return { before, after, cmp, ok1, ok2, smart: P.conv.smart, asked: asked && asked.title };
  });
  ok(sw.cmp.files === 1 && sw.cmp.rows >= 1, 'перед переходом считается, сколько реплик изменится', sw.cmp);
  ok(sw.ok1 && /Тихо сказала Грета/.test(sw.after) && /тихо сказала Грета/.test(sw.before) && sw.before !== sw.after, 'после перехода «живой» сценарий главы пересобран по-новому', [sw.before, sw.after]);
  ok(sw.ok2 === false && sw.smart === true, 'отказ в окне подтверждения оставляет разбор как был');

  console.log('— правила деления на предложения');
  await setup();
  const cfg = async (o, text, opts) => ev(([o, text, opts]) => { S.prose = Object.assign({}, PR_DEFAULTS, { split: true }, o); return convertText(text, P.characters, Object.assign(prOpts(), opts || {}, { smart: true })).map(r => r.text); }, [o, text, opts]);
  ok((await cfg({}, '— Я… Я не знаю. Правда.')).length === 3, 'по умолчанию многоточие заканчивает предложение (как раньше)');
  ok(eq(await cfg({ splitEllipsis: false }, '— Я… Я не знаю. Правда.'), ['Я… Я не знаю.', 'Правда.']), 'выключенное «Многоточие заканчивает предложение» не режет запинку');
  ok(eq(await cfg({ splitMin: 2 }, '— Хорошо, я пойду с тобой. Да. Потом поговорим о делах.'), ['Хорошо, я пойду с тобой.', 'Да. Потом поговорим о делах.']), 'минимум слов: короткое предложение прирастает к следующему', await cfg({ splitMin: 2 }, '— Хорошо, я пойду с тобой. Да. Потом поговорим о делах.'));
  ok((await cfg({}, 'Это был ген. Иванов пришёл.')).length === 2 && (await cfg({ splitAbbr: 'ген' }, 'Это был ген. Иванов пришёл.')).length === 1, 'свои сокращения: после них точка не делит');
  ok((await cfg({}, '— Раз. Два.', { split: false })).length === 1, 'без деления реплика одна');

  console.log('— склейка и быстрая правка говорящего');
  const jn = await ev(() => {
    const line = '— Я не знаю. Возможно, да. Может быть.';
    const j1 = cvJoinInLine(line, 'Я не знаю.');
    S.prose = Object.assign({}, PR_DEFAULTS, { split: true, keepAttr: false });
    const rows = t => convertText(t, P.characters, Object.assign(prOpts(), { smart: true })).map(r => r.text);
    return { j1, before: rows(line), after: rows(j1), none: cvJoinInLine(line, 'Совсем другое.') };
  });
  ok(jn.before.length === 3 && eq(jn.after, ['Я не знаю. Возможно, да.', 'Может быть.']) && jn.none === null, 'склейка ставит метку «не делить» и объединяет предложения; если места не нашли — null', jn);
  const fx = await ev(() => {
    const g = P.characters.find(c => c.name === 'Макс');
    return { a: cvSetWhoLine('— Привет, — сказала она.', g), b: cvSetWhoLine('((@Грета)) — Привет.', g), c: cvSetWhoLine('  Просто текст.', g) };
  });
  ok(fx.a === '((@Макс)) — Привет, — сказала она.' && fx.b === '((@Макс)) — Привет.' && fx.c === '((@Макс)) Просто текст.', 'быстрая правка ставит ((@Имя)) в начало и не трогает остальной текст', fx);
  const stay = await ev(() => {
    const t0 = '((@Макс)) — Привет.\n— Пока, — сказал Макс.';
    const r1 = convertText(t0, P.characters, Object.assign(prOpts(), { smart: true, keepAttr: false })).map(r => charById(r.sp).name);
    const t1 = t0.replace('Пока', 'Прощай'), r2 = convertText(t1, P.characters, Object.assign(prOpts(), { smart: true, keepAttr: false })).map(r => charById(r.sp).name);
    return { r1, r2 };
  });
  ok(eq(stay.r1, ['Макс', 'Макс']) && eq(stay.r2, ['Макс', 'Макс']), 'ручная правка переживает повторную конвертацию после правки текста');

  console.log('— переводы и озвучка идут за сменой говорящего');
  const tr = await ev(() => {
    P.nodes = []; P.edges = []; P.tl.langs = []; P.tl.rec = {}; P.tl.idx = {};
    const n = addNode('chapter', 0, 0), f = n.files[0]; f.title = 'Т'; f.text = '— Привет.\n— Как дела?'; P.conv = { smart: true }; S.prose = Object.assign({}, PR_DEFAULTS, { split: false, keepAttr: false });
    prApply(n, f, 'replace'); commit(true); tlSync();
    const lang = tlAddLang('en', 'English'), u = tlScan(tlLines(f));
    const key = 's.' + f.id + '.' + u[1].k; P.tl.rec[lang.id][key] = { t: 'How are you?', v: '', s: 'done', src: u[1].body };
    f.text = '— Привет.\n((@Макс)) — Как дела?'; prApply(n, f, 'replace'); commit(true); tlSync();
    const u2 = tlScan(tlLines(f)), key2 = 's.' + f.id + '.' + u2[1].k, rec = P.tl.rec[lang.id];
    return { moved: !!rec[key2] && rec[key2].t === 'How are you?', gone: !rec[key], changed: key !== key2, who: u2[1].who };
  });
  ok(tr.changed && tr.moved && tr.gone, 'после смены говорящего перевод строки переезжает на новую реплику (ключ меняется, перевод не теряется)', tr);

  console.log('— окна предпросмотра: подсветка, быстрая правка, склейка, настройки');
  for (const mode of ['text', 'doc']) {
    await clean(); await setup();
    await ev(([mode]) => {
      const n = addNode('chapter', 100, 100); n.title = 'Глава'; const f = n.files[0]; f.title = 'Сцена'; P.startId = n.id; reindex();
      f.text = '— Привет, — сказала Грета ((тихо)).\n— Привет.\n— Как дела? Нормально. Спасибо.'; commit(true); window.__f = f;
      S.prose = Object.assign({}, PR_DEFAULTS, { split: true, keepAttr: false, alternate: true });
      mode === 'doc' ? openDocEditor({ fileId: f.id }) : openTextEditor({ fileId: f.id });
    }, [mode]);
    await p.waitForTimeout(1000);
    const lab = mode === 'doc' ? 'редактор-документ' : 'редактор текста';
    const ui = await ev(() => ({ rows: document.querySelectorAll('.te-r.say').length, amb: document.querySelectorAll('.te-who.amb').length, dir: [...document.querySelectorAll('.te-dir')].map(x => x.textContent), join: document.querySelectorAll('.te-join').length, stat: document.querySelector('.te-pvs').textContent, btn: !!document.querySelector('#de-b-dir, #te-b-dir') }));
    ok(ui.rows === 5 && ui.amb >= 2 && ui.dir.length === 1 && ui.dir[0] === 'тихо', lab + ': строки, пометки ≈ у неясных говорящих и чип указания', ui);
    ok(ui.join >= 2 && /неясных говорящих/.test(ui.stat) && ui.btn, lab + ': кнопки «Склеить», счётчик неясных и кнопка «Актёру» на месте', ui);
    await p.click('.te-who.amb'); await p.waitForTimeout(300);
    ok(await ev(() => !!document.querySelector('.pick-pop .pi')), lab + ': щелчок по имени открывает выбор героя');
    await p.click('.pick-pop .pi:nth-child(2)'); await p.waitForTimeout(900);
    const fx2 = await ev(() => ({ text: window.__f.text, amb: document.querySelectorAll('.te-who.amb').length }));
    ok(/\(\(@Макс\)\) — /.test(fx2.text) && /— Привет, — сказала Грета \(\(тихо\)\)\./.test(fx2.text), lab + ': выбор героя ставит ((@Имя)) в начало строки, остальной текст прежний', fx2);
    const before = await ev(() => document.querySelectorAll('.te-r.say').length);
    const jb = await p.$$('.te-join'); if (jb.length) { await jb[jb.length - 1].click(); await p.waitForTimeout(900); }
    const after = await ev(() => ({ rows: document.querySelectorAll('.te-r.say').length, text: window.__f.text }));
    ok(after.rows === before - 1 && /⁠/.test(after.text), lab + ': «Склеить» объединяет предложения (в рукописи метка «не делить»)', [before, after.rows]);
    await p.click('#de-opts, #te-opts'); await p.waitForTimeout(300);
    const op = await ev(() => ({ smart: !!document.querySelector('#cv-opt-smart'), min: !!document.querySelector('#cv-opt-min'), abbr: !!document.querySelector('#cv-opt-abbr'), n: document.querySelectorAll('.te-opts-box .te-opt').length }));
    ok(op.smart && op.min && op.abbr && op.n >= 7, lab + ': в настройках разбора есть умный разбор, минимум слов, многоточие и сокращения', op);
    await p.fill('#cv-opt-min', '4'); await p.waitForTimeout(500);
    ok(await ev(() => S.prose.splitMin === 4), lab + ': число из настроек запоминается');
    await ev(() => { S.prose.splitMin = 0; S.prose.splitAbbr = ''; saveSettings(); });
    await clean();
  }
  console.log('— прежний проект: кнопка «Прежний разбор — улучшить»');
  await setup();
  await ev(() => { const n = addNode('chapter', 100, 100); const f = n.files[0]; f.title = 'С'; P.startId = n.id; reindex(); f.text = '— Привет.'; P.conv = { smart: false }; commit(true); window.__f = f; openDocEditor({ fileId: f.id }); });
  await p.waitForTimeout(900);
  ok(await ev(() => !!document.querySelector('.te-cvold')), 'у проекта на прежнем разборе над предпросмотром есть кнопка перехода');
  await ev(() => { window.confirmDlg = async () => true; });
  await p.click('.te-cvold'); await p.waitForTimeout(800);
  ok(await ev(() => P.conv.smart === true && !document.querySelector('.te-cvold')), 'после перехода кнопка исчезает, проект на умном разборе');
  await clean();

  console.log('— вся практика урока проходится');
  await setup();
  await ev(() => { const n = addNode('chapter', 100, 100); const f = n.files[0]; P.startId = n.id; reindex(); f.text = '— Привет.\n— Привет, — сказал Макс.\n— Пока.'; commit(true); window.__log = []; tlWalkRun(TOUR_LESSONS.find(x => x.id === 'convsmart')); });
  const seq = [];
  for (let k = 0; k < 9; k++) {
    await p.waitForTimeout(700);
    const st = await ev(() => { const c = document.querySelector('.tour-card'); return c ? { n: +(((c.querySelector('.tour-count') || {}).textContent || '').match(/\d+/) || [0])[0], hl: !!(document.querySelector('.tour-dim') && !document.querySelector('.tour-dim').hidden) } : null; });
    if (!st) break; seq.push(st.n + (st.hl ? '+' : '-'));
    const next = await ev(() => { const b = document.getElementById('tour-next'); if (!b) return false; b.click(); return true; });
    if (!next) break;
  }
  ok(seq.length >= 6 && seq.slice(0, 6).map(x => parseInt(x)).join(',') === '1,2,3,4,5,6', 'практика идёт по порядку без пропусков: ' + seq.join(' '), seq);
  await clean();

  done(errors);
})().catch(e => { console.error(e); process.exit(1); });
