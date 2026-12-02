'use strict';
/* ====== ИИ-исполнитель: окно и проверка правок (1.7.38) ======
   Окно ведёт задание по шагам: поручение → план с галочками → выполнение с журналом → проверка правок.
   Всё, что делает ИИ, лежит в КОПИИ проекта (aiexec.js), а в живой проект попадает только то, что автор принял в окне проверки:
   там тот же разбор «принять / вернуть с замечанием / отклонить», что и для правок соавторов (review.js), только источник — не ветка GitHub, а копия ИИ.
   Копия с непринятыми правками хранится в файловом хранилище (ключ abase_…), поэтому переживает перезагрузку. */

Object.assign(D, {
  'axu.btn': ['ИИ-исполнитель', 'AI at work'],
  'axu.title': ['ИИ-исполнитель', 'AI at work'],
  'axu.lead': ['Поручите ИИ рутинную работу в проекте: завести персонажей и переменные, добавить блоки, проверить сюжет, набросать черновик главы. ИИ работает не в вашем проекте, а в его копии, и всё сделанное вы проверяете и принимаете сами.', 'Give the AI routine work in the project: create characters and variables, add blocks, check the story, sketch a chapter draft. The AI works not in your project but in a copy of it, and you review and accept everything it did.'],
  'axu.how.h': ['Как это работает', 'How it works'],
  'axu.how.1': ['ИИ читает проект и составляет план. Пока вы его не утвердили, ничего не меняется.', 'The AI reads the project and writes a plan. Nothing changes until you approve it.'],
  'axu.how.2': ['Вы отмечаете нужные шаги и нажимаете «Выполнить». ИИ делает их в копии.', 'You tick the steps you want and press “Run”. The AI does them in the copy.'],
  'axu.how.3': ['Вы смотрите правки: принимаете, возвращаете ИИ с замечанием или отклоняете. Удаление ИИ делает только с вашего разрешения, текст новеллы пишет лишь черновиками.', 'You go through the changes: accept, return to the AI with a comment, or reject. The AI deletes only with your permission and writes novel text only as drafts.'],
  'axu.task': ['Что поручить ИИ', 'What to ask the AI'],
  'axu.task.ph': ['Например: добавь после блока «Начало» блок «Кухня» с черновиком главы…', 'For example: add a “Kitchen” block after “Start” with a chapter draft…'],
  'axu.ex.h': ['Примеры', 'Examples'],
  'axu.ex.1': ['Проверь проект и скажи, что исправить в первую очередь', 'Check the project and tell me what to fix first'],
  'axu.ex.1.t': ['Проверь проект: найди тупики, недостижимые блоки и пустые главы. Ничего не меняй, просто составь список, что исправить в первую очередь.', 'Check the project: find dead ends, unreachable blocks and empty chapters. Change nothing, just list what to fix first.'],
  'axu.ex.2': ['Завести персонажей', 'Create characters'],
  'axu.ex.2.t': ['Заведи персонажей: Анна — подруга главной героини, Марк — сосед. Каждому дай свой цвет и короткую пометку-описание.', 'Create characters: Anna is the heroine\'s friend, Mark is a neighbour. Give each their own colour and a short description.'],
  'axu.ex.3': ['Добавить блок с черновиком', 'Add a block with a draft'],
  'axu.ex.3.t': ['Добавь после стартового блока новый блок «Кухня» с главой-черновиком: героиня завтракает и находит на столе письмо. Текст напиши коротким черновиком.', 'Add a new block “Kitchen” after the start block with a draft chapter: the heroine has breakfast and finds a letter on the table. Write the text as a short draft.'],
  'axu.send': ['Что уйдёт к ИИ: ваше поручение, сводка проекта (числа и названия) и то, что ИИ сам запросит по ходу работы: списки, блоки, тексты глав. Ключ и доступ к файлам не передаются.', 'What goes to the AI: your request, a project summary (numbers and names) and what the AI itself asks for as it works: lists, blocks, chapter texts. Keys and file access are not sent.'],
  'axu.plan.btn': ['Составить план', 'Make a plan'],
  'axu.consent.t': ['Отправить проект ИИ?', 'Send the project to the AI?'],
  'axu.consent.p': ['ИИ будет читать ваш проект через интернет у выбранного поставщика ({0}): сначала сводку, потом те блоки и тексты глав, которые ему понадобятся. Если проект нельзя показывать посторонним, выберите локальную модель (Ollama или LM Studio) в настройках ИИ.', 'The AI will read your project over the internet at the chosen provider ({0}): first a summary, then the blocks and chapter texts it needs. If the project must not be shown to others, choose a local model (Ollama or LM Studio) in the AI settings.'],
  'axu.consent.ok': ['Понятно, продолжить', 'Understood, continue'],
  'axu.busy.plan': ['ИИ читает проект и составляет план…', 'The AI is reading the project and making a plan…'],
  'axu.busy.run': ['ИИ выполняет план в копии проекта…', 'The AI is carrying out the plan in the project copy…'],
  'axu.stat': ['Запросов к модели: {0} · команд: {1} · правок: {2}', 'Model requests: {0} · commands: {1} · changes: {2}'],
  'axu.stop': ['Остановить', 'Stop'],
  'axu.stopped': ['Остановлено. Сделанное остаётся в копии: его можно проверить или продолжить.', 'Stopped. What was done stays in the copy: you can review it or continue.'],
  'axu.plan.h': ['План ИИ', 'The AI\'s plan'],
  'axu.plan.p': ['Снимите галочки с шагов, которые не нужны. ИИ выполнит только отмеченные.', 'Untick the steps you do not want. The AI will do only the ticked ones.'],
  'axu.step.del': ['удаление: спросим отдельно', 'deletion: we will ask separately'],
  'axu.note': ['Пожелание к выполнению (необязательно)', 'A wish for the run (optional)'],
  'axu.note.ph': ['Например: цвет блока сделай оранжевым', 'For example: make the block orange'],
  'axu.clar': ['Уточнить или поправить план', 'Clarify or amend the plan'],
  'axu.clar.ph': ['Что изменить в плане или на какой вопрос ИИ ответить…', 'What to change in the plan, or the answer to the AI\'s question…'],
  'axu.clar.btn': ['Отправить', 'Send'],
  'axu.run': ['Выполнить отмеченное ({0})', 'Run the ticked steps ({0})'],
  'axu.run.none': ['Отметьте хотя бы один шаг', 'Tick at least one step'],
  'axu.cancel': ['Отменить задание', 'Cancel the task'],
  'axu.cancel.q': ['Отказаться от копии?', 'Drop the copy?'],
  'axu.cancel.p': ['Правки ИИ, которые вы ещё не разобрали ({0}), пропадут. Ваш проект не изменится.', 'The AI\'s changes you have not gone through yet ({0}) will be lost. Your project stays as it is.'],
  'axu.cancel.ok': ['Отказаться', 'Drop'],
  'axu.ask.h': ['ИИ просит разрешения', 'The AI asks for permission'],
  'axu.ask.what': ['Удалить: {0}', 'Delete: {0}'],
  'axu.ask.p': ['Удаляется только в копии. В вашем проекте ничего не изменится, пока вы не примете это в окне проверки.', 'It is deleted in the copy only. Nothing changes in your project until you accept it in the review window.'],
  'axu.ask.yes': ['Разрешить удаление', 'Allow deletion'], 'axu.ask.no': ['Не удалять', 'Do not delete'],
  'axu.done.h': ['Итог ИИ', 'The AI\'s summary'],
  'axu.done.empty': ['ИИ закончил, ответа текстом нет.', 'The AI finished without a text reply.'],
  'axu.todo': ['Правок ждёт проверки: {0}', 'Changes waiting for review: {0}'],
  'axu.todo.none': ['В копии нет правок, которые ждут вашего решения.', 'The copy has no changes waiting for your decision.'],
  'axu.review': ['Проверить правки ({0})', 'Review the changes ({0})'],
  'axu.review.btn': ['Проверить правки', 'Review the changes'],
  'axu.finish': ['Закрыть задание', 'Close the task'],
  'axu.more.h': ['Ещё поручение в той же копии', 'Another request in the same copy'],
  'axu.more.ph': ['Уточните, что доделать или исправить…', 'Say what to finish or fix…'],
  'axu.more.btn': ['Поручить', 'Ask'],
  'axu.again': ['Продолжить работу', 'Continue the work'],
  'axu.again.t': ['Продолжай с того места, где остановился.', 'Continue from where you stopped.'],
  'axu.new': ['Новое задание с чистого листа', 'A new task from scratch'],
  'axu.err.h': ['ИИ остановился', 'The AI stopped'],
  'axu.e.limit': ['ИИ сделал слишком много кругов и не закончил. Нажмите «Повторить» или упростите задание.', 'The AI went round too many times and did not finish. Press “Retry” or make the task simpler.'],
  'axu.e.unreadable': ['Модель несколько раз ответила так, что программа не смогла разобрать команды. Бесплатные и маленькие модели иногда путают формат: попробуйте другую модель или упростите задание.', 'The model answered several times in a way the program could not parse. Free and small models sometimes mix up the format: try another model or simplify the task.'],
  'axu.e.crash': ['Не удалось обратиться к модели: {0}', 'Could not reach the model: {0}'],
  'axu.retry': ['Повторить', 'Retry'],
  'axu.j': ['Журнал: действий {0}, из них правок {1}', 'Log: {0} actions, {1} of them changes'],
  'axu.j.reads': ['Показать и чтения', 'Show reads too'],
  'axu.j.hidereads': ['Скрыть чтения', 'Hide reads'],
  'axu.j.draft': ['черновик', 'draft'],
  'axu.j.declined': ['не разрешено', 'not allowed'],
  'axu.j.plan': ['план', 'plan'],
  'axu.member': ['ИИ-исполнитель добавлен в список участников: его правки подписаны, а в «Кто что сделал» видно, что сделал ИИ.', 'The AI executor was added to the member list: its changes are signed and “Who did what” shows what it did.'],
  'axu.restored': ['Вернулась копия с непринятыми правками ИИ от {0}.', 'A copy with unreviewed AI changes from {0} came back.'],
  'axu.saved.h': ['Есть неразобранные правки ИИ', 'There are unreviewed AI changes'],
  'axu.saved.p': ['Задание: «{0}». Правок ждёт проверки: {1}.', 'Task: “{0}”. Changes waiting for review: {1}.'],
  'axu.other': ['Копия ИИ относится к другому проекту и сброшена.', 'The AI copy belonged to another project and was dropped.'],
  'axu.busy.other': ['ИИ ещё работает над предыдущим заданием.', 'The AI is still working on the previous task.'],
  'axu.done.toast': ['ИИ закончил. Правок ждёт проверки: {0}. Откройте «ИИ-исполнитель».', 'The AI finished. Changes waiting for review: {0}. Open “AI at work”.'],
  'axu.err.toast': ['ИИ остановился. Откройте «ИИ-исполнитель».', 'The AI stopped. Open “AI at work”.'],
  'axu.ask.toast': ['ИИ просит разрешения на удаление.', 'The AI asks permission to delete.'],
  /* через обычный чат */
  'axu.ext.btn': ['Через обычный чат', 'Via a regular chat'],
  'axu.ext.tip': ['Без ключа: программа готовит сообщение, вы вставляете его в Claude, ChatGPT или другой чат, а ответ чата — обратно.', 'No key needed: the program prepares a message, you paste it into Claude, ChatGPT or another chat and paste the chat\'s reply back.'],
  'axu.ext.info.h': ['Нет ключа? Работа через обычный чат', 'No key? Work through a regular chat'],
  'axu.ext.info.p': ['Подойдёт любой чат в браузере или приложении: Claude, ChatGPT, Gemini, DeepSeek и другие. Программа готовит сообщение, вы вставляете его в чат, а ответ чата вставляете обратно. Чтение проекта и правки программа делает сама: тот же план, та же копия и та же проверка. Кругов обычно несколько, каждый раз копируется новое сообщение. В чат уходит то, что вы туда вставите.', 'Any chat in a browser or app will do: Claude, ChatGPT, Gemini, DeepSeek and others. The program prepares a message, you paste it into the chat and paste the chat\'s reply back. The program reads the project and makes the changes itself: the same plan, the same copy and the same review. There are usually several rounds, and each time you copy a new message. The chat gets only what you paste into it.'],
  'axu.ext.file': ['Скачать инструкцию для чата (.md)', 'Download the chat instruction (.md)'],
  'axu.ext.file.h': ['Один раз положите её в «инструкции проекта» Claude или ChatGPT (или в навык, или в свой GPT): тогда сообщения станут короче.', 'Put it once into the Claude or ChatGPT “project instructions” (or a skill, or your own GPT): then the messages get shorter.'],
  'axu.ext.short': ['Инструкция уже есть в чате: делать сообщение короче', 'The instruction is already in the chat: make the message shorter'],
  'axu.ext.mode': ['Работа через обычный чат: сообщения копируются вручную', 'Working through a regular chat: messages are copied by hand'],
  'axu.ext.h': ['Обмен с чатом', 'Chat exchange'],
  'axu.ext.round': ['Круг {0}: ждём ответ чата', 'Round {0}: waiting for the chat\'s reply'],
  'axu.ext.s1': ['Скопируйте сообщение ниже и вставьте его в чат.', 'Copy the message below and paste it into the chat.'],
  'axu.ext.s2': ['Дождитесь ответа, скопируйте его целиком и вставьте в поле «Ответ чата».', 'Wait for the reply, copy all of it and paste it into the “Chat reply” field.'],
  'axu.ext.s3': ['Нажмите «Отправить ответ»: программа выполнит команды из ответа и подготовит следующее сообщение.', 'Press “Send reply”: the program runs the commands from the reply and prepares the next message.'],
  'axu.ext.msg': ['Сообщение для чата', 'Message for the chat'],
  'axu.ext.copy': ['Скопировать сообщение', 'Copy the message'],
  'axu.ext.copied': ['Сообщение скопировано: вставьте его в чат.', 'The message is copied: paste it into the chat.'],
  'axu.ext.copyfail': ['Не удалось скопировать: выделите текст в поле и скопируйте сами.', 'Could not copy: select the text in the field and copy it yourself.'],
  'axu.ext.size': ['{0} знаков', '{0} characters'],
  'axu.ext.new': ['Новый чат', 'New chat'],
  'axu.ext.new.t': ['Открыли в чате новый разговор? Нажмите: сообщение снова будет содержать инструкцию и всю переписку.', 'Started a new conversation in the chat? Press: the message will again contain the instruction and the whole exchange.'],
  'axu.ext.reply': ['Ответ чата', 'Chat reply'],
  'axu.ext.reply.ph': ['Вставьте сюда ответ чата целиком…', 'Paste the chat\'s whole reply here…'],
  'axu.ext.send': ['Отправить ответ', 'Send reply'],
  'axu.ext.file.t': ['Инструкция сохранена. Положите её в чат (подсказка под кнопкой).', 'The instruction is saved. Put it into the chat (see the hint under the button).'],
  /* проверка правок */
  'axu.rv.t': ['Правки ИИ-исполнителя', 'AI executor\'s changes'],
  'axu.rv.sub': ['Задание: «{0}». Решите по каждому изменению: принять в проект, вернуть ИИ с замечанием или отклонить.', 'Task: “{0}”. Decide on each change: accept it into the project, return it to the AI with a comment, or reject it.'],
  'axu.rv.tip.accept': ['Перенести в ваш проект', 'Move into your project'],
  'axu.rv.tip.return': ['Вернуть ИИ с замечанием: он доработает', 'Return to the AI with a comment: it will rework it'],
  'axu.rv.tip.reject': ['Не принимать: в проект не попадёт', 'Do not accept: it will not reach the project'],
  'axu.rv.all': ['Принять всё от ИИ ({0})', 'Accept everything from the AI ({0})'],
  'axu.rv.comment': ['Замечание для ИИ', 'Comment for the AI'],
  'axu.rv.go': ['Применить решения', 'Apply decisions'],
  'axu.rv.back': ['Замечания ушли ИИ: он составит новый план.', 'The comments went to the AI: it will make a new plan.'],
  'axu.rv.msg.h': ['Автор проверил ваши правки. Доработайте:', 'The author has reviewed your changes. Please rework:'],
  'axu.rv.msg.rej': ['Автор отклонил (не возвращайтесь к этому): {0}.', 'The author rejected (do not come back to this): {0}.'],
  'axu.rv.msg.acc': ['Принято в проект: {0}.', 'Accepted into the project: {0}.'],
  'axu.rv.msg.out': ['Правки в копии, которые автор ещё не разобрал, остаются на проверке.', 'Changes in the copy the author has not reviewed yet stay pending.'],
  'axu.rv.need': ['Запустить доработку можно, когда ИИ подключён: Настройки → Подключения → ИИ.', 'Rework can start once the AI is connected: Settings → Connections → AI.'],
  'axu.rv.empty': ['ИИ в копии ничего не изменил.', 'The AI changed nothing in the copy.'],
});

