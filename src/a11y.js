'use strict';
/* ====== Названия для читалок с экрана (1.7.77) ======
   Подсказки у кнопок лежат в «data-tip» и показываются мышью, а программа для чтения с экрана их не видит: кнопка со значком
   остаётся «кнопкой» без названия. Здесь одно место, где это исправляется для всей программы сразу:
   • у кнопки без текста название берётся из её подсказки;
   • у переключателя и поля без подписи — из текста строки, в которой они стоят;
   • то, что появляется на экране позже (окна, панель), подхватывается само, пачкой раз в десятую долю секунды.
   Названия не придумываются: если подходящего текста рядом нет, элемент остаётся как был. */

const A11Y = { q: new Set(), timer: 0, started: false };
const A11Y_CAND = 'button, [role=button], select, input, textarea';
const A11Y_FIELD = 'input:not([type=hidden]):not([type=file]):not([type=submit]):not([type=button]), textarea, select';

/** Текст строки, в которой стоит элемент: первый брат (или брат родителя) с буквами, внутри которого нет своих кнопок и полей. */
function a11yRowName(el) {
  let p = el;
  for (let up = 0; up < 3 && p.parentElement; up++) {
    p = p.parentElement;
    if (p.classList && (p.classList.contains('modal') || p.classList.contains('backdrop') || p === document.body)) break;
    for (const c of p.children) {
      if (c === el || c.contains(el) || c.matches(A11Y_CAND) || c.querySelector(A11Y_CAND)) continue;
      const tx = (c.textContent || '').replace(/\s+/g, ' ').trim();
      if (tx && /[\p{L}\p{N}]/u.test(tx)) return tx.length > 70 ? tx.slice(0, 67) + '…' : tx;
    }
  }
  return '';
}
function a11yHasName(el) {
  if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title')) return true;
  if (el.closest('label')) return true;
  if (el.id && el.ownerDocument.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(el.id) : el.id) + '"]')) return true;
  return false;
}
function a11yFixOne(el) {
  if (!el.isConnected) return;
  const tag = el.tagName;
  const tip = el.getAttribute('data-tip');
  if (tag === 'BUTTON' || el.getAttribute('role') === 'button') {
    if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return;
    const hasText = (el.textContent || '').trim().length > 0;
    if (tip && !hasText) { el.setAttribute('aria-label', tip); el.setAttribute('data-a11y', '1'); return; }
    if (!hasText && el.classList.contains('switch') && !el.closest('label') && !el.getAttribute('title')) {
      const nm = a11yRowName(el); if (nm) el.setAttribute('aria-label', nm);
    }
    return;
  }
  if (!el.matches(A11Y_FIELD)) return;
  if (a11yHasName(el)) return;
  const type = (el.getAttribute('type') || '').toLowerCase();
  if (el.getAttribute('placeholder') && type !== 'checkbox' && type !== 'radio') return;      // для текстовых полей запасное название — подсказка внутри поля
  const nm = tip || a11yRowName(el);
  if (nm) el.setAttribute('aria-label', nm);
}
/** Проходит по элементу и всему, что внутри. */
function a11yFix(root) {
  if (!root || root.nodeType !== 1) return 0;
  let n = 0;
  if (root.matches(A11Y_CAND)) { a11yFixOne(root); n++; }
  for (const el of root.querySelectorAll(A11Y_CAND)) { a11yFixOne(el); n++; }
  return n;
}
function a11yFlush() {
  A11Y.timer = 0;
  const list = [...A11Y.q]; A11Y.q.clear();
  for (const el of list) { try { a11yFix(el); } catch (e) { /* названия не должны ломать работу */ } }
}
function a11yQueue(el) {
  A11Y.q.add(el);
  if (!A11Y.timer) A11Y.timer = setTimeout(a11yFlush, 100);
}
function a11yStart() {
  if (A11Y.started || typeof MutationObserver === 'undefined' || !document.body) return;
  A11Y.started = true;
  const mo = new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'attributes') {                                                         // подсказка изменилась: название за ней
        const el = m.target;
        if (el.nodeType === 1 && el.getAttribute('data-a11y') === '1') { const tip = el.getAttribute('data-tip'); if (tip) el.setAttribute('aria-label', tip); else { el.removeAttribute('aria-label'); el.removeAttribute('data-a11y'); } }
        continue;
      }
      for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches(A11Y_CAND) || n.querySelector(A11Y_CAND))) a11yQueue(n);
    }
  });
  mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-tip'] });
  a11yQueue(document.body);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', a11yStart); else a11yStart();
