'use strict';
/* ====== Окно «Актуальность озвучки» (1.7.32) ======
   Список озвученных реплик с состоянием записи: что было записано, что в скрипте сейчас (с подсветкой отличий), что изменилось.
   Фильтры: статус, язык, актёр, персонаж, ветка, блок, поиск. Действия: «Запись подходит» (запомнить сегодняшний текст), «Нужна переозвучка»,
   «Запомнить тексты» для озвученных реплик без записи о тексте, подтверждение всех показанных. Выгрузка списка в Excel и CSV в том же виде,
   что лист для озвучки. Логика и хранение: voicefresh.js. */

const VF_PAGE = 120;
const VFS = { st: 'attn', lang: 'all', actor: '', char: '', branch: '', block: '', q: '' };     // последние настройки окна (на время сеанса)

/** Прослушивание записи (файл языка key). */
async function vfPlay(a, key, btn) {
  const m = assetMeta(a, key); if (!m) return;
  if (PREVIEW_AUDIO && PREVIEW_AUDIO.key === m.bid) { stopPreview(); return; }
  stopPreview();
  const u = await blobUrl(m.bid); if (!u) { toast(t('as.f.lost'), 3000); return; }
  const au = new Audio(u), done = () => { btn.replaceChildren(icon('play', 13)); };
  au.addEventListener('ended', () => { if (PREVIEW_AUDIO && PREVIEW_AUDIO.a === au) PREVIEW_AUDIO = null; done(); });
  PREVIEW_AUDIO = { a: au, key: m.bid, done };
  btn.replaceChildren(icon('stop', 13));
  au.play().catch(() => stopPreview());
}
const vfSegs = (segs, cls) => segs.map(p => p.x ? h('mark', { class: cls }, p.t) : p.t);
const vfShort = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…' : s; };
const vfVal = s => (s ? s : t('vf.empty.v'));