const AXU = { m: null, rm: null, draft: { task: '', say: '', note: '', reply: '' }, extShort: false, last: '', showReads: false, restoring: false, token: 0, io: Promise.resolve() };
const AXU_NOUN = { node: 'node', edge: 'edge', file: 'file', char: 'char', var: 'var', comment: 'note' };
const AXU_EXAMPLES = [1, 2, 3];

/* ---------- копия и её хранение ---------- */
/** Копия ИИ в том же виде, что и «мой проект» у проверки (см. rvLocal). */
const axuA = run => mgEntities(normalize(mgClone(run.Q)));
/** Правки в копии, которые ещё ждут решения автора (то же вычисление, что и в окне проверки). */
function axuTodo(run) {
  if (!run) return [];
  try { const L = rvLocal(); return rvState(rvItems(run.base, axuA(run), L), run.dis || (run.dis = {})).todo; } catch (e) { return []; }
}
const axuKey = () => 'abase_' + ((P && P.uid) || 'x');
/** Запись и стирание копии идут по очереди: стирание не обгоняет запись, и сброшенная копия не оживает. */
const axuQ = fn => (AXU.io = AXU.io.then(fn, fn));
function axuSave(run) {
  if (!run || !P) return Promise.resolve();
  const key = axuKey(), data = { v: 1, task: run.task, at: run.at, answer: run.answer || '', dis: run.dis || {}, model: run.model, stats: run.stats, puid: run.puid, ext: !!run.ext, log: run.log.slice(-120), A: [...axuA(run)], B: [...run.base] };
  return axuQ(async () => { try { await blobPut(key, new Blob([JSON.stringify(data)], { type: 'application/json' })); } catch (e) { /* не страшно: останется только в памяти */ } });
}
function axuForget() {
  const key = axuKey();
  return axuQ(async () => { BLOB.mem.delete(key); try { const db = await blobOpen(); if (db) await idbDo(db, 'readwrite', st => st.delete(key)); } catch (e) { /* уже нет */ } });
}
async function axuLoad() {
  try { const b = await blobGet(axuKey()); if (!b) return null; const d = JSON.parse(await b.text()); return d && d.v === 1 && Array.isArray(d.A) && Array.isArray(d.B) ? d : null; } catch (e) { return null; }
}
/** Собирает запуск из сохранённой копии: он «закончен», но с ним можно продолжить разговор. */
function axuRestoreRun(d) {
  const Q = normalize(mgBuild(new Map(d.A), P));
  const run = { id: uid('ax'), task: String(d.task || ''), phase: 'done', Q, ai: (axMemberOf(Q) || {}).id || AX_ID, base: new Map(d.B), puid: P.uid || '', dis: d.dis && typeof d.dis === 'object' ? d.dis : {}, msgs: [], log: Array.isArray(d.log) ? d.log : [], plan: null,
    answer: String(d.answer || ''), err: null, at: d.at || Date.now(), ac: null, pendingAsk: null, stop: false, mode: 'plan', phaseRounds: 0, stats: d.stats || { rounds: 0, calls: 0, writes: 0, sent: 0, got: 0 }, model: d.model || '', fails: 0, ext: !!d.ext, extWait: null, extSent: 0, extPhase: '', extShort: false, restored: true };
  run.msgs.push({ role: 'user', content: 'Задание автора:\n' + run.task + '\n\n[Сводка проекта]\n' + axBrief(run) }, { role: 'assistant', content: run.answer || 'Готово.' });
  return run;
}
/** Закрыть задание: копия сбрасывается, сохранённое стирается. */
async function axuDrop() { axDiscard(); await axuForget(); axuRepaint(); }

