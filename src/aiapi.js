'use strict';
/* ====== ИИ-исполнитель, часть 1: слой команд (vnmapApi) ======
   Небольшой набор понятных действий над ПРОЕКТОМ-КОПИЕЙ: прочитать карту, блоки, главы, персонажей, переменные;
   создать и изменить блок, главу, стрелку, персонажа, переменную, статью Библии; запустить проверки; удалить (только с разрешением).
   Команды работают с копией Q, а не с живым проектом: ИИ — «автор», его правки владелец смотрит и принимает в окне проверки (aiexui.js).
   Модуль не знает про окна и про нейросеть. Ответы команд короткие и JSON-совместимые: их читает модель.
   Тексты новеллы ИИ пишет только черновиками: перед вставленным текстом ставится строка «ИИ-черновик», сборка о ней напомнит. */

Object.assign(D, {
  'ax.c.project_info': ['Сводка проекта', 'Project summary'], 'ax.c.list_nodes': ['Список блоков', 'List of blocks'], 'ax.c.get_node': ['Чтение блока', 'Read a block'],
  'ax.c.read_file': ['Чтение главы', 'Read a chapter'], 'ax.c.search_text': ['Поиск по тексту', 'Text search'], 'ax.c.list_chars': ['Список персонажей', 'List of characters'],
  'ax.c.list_vars': ['Список переменных', 'List of variables'], 'ax.c.list_assets': ['Список ресурсов', 'List of resources'], 'ax.c.list_edges': ['Список стрелок', 'List of arrows'],
  'ax.c.list_bible': ['Список статей Библии', 'List of Bible articles'], 'ax.c.get_bible': ['Чтение статьи Библии', 'Read a Bible article'], 'ax.c.check_project': ['Проверка проекта', 'Project check'],
  'ax.c.create_node': ['Создан блок', 'Block created'], 'ax.c.update_node': ['Изменён блок', 'Block changed'], 'ax.c.create_file': ['Добавлена глава', 'Chapter added'],
  'ax.c.update_file': ['Изменены сведения о главе', 'Chapter details changed'], 'ax.c.edit_text': ['Записан текст главы (черновик)', 'Chapter text written (draft)'],
  'ax.c.create_edge': ['Создана стрелка', 'Arrow created'], 'ax.c.update_edge': ['Изменена стрелка', 'Arrow changed'], 'ax.c.create_char': ['Создан персонаж', 'Character created'],
  'ax.c.update_char': ['Изменён персонаж', 'Character changed'], 'ax.c.create_var': ['Создана переменная', 'Variable created'], 'ax.c.update_var': ['Изменена переменная', 'Variable changed'],
  'ax.c.add_comment': ['Оставлено замечание', 'Comment left'], 'ax.c.set_start': ['Выбран стартовый блок', 'Start block set'], 'ax.c.create_bible': ['Создана статья Библии', 'Bible article created'],
  'ax.c.update_bible': ['Изменена статья Библии', 'Bible article changed'], 'ax.c.delete_node': ['Удалён блок', 'Block deleted'], 'ax.c.delete_edge': ['Удалена стрелка', 'Arrow deleted'],
  'ax.c.delete_file': ['Удалена глава', 'Chapter deleted'], 'ax.c.delete_char': ['Удалён персонаж', 'Character deleted'], 'ax.c.delete_var': ['Удалена переменная', 'Variable deleted'],
  'ax.c.delete_comment': ['Удалено замечание', 'Comment deleted'],
});

const AX_ID = 'ai:executor';                                  // метка участника «ИИ-исполнитель»
const AX_MARK_S = '# ИИ-черновик: проверьте и поправьте, потом удалите эту строку';
const AX_MARK_T = '// ИИ-черновик: проверьте и поправьте, потом удалите эту строку';
const AX_MARK_RE = /ИИ-черновик/;
const AX_LIMIT = { out: 7000, lines: 150, list: 60, text: 24000, file: 400000 };

class AxErr extends Error { constructor(msg, extra) { super(msg); this.ax = true; this.extra = extra || null; } }

/* ---------- участник «ИИ-исполнитель» ---------- */
const axMemberOf = p => (p.members || []).find(m => (m.ids || []).includes(AX_ID)) || null;
/** Участник «ИИ-исполнитель» в проекте p: находит или заводит (без вывода в титры, без прав). */
function axEnsureMember(p) {
  let m = axMemberOf(p);
  if (m) return m;
  m = { id: uid('m'), name: 'ИИ-исполнитель', color: 'gray', roles: [], ids: [AX_ID], contact: '', notes: 'Нейросеть, которая выполняет рутину по заданию. Её правки вы принимаете в окне проверки.', credit: false };
  if (!Array.isArray(p.members)) p.members = [];
  p.members.push(m);
  return m;
}

/** Копия живого проекта для работы ИИ: { Q, ai }. ai — id участника «ИИ-исполнитель» (если его нет в проекте, заводится в копии). */
function axSnapshot(src) {
  const q = normalize(JSON.parse(JSON.stringify(src)));
  return { Q: q, ai: axEnsureMember(q).id };
}
/** Временно сделать проект p «живым» (P) на время синхронной работы fn: так проверки и конвертер работают по копии. */
function axWith(p, fn) {
  const old = P; P = p; reindex();
  try { return fn(); } finally { P = old; reindex(); }
}

