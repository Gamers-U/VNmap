'use strict';
/* ====== Интерактивные сцены: проверка сцены в окне, просмотр кода, вызов из главы (hotspots.js, hsedit.js) ====== */

/** Проигрывает звук ассета, если файл загружен (в проверке сцены). Ошибки звука не важны. */
async function hsPlayAsset(id) {
  try { const a = id ? P.assets.find(x => x.id === id) : null; const m = a && a.files && (a.files[''] || Object.values(a.files)[0]); if (!m) return; const u = await blobUrl(m.bid); if (u) { const au = new Audio(u); au.volume = 0.6; au.play().catch(() => { }); } } catch (e) { /* без звука */ }
}
const hsFmtVal = v => v === true ? 'True' : v === false ? 'False' : v == null ? 'None' : String(v);

/** Окно проверки: сцена работает как в игре, только переходы и свой код показываются подписью. */
function openHotPlay(sc) {
  MODALS.filter(x => x.tag === 'hsplay').forEach(x => x.close());
  let sim = hsSimNew(sc), busy = false, tok = 0, dlgRes = null;
  const H = 1000 / hsAr(sc), ar = hsAr(sc);
  const wrap = h('div', { class: 'hs-wrap', id: 'hsp-wrap' }), stage = h('div', { class: 'hs-stage', id: 'hsp-stage' });
  const bgImg = h('img', { class: 'hs-bg', id: 'hsp-bg', alt: '', draggable: 'false' }), imgLayer = h('div', { class: 'hs-imgs' });
  const svg = s('svg', { class: 'hs-svg play', id: 'hsp-svg', viewBox: '0 0 1000 ' + H.toFixed(2), preserveAspectRatio: 'none' });
  const dlg = h('div', { class: 'hs-dlg', id: 'hsp-dlg', hidden: true }), done = h('div', { class: 'hs-done', id: 'hsp-done', hidden: true });
  stage.append(bgImg, imgLayer, svg, dlg, done); wrap.append(stage);
  const log = h('div', { class: 'hs-log', id: 'hsp-log' }), vars = h('div', { class: 'hs-vars', id: 'hsp-vars' }), warn = h('div', { class: 'warn-t', id: 'hsp-warn' });
  const objName = id => { const o = hsObj(sc, id); return o ? (o.name || t('hs.o.new')) : '?'; };
  const say = (txt, cls) => { log.append(h('div', { class: 'hs-l' + (cls ? ' ' + cls : '') }, txt)); log.scrollTop = log.scrollHeight; };
  function paintVars() {
    vars.replaceChildren();
    const names = Object.keys(sim.vars).slice(0, 30);
    if (!names.length) vars.append(h('div', { class: 'hint' }, t('hs.p.none')));
    for (const n of names) vars.append(h('div', { class: 'hs-v', 'data-n': n }, h('span', n), h('b', hsFmtVal(sim.vars[n]))));
  }
  function paintPlay() {
    const my = ++tok;
    const bgId = sim.bg;
    if (bgId) hsAssetUrl(bgId).then(u => { if (my === tok) { if (u) { bgImg.src = u; bgImg.hidden = false; } else bgImg.hidden = true; } }); else { bgImg.removeAttribute('src'); bgImg.hidden = true; }
    imgLayer.replaceChildren(); svg.replaceChildren(); const bad = [];
    for (const ob of sc.objs) {
      const c = hsCond(ob.cond, sim.vars); if (c.err) bad.push(t('hs.p.cond.bad', ob.cond, c.err));
      if (!hsSimActive(sim, ob)) continue;
      const iid = sim.img[ob.id] || ob.img;
      if (iid) {
        const b = hsBox(ob, 1000, H), im = h('img', { class: 'hs-oimg', alt: '', draggable: 'false', 'data-id': ob.id, style: { left: b.x0 * 100 + '%', top: b.y0 * 100 + '%', width: (b.x1 - b.x0) * 100 + '%', height: (b.y1 - b.y0) * 100 + '%' } });
        imgLayer.append(im); hsAssetUrl(iid).then(u => { if (my === tok && u) im.src = u; });
      }
      const el = hsShapeEl(ob, H, { class: 'hs-shape play vis-' + ob.vis, 'data-id': ob.id, 'vector-effect': 'non-scaling-stroke' });
      el.addEventListener('click', () => click(ob)); el.addEventListener('pointerenter', () => { if (ob.snd && !busy) { hsPlayAsset(ob.snd); } });
      svg.append(el);
    }
    warn.textContent = bad.length ? bad[0] : '';
    done.hidden = !sim.done; done.textContent = sim.done ? t('hs.p.done') : '';
    stage.classList.toggle('over', sim.done);
    paintVars();
  }
  function ask(ev) {
    return new Promise(res => {
      dlg.replaceChildren(h('div', { class: 'hs-dn' }, ev.who ? ((charById(ev.who) || {}).name || '') : ''), h('div', { class: 'hs-dt' }, ev.text || '…'));
      dlg.hidden = false; dlgRes = () => { dlg.hidden = true; dlgRes = null; res(); };
    });
  }
  dlg.addEventListener('click', () => { if (dlgRes) dlgRes(); });
  async function play(evs) {
    busy = true;
    for (const ev of evs) {
      switch (ev.k) {
        case 'click': say(t('hs.p.click', objName(ev.obj), ev.n), 'ck'); break;
        case 'say': say((ev.who ? ((charById(ev.who) || {}).name || '') + ': ' : '') + (ev.text || '')); await ask(ev); break;
        case 'sound': say(t('hs.p.sound', hsAssetName(ev.asset) || '?')); hsPlayAsset(ev.asset); break;
        case 'set': say(t('hs.p.set', ev.name, hsFmtVal(ev.value))); break;
        case 'bg': say(t('hs.p.bg', hsAssetName(ev.asset) || '?')); break;
        case 'img': say(t('hs.p.img', objName(ev.obj), hsAssetName(ev.asset) || '?')); break;
        case 'show': say(t('hs.p.show', objName(ev.obj))); break;
        case 'hide': say(t('hs.p.hide', objName(ev.obj))); break;
        case 'jump': { const r = ev.file ? cbFileOf(ev.file) : null; say(t('hs.p.jump', r ? (r.file.title || r.node.title) : '?'), 'go'); break; }
        case 'call': { const r = ev.file ? cbFileOf(ev.file) : null; say(t('hs.p.callf', r ? (r.file.title || r.node.title) : '?'), 'go'); break; }
        case 'code': say(t('hs.p.code', String(ev.code || '').split('\n')[0]), 'dim'); break;
        case 'end': say(t('hs.p.end'), 'go'); break;
        case 'auto': say(t('hs.p.auto.' + ev.why), 'go'); break;
      }
    }
    busy = false; paintPlay();
  }
  function click(ob) { if (busy || sim.done) return; const evs = hsSimClick(sim, ob); if (evs.length) play(evs); }
  function reset() { if (dlgRes) dlgRes(); sim = hsSimNew(sc); busy = false; log.replaceChildren(); dlg.hidden = true; paintPlay(); }
  const m = openModal({
    cls: 'hs-pm', build: m => h('div', { class: 'm-wrap' }, modalHead(t('hs.p.title') + ' · ' + (sc.name || t('hs.untitled')), m),
      h('div', { class: 'hs-body' }, h('div', { class: 'hs-main' }, wrap),
        h('div', { class: 'hs-side' }, h('div', { class: 'hint' }, t('hs.p.hint')), warn,
          h('div', { class: 'lbl' }, t('hs.p.log')), log, h('div', { class: 'lbl' }, t('hs.p.vars')), vars,
          h('div', { class: 'row-actions' }, h('button', { class: 'btn sm', id: 'hsp-reset', type: 'button', onclick: reset }, icon('refresh', 14), t('hs.p.reset')), h('div', { class: 'grow' }),
            h('button', { class: 'btn sm', id: 'hsp-close', type: 'button', onclick: () => m.close() }, t('hs.p.close'))))))
  });
  m.tag = 'hsplay'; m.hsim = () => sim; m.hclick = id => { const o = hsObj(sc, id); if (o) click(o); };
  paintPlay();
  setTimeout(() => hsFitStage(wrap, stage, ar), 50);
  new ResizeObserver(() => hsFitStage(wrap, stage, ar)).observe(wrap);
  return m;
}