/* ---------- события исполнителя ---------- */
function axuOnEmit(run) {
  const open = !!(AXU.m && !AXU.m.closed);
  if (run && run.pendingAsk && !open) { toast(t('axu.ask.toast'), 6000); openAiExec(); return; }
  const ph = run ? run.phase : '';
  if (ph !== AXU.last) {
    const prev = AXU.last; AXU.last = ph;
    if (run && ['done', 'stopped', 'error'].includes(ph) && ['plan', 'run'].includes(prev)) {
      if (axuTodo(run).length) axuSave(run); else axuForget();
      if (!open) { if (ph === 'error') toast(t('axu.err.toast'), 6000); else if (ph === 'done') toast(t('axu.done.toast', axuTodo(run).length), 8000); }
    }
  }
  if (open) axuRepaint();
}
AX.subs.add(axuOnEmit);


/** Файл-инструкция для чатов (Claude: инструкции проекта или навык; ChatGPT: инструкции проекта или свой GPT). */
function axuInstruction() {
  return '---\nname: vnmap-ai-executor\ndescription: Работа с проектом визуальной новеллы из программы «Карта новеллы»: чтение проекта, план и правки командами в формате vnmap. Используй, когда автор присылает сообщение с заданием или с результатами команд.\n---\n\n' +
    '# ИИ-исполнитель для «Карты новеллы»\n\n' +
    '## Как этим пользоваться\n' +
    '1. Положите этот файл в чат один раз: Claude — «инструкции проекта» или навык (Skills); ChatGPT — «инструкции проекта» или настройки своего GPT; в другом чате можно просто вставить текст ниже первым сообщением.\n' +
    '2. В «Карте новеллы» откройте «ИИ-исполнитель», напишите задание, нажмите «Через обычный чат» и отметьте «Инструкция уже есть в чате».\n' +
    '3. Копируйте сообщения программы в чат, а ответы чата вставляйте обратно.\n' +
    '4. Правки не попадают в ваш проект, пока вы не принимали их в окне проверки.\n\n' +
    '## Инструкция для чата\n\n' + axSystem('plan', { all: true, ext: true }) + '\n';
}
async function axuSaveInstruction() {
  const ok = await saveFile('vnmap-ai-executor.md', new Blob([axuInstruction()], { type: 'text/markdown' }), 'text/markdown');
  if (ok) toast(t('axu.ext.file.t'), 6000);
}
/** Окно обмена с обычным чатом: сообщение для копирования и поле для ответа. */
function axuExtCard(run) {
  const w = run.extWait;
  const ta = h('textarea', { class: 'inp axu-ta mono', id: 'axu-ext-prompt', rows: '7', readonly: true, spellcheck: 'false' }); ta.value = w.prompt;
  const reply = axuTa('reply', t('axu.ext.reply.ph'), 5, { sync: () => { const b = document.getElementById('axu-ext-send'); if (b) b.disabled = !AXU.draft.reply.trim(); }, run: () => axuExtSend() });
  reply.id = 'axu-ext-reply';
  return h('div', { class: 'axu-extc', id: 'axu-extc' },
    h('div', { class: 'axu-ext-h' }, icon('chat', 15), h('b', t('axu.ext.h')), h('span', { class: 'hint' }, ' · ' + t('axu.ext.round', run.stats.rounds))),
    h('ol', { class: 'axu-ext-s' }, ...[1, 2, 3].map(n => h('li', t('axu.ext.s' + n)))),
    h('div', { class: 'lbl' }, t('axu.ext.msg') + ' · ' + t('axu.ext.size', w.prompt.length)), ta,
    h('div', { class: 'row-actions left', style: { margin: '6px 0 2px' } },
      h('button', { class: 'btn primary sm', id: 'axu-ext-copy', type: 'button', onclick: async () => { toast(await copyText(w.prompt) ? t('axu.ext.copied') : t('axu.ext.copyfail'), 4000); ta.select(); } }, icon('copy', 13), t('axu.ext.copy')),
      h('button', { class: 'btn sm', id: 'axu-ext-new', type: 'button', 'data-tip': t('axu.ext.new.t'), onclick: () => { axExtNewChat(); axuRepaint(); } }, icon('refresh', 13), t('axu.ext.new'))),
    h('div', { class: 'lbl' }, t('axu.ext.reply')), reply,
    h('div', { class: 'row-actions left', style: { marginTop: '6px' } },
      h('button', { class: 'btn primary', id: 'axu-ext-send', type: 'button', disabled: !AXU.draft.reply.trim(), onclick: () => axuExtSend() }, icon('up', 14), t('axu.ext.send'))));
}
function axuExtSend() {
  const txt = (AXU.draft.reply || '').trim(); if (!txt) return;
  if (axExtReply(txt)) { AXU.draft.reply = ''; axuRepaint(); }
}