/* ---------- поиск по названию или id ---------- */
const axLow = s => String(s == null ? '' : s).trim().toLowerCase().replace(/ё/g, 'е');
function axPick(list, ref, keys, what) {
  const r = String(ref == null ? '' : ref).trim();
  if (!r) throw new AxErr(what + ': не указано, какой именно (id или название).');
  const byId = list.find(x => x.id === r); if (byId) return byId;
  const q = axLow(r), vals = x => keys.flatMap(k => { const v = typeof k === 'function' ? k(x) : x[k]; return Array.isArray(v) ? v : (k === 'aliases' || k === 'alias') ? String(v == null ? '' : v).split(',').map(s => s.trim()) : [String(v == null ? '' : v)]; }).map(axLow).filter(Boolean);
  let hit = list.filter(x => vals(x).includes(q));
  if (hit.length === 1) return hit[0];
  if (!hit.length) hit = q.length < 3 ? [] : list.filter(x => vals(x).some(v => v.startsWith(q) || v.includes(q)));
  if (hit.length === 1) return hit[0];
  const show = (hit.length ? hit : list).slice(0, 6).map(x => '«' + (x.title || x.name || x.id) + '» (' + x.id + ')').join(', ');
  throw new AxErr(hit.length ? what + ' «' + r + '»: подходит несколько, укажите id. Варианты: ' + show : what + ' «' + r + '» не найден(а).' + (list.length ? ' Есть, например: ' + show : ' Таких пока нет.'));
}
const axNode = (Q, ref) => axPick(Q.nodes, ref, ['title'], 'Блок');
const axChar = (Q, ref) => axPick(Q.characters, ref, ['name', 'tag', 'aliases'], 'Персонаж');
const axVar = (Q, ref) => axPick(Q.vars, ref, ['name'], 'Переменная');
const axEdge = (Q, ref) => { const e = Q.edges.find(x => x.id === String(ref || '').trim()); if (!e) throw new AxErr('Стрелка с id «' + ref + '» не найдена (id берутся из get_node или list_edges).'); return e; };
const axBible = (Q, ref) => axPick(Q.bible || [], ref, ['title', 'alias'], 'Статья Библии');
/** Глава по id главы или по блоку (если в блоке одна глава). Возвращает { n, f }. */
function axFile(Q, ref) {
  const r = String(ref == null ? '' : ref).trim();
  if (!r) throw new AxErr('Глава: не указано, какая (id главы или блок с одной главой).');
  for (const n of Q.nodes) { const f = n.files.find(x => x.id === r); if (f) return { n, f }; }
  const n = axNode(Q, r);
  if (!n.files.length) throw new AxErr('В блоке «' + n.title + '» нет глав. Создайте её командой create_file.');
  if (n.files.length > 1) throw new AxErr('В блоке «' + n.title + '» несколько глав, укажите id главы: ' + n.files.map(f => '«' + f.title + '» (' + f.id + ')').join(', '));
  return { n, f: n.files[0] };
}

/* ---------- значения аргументов ---------- */
const axStr = (v, max) => (v == null ? '' : String(v)).slice(0, max || 2000);
const axInt = (v, d) => { const x = parseInt(v, 10); return isFinite(x) ? x : d; };
const axBool = (v, d) => (v === true || v === 'true' || v === 1 || v === '1' ? true : v === false || v === 'false' || v === 0 || v === '0' ? false : d);
const axHas = (a, k) => a[k] !== undefined && a[k] !== null;
function axColor(v, d) { const c = axLow(v); return COLOR_NAMES.includes(c) ? c : d; }
function axStatus(v, d) { const c = axLow(v); const map = { idea: 'idea', идея: 'idea', draft: 'draft', черновик: 'draft', written: 'written', написано: 'written', done: 'done', готово: 'done' }; return map[c] || d; }
/** Короткая сводка для модели: пустые строки не передаём. */
const axCut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; };
function axNames(Q, ids) { return (ids || []).map(id => { const c = Q.characters.find(x => x.id === id); return c ? (c.name || c.tag) : null; }).filter(Boolean); }
function axCastIds(Q, list) { return [...new Set((Array.isArray(list) ? list : String(list || '').split(',')).map(x => String(x).trim()).filter(Boolean).map(x => axChar(Q, x).id))]; }
const axNodeBrief = (Q, n) => ({ id: n.id, type: n.type, title: n.title, files: n.files.length, out: Q.edges.filter(e => e.from === n.id).length, in: Q.edges.filter(e => e.to === n.id).length });
const axFileWords = f => (typeof fileWords === 'function' ? fileWords(f) : String((f.text || f.script || '')).split(/\s+/).filter(Boolean).length);

/* ---------- где ставить новый блок ---------- */
function axPlace(Q, near, x, y) {
  const W = NODE_W + 80, H = 190;
  let bx, by;
  if (near) { bx = near.x + NODE_W + 100; by = near.y; }
  else if (isFinite(x) && isFinite(y)) { bx = x; by = y; }
  else if (Q.nodes.length) { bx = Math.max(...Q.nodes.map(n => n.x)) + NODE_W + 100; by = Math.min(...Q.nodes.map(n => n.y)); }
  else { bx = 120; by = 160; }
  const y0 = by, taken = (xx, yy) => Q.nodes.some(n => Math.abs(n.x - xx) < W && Math.abs(n.y - yy) < H);
  for (let k = 0; k < 400 && taken(bx, by); k++) { by += H; if (k % 10 === 9) { by = y0; bx += W; } }
  return { x: snapTo(bx, GRID), y: snapTo(by, GRID) };
}
function axNewFile(Q, title, ai) {
  return { id: uid('f'), by: ai, title: title || t('file.new'), filename: '', label: '', status: 'idea', summary: '', cast: [], location: '', notes: '', visual: '', assets: [], script: '', text: '', textLive: false, textOut: '', src: null };
}

