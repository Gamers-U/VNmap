'use strict';
/* ====== Интерактивные сцены: окно редактора (hotspots.js — данные, код и проверка) ======
   Слева картинка с областями: прямоугольник и круг рисуются протяжкой, многоугольник щелчками. Справа список областей и настройка выбранной:
   подсветка, звук, условие, пределы и цепочки действий. Всё лежит в P.hscenes, правки идут в историю отмены. */

let HSW = null;
const HS_URLS = new Map();
/** Адрес картинки ассета (первый загруженный файл) или null. */
async function hsAssetUrl(id) {
  const a = id ? P.assets.find(x => x.id === id) : null; if (!a) return null;
  const m = (a.files && (a.files[''] || Object.values(a.files)[0])) || null; if (!m) return null;
  try { return await blobUrl(m.bid); } catch (e) { return null; }
}
const hsAssetName = id => { const a = id ? P.assets.find(x => x.id === id) : null; return a ? (a.name || '—') : ''; };
const hsActLbl = () => ({ say: t('hs.a.say'), sound: t('hs.a.sound'), set: t('hs.a.set'), bg: t('hs.a.bg'), img: t('hs.a.img'), show: t('hs.a.show'), hide: t('hs.a.hide'), jump: t('hs.a.jump'), call: t('hs.a.call'), code: t('hs.a.code'), end: t('hs.a.end') });
/** Круглый svg-элемент области в системе координат 1000 × H. */
function hsShapeEl(o, H, attrs) {
  const P = o.pts, X = v => v * 1000, Y = v => v * H;
  let el;
  if (o.shape === 'rect') el = s('rect', { x: X(Math.min(P[0][0], P[1][0])), y: Y(Math.min(P[0][1], P[1][1])), width: X(Math.abs(P[1][0] - P[0][0])), height: Y(Math.abs(P[1][1] - P[0][1])) });
  else if (o.shape === 'circle') el = s('circle', { cx: X(P[0][0]), cy: Y(P[0][1]), r: hsRadius(o, 1000, H) });
  else el = s('polygon', { points: P.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ') });
  for (const k in attrs || {}) el.setAttribute(k, attrs[k]);
  return el;
}
/** Задаёт размер сцены в пикселях по свободному месту (картинка не искажается, пропорция экрана игры). */
function hsFitStage(wrap, stage, ar) {
  const w = wrap.clientWidth - 24, hh = wrap.clientHeight - 24;
  if (w <= 10 || hh <= 10) return;
  let sw = w, sh = w / ar; if (sh > hh) { sh = hh; sw = hh * ar; }
  stage.style.width = Math.floor(sw) + 'px'; stage.style.height = Math.floor(sh) + 'px';
}
/** Выбор сцены из списка (для вставки в главу). */
function hsPickScene(anchor, onPick) {
  const list = h('div', { class: 'plist' });
  const L = hsLabels();
  hsList().forEach(sc => list.append(h('div', { class: 'pi', 'data-id': sc.id, onclick: () => { closePopover(); onPick(sc); } }, icon('target', 16), h('div', { class: 'pi-t' }, h('div', { class: 'pi-n' }, sc.name || t('hs.untitled')), h('div', { class: 'pi-s' }, 'call ' + L.get(sc.id))))));
  if (!hsList().length) list.append(h('div', { class: 'empty small' }, t('hs.q.none')));
  list.append(h('div', { class: 'pi create', onclick: () => { closePopover(); openHot(); } }, icon('plus', 16), h('div', { class: 'pi-t' }, h('div', { class: 'pi-n' }, t('hs.q.open')))));
  popover(anchor, h('div', { class: 'picker' }, list), { cls: 'pick-pop' });
}

function openHot(o) {
  o = o || {};
  closePopover();
  if (HSW && HSW.m && !HSW.m.closed) { if (o.sel) HSW.select(o.sel, o.obj); return HSW.m; }
  const st = { sid: '', oid: '', tool: 'sel', draft: null, poly: [], g: null, scene: false };
  const api = HSW = { m: null, select: (sid, oid) => selectScene(sid, oid), st, repaint: () => { st.g = null; st.draft = null; st.poly = []; selectScene(hsById(st.sid) ? st.sid : '', st.oid); } };
  const top = h('div', { class: 'hs-bar', id: 'hs-bar' });
  const sceneSel = h('select', { class: 'inp', id: 'hs-scene' });
  const toolBox = h('div', { class: 'hs-tools', id: 'hs-tools' });
  const wrap = h('div', { class: 'hs-wrap', id: 'hs-wrap' });
  const stage = h('div', { class: 'hs-stage', id: 'hs-stage', tabindex: '0' });
  const bgImg = h('img', { class: 'hs-bg', id: 'hs-bgimg', alt: '', draggable: 'false' });
  const imgLayer = h('div', { class: 'hs-imgs' });
  const svg = s('svg', { class: 'hs-svg', id: 'hs-svg', viewBox: '0 0 1000 562.5', preserveAspectRatio: 'none' });
  const bgNote = h('div', { class: 'hs-nobg', id: 'hs-nobg' });
  stage.append(bgImg, imgLayer, bgNote, svg);
  wrap.append(stage);
  const side = h('div', { class: 'hs-side', id: 'hs-side' });
  const cnt = h('div', { class: 'hint', id: 'hs-count' });
  const empty = h('div', { class: 'empty hs-empty', id: 'hs-empty' }, t('hs.empty'));
  const body = h('div', { class: 'hs-body' }, h('div', { class: 'hs-main' }, toolBox, wrap), side);

  const cur = () => hsById(st.sid);
  const curObj = () => { const sc = cur(); return sc ? hsObj(sc, st.oid) : null; };
  function selectScene(sid, oid) {
    st.sid = hsById(sid) ? sid : (hsList()[0] || {}).id || ''; st.oid = oid && curObj0(st.sid, oid) ? oid : ''; st.tool = 'sel'; st.draft = null; st.poly = []; st.scene = false;
    paintAll();
  }
  const curObj0 = (sid, oid) => { const sc = hsById(sid); return sc ? hsObj(sc, oid) : null; };
  function paintAll() { paintTop(); paintTools(); paintStage(); paintSide(); }

  /* --- верхняя строка --- */
  function paintTop() {
    const sc = cur();
    sceneSel.replaceChildren(...hsList().map(x => h('option', { value: x.id, selected: x.id === st.sid }, x.name || t('hs.untitled'))));
    sceneSel.disabled = !hsList().length;
    for (const id of ['hs-dup', 'hs-del', 'hs-test', 'hs-code', 'hs-call']) { const b = top.querySelector('#' + id); if (b) b.disabled = !sc; }
    cnt.textContent = sc ? t('hs.count', sc.objs.length) : '';
  }
  const mkBtn = (id, ic, label, fn, cls) => h('button', { class: 'btn sm' + (cls ? ' ' + cls : ''), id, type: 'button', onclick: fn }, icon(ic, 14), label);
  sceneSel.addEventListener('change', () => selectScene(sceneSel.value));
  top.append(sceneSel,
    mkBtn('hs-new', 'plus', t('hs.new'), () => { const sc = hsNewScene(t('hs.untitled') + ' ' + (hsList().length + 1)); if (sc) { selectScene(sc.id); st.scene = true; paintSide(); } }),
    mkBtn('hs-dup', 'copy', t('hs.dup'), () => { const sc = cur(); const c = sc && hsDupScene(sc); if (c) selectScene(c.id); }),
    mkBtn('hs-del', 'trash', t('hs.del'), async () => {
      const sc = cur(); if (!sc) return;
      if (!(await confirmDlg({ title: t('hs.del.q'), text: t('hs.del.t', sc.name || t('hs.untitled')), ok: t('hs.del'), danger: true }))) return;
      hsRemoveScene(sc); selectScene('');
    }, 'danger'),
    h('div', { class: 'grow' }), cnt,
    mkBtn('hs-call', 'link', t('hs.call'), () => { const sc = cur(); if (!sc) return; const line = 'call ' + hsLabel(sc); hsCopy(line); toast(t('hs.call.copied', line), 4200); }),
    mkBtn('hs-code', 'code', t('hs.code'), () => openHotCode(cur())),
    mkBtn('hs-test', 'play', t('hs.test'), () => { const sc = cur(); if (sc) openHotPlay(sc); }, 'primary'));

  /* --- инструменты --- */
  function paintTools() {
    toolBox.replaceChildren();
    const sc = cur(); if (!sc) return;
    const tools = [['sel', 'grip', t('hs.tool.sel')], ['rect', 'stop', t('hs.tool.rect')], ['circle', 'dot', t('hs.tool.circle')], ['poly', 'straight', t('hs.tool.poly')]];
    const seg = segmented(tools.map(x => ({ value: x[0], icon: x[1], label: x[2] })), st.tool, v => { st.tool = v; st.draft = null; st.poly = []; paintStage(); paintHint(); });
    seg.id = 'hs-toolseg'; [...seg.children].forEach((b, i) => { b.id = 'hs-t-' + tools[i][0]; });
    toolBox.append(seg, h('span', { class: 'hint hs-th', id: 'hs-th' }));
    paintHint();
  }
  function paintHint() { const e = toolBox.querySelector('#hs-th'); if (e) e.textContent = st.tool === 'sel' ? '' : t('hs.tool.h'); }

  /* --- картинка и области --- */
  let paintTok = 0;
  function paintStage() {
    const sc = cur();
    stage.hidden = !sc; if (empty.parentNode !== wrap) wrap.append(empty); empty.hidden = !!sc;
    if (!sc) return;
    const ar = hsAr(sc), H = 1000 / ar;
    stage.style.setProperty('--ar', String(ar)); svg.setAttribute('viewBox', '0 0 1000 ' + H.toFixed(2));
    hsFitStage(wrap, stage, ar);
    const tok = ++paintTok;
    const bg = sc.bg ? P.assets.find(a => a.id === sc.bg) : null;
    bgNote.textContent = bg ? '' : t('hs.bg.none'); bgNote.hidden = !!bg && !!(bg.files && Object.keys(bg.files).length);
    if (!sc.bg) { bgImg.removeAttribute('src'); bgImg.hidden = true; }
    else hsAssetUrl(sc.bg).then(u => { if (tok !== paintTok) return; if (u) { bgImg.src = u; bgImg.hidden = false; } else { bgImg.removeAttribute('src'); bgImg.hidden = true; } });
    imgLayer.replaceChildren();
    for (const ob of sc.objs) {
      if (!ob.img) continue;
      const b = hsBox(ob, 1000, H), im = h('img', { class: 'hs-oimg', alt: '', draggable: 'false', 'data-id': ob.id, style: { left: b.x0 * 100 + '%', top: b.y0 * 100 + '%', width: (b.x1 - b.x0) * 100 + '%', height: (b.y1 - b.y0) * 100 + '%' } });
      imgLayer.append(im);
      hsAssetUrl(ob.img).then(u => { if (tok === paintTok && u) im.src = u; });
    }
    svg.replaceChildren();
    const sel = curObj();
    for (const ob of sc.objs) {
      const el = hsShapeEl(ob, H, { class: 'hs-shape' + (ob === sel ? ' sel' : '') + (ob.start === 'hidden' ? ' hid' : '') + (ob.req ? ' req' : ''), 'data-id': ob.id, 'vector-effect': 'non-scaling-stroke' });
      svg.append(el);
      if (ob.name) { const b = hsBox(ob, 1000, H); const tx = s('text', { class: 'hs-lbl', x: ((b.x0 + b.x1) / 2) * 1000, y: ((b.y0 + b.y1) / 2) * H, 'text-anchor': 'middle', 'dominant-baseline': 'middle' }); tx.textContent = ob.name; svg.append(tx); }
    }
    if (st.draft) svg.append(hsShapeEl(st.draft, H, { class: 'hs-shape draft', 'vector-effect': 'non-scaling-stroke' }));
    if (st.poly.length) {
      svg.append(s('polyline', { class: 'hs-shape draft', 'vector-effect': 'non-scaling-stroke', points: st.poly.map(p => (p[0] * 1000).toFixed(1) + ',' + (p[1] * H).toFixed(1)).join(' ') }));
      st.poly.forEach((p, i) => svg.append(s('circle', { class: 'hs-h' + (i === 0 ? ' first' : ''), cx: p[0] * 1000, cy: p[1] * H, r: 6, 'data-poly': i })));
    }
    if (sel && st.tool === 'sel') {
      const hp = sel.shape === 'rect' ? [sel.pts[0], [sel.pts[1][0], sel.pts[0][1]], sel.pts[1], [sel.pts[0][0], sel.pts[1][1]]] : sel.shape === 'circle' ? [sel.pts[1]] : sel.pts;
      hp.forEach((p, i) => svg.append(s('circle', { class: 'hs-h', cx: p[0] * 1000, cy: p[1] * H, r: 7, 'data-h': i })));
    }
  }
  new ResizeObserver(() => { const sc = cur(); if (sc) hsFitStage(wrap, stage, hsAr(sc)); }).observe(wrap);

  /* --- мышь: рисование, перемещение, правка точек --- */
  const ptOf = ev => { const r = svg.getBoundingClientRect(); const cl = v => Math.min(1, Math.max(0, v)); return [Math.round(cl((ev.clientX - r.left) / r.width) * 10000) / 10000, Math.round(cl((ev.clientY - r.top) / r.height) * 10000) / 10000]; };
  const clone = a => a.map(p => p.slice());
  svg.addEventListener('pointerdown', ev => {
    const sc = cur(); if (!sc || ev.button !== 0) return;
    stage.focus({ preventScroll: true });
    const p = ptOf(ev), H = 1000 / hsAr(sc);
    if (st.tool === 'rect' || st.tool === 'circle') {
      st.draft = { shape: st.tool, pts: [p, p.slice()] }; st.g = { mode: 'draw' }; svg.setPointerCapture(ev.pointerId); paintStage(); ev.preventDefault(); return;
    }
    if (st.tool === 'poly') {
      if (st.poly.length >= 3 && Math.hypot((p[0] - st.poly[0][0]) * 1000, (p[1] - st.poly[0][1]) * H) < 14) { finishPoly(); return; }
      const now = performance.now(), lp = st.lastPt;
      if (st.poly.length >= 3 && lp && now - lp.t < 450 && Math.hypot((p[0] - lp.p[0]) * 1000, (p[1] - lp.p[1]) * H) < 12) { finishPoly(); return; }       // быстрый второй щелчок на месте: закрыть
      if (st.poly.length < 64) { st.poly.push(p); st.lastPt = { p, t: now }; }
      paintStage(); ev.preventDefault(); return;
    }
    const hEl = ev.target.closest && ev.target.closest('[data-h]'), shEl = ev.target.closest && ev.target.closest('[data-id]');
    const ob = curObj();
    if (hEl && ob) { st.g = { mode: 'handle', idx: Number(hEl.getAttribute('data-h')), orig: clone(ob.pts), obj: ob, moved: false }; svg.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    if (shEl) {
      const target = hsObj(sc, shEl.getAttribute('data-id'));
      if (target) { st.oid = target.id; st.scene = false; st.g = { mode: 'move', start: p, orig: clone(target.pts), obj: target, moved: false }; svg.setPointerCapture(ev.pointerId); paintStage(); paintSide(); ev.preventDefault(); return; }
    }
    st.oid = ''; paintStage(); paintSide();
  });
  svg.addEventListener('pointermove', ev => {
    const g = st.g, sc = cur(); if (!g || !sc) return;
    const p = ptOf(ev);
    if (g.mode === 'draw') { st.draft.pts[1] = p; paintStage(); return; }
    if (g.mode === 'move') {
      const o2 = g.obj; let dx = p[0] - g.start[0], dy = p[1] - g.start[1];
      const H = 1000 / hsAr(sc), b = hsBox({ shape: o2.shape, pts: g.orig }, 1000, H);
      dx = Math.min(1 - b.x1, Math.max(-b.x0, dx)); dy = Math.min(1 - b.y1, Math.max(-b.y0, dy));
      if (Math.abs(dx) + Math.abs(dy) > 0.001) g.moved = true;
      o2.pts = g.orig.map(q => [Math.min(1, Math.max(0, q[0] + dx)), Math.min(1, Math.max(0, q[1] + dy))]);
      paintStage(); return;
    }
    if (g.mode === 'handle') {
      const o2 = g.obj, q = clone(g.orig); g.moved = true;
      if (o2.shape === 'rect') { const [a, b] = q; const i = g.idx; if (i === 0 || i === 3) a[0] = p[0]; else b[0] = p[0]; if (i === 0 || i === 1) a[1] = p[1]; else b[1] = p[1]; o2.pts = hsFixPts('rect', [a, b]); }
      else if (o2.shape === 'circle') { q[1] = p; o2.pts = q; }
      else { q[g.idx] = p; o2.pts = q; }
      paintStage();
    }
  });
  const endDrag = ev => {
    const g = st.g; if (!g) return; st.g = null;
    try { svg.releasePointerCapture(ev.pointerId); } catch (e) { /* уже отпущен */ }
    const sc = cur(); if (!sc) return;
    if (g.mode === 'draw') {
      const d = st.draft; st.draft = null;
      const p0 = d.pts[0], p1 = d.pts[1], big = d.shape === 'rect' ? Math.abs(p1[0] - p0[0]) > 0.01 && Math.abs(p1[1] - p0[1]) > 0.01 : Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 0.01;
      if (big) { const ob = hsNewObj(sc, d.shape, d.pts); if (ob) { st.oid = ob.id; st.tool = 'sel'; st.scene = false; paintAll(); return; } }
      paintStage(); return;
    }
    if (g.moved) commit(true);
    paintStage();
  };
  svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);
  function finishPoly() {
    const sc = cur(); if (!sc) return;
    const pts = []; for (const p of st.poly) if (!pts.length || Math.hypot(p[0] - pts[pts.length - 1][0], p[1] - pts[pts.length - 1][1]) > 0.004) pts.push(p);
    st.poly = [];
    if (pts.length >= 3) { const ob = hsNewObj(sc, 'poly', pts); if (ob) { st.oid = ob.id; st.tool = 'sel'; st.scene = false; paintAll(); return; } }
    paintStage();
  }
  svg.addEventListener('dblclick', () => { if (st.tool === 'poly' && st.poly.length >= 3) finishPoly(); });
  stage.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && (st.poly.length || st.draft)) { st.poly = []; st.draft = null; st.g = null; paintStage(); ev.stopPropagation(); ev.preventDefault(); return; }
    if (ev.key === 'Enter' && st.tool === 'poly' && st.poly.length >= 3) { finishPoly(); ev.preventDefault(); return; }
    const ob = curObj(); if (!ob || st.tool !== 'sel') return;
    const step = ev.shiftKey ? 0.01 : 0.002, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
    if (!d) return;
    const sc = cur(), b = hsBox(ob, 1000, 1000 / hsAr(sc));
    const dx = Math.min(1 - b.x1, Math.max(-b.x0, d[0])), dy = Math.min(1 - b.y1, Math.max(-b.y0, d[1]));
    ob.pts = ob.pts.map(q => [Math.round((q[0] + dx) * 10000) / 10000, Math.round((q[1] + dy) * 10000) / 10000]); commit(); paintStage(); ev.preventDefault();
  });

  /* --- правая колонка --- */
  const fld = (label, ctl, hint, id) => { const f = field(label, ctl, hint); if (id) f.id = id; return f; };
  function paintSide() {
    side.replaceChildren();
    const sc = cur(); if (!sc) return;
    const list = h('div', { class: 'hs-list', id: 'hs-objs' });
    paintList(list);
    const addRow = h('div', { class: 'hs-listbar' }, h('b', t('hs.objs')),
      h('div', { class: 'grow' }), h('button', { class: 'btn sm' + (st.scene || !curObj() ? ' on' : ''), id: 'hs-sset', type: 'button', onclick: () => { st.scene = true; st.oid = ''; paintStage(); paintSide(); } }, icon('sliders', 14), t('hs.s.h')));
    side.append(addRow, list);
    const ob = curObj();
    if (ob && !st.scene) side.append(objPanel(sc, ob)); else side.append(scenePanel(sc));
  }
  function paintList(list) {
    list.replaceChildren();
    const sc = cur(); if (!sc) return;
    sc.objs.forEach(ob => list.append(h('button', { class: 'hs-row' + (ob.id === st.oid && !st.scene ? ' on' : ''), type: 'button', 'data-id': ob.id, onclick: () => { st.oid = ob.id; st.scene = false; st.tool = 'sel'; paintTools(); paintStage(); paintSide(); } },
      icon(ob.shape === 'rect' ? 'stop' : ob.shape === 'circle' ? 'dot' : 'straight', 14), h('span', { class: 'hs-rn' }, ob.name || t('hs.o.new')),
      ob.req ? h('span', { class: 'hs-tag', 'data-tip': t('hs.o.req') }, '!') : null, ob.start === 'hidden' ? icon('eye', 13) : null, ob.limit > 0 ? h('span', { class: 'hs-tag' }, '×' + ob.limit) : null)));
    if (!sc.objs.length) list.append(h('div', { class: 'hint hs-none' }, t('hs.nosel')));
  }

  /* --- настройки сцены --- */
  function condRow(get, set, id, ph) {
    const ci = h('input', { class: 'inp mono', id, type: 'text', value: get(), placeholder: ph || '', spellcheck: 'false' });
    ci.addEventListener('input', () => { set(ci.value); commit(); });
    return h('div', { class: 'cond-row' }, ci, h('button', { class: 'btn sm', id: id + 'b', type: 'button', 'data-tip': t('cb.title.expr'), onclick: () => openCondBuilder({ mode: 'expr', onDone: ex => { set(ex); ci.value = ex; commit(true); } }) }, icon('wand', 14), t('cb.make')));
  }
  function bgButton(sc) {
    const nm = sc.bg ? hsAssetName(sc.bg) : t('hs.bg.none');
    return h('button', { class: 'btn', id: 'hs-bg', type: 'button', onclick: ev => menuAt(ev.currentTarget, [
      { label: t('hs.bg.pick'), icon: 'image', onClick: () => setTimeout(() => pickAsset(ev.currentTarget, 'bg', a => { sc.bg = a.id; commit(true); paintAll(); }), 30) },
      { label: t('hs.bg.up'), icon: 'upload', onClick: () => setTimeout(() => uploadBg(sc), 30) },
      ...(sc.bg ? [{ sep: true }, { label: t('hs.bg.clear'), icon: 'x', onClick: () => { sc.bg = ''; commit(true); paintAll(); } }] : [])]) }, icon('image', 15), nm);
  }
  function uploadBg(sc) {
    pickFiles('image/*,.png,.jpg,.jpeg,.webp,.avif', false, async files => {
      const f = files[0]; if (!f) return;
      const name = 'bg ' + (slug(f.name.replace(/\.[^.]+$/, '')) || 'scene').replace(/_/g, ' ');
      let a = P.assets.find(x => x.kind === 'bg' && x.name === name);
      if (!a) a = createAsset('bg', name);
      const ok = await attachFile(a, '', f);
      if (!ok) { toast(t('hs.up.bad')); return; }
      sc.bg = a.id; commit(true); paintAll();
    });
  }
  function scenePanel(sc) {
    const nameI = h('input', { class: 'inp', id: 'hs-s-name', type: 'text', value: sc.name, placeholder: t('hs.untitled') });
    nameI.addEventListener('input', () => { sc.name = nameI.value; commit(); const o2 = sceneSel.options[sceneSel.selectedIndex]; if (o2) o2.textContent = sc.name || t('hs.untitled'); });
    const arSel = h('select', { class: 'inp', id: 'hs-s-ar' }, ...Object.keys(HS_RATIOS).map(k => h('option', { value: k, selected: sc.ar === k }, k)));
    arSel.addEventListener('change', () => { sc.ar = arSel.value; commit(true); paintStage(); });
    const endHint = h('div', { class: 'hint', id: 'hs-s-endh' }, t('hs.end.' + sc.end.mode + '.h'));
    const condBox = h('div', { id: 'hs-s-condbox' });
    const paintCond = () => { condBox.replaceChildren(); if (sc.end.mode === 'cond') condBox.append(condRow(() => sc.end.cond, v => { sc.end.cond = v; }, 'hs-s-cond', 'visited_all and love >= 3')); };
    paintCond();
    const endSeg = segmented([{ value: 'req', label: t('hs.end.req') }, { value: 'cond', label: t('hs.end.cond') }, { value: 'manual', label: t('hs.end.manual') }], sc.end.mode, v => { sc.end.mode = v; commit(true); endHint.textContent = t('hs.end.' + v + '.h'); paintCond(); });
    endSeg.id = 'hs-s-end'; [...endSeg.children].forEach((b, i) => { b.id = 'hs-s-end-' + ['req', 'cond', 'manual'][i]; });
    const desc = h('textarea', { class: 'inp', id: 'hs-s-desc', rows: '2' }); desc.value = sc.desc; desc.addEventListener('input', () => { sc.desc = desc.value; commit(); });
    return h('div', { class: 'hs-panel', id: 'hs-spanel' },
      fld(t('hs.s.name'), nameI), fld(t('hs.bg'), bgButton(sc), t('hs.bg.h')), fld(t('hs.s.ar'), arSel, t('hs.s.ar.h')),
      h('div', { class: 'field' }, h('div', { class: 'lbl' }, t('hs.s.end')), endSeg, endHint, condBox),
      h('label', { class: 'switch-row' }, (() => { const sw = switchEl(sc.keep, v => { sc.keep = v; commit(true); }); sw.id = 'hs-s-keep'; return sw; })(), h('span', t('hs.s.keep'))),
      fld(t('hs.s.desc'), desc));
  }

  /* --- настройки области --- */
  function pickBtn(id, ic, text, onClick, onClear) {
    return h('div', { class: 'hs-pick' }, h('button', { class: 'btn', id, type: 'button', onclick: ev => onClick(ev.currentTarget) }, icon(ic, 15), text),
      onClear ? h('button', { class: 'btn icon sm', id: id + '-x', type: 'button', 'data-tip': t('c.delete'), onclick: onClear }, icon('x', 14)) : null);
  }
  function objPanel(sc, ob) {
    const nameI = h('input', { class: 'inp', id: 'hs-o-name', type: 'text', value: ob.name, placeholder: t('hs.o.new') });
    nameI.addEventListener('input', () => { ob.name = nameI.value; commit(); const l = side.querySelector('#hs-objs'); if (l) paintList(l); paintStage(); });
    const visSeg = segmented([{ value: 'none', label: t('hs.vis.none') }, { value: 'hover', label: t('hs.vis.hover') }, { value: 'always', label: t('hs.vis.always') }], ob.vis, v => { ob.vis = v; commit(true); }); visSeg.id = 'hs-o-vis';
    [...visSeg.children].forEach((b, i) => { b.id = 'hs-o-vis-' + ['none', 'hover', 'always'][i]; });
    const startSeg = segmented([{ value: 'shown', label: t('hs.start.shown') }, { value: 'hidden', label: t('hs.start.hidden') }], ob.start, v => { ob.start = v; commit(true); paintStage(); const l = side.querySelector('#hs-objs'); if (l) paintList(l); }); startSeg.id = 'hs-o-start';
    [...startSeg.children].forEach((b, i) => { b.id = 'hs-o-start-' + ['shown', 'hidden'][i]; });
    const limI = h('input', { class: 'inp hs-num', id: 'hs-o-limit', type: 'number', min: '0', max: '999', value: String(ob.limit) });
    limI.addEventListener('input', () => { ob.limit = Math.min(999, Math.max(0, Math.trunc(Number(limI.value)) || 0)); commit(); const l = side.querySelector('#hs-objs'); if (l) paintList(l); });
    const imgRow = pickBtn('hs-o-img', 'image', ob.img ? hsAssetName(ob.img) : t('hs.o.img.none'), btn => menuAt(btn, [
      { label: t('hs.img.bg'), icon: 'image', onClick: () => setTimeout(() => pickAsset(btn, 'bg', a => { ob.img = a.id; commit(true); paintStage(); paintSide(); }), 30) },
      { label: t('hs.img.sp'), icon: 'user', onClick: () => setTimeout(() => pickAsset(btn, 'sprite', a => { ob.img = a.id; commit(true); paintStage(); paintSide(); }), 30) }]),
      ob.img ? () => { ob.img = ''; commit(true); paintStage(); paintSide(); } : null);
    const sndRow = pickBtn('hs-o-snd', 'volume', ob.snd ? hsAssetName(ob.snd) : t('hs.o.snd.none'), btn => pickAsset(btn, 'sfx', a => { ob.snd = a.id; commit(true); paintSide(); }), ob.snd ? () => { ob.snd = ''; commit(true); paintSide(); } : null);
    const reqSw = switchEl(ob.req, v => { ob.req = v; commit(true); const l = side.querySelector('#hs-objs'); if (l) paintList(l); paintStage(); }); reqSw.id = 'hs-o-req';
    const again = h('div', { id: 'hs-agbox' });
    const agSw = switchEl(ob.again.length > 0 || st.again === ob.id, v => { st.again = v ? ob.id : ''; if (!v) { ob.again = []; commit(true); } paintAgain(); }); agSw.id = 'hs-o-again';
    function paintAgain() { again.replaceChildren(); if (ob.again.length || st.again === ob.id) again.append(h('div', { class: 'lbl' }, t('hs.a.again')), actList(sc, ob, 'again', 'hs-acts-2')); }
    paintAgain();
    const poly = ob.shape === 'poly' ? h('div', { class: 'row-actions left' },
      h('button', { class: 'btn sm', id: 'hs-padd', type: 'button', onclick: () => { const P2 = ob.pts; let bi = 0, bl = -1; for (let i = 0; i < P2.length; i++) { const a = P2[i], b = P2[(i + 1) % P2.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > bl) { bl = l; bi = i; } } if (P2.length >= 64) return; const a = P2[bi], b = P2[(bi + 1) % P2.length]; P2.splice(bi + 1, 0, [Math.round((a[0] + b[0]) * 5000) / 10000, Math.round((a[1] + b[1]) * 5000) / 10000]); commit(true); paintStage(); } }, icon('plus', 14), t('hs.p.add')),
      h('button', { class: 'btn sm', id: 'hs-pdel', type: 'button', onclick: () => { if (ob.pts.length <= 3) return; ob.pts.pop(); commit(true); paintStage(); } }, icon('minus', 14), t('hs.p.del'))) : null;
    return h('div', { class: 'hs-panel', id: 'hs-opanel' },
      fld(t('hs.o.name'), nameI), poly,
      fld(t('hs.o.img'), imgRow, t('hs.o.img.h')),
      fld(t('hs.o.vis'), visSeg), fld(t('hs.o.snd'), sndRow),
      fld(t('hs.o.cond'), condRow(() => ob.cond, v => { ob.cond = v; }, 'hs-o-cond', t('hs.o.cond.ph')), t('hs.o.cond.h')),
      h('div', { class: 'grid2' }, fld(t('hs.o.start'), startSeg), fld(t('hs.o.limit'), limI, t('hs.o.limit.h'))),
      h('label', { class: 'switch-row' }, reqSw, h('span', t('hs.o.req')), h('span', { class: 'hint' }, t('hs.o.req.h'))),
      h('div', { class: 'lbl' }, t('hs.a.first')), actList(sc, ob, 'acts', 'hs-acts-1'),
      h('label', { class: 'switch-row' }, agSw, h('span', t('hs.o.again'))), again,
      h('div', { class: 'row-actions' },
        h('button', { class: 'btn sm', id: 'hs-o-dup', type: 'button', onclick: () => { const c = hsDupObj(sc, ob); if (c) { st.oid = c.id; paintAll(); } } }, icon('copy', 14), t('hs.dup')),
        h('div', { class: 'grow' }),
        h('button', { class: 'btn sm danger', id: 'hs-o-del', type: 'button', onclick: () => { hsRemoveObj(sc, ob); st.oid = ''; paintAll(); } }, icon('trash', 14), t('hs.o.del'))));
  }

  /* --- цепочка действий --- */
  function actList(sc, ob, key, id) {
    const box = h('div', { class: 'hs-acts', id });
    const list = ob[key];
    const repaint = () => { const nb = actList(sc, ob, key, id); box.replaceWith(nb); };
    list.forEach((a, i) => box.append(actRow(sc, ob, list, i, repaint)));
    if (!list.length) box.append(h('div', { class: 'hint' }, t('hs.a.none')));
    box.append(h('div', { class: 'row-actions left' }, h('button', { class: 'btn sm', id: id + '-add', type: 'button', disabled: list.length >= 12, onclick: ev => {
      const L = hsActLbl();
      menuAt(ev.currentTarget, HS_ACT_TYPES.map(tp => ({ label: L[tp], icon: { say: 'chat', sound: 'volume', set: 'flag', bg: 'image', img: 'image', show: 'eye', hide: 'eye', jump: 'link', call: 'link', code: 'code', end: 'stop' }[tp], onClick: () => { list.push(newAct(tp)); commit(true); repaint(); } })));
    } }, icon('plus', 14), t('hs.a.add'))));
    return box;
  }
  function newAct(tp) {
    const a = hsNewAct(tp);
    if (tp === 'set') { const v0 = P.vars.find(v => v.name); if (v0) { a.name = v0.name; a.val = v0.type === 'flag' ? 'true' : v0.type === 'choice' ? (v0.values[0] || '') : v0.type === 'number' ? '1' : 'True'; } }
    return a;
  }
  function actRow(sc, ob, list, i, repaint) {
    const a = list[i], row = h('div', { class: 'hs-arow', 'data-i': i }), L = hsActLbl();
    const tsel = h('select', { class: 'inp sm hs-at' }, ...HS_ACT_TYPES.map(x => h('option', { value: x, selected: x === a.t }, L[x])));
    tsel.addEventListener('change', () => { list[i] = newAct(tsel.value); commit(true); repaint(); });
    row.append(tsel);
    const objSel = () => { const s2 = h('select', { class: 'inp sm hs-ao' }, h('option', { value: '' }, t('hs.a.pickobj')), ...sc.objs.map(x => h('option', { value: x.id, selected: x.id === a.obj }, x.name || t('hs.o.new')))); s2.addEventListener('change', () => { a.obj = s2.value; commit(true); }); return s2; };
    const pickA = (kind, ph, cb) => h('button', { class: 'btn sm hs-ap' + (a.asset ? '' : ' need'), type: 'button', onclick: ev => pickAsset(ev.currentTarget, kind, x => { a.asset = x.id; commit(true); repaint(); }) }, icon(KIND_ICON[kind] || 'image', 14), a.asset ? hsAssetName(a.asset) : ph);
    if (a.t === 'say') {
      const who = h('select', { class: 'inp sm hs-aw' }, h('option', { value: '' }, t('hs.a.who.n')), ...P.characters.map(c => h('option', { value: c.id, selected: c.id === a.who }, c.name || c.tag)));
      who.addEventListener('change', () => { a.who = who.value; commit(true); });
      const tx = h('input', { class: 'inp sm grow hs-atx', type: 'text', value: a.text, placeholder: t('hs.a.text') }); tx.addEventListener('input', () => { a.text = tx.value; commit(); });
      row.append(who, tx);
    } else if (a.t === 'sound') row.append(pickA('sfx', t('hs.a.picksnd')));
    else if (a.t === 'bg') row.append(pickA('bg', t('hs.a.pickbg')));
    else if (a.t === 'img') { row.append(objSel(), h('button', { class: 'btn sm hs-ap' + (a.asset ? '' : ' need'), type: 'button', onclick: ev => { const btn = ev.currentTarget; menuAt(btn, [
      { label: t('hs.img.bg'), icon: 'image', onClick: () => setTimeout(() => pickAsset(btn, 'bg', x => { a.asset = x.id; commit(true); repaint(); }), 30) },
      { label: t('hs.img.sp'), icon: 'user', onClick: () => setTimeout(() => pickAsset(btn, 'sprite', x => { a.asset = x.id; commit(true); repaint(); }), 30) }]); } }, icon('image', 14), a.asset ? hsAssetName(a.asset) : t('hs.a.pickimg'))); }
    else if (a.t === 'show' || a.t === 'hide') { const s2 = objSel(); row.append(s2); }
    else if (a.t === 'jump' || a.t === 'call') {
      const r = a.file ? cbFileOf(a.file) : null;
      row.append(h('button', { class: 'btn sm hs-af' + (r ? '' : ' need'), type: 'button', onclick: ev => pickFile(ev.currentTarget, f => { a.file = f.id; commit(true); repaint(); }) }, icon('link', 14), r ? (r.file.title || t('file.untitled')) + ' · ' + r.node.title : t('hs.a.pickfile')));
    } else if (a.t === 'code') {
      const c = h('input', { class: 'inp sm mono grow hs-ac', type: 'text', value: a.code, placeholder: '$ love += 1', spellcheck: 'false' }); c.addEventListener('input', () => { a.code = c.value; commit(); }); row.append(c);
    } else if (a.t === 'set') {
      const v = varByName(a.name);
      row.append(cbSelect(P.vars.filter(x => x.name).map(x => [x.name, x.name]), a.name, val => { const nv = varByName(val); a.name = val; a.op = 'set'; a.val = nv.type === 'flag' ? 'true' : nv.type === 'choice' ? (nv.values[0] || '') : nv.type === 'number' ? '1' : 'True'; commit(true); repaint(); }, 'cb-var hs-av'));
      if (v && v.type === 'flag') row.append(segmented([{ value: 'true', label: t('flag.yes') }, { value: 'false', label: t('flag.no') }], /^(false|0|no|нет)$/i.test(a.val) ? 'false' : 'true', val => { a.val = val; commit(true); }, 'mini'));
      else if (v && v.type === 'choice') row.append(cbSelect((v.values.length ? v.values : ['']).map(x => [x, x || '—']), a.val, val => { a.val = val; commit(true); }));
      else if (v && v.type === 'number') {
        row.append(cbSelect([['set', '='], ['add', '+'], ['sub', '−']], a.op, val => { a.op = val; commit(true); }, 'cb-op'));
        const num = h('input', { class: 'inp sm cb-num', type: 'number', step: 'any', value: a.val }); num.addEventListener('input', () => { a.val = num.value; commit(); }); row.append(num);
      } else if (v) { const inp = h('input', { class: 'inp sm mono', type: 'text', value: a.val, spellcheck: 'false' }); inp.addEventListener('input', () => { a.val = inp.value; commit(); }); row.append(inp); }
      else row.append(h('span', { class: 'hint' }, t('hs.a.novar')));
    } else row.append(h('div', { class: 'grow' }));
    row.append(h('div', { class: 'grow' }),
      i > 0 ? h('button', { class: 'btn icon sm hs-aup', type: 'button', 'data-tip': t('hs.a.up'), onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; commit(true); repaint(); } }, icon('chevU', 14)) : null,
      h('button', { class: 'btn icon sm hs-adel', type: 'button', 'data-tip': t('hs.a.del'), onclick: () => { list.splice(i, 1); commit(true); repaint(); } }, icon('x', 14)));
    return row;
  }

  const m = api.m = openModal({
    cls: 'hs-m', onClose: () => { HSW = null; }, build: m => h('div', { class: 'm-wrap' }, modalHead(t('hs.title'), m), top, body)
  });
  selectScene(o.sel || (hsList()[0] || {}).id || '', o.obj);
  setTimeout(() => { const sc = cur(); if (sc) hsFitStage(wrap, stage, hsAr(sc)); }, 60);
  return m;
}
/** Проект заменён (отмена, повтор, слияние): открытые окна сцен перерисовываются по новым данным, окно проверки закрывается. */
function hsAfterReplace() {
  MODALS.filter(m => m.tag === 'hsplay').forEach(m => m.close());
  if (HSW && HSW.m && !HSW.m.closed) HSW.repaint();
}
/** Копирует строку в буфер (если браузер разрешает). */
function hsCopy(text) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).catch(() => { }); return; } } catch (e) { /* ниже запасной путь */ }
  try { const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }); ta.value = text; document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove(); } catch (e) { /* не страшно */ }
}