/* ---------- окно ---------- */
function axuErrText(run) {
  const e = run.err || {};
  if (e.code === 'limit' || e.code === 'unreadable') return t('axu.e.' + e.code);
  if (e.code === 'crash') return t('axu.e.crash', e.msg || '');
  return aiErrText(aiProv(aiRole('exec').prov), e);
}
const axuBusy = run => !!run && ['plan', 'run'].includes(run.phase);
const axuNoun = k => t('rv.n.' + (AXU_NOUN[k] || 'node'));

function axuLine(l) {
  const def = AX_CMDS[l.cmd], kind = l.kind || (def && def.kind) || 'read', bad = !l.ok;
  const a = l.args || {}, what = (l.res && (l.res.title || l.res.id)) || a.title || a.name || a.id || a.file || a.q || '';
  return h('div', { class: 'axu-jr ' + kind + (bad ? ' bad' : '') + (l.declined ? ' declined' : '') },
    icon(kind === 'read' ? 'eye' : kind === 'delete' ? 'trash' : 'pen', 13),
    h('span', { class: 'axu-jl' }, D['ax.c.' + l.cmd] ? t('ax.c.' + l.cmd) : l.cmd),
    what ? h('span', { class: 'axu-jw' }, '«' + String(what).slice(0, 70) + '»') : null,
    l.phase === 'plan' && kind !== 'read' ? h('span', { class: 'rv-pill' }, t('axu.j.plan')) : null,
    l.declined ? h('span', { class: 'rv-pill del' }, t('axu.j.declined')) : null,
    bad && !l.declined && l.error ? h('span', { class: 'hint warn-t axu-je' }, String(l.error).slice(0, 160)) : null);
}
function axuJournal(run, open) {
  const L = run.log || [], writes = L.filter(l => l.kind !== 'read').length;
  if (!L.length) return null;
  const rows = (AXU.showReads || open ? L : L.filter(l => l.kind !== 'read')).slice(-80);
  const det = h('details', { class: 'axu-j', id: 'axu-j' }, h('summary', t('axu.j', L.length, writes)),
    h('div', { class: 'axu-jl-box' }, ...rows.map(axuLine)),
    L.length > writes && !open ? h('button', { class: 'cm-toggle', type: 'button', onclick: () => { AXU.showReads = !AXU.showReads; axuRepaint(); } }, AXU.showReads ? t('axu.j.hidereads') : t('axu.j.reads')) : null);
  if (open || writes) det.open = true;
  return det;
}
function axuTa(key, ph, rows, go) {
  const ta = h('textarea', { class: 'inp axu-ta', id: 'axu-' + key, rows: String(rows || 3), placeholder: ph || '', maxlength: '4000', spellcheck: 'false' });
  ta.value = AXU.draft[key] || '';
  ta.addEventListener('input', () => { AXU.draft[key] = ta.value; if (go) go.sync(); });
  ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && go) { e.preventDefault(); go.run(); } });
  return ta;
}
/** Вопрос: можно ли ИИ удалить это (карточка поверх всего). */
function axuAskCard(run) {
  const a = run.pendingAsk.info, kind = String(a.cmd || '').replace('delete_', '');
  return h('div', { class: 'axu-ask', id: 'axu-ask' },
    h('div', { class: 'axu-ask-h' }, icon('alert', 16), h('b', t('axu.ask.h'))),
    h('div', { class: 'axu-ask-w' }, t('axu.ask.what', axuNoun(kind) + ' «' + String(a.title || '?').slice(0, 90) + '»' + (a.info ? ' (' + a.info + ')' : ''))),
    h('div', { class: 'hint' }, t('axu.ask.p')),
    h('div', { class: 'row-actions left', style: { marginTop: '8px' } },
      h('button', { class: 'btn danger', id: 'axu-ask-yes', type: 'button', onclick: () => axAnswerAsk(true) }, icon('trash', 14), t('axu.ask.yes')),
      h('button', { class: 'btn', id: 'axu-ask-no', type: 'button', onclick: () => axAnswerAsk(false) }, t('axu.ask.no'))));
}
function axuProvLine() {
  if (AX.run && AX.run.ext) return h('div', { class: 'hint axu-prov', id: 'axu-extmode' }, icon('chat', 13), ' ' + t('axu.ext.mode'));
  const R = aiRole('exec'), p = aiProv(R.prov), ready = aiReady('exec');
  if (!ready) return h('div', { class: 'aic-setup axu-setup', id: 'axu-setup' }, h('b', t('aic.setup.t')), h('div', { class: 'hint' }, t('aic.setup.h')),
    h('button', { class: 'btn primary sm', type: 'button', id: 'axu-setup-btn', onclick: () => openSettingsWindow('ai') }, icon('sliders', 14), t('aic.setup.btn')));
  return h('button', { class: 'aic-prov axu-prov', type: 'button', id: 'axu-prov', 'data-tip': t('aic.using.tip'), onclick: () => openSettingsWindow('ai') }, t('aic.using', t('ai.p.' + p.id + '.n'), R.model || '?'));
}

