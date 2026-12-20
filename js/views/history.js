// История операций: поиск, фильтры, группировка по датам.
import { state, totals, categoryById } from '../data.js';
import { esc, money, fullDate, humanDate, periodRange, shortDate, photoURL } from '../utils.js';
import { icon, openSheet, emptyState } from '../ui.js';
import { opRow, pageHeader, segmented, catBadge } from '../components.js';
import { app } from '../app.js';
import * as db from '../db.js';

export const historyState = { q: '', type: 'all', from: '', to: '', categoryId: '' };
let visible = 60;

function normalize(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е'); }

export function filterOps(f = historyState) {
  const q = normalize(f.q.trim());
  const qDigits = q.replace(/[\s,.]/g, '');
  const isNum = /^\d+$/.test(qDigits);
  return state.operations.filter((o) => {
    if (f.type !== 'all' && o.type !== f.type) return false;
    if (f.from && o.date < f.from) return false;
    if (f.to && o.date > f.to) return false;
    if (f.categoryId && o.categoryId !== f.categoryId) return false;
    if (!q) return true;
    const hay = normalize([o.party, o.purpose, o.comment, o.method, o.type === 'expense' ? categoryById(o.categoryId).name : 'поступление'].join(' '));
    if (hay.includes(q)) return true;
    if (isNum) {
      const whole = String(Math.round(o.amount / 100));
      const exact = (o.amount / 100).toString();
      if (whole.includes(qDigits) || exact.replace('.', '').includes(qDigits)) return true;
    }
    return false;
  });
}

function activeFilterCount() {
  return (historyState.from || historyState.to ? 1 : 0) + (historyState.categoryId ? 1 : 0);
}

export function renderHistory(root, params = {}) {
  if (params.type) historyState.type = params.type;
  if (params.reset) Object.assign(historyState, { q: '', from: '', to: '', categoryId: '' });
  visible = 60;
  root.innerHTML = `
    ${pageHeader('История операций', { right: `<button class="icon-btn accent" data-add aria-label="Добавить">${icon('plus')}</button>` })}
    <div class="page-pad">
      <div class="search-row">
        <label class="search">${icon('search')}<input type="search" placeholder="Имя, сумма или описание" value="${esc(historyState.q)}" enterkeyhint="search"></label>
        <button class="icon-btn filter-btn ${activeFilterCount() ? 'on' : ''}" data-filter aria-label="Фильтры">${icon('filter')}${activeFilterCount() ? `<i class="badge">${activeFilterCount()}</i>` : ''}</button>
      </div>
      ${segmented('htype', [['all', 'Все'], ['income', 'Поступления'], ['expense', 'Расходы']], historyState.type)}
      <div class="filter-chips"></div>
      <div class="hist-summary"></div>
      <div class="hist-list"></div>
    </div>`;
  const input = root.querySelector('.search input');
  input.addEventListener('input', () => { historyState.q = input.value; visible = 60; renderList(root); });
  root.querySelector('[data-add]').addEventListener('click', () => app.addOperation(historyState.type === 'income' ? 'income' : 'expense'));
  root.querySelector('[data-seg="htype"]').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    historyState.type = b.dataset.v;
    const seg = root.querySelector('[data-seg="htype"]');
    seg.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    seg.style.setProperty('--i', ['all', 'income', 'expense'].indexOf(b.dataset.v));
    visible = 60;
    renderList(root);
  });
  root.querySelector('[data-filter]').addEventListener('click', () => openFilters(root));
  renderList(root);
}

