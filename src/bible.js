'use strict';
/* ====== Библия проекта (1.7.28): всё, что нужно помнить о мире произведения ======
   P.bible = [{ id, parent (id статьи или ''), title, cat (своя категория), st (draft|ok|old|ask), alias (другие названия через запятую),
   text (разметка: **жирный**, *курсив*, # заголовки, списки, таблицы, [[ссылка на статью]], ![](имя ресурса из реестра), [текст](https://…)),
   chars, nodes, vars (id связанных персонажей, блоков и переменных), hist (прежние версии: { at, title, text, st }), at }].
   Структуры «обязательной для всех» нет: статья может лежать в другой статье на любую глубину, категории свои.
   Названия статей ищутся в текстах глав (с запасом на окончание слова), поэтому в окне блока видно, какие статьи к нему относятся.
   Данные лежат в проекте, поэтому переезжают вместе с ним, попадают в GitHub и Диск и сливаются между участниками (префикс «b»).
   В игру ничего из Библии не попадает. */

Object.assign(D, {
  'bb.btn': ['Библия проекта…', 'Project bible…'],
  'bb.title': ['Библия проекта', 'Project bible'],
  'bb.lead': ['Всё, что нужно помнить о мире: персонажи, места, термины, правила, история. Структуру задаёте вы: статья может лежать в другой статье, категории свои.', 'Everything to remember about the world: characters, places, terms, rules, history. You set the structure: an article can sit inside another article, categories are your own.'],
  'bb.search': ['Поиск по названию и тексту', 'Search by title and text'],
  'bb.new': ['Новая статья', 'New article'], 'bb.new.sub': ['Вложенная статья', 'Nested article'],
  'bb.untitled': ['Без названия', 'Untitled'],
  'bb.cat': ['Категория', 'Category'], 'bb.cat.ph': ['Например: места, магия, организации', 'For example: places, magic, organizations'],
  'bb.cat.all': ['Все категории', 'All categories'], 'bb.st.all': ['Любой статус', 'Any status'], 'bb.cat.none': ['Без категории', 'No category'],
  'bb.c.chars': ['Персонажи', 'Characters'], 'bb.c.places': ['Места', 'Places'], 'bb.c.terms': ['Термины', 'Terms'], 'bb.c.rules': ['Правила мира', 'World rules'],
  'bb.c.events': ['События', 'Events'], 'bb.c.orgs': ['Организации', 'Organizations'],
  'bb.st.draft': ['Предварительно', 'Draft'], 'bb.st.ok': ['Утверждено', 'Approved'], 'bb.st.old': ['Устарело', 'Outdated'], 'bb.st.ask': ['Требует уточнения', 'Needs clarifying'],
  'bb.f.title': ['Название', 'Title'], 'bb.f.parent': ['Лежит в', 'Lives in'], 'bb.f.parent.top': ['(верхний уровень)', '(top level)'],
  'bb.f.alias': ['Другие названия', 'Other names'], 'bb.f.alias.ph': ['Через запятую: прозвища, сокращения, формы имени', 'Comma-separated: nicknames, short forms, name variants'],
  'bb.f.alias.h': ['По названиям программа ищет статью в текстах глав. Слово с другим окончанием (Маркус, Маркуса, Маркусу) находится само; другие формы впишите сюда.', 'The app finds the article in chapter texts by these names. A word with a different ending is found by itself; write other forms here.'],
  'bb.mode.view': ['Просмотр', 'View'], 'bb.mode.edit': ['Правка', 'Edit'],
  'bb.empty.list': ['Статей пока нет. Нажмите «Новая статья» или загрузите готовый файл.', 'No articles yet. Press “New article” or load a ready file.'],
  'bb.empty.sel': ['Выберите статью слева или создайте новую.', 'Pick an article on the left or create a new one.'],
  'bb.empty.text': ['В статье пока нет текста. Нажмите «Правка».', 'The article has no text yet. Press “Edit”.'],
  'bb.nofind': ['Ничего не найдено.', 'Nothing found.'],
  'bb.tb.b': ['Жирный', 'Bold'], 'bb.tb.i': ['Курсив', 'Italic'], 'bb.tb.h': ['Заголовок', 'Heading'], 'bb.tb.ul': ['Список', 'List'], 'bb.tb.tbl': ['Таблица', 'Table'],
  'bb.tb.link': ['Ссылка на другую статью', 'Link to another article'], 'bb.tb.img': ['Картинка из реестра', 'Image from the registry'], 'bb.tb.url': ['Ссылка на сайт', 'Link to a website'],
  'bb.tb.hint': ['Оформление: **жирный**, *курсив*, # заголовок, - список, | таблица |, [[Статья]] ссылка на другую статью, ![](имя ресурса) картинка из реестра, [текст](https://…) ссылка на сайт.', 'Formatting: **bold**, *italic*, # heading, - list, | table |, [[Article]] link to another article, ![](asset name) image from the registry, [text](https://…) link to a website.'],
  'bb.ph.text': ['Пишите как в заметках: заголовки, списки, таблицы, ссылки на другие статьи…', 'Write as in notes: headings, lists, tables, links to other articles…'],
  'bb.tbl.sample': ['| Колонка 1 | Колонка 2 |\n|---|---|\n| текст | текст |', '| Column 1 | Column 2 |\n|---|---|\n| text | text |'],
  'bb.l.chars': ['Персонажи', 'Characters'], 'bb.l.nodes': ['Главы и блоки', 'Chapters and blocks'], 'bb.l.vars': ['Переменные', 'Variables'],
  'bb.l.add': ['Добавить', 'Add'], 'bb.l.none': ['Ничего не связано', 'Nothing linked'], 'bb.l.pick.none': ['Выбирать пока не из чего.', 'Nothing to pick yet.'],
  'bb.l.h': ['Связи', 'Links'],
  'bb.rel.h': ['Связанные статьи', 'Related articles'], 'bb.rel.out': ['Ссылается на', 'Links to'], 'bb.rel.back': ['Ссылаются на эту статью', 'Linked from'],
  'bb.rel.none': ['Ссылок между статьями нет. В тексте напишите [[Название статьи]].', 'No links between articles. In the text write [[Article title]].'],
  'bb.rel.miss': ['Такой статьи нет: «{0}». Нажмите, чтобы создать.', 'No such article: “{0}”. Press to create it.'],
  'bb.created': ['Создана статья «{0}»', 'Article “{0}” created'],
  'bb.men.h': ['Упоминается в главах', 'Mentioned in chapters'], 'bb.men.none': ['Названия этой статьи в текстах глав не нашлось.', 'The names of this article were not found in the chapter texts.'],
  'bb.men.n': ['{0} упом.', '{0} mentions'], 'bb.men.map': ['На карте', 'On the map'], 'bb.men.open': ['Открыть блок', 'Open the block'],
  'bb.hist': ['История изменений', 'Change history'], 'bb.hist.n': ['История изменений ({0})', 'Change history ({0})'],
  'bb.hist.empty': ['Прежних версий пока нет: они появляются, когда вы меняете текст.', 'No earlier versions yet: they appear when you change the text.'],
  'bb.hist.show': ['Показать', 'Show'], 'bb.hist.restore': ['Вернуть эту версию', 'Restore this version'], 'bb.hist.restored': ['Версия возвращена, прежний текст сохранён в истории.', 'Version restored, the previous text is kept in the history.'],
  'bb.dup': ['Дублировать', 'Duplicate'], 'bb.del': ['Удалить', 'Delete'], 'bb.up': ['Выше', 'Move up'], 'bb.down': ['Ниже', 'Move down'],
  'bb.del.q': ['Удалить статью?', 'Delete the article?'],
  'bb.del.t': ['«{0}» исчезнет из Библии. В главах ничего не меняется.', '“{0}” will disappear from the Bible. Nothing changes in the chapters.'],
  'bb.del.t2': ['«{0}» и вложенные статьи ({1}) исчезнут из Библии. В главах ничего не меняется.', '“{0}” and its nested articles ({1}) will disappear from the Bible. Nothing changes in the chapters.'],
  'bb.file': ['Файл', 'File'], 'bb.exp.json': ['Сохранить Библию (.json)', 'Save the Bible (.json)'], 'bb.exp.md': ['Сохранить для чтения (.md)', 'Save for reading (.md)'],
  'bb.imp': ['Загрузить из файла (.json, .md)', 'Load from a file (.json, .md)'],
  'bb.imp.done': ['Загружено статей: {0}. Повторы пропущены: {1}.', 'Articles loaded: {0}. Duplicates skipped: {1}.'], 'bb.imp.bad': ['Это не файл Библии.', 'This is not a Bible file.'],
  'bb.limit': ['Предел: {0} статей.', 'Limit: {0} articles.'],
  'bb.count': ['Статей: {0}', 'Articles: {0}'],
  'bb.node.h': ['Из Библии', 'From the Bible'], 'bb.node.hint': ['Статьи, связанные с этим блоком, и те, чьи названия встречаются в его текстах.', 'Articles linked to this block and those whose names appear in its texts.'],
  'bb.pal.cmd': ['Библия проекта', 'Project bible'], 'bb.pal.crumb': ['Библия проекта', 'Project bible'],
  'pal.k.bible': ['Библия', 'Bible'], 'rv.n.bible': ['статья Библии', 'Bible article'], 'rv.g.bible': ['Библия проекта', 'Project bible'],
  'bb.tip.alias': ['Другие названия', 'Other names'],
});

