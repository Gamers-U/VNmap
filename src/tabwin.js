'use strict';
/* ====== Окно с вкладками для смежных функций (1.7.65) ======
   Функции, которые делают почти одно и то же, раньше стояли в «Инструментах» отдельными кнопками (рецепты и сниппеты, например). Теперь это одно окно
   с вкладками: каждая вкладка — прежнее окно целиком (его шапка заменяется общей). Вкладка строится при первом открытии и потом не теряет состояние
   (черновик сниппета, который вы не дописали, остаётся, пока окно открыто). Старые окна по-прежнему открываются своими функциями (openRecipes(), openSnippets()). */
/** tabs: [{ id, ic?, label: () => строка, spec: () => ({ cls, build(m), onClose? }) }]; start — id вкладки; m.tabs.show(id) переключает её из самой вкладки. */
function openTabWindow({ title, tabs, start, cls, dismiss, tag }) {
  closePopover();
  const built = new Map();
  let cur = '', holder = null, bar = null;
  const show = id => {
    const tb = tabs.find(x => x.id === id) || tabs[0];
    cur = tb.id;
    if (!built.has(cur)) {
      const spec = tb.spec(), wrap = spec.build(host);
      const head = wrap.querySelector(':scope > .m-head'); if (head) head.remove();
      built.set(cur, { node: h('div', { class: 'tw-inner ' + (spec.cls || ''), 'data-tab': cur }, wrap), onClose: spec.onClose || null });
    }
    holder.replaceChildren(built.get(cur).node);
    bar.querySelectorAll('button').forEach(b => { const on = b.dataset.tab === cur; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
  };
  let host = null;
  host = openModal({
    cls: 'tw-m ' + (cls || ''), dismiss: dismiss !== false,
    onClose: () => { for (const b of built.values()) if (b.onClose) { try { b.onClose(); } catch (e) { /* вкладка уже закрыта */ } } },
    build: m => {
      host = m; m.tag = tag || null; m.tabs = { show, current: () => cur };
      bar = h('div', { class: 'seg tabs tw-tabs', role: 'tablist' }, ...tabs.map(tb => h('button', { type: 'button', role: 'tab', 'data-tab': tb.id, onclick: () => show(tb.id) }, tb.ic ? icon(tb.ic, 15) : null, tb.label())));
      holder = h('div', { class: 'tw-body' });
      show(start || tabs[0].id);
      return h('div', { class: 'm-wrap' }, modalHead(title, m), h('div', { class: 'tw-bar' }, bar), holder);
    },
  });
  return host;
}