function openVoiceFresh(o) {
  closePopover();
  if (o && o.st) VFS.st = o.st;
  let data = vfCollect(), ver = DATA_VER, poll = 0, shown = VF_PAGE;
  const openHist = new Set();
  openModal({
    cls: 'vf-m', onClose: () => { clearInterval(poll); stopPreview(); }, build: m => {
      const q = h('input', { class: 'inp', type: 'text', id: 'vf-q', placeholder: t('vf.q'), value: VFS.q, spellcheck: 'false' });
      const strip = h('div', { class: 'vf-strip', id: 'vf-strip' }), filt = h('div', { class: 'vf-filt' });
      const list = h('div', { class: 'vf-list', id: 'vf-list' }), sum = h('div', { class: 'rt-sum', id: 'vf-sum' }), note = h('div', { class: 'vf-note', id: 'vf-note' });
      const wrap = h('div', { class: 'vf-wrap scroll' }, list);
      let view = [];
      const langOk = x => VFS.lang === 'all' || x.lang === (VFS.lang === 'base' ? '' : VFS.lang);
      const passBase = x => langOk(x) && (!VFS.actor || x.g.key === VFS.actor) && (!VFS.char || (x.r.who || '*narr') === VFS.char)
        && (!VFS.branch || x.branch === VFS.branch) && (!VFS.block || x.r.n.id === VFS.block);
      const passQ = x => { const toks = palToks(VFS.q); return !toks.length || toks.every(k => x.hay.includes(k)); };
      const passSt = x => VFS.st === 'all' || (VFS.st === 'attn' ? VF_ATTN.includes(x.st) : x.st === VFS.st);
      const pool = () => data.items.filter(x => passBase(x) && passQ(x));
      const refresh = () => { data = vfCollect(); ver = DATA_VER; paint(); };

      const paintStrip = () => {
        const base = pool(), cnt = s => base.filter(x => s === 'all' ? true : s === 'attn' ? VF_ATTN.includes(x.st) : x.st === s).length;
        const chip = (key, label) => h('button', { class: 'chip vf-chip' + (VFS.st === key ? ' on' : '') + (key !== 'all' && key !== 'attn' ? ' s-' + key : ''), 'data-st': key, onclick: () => { VFS.st = key; shown = VF_PAGE; paint(); } },
          label, h('span', { class: 'vc-n' }, String(cnt(key))));
        strip.replaceChildren(chip('attn', t('vf.st.attn')), chip('text', vfStName('text')), chip('redo', vfStName('redo')), chip('dir', vfStName('dir')), chip('check', vfStName('check')), chip('lost', vfStName('lost')),
          chip('ok', vfStName('ok')), chip('wait', vfStName('wait')), chip('none', vfStName('none')), chip('all', t('vf.st.all')));
      };
      const paintFilters = () => {
        const langs = (P.tl && P.tl.langs) || [];
        const used = k => data.items.some(x => (x.lang || 'base') === k);
        const actors = new Map(), chars = new Map(), blocks = new Map();
        for (const x of data.items) {
          if (!actors.has(x.g.key)) actors.set(x.g.key, x.g.actor ? x.g.label : x.g.label + (x.g.key === 'narr' ? '' : ' · ' + t('vf.noactor')));
          const wk = x.r.who || '*narr'; if (!chars.has(wk)) chars.set(wk, x.r.who ? rtWhoName(x.r.who) : t('vf.narr'));
          if (!blocks.has(x.r.n.id)) blocks.set(x.r.n.id, x.r.n.title);
        }
        const brs = new Map(); for (const x of data.items) if (x.branch && !brs.has(x.branch)) brs.set(x.branch, x.branchName);
        const sel = (all, map, key, id) => { const e = cbSelect([['', all], ...[...map].map(([k, v]) => [k, vfShort(v, 40)])], map.has(VFS[key]) ? VFS[key] : '', v => { VFS[key] = v; shown = VF_PAGE; paint(); }, 'vf-sel'); e.id = id; if (!map.has(VFS[key])) VFS[key] = ''; return e; };
        const langOpts = [['all', t('vf.f.lang')], ['base', t('vf.lang.base')], ...langs.filter(l => used(l.id)).map(l => [l.id, l.name || l.code])];
        if (!langOpts.some(z => z[0] === VFS.lang)) VFS.lang = 'all';
        const langSel = cbSelect(langOpts, VFS.lang, v => { VFS.lang = v; shown = VF_PAGE; paint(); }, 'vf-sel'); langSel.id = 'vf-lang';
        const on = !!(VFS.actor || VFS.char || VFS.branch || VFS.block || VFS.lang !== 'all' || VFS.q);
        filt.replaceChildren(
          ...(langs.length && langOpts.length > 2 ? [langSel] : []),
          sel(t('vf.f.actor'), actors, 'actor', 'vf-actor'), sel(t('vf.f.char'), chars, 'char', 'vf-char'),
          brs.size > 1 ? sel(t('vf.f.branch'), brs, 'branch', 'vf-branch') : '', sel(t('vf.f.block'), blocks, 'block', 'vf-block'),
          on ? h('button', { class: 'btn sm', id: 'vf-reset', onclick: () => { Object.assign(VFS, { actor: '', char: '', branch: '', block: '', lang: 'all', q: '' }); q.value = ''; shown = VF_PAGE; paint(); } }, icon('x', 13), t('vf.f.reset')) : '');
      };

      const act = (label, ic, tip, fn, cls) => h('button', { class: 'btn sm vf-ab' + (cls ? ' ' + cls : ''), 'data-tip': tip, onclick: fn }, icon(ic, 13), h('span', label));
      const buildRow = x => {
        const r = x.r, rec = x.rec, ch = x.ev.ch, ft = rtFileTitle(r.n, r.f), qq = palToks(VFS.q)[0] || '';
        const fkey = x.a && x.a.files && x.a.files[x.lang] === x.fm ? x.lang : '';
        const known = !!rec && typeof rec.t === 'string';
        const textBox = h('div', { class: 'vf-tx' });
        if (known && ch.text) {
          const df = vfDiff(rec.t, x.cur.t);
          textBox.append(h('div', { class: 'vf-was' }, h('span', { class: 'vf-lab' }, t('vf.was')), h('span', { class: 'vf-t' }, ...vfSegs(df.old, 'del'))),
            h('div', { class: 'vf-now' }, h('span', { class: 'vf-lab' }, t('vf.now')), h('span', { class: 'vf-t' }, ...vfSegs(df.cur, 'add'))));
        } else textBox.append(h('div', { class: 'vf-now' }, h('span', { class: 'vf-t' }, ...(qq ? markText(x.cur.t, qq) : [x.cur.t]))));
        if (known) {
          if (ch.emo) textBox.append(h('div', { class: 'vf-d' }, t('vf.emo.ch', vfVal(rec.e), vfVal(x.cur.e))));
          if (ch.note) textBox.append(h('div', { class: 'vf-d' }, t('vf.note.ch', vfVal(rec.n), vfVal(x.cur.n))));
          if (ch.who) textBox.append(h('div', { class: 'vf-d' }, t('vf.who.ch', rec.w ? rtWhoName(rec.w) : t('vf.narr'), x.cur.w ? rtWhoName(x.cur.w) : t('vf.narr'))));
        } else if (x.cur.e || x.cur.n) textBox.append(h('div', { class: 'vf-d' }, [x.cur.e, x.cur.n].filter(Boolean).join(' · ')));
        const why = vfWhy(x.ev, x.cur);
        if (x.st !== 'ok' || !known) textBox.append(h('div', { class: 'vf-why' }, why.join('; ')));
        else if (rec.at) textBox.append(h('div', { class: 'vf-why ok' }, t('vf.rec.on', vfWhen(rec.at)) + (rec.f ? ' · ' + rec.f : '')));
        const hist = rec && rec.h ? rec.h : [];
        if (hist.length) {
          const open = openHist.has(x.key);
          textBox.append(h('button', { class: 'vf-hb', 'data-key': x.key, onclick: () => { if (open) openHist.delete(x.key); else openHist.add(x.key); paintList(); } }, icon('list', 12), t('vf.a.hist', hist.length)));
          if (open) textBox.append(h('div', { class: 'vf-hist' }, ...hist.map(z => h('div', { class: 'vf-h' },
            h('b', vfWhen(z.at) || '—'), h('span', { class: 'hint' }, ' · ' + (z.y === 'ok' ? t('vf.h.ok') : t('vf.h.file.new')) + (z.f ? ' · ' + t('vf.h.file', z.f) : '')),
            h('div', { class: 'vf-ht' }, vfShort(z.t, 240))))));
        }
        const acts = h('div', { class: 'vf-acts' });
        if (x.a && x.fm) acts.append(act('', 'play', t('vf.a.play'), ev => vfPlay(x.a, fkey, ev.currentTarget), 'icon vf-play'));
        if (x.a && x.fm && VF_CONFIRM.includes(x.st)) acts.append(act(t('vf.a.ok'), 'check', t('vf.a.ok.t'), () => { vfApplyOk([x]); refresh(); }, 'vf-ok'));
        if (x.a && x.fm && x.st !== 'redo' && x.st !== 'none' && x.st !== 'wait') acts.append(act(t('vf.a.redo'), 'mic', t('vf.a.redo.t'), () => { vfApplyMark(x, true); refresh(); }, 'vf-redo'));
        if (x.a && ch.mark) acts.append(act(t('vf.a.unredo'), 'x', t('vf.a.unredo'), () => { vfApplyMark(x, false); refresh(); }, 'vf-unredo'));
        const blk = h('button', { class: 'rt-blk', 'data-tip': t('vf.a.open') + ': ' + rtBlockName(r.n, r.f), onclick: () => { m.close(); palOpenLine(r.n.id, r.f.id, r.li, r.lead); } },
          h('span', { class: 'b1' }, r.n.title), ft ? h('span', { class: 'b2' }, ft) : null);
        const c = r.who ? rtChar(r.who) : null;
        return h('div', { class: 'vf-r s-' + x.st, 'data-st': x.st, 'data-key': x.key },
          h('div', { class: 'vf-c-blk' }, blk, h('div', { class: 'hint' }, t('vc.col.line') + ' ' + x.it.line)),
          h('div', { class: 'vf-c-who' }, r.who ? h('span', { class: 'rt-whoc' }, h('i', { class: 'rt-dot', style: { background: c ? 'var(--c-' + c.color + ')' : 'var(--text3)' } }), h('span', c ? (c.name || c.tag) : r.who)) : h('span', { class: 'rt-narr' }, t('vf.narr')),
            x.g.actor ? h('div', { class: 'hint' }, x.g.label) : null, x.lang ? h('span', { class: 'vf-lang' }, vfLangName(x.lang)) : null),
          textBox,
          h('div', { class: 'vf-c-st' }, h('span', { class: 'vc-st vf-badge s-' + x.st }, vfStName(x.st)), acts));
      };
      const paintList = () => {
        view = pool().filter(passSt);
        list.replaceChildren(h('div', { class: 'vf-r vf-hd' }, h('div', t('vf.col.block')), h('div', t('vf.col.who')), h('div', t('vf.col.text')), h('div', t('vf.col.st'))));
        if (!view.length) list.append(h('div', { class: 'rt-empty vf-empty' }, data.items.length ? t('vf.none') : t('vf.empty')));
        else {
          for (const x of view.slice(0, shown)) list.append(buildRow(x));
          if (view.length > shown) list.append(h('div', { class: 'rt-empty' }, h('button', { class: 'btn sm', id: 'vf-more', onclick: () => { shown += VF_PAGE; paintList(); } }, t('vf.more') + ' (' + (view.length - shown) + ')')));
        }
        sum.textContent = t('vf.sum', fmtNum(view.length), fmtNum(data.items.length));
        note.textContent = data.noRec ? t('vf.nor', data.noRec) : '';
        note.style.display = data.noRec ? '' : 'none';
        okBtn.disabled = !view.some(x => VF_CONFIRM.includes(x.st) && x.st !== 'redo');
      };
      const paint = () => { paintStrip(); paintFilters(); paintList(); };

      q.addEventListener('input', () => { VFS.q = q.value; shown = VF_PAGE; paint(); });
      wrap.addEventListener('scroll', () => { if (view.length > shown && wrap.scrollTop + wrap.clientHeight > wrap.scrollHeight - 500) { shown += VF_PAGE; paintList(); } });

      const baseBtn = h('button', { class: 'btn sm', id: 'vf-base', 'data-tip': t('vf.b.base.t'), onclick: async () => {
        const xs = data.items.filter(x => x.a && x.fm && x.ev.ch.nor);
        if (!xs.length) { toast(t('vf.b.base.none'), 3600); return; }
        if (!await confirmDlg({ title: t('vf.b.base.q', xs.length), text: t('vf.b.base.x'), ok: t('vf.b.base.go') })) return;
        const n = vfApplyBase(xs); toast(t('vf.b.base.done', n), 4200); refresh();
      } }, icon('save', 15), h('span', t('vf.b.base')));
      const okBtn = h('button', { class: 'btn sm', id: 'vf-okall', 'data-tip': t('vf.b.ok.t'), onclick: async () => {
        const xs = view.filter(x => VF_CONFIRM.includes(x.st) && x.st !== 'redo');
        if (!xs.length) { toast(t('vf.b.ok.none'), 5200); return; }
        if (!await confirmDlg({ title: t('vf.b.ok.q', xs.length), text: t('vf.b.ok.x'), ok: t('vf.b.ok.go') })) return;
        const n = vfApplyOk(xs, true); toast(t('vf.b.ok.done', n), 4200); refresh();
      } }, icon('check', 15), h('span', t('vf.b.ok')));
      const sensBtn = h('button', { class: 'btn sm', id: 'vf-sens', 'data-tip': t('vf.sens.h'), onclick: ev => {
        const cur = vfSens(), it = (v, key) => ({ label: t(key), icon: cur === v ? 'check' : undefined, onClick: () => { vfSetSens(v); refresh(); } });
        menuAt(ev.currentTarget, [{ header: t('vf.sens.h') }, it('ign', 'vf.sens.ign'), it('chk', 'vf.sens.chk'), it('all', 'vf.sens.all')]);
      } }, icon('sliders', 15), h('span', t('vf.sens')));
      const exportBtn = h('button', { class: 'btn sm', id: 'vf-export', onclick: ev => {
        const xs = view.slice(); if (!xs.length) { toast(t('vf.exp.none'), 3600); return; }
        menuAt(ev.currentTarget, [
          { label: t('vf.exp.xlsx'), icon: 'download', onClick: () => vfExportXlsx(xs).then(ok => ok && toast(t('vf.exp.done', xs.length))) },
          { label: t('vf.exp.csv'), icon: 'download', onClick: () => vfExportCsv(xs).then(ok => ok && toast(t('vf.exp.done', xs.length))) },
        ]);
      } }, icon('download', 15), h('span', t('vf.export')));

      paint();
      poll = setInterval(() => { if (m.closed || DATA_VER === ver) return; refresh(); }, 900);          // скрипт или реестр изменили снаружи
      return h('div', { class: 'm-wrap rt-wrapall' },
        modalHead(t('vf.title'), m),
        h('div', { class: 'm-pad bs-sph' }, t('vf.intro')),
        h('div', { class: 'm-pad vf-bar' }, q, filt),
        h('div', { class: 'm-pad vf-top' }, strip),
        h('div', { class: 'm-pad' }, note),
        wrap,
        h('div', { class: 'rt-foot vf-foot' }, sum, h('span', { class: 'vf-btns' }, baseBtn, okBtn, sensBtn, exportBtn)),
        h('div', { class: 'm-pad hint vf-hint' }, t('vf.foot')));
    }
  });
}

TOOL_ITEMS.push({ id: 'voicefresh', group: 'story', ic: 'refresh', key: 'vf.btn', kw: 'voice over actor recording stale outdated re-record rerecord text changed freshness up to date check lines voice sheet актуальность озвучки озвучка переозвучка переозвучить переозвучивание устарела устаревшие записи текст изменён актёр запись перезапись проверка записей', run: () => openVoiceFresh(), menu: false });
TOOL_ALIAS.voicefresh = 'voicesheet';