/** Код game/hotspots.rpy: по настоящей сборке, а если её не собрать (нет блоков), то по запасному расчёту. */
function hsCodeText() {
  try { const R = compileProject(); const f = R.files.find(x => x.path === 'game/hotspots.rpy'); if (f) return f.text; } catch (e) { /* ниже запасной расчёт */ }
  const pth = a => a ? (a.path || 'images/' + (a.kind === 'bg' ? 'bg/' : 'sprites/') + (slug(a.name) || 'img') + '.png') : null;
  return hsEmit({ img: id => pth(P.assets.find(x => x.id === id)), aud: id => { const a = P.assets.find(x => x.id === id); return a ? { path: a.path || a.name, kind: a.kind } : null; }, ph: true,
    tag: id => { const c = charById(id); return c ? c.tag : ''; }, fileLabel: id => { const r = cbFileOf(id); return r ? fileLabel(r.file) : ''; } }).join('\n') + '\n';
}
function openHotCode(sc) {
  const text = hsCodeText();
  const m = openModal({
    cls: 'hs-cm', build: m => {
      const pre = h('pre', { class: 'hs-pre', id: 'hs-codepre' }); pre.textContent = text;
      return h('div', { class: 'm-wrap' }, modalHead(t('hs.code.h'), m), h('div', { class: 'm-pad' }, h('div', { class: 'hint' }, t('hs.code.note')), pre,
        h('div', { class: 'row-actions' }, h('div', { class: 'grow' }), h('button', { class: 'btn primary', id: 'hs-copy', type: 'button', onclick: () => { hsCopy(text); toast(t('hs.code.copied')); } }, icon('copy', 14), t('hs.code.copy')))));
    }
  });
  setTimeout(() => { if (!sc) return; const pre = document.getElementById('hs-codepre'); if (!pre) return; const i = text.indexOf('call ' + hsLabel(sc)); if (i > 0) pre.scrollTop = Math.max(0, (text.slice(0, i).split('\n').length - 3) * 17); }, 60);
  return m;
}

TOOL_ITEMS.push({ id: 'hotspots', group: 'story', ic: 'target', key: 'hs.btn', kw: 'hotspot interactive scene clickable areas image click door mirror painting search objects интерактивная сцена область на картинке нажатие дверь зеркало картина поиск предметов hotspot квест', run: () => openHot() });
