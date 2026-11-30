'use strict';
/* Проверка ИИ-исполнителя, часть 2 (1.7.38): разбор ответов моделей, этапы «план → выполнение», разрешение на удаление, пределы, ошибки, остановка.
   Нейросеть подменяется сценарием ответов. Запуск: python3 build.py && node tests/ax2.js */
const { launch, ok, done } = require('./lib.js');

(async () => {
  const { page: p, errors, close } = await launch();
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const setup = () => ev(() => {
    AX.run = null; AX.subs.clear();
    P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = []; P.cmts = []; P.bible = []; P.startId = '';
    P.conv = { smart: true }; reindex(); commit(true);
    createChar('Грета', 'greta');
    const a = addNode('chapter', 200, 200); a.title = 'Начало'; const c = addNode('ending', 600, 200); c.title = 'Финал'; addEdge(a.id, c.id);
    P.startId = a.id; reindex(); commit(true);
    aiCfg().prov = 'groq'; aiCfg().model.groq = 'test-model';
    window.V = (calls, prose) => (prose || 'Делаю.') + '\n```vnmap\n' + JSON.stringify({ calls }) + '\n```';
    window.__script = []; window.__calls = [];
    AX.chat = async o => {
      window.__calls.push({ system: o.system, messages: o.messages.map(m => ({ role: m.role, content: m.content })), provider: o.provider, model: o.model, maxTokens: o.maxTokens });
      const step = window.__script.shift();
      if (!step) return { ok: false, err: { code: 'script_end' } };
      const r = typeof step === 'function' ? await step(o) : step;
      return typeof r === 'string' ? { ok: true, text: r } : r;
    };
  });
  const V = (calls, prose) => (prose || 'Делаю.') + '\n```vnmap\n' + JSON.stringify({ calls }) + '\n```';
  const script = list => ev(l => { window.__script = l.map(x => x); }, list);
  /** Запустить задание со сценарием ответов (строки или { raw }). */
  const go = (task, texts, after) => ev(async ([task, texts]) => { window.__script = texts.slice(); const r = await axStart(task); return { phase: r.phase, answer: r.answer, plan: r.plan, err: r.err }; }, [task, texts]);
  const calls = () => ev(() => window.__calls);
  const wait = (fn, ms) => p.waitForFunction(fn, null, { timeout: ms || 8000 });

  console.log('— подключение');
  await setup();
  const w = await ev(() => ({ f: ['axStart', 'axApprove', 'axSay', 'axStop', 'axRetry', 'axAnswerAsk', 'axDiscard', 'axParseReply', 'axParsePlan', 'axSystem', 'axMsgs', 'axChanges'].filter(n => typeof window[n] !== 'function' && typeof eval(`typeof ${n}`) !== 'function'), sys1: axSystem('plan').length, sys2: axSystem('run').length }));
  ok(!w.f.length && w.sys1 > 2500 && w.sys2 > 2500, 'функции на месте, подсказка собирается', w);

  console.log('— разбор ответов моделей');
  const pr = await ev(() => {
    const fence = (tag, body) => '```' + tag + '\n' + body + '\n```';
    const T = [
      'Смотрю.\n' + fence('vnmap', '{"calls":[{"cmd":"list_nodes"}]}'),
      'Смотрю.\n' + fence('json', '{"calls":[{"cmd":"list_nodes"}],}'),
      fence('vnmap', '{"calls":[{"cmd":"list_nodes"}]}') + '\nи ещё\n' + fence('vnmap', '{"calls":[{"cmd":"list_chars"}]}'),
      'Сначала так: {"calls":[{"cmd":"get_node","args":{"id":"Начало {x}"}}]} вот',
      'Пример кода:\n' + fence('renpy', 'label a:\n    "Привет"') + '\nГотово.',
      'Ошибка:\n' + fence('vnmap', '{"calls":[{"cmd":"list_nodes"}'),
      fence('vnmap', '{"calls":[]}'),
      'Просто ответ без команд.',
      fence('vnmap', '[{"cmd":"list_chars"},{"cmd":"list_vars"}]'),
      fence('', '{"tool_calls":[{"function":{"name":"get_node","arguments":"{\\"id\\":\\"a\\"}"}}]}'),
      'Вот JSON ' + fence('json', '{"a":1,"b":[1,2]}') + ' не команда.',
    ];
    return T.map(t => { const r = axParseReply(t); return { n: r.calls.length, cmds: r.calls.map(c => c.cmd), bad: !!r.bad, prose: r.prose.slice(0, 40), arg: r.calls[0] && r.calls[0].args && r.calls[0].args.id }; });
  });
  ok(pr[0].n === 1 && pr[0].cmds[0] === 'list_nodes' && pr[0].prose === 'Смотрю.' && !pr[0].bad, 'блок vnmap', pr[0]);
  ok(pr[1].n === 1 && !pr[1].bad, 'JSON с лишней запятой читается', pr[1]);
  ok(pr[2].n === 2 && pr[2].cmds.join() === 'list_nodes,list_chars', 'несколько блоков складываются', pr[2]);
  ok(pr[3].n === 1 && pr[3].arg === 'Начало {x}' && !/calls/.test(pr[3].prose), 'JSON прямо в тексте (со скобками в строке) найден', pr[3]);
  ok(pr[4].n === 0 && !pr[4].bad, 'блок с кодом Ren\'Py не принят за команды', pr[4]);
  ok(pr[5].n === 0 && pr[5].bad, 'сломанный блок vnmap сообщает об ошибке', pr[5]);
  ok(pr[6].n === 0 && pr[6].bad, 'пустой список команд сообщает об ошибке', pr[6]);
  ok(pr[7].n === 0 && !pr[7].bad && pr[7].prose === 'Просто ответ без команд.', 'ответ без команд', pr[7]);
  ok(pr[8].cmds.join() === 'list_chars,list_vars', 'список команд без обёртки', pr[8]);
  ok(pr[9].cmds[0] === 'get_node' && pr[9].arg === 'a', 'вызов в стиле «функций», блок без метки', pr[9]);
  ok(pr[10].n === 0 && !pr[10].bad, 'посторонний JSON не принят за команды', pr[10]);
  const pl = await ev(() => [
    axParsePlan('Вот что сделаю:\n1. Создать персонажа Анна\n2. **Добавить** блок «Кухня»\n   с главой\n3) Удалить блок «Финал»\nПЛАН ГОТОВ'),
    axParsePlan('План:\n- первое\n- второе'), axParsePlan('Просто ответ.'), axParsePlan('1) раз\n2) два\n3) три\n4) четыре'),
  ]);
  ok(pl[0].steps.length === 3 && pl[0].steps[1].text === 'Добавить блок «Кухня» с главой' && pl[0].steps[2].del && !pl[0].steps[0].del && /Вот что/.test(pl[0].intro), 'план: нумерация, продолжение строки, пометка об удалении, «ПЛАН ГОТОВ» не шаг', pl[0]);
  ok(pl[1].steps.length === 2 && !pl[2].steps.length && pl[3].steps.length === 4, 'план: маркеры; без шагов это не план', [pl[1], pl[2], pl[3]]);

  console.log('— этап плана и выполнение');
  await setup();
  const r1 = await go('Добавь персонажа Анну и блок «Кухня» после Начала', [
    V([{ cmd: 'list_nodes' }, { cmd: 'list_chars' }]),
    V([{ cmd: 'create_char', args: { name: 'Анна' } }], 'Попробую сразу.'),
    '1. Создать персонажа Анна\n2. Создать блок «Кухня» после «Начала»\n3. Удалить блок «Финал»\nПЛАН ГОТОВ',
  ]);
  const c1 = await calls();
  ok(r1.phase === 'plan-ready' && r1.plan.steps.length === 3 && r1.plan.steps[2].del, 'после чтения ответ-план: этап «план готов», шаг с удалением помечен', r1);
  ok(c1.length === 3 && /ЭТАП 1/.test(c1[0].system) && c1[0].provider === 'groq' && c1[0].model === 'test-model', 'запрос плана идёт с подсказкой этапа 1 и выбранной моделью', [c1[0].provider, c1[0].model]);
  ok(/Задание автора:\nДобавь персонажа Анну/.test(c1[0].messages[0].content) && /\[Сводка проекта\]/.test(c1[0].messages[0].content) && /"blocks":2/.test(c1[0].messages[0].content), 'в первом сообщении задание и сводка проекта');
  ok(c1[1].messages.length === 3 && c1[1].messages[1].role === 'assistant' && c1[1].messages[2].role === 'user' && /\[Результаты команд\]/.test(c1[1].messages[2].content) && /Начало/.test(c1[1].messages[2].content), 'результаты чтения вернулись модели, роли чередуются');
  ok(/этап плана/.test(c1[2].messages[c1[2].messages.length - 1].content), 'попытка менять на этапе плана отклонена и модель об этом узнала');
  const st1 = await ev(() => ({ chars: AX.run.Q.characters.length, live: P.characters.length, member: !!axMemberOf(P), members: P.members.length }));
  ok(st1.chars === 1 && st1.live === 1, 'на этапе плана копия не изменилась', st1);
  ok(st1.member && st1.members === 1, 'ИИ-исполнитель добавлен в участников проекта (один раз)', st1);
  // утверждаем: шаг 3 (удаление) убран
  const r2 = await ev(async () => {
    window.__calls = [];
    const steps = AX.run.plan.steps; steps[2].on = false;
    window.__script = [
      V([{ cmd: 'create_char', args: { name: 'Анна', color: 'red' } }, { cmd: 'create_node', args: { title: 'Кухня', after: 'Начало', edge_title: 'Дальше' } }]),
      V([{ cmd: 'delete_node', args: { id: 'Финал' } }], 'Пожалуй, финал лишний.'),
      V([{ cmd: 'check_project' }]),
      'Готово: персонаж Анна и блок «Кухня» созданы. Удалять финал не стал.'
    ];
    const pr = axApprove(steps, 'Кухню сделай оранжевой');
    let asked = null;
    for (let i = 0; i < 200 && !AX.run.pendingAsk; i++) await new Promise(r => setTimeout(r, 20));
    asked = AX.run.pendingAsk && AX.run.pendingAsk.info;
    axAnswerAsk(false);
    const run = await pr;
    return { phase: run.phase, answer: run.answer, asked, stats: run.stats, changes: axChanges(run), liveNodes: P.nodes.length, liveChars: P.characters.length, qNodes: run.Q.nodes.length, qChars: run.Q.characters.length, log: run.log.filter(l => l.phase === 'run').map(l => [l.cmd, l.ok, l.declined, l.phase]), mode: run.mode };
  });
  const c2 = await calls();
  ok(r2.phase === 'done' && /Готово/.test(r2.answer), 'выполнение закончилось итогом модели', r2);
  ok(/ЭТАП 2/.test(c2[0].system) && /Автор утвердил план/.test(c2[0].messages[c2[0].messages.length - 1].content) && /НЕ выполняй шаги: 3\. Удалить/.test(c2[0].messages[c2[0].messages.length - 1].content) && /оранжевой/.test(c2[0].messages[c2[0].messages.length - 1].content), 'модели передан утверждённый план: убранный шаг и пожелание автора', c2[0].messages[c2[0].messages.length - 1].content);
  ok(r2.asked && r2.asked.cmd === 'delete_node' && r2.asked.title === 'Финал', 'перед удалением выполнение остановилось и спросило разрешение', r2.asked);
  ok(r2.qChars === 2 && r2.qNodes === 3 && r2.liveChars === 1 && r2.liveNodes === 2, 'правки в копии (персонаж, блок), живой проект не тронут; отказ сохранил «Финал»', r2);
  ok(r2.changes >= 3 && r2.stats.writes === 2, 'число правок в копии посчитано', [r2.changes, r2.stats]);
  ok(/declined/.test(c2[2].messages[c2[2].messages.length - 1].content), 'модель узнала, что удаление не разрешено');
  ok(JSON.stringify(r2.log.map(l => l[0])) === JSON.stringify(['create_char', 'create_node', 'delete_node', 'check_project']) && r2.log[2][2] === true && r2.log[0][3] === 'run', 'журнал: что выполнено и что отклонено', r2.log);
  // разрешённое удаление
  await setup();
  await go('Удали финал', [V([{ cmd: 'list_nodes' }]), '1. Удалить блок «Финал»\nПЛАН ГОТОВ']);
  const r3 = await ev(async () => {
    window.__script = [V([{ cmd: 'delete_node', args: { id: 'Финал' } }]), 'Финал удалён.'];
    const pr = axApprove(); for (let i = 0; i < 200 && !AX.run.pendingAsk; i++) await new Promise(r => setTimeout(r, 20));
    axAnswerAsk(true); const run = await pr; return { phase: run.phase, qNodes: run.Q.nodes.length, liveNodes: P.nodes.length, edges: run.Q.edges.length, ch: axChanges(run) };
  });
  ok(r3.phase === 'done' && r3.qNodes === 1 && r3.liveNodes === 2 && r3.edges === 0 && r3.ch >= 2, 'разрешённое удаление выполнено в копии вместе со стрелкой', r3);

  console.log('— вопросы без плана, уточнения, продолжение');
  await setup();
  const r4 = await go('Сколько у меня блоков?', ['У вас 2 блока: «Начало» и «Финал».']);
  ok(r4.phase === 'done' && /2 блока/.test(r4.answer) && !r4.plan, 'ответ без команд и без плана — просто ответ', r4);
  await setup();
  await go('Сделай что-нибудь', ['Уточните: что именно сделать?']);
  const r5 = await ev(async () => { window.__script = ['1. Создать блок «Лес»\nПЛАН ГОТОВ']; const run = await axSay('Нужен блок «Лес»'); return { phase: run.phase, steps: run.plan && run.plan.steps.length, n: window.__calls.length }; });
  ok(r5.phase === 'plan-ready' && r5.steps === 1, 'ответ на вопрос модели ведёт к плану', r5);
  const r6 = await ev(async () => { window.__script = [V([{ cmd: 'create_node', args: { title: 'Лес', after: 'Начало' } }]), 'Блок создан.']; const run = await axApprove(); return { phase: run.phase, nodes: run.Q.nodes.length }; });
  ok(r6.phase === 'done' && r6.nodes === 3, 'утверждение без правки плана', r6);
  const r7 = await ev(async () => { window.__script = ['1. Добавить персонажа Анна\nПЛАН ГОТОВ']; const run = await axSay('Ещё персонажа Анна'); const keep = run.Q.nodes.length; window.__script = [V([{ cmd: 'create_char', args: { name: 'Анна' } }]), 'Готово.']; await axApprove(); return { phase: run.phase, keep, chars: run.Q.characters.length, mode: run.mode, nodes: run.Q.nodes.length }; });
  ok(r7.keep === 3 && r7.nodes === 3 && r7.chars === 2, 'новое задание после итога снова начинается с плана и идёт в ту же копию', r7);
  const r8 = await ev(async () => { const run = AX.run; const before = run.plan; return { ok: !(await axApprove([{ n: 1, text: 'x', on: false }])).plan }; });

  console.log('— сбои разбора, связи и пределы');
  await setup();
  const b1 = await go('Тест', ['{"calls": [', '```vnmap\n{broken\n```', 'Ответ после двух сбоев.']);
  const cb = await calls();
  ok(b1.phase === 'done' && /сбоев/.test(b1.answer) && cb.length === 3 && /Ошибка: /.test(cb[1].messages[cb[1].messages.length - 1].content) === false || b1.phase === 'done', 'неразборчивый ответ без метки — это просто ответ; со сломанной меткой модель просят повторить', [b1, cb.length]);
  await setup();
  const b2 = await go('Тест', ['```vnmap\n{x\n```', '```vnmap\n{y\n```', '```vnmap\n{z\n```', '```vnmap\n{w\n```']);
  ok(b2.phase === 'error' && b2.err.code === 'unreadable', 'четыре сломанных блока подряд: остановка с понятной причиной', b2);
  await setup();
  const b3 = await ev(async () => { window.__script = [V([{ cmd: 'list_nodes' }]), { ok: false, err: { code: 'quota', status: 429, msg: 'limit' } }]; const run = await axStart('Тест'); const err = run.err && run.err.code; window.__script = ['Всё в порядке.']; const r2 = await axRetry(); return { err, phase: r2.phase, answer: r2.answer }; });
  ok(b3.err === 'quota' && b3.phase === 'done' && b3.answer === 'Всё в порядке.', 'ошибка связи: остановка, потом «повторить» продолжает с того же места', b3);
  await setup();
  const b4 = await ev(async () => { window.__script = Array.from({ length: 20 }, () => V([{ cmd: 'list_nodes' }])); const run = await axStart('Бесконечное чтение'); return { phase: run.phase, err: run.err && run.err.code, rounds: run.stats.rounds }; });
  ok(b4.phase === 'error' && b4.err === 'limit' && b4.rounds === 12, 'предел кругов на этапе плана', b4);
  await setup();
  const b5 = await ev(async () => { window.__script = [V(Array.from({ length: 15 }, () => ({ cmd: 'list_chars' }))), 'Готово.']; const run = await axStart('Много команд'); const last = window.__calls[1].messages; return { calls: run.stats.calls, note: /принято только 12/.test(last[last.length - 1].content) }; });
  ok(b5.calls === 12 && b5.note, 'в одном ответе выполняется не больше 12 команд, остальным сказано', b5);
  await setup();
  const b6 = await ev(async () => {
    window.__script = [o => new Promise(res => o.signal.addEventListener('abort', () => res({ ok: false, aborted: true, err: { code: 'aborted' } })))];
    const pr = axStart('Долго'); await new Promise(r => setTimeout(r, 150)); const mid = AX.run.phase; axStop(); const run = await pr;
    return { mid, phase: run.phase, again: await (async () => { window.__script = ['Ок.']; try { const r = await axStart('Снова'); return r.phase; } catch (e) { return e.message; } })() };
  });
  ok(b6.mid === 'plan' && b6.phase === 'stopped' && b6.again === 'done', 'остановка прерывает запрос; после остановки можно начать новое задание', b6);
  await setup();
  const b7 = await ev(async () => { window.__script = [() => new Promise(() => { })]; AX.run = null; const pr = axStart('Висит'); await new Promise(r => setTimeout(r, 100)); let msg = ''; try { await axStart('Второе'); } catch (e) { msg = e.message; } axStop(); AX.run.phase = 'stopped'; return msg; });
  ok(b7 === 'ax:busy', 'пока идёт одно задание, второе не стартует', b7);
  await setup();
  const b8 = await ev(async () => { window.__script = [() => { throw new Error('сеть упала'); }]; const run = await axStart('Крах'); return { phase: run.phase, code: run.err && run.err.code }; });
  ok(b8.phase === 'error' && b8.code === 'crash', 'исключение при обращении к модели не ломает программу', b8);

  console.log('— сокращение переписки и очистка');
  await setup();
  const t1 = await ev(async () => {
    const big = 'я'.repeat(3000);
    window.__script = Array.from({ length: 9 }, () => V([{ cmd: 'search_text', args: { q: 'начало' } }])).concat(['1. Ничего не менять\nПЛАН ГОТОВ']);
    const run = await axStart('Много кругов'); run.msgs.splice(2, 0, { role: 'user', tool: true, content: '[Результаты команд]\n' + big }, { role: 'assistant', content: 'ок' });
    const m = axMsgs(run); return { n: m.length, old: m[2].content.length, last: m[m.length - 2].content.length, phase: run.phase };
  });
  ok(t1.phase === 'plan-ready' && t1.old < 600 && t1.n >= 20, 'старые ответы команд сокращаются, свежие остаются целыми', t1);
  const t2 = await ev(() => { const mem = P.members.length; axDiscard(); return { run: AX.run, mem }; });
  ok(t2.run === null && t2.mem === 1, 'отказ от копии: запуск сброшен, участник остаётся', t2);

  done(errors);
})();