async function renderList(root) {
  const ops = filterOps();
  const t = totals(ops);
  const chips = [];
  if (historyState.from || historyState.to) chips.push(['date', `${historyState.from ? shortDate(historyState.from) : '…'} — ${historyState.to ? shortDate(historyState.to) : '…'}`]);
  if (historyState.categoryId) { const c = categoryById(historyState.categoryId); chips.push(['cat', `${c.icon} ${c.name}`]); }
  root.querySelector('.filter-chips').innerHTML = chips.map(([k, l]) => `<button class="fchip" data-clear="${k}">${esc(l)} ${icon('close', 'ic-xs')}</button>`).join('');
  root.querySelectorAll('[data-clear]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.clear === 'date') { historyState.from = ''; historyState.to = ''; } else historyState.categoryId = '';
    renderHistory(root);
  }));

  root.querySelector('.hist-summary').innerHTML = ops.length ? `
    <div class="sum-pill"><span>${ops.length} ${plural(ops.length, 'операция', 'операции', 'операций')}</span>
    ${t.income ? `<b class="pos">+${esc(money(t.income))}</b>` : ''}${t.expense ? `<b class="neg">−${esc(money(t.expense))}</b>` : ''}</div>` : '';

  const list = root.querySelector('.hist-list');
  if (!ops.length) {
    const filtered = historyState.q || activeFilterCount() || historyState.type !== 'all';
    list.innerHTML = filtered
      ? emptyState('search', 'Ничего не найдено', 'Попробуйте изменить запрос или сбросить фильтры.')
      : emptyState('list', 'История пуста', 'Здесь появятся все поступления и расходы.');
    return;
  }
  // миниатюры первых фото
  const shown = ops.slice(0, visible);
  const thumbs = {};
  await Promise.all(shown.filter((o) => o.photoIds && o.photoIds.length).map(async (o) => {
    const p = await db.get('photos', o.photoIds[0]);
    if (p) thumbs[o.id] = photoURL(p);
  }));
  const groups = new Map();
  for (const o of shown) { if (!groups.has(o.date)) groups.set(o.date, []); groups.get(o.date).push(o); }
  let html = '';
  for (const [date, items] of groups) {
    const dt = totals(items);
    html += `<div class="day-group">
      <div class="day-head"><span>${esc(humanDate(date) === 'Сегодня' || humanDate(date) === 'Вчера' ? humanDate(date) + ', ' + fullDate(date) : fullDate(date))}</span>
      <span class="day-total ${dt.balance < 0 ? 'neg' : 'pos'}">${dt.balance > 0 ? '+' : ''}${esc(money(dt.balance))}</span></div>
      <div class="list card">${items.map((o) => opRow(o, { thumbs })).join('')}</div>
    </div>`;
  }
  if (ops.length > visible) html += `<button class="btn btn-light btn-block" data-more>Показать ещё (${ops.length - visible})</button>`;
  list.innerHTML = html;
  list.querySelector('[data-more]')?.addEventListener('click', () => { visible += 100; renderList(root); });
}

function openFilters(root) {
  const f = { ...historyState };
  const presets = [['day', 'Сегодня'], ['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год']];
  const sheet = openSheet({
    title: 'Фильтры',
    body: `<div class="filters">
      <div class="field"><span class="field-label">Период</span>
        <div class="chips">${presets.map(([k, l]) => `<button type="button" class="chip-btn" data-preset="${k}">${l}</button>`).join('')}</div>
        <div class="date-pair">
          <label class="input-wrap"><span class="mini">с</span><input type="date" name="from" value="${esc(f.from)}"></label>
          <label class="input-wrap"><span class="mini">по</span><input type="date" name="to" value="${esc(f.to)}"></label>
        </div>
      </div>
      <div class="field"><span class="field-label">Категория расходов</span>
        <div class="cat-list">
          <label class="cat-line"><input type="radio" name="cat" value="" ${!f.categoryId ? 'checked' : ''}><span class="cat-badge sm" style="--c:#94A3B8">✳️</span><span>Все категории</span>${icon('check', 'tick')}</label>
          ${state.categories.map((c) => `<label class="cat-line"><input type="radio" name="cat" value="${esc(c.id)}" ${f.categoryId === c.id ? 'checked' : ''}>${catBadge(c, 'sm')}<span>${esc(c.name)}</span>${icon('check', 'tick')}</label>`).join('')}
        </div>
      </div>
      <div class="sheet-actions">
        <button class="btn btn-light" data-reset>Сбросить</button>
        <button class="btn btn-primary" data-apply>Применить</button>
      </div>
    </div>`,
  });
  const el = sheet.el;
  el.addEventListener('click', (e) => {
    const p = e.target.closest('[data-preset]');
    if (p) {
      const r = periodRange(p.dataset.preset, 0);
      el.querySelector('[name="from"]').value = r.start;
      el.querySelector('[name="to"]').value = r.end;
    }
    if (e.target.closest('[data-reset]')) {
      Object.assign(historyState, { from: '', to: '', categoryId: '' });
      sheet.close(); renderHistory(root);
    }
    if (e.target.closest('[data-apply]')) {
      let from = el.querySelector('[name="from"]').value;
      let to = el.querySelector('[name="to"]').value;
      if (from && to && from > to) [from, to] = [to, from];
      historyState.from = from; historyState.to = to;
      historyState.categoryId = el.querySelector('[name="cat"]:checked')?.value || '';
      if (historyState.categoryId && historyState.type === 'income') historyState.type = 'expense';
      sheet.close(); renderHistory(root);
    }
  });
}

export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
