// Интерфейсные компоненты: иконки, листы снизу, диалоги, тосты, просмотр фото.
import { esc, haptic } from './utils.js';

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1.2"/><circle cx="3.5" cy="12" r="1.2"/><circle cx="3.5" cy="18" r="1.2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  receipt: '<path d="M6 2h12a1 1 0 0 1 1 1v19l-3-2-2.5 2L12 20l-2.5 2L7 20l-3 2V3a1 1 0 0 1 1-1z"/><path d="M8 7h8M8 11h8M8 15h5"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  down: '<path d="M12 4v13M6 11l6 6 6-6M5 21h14"/>',
  up: '<path d="M12 20V7M6 13l6-6 6 6M5 3h14"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  chevron: '<path d="M9 5l7 7-7 7"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-9 8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  cloud: '<path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z"/><path d="M12 11v6M9.5 14.5 12 17l2.5-2.5"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/>',
  theme: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  share: '<path d="M12 3v13M7 8l5-5 5 5"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/>',
  pdf: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><text x="7.6" y="17.6" font-size="6" font-weight="800" fill="currentColor" stroke="none" font-family="-apple-system,Arial">PDF</text>',
  csv: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  building: '<path d="M4 21V5l8-3v19M12 9h8v12M2 21h20M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
  storage: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  danger: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18v.5"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  backspace: '<path d="M8 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H8l-6-7z"/><path d="m11 9 6 6M17 9l-6 6"/>',
  faceid: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 9v1M15 9v1M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0"/>',
  trendUp: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
  sort: '<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>',
};

export function icon(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

// ---------- Тосты ----------
export function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  // показываем не больше одного уведомления одновременно
  document.querySelectorAll('#toasts .toast').forEach((t) => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); });
  el.innerHTML = `${kind === 'ok' ? icon('check') : kind === 'err' ? icon('danger') : ''}<span>${esc(msg)}</span>`;
  document.getElementById('toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, 2600);
}

// ---------- Листы снизу (bottom sheet) ----------
const sheetStack = [];

/**
 * Открывает лист. options: { title, body (html), full (на весь экран), onMount(el, close), headerRight, onClose }
 * Возвращает { el, close }.
 */
export function openSheet({ title = '', body = '', full = false, onMount, headerRight = '', onClose, cls = '' }) {
  const root = document.getElementById('overlays');
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `
    <div class="sheet-backdrop"></div>
    <section class="sheet ${full ? 'sheet-full' : ''} ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-grabber"></div>
      <header class="sheet-head">
        <button class="icon-btn sheet-close" aria-label="Закрыть">${icon('close')}</button>
        <h2>${esc(title)}</h2>
        <div class="sheet-head-right">${headerRight}</div>
      </header>
      <div class="sheet-body">${body}</div>
    </section>`;
  root.appendChild(wrap);
  document.body.classList.add('no-scroll');
  let closed = false;
  const close = (result) => {
    if (closed) return;
    closed = true;
    wrap.classList.remove('open');
    const i = sheetStack.indexOf(api);
    if (i >= 0) sheetStack.splice(i, 1);
    if (!sheetStack.length) document.body.classList.remove('no-scroll');
    setTimeout(() => wrap.remove(), 320);
    onClose && onClose(result);
  };
  const api = { el: wrap.querySelector('.sheet'), close };
  sheetStack.push(api);
  wrap.querySelector('.sheet-backdrop').addEventListener('click', () => close());
  wrap.querySelector('.sheet-close').addEventListener('click', () => close());
  enableSwipeDown(wrap.querySelector('.sheet'), wrap.querySelector('.sheet-head'), close);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  onMount && onMount(api.el, close);
  return api;
}

export function closeAllSheets() {
  [...sheetStack].reverse().forEach((s) => s.close());
}

function enableSwipeDown(sheet, handle, close) {
  let startY = null, dy = 0;
  const grab = sheet.querySelector('.sheet-grabber');
  const onStart = (e) => { startY = e.touches[0].clientY; dy = 0; sheet.style.transition = 'none'; };
  const onMove = (e) => {
    if (startY === null) return;
    dy = Math.max(0, e.touches[0].clientY - startY);
    sheet.style.transform = `translateY(${dy}px)`;
  };
  const onEnd = () => {
    if (startY === null) return;
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (dy > 110) close();
    startY = null;
  };
  for (const h of [handle, grab]) {
    h.addEventListener('touchstart', onStart, { passive: true });
    h.addEventListener('touchmove', onMove, { passive: true });
    h.addEventListener('touchend', onEnd);
  }
}