const BB_ST = ['draft', 'ok', 'old', 'ask'];
const BB_COLOR = { draft: 'gray', ok: 'green', old: 'red', ask: 'orange' };
const BB_CATS = ['chars', 'places', 'terms', 'rules', 'events', 'orgs'];
const BB_MAX = 1500, BB_HIST = 12, BB_TEXT = 60000;
const bbList = () => P.bible || (P.bible = []);
const bbById = id => (id ? bbList().find(e => e.id === id) : null) || null;
const bbNorm = s => String(s || '').trim().toLowerCase().replace(/ё/g, 'е');
const bbParent = e => (e.parent && bbById(e.parent) ? e.parent : '');
const bbKids = pid => bbList().filter(e => bbParent(e) === (pid || ''));
const bbStName = s => t('bb.st.' + (BB_ST.includes(s) ? s : 'draft'));
/** Все вложенные статьи (в глубину). */
function bbDesc(id, acc) {
  acc = acc || [];
  for (const k of bbKids(id)) { if (acc.includes(k)) continue; acc.push(k); bbDesc(k.id, acc); }
  return acc;
}
const bbDepth = e => { let d = 0, x = e; while (x && bbParent(x) && d < 30) { x = bbById(x.parent); d++; } return d; };
/** Путь статьи: названия предков. */
function bbPath(e) { const out = []; let x = e, g = 0; while (x && bbParent(x) && g++ < 30) { x = bbById(x.parent); if (x) out.unshift(x.title || t('bb.untitled')); } return out; }
/** Дерево по порядку: [{ e, depth }]. */
function bbFlat() {
  const out = [], seen = new Set();
  const walk = (pid, d) => { for (const e of bbKids(pid)) { if (seen.has(e.id)) continue; seen.add(e.id); out.push({ e, depth: d }); walk(e.id, d + 1); } };
  walk('', 0);
  for (const e of bbList()) if (!seen.has(e.id)) { seen.add(e.id); out.push({ e, depth: 0 }); walk(e.id, 1); }     // замкнувшиеся цепочки (после слияния) остаются на виду
  return out;
}
/** Разрывает замкнувшиеся цепочки «лежит в»: у такой статьи родитель сбрасывается. */
function bbFixCycles() {
  for (const e of bbList()) {
    const chain = new Set([e.id]); let x = e;
    while (x && x.parent) { if (chain.has(x.parent)) { x.parent = ''; break; } chain.add(x.parent); x = bbById(x.parent); }
  }
}
const bbCats = () => {
  const used = [...new Set(bbList().map(e => String(e.cat || '').trim()).filter(Boolean))];
  const std = BB_CATS.map(k => t('bb.c.' + k));
  return [...new Set([...std, ...used])];
};
function bbAdd(o) {
  if (bbList().length >= BB_MAX) { toast(t('bb.limit', BB_MAX)); return null; }
  const e = { id: uid('b'), parent: o.parent && bbById(o.parent) ? o.parent : '', title: String(o.title || '').trim().slice(0, 120), cat: String(o.cat || '').trim().slice(0, 40), st: BB_ST.includes(o.st) ? o.st : 'draft',
    alias: String(o.alias || '').slice(0, 200), text: String(o.text || '').slice(0, BB_TEXT), chars: [], nodes: [], vars: [], hist: [], at: Date.now() };
  bbList().push(e); commit(true);
  return e;
}
function bbRemove(e) {
  const ids = new Set([e.id, ...bbDesc(e.id).map(x => x.id)]);
  P.bible = bbList().filter(x => !ids.has(x.id)); commit(true);
  return ids.size;
}
/** Сдвинуть статью выше или ниже среди статей того же уровня. */
function bbMove(e, dir) {
  const sib = bbKids(bbParent(e)), i = sib.indexOf(e), j = i + dir;
  if (i < 0 || j < 0 || j >= sib.length) return false;
  const arr = bbList(), a = arr.indexOf(e), b = arr.indexOf(sib[j]);
  arr[a] = sib[j]; arr[b] = e; commit(true);
  return true;
}

