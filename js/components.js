// Повторяющиеся элементы разметки.
import { esc, money, humanDate, timeOf } from './utils.js';
import { categoryById, opTitle, opSubtitle, isAllObjects, objectById } from './data.js';
import { icon } from './ui.js';

export function catBadge(cat, size = '') {
  return `<span class="cat-badge ${size}" style="--c:${esc(cat.color)}">${esc(cat.icon || '📦')}</span>`;
}

export function opIcon(o) {
  if (o.type === 'income') return `<span class="op-ic in">${icon('down')}</span>`;
  return catBadge(categoryById(o.categoryId));
}

export function opRow(o, { showDate = false, thumbs = {} } = {}) {
  const amt = o.type === 'income' ? `+${money(o.amount)}` : `−${money(o.amount)}`;
  const t = thumbs[o.id];
  let meta = showDate ? humanDate(o.date) : timeOf(o.createdAt);
  if (isAllObjects()) meta = (objectById(o.objectId)?.name || '') + ' · ' + meta;
  return `<button class="op-row" data-op="${esc(o.id)}">
    ${opIcon(o)}
    <span class="op-main">
      <span class="op-title">${esc(opTitle(o))}</span>
      <span class="op-sub">${esc(opSubtitle(o))}</span>
      <span class="op-meta">${esc(meta)}${o.photoIds && o.photoIds.length ? ` · ${icon('receipt', 'ic-xs')} ${o.photoIds.length}` : ''}</span>
    </span>
    <span class="op-right">
      <span class="op-amt ${o.type === 'income' ? 'pos' : 'neg'}">${esc(amt)}</span>
      ${t ? `<img class="op-thumb" src="${t}" alt="" loading="lazy">` : ''}
    </span>
  </button>`;
}

export function pageHeader(title, { back = false, right = '', iconLeft = '' } = {}) {
  return `<header class="page-head">
    <div class="page-head-left">${back ? `<button class="icon-btn" data-nav="back" aria-label="Назад">${icon('back')}</button>` : iconLeft}</div>
    <h1>${esc(title)}</h1>
    <div class="page-head-right">${right}</div>
  </header>`;
}

export function segmented(name, items, active) {
  return `<div class="segmented" data-seg="${esc(name)}" style="--n:${items.length};--i:${Math.max(0, items.findIndex((x) => x[0] === active))}">
    <span class="seg-thumb"></span>
    ${items.map(([v, l]) => `<button class="${v === active ? 'active' : ''}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}
  </div>`;
}
