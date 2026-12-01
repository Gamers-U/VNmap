'use strict';
/* ====== ИИ-исполнитель, часть 2: цикл «план → выполнение» ======
   Нейросеть получает задание и список команд (aiapi.js), отвечает текстом с блоком ```vnmap {"calls":[…]}```; программа выполняет
   команды над КОПИЕЙ проекта и присылает результаты. Этапов два: 1) план (только чтение), автор убирает лишнее и утверждает;
   2) выполнение. Правки копии потом смотрят в окне проверки (aiexui.js). Формат нарочно простой (обычный текст и JSON): так он работает
   и на бесплатных моделях без «вызова функций». Модуль не знает про окна; связь с нейросетью через AX.chat (по умолчанию aiChat). */

const AX = { chat: null, run: null, subs: new Set() };
const AX_LIM = { planRounds: 12, runRounds: 40, calls: 160, perReply: 12, parseFails: 3, ctx: 90000, maxTokens: 6000 };
const axChat = o => (AX.chat || aiChat)(o);

/* ---------- разбор ответа модели ---------- */
/** JSON из текста с мелкими поправками: хвостовые запятые, «умные» кавычки вокруг ключей, комментарии. */
function axJson(s) {
  s = String(s).trim();
  const tries = [s, s.replace(/,\s*([}\]])/g, '$1'), s.replace(/^\s*\/\/.*$/gm, '').replace(/,\s*([}\]])/g, '$1'), s.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1')];
  let err; for (const x of tries) { try { return JSON.parse(x); } catch (e) { err = err || e; } }
  throw err;
}
/** Первый целый { … } или [ … ] в тексте (со скобками внутри строк). */
function axBalanced(text, from) {
  const open = text.slice(from).search(/[{[]/); if (open < 0) return null;
  const st = from + open, pair = text[st] === '{' ? ['{', '}'] : ['[', ']'];
  let depth = 0, inStr = false, esc = false;
  for (let i = st; i < text.length; i++) {
    const ch = text[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true; else if (ch === pair[0]) depth++; else if (ch === pair[1] && --depth === 0) return { s: text.slice(st, i + 1), end: i + 1, start: st };
  }
  return null;
}
function axCallsOf(v) {
  if (Array.isArray(v)) return v.flatMap(axCallsOf);
  if (!v || typeof v !== 'object') return [];
  for (const k of ['calls', 'commands', 'actions', 'tool_calls']) if (Array.isArray(v[k])) return v[k].flatMap(axCallsOf);
  const c = axNormCall(v); return c ? [c] : [];
}
/** Ответ модели → { prose, calls, bad }. bad — текст ошибки, если блок «vnmap» есть, но прочитать его не удалось. */
function axParseReply(text) {
  text = String(text || '');
  const calls = []; let bad = '', prose = text, found = false;
  const re = /```([A-Za-z0-9_-]*)[ \t]*\r?\n([\s\S]*?)```/g; let m;
  const blocks = [];
  while ((m = re.exec(text))) blocks.push({ tag: m[1].toLowerCase(), body: m[2], raw: m[0] });
  for (const b of blocks) {
    const mine = b.tag === 'vnmap';
    if (!mine && !['json', ''].includes(b.tag)) continue;
    try { const cs = axCallsOf(axJson(b.body)); if (cs.length) { calls.push(...cs); found = true; prose = prose.replace(b.raw, ''); } else if (mine) { bad = bad || 'в блоке нет команд (нужен вид {"calls":[{"cmd":"…","args":{…}}]})'; prose = prose.replace(b.raw, ''); } }
    catch (e) { if (mine) { bad = bad || 'блок vnmap не читается как JSON: ' + String(e.message || e).slice(0, 120); prose = prose.replace(b.raw, ''); } }
  }
  if (!found && !bad) {                                   // блока нет: ищем JSON с командами прямо в тексте
    let pos = 0;
    for (let k = 0; k < 6; k++) {
      const b = axBalanced(text, pos); if (!b) break; pos = b.end;
      try { const cs = axCallsOf(axJson(b.s)); if (cs.length && cs.every(c => AX_CMDS[c.cmd])) { calls.push(...cs); prose = prose.replace(b.s, ''); break; } } catch (e) { /* не JSON */ }
    }
  }
  return { prose: prose.replace(/\n{3,}/g, '\n\n').trim(), calls, bad };
}
/** План из текста ответа: нумерованные строки (если нумерации нет, строки с маркерами). */
function axParsePlan(text) {
  const rows = String(text).split('\n').map(x => x.replace(/\*\*/g, '').trimEnd());
  const take = re => {
    const steps = [], intro = [];
    for (const l of rows) {
      const m = re.exec(l);
      if (m) steps.push({ n: steps.length + 1, text: m[1].trim(), on: true });
      else if (steps.length && /^\s{2,}\S/.test(l)) steps[steps.length - 1].text += ' ' + l.trim();
      else if (!steps.length && l.trim() && !/^план готов/i.test(l.trim())) intro.push(l.trim());
    }
    return { steps, intro };
  };
  let r = take(/^\s{0,6}\d{1,2}[.)]\s+(\S.*)$/);
  if (!r.steps.length) r = take(/^\s{0,6}[-•*]\s+(\S.*)$/);
  for (const st of r.steps) st.del = /удал/i.test(st.text);
  return { steps: r.steps.slice(0, 40), intro: r.intro.join('\n').slice(0, 1500) };
}

/* ---------- подсказка ---------- */
const AX_STAGE = {
  plan: 'СЕЙЧАС ЭТАП 1: ПЛАН. Менять проект пока нельзя (команды создания, правки и удаления будут отклонены). Разберись командами чтения, затем напиши план: нумерованный список шагов («1. …»), каждый шаг — одно конкретное действие, понятное автору. В конце строка «ПЛАН ГОТОВ». Если задача — просто вопрос или совет, ответь на него без плана и без блока.',
  run: 'СЕЙЧАС ЭТАП 2: ВЫПОЛНЕНИЕ. Автор утвердил план, менять проект можно. Выполняй шаги по порядку, проверяй результаты команд. Когда всё сделано, ответь кратким итогом (что сделано, что пропущено и почему) обычным текстом без блока команд.',
};
const AX_EXT_NOTE = 'Автор общается с тобой через обычное окно чата и переносит сообщения вручную (копирует туда и обратно), поэтому делай как можно меньше кругов: запрашивай нужное сразу одной пачкой команд. Каждый твой ответ — либо блок ```vnmap с командами, либо план/итог обычным текстом.';
/** Подсказка для модели. o.all — оба этапа сразу (для файла-инструкции), o.ext — приписка про работу через чат. */
function axSystem(phase, o) {
  o = o || {};
  const stage = o.all
    ? 'ЭТАПЫ. В каждом сообщении автор называет этап, на котором ты работаешь.\n' + AX_STAGE.plan.replace('СЕЙЧАС ЭТАП', 'ЭТАП') + '\n' + AX_STAGE.run.replace('СЕЙЧАС ЭТАП', 'ЭТАП')
    : AX_STAGE[phase === 'plan' ? 'plan' : 'run'];
  return `Ты — исполнитель в программе «Карта новеллы» (VNmap): делаешь для автора визуальной новеллы рутинную работу в его проекте. Работаешь ТОЛЬКО командами из списка ниже: экрана ты не видишь, всё узнаёшь командами чтения.

КАК ОТВЕЧАТЬ
Если нужны команды, в конце ответа поставь ровно один блок:
\`\`\`vnmap
{"calls":[{"cmd":"имя_команды","args":{"аргумент":"значение"}}]}
\`\`\`
В блоке может быть до ${AX_LIM.perReply} команд, они выполнятся по порядку. Программа пришлёт результаты следующим сообщением. Блок — только корректный JSON. Когда работа окончена, ответь обычным текстом без блока: это твой итог.

ПРАВИЛА
1. Сначала читай, потом меняй. Не выдумывай id: бери их из ответов команд или называй блок, персонажа, переменную по названию.
2. Не создавай то, что уже есть: сначала посмотри списки.
3. Все правки попадают в копию проекта, автор их проверит и примет. Пиши только то, о чём просил автор.
4. Текст новеллы (реплики, рассказ) пиши лишь по просьбе автора: он пометится как «ИИ-черновик». Уже написанный автором текст без явной просьбы не переписывай. Сомневаешься — оставь замечание командой add_comment.
5. Удалять можно только командами delete_*: программа спросит разрешение у автора. Если он отказал, не повторяй.
6. Отвечай по-русски, коротко. Не хватает данных или задача неясна — задай один уточняющий вопрос обычным текстом без блока.${o.ext ? '\n7. ' + AX_EXT_NOTE : ''}

${stage}

КОМАНДЫ (* — обязательный аргумент)
${axDescribe()}`;
}

/* ---------- состояние запуска ---------- */
const axEmit = () => { for (const f of AX.subs) { try { f(AX.run); } catch (e) { console.error(e); } } };
function axNewRun(task, o) {
  const snap = axSnapshot(P);
  return { id: uid('ax'), task: String(task).slice(0, 4000), phase: 'idle', Q: snap.Q, ai: snap.ai, base: rvLocal(), puid: P.uid || '', dis: {}, msgs: [], log: [], plan: null, answer: '', err: null, at: Date.now(), ac: null, pendingAsk: null, stop: false,
    mode: 'plan', phaseRounds: 0, stats: { rounds: 0, calls: 0, writes: 0, sent: 0, got: 0 }, model: o && o.ext ? 'chat' : aiCfg().prov + ' / ' + (aiModel(aiCfg().prov) || ''), fails: 0, ext: !!(o && o.ext), extWait: null, extSent: 0, extPhase: '', extShort: !!(o && o.short) };
}
const axPhaseOf = run => (run.phase === 'plan' || run.phase === 'plan-ready' || run.phase === 'idle' ? 'plan' : 'run');
/** Сколько правок в копии по сравнению с живым проектом на начало запуска. */
function axChanges(run) { const d = mgDiff(run.base, mgEntities(run.Q)); return d.set.length + d.del.length; }
/** Сообщения для модели: старые ответы команд сжимаются, чтобы не упереться в предел окна. */
function axMsgs(run) {
  const n = run.msgs.length;
  let out = run.msgs.map((x, i) => ({ role: x.role, content: x.tool && i < n - 6 && x.content.length > 500 ? x.content.slice(0, 400) + '\n… (старый ответ команд сокращён; нужно — запросите снова)' : x.content }));
  let total = out.reduce((s, x) => s + x.content.length, 0);
  for (let i = 1; i < n - 4 && total > AX_LIM.ctx; i++) { if (out[i].content.length > 700) { total -= out[i].content.length - 700; out[i] = { role: out[i].role, content: out[i].content.slice(0, 600) + '…' }; } }
  return out;
}
const axBrief = run => axPack([Object.assign({ ok: true }, AX_CMDS.project_info.run(run.Q, {}, { ai: run.ai }))]);
const axAskFn = run => info => new Promise(res => { run.pendingAsk = { info, res }; axEmit(); });
function axLogCall(run, call, res, phase) {
  const def = AX_CMDS[call.cmd];
  run.log.push({ i: run.log.length + 1, cmd: call.cmd, kind: def ? def.kind : '?', args: call.args, ok: !!res.ok, res: res.ok ? { title: res.title || res.name || res.block || res.from && (res.from + ' → ' + res.to) || '', id: res.id || res.file || '' } : null, error: res.ok ? '' : res.error, declined: !!res.declined, phase });
  if (run.log.length > 400) run.log.splice(0, run.log.length - 400);
}

/* ---------- работа через обычный чат (без ключа) ----------
   Вместо запроса к нейросети программа готовит текст сообщения. Автор вставляет его в Claude, ChatGPT или другой чат, а ответ чата
   вставляет обратно. Дальше всё как обычно: чтение выполняется сразу, правки идут в копию, план утверждается, правки проверяются. */
const AX_EXT_FOOT = '\n\n(Ответь по правилам: либо блок ```vnmap с командами, либо план/итог обычным текстом.)';
/** Вся переписка запуска одним текстом: для нового чата посреди работы. */
function axExtTranscript(run) {
  const m = axMsgs(run);
  return m.map(x => (x.role === 'user' ? (x.tool ? 'РЕЗУЛЬТАТЫ ПРОГРАММЫ' : 'АВТОР') : 'ТЫ (ТВОЙ ПРЕДЫДУЩИЙ ОТВЕТ)') + ':\n' + x.content).join('\n\n');
}
/** Что скопировать в чат на этом круге. */
function axExtPrompt(run, phase) {
  const last = run.msgs[run.msgs.length - 1].content, stage = AX_STAGE[phase === 'plan' ? 'plan' : 'run'];
  if (!run.extSent) {
    const head = run.extShort ? 'Работай по инструкции «ИИ-исполнитель для Карты новеллы» (она есть в этом чате).\n' + stage : axSystem(phase, { ext: true });
    return head + '\n\n=== СООБЩЕНИЕ АВТОРА ===\n' + (run.msgs.length > 1 ? axExtTranscript(run) : last) + AX_EXT_FOOT;
  }
  return (run.extPhase !== phase ? stage + '\n\n' : '') + last + AX_EXT_FOOT;
}
/** Ждёт, пока автор вставит ответ чата (axExtReply). Останов прерывает ожидание. */
function axExtChat(run, phase) {
  return new Promise(resolve => {
    const sig = run.ac && run.ac.signal;
    const fin = r => { if (run.extWait && run.extWait.resolve === fin) run.extWait = null; if (sig) sig.removeEventListener('abort', onAbort); resolve(r); };
    const onAbort = () => fin({ ok: false, aborted: true, err: { code: 'aborted' } });
    if (sig && sig.aborted) return fin({ ok: false, aborted: true, err: { code: 'aborted' } });
    if (sig) sig.addEventListener('abort', onAbort, { once: true });
    run.extWait = { prompt: axExtPrompt(run, phase), phase, resolve: fin, at: Date.now() };
    run.extPhase = phase; run.extSent = (run.extSent || 0) + 1;
    axEmit();
  });
}
/** Автор вставил ответ чата. Возвращает true, если его ждали. */
function axExtReply(text) {
  const run = AX.run, w = run && run.extWait; text = String(text || '').trim();
  if (!w || !text) return false;
  w.resolve({ ok: true, text: text.slice(0, 200000) }); return true;
}
/** Автор открыл новый чат: следующее сообщение содержит инструкцию и всю переписку заново. */
function axExtNewChat() {
  const run = AX.run, w = run && run.extWait; if (!w) return;
  run.extSent = 0; w.prompt = axExtPrompt(run, w.phase); run.extSent = 1; axEmit();
}

/* ---------- цикл ---------- */
/** Один круг: запрос к модели → разбор → выполнение команд. Возвращает 'next' (ещё круг), 'final' (ответ без команд) или 'stop'. */
async function axRound(run) {
  const phase = axPhaseOf(run);
  run.ac = new AbortController(); run.stats.rounds++;
  const sys = axSystem(phase, { ext: run.ext }), msgs = axMsgs(run);
  run.stats.sent += sys.length + msgs.reduce((s, x) => s + x.content.length, 0);
  run.stats.tin = (run.stats.tin != null ? run.stats.tin : Math.round((run.stats.sent - sys.length - msgs.reduce((s, x) => s + x.content.length, 0)) / 2.8)) + aiTokEst(sys) + msgs.reduce((s, x) => s + aiTokEst(x.content), 0);
  axEmit();
  const cfg = aiCfg();
  let r;
  try { r = run.ext ? await axExtChat(run, phase, sys, msgs) : await axChat({ provider: cfg.prov, model: aiModel(cfg.prov), system: sys, messages: msgs, maxTokens: AX_LIM.maxTokens, signal: run.ac.signal }); }
  catch (e) { console.warn('ax:', e); r = { ok: false, err: { code: 'crash', msg: String(e && e.message || e).slice(0, 200) } }; }
  if (run.stop || (r && r.aborted)) { run.phase = 'stopped'; return 'stop'; }
  if (!r || !r.ok) { run.err = r && r.err ? r.err : { code: 'unknown' }; run.phase = 'error'; return 'stop'; }
  run.stats.got += r.text.length;
  run.stats.tout = (run.stats.tout != null ? run.stats.tout : Math.round((run.stats.got - r.text.length) / 2.8)) + aiTokEst(r.text);
  run.msgs.push({ role: 'assistant', content: r.text });
  const pr = axParseReply(r.text);
  if (pr.bad && !pr.calls.length) {
    if (++run.fails > AX_LIM.parseFails) { run.err = { code: 'unreadable', msg: pr.bad }; run.phase = 'error'; return 'stop'; }
    run.msgs.push({ role: 'user', tool: true, content: 'Ошибка: ' + pr.bad + '. Пришлите команды ещё раз одним блоком ```vnmap с корректным JSON.' });
    return 'next';
  }
  run.fails = 0;
  if (!pr.calls.length) { run.prose = pr.prose || r.text; return 'final'; }
  const results = [], ctx = { Q: run.Q, ai: run.ai, phase, ask: axAskFn(run) };
  const calls = pr.calls.slice(0, AX_LIM.perReply);
  for (const c of calls) {
    if (run.stop) { run.phase = 'stopped'; return 'stop'; }
    if (run.stats.calls >= AX_LIM.calls) { results.push({ ok: false, cmd: c.cmd, error: 'Достигнут предел команд за одно задание (' + AX_LIM.calls + '). Закончите итогом.' }); break; }
    run.stats.calls++;
    const res = await axExec(ctx, c);
    if (res.ok && AX_CMDS[c.cmd] && AX_CMDS[c.cmd].kind !== 'read') run.stats.writes++;
    axLogCall(run, c, res, phase);
    results.push(res);
    axEmit();
  }
  if (pr.calls.length > calls.length) results.push({ ok: false, error: 'В одном ответе принято только ' + AX_LIM.perReply + ' команд, остальные (' + (pr.calls.length - calls.length) + ') не выполнены: пришлите их следующим блоком.' });
  run.msgs.push({ role: 'user', tool: true, content: '[Результаты команд]\n' + axPack(results) });
  return 'next';
}
async function axLoop(run) {
  while (true) {
    const phase = axPhaseOf(run), cap = phase === 'plan' ? AX_LIM.planRounds : AX_LIM.runRounds;
    if (run.phaseRounds >= cap) { run.err = { code: 'limit' }; run.phase = 'error'; break; }
    run.phaseRounds = (run.phaseRounds || 0) + 1;
    const st = await axRound(run);
    if (st === 'stop') break;
    if (st === 'final') {
      if (phase === 'plan') {
        const pl = axParsePlan(run.prose);
        if (pl.steps.length) { run.plan = Object.assign(pl, { text: run.prose }); run.phase = 'plan-ready'; }
        else { run.answer = run.prose; run.phase = 'done'; }
      } else { run.answer = run.prose; run.phase = 'done'; }
      break;
    }
  }
  run.ac = null; axEmit();
  return run;
}

/* ---------- действия владельца ---------- */
/** Начать задание: копия проекта, сводка, этап плана. */
async function axStart(task, o) {
  if (AX.run && ['plan', 'run'].includes(AX.run.phase)) throw new Error('ax:busy');
  if (!axMemberOf(P)) { axEnsureMember(P); commit(true); }       // ИИ становится участником-автором: его правки подписываются и проверяются
  const run = AX.run = axNewRun(task, o);
  run.phase = 'plan';
  run.msgs.push({ role: 'user', content: 'Задание автора:\n' + run.task + '\n\n[Сводка проекта]\n' + axBrief(run) });
  axEmit();
  return axLoop(run);
}
/** Ответить на вопрос модели или уточнить задание на этапе плана. */
async function axSay(text) {
  const run = AX.run; if (!run || !['plan-ready', 'done', 'stopped'].includes(run.phase) || !String(text || '').trim()) return run;
  run.msgs.push({ role: 'user', content: String(text).slice(0, 4000) });
  run.err = null; run.plan = null; run.answer = ''; run.mode = 'plan'; run.phase = 'plan'; run.phaseRounds = 0; run.stop = false;
  axEmit();
  return axLoop(run);
}
/** Утвердить план: steps — шаги с признаком on. note — пожелание автора. */
async function axApprove(steps, note) {
  const run = AX.run; if (!run || run.phase !== 'plan-ready') return run;
  const list = steps || run.plan.steps, on = list.filter(s => s.on), off = list.filter(s => !s.on);
  if (!on.length) return run;
  run.plan.steps = list; run.mode = 'run'; run.phase = 'run'; run.phaseRounds = 0; run.stop = false;
  run.msgs.push({ role: 'user', content: '[Автор утвердил план] Выполни шаги: ' + on.map(s => s.n + '. ' + s.text).join(' | ') + (off.length ? '. НЕ выполняй шаги: ' + off.map(s => s.n + '. ' + s.text).join(' | ') : '') + (note ? '. Пожелание автора: ' + String(note).slice(0, 1000) : '') + '. Теперь менять проект можно.' });
  axEmit();
  return axLoop(run);
}
/** Повторить последний запрос после ошибки связи. */
async function axRetry() {
  const run = AX.run; if (!run || run.phase !== 'error') return run;
  run.err = null; run.stop = false; run.phase = run.mode === 'run' ? 'run' : 'plan'; run.phaseRounds = Math.max(0, (run.phaseRounds || 1) - 1);
  axEmit();
  return axLoop(run);
}
/** Остановить: запрос прерывается, начатая команда доводится до конца. Сделанное остаётся в копии. */
function axStop() {
  const run = AX.run; if (!run) return;
  run.stop = true;
  if (run.ac) { try { run.ac.abort(); } catch (e) { /* уже закончено */ } }
  if (run.pendingAsk) { const a = run.pendingAsk; run.pendingAsk = null; a.res(false); }
}
/** Ответ владельца на вопрос об удалении. */
function axAnswerAsk(yes) { const run = AX.run; if (!run || !run.pendingAsk) return; const a = run.pendingAsk; run.pendingAsk = null; a.res(!!yes); axEmit(); }
/** Отказаться от копии: все правки ИИ пропадают. */
function axDiscard() { const run = AX.run; if (run && run.ac) { run.stop = true; try { run.ac.abort(); } catch (e) { /* ничего */ } } AX.run = null; axEmit(); }