/* ---------- названия, ссылки, упоминания ---------- */
function bbNames(e) { return [e.title, ...String(e.alias || '').split(/[,;\n]/)].map(s => s.trim()).filter(s => s.length >= 2); }
/** Одно слово названия для поиска в тексте: окончание может меняться (Алиса → Алисы, Алисе, Алису, Алисой; Макс → Максу, Максом), короткие слова ищутся точно. */
function bbWordRe(w) {
  const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (w.length < 4 || !/^\p{L}+$/u.test(w)) return esc(w);
  const stem = /[аяыиеёоуюэйь]$/i.test(w) ? w.slice(0, -1) : w;
  return esc(stem) + '\\p{L}{0,' + (w.length >= 5 ? 3 : 2) + '}';
}
/** Регулярное выражение для поиска названий в тексте: окончания слов разрешены, чужие буквы вокруг нет. */
function bbRe(names) {
  const parts = names.map(nm => nm.trim().split(/(\s+|-)/).map(tok => /^\s+$/.test(tok) ? '\\s+' : tok === '-' ? '-' : bbWordRe(tok)).join('')).filter(Boolean);
  if (!parts.length) return null;
  try { return new RegExp('(?<![\\p{L}\\d_])(?:' + parts.join('|') + ')(?![\\p{L}\\d_])', 'giu'); } catch (err) { return null; }
}
const bbCount = (re, text) => (re && text ? (String(text).match(re) || []).length : 0);
function bbNodeText(n) {
  const parts = [n.title, n.desc];
  for (const f of n.files || []) parts.push(f.title, f.summary, f.text || f.script);
  return parts.filter(Boolean).join('\n');
}
/** В каких блоках встречаются названия статьи: [{ n, c }] по убыванию числа упоминаний. */
function bbMentions(e) {
  const re = bbRe(bbNames(e)); if (!re) return [];
  const out = [];
  for (const n of P.nodes) { if (n.type === 'note') continue; const c = bbCount(re, bbNodeText(n)); if (c) out.push({ n, c }); }
  return out.sort((a, b) => b.c - a.c);
}
/** Статьи, относящиеся к блоку: связанные явно и те, чьи названия встречаются в его текстах. [{ e, why: 'link'|'text' }] */
function bbForNode(n) {
  if (!n || !bbList().length) return [];
  const hay = bbNodeText(n), out = [];
  for (const e of bbList()) {
    if ((e.nodes || []).includes(n.id)) { out.push({ e, why: 'link' }); continue; }
    const re = bbRe(bbNames(e));
    if (re && hay && re.test(hay)) out.push({ e, why: 'text' });
  }
  return out;
}
/** Статья по названию или другому названию (для [[ссылок]]). */
function bbFind(name) {
  const k = bbNorm(name); if (!k) return null;
  return bbList().find(e => bbNorm(e.title) === k) || bbList().find(e => String(e.alias || '').split(/[,;\n]/).some(a => bbNorm(a) === k)) || null;
}
const BB_LINK_RE = /\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g;
/** Ссылки [[…]] из текста статьи: { found: [статьи], missing: [названия] }. */
function bbLinksOut(e) {
  const found = [], missing = []; let m;
  BB_LINK_RE.lastIndex = 0;
  while ((m = BB_LINK_RE.exec(e.text || ''))) {
    const x = bbFind(m[1]);
    if (x && x !== e) { if (!found.includes(x)) found.push(x); } else if (!x && !missing.includes(m[1].trim())) missing.push(m[1].trim());
  }
  return { found, missing };
}
const bbLinksBack = e => bbList().filter(x => x !== e && bbLinksOut(x).found.includes(e));

