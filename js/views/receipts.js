// Раздел «Чеки»: все фотографии чеков и документов, связанные с операциями.
import { state, opTitle, categoryById } from '../data.js';
import { esc, money, fullDate, shortDate, photoURL } from '../utils.js';
import { icon, emptyState, openViewer } from '../ui.js';
import { pageHeader, segmented } from '../components.js';
import { openOperationDetail } from './operation.js';
import { plural } from './history.js';
import * as db from '../db.js';

const rcState = { q: '', type: 'all' };

export async function renderReceipts(root) {
  root.innerHTML = `
    ${pageHeader('Чеки')}
    <div class="page-pad">
      <label class="search">${icon('search')}<input type="search" placeholder="Поиск по названию, сумме, дате" value="${esc(rcState.q)}" enterkeyhint="search"></label>
      ${segmented('rtype', [['all', 'Все'], ['expense', 'Чеки расходов'], ['income', 'Документы']], rcState.type)}
      <div class="rc-count muted"></div>
      <div class="rc-grid"><div class="skeleton-grid">${'<div class="sk"></div>'.repeat(6)}</div></div>
    </div>`;
  const photos = await db.getAll('photos');
  const opsById = new Map(state.operations.map((o) => [o.id, o]));
  const items = photos
    .map((p) => ({ p, o: opsById.get(p.opId) }))
    .filter((x) => x.o)
    .sort((a, b) => b.o.date.localeCompare(a.o.date) || b.p.createdAt - a.p.createdAt);

  const input = root.querySelector('.search input');
  const draw = () => {
    const q = rcState.q.trim().toLowerCase().replace(/ё/g, 'е');
    const qd = q.replace(/[\s,.]/g, '');
    const list = items.filter(({ o }) => {
      if (rcState.type !== 'all' && o.type !== rcState.type) return false;
      if (!q) return true;
      const hay = [opTitle(o), o.party, o.purpose, o.comment, o.method, o.type === 'expense' ? categoryById(o.categoryId).name : 'поступление', shortDate(o.date), fullDate(o.date)]
        .join(' ').toLowerCase().replace(/ё/g, 'е');
      return hay.includes(q) || (/^\d+$/.test(qd) && String(Math.round(o.amount / 100)).includes(qd));
    });
    root.querySelector('.rc-count').textContent = items.length ? `${list.length} ${plural(list.length, 'фото', 'фото', 'фото')}` : '';
    const grid = root.querySelector('.rc-grid');
    if (!list.length) {
      grid.innerHTML = items.length
        ? emptyState('search', 'Ничего не найдено', 'Попробуйте другой запрос.')
        : emptyState('receipt', 'Чеков пока нет', 'Прикрепляйте фото чеков и квитанций при добавлении операций — они появятся здесь.');
      return;
    }
    grid.innerHTML = list.map(({ p, o }, i) => `
      <button class="rc-card" data-i="${i}">
        <span class="rc-img"><img src="${photoURL(p)}" alt="" loading="lazy"><span class="rc-tag ${o.type === 'income' ? 'in' : 'out'}">${o.type === 'income' ? 'Документ' : esc(categoryById(o.categoryId).icon)}</span></span>
        <span class="rc-info">
          <span class="rc-title">${esc(opTitle(o))}</span>
          <span class="rc-amt ${o.type === 'income' ? 'pos' : 'neg'}">${o.type === 'income' ? '+' : '−'}${esc(money(o.amount))}</span>
          <span class="rc-date">${esc(shortDate(o.date))}</span>
        </span>
      </button>`).join('');
    grid.onclick = (e) => {
      const card = e.target.closest('[data-i]');
      if (!card) return;
      openViewer(list.map(({ p, o }) => ({
        src: photoURL(p, 'data'), opId: o.id,
        caption: opTitle(o),
        sub: `${fullDate(o.date)} · ${o.type === 'income' ? '+' : '−'}${money(o.amount)}`,
      })), Number(card.dataset.i), { onOpenOperation: (id) => openOperationDetail(id) });
    };
  };
  input.addEventListener('input', () => { rcState.q = input.value; draw(); });
  root.querySelector('[data-seg="rtype"]').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    rcState.type = b.dataset.v;
    const seg = root.querySelector('[data-seg="rtype"]');
    seg.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    seg.style.setProperty('--i', ['all', 'expense', 'income'].indexOf(b.dataset.v));
    draw();
  });
  draw();
}
