'use strict';
/* Проверка ИИ-исполнителя, часть 1 (1.7.38): слой команд над копией проекта.
   Запуск: python3 build.py && node tests/ax1.js */
const { launch, ok, done } = require('./lib.js');

(async () => {
  const { page: p, errors, close } = await launch();
  const ev = (fn, arg) => p.evaluate(fn, arg);
  const setup = () => ev(() => {
    P.nodes = []; P.edges = []; P.vars = []; P.assets = []; P.characters = []; P.members = []; P.cmts = []; P.bible = []; P.startId = '';
    P.conv = { smart: true };
    reindex(); commit(true);
    const g = createChar('Грета', 'greta'); createChar('Макс', 'max');
    const a = addNode('chapter', 200, 200); a.title = 'Начало'; const b = addNode('fork', 600, 200); b.title = 'Выбор, или не выбор'; const c = addNode('ending', 1000, 200); c.title = 'Финал';
    addEdge(a.id, b.id).title = 'Дальше'; addEdge(b.id, c.id).title = 'Идти';
    a.files[0].title = 'Пролог'; a.files[0].script = 'label start:\n    g "Привет."\n    "Было утро."\n    jump next\n';
    P.vars.push({ id: uid('v'), name: 'trust', value: '0', notes: '', type: 'number', values: [] });
    P.startId = a.id; reindex(); commit(true);
  });
  /** Выполнить список команд над свежей копией; вернуть результаты и состояние. */
  const run = (calls, opt) => ev(async ([calls, opt]) => {
    opt = opt || {};
    const sn = window.__sn && !opt.fresh ? window.__sn : (window.__sn = axSnapshot(P));
    const ctx = { Q: sn.Q, ai: sn.ai, phase: opt.phase || 'run', ask: opt.ask === undefined ? null : async (x) => { (window.__asked = window.__asked || []).push(x); return !!opt.ask; } };
    const res = [];
    for (const c of calls) res.push(await axExec(ctx, axNormCall(c)));
    return res;
  }, [calls, opt]);
  const fresh = () => ev(() => { window.__sn = null; window.__asked = []; });
  const state = fn => ev(fn);

  console.log('— подключение');
  await setup(); await fresh();
  const reg = await ev(() => ({ n: Object.keys(AX_CMDS).length, kinds: Object.values(AX_CMDS).reduce((o, c) => (o[c.kind] = (o[c.kind] || 0) + 1, o), {}), noLabel: Object.keys(AX_CMDS).filter(k => !D['ax.c.' + k]), noDesc: Object.values(AX_CMDS).filter(c => !c.desc || !c.run).map(c => c.name), enNoCyr: Object.keys(D).filter(k => k.startsWith('ax.')).filter(k => /[А-Яа-яЁё]/.test(D[k][1])), doc: axDescribe().length }));
  ok(reg.n >= 30 && reg.kinds.read >= 10 && reg.kinds.write >= 12 && reg.kinds.delete === 6, 'команды заведены: чтение, правка, удаление', reg);
  ok(!reg.noLabel.length && !reg.noDesc.length, 'у каждой команды есть подпись для журнала, описание и действие', reg);
  ok(!reg.enNoCyr.length, 'английские подписи без русских букв', reg.enNoCyr);
  ok(reg.doc > 1500, 'описание команд для подсказки модели собирается', reg.doc);

  console.log('— чтение');
  let r = await run([{ cmd: 'project_info' }, { cmd: 'list_nodes' }, { cmd: 'get_node', args: { id: 'начало' } }, { cmd: 'list_chars' }, { cmd: 'list_vars' }, { cmd: 'list_edges' }]);
  ok(r[0].ok && r[0].blocks === 3 && r[0].characters === 2 && r[0].vars === 1 && r[0].start.title === 'Начало', 'project_info', r[0]);
  ok(r[1].total === 3 && r[1].nodes[0].title === 'Начало' && r[1].nodes[2].type === 'ending', 'list_nodes по порядку на карте', r[1]);
  ok(r[2].ok && r[2].title === 'Начало' && r[2].files.length === 1 && r[2].files[0].title === 'Пролог' && r[2].files[0].lines === 4 && r[2].out.length === 1 && r[2].out[0].to === 'Выбор, или не выбор' && r[2].is_start, 'get_node по названию без учёта регистра', r[2]);
  ok(r[3].characters.length === 2 && r[4].vars[0].name === 'trust' && r[5].total === 2, 'персонажи, переменные, стрелки');
  r = await run([{ cmd: 'get_node', args: { id: 'Выбор, или не выбор' } }, { cmd: 'get_node', args: { id: 'выбор' } }, { cmd: 'get_node', args: { id: 'нет такого' } }, { cmd: 'get_node', args: {} }, { cmd: 'get_node', args: { id: 'н' } }]);
  ok(r[0].ok && r[0].type === 'fork', 'название с запятой находится целиком', r[0]);
  ok(r[1].ok, 'часть названия находит единственный подходящий блок', r[1]);
  ok(!r[2].ok && /не найден/.test(r[2].error) && /Начало/.test(r[2].error), 'не найден: ошибка с подсказкой, что есть', r[2]);
  ok(!r[3].ok && /обязательный аргумент «id»/.test(r[3].error), 'нет обязательного аргумента: понятная ошибка', r[3]);
  ok(!r[4].ok, 'слишком короткое название не угадывается молча', r[4]);
  r = await run([{ cmd: 'read_file', args: { file: 'Начало' } }, { cmd: 'read_file', args: { file: 'Начало', from: 2, to: 3 } }, { cmd: 'search_text', args: { q: 'утро' } }, { cmd: 'search_text', args: { q: 'я' } }]);
  ok(r[0].ok && r[0].total_lines === 4 && /^1: label start:/.test(r[0].text) && !r[0].truncated, 'read_file с номерами строк', r[0]);
  ok(r[1].from === 2 && r[1].to === 3 && !/label/.test(r[1].text), 'read_file от и до', r[1]);
  ok(r[2].total === 1 && r[2].found[0].line === 3 && r[2].found[0].node === 'Начало', 'search_text', r[2]);
  ok(!r[3].ok, 'слишком короткий запрос поиска отклонён');
  const live0 = await ev(() => JSON.stringify([P.nodes.length, P.edges.length, P.characters.length, P.vars.length, P.nodes.map(n => n.files.map(f => f.script))]));

  console.log('— создание и правка');
  await fresh();
  r = await run([
    { cmd: 'create_node', args: { title: 'Кухня', type: 'chapter', after: 'Финал', summary: 'Утро на кухне' } },
    { cmd: 'create_node', args: { title: 'Мысли', type: 'note' } },
    { cmd: 'create_node', args: { title: 'Ещё глава', after: 'Начало', edge_title: 'Назад' } },
    { cmd: 'create_node', args: { title: 'Ещё глава 2', after: 'Начало' } },
  ]);
  const st1 = await state(() => { const Q = window.__sn.Q; return { n: Q.nodes.length, e: Q.edges.length, kit: Q.nodes.find(n => n.title === 'Кухня'), note: Q.nodes.find(n => n.title === 'Мысли'), ai: window.__sn.ai, aiMember: Q.members.find(m => m.id === window.__sn.ai), overlap: Q.nodes.some((a, i) => Q.nodes.some((b, j) => i < j && Math.abs(a.x - b.x) < 240 && Math.abs(a.y - b.y) < 150)) }; });
  ok(r.every(x => x.ok) && st1.n === 7, 'create_node: четыре блока созданы', r);
  ok(st1.kit.by === st1.ai && st1.kit.files.length === 1 && st1.kit.files[0].summary === 'Утро на кухне' && st1.kit.files[0].by === st1.ai, 'новый блок и глава подписаны ИИ-исполнителем');
  ok(st1.note.files.length === 0 && st1.note.type === 'note', 'заметка создаётся без глав');
  ok(st1.e === 5 && r[0].edge && r[2].edge, 'стрелка от «after» создана (три стрелки к трём новым)', st1.e);
  ok(!st1.overlap, 'новые блоки не лежат друг на друге');
  ok(st1.aiMember && st1.aiMember.credit === false && st1.aiMember.ids.includes('ai:executor'), 'участник «ИИ-исполнитель» без вывода в титры');
  r = await run([
    { cmd: 'update_node', args: { id: 'Кухня', title: 'Кухня утром', desc: 'Описание', color: 'green' } },
    { cmd: 'update_file', args: { file: 'Кухня утром', status: 'черновик', cast: 'Грета, max', location: 'Кухня' } },
    { cmd: 'create_file', args: { node: 'Кухня утром', title: 'Вторая часть', status: 'draft' } },
    { cmd: 'update_file', args: { file: 'Кухня утром' } },
    { cmd: 'update_node', args: { id: 'Кухня утром', color: 'нет такого цвета' } },
  ]);
  const st2 = await state(() => { const n = window.__sn.Q.nodes.find(n => n.title === 'Кухня утром'); return { c: n.color, d: n.desc, f0: n.files[0], files: n.files.length, casts: n.files[0].cast.map(i => charById(i) ? charById(i).name : '?') }; });
  ok(r[0].ok && r[1].ok && r[2].ok && st2.files === 2 && st2.d === 'Описание' && st2.f0.status === 'draft' && st2.f0.location === 'Кухня', 'update_node, update_file, create_file', [r, st2]);
  ok(!r[3].ok && /несколько глав/.test(r[3].error), 'блок с несколькими главами: нужно указать id главы', r[3]);
  ok(st2.c === 'green', 'неизвестный цвет не ломает блок');
  r = await run([{ cmd: 'create_edge', args: { from: 'Начало', to: 'Финал', title: 'Прямо', sets: [{ var: 'trust', op: 'add', val: '2' }] } }, { cmd: 'create_edge', args: { from: 'Начало', to: 'Финал', title: 'Прямо' } }, { cmd: 'create_edge', args: { from: 'Начало', to: 'Начало' } }, { cmd: 'create_edge', args: { from: 'Начало', to: 'Финал', title: 'Плохо', sets: [{ var: 'нет', op: 'set', val: '1' }] } }]);
  ok(r[0].ok && !r[0].existed && r[1].ok && r[1].existed && r[0].id === r[1].id, 'create_edge: повтор возвращает ту же стрелку', r);
  ok(!r[2].ok && /в него же/.test(r[2].error) && !r[3].ok && /Переменная/.test(r[3].error), 'стрелка в себя и неизвестная переменная отклоняются', [r[2], r[3]]);
  const e1 = await state(() => { const e = window.__sn.Q.edges.find(x => x.title === 'Прямо'); return { sets: e.sets, vid: window.__sn.Q.vars[0].id }; });
  ok(e1.sets.length === 1 && e1.sets[0].v === e1.vid && e1.sets[0].op === 'add' && e1.sets[0].val === '2', 'изменение переменной на стрелке записано по id переменной', e1);
  r = await run([{ cmd: 'update_edge', args: { id: r0id(r), cond: 'trust >= 2', dashed: 'true' } }]);
  function r0id() { return null; }
  r = await ev(async () => { const e = window.__sn.Q.edges.find(x => x.title === 'Прямо'); const ctx = { Q: window.__sn.Q, ai: window.__sn.ai }; return [await axExec(ctx, { cmd: 'update_edge', args: { id: e.id, cond: 'trust >= 2', dashed: 'true' } }), await axExec(ctx, { cmd: 'update_edge', args: { id: 'e_zzz' } }), window.__sn.Q.edges.find(x => x.id === e.id)]; });
  ok(r[0].ok && r[2].cond === 'trust >= 2' && r[2].dashed === true && !r[1].ok, 'update_edge', r);
  r = await run([{ cmd: 'create_char', args: { name: 'Анна', color: 'red' } }, { cmd: 'create_char', args: { name: 'Анна' } }, { cmd: 'create_char', args: { name: 'Анна-Мария', tag: 'anna' } }, { cmd: 'create_char', args: { name: '' } }, { cmd: 'update_char', args: { id: 'Анна', notes: 'Соседка', aliases: 'Аня' } }, { cmd: 'create_var', args: { name: 'met_anna', type: 'flag' } }, { cmd: 'create_var', args: { name: 'bad name' } }, { cmd: 'create_var', args: { name: 'trust' } }, { cmd: 'update_var', args: { id: 'trust', value: '1', notes: 'доверие' } }]);
  ok(r[0].ok && r[1].existed && r[2].ok && r[2].tag !== r[0].tag && !r[3].ok, 'create_char: повтор не двоится, метка уникальна', r.slice(0, 4));
  ok(r[4].ok && r[5].ok && r[5].value === 'False' && !r[6].ok && /латиница/.test(r[6].error) && r[7].existed && r[8].ok, 'update_char, create_var (флаг по умолчанию False), неверное имя отклонено, повтор не двоится', r.slice(4));
  r = await run([{ cmd: 'add_comment', args: { node: 'Начало', text: 'Проверьте реплику', file: 'Начало' } }, { cmd: 'set_start', args: { node: 'Финал' } }, { cmd: 'set_start', args: { node: 'Мысли' } }, { cmd: 'create_bible', args: { title: 'Школа', cat: 'места', text: 'Старое здание' } }, { cmd: 'update_bible', args: { id: 'школа', text: 'Новое здание' } }, { cmd: 'create_bible', args: { title: 'Школа' } }, { cmd: 'list_bible' }, { cmd: 'get_bible', args: { id: 'Школа' } }]);
  const st3 = await state(() => ({ c: window.__sn.Q.cmts, start: window.__sn.Q.startId, fin: window.__sn.Q.nodes.find(n => n.title === 'Финал').id, hist: window.__sn.Q.bible[0].hist })); 
  ok(r[0].ok && st3.c.length === 1 && st3.c[0].by === 'ИИ-исполнитель' && st3.c[0].fid, 'add_comment оставляет замечание у главы', st3.c);
  ok(r[1].ok && st3.start === st3.fin && !r[2].ok, 'set_start: заметка стартом быть не может', r.slice(1, 3));
  ok(r[3].ok && r[4].ok && r[5].existed && r[6].total === 1 && /Новое/.test(r[7].text) && st3.hist.length === 1 && st3.hist[0].text === 'Старое здание', 'Библия: создание, правка с историей, повтор не двоится', r.slice(3));

  console.log('— тексты: только черновики');
  await fresh();
  r = await run([
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'append', text: 'g "Как дела?"\nm "Нормально."' } },
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'append', text: '$ trust += 1\njump next2' } },
    { cmd: 'read_file', args: { file: 'Начало' } },
  ]);
  const st4 = await state(() => window.__sn.Q.nodes[0].files[0]);
  ok(r[0].ok && r[0].marked && /ИИ-черновик/.test(st4.script) && st4.script.indexOf('ИИ-черновик') < st4.script.indexOf('Как дела'), 'реплики записаны с пометкой «ИИ-черновик» перед ними', st4.script);
  ok(r[1].ok && !r[1].marked && (st4.script.match(/ИИ-черновик/g) || []).length === 1, 'код без реплик пометки не получает, пометка не двоится', r[1]);
  ok(st4.ed === st4.by || /^m_/.test(st4.ed), 'у главы записано, кто и когда правил', [st4.ed, st4.edt]);
  r = await run([
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'insert_after', line: 0, text: '# Пролог' } },
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'insert_after', line: 99, text: 'x' } },
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'replace_lines', from: 2, to: 3, text: 'label begin:' } },
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'replace_lines', from: 5, to: 2, text: 'x' } },
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'bad', text: 'x' } },
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'append', text: '   ' } },
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'append', text: 'a'.repeat(30000) } },
    { cmd: 'edit_text', args: { file: 'Начало', mode: 'append', text: 'x', target: 'text' } },
  ]);
  const st5 = await state(() => window.__sn.Q.nodes[0].files[0].script.split('\n'));
  ok(r[0].ok && r[2].ok && st5[0] === '# Пролог' && st5[1] === 'label begin:' && /Было утро/.test(st5[2]) && !st5.slice(0, 3).some(l => /ИИ-черновик/.test(l)), 'insert_after 0 и replace_lines (код без пометки)', st5);
  ok(!r[1].ok && /от 0 до/.test(r[1].error) && !r[3].ok && !r[4].ok && !r[5].ok && !r[6].ok && !r[7].ok, 'неверные строки, режим, пустой и огромный текст, рукопись без включения: понятные отказы', r.slice(1).map(x => x.error));
  const man = await ev(async () => {
    const sn = window.__sn, n = sn.Q.nodes[1], f = n.files[0]; f.textLive = true; f.text = ''; f.script = '';
    const ctx = { Q: sn.Q, ai: sn.ai };
    const a1 = await axExec(ctx, { cmd: 'edit_text', args: { file: f.id, mode: 'append', text: '— Привет, — сказала Грета.\n— Здравствуй.' } });
    const a2 = await axExec(ctx, { cmd: 'edit_text', args: { file: f.id, mode: 'append', text: 'x', target: 'script' } });
    return { a1, a2, text: f.text, script: f.script };
  });
  ok(man.a1.ok && man.a1.target === 'text' && /^\/\/ ИИ-черновик/.test(man.text) && /greta "Привет/.test(man.script) && !/ИИ-черновик/.test(man.script.split('\n').filter(l => !/^\s*#/.test(l)).join('\n')), 'при включённой рукописи пишется рукопись, сценарий пересобирается', man);
  ok(!man.a2.ok && /рукопис/.test(man.a2.error), 'при включённой рукописи в сценарий писать нельзя', man.a2);
  const hp = await ev(() => [axHasProse('$ x = 1\njump a', 'script'), axHasProse('g "Привет"', 'script'), axHasProse('"Просто текст рассказчика."', 'script'), axHasProse('scene bg room\nshow g happy', 'script'), axHasProse('что угодно', 'text'), axHasProse('menu:\n    "Идти":\n        jump a', 'script')]);
  ok(JSON.stringify(hp) === JSON.stringify([false, true, true, false, true, true]), 'отличие реплик от кода Ren\'Py', hp);

  console.log('— проверка проекта и чистота живого проекта');
  await fresh();
  r = await run([{ cmd: 'check_project' }]);
  const same = await ev(() => ({ same: P.nodes.length === 3 && P === window.P || P.nodes.length === 3, n: P.nodes.length, memb: P.members.length }));
  ok(r[0].ok && Array.isArray(r[0].story) && Array.isArray(r[0].build) && !r[0].story_error && !r[0].build_error, 'check_project: проверки сюжета и сборки по копии', r[0]);
  ok(same.same && same.n === 3, 'после проверки живой проект на месте', same);
  const live1 = await ev(() => JSON.stringify([P.nodes.length, P.edges.length, P.characters.length, P.vars.length, P.nodes.map(n => n.files.map(f => f.script))]));
  ok(live0 === live1, 'все правки ушли в копию: живой проект не изменился');
  r = await run([{ cmd: 'create_node', args: { title: 'Лишний' } }, { cmd: 'check_project' }]);
  ok(r[0].ok && r[1].ok, 'проверка видит и уже сделанные правки', r[1].story_total);
  const phase = await run([{ cmd: 'create_node', args: { title: 'Нельзя' } }, { cmd: 'list_nodes' }], { phase: 'plan' });
  ok(!phase[0].ok && /этап плана/.test(phase[0].error) && phase[1].ok && phase[1].nodes.every(n => n.title !== 'Нельзя'), 'на этапе плана читать можно, менять нельзя', phase[0]);

  console.log('— удаление только с разрешением');
  await fresh();
  r = await run([{ cmd: 'delete_node', args: { id: 'Финал' } }]);
  ok(!r[0].ok && r[0].declined, 'без возможности спросить удаление не выполняется', r[0]);
  r = await run([{ cmd: 'delete_node', args: { id: 'Финал' } }], { ask: false });
  let q = await state(() => ({ n: window.__sn.Q.nodes.length, asked: window.__asked }));
  ok(!r[0].ok && r[0].declined && q.n === 3 && q.asked.length === 1 && q.asked[0].cmd === 'delete_node' && q.asked[0].title === 'Финал', 'владелец отказал: ничего не удалено, вопрос содержит название', q);
  r = await run([{ cmd: 'delete_node', args: { id: 'Выбор' } }, { cmd: 'delete_edge', args: { id: 'e_zzz' } }], { ask: true });
  q = await state(() => ({ n: window.__sn.Q.nodes.length, e: window.__sn.Q.edges.length, asked: window.__asked.length }));
  ok(r[0].ok && r[0].deleted && q.n === 2 && q.e === 0, 'разрешили: блок удалён вместе со стрелками', [r, q]);
  ok(!r[1].ok && !r[1].declined && q.asked === 2 || q.asked === 1, 'у несуществующей стрелки спрашивать не о чем', q);
  r = await run([{ cmd: 'delete_node', args: { id: 'Начало' } }], { ask: true });
  q = await state(() => ({ start: window.__sn.Q.startId }));
  ok(r[0].ok && q.start === '', 'удаление стартового блока снимает «старт»', q);
  r = await run([{ cmd: 'delete_char', args: { id: 'Грета' } }, { cmd: 'delete_var', args: { id: 'trust' } }, { cmd: 'delete_file', args: { file: 'Финал' } }], { ask: true });
  q = await state(() => ({ ch: window.__sn.Q.characters.length, v: window.__sn.Q.vars.length, f: window.__sn.Q.nodes[0].files.length }));
  ok(r.every(x => x.ok) && q.ch === 1 && q.v === 0 && q.f === 0, 'удаление персонажа, переменной и главы', [r, q]);

  console.log('— как разбираются вызовы моделей');
  const norm = await ev(() => [
    axNormCall({ cmd: 'get_node', args: { id: 'a' } }), axNormCall({ command: 'get_node', arguments: '{"id":"a"}' }), axNormCall({ name: 'create_char', arguments: { name: 'Х' } }),
    axNormCall({ cmd: 'create_char', name: 'Х', color: 'red' }), axNormCall({ function: { name: 'get_node', arguments: '{"id":"b"}' } }), axNormCall({ tool: 'list_nodes' }), axNormCall({ x: 1 }), axNormCall(null), axNormCall([1])]);
  ok(norm[0].cmd === 'get_node' && norm[0].args.id === 'a' && norm[1].args.id === 'a' && norm[2].cmd === 'create_char' && norm[2].args.name === 'Х', 'разные имена полей: cmd/command/name, args/arguments (в том числе строкой)', norm.slice(0, 3));
  ok(norm[3].cmd === 'create_char' && norm[3].args.name === 'Х' && norm[3].args.color === 'red' && norm[4].cmd === 'get_node' && norm[4].args.id === 'b' && norm[5].cmd === 'list_nodes' && !norm[6] && !norm[7] && !norm[8], 'аргументы прямо в вызове, вызов в стиле функций, мусор отбрасывается', norm);
  const unk = await run([{ cmd: 'create_nod', args: {} }, { cmd: 'удалить', args: {} }], { fresh: true });
  ok(!unk[0].ok && /Нет такой команды/.test(unk[0].error) && /create_node/.test(unk[0].error), 'неизвестная команда: ошибка со списком и подсказкой', unk[0]);
  const pk = await ev(() => ({ small: axPack([{ ok: true, a: 1 }]).length, big: axPack([{ ok: true, text: 'я'.repeat(9000) }]).length, many: axPack(Array.from({ length: 80 }, (_, i) => ({ ok: true, i, text: 'слово'.repeat(30) }))).length }));
  ok(pk.small < 40 && pk.big < 8000 && pk.many < 8000, 'длинные ответы обрезаются до предела', pk);

  done(errors);
})();