/** Содержимое окна по состоянию задания. Возвращает { body[], foot[] }. */
function axuView() {
  const run = AX.run, body = [], foot = [];
  body.push(axuProvLine());
  /* ---- нет задания ---- */
  if (!run) {
    const sy = { sync: () => { const b = document.getElementById('axu-go'), e = document.getElementById('axu-ext'); if (b) b.disabled = !(AXU.draft.task.trim() && aiReady('exec')); if (e) e.disabled = !AXU.draft.task.trim(); }, run: () => axuBegin(!aiReady('exec')) };
    body.push(h('div', { class: 'hint', style: { margin: '8px 0 10px' } }, t('axu.lead')));
    if (AXU.restoring) body.push(h('div', { class: 'empty small' }, t('drive.loading')));
    body.push(h('div', { class: 'lbl' }, t('axu.task')), axuTa('task', t('axu.task.ph'), 4, sy),
      h('div', { class: 'axu-ex' }, h('span', { class: 'hint' }, t('axu.ex.h') + ':'), ...AXU_EXAMPLES.map(n => h('button', { class: 'btn sm axu-exb', type: 'button', 'data-ex': String(n), onclick: () => { AXU.draft.task = t('axu.ex.' + n + '.t'); axuRepaint(); } }, t('axu.ex.' + n)))),
      h('div', { class: 'axu-how' }, h('b', t('axu.how.h')), h('ol', {}, ...[1, 2, 3].map(n => h('li', t('axu.how.' + n))))),
      h('div', { class: 'hint axu-sendnote' }, t('axu.send')),
      h('details', { class: 'axu-clar', id: 'axu-extinfo' }, h('summary', t('axu.ext.info.h')), h('div', { class: 'hint', style: { margin: '6px 0' } }, t('axu.ext.info.p')),
        h('label', { class: 'axu-chk' }, h('input', { type: 'checkbox', id: 'axu-ext-short', checked: AXU.extShort, onchange: ev => { AXU.extShort = ev.target.checked; } }), h('span', t('axu.ext.short'))),
        h('div', { class: 'row-actions left', style: { margin: '6px 0 2px' } }, h('button', { class: 'btn sm', id: 'axu-ext-file', type: 'button', onclick: () => axuSaveInstruction() }, icon('download', 13), t('axu.ext.file'))),
        h('div', { class: 'hint' }, t('axu.ext.file.h'))));
    foot.push(h('div', { class: 'hint rv-fc' }, ''),
      h('button', { class: 'btn', id: 'axu-ext', type: 'button', 'data-tip': t('axu.ext.tip'), disabled: !AXU.draft.task.trim(), onclick: () => axuBegin(true) }, icon('chat', 15), t('axu.ext.btn')),
      h('button', { class: 'btn primary', id: 'axu-go', type: 'button', disabled: !(AXU.draft.task.trim() && aiReady('exec')), onclick: () => axuBegin() }, icon('wand', 15), t('axu.plan.btn')));
    return { body, foot };
  }
  const todoN = axuTodo(run).length;
  body.push(h('div', { class: 'axu-task' }, h('span', { class: 'hint' }, t('axu.task') + ':'), ' ', h('span', { class: 'axu-tt' }, run.task.length > 300 ? run.task.slice(0, 300) + '…' : run.task)));
  /* ---- идёт работа ---- */
  if (axuBusy(run)) {
    if (run.ext && run.extWait) body.push(axuExtCard(run));
    else body.push(h('div', { class: 'axu-busy', id: 'axu-busy' }, h('span', { class: 'aic-dots' }, t(run.phase === 'plan' ? 'axu.busy.plan' : 'axu.busy.run')),
      h('div', { class: 'hint' }, t('axu.stat', run.stats.rounds, run.stats.calls, run.stats.writes)),
      axuTokText(run) ? h('div', { class: 'hint axu-tok', id: 'axu-tok-busy', 'data-tip': t('axu.tok.tip') }, axuTokText(run)) : null));
    if (run.pendingAsk) body.push(axuAskCard(run));
    const j = axuJournal(run, true); if (j) body.push(j);
    foot.push(h('div', { class: 'hint rv-fc' }, ''), h('button', { class: 'btn danger', id: 'axu-stop', type: 'button', onclick: () => axStop() }, icon('stop', 14), t('axu.stop')));
    return { body, foot };
  }
  /* ---- план готов ---- */
  if (run.phase === 'plan-ready' && run.plan) {
    const pl = run.plan, on = pl.steps.filter(s => s.on).length;
    body.push(h('div', { class: 'axu-sec' }, h('b', t('axu.plan.h')), pl.intro ? h('div', { class: 'axu-intro' }, pl.intro) : null, h('div', { class: 'hint' }, t('axu.plan.p'))));
    body.push(h('div', { class: 'axu-steps', id: 'axu-steps' }, ...pl.steps.map(s => h('label', { class: 'axu-step' + (s.del ? ' del' : '') + (s.on ? '' : ' off'), 'data-n': String(s.n) },
      h('input', { type: 'checkbox', checked: s.on, onchange: ev => { s.on = ev.target.checked; axuRepaint(); } }), h('span', { class: 'axu-n' }, s.n + '.'), h('span', { class: 'axu-st' }, s.text),
      s.del ? h('span', { class: 'rv-pill del' }, t('axu.step.del')) : null))));
    body.push(h('div', { class: 'lbl' }, t('axu.note')), axuTa('note', t('axu.note.ph'), 2));
    const sy = { sync: () => { const b = document.getElementById('axu-clar-go'); if (b) b.disabled = !AXU.draft.say.trim(); }, run: () => axuSay() };
    body.push(h('details', { class: 'axu-clar' }, h('summary', t('axu.clar')), axuTa('say', t('axu.clar.ph'), 2, sy),
      h('div', { class: 'row-actions left', style: { marginTop: '6px' } }, h('button', { class: 'btn sm', id: 'axu-clar-go', type: 'button', disabled: !AXU.draft.say.trim(), onclick: () => axuSay() }, t('axu.clar.btn')))));
    const j = axuJournal(run, false); if (j) body.push(j);
    foot.push(h('button', { class: 'btn', id: 'axu-cancel', type: 'button', onclick: () => axuCancel() }, t('axu.cancel')), h('div', { class: 'hint rv-fc' }, on ? '' : t('axu.run.none')),
      h('button', { class: 'btn primary', id: 'axu-run', type: 'button', disabled: !on, onclick: () => axuApprove() }, icon('play', 14), t('axu.run', on)));
    return { body, foot };
  }
  /* ---- ошибка ---- */
  if (run.phase === 'error') {
    body.push(h('div', { class: 'axu-err', id: 'axu-err' }, icon('alert', 15), h('div', {}, h('b', t('axu.err.h')), h('div', {}, axuErrText(run)))));
  } else if (run.phase === 'stopped') {
    body.push(h('div', { class: 'hint warn-t', id: 'axu-stopped' }, t('axu.stopped')));
  } else {
    body.push(h('div', { class: 'axu-sec' }, h('b', t('axu.done.h')), h('div', { class: 'axu-answer', id: 'axu-answer' }, run.answer || t('axu.done.empty'))));
  }
  body.push(h('div', { class: 'rv-sum' }, h('b', { id: 'axu-todo' }, todoN ? t('axu.todo', todoN) : t('axu.todo.none')), h('span', { class: 'hint' }, ' · ' + t('axu.stat', run.stats.rounds, run.stats.calls, run.stats.writes)), axuTokText(run) ? h('span', { class: 'hint axu-tok', id: 'axu-tok', 'data-tip': t('axu.tok.tip') }, ' · ' + axuTokText(run)) : null));
  const j = axuJournal(run, false); if (j) body.push(j);
  if (run.phase !== 'error') {
    const can = aiReady('exec') || run.ext, sy = { sync: () => { const b = document.getElementById('axu-more-go'); if (b) b.disabled = !(AXU.draft.say.trim() && can); }, run: () => axuSay() };
    body.push(h('div', { class: 'axu-more' }, h('div', { class: 'lbl' }, t('axu.more.h')), axuTa('say', t('axu.more.ph'), 2, sy),
      h('div', { class: 'row-actions left', style: { marginTop: '6px' } },
        h('button', { class: 'btn sm', id: 'axu-more-go', type: 'button', disabled: !(AXU.draft.say.trim() && can), onclick: () => axuSay() }, icon('wand', 13), t('axu.more.btn')),
        run.phase === 'stopped' ? h('button', { class: 'btn sm', id: 'axu-continue', type: 'button', disabled: !can, onclick: () => { AXU.draft.say = t('axu.again.t'); axuSay(); } }, icon('play', 13), t('axu.again')) : null)));
  }
  foot.push(h('button', { class: 'btn', id: 'axu-drop', type: 'button', onclick: () => (axuTodo(AX.run).length ? axuCancel() : axuDrop()) }, todoN ? t('axu.cancel') : t('axu.finish')), h('div', { class: 'hint rv-fc' }, ''));
  if (run.phase === 'error') foot.push(h('button', { class: 'btn' + (todoN ? '' : ' primary'), id: 'axu-retry', type: 'button', onclick: () => axRetry() }, icon('refresh', 14), t('axu.retry')));
  if (todoN || run.phase !== 'error') foot.push(h('button', { class: 'btn primary', id: 'axu-review', type: 'button', disabled: !todoN, onclick: () => axuReviewOpen() }, icon('check', 14), t('axu.review', todoN)));
  return { body, foot };
}
function axuRepaint() {
  const w = AXU.m; if (!w || w.closed) return;
  const keep = w.card.querySelector('.m-main'), top = keep ? keep.scrollTop : 0, ae = document.activeElement, focusId = ae && ae.id && /^axu-/.test(ae.id) && ae.tagName === 'TEXTAREA' ? ae.id : '';
  const v = axuView();
  AXU.root.replaceChildren(...v.body); AXU.foot.replaceChildren(...v.foot);
  if (keep) keep.scrollTop = top;
  if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* без курсора */ } } }
  if (AXU.rm && !AXU.rm.m.closed) axuRvRender(AXU.rm);
}
async function axuBegin(ext) {
  const task = (AXU.draft.task || '').trim(); if (!task || AX.run || (!ext && !aiReady('exec'))) return;
  if (!ext && !S.axConsent) {
    const p = aiProv(aiRole('exec').prov);
    if (!await confirmDlg({ title: t('axu.consent.t'), text: t('axu.consent.p', t('ai.p.' + p.id + '.n')), ok: t('axu.consent.ok') })) return;
    S.axConsent = true; saveSettings();
  }
  const first = !axMemberOf(P);
  AXU.draft.task = '';
  AXU.last = 'plan';
  const pr = axStart(task, ext ? { ext: true, short: AXU.extShort } : null);
  if (first) toast(t('axu.member'), 7000);
  axuRepaint();
  try { await pr; } catch (e) { toast(String((e && e.message) || e), 5000); }
  axuRepaint();
}
async function axuSay(text) {
  const run = AX.run; const msg = String(text || AXU.draft.say || '').trim();
  if (!run || !msg || !(aiReady('exec') || run.ext)) return;
  AXU.draft.say = ''; AXU.last = 'plan';
  const pr = axSay(msg); axuRepaint(); await pr; axuRepaint();
}
async function axuApprove() {
  const run = AX.run; if (!run || run.phase !== 'plan-ready') return;
  const note = (AXU.draft.note || '').trim(); AXU.draft.note = ''; AXU.last = 'run';
  const pr = axApprove(null, note); axuRepaint(); await pr; axuRepaint();
}
async function axuCancel() {
  const run = AX.run; if (!run) return;
  const n = axuTodo(run).length;
  if (axuBusy(run) || n) { if (!await confirmDlg({ title: t('axu.cancel.q'), text: t('axu.cancel.p', n), ok: t('axu.cancel.ok'), danger: true })) return; }
  await axuDrop();
}
/** Открыть окно «ИИ-исполнитель». */
async function openAiExec() {
  closePopover();
  if (AXU.m && !AXU.m.closed) return AXU.m;
  if (AX.run && AX.run.puid !== (P.uid || '')) { if (axuBusy(AX.run)) axStop(); AX.run = null; toast(t('axu.other'), 5000); }
  AXU.root = h('div', { class: 'view rv-view axu-view' }); AXU.foot = h('div', { class: 'rv-foot axu-foot' });
  AXU.m = openModal({ cls: 'drive-m rv-m axu-m', onClose: () => { AXU.m = null; }, build: mm => { AXU.m = mm; return h('div', { class: 'm-wrap' }, modalHead(t('axu.title'), mm), h('div', { class: 'm-body' }, h('div', { class: 'm-main' }, AXU.root)), AXU.foot); } });
  AXU.m.tag = 'aiexec';
  AXU.last = AX.run ? AX.run.phase : '';
  axuRepaint();
  aiRefresh().then(() => axuRepaint());
  if (!AX.run) {
    AXU.restoring = true; axuRepaint();
    const d = await axuLoad();
    AXU.restoring = false;
    if (d && !AX.run && d.puid === (P.uid || '')) { AX.run = axuRestoreRun(d); AXU.last = 'done'; toast(t('axu.restored', fmtTime(d.at)), 6000); }
    axuRepaint();
  }
  return AXU.m;
}