/* ---------- тексты: только черновики ---------- */
/** Есть ли в тексте «настоящий» текст новеллы (реплики, рассказ), а не только команды Ren'Py. */
function axHasProse(text, target) {
  if (target === 'text') return String(text).trim().length > 0;
  const code = /^\s*(?:\$|#|define\b|default\b|scene\b|show\b|hide\b|play\b|queue\b|stop\b|image\b|renpy\.|label\b|jump\b|call\b|with\b|voice\b|if\b|elif\b|else\b|return\b|pause\b|python\b|init\b|transform\b|screen\b|window\b|nvl\b)/;
  return String(text).split('\n').some(l => !code.test(l) && /["'«“„][^"'»”]{2,}["'»”]/.test(l) || (!code.test(l) && /^\s*[\p{L}_][\p{L}\p{N}_]*\s+"/u.test(l)) || (!code.test(l) && /^\s*"[^"]+"\s*:?\s*$/.test(l)));
}
const axLines = s => (s === '' || s == null ? [] : String(s).replace(/\n$/, '').split('\n'));

/* ---------- реестр команд ---------- */
const AX_CMDS = {};
/** kind: read | write | delete. args: { имя: 'пояснение' }, звёздочка в начале — обязательный. */
function axDef(name, kind, desc, args, run) { AX_CMDS[name] = { name, kind, desc, args, run }; }
const axIsWrite = name => !!AX_CMDS[name] && AX_CMDS[name].kind !== 'read';

/* --- чтение --- */
axDef('project_info', 'read', 'Сводка: название, сколько блоков, стрелок, персонажей, переменных, стартовый блок.', {}, (Q) => {
  const chapters = Q.nodes.reduce((s, n) => s + n.files.length, 0), words = Q.nodes.reduce((s, n) => s + n.files.reduce((a, f) => a + axFileWords(f), 0), 0);
  const drafts = Q.nodes.reduce((s, n) => s + n.files.filter(f => AX_MARK_RE.test(f.script || '') || AX_MARK_RE.test(f.text || '')).length, 0);
  const types = {}; for (const n of Q.nodes) types[n.type] = (types[n.type] || 0) + 1;
  const st = Q.nodes.find(n => n.id === Q.startId);
  return { name: Q.name, blocks: Q.nodes.length, by_type: types, chapters, words, edges: Q.edges.length, characters: Q.characters.length, vars: Q.vars.length, bible: (Q.bible || []).length, start: st ? { id: st.id, title: st.title } : null, ai_drafts: drafts };
});
axDef('list_nodes', 'read', 'Список блоков карты (порядок как на карте слева направо).', { type: 'chapter|fork|ending|note, необязательно', q: 'часть названия, необязательно', limit: 'сколько, до 60', offset: 'с какого' }, (Q, a) => {
  let list = Q.nodes.slice().sort((x, y) => x.x - y.x || x.y - y.y);
  if (a.type) list = list.filter(n => n.type === axLow(a.type));
  if (a.q) { const q = axLow(a.q); list = list.filter(n => axLow(n.title).includes(q)); }
  const lim = Math.max(1, Math.min(AX_LIMIT.list, axInt(a.limit, 40))), off = Math.max(0, axInt(a.offset, 0));
  return { total: list.length, nodes: list.slice(off, off + lim).map(n => axNodeBrief(Q, n)), next: off + lim < list.length ? off + lim : null };
});
axDef('get_node', 'read', 'Всё о блоке: описание, главы (id, статус, сколько слов), стрелки наружу и внутрь.', { '*id': 'блок: id или название' }, (Q, a) => {
  const n = axNode(Q, a.id);
  const edge = (e, dir) => { const o = Q.nodes.find(x => x.id === (dir === 'out' ? e.to : e.from)); return { id: e.id, [dir === 'out' ? 'to' : 'from']: o ? o.title : '?', title: e.title || undefined, cond: e.cond || undefined, sets: e.sets && e.sets.length ? e.sets.map(s => { const v = Q.vars.find(x => x.id === s.v); return (v ? v.name : '?') + ' ' + s.op + ' ' + s.val; }) : undefined }; };
  return {
    id: n.id, type: n.type, title: n.title, desc: axCut(n.desc, 1500) || undefined, color: n.color, x: n.x, y: n.y, prompt: n.prompt || undefined, cast: axNames(Q, n.defaultCast), is_start: Q.startId === n.id,
    files: n.files.map(f => ({ id: f.id, title: f.title, status: f.status, words: axFileWords(f), lines: axLines(f.script).length, manuscript: !!f.textLive, summary: axCut(f.summary, 300) || undefined, cast: axNames(Q, f.cast), location: f.location || undefined, draft_mark: AX_MARK_RE.test(f.script || '') || AX_MARK_RE.test(f.text || '') || undefined })),
    out: Q.edges.filter(e => e.from === n.id).map(e => edge(e, 'out')), in: Q.edges.filter(e => e.to === n.id).map(e => edge(e, 'in')),
    comments: (Q.cmts || []).filter(c => c.nid === n.id).slice(0, 8).map(c => ({ id: c.id, by: c.by, text: axCut(c.text, 300), done: c.done }))
  };
});
axDef('read_file', 'read', 'Прочитать текст главы с номерами строк. part: script (сценарий) или text (рукопись).', { '*file': 'глава: id главы или блок с одной главой', part: 'script (по умолчанию) или text', from: 'с какой строки (с 1)', to: 'по какую строку' }, (Q, a) => {
  const { n, f } = axFile(Q, a.file);
  const part = axLow(a.part) === 'text' ? 'text' : 'script', lines = axLines(f[part]);
  const from = Math.max(1, axInt(a.from, 1)); let to = Math.min(lines.length, axInt(a.to, from + AX_LIMIT.lines - 1));
  to = Math.min(to, from + AX_LIMIT.lines - 1);
  let body = '', last = from - 1;
  for (let i = from; i <= to; i++) { const row = i + ': ' + lines[i - 1] + '\n'; if (body.length + row.length > 6000) break; body += row; last = i; }
  return { block: n.title, file: f.id, title: f.title, part, total_lines: lines.length, from, to: last, truncated: last < lines.length, text: body };
});
axDef('search_text', 'read', 'Найти слово или фразу в названиях, описаниях, сценариях и рукописях.', { '*q': 'что искать', limit: 'сколько находок, до 30' }, (Q, a) => {
  const q = axLow(a.q); if (q.length < 2) throw new AxErr('Слишком короткий запрос для поиска.');
  const lim = Math.max(1, Math.min(30, axInt(a.limit, 15))), out = []; let total = 0;
  const add = (o) => { total++; if (out.length < lim) out.push(o); };
  for (const n of Q.nodes) {
    if (axLow(n.title).includes(q)) add({ node: n.title, where: 'title' });
    if (axLow(n.desc).includes(q)) add({ node: n.title, where: 'desc', text: axCut(n.desc, 120) });
    for (const f of n.files) for (const part of ['script', 'text']) axLines(f[part]).forEach((l, i) => { if (axLow(l).includes(q)) add({ node: n.title, file: f.id, part, line: i + 1, text: axCut(l.trim(), 140) }); });
  }
  return { total, found: out };
});
axDef('list_chars', 'read', 'Персонажи: id, имя, метка, цвет, другие имена.', {}, (Q) => ({ characters: Q.characters.map(c => ({ id: c.id, name: c.name, tag: c.tag, color: c.color, aliases: c.aliases || undefined, always: c.always || undefined, notes: axCut(c.notes, 200) || undefined })) }));
axDef('list_vars', 'read', 'Переменные: id, имя, вид (flag, number, choice, raw), начальное значение.', {}, (Q) => ({ vars: Q.vars.map(v => ({ id: v.id, name: v.name, type: v.type, value: v.value, values: v.values && v.values.length ? v.values : undefined, persist: v.persist || undefined, notes: axCut(v.notes, 120) || undefined })) }));
axDef('list_assets', 'read', 'Ресурсы реестра (фоны, спрайты, музыка и т. д.): id, вид, название.', { kind: 'bg, sprite, music, sfx, voice, ui… необязательно', limit: 'до 60' }, (Q, a) => {
  let list = Q.assets; if (a.kind) list = list.filter(x => x.kind === axLow(a.kind));
  const lim = Math.max(1, Math.min(AX_LIMIT.list, axInt(a.limit, 40)));
  return { total: list.length, assets: list.slice(0, lim).map(x => ({ id: x.id, kind: x.kind, name: x.name, has_file: Object.keys(x.files || {}).length > 0 })) };
});
axDef('list_edges', 'read', 'Стрелки между блоками (можно только у одного блока).', { node: 'блок: id или название, необязательно', limit: 'до 60' }, (Q, a) => {
  let list = Q.edges; if (a.node) { const n = axNode(Q, a.node); list = list.filter(e => e.from === n.id || e.to === n.id); }
  const title = id => { const n = Q.nodes.find(x => x.id === id); return n ? n.title : '?'; };
  const lim = Math.max(1, Math.min(AX_LIMIT.list, axInt(a.limit, 40)));
  return { total: list.length, edges: list.slice(0, lim).map(e => ({ id: e.id, from: title(e.from), to: title(e.to), title: e.title || undefined, cond: e.cond || undefined })) };
});
axDef('list_bible', 'read', 'Статьи Библии проекта (лор, термины): id, название, категория, статус.', { q: 'часть названия, необязательно' }, (Q, a) => {
  let list = Q.bible || []; if (a.q) { const q = axLow(a.q); list = list.filter(b => axLow(b.title).includes(q) || axLow(b.alias).includes(q)); }
  return { total: list.length, articles: list.slice(0, AX_LIMIT.list).map(b => ({ id: b.id, title: b.title, cat: b.cat || undefined, status: b.st, parent: b.parent || undefined })) };
});
axDef('get_bible', 'read', 'Текст статьи Библии.', { '*id': 'статья: id или название' }, (Q, a) => { const b = axBible(Q, a.id); return { id: b.id, title: b.title, cat: b.cat, status: b.st, alias: b.alias || undefined, text: axCut(b.text, 5000), truncated: b.text.length > 5000 || undefined }; });
axDef('check_project', 'read', 'Запустить проверки сюжета и сборки по ТЕКУЩЕЙ копии (включая уже сделанные правки): тупики, недостижимые блоки, ошибки сборки.', { limit: 'сколько замечаний показать, до 30' }, (Q, a) => axWith(Q, () => {
  const lim = Math.max(1, Math.min(30, axInt(a.limit, 20))), out = { story: [], build: [] };
  try { const s = typeof anChecks === 'function' ? anChecks() : []; out.story_total = s.length; out.story = s.slice(0, lim).map(x => ({ level: x.sev, text: axCut(String(x.text).replace(/\s+/g, ' '), 200), node: x.nodeId ? (Q.nodes.find(n => n.id === x.nodeId) || {}).title : undefined })); } catch (e) { out.story_error = String(e.message || e); }
  try { const R = compileProject({ mode: 'split', includeDocs: false }, null); const bad = R.items.filter(x => x.level === 'error' || x.level === 'warn'); out.build_total = bad.length; out.build = bad.slice(0, lim).map(x => ({ level: x.level, text: axCut(String(x.msg).replace(/\s+/g, ' '), 200), node: x.nodeId ? (Q.nodes.find(n => n.id === x.nodeId) || {}).title : undefined })); } catch (e) { out.build_error = String(e.message || e); }
  return out;
}));

/* --- создание и правка --- */
axDef('create_node', 'write', 'Создать блок карты. Если указан after, блок встанет правее него и от after к нему пойдёт стрелка. Для chapter/fork/ending сразу создаётся одна глава.', { '*title': 'название', type: 'chapter (по умолчанию), fork (развилка), ending (концовка), note (заметка)', desc: 'описание', color: 'цвет: red orange yellow green mint cyan blue indigo purple pink gray', after: 'блок: id или название, от которого пойдёт стрелка', edge_title: 'надпись на стрелке (для развилки: текст выбора)', cond: 'условие на стрелке, необязательно', file_title: 'название главы', summary: 'краткое содержание главы', x: 'координата, если нужна', y: 'координата' }, (Q, a, ctx) => {
  const type = NODE_TYPES.includes(axLow(a.type)) ? axLow(a.type) : 'chapter';
  const near = a.after ? axNode(Q, a.after) : null;
  const pos = axPlace(Q, near, +a.x, +a.y), ai = ctx.ai;
  const n = { id: uid('n'), type, x: pos.x, y: pos.y, title: axStr(a.title, 120) || t('node.new.' + type), desc: axStr(a.desc, 4000), color: axColor(a.color, TYPE_COLOR[type] || 'blue'), defaultCast: [], files: [], unlock: null, prompt: '', done: false, by: ai };
  if (type !== 'note') { const f = axNewFile(Q, axStr(a.file_title, 120) || (type === 'chapter' ? n.title : ''), ai); f.summary = axStr(a.summary, 1500); n.files.push(f); }
  Q.nodes.push(n);
  let edge = null;
  if (near && near.id !== n.id) { edge = axMakeEdge(Q, near.id, n.id, { title: a.edge_title, cond: a.cond }); }
  if (!Q.startId && type !== 'note' && Q.nodes.filter(x => x.type !== 'note').length === 1) Q.startId = n.id;
  return { id: n.id, title: n.title, type, file: n.files[0] ? n.files[0].id : undefined, edge: edge ? edge.id : undefined };
});
axDef('update_node', 'write', 'Изменить блок: название, описание, цвет, вид, место на карте, заметку «для себя».', { '*id': 'блок: id или название', title: 'новое название', desc: 'описание', color: 'цвет', type: 'chapter|fork|ending|note', prompt: 'подсказка для себя', x: 'координата', y: 'координата', done: 'для заметок: сделано (true/false)' }, (Q, a) => {
  const n = axNode(Q, a.id), was = n.title;
  if (axHas(a, 'title')) n.title = axStr(a.title, 120);
  if (axHas(a, 'desc')) n.desc = axStr(a.desc, 4000);
  if (axHas(a, 'color')) n.color = axColor(a.color, n.color);
  if (axHas(a, 'prompt')) n.prompt = axStr(a.prompt, 2000);
  if (axHas(a, 'type') && NODE_TYPES.includes(axLow(a.type)) && axLow(a.type) !== 'note' && n.type !== 'note') n.type = axLow(a.type);
  if (axHas(a, 'x') && isFinite(+a.x)) n.x = snapTo(+a.x, GRID);
  if (axHas(a, 'y') && isFinite(+a.y)) n.y = snapTo(+a.y, GRID);
  if (axHas(a, 'done') && n.type === 'note') n.done = axBool(a.done, n.done);
  return { id: n.id, title: n.title, was: was !== n.title ? was : undefined };
});
axDef('create_file', 'write', 'Добавить главу (файл сценария) в блок.', { '*node': 'блок: id или название', title: 'название главы', summary: 'краткое содержание', status: 'idea|draft|written|done' }, (Q, a, ctx) => {
  const n = axNode(Q, a.node); if (n.type === 'note') throw new AxErr('В блок-заметку главы не добавляются.');
  const f = axNewFile(Q, axStr(a.title, 120), ctx.ai); f.summary = axStr(a.summary, 1500); f.status = axStatus(a.status, 'idea'); n.files.push(f);
  return { file: f.id, block: n.title, title: f.title };
});
axDef('update_file', 'write', 'Изменить сведения о главе (не текст): название, статус, краткое содержание, кто в сцене, место, заметки.', { '*file': 'глава: id или блок с одной главой', title: 'название', status: 'idea|draft|written|done', summary: 'краткое содержание', cast: 'персонажи сцены списком имён или меток', location: 'место', notes: 'заметки автора', visual: 'описание картинки' }, (Q, a, ctx) => {
  const { n, f } = axFile(Q, a.file);
  if (axHas(a, 'title')) f.title = axStr(a.title, 120);
  if (axHas(a, 'status')) f.status = axStatus(a.status, f.status);
  if (axHas(a, 'summary')) f.summary = axStr(a.summary, 1500);
  if (axHas(a, 'cast')) f.cast = axCastIds(Q, a.cast);
  if (axHas(a, 'location')) f.location = axStr(a.location, 200);
  if (axHas(a, 'notes')) f.notes = axStr(a.notes, 4000);
  if (axHas(a, 'visual')) f.visual = axStr(a.visual, 1500);
  return { file: f.id, block: n.title, title: f.title };
});
axDef('edit_text', 'write', 'Записать текст главы как ЧЕРНОВИК (перед вставкой ставится строка «ИИ-черновик»; автор потом проверит). Режимы: append (в конец), prepend (в начало), insert_after (после строки line), replace_lines (заменить строки from..to), replace_all (всё). Если у главы включена рукопись, пишется рукопись, иначе сценарий.', { '*file': 'глава: id или блок с одной главой', '*mode': 'append|prepend|insert_after|replace_lines|replace_all', '*text': 'что записать', line: 'номер строки для insert_after (0 — в начало)', from: 'для replace_lines', to: 'для replace_lines', target: 'script или text (обычно не нужно)' }, (Q, a, ctx) => {
  const { n, f } = axFile(Q, a.file), mode = axLow(a.mode), body = String(a.text == null ? '' : a.text).replace(/\r\n?/g, '\n').replace(/\s+$/, '');
  if (!['append', 'prepend', 'insert_after', 'replace_lines', 'replace_all'].includes(mode)) throw new AxErr('mode должен быть: append, prepend, insert_after, replace_lines или replace_all.');
  if (!body) throw new AxErr('Пустой текст: нечего записывать. Чтобы убрать строки, используйте replace_lines с текстом-заменой.');
  if (body.length > AX_LIMIT.text) throw new AxErr('Слишком длинный кусок (' + body.length + ' знаков, можно до ' + AX_LIMIT.text + '). Записывайте частями через append.');
  let target = axLow(a.target) === 'text' ? 'text' : axLow(a.target) === 'script' ? 'script' : f.textLive ? 'text' : 'script';
  if (target === 'text' && !f.textLive) throw new AxErr('У главы «' + f.title + '» рукопись не включена: пишите в сценарий (target: script или без target).');
  if (target === 'script' && f.textLive) throw new AxErr('У главы «' + f.title + '» сценарий собирается из рукописи: пишите рукопись (target: text или без target).');
  const lines = axLines(f[target]), mark = axHasProse(body, target) ? (target === 'text' ? AX_MARK_T : AX_MARK_S) : '';
  const ins = (mark && !lines.some(l => AX_MARK_RE.test(l)) ? [mark] : []).concat(body.split('\n'));
  let next;
  if (mode === 'append') next = lines.concat(ins);
  else if (mode === 'prepend') next = ins.concat(lines);
  else if (mode === 'insert_after') { const ln = axInt(a.line, NaN); if (!isFinite(ln) || ln < 0 || ln > lines.length) throw new AxErr('line: число от 0 до ' + lines.length + ' (строк в главе сейчас ' + lines.length + ').'); next = lines.slice(0, ln).concat(ins, lines.slice(ln)); }
  else if (mode === 'replace_lines') { const from = axInt(a.from, NaN), to = axInt(a.to, from); if (!isFinite(from) || from < 1 || to < from || to > lines.length) throw new AxErr('from и to: номера строк от 1 до ' + lines.length + ', to не меньше from.'); next = lines.slice(0, from - 1).concat(ins, lines.slice(to)); }
  else next = ins;
  const out = next.join('\n') + (target === 'script' ? '\n' : '');
  if (out.length > AX_LIMIT.file) throw new AxErr('Глава стала бы слишком большой.');
  f[target] = out;
  let sync;
  if (target === 'text') { sync = axWith(Q, () => prSync(n, f)); if (sync === 'conflict') { f[target] = lines.join('\n'); throw new AxErr('Сценарий этой главы менялся вручную, рукопись его не перезапишет. Откажитесь от записи или напишите автору.'); } }
  f.ed = ctx.ai; f.edt = Date.now();
  return { file: f.id, block: n.title, target, mode, marked: !!mark || undefined, lines_before: lines.length, lines_after: axLines(f[target]).length };
});
function axMakeEdge(Q, from, to, a) {
  let e = Q.edges.find(x => x.from === from && x.to === to && (x.title || '') === axStr(a.title, 200));
  if (e) return e;
  e = { id: uid('e'), from, to, fromSide: 'auto', toSide: 'auto', title: axStr(a.title, 200), desc: axStr(a.desc, 1500), color: null, dashed: false, main: false, cond: axStr(a.cond, 400), code: '', sets: [], pts: [], lo: null };
  if (axHas(a, 'sets')) e.sets = axSets(Q, a.sets);
  Q.edges.push(e);
  return e;
}
function axSets(Q, sets) {
  if (!Array.isArray(sets)) throw new AxErr('sets: список вида [{"var":"доверие","op":"add","val":"1"}] (op: set, add или sub).');
  return sets.slice(0, 12).map(s => { const v = axVar(Q, s && (s.var || s.v || s.name)); const op = ['set', 'add', 'sub'].includes(axLow(s.op)) ? axLow(s.op) : 'set'; return { v: v.id, op, val: String(s.val == null ? '' : s.val) }; });
}
axDef('create_edge', 'write', 'Стрелка из одного блока в другой (переход, выбор игрока). Для выбора в развилке задайте title (текст выбора).', { '*from': 'блок: id или название', '*to': 'блок: id или название', title: 'надпись (текст выбора)', cond: 'условие, например доверие >= 3', sets: 'изменения переменных: [{"var":"имя","op":"set|add|sub","val":"1"}]', desc: 'заметка к стрелке' }, (Q, a) => {
  const f = axNode(Q, a.from), t2 = axNode(Q, a.to);
  if (f.id === t2.id) throw new AxErr('Стрелка не может вести из блока в него же.');
  const before = Q.edges.length, e = axMakeEdge(Q, f.id, t2.id, a);
  return { id: e.id, from: f.title, to: t2.title, title: e.title || undefined, existed: Q.edges.length === before || undefined };
});
axDef('update_edge', 'write', 'Изменить стрелку.', { '*id': 'id стрелки', title: 'надпись', cond: 'условие', desc: 'заметка', sets: 'изменения переменных (заменяют прежние)', dashed: 'пунктир true/false', main: 'главная ветка true/false', color: 'цвет' }, (Q, a) => {
  const e = axEdge(Q, a.id);
  if (axHas(a, 'title')) e.title = axStr(a.title, 200);
  if (axHas(a, 'cond')) e.cond = axStr(a.cond, 400);
  if (axHas(a, 'desc')) e.desc = axStr(a.desc, 1500);
  if (axHas(a, 'sets')) e.sets = axSets(Q, a.sets);
  if (axHas(a, 'dashed')) e.dashed = axBool(a.dashed, e.dashed);
  if (axHas(a, 'main')) e.main = axBool(a.main, e.main);
  if (axHas(a, 'color')) e.color = axColor(a.color, e.color);
  return { id: e.id, title: e.title || undefined };
});
axDef('create_char', 'write', 'Новый персонаж. tag — короткое имя для сценария латиницей (получится само, если не указать).', { '*name': 'имя', tag: 'метка латиницей', color: 'цвет', aliases: 'другие имена через запятую', notes: 'заметки о персонаже' }, (Q, a) => {
  const name = axStr(a.name, 80).trim(); if (!name) throw new AxErr('У персонажа должно быть имя.');
  const dup = Q.characters.find(c => axLow(c.name) === axLow(name)); if (dup) return { id: dup.id, name: dup.name, tag: dup.tag, existed: true };
  const base = (typeof slug === 'function' ? slug(a.tag || name) : String(a.tag || name)).replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'char';
  let tag = base, k = 2; while (Q.characters.some(c => c.tag === tag)) tag = base.slice(0, 13) + k++;
  const c = { id: uid('c'), name, tag, color: axColor(a.color, COLOR_NAMES[(Q.characters.length * 3 + 1) % 10]), aliases: axStr(a.aliases, 300), always: false, notes: axStr(a.notes, 2000) };
  Q.characters.push(c);
  return { id: c.id, name: c.name, tag: c.tag };
});
axDef('update_char', 'write', 'Изменить персонажа.', { '*id': 'персонаж: id, имя или метка', name: 'имя', color: 'цвет', aliases: 'другие имена', notes: 'заметки', always: 'всегда в сцене true/false' }, (Q, a) => {
  const c = axChar(Q, a.id);
  if (axHas(a, 'name') && axStr(a.name, 80).trim()) c.name = axStr(a.name, 80).trim();
  if (axHas(a, 'color')) c.color = axColor(a.color, c.color);
  if (axHas(a, 'aliases')) c.aliases = axStr(a.aliases, 300);
  if (axHas(a, 'notes')) c.notes = axStr(a.notes, 2000);
  if (axHas(a, 'always')) c.always = axBool(a.always, c.always);
  return { id: c.id, name: c.name };
});
axDef('create_var', 'write', 'Новая переменная (флаг, число, выбор). Имя латиницей без пробелов.', { '*name': 'имя переменной', type: 'flag (по умолчанию для True/False), number, choice, raw', value: 'начальное значение: 0, False, "текст"', values: 'для choice: варианты списком', notes: 'пояснение', persist: 'помнить между играми true/false' }, (Q, a) => {
  const name = axStr(a.name, 60).trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new AxErr('Имя переменной: латиница, цифры и «_», без пробелов и не с цифры (например trust_greta).');
  const dup = Q.vars.find(v => v.name === name); if (dup) return { id: dup.id, name: dup.name, value: dup.value, existed: true };
  const type = VAR_TYPES.includes(axLow(a.type)) ? axLow(a.type) : '';
  const v = { id: uid('v'), name, value: a.value == null ? (type === 'flag' ? 'False' : '0') : String(a.value), notes: axStr(a.notes, 600), type: type || undefined, values: Array.isArray(a.values) ? a.values.map(x => String(x)).slice(0, 30) : [] };
  if (axBool(a.persist, false)) v.persist = true;
  Q.vars.push(v);
  return { id: v.id, name: v.name, value: v.value };
});
axDef('update_var', 'write', 'Изменить переменную.', { '*id': 'переменная: id или имя', value: 'начальное значение', notes: 'пояснение', values: 'варианты для choice', persist: 'помнить между играми' }, (Q, a) => {
  const v = axVar(Q, a.id);
  if (axHas(a, 'value')) v.value = String(a.value);
  if (axHas(a, 'notes')) v.notes = axStr(a.notes, 600);
  if (axHas(a, 'values') && Array.isArray(a.values)) v.values = a.values.map(x => String(x)).slice(0, 30);
  if (axHas(a, 'persist')) { if (axBool(a.persist, false)) v.persist = true; else delete v.persist; }
  return { id: v.id, name: v.name, value: v.value };
});
axDef('add_comment', 'write', 'Оставить автору замечание (заметку-стикер) у блока или главы. Безопасный способ сообщить о проблеме, не трогая текст.', { '*node': 'блок: id или название', '*text': 'текст замечания', file: 'id главы, если замечание к ней' }, (Q, a, ctx) => {
  const n = axNode(Q, a.node), text = axStr(a.text, 2000).trim(); if (!text) throw new AxErr('Пустое замечание.');
  let fid = ''; if (a.file) { const x = axFile(Q, a.file); if (x.n.id === n.id) fid = x.f.id; }
  if (!Q.cmts) Q.cmts = [];
  const c = { id: uid('k'), nid: n.id, fid, by: 'ИИ-исполнитель', t: Date.now(), text, done: false };
  Q.cmts.push(c);
  return { id: c.id, block: n.title };
});
axDef('set_start', 'write', 'Выбрать стартовый блок игры.', { '*node': 'блок: id или название' }, (Q, a) => { const n = axNode(Q, a.node); if (n.type === 'note') throw new AxErr('Заметка не может быть стартом.'); Q.startId = n.id; return { id: n.id, title: n.title }; });
axDef('create_bible', 'write', 'Новая статья Библии проекта (лор, термины, правила мира).', { '*title': 'название', cat: 'категория (персонажи, места, термины…)', text: 'текст', parent: 'статья-родитель: id или название', status: 'draft|ok|old|ask', alias: 'другие названия через запятую' }, (Q, a) => {
  if (!Array.isArray(Q.bible)) Q.bible = [];
  const title = axStr(a.title, 120).trim(); if (!title) throw new AxErr('У статьи должно быть название.');
  const dup = Q.bible.find(b => axLow(b.title) === axLow(title)); if (dup) return { id: dup.id, title: dup.title, existed: true };
  const b = { id: uid('b'), parent: a.parent ? axBible(Q, a.parent).id : '', title, cat: axStr(a.cat, 40).trim(), st: ['draft', 'ok', 'old', 'ask'].includes(axLow(a.status)) ? axLow(a.status) : 'draft', alias: axStr(a.alias, 200), text: axStr(a.text, 60000), chars: [], nodes: [], vars: [], hist: [], at: Date.now() };
  Q.bible.push(b);
  return { id: b.id, title: b.title };
});
axDef('update_bible', 'write', 'Изменить статью Библии (прежняя версия уходит в историю статьи).', { '*id': 'статья: id или название', title: 'название', cat: 'категория', text: 'новый текст', status: 'draft|ok|old|ask', alias: 'другие названия' }, (Q, a) => {
  const b = axBible(Q, a.id);
  b.hist = [{ at: b.at || Date.now(), title: b.title, text: b.text, st: b.st }].concat(b.hist || []).slice(0, 12);
  if (axHas(a, 'title') && axStr(a.title, 120).trim()) b.title = axStr(a.title, 120).trim();
  if (axHas(a, 'cat')) b.cat = axStr(a.cat, 40).trim();
  if (axHas(a, 'text')) b.text = axStr(a.text, 60000);
  if (axHas(a, 'status') && ['draft', 'ok', 'old', 'ask'].includes(axLow(a.status))) b.st = axLow(a.status);
  if (axHas(a, 'alias')) b.alias = axStr(a.alias, 200);
  b.at = Date.now();
  return { id: b.id, title: b.title };
});

/* --- удаление: только с разрешением владельца --- */
const axDelAsk = async (ctx, text) => { if (!ctx.ask) throw new AxErr('Удаление нужно подтвердить, а подтвердить сейчас некому. Предложите его в плане и ждите.', { declined: true }); if (!(await ctx.ask(text))) throw new AxErr('Владелец не разрешил удаление. Не повторяйте его, продолжайте с остальным.', { declined: true }); };
axDef('delete_node', 'delete', 'Удалить блок вместе с его главами и стрелками. ТРЕБУЕТ разрешения владельца.', { '*id': 'блок: id или название' }, async (Q, a, ctx) => {
  const n = axNode(Q, a.id); await axDelAsk(ctx, { cmd: 'delete_node', title: n.title, info: n.files.length + ' гл., стрелок: ' + Q.edges.filter(e => e.from === n.id || e.to === n.id).length });
  const set = new Set([n.id]);
  Q.nodes = Q.nodes.filter(x => x.id !== n.id); Q.edges = Q.edges.filter(e => !set.has(e.from) && !set.has(e.to));
  for (const x of Q.nodes) if (x.unlock) x.unlock.from = x.unlock.from.filter(i => !set.has(i));
  Q.cmts = (Q.cmts || []).filter(c => !set.has(c.nid)); for (const g of Q.achs || []) if (set.has(g.ref)) g.ref = '';
  if (Q.startId === n.id) Q.startId = '';
  return { title: n.title, deleted: true };
});
axDef('delete_edge', 'delete', 'Удалить стрелку. ТРЕБУЕТ разрешения владельца.', { '*id': 'id стрелки' }, async (Q, a, ctx) => {
  const e = axEdge(Q, a.id), nm = id => (Q.nodes.find(n => n.id === id) || {}).title || '?';
  await axDelAsk(ctx, { cmd: 'delete_edge', title: nm(e.from) + ' → ' + nm(e.to) + (e.title ? ' («' + e.title + '»)' : '') });
  Q.edges = Q.edges.filter(x => x.id !== e.id); return { title: nm(e.from) + ' → ' + nm(e.to), deleted: true };
});
axDef('delete_file', 'delete', 'Удалить главу из блока. ТРЕБУЕТ разрешения владельца.', { '*file': 'id главы' }, async (Q, a, ctx) => {
  const { n, f } = axFile(Q, a.file); await axDelAsk(ctx, { cmd: 'delete_file', title: f.title + ' (блок «' + n.title + '»)', info: axFileWords(f) + ' слов' });
  n.files = n.files.filter(x => x.id !== f.id); Q.cmts = (Q.cmts || []).filter(c => c.fid !== f.id); return { title: f.title, deleted: true };
});
axDef('delete_char', 'delete', 'Удалить персонажа. ТРЕБУЕТ разрешения владельца.', { '*id': 'персонаж: id, имя или метка' }, async (Q, a, ctx) => {
  const c = axChar(Q, a.id); await axDelAsk(ctx, { cmd: 'delete_char', title: c.name || c.tag });
  Q.characters = Q.characters.filter(x => x.id !== c.id);
  for (const n of Q.nodes) { n.defaultCast = (n.defaultCast || []).filter(i => i !== c.id); for (const f of n.files) f.cast = (f.cast || []).filter(i => i !== c.id); }
  return { title: c.name || c.tag, deleted: true };
});
axDef('delete_var', 'delete', 'Удалить переменную. ТРЕБУЕТ разрешения владельца.', { '*id': 'переменная: id или имя' }, async (Q, a, ctx) => {
  const v = axVar(Q, a.id); await axDelAsk(ctx, { cmd: 'delete_var', title: v.name });
  Q.vars = Q.vars.filter(x => x.id !== v.id); for (const e of Q.edges) e.sets = (e.sets || []).filter(s => s.v !== v.id);
  return { title: v.name, deleted: true };
});
axDef('delete_comment', 'delete', 'Удалить замечание. ТРЕБУЕТ разрешения владельца.', { '*id': 'id замечания' }, async (Q, a, ctx) => {
  const c = (Q.cmts || []).find(x => x.id === String(a.id || '').trim()); if (!c) throw new AxErr('Замечание не найдено.');
  await axDelAsk(ctx, { cmd: 'delete_comment', title: axCut(c.text, 80) }); Q.cmts = Q.cmts.filter(x => x.id !== c.id); return { deleted: true };
});

/* ---------- запуск одной команды ---------- */
/** Привести вызов к виду { cmd, args }: модели называют поля по-разному. */
function axNormCall(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  if (c.function && typeof c.function === 'object') return axNormCall(c.function);
  const KEYS = ['cmd', 'command', 'tool', 'action', 'name'], str = k => typeof c[k] === 'string' && c[k].trim();
  const ck = KEYS.find(k => str(k) && AX_CMDS[c[k].trim()]) || KEYS.find(k => str(k));
  if (!ck) return null;
  let args = c.args || c.arguments || c.params || c.parameters || c.input;
  if (typeof args === 'string') { try { args = JSON.parse(args); } catch (e) { args = null; } }
  if (!args || typeof args !== 'object' || Array.isArray(args)) { args = {}; for (const k of Object.keys(c)) if (k !== ck && !['args', 'arguments', 'params', 'parameters', 'input', 'id_call', 'type'].includes(k)) args[k] = c[k]; }
  return { cmd: c[ck].trim(), args };
}
/** Выполнить команду над копией. ctx: { Q, ai, ask(text) → Promise<bool> }. Никогда не бросает: ошибка уходит в результат. */
async function axExec(ctx, call) {
  const def = AX_CMDS[call.cmd];
  if (!def) {
    const w = String(call.cmd).toLowerCase().replace(/[^a-z_]/g, ''), near = w.length >= 3 ? Object.keys(AX_CMDS).filter(k => k.includes(w) || w.includes(k) || k.split('_').some(x => x.length > 3 && w.includes(x))).slice(0, 4) : [];
    return { ok: false, cmd: call.cmd, error: 'Нет такой команды «' + call.cmd + '». Доступные: ' + Object.keys(AX_CMDS).join(', ') + '.' + (near.length ? ' Возможно, ' + near.join(' / ') + '.' : '') };
  }
  for (const k of Object.keys(def.args)) if (k.startsWith('*')) {
    const name = k.slice(1);
    if (call.args[name] === undefined || call.args[name] === null || call.args[name] === '') return { ok: false, cmd: call.cmd, error: 'Не указан обязательный аргумент «' + name + '». Аргументы: ' + axSig(def) };
  }
  if (def.kind !== 'read' && ctx.phase === 'plan') return { ok: false, cmd: call.cmd, error: 'Сейчас этап плана: менять проект нельзя, только читать. Опишите это действие шагом плана.' };
  try {
    const res = await def.run(ctx.Q, call.args, ctx);
    if (def.kind !== 'read') normalize(ctx.Q);
    return Object.assign({ ok: true, cmd: call.cmd }, res);
  } catch (e) {
    if (e && e.ax) return Object.assign({ ok: false, cmd: call.cmd, error: e.message }, e.extra || {});
    console.error(e);
    return { ok: false, cmd: call.cmd, error: 'Внутренняя ошибка команды: ' + String(e && e.message || e).slice(0, 160) };
  }
}
const axSig = def => '{' + Object.keys(def.args).map(k => (k.startsWith('*') ? k.slice(1) + '*' : k)).join(', ') + '}';
/** Ответ команд для модели: JSON не длиннее лимита. */
function axPack(results) {
  let s = JSON.stringify(results);
  if (s.length <= AX_LIMIT.out) return s;
  const cut = results.map(r => { const o = Object.assign({}, r); for (const k of Object.keys(o)) if (typeof o[k] === 'string' && o[k].length > 1500) o[k] = o[k].slice(0, 1500) + '…'; return o; });
  s = JSON.stringify(cut);
  return s.length <= AX_LIMIT.out ? s : s.slice(0, AX_LIMIT.out) + '… (ответ обрезан, запросите меньшими частями)';
}
/** Описание команд для подсказки модели. */
function axDescribe(kinds) {
  return Object.values(AX_CMDS).filter(c => !kinds || kinds.includes(c.kind)).map(c => '- ' + c.name + ' ' + axSig(c) + ' — ' + c.desc + (Object.keys(c.args).length ? ' Аргументы: ' + Object.entries(c.args).map(([k, v]) => k.replace('*', '') + ' = ' + v).join('; ') + '.' : '')).join('\n');
}