// ---------- Диалог подтверждения ----------
export function confirmDialog({ title, text = '', ok = 'Подтвердить', cancel = 'Отмена', danger = false, extra = '' }) {
  return new Promise((resolve) => {
    const root = document.getElementById('overlays');
    const wrap = document.createElement('div');
    wrap.className = 'dialog-wrap';
    wrap.innerHTML = `
      <div class="dialog" role="alertdialog" aria-modal="true">
        <div class="dialog-icon ${danger ? 'danger' : ''}">${icon(danger ? 'trash' : 'info')}</div>
        <h3>${esc(title)}</h3>
        ${text ? `<p>${esc(text)}</p>` : ''}
        ${extra}
        <div class="dialog-actions">
          <button class="btn btn-ghost" data-r="0">${esc(cancel)}</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-r="1">${esc(ok)}</button>
        </div>
      </div>`;
    root.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('open'));
    const done = (v) => {
      wrap.classList.remove('open');
      setTimeout(() => wrap.remove(), 250);
      resolve(v ? (wrap.querySelector('input') ? wrap.querySelector('input').value : true) : false);
    };
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (b) { haptic(); done(b.dataset.r === '1'); }
      else if (e.target === wrap) done(false);
    });
  });
}

// ---------- Просмотр фото на весь экран ----------
export function openViewer(items, startIndex = 0, { onOpenOperation } = {}) {
  // items: [{ src, caption, sub, opId }]
  let i = startIndex;
  const root = document.getElementById('overlays');
  const wrap = document.createElement('div');
  wrap.className = 'viewer';
  wrap.innerHTML = `
    <div class="viewer-top">
      <button class="icon-btn light" data-a="close" aria-label="Закрыть">${icon('close')}</button>
      <span class="viewer-count"></span>
      <button class="icon-btn light" data-a="share" aria-label="Поделиться">${icon('share')}</button>
    </div>
    <div class="viewer-stage"><img alt="Фото чека"></div>
    <button class="viewer-nav prev" data-a="prev" aria-label="Предыдущее">${icon('left')}</button>
    <button class="viewer-nav next" data-a="next" aria-label="Следующее">${icon('right')}</button>
    <div class="viewer-bottom">
      <div class="viewer-caption"></div><div class="viewer-sub"></div>
      ${onOpenOperation ? `<button class="btn btn-light btn-sm" data-a="op">Открыть операцию</button>` : ''}
    </div>`;
  root.appendChild(wrap);
  const img = wrap.querySelector('img');
  let scale = 1;
  const render = () => {
    const it = items[i];
    img.src = it.src;
    img.style.transform = '';
    scale = 1;
    wrap.querySelector('.viewer-caption').textContent = it.caption || '';
    wrap.querySelector('.viewer-sub').textContent = it.sub || '';
    wrap.querySelector('.viewer-count').textContent = items.length > 1 ? `${i + 1} из ${items.length}` : '';
    wrap.querySelector('.prev').style.display = items.length > 1 ? '' : 'none';
    wrap.querySelector('.next').style.display = items.length > 1 ? '' : 'none';
  };
  const close = () => { wrap.classList.remove('open'); setTimeout(() => wrap.remove(), 250); };
  const go = (d) => { i = (i + d + items.length) % items.length; render(); };
  wrap.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'close') close();
    if (a === 'prev') go(-1);
    if (a === 'next') go(1);
    if (a === 'op') { close(); onOpenOperation(items[i].opId); }
    if (a === 'share') {
      try {
        const blob = await (await fetch(items[i].src)).blob();
        const file = new File([blob], 'chek.jpg', { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
        else { const l = document.createElement('a'); l.href = items[i].src; l.download = 'chek.jpg'; l.click(); }
      } catch (_) { /* отмена */ }
    }
  });
  // свайпы и двойное касание для увеличения
  let sx = null, sy = null, lastTap = 0;
  const stage = wrap.querySelector('.viewer-stage');
  stage.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTap < 280) { scale = scale > 1 ? 1 : 2.4; img.style.transform = `scale(${scale})`; lastTap = 0; return; }
    lastTap = now;
    if (sx === null || scale > 1) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
    else if (dy > 120) close();
    sx = null;
  });
  render();
  requestAnimationFrame(() => wrap.classList.add('open'));
}

export function emptyState(iconName, title, text, action = '') {
  return `<div class="empty"><div class="empty-ic">${icon(iconName)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;
}

/** Уменьшает шрифт крупных сумм, чтобы они целиком помещались в карточку. */
export function fitNumbers(root = document) {
  root.querySelectorAll('.balance-value, .kpi-value, .balance-strip b, .detail-amt, .stat b').forEach((el) => {
    el.style.fontSize = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    const min = Math.max(12, size * 0.5);
    let guard = 0;
    while (el.scrollWidth > el.clientWidth + 1 && size > min && guard++ < 40) {
      size -= 1;
      el.style.fontSize = size + 'px';
    }
  });
}