/* ====== проверка правок ИИ ====== */
function axuReviewOpen() {
  const run = AX.run; if (!run) return null;
  if (AXU.rm && !AXU.rm.m.closed) return AXU.rm;
  const st = { m: null, root: h('div', { class: 'view rv-view' }), foot: h('div', { class: 'rv-foot' }), dec: new Map(), cmt: new Map(), showDis: false, busy: false };
  st.m = openModal({ cls: 'drive-m rv-m', onClose: () => { if (AXU.rm === st) AXU.rm = null; setTimeout(axuRepaint, 0); }, build: mm => { st.m = mm; return h('div', { class: 'm-wrap' }, modalHead(t('axu.rv.t'), mm), h('div', { class: 'm-body' }, h('div', { class: 'm-main' }, st.root)), st.foot); } });
  st.m.tag = 'aireview'; AXU.rm = st;
  axuRvRender(st);
  return st;
}
function axuRvRender(st) {
  if (!st.m || st.m.closed) return;
  const run = AX.run;
  if (!run) { st.m.close(); return; }
  const keep = st.m.card.querySelector('.m-main'), top = keep ? keep.scrollTop : 0;
  const parts = [], foot = [];
  const A = axuA(run), B = run.base, L = rvLocal(), all = rvItems(B, A, L), dis = run.dis || (run.dis = {});
  const stt = rvState(all, dis), todo = stt.todo, hidden = stt.hidden, doneN = stt.done.length;
  for (const k of [...st.dec.keys()]) if (!todo.some(i => i.key === k)) st.dec.delete(k);
  parts.push(h('div', { class: 'hint' }, t('axu.rv.sub', run.task.length > 120 ? run.task.slice(0, 120) + '…' : run.task)));
  parts.push(h('div', { class: 'rv-sum' }, h('b', { id: 'rv-count' }, t('rv.sum', todo.length)), doneN ? h('span', { class: 'hint' }, ' · ' + t('rv.sum.done', doneN)) : null, hidden.length ? h('span', { class: 'hint' }, ' · ' + t('rv.sum.dis', hidden.length)) : null));
  if (todo.length) parts.push(h('div', { class: 'row-actions left rv-top' },
    h('button', { class: 'btn sm', id: 'rv-all', type: 'button', onclick: () => { todo.forEach(i => st.dec.set(i.key, 'accept')); axuRvRender(st); } }, icon('check', 13), t('axu.rv.all', todo.length)),
    h('button', { class: 'btn sm', id: 'rv-clear', type: 'button', onclick: () => { st.dec.clear(); axuRvRender(st); } }, t('rv.clear'))));
  else parts.push(h('div', { class: 'empty small', id: 'rv-empty' }, all.length ? t('rv.none') : t('axu.rv.empty')));
  const row = (it, dismissed) => {
    const dec = st.dec.get(it.key) || '';
    const btn = (v, ic) => h('button', { class: 'rv-b ' + v + (dec === v ? ' on' : ''), type: 'button', 'data-dec': v, 'data-tip': t('axu.rv.tip.' + v), onclick: () => { if (st.dec.get(it.key) === v) st.dec.delete(it.key); else st.dec.set(it.key, v); axuRvRender(st); } }, icon(ic, 14), h('span', t('rv.act.' + v)));
    const name = it.noun === 'layout' || it.noun === 'meta' ? t('rv.n.' + it.noun) : t('rv.n.' + it.noun) + ' «' + (it.title || t('rv.untitled')) + '»';
    return h('div', { class: 'rv-row' + (dec ? ' dec-' + dec : '') + (dismissed ? ' dismissed' : ''), 'data-rvk': it.key },
      h('div', { class: 'rv-t' },
        h('div', { class: 'rv-line' }, h('span', { class: 'rv-pill ' + it.type }, t('rv.type.' + it.type)), h('b', name)),
        it.sub ? h('div', { class: 'hint' }, it.sub) : null,
        it.conflict ? h('div', { class: 'hint warn-t' }, t('rv.conf')) : null,
        it.hunks && it.hunks.length ? h('details', { class: 'rv-det' }, h('summary', t('rv.d.show')), rvHunksEl(it.hunks)) : null),
      dismissed ? h('button', { class: 'btn sm', type: 'button', onclick: () => { delete dis[it.key]; axuSave(run); axuRepaint(); axuRvRender(st); } }, icon('undo', 13), t('rv.again'))
        : h('div', { class: 'rv-acts' }, btn('accept', 'check'), btn('return', 'undo'), btn('reject', 'x')));
  };
  for (const g of rvGroups(todo, A, L)) {
    const hasRet = g.items.some(i => st.dec.get(i.key) === 'return');
    const box = h('div', { class: 'rv-grp', 'data-rvg': g.id });
    box.append(h('div', { class: 'rv-gh' }, g.color ? h('span', { class: 'dot', style: { background: palColor(g.color) } }) : icon(g.general ? 'layers' : 'box', 14), h('b', g.title), h('div', { class: 'grow' }),
      g.items.length > 1 ? h('button', { class: 'btn sm', type: 'button', onclick: () => { g.items.forEach(i => st.dec.set(i.key, 'accept')); axuRvRender(st); } }, icon('check', 13), t('rv.grp.all')) : null));
    g.items.forEach(i => box.append(row(i, false)));
    if (hasRet) {
      const ta = h('textarea', { class: 'inp rv-ta', rows: '2', placeholder: t('rv.comment.ph'), maxlength: '1500', 'data-rvc': g.id });
      ta.value = st.cmt.get(g.id) || ''; ta.addEventListener('input', () => st.cmt.set(g.id, ta.value)); ta.addEventListener('keydown', e => e.stopPropagation());
      box.append(h('div', { class: 'rv-cm' }, h('div', { class: 'lbl' }, t('axu.rv.comment')), ta));
    }
    parts.push(box);
  }
  if (hidden.length) {
    parts.push(h('button', { class: 'cm-toggle', id: 'rv-dis', type: 'button', onclick: () => { st.showDis = !st.showDis; axuRvRender(st); } }, st.showDis ? t('rv.hide.dis') : t('rv.show.dis', hidden.length)));
    if (st.showDis) hidden.forEach(i => parts.push(row(i, true)));
  }
  const n = v => todo.filter(i => st.dec.get(i.key) === v).length, na = n('accept'), nr = n('return'), nj = n('reject');
  foot.push(h('div', { class: 'hint rv-fc' }, na + nr + nj ? t('rv.go.n', na, nr, nj) : t('rv.go.none')),
    h('button', { class: 'btn primary', id: 'rv-go', type: 'button', disabled: st.busy || !(na + nr + nj), onclick: () => axuRvGo(st, todo, A) }, icon('check', 15), t('axu.rv.go')));
  st.root.replaceChildren(...parts); st.foot.replaceChildren(...foot);
  const mm = st.m.card.querySelector('.m-main'); if (mm) mm.scrollTop = top;
}
const axuItemName = i => (t('rv.n.' + i.noun) + (i.title ? ' «' + i.title + '»' : '')).slice(0, 90);
async function axuRvGo(st, todo, A) {
  const run = AX.run; if (!run || st.busy) return;
  const sel = v => todo.filter(i => st.dec.get(i.key) === v), acc = sel('accept'), ret = sel('return'), rej = sel('reject');
  const L = rvLocal(), groups = rvGroups(ret, A, L);
  for (const g of groups) if (!(st.cmt.get(g.id) || '').trim()) { toast(t('rv.needc', g.title), 6000); return; }
  if (ret.length && !(aiReady('exec') || run.ext)) { toast(t('axu.rv.need'), 6500); return; }
  st.busy = true; axuRvRender(st);
  try {
    let res = null;
    if (acc.length) res = rvApply(acc, { A, B: run.base });
    const dis = run.dis || (run.dis = {});
    for (const it of [...ret, ...rej]) dis[it.key] = it.hash;
    if (res) { const sk = new Set(res.skippedItems.map(i => i.key)); for (const it of acc) if (!sk.has(it.key)) dis['+' + it.key] = it.hash; }
    const msg = [];
    if (res && res.applied) msg.push(t('rv.applied', res.applied));
    if (res && res.deps) msg.push(t('rv.deps', res.deps));
    if (rej.length) msg.push(t('rv.rej', rej.length));
    if (res && res.skippedItems.length) msg.push(t('rv.skipped', res.skippedItems.length));
    if (res && res.marked) msg.push(t('rv.cflt', res.marked));
    if (res && res.applied) msg.push(t('rv.undo'));
    st.dec.clear();
    let say = '';
    if (ret.length) {
      const lines = groups.map(g => '— ' + g.items.map(axuItemName).join('; ') + ': ' + st.cmt.get(g.id).trim());
      say = t('axu.rv.msg.h') + '\n' + lines.join('\n');
      if (rej.length) say += '\n' + t('axu.rv.msg.rej', rej.map(axuItemName).join('; '));
      if (acc.length) say += '\n' + t('axu.rv.msg.acc', (res ? res.applied : 0) + '');
      ret.forEach(i => st.cmt.delete(i.group));
      msg.push(t('axu.rv.back'));
    }
    await axuSave(run);
    toast(msg.join('. '), 9000);
    if (say) { st.busy = false; st.m.close(); AXU.draft.say = ''; AXU.last = 'plan'; if (!AXU.m || AXU.m.closed) await openAiExec(); const pr = axSay(say); axuRepaint(); await pr; axuRepaint(); return; }
  } catch (e) { toast(String((e && e.message) || e), 7000); }
  st.busy = false; axuRvRender(st); axuRepaint();
}

TOOL_ITEMS.push({ id: 'aiexec', group: 'team', ic: 'wand', key: 'axu.btn', kw: 'ai executor assistant agent autonomous plan task copy review accept changes draft claude gemini groq ollama исполнитель агент ии нейросеть поручить задание план правки копия проверка принять черновик автоматически рутина', run: () => openAiExec() });
