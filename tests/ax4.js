'use strict';
/* Проверка ИИ-исполнителя, часть 4 (1.7.38): работа через обычный чат (сообщение копируется, ответ вставляется) и файл-инструкция.
   Запуск: python3 build.py && node tests/ax4.js */
const { launch, ok, done } = require('./lib.js');

(async () => {
  const { page: p, errors } = await launch();
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const wait = (fn, arg, ms) => p.waitForFunction(fn, arg, { timeout: ms || 8000 });
  const gone = () => wait(() => document.querySelectorAll('.modal').length === 0);
  const has = sel => p.$(sel).then(x => !!x);
  const txt = sel => p.$eval(sel, e => e.textContent).catch(() => null);
  const prompt = () => p.$eval('#axu-ext-prompt', e => e.value);
  const reply = async text => { await p.fill('#axu-ext-reply', text); await p.click('#axu-ext-send'); };
  const setup = () => ev(async () => {
    document.querySelectorAll('.backdrop').forEach(b => b.remove());
    AX.run = null; AX.chat = null; AXU.m = null; AXU.rm = null; AXU.draft = { task: '', say: '', note: '', reply: '' }; AXU.extShort = false; AXU.last = '';
    await axuForget();
    P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = []; P.cmts = []; P.bible = []; P.startId = '';
    P.conv = { smart: true }; reindex(); commit(true);
    createChar('Грета', 'greta');
    const a = addNode('chapter', 200, 200); a.title = 'Начало'; const c = addNode('ending', 600, 200); c.title = 'Финал'; addEdge(a.id, c.id);
    P.startId = a.id; reindex(); commit(true);
    aiCfg().prov = ''; AI_CFG.model = {}; AI_CFG.keys = {};                       // ключа нет: только обычный чат
    window.N = o => { throw new Error('к нейросети обращаться нельзя'); };
    AX.chat = o => { window.__net = (window.__net || 0) + 1; return Promise.resolve({ ok: false, err: { code: 'fail' } }); };
    window.__net = 0;
  });

  console.log('— без ключа');
  await setup();
  await ev(() => openAiExec()); await wait(() => document.getElementById('axu-ext'));
  ok(await has('#axu-setup') && await p.$eval('#axu-go', e => e.disabled) && await p.$eval('#axu-ext', e => e.disabled), 'ключа нет: «Составить план» и «Через обычный чат» ждут текста задания');
  await p.fill('#axu-task', 'Заведи персонажа Анна и блок «Кухня» после «Начала»');
  ok(await p.$eval('#axu-go', e => e.disabled) && await p.$eval('#axu-ext', e => !e.disabled), 'после ввода задания включается только «Через обычный чат»');
  await p.click('#axu-extinfo summary');
  ok(/любой чат/.test(await txt('#axu-extinfo')) && await has('#axu-ext-file') && await has('#axu-ext-short'), 'пояснение, кнопка инструкции и галочка «инструкция уже в чате»');

  console.log('— круг 1: сообщение для чата');
  await p.click('#axu-ext');
  await wait(() => document.getElementById('axu-extc'));
  let pr = await prompt();
  ok(/ЭТАП 1/.test(pr) && /КОМАНДЫ/.test(pr) && /create_node/.test(pr) && /Заведи персонажа Анна/.test(pr) && /\[Сводка проекта\]/.test(pr), 'первое сообщение: правила, команды, задание и сводка проекта', pr.length);
  ok(/обычное окно чата/.test(pr) && /=== СООБЩЕНИЕ АВТОРА ===/.test(pr), 'в сообщении сказано, что обмен идёт через чат');
  ok(/Круг 1/.test(await txt('.axu-ext-h')) && /знаков/.test(await txt('#axu-extc')) && await has('#axu-stop'), 'показан номер круга и размер сообщения, есть «Остановить»');
  ok(await ev(() => window.__net) === 0 && await has('#axu-extmode'), 'к нейросети никто не обращался');
  await p.click('#axu-ext-copy'); await p.waitForTimeout(150);
  ok(/скопиров|Не удалось скопировать/.test(await ev(() => (document.querySelector('.toast') || {}).textContent || '')), 'кнопка «Скопировать» отвечает');
  ok(await p.$eval('#axu-ext-send', e => e.disabled), 'пока ответ не вставлен, «Отправить ответ» недоступна');

  console.log('— круг 2: чтение по ответу чата');
  await reply('Сначала посмотрю.\n```vnmap\n{"calls":[{"cmd":"list_nodes"},{"cmd":"list_chars"}]}\n```');
  await wait(() => /Круг 2/.test((document.querySelector('.axu-ext-h') || {}).textContent || ''));
  pr = await prompt();
  ok(/^\[Результаты команд\]/.test(pr) && /Начало/.test(pr) && /Грета/.test(pr) && !/КОМАНДЫ \(\*/.test(pr), 'второе сообщение — только результаты чтения, без повторной инструкции', pr.slice(0, 60));
  ok(/ответь по правилам/i.test(pr), 'в конце напоминание, как отвечать');
  ok(await p.$eval('#axu-ext-reply', e => e.value) === '', 'поле ответа очищено');

  console.log('— ответ без обрамляющих кавычек (скопировано из вёрстки чата)');
  await reply('Нужен ещё список стрелок: {"calls":[{"cmd":"list_edges"}]}');
  await wait(() => /Круг 3/.test((document.querySelector('.axu-ext-h') || {}).textContent || ''));
  ok(/Начало/.test(await prompt()), 'JSON с командами найден и в обычном тексте');

  console.log('— план');
  await reply('Вот что сделаю:\n1. Создать персонажа Анна\n2. Создать блок «Кухня» после «Начала»\nПЛАН ГОТОВ');
  await wait(() => document.getElementById('axu-steps'));
  ok(await p.$$eval('.axu-step', s => s.length) === 2 && !(await has('#axu-extc')), 'ответ-план показан шагами с галочками');
  ok(await ev(() => P.characters.length) === 1 && await ev(() => P.nodes.length) === 2, 'проект не тронут');

  console.log('— выполнение');
  await p.click('#axu-run');
  await wait(() => document.getElementById('axu-extc'));
  pr = await prompt();
  ok(/^СЕЙЧАС ЭТАП 2/.test(pr) && /Автор утвердил план/.test(pr), 'при смене этапа сообщение начинается с описания этапа 2', pr.slice(0, 50));
  await reply('```vnmap\n{"calls":[{"cmd":"create_char","args":{"name":"Анна","color":"red"}},{"cmd":"create_node","args":{"title":"Кухня","after":"Начало"}}]}\n```');
  await wait(() => /Круг 5/.test((document.querySelector('.axu-ext-h') || {}).textContent || ''));
  ok(/Анна/.test(await prompt()) && await ev(() => AX.run.Q.characters.length) === 2 && await ev(() => P.characters.length) === 1, 'команды выполнены в копии, живой проект не тронут');
  await reply('Готово: персонаж Анна и блок «Кухня» созданы.');
  await wait(() => document.getElementById('axu-answer'));
  ok(/Готово/.test(await txt('#axu-answer')) && !(await has('#axu-extc')), 'итог чата показан как итог');
  ok(await ev(() => window.__net) === 0, 'за весь запуск ни одного обращения к нейросети');
  await p.click('#axu-review'); await wait(() => document.querySelector('.rv-row'));
  await p.click('#rv-all'); await p.click('#rv-go'); await wait(() => document.querySelector('#rv-empty'));
  ok(await ev(() => P.characters.some(c => c.name === 'Анна') && P.nodes.some(n => n.title === 'Кухня')), 'принятое попало в проект');

  console.log('— ещё поручение и «новый чат»');
  await ev(() => { AXU.rm.m.close(); });
  await gone().catch(() => { });
  await p.fill('#axu-say', 'Добавь переменную «доверие» со значением 0');
  ok(await p.$eval('#axu-more-go', e => !e.disabled), 'без ключа дополнительное поручение для чата доступно');
  await p.click('#axu-more-go');
  await wait(() => document.getElementById('axu-extc'));
  pr = await prompt();
  ok(/доверие/.test(pr) && /^СЕЙЧАС ЭТАП 1/.test(pr) && !/КОМАНДЫ \(\*/.test(pr) && pr.length < 3000, 'поручение уходит коротким сообщением с названием этапа (чат помнит разговор)', pr.length);
  await p.click('#axu-ext-new');
  pr = await prompt();
  ok(/КОМАНДЫ \(\*/.test(pr) && /АВТОР:/.test(pr) && /ТЫ \(ТВОЙ ПРЕДЫДУЩИЙ ОТВЕТ\)/.test(pr) && /доверие/.test(pr), '«Новый чат»: сообщение снова с инструкцией и всей перепиской');

  console.log('— остановка');
  await p.click('#axu-stop');
  await wait(() => document.getElementById('axu-stopped'));
  ok(await ev(() => AX.run.phase === 'stopped' && AX.run.extWait === null), 'остановка снимает ожидание ответа');
  await ev(() => axuDrop()); await wait(() => document.getElementById('axu-go'));

  console.log('— короткий режим');
  await setup();
  await ev(() => { AXU.draft.task = 'Проверь проект'; openAiExec(); });
  await wait(() => document.getElementById('axu-ext'));
  await p.click('#axu-extinfo summary'); await p.check('#axu-ext-short'); await p.click('#axu-ext');
  await wait(() => document.getElementById('axu-extc'));
  pr = await prompt();
  ok(/по инструкции «ИИ-исполнитель для Карты новеллы»/.test(pr) && /СЕЙЧАС ЭТАП 1/.test(pr) && !/КОМАНДЫ \(\*/.test(pr) && pr.length < 4000, 'с отметкой «инструкция уже в чате» сообщение короткое: этап и задание без списка команд', pr.length);

  console.log('— файл-инструкция');
  const ins = await ev(() => axuInstruction());
  ok(/^---\nname: vnmap-ai-executor/.test(ins) && /ЭТАП 1: ПЛАН/.test(ins) && /ЭТАП 2: ВЫПОЛНЕНИЕ/.test(ins) && /КОМАНДЫ \(\*/.test(ins) && /create_node/.test(ins) && /delete_node/.test(ins) && /обычное окно чата/.test(ins), 'файл содержит этапы, все команды и приписку про чат', ins.length);
  ok(/Claude/.test(ins) && /ChatGPT/.test(ins) && /Как этим пользоваться/.test(ins), 'в начале файла объяснено, куда его положить');
  ok(!/\{\{KEY\}\}|gsk_|sk-/.test(ins), 'в файле нет ключей');
  await ev(() => { AXU.m.close(); }); await gone().catch(() => { });
  console.log('— сборка предупреждает о забытых черновиках ИИ');
  await setup();
  const cw = await ev(() => {
    const before = compileProject().items.filter(i => /ИИ-черновик/.test(i.msg)).length;
    const n = P.nodes[0]; n.files[0].script = 'label start:\n    # ' + AX_MARK_S.replace(/^# /, '') + '\n    g "Привет."\n    return'; commit(true);
    const R = compileProject().items.filter(i => /ИИ-черновик/.test(i.msg));
    return { before, after: R.length, lvl: R[0] && R[0].level, node: R[0] && R[0].nodeId === n.id, file: R[0] && R[0].fileId === n.files[0].id, line: R[0] && R[0].line, msg: R[0] && R[0].msg };
  });
  ok(cw.before === 0 && cw.after === 1 && cw.lvl === 'warn' && cw.node && cw.file && cw.line === 2, 'забытый «ИИ-черновик» даёт одно предупреждение со ссылкой на главу и строку, чистый проект — ни одного', cw);
  console.log('— сохранение внешнего запуска');
  await setup();
  await ev(async () => { AXU.draft.task = 'Тест'; openAiExec(); });
  await wait(() => document.getElementById('axu-ext')); await p.click('#axu-ext'); await wait(() => document.getElementById('axu-extc'));
  await reply('Готово, ничего менять не нужно.');
  await wait(() => document.getElementById('axu-answer'));
  await ev(async () => { await axuSave(AX.run); });
  ok(await ev(async () => (await axuLoad()).ext === true), 'признак «через чат» сохраняется вместе с копией');
  done(errors);
})();