/* ---------- разметка → элементы (без innerHTML) ---------- */
const BB_INL = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|!\[[^\]\n]*\]\([^)\n]+\)|\[\[[^\]\n]+\]\]|\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^)\s]+\)|https?:\/\/[^\s<>)\]]+)/g;
function bbImg(name, alt) {
  const k = bbNorm(name);
  const a = P.assets.find(x => isImageKind(x.kind) && bbNorm(x.name) === k) || P.assets.find(x => isImageKind(x.kind) && x.path && bbNorm(x.path) === k);
  if (!a) return h('span', { class: 'bb-missing', 'data-tip': name }, '[' + (alt || name) + ']');
  const files = a.files || {}, m = files[''] || files[Object.keys(files)[0]];
  if (!m) return h('span', { class: 'bb-missing', 'data-tip': name }, '[' + (alt || name) + ']');
  const im = h('img', { class: 'bb-img', alt: alt || a.name, loading: 'lazy' });
  blobUrl(m.bid).then(u => { if (u) im.src = u; else im.replaceWith(h('span', { class: 'bb-missing' }, '[' + (alt || a.name) + ']')); });
  return im;
}
function bbInline(s, ctx) {
  const out = []; let last = 0, m;
  BB_INL.lastIndex = 0;
  while ((m = BB_INL.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const x = m[0]; last = m.index + x.length;
    if (x.startsWith('**')) out.push(h('b', x.slice(2, -2)));
    else if (x.startsWith('![')) { const mm = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(x); out.push(mm ? bbImg(mm[2].trim(), mm[1]) : x); }
    else if (x.startsWith('[[')) {
      const mm = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/.exec(x), name = mm[1].trim(), label = (mm[2] || mm[1]).trim(), e = bbFind(name);
      out.push(e ? h('a', { class: 'bb-xl', href: '#', 'data-bb': e.id, onclick: ev => { ev.preventDefault(); ctx && ctx.go && ctx.go(e.id); } }, label)
        : h('a', { class: 'bb-xl miss', href: '#', 'data-tip': t('bb.rel.miss', name), onclick: ev => { ev.preventDefault(); ctx && ctx.create && ctx.create(name); } }, label));
    }
    else if (x.startsWith('[')) { const mm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(x); out.push(mm ? h('a', { class: 'bb-url', href: mm[2], onclick: ev => { ev.preventDefault(); ghOpenUrl(mm[2]); } }, mm[1]) : x); }
    else if (x.startsWith('http')) out.push(h('a', { class: 'bb-url', href: x, onclick: ev => { ev.preventDefault(); ghOpenUrl(x); } }, x));
    else if (x.startsWith('`')) out.push(h('code', x.slice(1, -1)));
    else out.push(h('i', x.slice(1, -1)));
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
const bbCells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
/** Текст статьи → блок элементов. ctx: { go(id), create(title) }. */
function bbRender(text, ctx) {
  const root = h('div', { class: 'bb-doc' });
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  let i = 0, para = [];
  const flush = () => { if (para.length) { const p = h('p'); para.forEach((ln, k) => { if (k) p.append(h('br')); p.append(...bbInline(ln, ctx)); }); root.append(p); para = []; } };
  while (i < lines.length) {
    const ln = lines[i], tr = ln.trim();
    if (!tr) { flush(); i++; continue; }
    let m;
    if ((m = /^(#{1,4})\s+(.*)$/.exec(tr))) { flush(); root.append(h('h' + (m[1].length + 1), ...bbInline(m[2], ctx))); i++; continue; }
    if (/^(-{3,}|\*{3,})$/.test(tr)) { flush(); root.append(h('hr')); i++; continue; }
    if (tr.startsWith('|') && i + 1 < lines.length && /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(lines[i + 1].trim()) && lines[i + 1].includes('-')) {
      flush();
      const head = bbCells(tr); i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(bbCells(lines[i])); i++; }
      root.append(h('div', { class: 'bb-tw' }, h('table', { class: 'bb-tbl' }, h('thead', h('tr', ...head.map(c => h('th', ...bbInline(c, ctx))))),
        h('tbody', ...rows.map(r => h('tr', ...head.map((_, k) => h('td', ...bbInline(r[k] || '', ctx)))))))));
      continue;
    }
    if (/^>\s?/.test(tr)) { flush(); const q = []; while (i < lines.length && /^>\s?/.test(lines[i].trim())) { q.push(lines[i].trim().replace(/^>\s?/, '')); i++; } root.append(h('blockquote', ...bbInline(q.join(' '), ctx))); continue; }
    if (/^([-*•])\s+/.test(tr) || /^\d+[.)]\s+/.test(tr)) {
      flush();
      const ord = /^\d+[.)]\s+/.test(tr), items = [];
      while (i < lines.length && (ord ? /^\d+[.)]\s+/ : /^([-*•])\s+/).test(lines[i].trim())) { items.push(lines[i].trim().replace(ord ? /^\d+[.)]\s+/ : /^([-*•])\s+/, '')); i++; }
      root.append(h(ord ? 'ol' : 'ul', ...items.map(x => h('li', ...bbInline(x, ctx)))));
      continue;
    }
    para.push(tr); i++;
  }
  flush();
  return root;
}

/* ---------- файл: сохранить и загрузить ---------- */
const bbFileBase = () => (String(P.name || 'project').replace(/[^\wА-Яа-яЁё\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'project') + '-bible';
function bbExportJson() {
  const items = bbList().map(e => ({
    id: e.id, parent: bbParent(e), title: e.title, cat: e.cat, st: e.st, alias: e.alias, text: e.text,
    chars: (e.chars || []).map(id => (charById(id) || {}).name).filter(Boolean),
    nodes: (e.nodes || []).map(id => (nodeById(id) || {}).title).filter(Boolean),
    vars: (e.vars || []).map(id => (varById(id) || {}).name).filter(Boolean),
  }));
  saveFile(bbFileBase() + '.json', JSON.stringify({ vnmapBible: 1, items }, null, 2), 'application/json');
}
/** Библия как обычный текст для чтения: заголовки по вложенности. */
function bbToMd() {
  const out = [];
  for (const { e, depth } of bbFlat()) {
    out.push('#'.repeat(Math.min(depth + 1, 6)) + ' ' + (e.title || t('bb.untitled')));
    const meta = [e.cat, bbStName(e.st)].filter(Boolean).join(' · ');
    if (meta) out.push('*' + meta + '*');
    if (String(e.text || '').trim()) out.push('', String(e.text).trim());
    out.push('');
  }
  return out.join('\n').trim() + '\n';
}
const bbExportMd = () => saveFile(bbFileBase() + '.md', bbToMd(), 'text/markdown');
function bbSame(a, b) { return bbNorm(a.title) === bbNorm(b.title) && String(a.text || '').trim() === String(b.text || '').trim(); }
/** Загрузить файл Библии (json этой программы или обычный md с заголовками). Возвращает { add, skip } или null. */
function bbImportText(text, fname) {
  const isJson = /\.json$/i.test(fname || '') || /^\s*[{[]/.test(text);
  const items = [];
  if (isJson) {
    let d = null; try { d = JSON.parse(text); } catch (err) { d = null; }
    if (!d || d.vnmapBible !== 1 || !Array.isArray(d.items)) return null;
    for (const x of d.items) if (x && typeof x === 'object' && String(x.title || '').trim()) items.push(x);
  } else {
    const stack = []; let cur = null;
    for (const ln of String(text).replace(/\r\n?/g, '\n').split('\n')) {
      const m = /^(#{1,6})\s+(.*)$/.exec(ln);
      if (m) {
        const d = m[1].length - 1; while (stack.length && stack[stack.length - 1].d >= d) stack.pop();
        cur = { id: 'md' + items.length, parent: stack.length ? stack[stack.length - 1].id : '', title: m[2].trim(), text: '', d };
        items.push(cur); stack.push(cur);
      } else if (cur) cur.text += (cur.text ? '\n' : '') + ln;
    }
    for (const x of items) { x.text = x.text.trim(); delete x.d; }
  }
  if (!items.length) return null;
  const map = new Map(), pending = [];
  for (const x of items) {
    const e = { id: uid('b'), parent: '', title: String(x.title).trim().slice(0, 120), cat: String(x.cat || '').trim().slice(0, 40), st: BB_ST.includes(x.st) ? x.st : 'draft', alias: String(x.alias || '').slice(0, 200),
      text: String(x.text || '').slice(0, BB_TEXT), chars: [], nodes: [], vars: [], hist: [], at: Date.now() };
    const byName = (list, key, names) => (Array.isArray(names) ? names : []).map(nm => (list.find(o => bbNorm(o[key]) === bbNorm(nm)) || {}).id).filter(Boolean);
    e.chars = byName(P.characters, 'name', x.chars); e.nodes = byName(P.nodes, 'title', x.nodes); e.vars = byName(P.vars, 'name', x.vars);
    map.set(x.id, e); pending.push({ x, e });
  }
  for (const { x, e } of pending) { const p = x.parent && map.get(x.parent); e.parent = p && p !== e ? p.id : ''; }
  const redirect = new Map();                       // повтор: такая статья (название и текст) уже есть; вложенные статьи пропущенной крепим к найденной
  for (const { e } of pending) { const dup = bbList().find(o => bbSame(o, e)); if (dup) redirect.set(e.id, dup.id); }
  let add = 0, skip = 0;
  for (const { e } of pending) {
    if (redirect.has(e.id)) { skip++; continue; }
    if (bbList().length >= BB_MAX) break;
    if (redirect.has(e.parent)) e.parent = redirect.get(e.parent);
    bbList().push(e); add++;
  }
  for (const e of bbList()) if (e.parent && !bbById(e.parent)) e.parent = '';
  bbFixCycles();
  commit(true);
  return { add, skip };
}

/* ---------- окно ---------- */
let BBW = null;
const bbCatName = e => (String(e.cat || '').trim() || '');
function openBible(o) {
  o = o || {};
  closePopover();
  if (BBW && BBW.m && !BBW.m.closed) { if (o.sel) BBW.select(o.sel); return BBW.m; }
  const st = { q: '', cat: '', status: '', sel: '', mode: 'view', col: new Set(), base: null };
  const api = BBW = { m: null, select: id => select(id) };
  const tree = h('div', { class: 'bb-tree', id: 'bb-tree' }), right = h('div', { class: 'bb-right', id: 'bb-right' });
  const qIn = h('input', { class: 'inp', id: 'bb-q', type: 'search', placeholder: t('bb.search') });
  const catSel = h('select', { class: 'inp', id: 'bb-fcat' });
  const stSel = h('select', { class: 'inp', id: 'bb-fst' });
  const count = h('div', { class: 'hint', id: 'bb-count' });

  /* прежняя версия остаётся в истории, когда меняется название, текст или статус */
  const flush = () => {
    const b = st.base, e = b && bbById(b.id); st.base = null;
    if (!e) return;
    if (b.text === e.text && b.title === e.title && b.st === e.st) return;
    if (!String(b.text || '').trim() && !String(b.title || '').trim()) return;     // пустая заготовка: хранить нечего
    const h0 = (e.hist || [])[0];
    if (h0 && h0.text === b.text && h0.title === b.title && h0.st === b.st) return;
    e.hist = [{ at: Date.now(), title: b.title, text: b.text, st: b.st }, ...(e.hist || [])].slice(0, BB_HIST);
    e.at = Date.now(); commit(true);
  };
  const setBase = e => { st.base = e ? { id: e.id, title: e.title, text: e.text, st: e.st } : null; };
  function select(id) {
    flush();
    const e = bbById(id);
    st.sel = e ? e.id : ''; st.mode = e && String(e.text || '').trim() ? 'view' : 'edit';
    if (e) { let p = bbById(bbParent(e)), g = 0; while (p && g++ < 30) { st.col.delete(p.id); p = bbById(bbParent(p)); } }
    setBase(e); paintTree(); paintRight();
  }
  const ctx = { go: id => select(id), create: name => { const e = bbAdd({ title: name }); if (e) { toast(t('bb.created', name)); select(e.id); } } };

  /* --- список слева --- */
  const matches = e => {
    const q = bbNorm(st.q);
    if (st.cat && (st.cat === '\u0000' ? bbCatName(e) : bbNorm(bbCatName(e)) !== bbNorm(st.cat))) return false;
    if (st.status && e.st !== st.status) return false;
    if (!q) return true;
    return bbNorm(e.title + ' ' + e.alias + ' ' + e.cat + ' ' + e.text).includes(q);
  };
  function paintFilters() {
    const cats = [...new Set(bbList().map(bbCatName).filter(Boolean))];
    if (st.cat && st.cat !== '\u0000' && !cats.includes(st.cat)) st.cat = '';
    catSel.replaceChildren(h('option', { value: '' }, t('bb.cat.all')), ...cats.map(c => h('option', { value: c, selected: st.cat === c }, c)), h('option', { value: '\u0000', selected: st.cat === '\u0000' }, t('bb.cat.none')));
    stSel.replaceChildren(h('option', { value: '' }, t('bb.st.all')), ...BB_ST.map(s => h('option', { value: s, selected: st.status === s }, bbStName(s))));
  }
  function paintTree() {
    const flat = bbFlat(), filt = !!(st.q.trim() || st.cat || st.status);
    count.textContent = t('bb.count', flat.length);
    if (!flat.length) { tree.replaceChildren(h('div', { class: 'empty small', id: 'bb-empty' }, t('bb.empty.list'))); return; }
    const hit = new Set(flat.filter(x => matches(x.e)).map(x => x.e.id)), show = new Set(hit);
    if (filt) for (const id of [...hit]) { let p = bbById(bbById(id).parent); let g = 0; while (p && g++ < 30) { show.add(p.id); p = bbById(p.parent); } }
    if (filt && !hit.size) { tree.replaceChildren(h('div', { class: 'empty small', id: 'bb-nofind' }, t('bb.nofind'))); return; }
    const rows = []; const hidden = new Set();
    for (const { e, depth } of flat) {
      if (filt ? !show.has(e.id) : false) continue;
      const pe = bbById(e.parent);
      if (!filt && pe && (hidden.has(pe.id) || st.col.has(pe.id))) { hidden.add(e.id); continue; }
      const kids = bbKids(e.id).length, open = !st.col.has(e.id);
      rows.push(h('div', { class: 'bb-row' + (e.id === st.sel ? ' on' : '') + (filt && !hit.has(e.id) ? ' dim' : ''), 'data-id': e.id, style: { paddingLeft: (6 + depth * 14) + 'px' }, onclick: () => select(e.id) },
        kids ? h('button', { class: 'bb-tg', onclick: ev => { ev.stopPropagation(); if (open) st.col.add(e.id); else st.col.delete(e.id); paintTree(); } }, icon(open ? 'chevD' : 'chevR', 12)) : h('span', { class: 'bb-tg none' }),
        h('span', { class: 'sdot', style: { background: palColor(BB_COLOR[e.st] || 'gray') }, 'data-tip': bbStName(e.st) }),
        h('span', { class: 'bb-rt' }, e.title || t('bb.untitled')),
        bbCatName(e) ? h('span', { class: 'bb-rc' }, bbCatName(e)) : null));
    }
    tree.replaceChildren(...rows);
  }

  /* --- карточка справа --- */
  const pickPop = (anchor, items, onPick) => {
    const list = h('div', { class: 'plist' });
    items.forEach(it => list.append(h('div', { class: 'pi', onclick: () => { closePopover(); onPick(it.id); } }, it.color ? h('span', { class: 'dot big', style: { background: palColor(it.color) } }) : null, h('div', { class: 'pi-t' }, h('div', { class: 'pi-n' }, it.label)))));
    if (!items.length) list.append(h('div', { class: 'empty small' }, t('bb.l.pick.none')));
    popover(anchor, h('div', { class: 'picker' }, list), { cls: 'pick-pop' });
  };
  function paintRight() {
    const e = bbById(st.sel);
    if (!e) { right.replaceChildren(h('div', { class: 'empty', id: 'bb-nosel' }, t('bb.empty.sel'))); return; }
    const title = h('input', { class: 'inp bb-title', id: 'bb-title', type: 'text', value: e.title, maxlength: '120', placeholder: t('bb.untitled') });
    title.addEventListener('input', () => { e.title = title.value; paintTree(); commit(); });
    const cat = h('input', { class: 'inp', id: 'bb-cat', type: 'text', value: e.cat || '', maxlength: '40', placeholder: t('bb.cat.ph'), list: 'bb-cats' });
    const dl = h('datalist', { id: 'bb-cats' }, ...bbCats().map(c => h('option', { value: c })));
    cat.addEventListener('input', () => { e.cat = cat.value.trim().slice(0, 40); paintFilters(); paintTree(); commit(); });
    const stSeg = segmented(BB_ST.map(s => ({ value: s, label: bbStName(s), dot: palColor(BB_COLOR[s]) })), e.st, v => { e.st = v; paintTree(); commit(true); }, 'bb-st');
    stSeg.id = 'bb-st';
    const excl = new Set([e.id, ...bbDesc(e.id).map(x => x.id)]);
    const parentSel = h('select', { class: 'inp', id: 'bb-parent' }, h('option', { value: '' }, t('bb.f.parent.top')),
      ...bbFlat().filter(x => !excl.has(x.e.id)).map(x => h('option', { value: x.e.id, selected: x.e.id === bbParent(e) }, '  '.repeat(x.depth) + (x.e.title || t('bb.untitled')))));
    parentSel.addEventListener('change', () => { e.parent = parentSel.value; commit(true); paintTree(); });
    const alias = h('input', { class: 'inp', id: 'bb-alias', type: 'text', value: e.alias || '', maxlength: '200', placeholder: t('bb.f.alias.ph') });
    alias.addEventListener('input', () => { e.alias = alias.value; commit(); });
    alias.addEventListener('change', () => { paintRel(); paintMen(); });
    const body = h('div', { class: 'bb-bodybox', id: 'bb-body' });
    const links = h('div', { class: 'bb-sec', id: 'bb-links' }), rel = h('div', { class: 'bb-sec', id: 'bb-rel' }), men = h('div', { class: 'bb-sec', id: 'bb-men' });
    const modeSeg = segmented([{ value: 'view', label: t('bb.mode.view') }, { value: 'edit', label: t('bb.mode.edit') }], st.mode, v => { st.mode = v; paintBody(); }, 'bb-mode');
    modeSeg.id = 'bb-mode';

    function paintBody() {
      if (st.mode === 'view') {
        const txt = String(e.text || '').trim();
        body.replaceChildren(txt ? bbRender(e.text, ctx) : h('div', { class: 'hint', id: 'bb-notext' }, t('bb.empty.text')));
        return;
      }
      const ta = h('textarea', { class: 'ta bb-ta', id: 'bb-ta', rows: 14, placeholder: t('bb.ph.text'), spellcheck: 'true' });
      ta.value = e.text || '';
      ta.addEventListener('input', () => { e.text = ta.value.slice(0, BB_TEXT); commit(); });
      ta.addEventListener('change', () => { paintRel(); paintMen(); });
      const ins = (pre, post, sample) => {
        const a = ta.selectionStart, b = ta.selectionEnd, v = ta.value, sel = v.slice(a, b) || sample || '';
        const lineStart = pre.includes('\n') || /^(#+|-) $/.test(pre);
        let before = v.slice(0, a), after = v.slice(b);
        if (lineStart && before && !before.endsWith('\n')) before += '\n';
        ta.value = before + pre + sel + post + after;
        const p0 = before.length + pre.length;
        ta.focus(); ta.setSelectionRange(p0, p0 + sel.length);
        ta.dispatchEvent(new Event('input'));
      };
      const bar = h('div', { class: 'bb-tb' },
        h('button', { class: 'btn sm icon', id: 'bb-tb-b', 'data-tip': t('bb.tb.b'), onclick: () => ins('**', '**', t('bb.tb.b').toLowerCase()) }, h('b', 'B')),
        h('button', { class: 'btn sm icon', id: 'bb-tb-i', 'data-tip': t('bb.tb.i'), onclick: () => ins('*', '*', t('bb.tb.i').toLowerCase()) }, h('i', 'I')),
        h('button', { class: 'btn sm icon', id: 'bb-tb-h', 'data-tip': t('bb.tb.h'), onclick: () => ins('## ', '', t('bb.tb.h')) }, icon('hash', 15)),
        h('button', { class: 'btn sm icon', id: 'bb-tb-ul', 'data-tip': t('bb.tb.ul'), onclick: () => ins('- ', '', '') }, icon('list', 15)),
        h('button', { class: 'btn sm icon', id: 'bb-tb-tbl', 'data-tip': t('bb.tb.tbl'), onclick: () => ins('\n', '\n', t('bb.tbl.sample')) }, icon('table', 15)),
        h('button', { class: 'btn sm icon', id: 'bb-tb-link', 'data-tip': t('bb.tb.link'), onclick: ev => pickPop(ev.currentTarget, bbList().filter(x => x !== e).map(x => ({ id: x.id, label: x.title || t('bb.untitled'), color: BB_COLOR[x.st] })), id => { const x = bbById(id); ins('[[', ']]', x ? x.title : ''); }) }, icon('link', 15)),
        h('button', { class: 'btn sm icon', id: 'bb-tb-img', 'data-tip': t('bb.tb.img'), onclick: ev => pickPop(ev.currentTarget, P.assets.filter(a => isImageKind(a.kind) && a.name).map(a => ({ id: a.id, label: a.name })), id => { const a = P.assets.find(x => x.id === id); if (a) ins('![', '](' + a.name + ')', a.name); }) }, icon('image', 15)),
        h('button', { class: 'btn sm icon', id: 'bb-tb-url', 'data-tip': t('bb.tb.url'), onclick: () => ins('[', '](https://)', t('bb.tb.url').toLowerCase()) }, icon('globe', 15)));
      body.replaceChildren(bar, ta, h('div', { class: 'hint' }, t('bb.tb.hint')));
    }
    function paintLinks() {
      const chip = (label, kind, id, extra) => h('span', { class: 'chip on bb-chip', 'data-kind': kind, 'data-id': id },
        extra ? h('button', { class: 'bb-chip-l', onclick: extra }, label) : h('span', label),
        h('button', { class: 'bb-chip-x', 'data-tip': t('bb.del'), onclick: () => { e[kind] = (e[kind] || []).filter(x => x !== id); commit(true); paintLinks(); paintTree(); } }, icon('x', 11)));
      const group = (kind, label, items, addBtn) => h('div', { class: 'bb-lg' }, h('div', { class: 'lbl' }, label),
        h('div', { class: 'chips' }, ...(items.length ? items : [h('span', { class: 'hint' }, t('bb.l.none'))]), addBtn));
      const add = (kind, pool) => h('button', { class: 'btn sm bb-add', id: 'bb-add-' + kind, onclick: ev => pickPop(ev.currentTarget, pool().filter(x => !(e[kind] || []).includes(x.id)), id => { e[kind] = [...(e[kind] || []), id]; commit(true); paintLinks(); paintTree(); }) }, icon('plus', 13), t('bb.l.add'));
      const cs = (e.chars || []).map(id => charById(id)).filter(Boolean), ns = (e.nodes || []).map(id => nodeById(id)).filter(Boolean), vs = (e.vars || []).map(id => varById(id)).filter(Boolean);
      links.replaceChildren(h('div', { class: 'bb-sh' }, t('bb.l.h')),
        group('chars', t('bb.l.chars'), cs.map(c => chip(c.name, 'chars', c.id)), add('chars', () => P.characters.map(c => ({ id: c.id, label: c.name, color: c.color })))),
        group('nodes', t('bb.l.nodes'), ns.map(n => chip(n.title, 'nodes', n.id, () => { api.m.close(); focusNode(n.id); })), add('nodes', () => P.nodes.filter(n => n.type !== 'note').map(n => ({ id: n.id, label: n.title, color: n.color })))),
        group('vars', t('bb.l.vars'), vs.map(v => chip(v.name, 'vars', v.id)), add('vars', () => P.vars.map(v => ({ id: v.id, label: v.name })))));
    }
    function paintRel() {
      const out = bbLinksOut(e), back = bbLinksBack(e);
      const lnk = x => h('button', { class: 'btn sm bb-rl', 'data-id': x.id, onclick: () => select(x.id) }, h('span', { class: 'sdot', style: { background: palColor(BB_COLOR[x.st] || 'gray') } }), x.title || t('bb.untitled'));
      const kids = [h('div', { class: 'bb-sh' }, t('bb.rel.h'))];
      if (!out.found.length && !out.missing.length && !back.length) kids.push(h('div', { class: 'hint' }, t('bb.rel.none')));
      if (out.found.length || out.missing.length) kids.push(h('div', { class: 'bb-lg' }, h('div', { class: 'lbl' }, t('bb.rel.out')), h('div', { class: 'chips' }, ...out.found.map(lnk),
        ...out.missing.map(nm => h('button', { class: 'btn sm bb-rl miss', 'data-tip': t('bb.rel.miss', nm), onclick: () => ctx.create(nm) }, icon('plus', 12), nm)))));
      if (back.length) kids.push(h('div', { class: 'bb-lg' }, h('div', { class: 'lbl' }, t('bb.rel.back')), h('div', { class: 'chips' }, ...back.map(lnk))));
      rel.replaceChildren(...kids);
    }
    function paintMen() {
      const ms = bbMentions(e);
      men.replaceChildren(h('div', { class: 'bb-sh' }, t('bb.men.h')),
        ms.length ? h('div', { class: 'bb-ml' }, ...ms.slice(0, 40).map(x => h('div', { class: 'bb-mr', 'data-id': x.n.id },
          h('span', { class: 'dot big', style: { background: palColor(x.n.color) } }), h('b', x.n.title), h('span', { class: 'hint' }, t('bb.men.n', x.c)),
          h('span', { class: 'grow' }),
          h('button', { class: 'btn sm bb-mmap', onclick: () => { api.m.close(); focusNode(x.n.id); } }, t('bb.men.map')),
          h('button', { class: 'btn sm bb-mopen', onclick: () => openNodeModal(x.n.id) }, t('bb.men.open'))))) : h('div', { class: 'hint' }, t('bb.men.none')));
    }
    const histBtn = h('button', { class: 'btn sm', id: 'bb-hist', onclick: () => openHist(e) }, icon('history', 14), (e.hist || []).length ? t('bb.hist.n', e.hist.length) : t('bb.hist'));
    const act = h('div', { class: 'bb-acts' },
      h('button', { class: 'btn sm', id: 'bb-sub', onclick: () => { const x = bbAdd({ title: '', parent: e.id, cat: e.cat }); if (x) { st.col.delete(e.id); select(x.id); setTimeout(() => { const ti = document.getElementById('bb-title'); if (ti) ti.focus(); }, 30); } } }, icon('plus', 14), t('bb.new.sub')),
      h('button', { class: 'btn sm icon', id: 'bb-up', 'data-tip': t('bb.up'), onclick: () => { if (bbMove(e, -1)) { paintTree(); paintRight(); } } }, icon('up', 14)),
      h('button', { class: 'btn sm icon', id: 'bb-down', 'data-tip': t('bb.down'), onclick: () => { if (bbMove(e, 1)) { paintTree(); paintRight(); } } }, icon('down', 14)),
      h('button', { class: 'btn sm icon', id: 'bb-dup', 'data-tip': t('bb.dup'), onclick: () => { const x = bbAdd({ title: (e.title || '') + ' 2', parent: bbParent(e), cat: e.cat, st: e.st, alias: e.alias, text: e.text }); if (x) { x.chars = [...(e.chars || [])]; x.nodes = [...(e.nodes || [])]; x.vars = [...(e.vars || [])]; commit(true); select(x.id); } } }, icon('layers', 14)),
      histBtn,
      h('span', { class: 'grow' }),
      h('button', { class: 'btn sm danger', id: 'bb-del', onclick: async () => {
        const d = bbDesc(e.id).length;
        if (!(await confirmDlg({ title: t('bb.del.q'), text: d ? t('bb.del.t2', e.title || t('bb.untitled'), d) : t('bb.del.t', e.title || t('bb.untitled')), ok: t('bb.del'), danger: true }))) return;
        st.base = null; bbRemove(e); st.sel = ''; paintFilters(); paintTree(); paintRight();
      } }, icon('trash', 14), t('bb.del')));
    right.replaceChildren(h('div', { class: 'bb-head' }, title, modeSeg), act,
      h('div', { class: 'bb-meta' }, field(t('bb.cat'), cat), field(t('bb.f.parent'), parentSel)), dl,
      h('div', { class: 'bb-meta1' }, stSeg),
      field(t('bb.f.alias'), alias, t('bb.f.alias.h')),
      body, links, rel, men, typeof chrArtField === 'function' ? chrArtField(e, () => api.m.close()) : null);
    paintBody(); paintLinks(); paintRel(); paintMen();
  }
  /* история изменений: список прежних версий, показать и вернуть */
  function openHist(e) {
    openModal({
      cls: 'dlg bb-hm', build: m => {
        const list = h('div', { class: 'bb-hl', id: 'bb-hl' });
        const paint = () => {
          const hs = e.hist || [];
          list.replaceChildren(...(hs.length ? hs.map((x, i) => h('div', { class: 'bb-hr', 'data-i': i },
            h('div', { class: 'bb-hr-h' }, h('b', new Date(x.at).toLocaleString(S.lang === 'en' ? 'en-GB' : 'ru-RU', { dateStyle: 'medium', timeStyle: 'short' })), h('span', { class: 'sdot', style: { background: palColor(BB_COLOR[x.st] || 'gray') } }), h('span', { class: 'hint' }, bbStName(x.st))),
            h('div', { class: 'bb-hr-t' }, h('div', { class: 'bb-hr-ti' }, x.title || t('bb.untitled')), h('div', { class: 'hint bb-hr-tx' }, String(x.text || '').slice(0, 220))),
            h('div', { class: 'bb-hr-a' },
              h('button', { class: 'btn sm bb-hshow', onclick: ev => { const box = ev.currentTarget.closest('.bb-hr').querySelector('.bb-hr-full'); if (box) { box.remove(); return; } ev.currentTarget.closest('.bb-hr').append(h('div', { class: 'bb-hr-full' }, bbRender(x.text, null))); } }, t('bb.hist.show')),
              h('button', { class: 'btn sm primary bb-hrest', onclick: () => {
                const cur = { at: Date.now(), title: e.title, text: e.text, st: e.st };
                e.hist = [cur, ...(e.hist || []).filter((_, k) => k !== i)].slice(0, BB_HIST);
                e.title = x.title; e.text = x.text; e.st = BB_ST.includes(x.st) ? x.st : 'draft'; e.at = Date.now(); commit(true);
                setBase(e); toast(t('bb.hist.restored')); m.close(); paintFilters(); paintTree(); paintRight();
              } }, t('bb.hist.restore')))))
            : [h('div', { class: 'empty small' }, t('bb.hist.empty'))]));
        };
        paint();
        return h('div', { class: 'm-wrap' }, modalHead(t('bb.hist') + ': ' + (e.title || t('bb.untitled')), m), h('div', { class: 'dlg-body' }, list));
      }
    });
  }
  const fileMenu = ev => menuAt(ev.currentTarget, [
    { label: t('bb.exp.json'), icon: 'download', onClick: () => bbExportJson() },
    { label: t('bb.exp.md'), icon: 'fileCode', onClick: () => bbExportMd() },
    { label: t('bb.imp'), icon: 'upload', onClick: () => pickFiles('.json,.md,.markdown,.txt,text/markdown,text/plain,application/json', false, async fl => {
      const r = bbImportText(await fl[0].text(), fl[0].name);
      if (!r) { toast(t('bb.imp.bad')); return; }
      toast(t('bb.imp.done', r.add, r.skip)); paintFilters(); paintTree(); if (st.sel) paintRight();
    }) },
  ]);
  qIn.addEventListener('input', () => { st.q = qIn.value; paintTree(); });
  catSel.addEventListener('change', () => { st.cat = catSel.value; paintTree(); });
  stSel.addEventListener('change', () => { st.status = stSel.value; paintTree(); });

  openModal({
    cls: 'bb-m', onClose: () => { flush(); if (BBW === api) BBW = null; },
    build: m => {
      api.m = m;
      paintFilters();
      const left = h('div', { class: 'bb-left' },
        h('div', { class: 'bb-tools' }, qIn,
          h('button', { class: 'btn primary', id: 'bb-new', onclick: () => { const e = bbAdd({ title: '', cat: st.cat && st.cat !== '\u0000' ? st.cat : '' }); if (e) { st.q = ''; qIn.value = ''; paintFilters(); select(e.id); setTimeout(() => { const ti = document.getElementById('bb-title'); if (ti) ti.focus(); }, 30); } } }, icon('plus', 15), t('bb.new')),
          h('button', { class: 'btn icon', id: 'bb-file', 'data-tip': t('bb.file'), onclick: fileMenu }, icon('save', 15))),
        h('div', { class: 'bb-filters' }, catSel, stSel), tree, count);
      if (o.sel && bbById(o.sel)) { st.sel = o.sel; st.mode = String(bbById(o.sel).text || '').trim() ? 'view' : 'edit'; setBase(bbById(o.sel)); }
      else if (!o.sel && bbList().length) { const f = bbFlat()[0]; if (f) { st.sel = f.e.id; st.mode = String(f.e.text || '').trim() ? 'view' : 'edit'; setBase(f.e); } }
      paintTree(); paintRight();
      return h('div', { class: 'm-wrap' }, modalHead(t('bb.title'), m), h('div', { class: 'bb-cols' }, left, right));
    }
  });
  return api.m;
}

/** Карточка в окне блока: статьи Библии, связанные с блоком или упомянутые в его текстах. Нет статей: ничего не показывает. */
function bbNodeField(n, onOpen) {
  const rel = bbForNode(n); if (!rel.length) return null;
  const chips = h('div', { class: 'chips bb-nodechips' }, ...rel.slice(0, 12).map(x => h('button', { class: 'chip on bb-nc ' + x.why, 'data-id': x.e.id, onclick: () => { onOpen && onOpen(); openBible({ sel: x.e.id }); } },
    h('span', { class: 'sdot', style: { background: palColor(BB_COLOR[x.e.st] || 'gray') } }), x.e.title || t('bb.untitled'))));
  const f = field(t('bb.node.h'), chips, t('bb.node.hint')); f.id = 'bb-node'; return f;
}

/** Строка над вкладками файла главы: статьи, связанные с блоком или упомянутые в тексте этой главы. Статей нет: ничего не рисует. */
function bbFileStrip(n, f, onOpen) {
  if (!bbList().length) return null;
  const hay = [f.title, f.summary, f.text || f.script].filter(Boolean).join('\n'), rel = [];
  for (const e of bbList()) {
    if ((e.nodes || []).includes(n.id)) { rel.push({ e, why: 'link' }); continue; }
    const re = bbRe(bbNames(e));
    if (re && hay && re.test(hay)) rel.push({ e, why: 'text' });
  }
  if (!rel.length) return null;
  return h('div', { class: 'bb-strip', id: 'bb-strip', 'data-tip': t('bb.node.hint') }, h('span', { class: 'lbl' }, t('bb.node.h')),
    ...rel.slice(0, 8).map(x => h('button', { class: 'chip on bb-nc ' + x.why, 'data-id': x.e.id, onclick: () => { onOpen && onOpen(); openBible({ sel: x.e.id }); } },
      h('span', { class: 'sdot', style: { background: palColor(BB_COLOR[x.e.st] || 'gray') } }), x.e.title || t('bb.untitled'))),
    rel.length > 8 ? h('span', { class: 'hint' }, '+' + (rel.length - 8)) : null);
}

TOOL_ITEMS.push({ id: 'bible', group: 'story', ic: 'lore', key: 'bb.btn', kw: 'bible lore world setting encyclopedia glossary terms rules wiki characters places notes articles библия проекта лор мир энциклопедия глоссарий термины правила мира места статьи заметки о мире', run: () => openBible() });
