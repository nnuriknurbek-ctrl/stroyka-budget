// Главная: баланс, итоги, график, последние операции.
import { state, totals, opsInRange, currentObject, objectTotals, isAllObjects } from '../data.js';
import { openObjects, objectThumb } from './objects.js';
import { esc, money, eachDay, toISODate, fromISODate, MONTHS_SHORT , capitalize } from '../utils.js';
import { icon, emptyState } from '../ui.js';
import { fitNumbers } from '../ui.js';
import { opRow } from '../components.js';
import { barChart } from '../charts.js';
import { app } from '../app.js';

const HERO_ART = `<svg class="hero-art" viewBox="0 0 400 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1D4ED8"/><stop offset=".55" stop-color="#3B82F6"/><stop offset="1" stop-color="#93C5FD"/></linearGradient>
    <linearGradient id="bld" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CBD5E1"/><stop offset="1" stop-color="#94A3B8"/></linearGradient>
    <radialGradient id="sun" cx=".82" cy=".2" r=".35"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="400" height="230" fill="url(#sky)"/><rect width="400" height="230" fill="url(#sun)"/>
  <g fill="#fff" opacity=".18"><ellipse cx="70" cy="40" rx="46" ry="10"/><ellipse cx="300" cy="60" rx="60" ry="9"/></g>
  <g opacity=".55" fill="#BFDBFE"><rect x="0" y="150" width="60" height="80"/><rect x="330" y="140" width="70" height="90"/></g>
  <g class="crane" stroke="#F59E0B" stroke-width="2.2" fill="none">
    <path d="M318 230V40M330 230V40"/><path d="M318 50l12 12M330 62l-12 12M318 74l12 12M330 86l-12 12M318 98l12 12M330 110l-12 12M318 122l12 12M330 134l-12 12M318 146l12 12M330 158l-12 12M318 170l12 12M330 182l-12 12M318 194l12 12"/>
    <path d="M190 40h200M190 48h200M200 40l8 8M216 40l8 8M232 40l8 8M248 40l8 8M264 40l8 8M280 40l8 8M296 40l8 8M340 40l8 8M356 40l8 8M372 40l8 8"/>
    <path d="M324 40l0-18M324 22L210 40M324 22l60 18"/><path d="M232 48v58" stroke-width="1.2"/>
  </g>
  <rect x="224" y="106" width="16" height="10" fill="#F59E0B"/>
  <g>
    <rect x="70" y="96" width="150" height="134" fill="url(#bld)"/>
    <g fill="#64748B" opacity=".75">${[0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((c) => `<rect x="${80 + c * 28}" y="${104 + r * 25}" width="18" height="14" rx="1"/>`).join('')).join('')}</g>
    <g stroke="#475569" stroke-width="1.4" opacity=".6"><path d="M70 96h150M70 121h150M70 146h150M70 171h150M70 196h150"/></g>
    <rect x="160" y="70" width="60" height="26" fill="none" stroke="#E2E8F0" stroke-width="2" stroke-dasharray="4 3"/>
    <rect x="232" y="140" width="80" height="90" fill="#CBD5E1"/>
    <g fill="#64748B" opacity=".7">${[0, 1, 2].map((r) => [0, 1, 2].map((c) => `<rect x="${240 + c * 24}" y="${150 + r * 24}" width="14" height="12" rx="1"/>`).join('')).join('')}</g>
  </g>
  <rect y="222" width="400" height="8" fill="#78716C" opacity=".5"/>
</svg>`;

const HELMET = `<svg class="helmet" viewBox="0 0 120 90" aria-hidden="true">
  <defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FDE047"/><stop offset="1" stop-color="#EAB308"/></linearGradient></defs>
  <path d="M14 62C14 30 34 10 60 10s46 20 46 52z" fill="url(#hg)"/>
  <path d="M52 11h16v51H52z" fill="#CA8A04" opacity=".55"/>
  <path d="M30 26c6-8 14-12 20-13" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5" fill="none"/>
  <rect x="2" y="58" width="116" height="14" rx="7" fill="#CA8A04"/>
</svg>`;

let chartMode = 'month';

function chartData(mode) {
  if (mode === 'month') {
    const end = new Date();
    const start = new Date(); start.setDate(end.getDate() - 29);
    const days = eachDay(toISODate(start), toISODate(end));
    const map = new Map(days.map((d) => [d, { income: 0, expense: 0 }]));
    for (const o of opsInRange(days[0], days[days.length - 1])) map.get(o.date)[o.type] += o.amount;
    return { buckets: days.map((d) => ({ label: `${fromISODate(d).getDate()} ${MONTHS_SHORT[fromISODate(d).getMonth()]}`, ...map.get(d) })), every: 7, title: 'Динамика за 30 дней' };
  }
  const now = new Date();
  const buckets = [];
  for (let i = 5; i >= 0; i--) {
    const s = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const e = new Date(s.getFullYear(), s.getMonth() + 1, 0);
    const t = totals(opsInRange(toISODate(s), toISODate(e)));
    buckets.push({ label: capitalize(MONTHS_SHORT[s.getMonth()]), income: t.income, expense: t.expense });
  }
  return { buckets, every: 1, title: 'Динамика за 6 месяцев' };
}

export function renderHome(root) {
  const t = totals();
  const obj = currentObject();
  const many = state.objects.length > 1;
  const recent = state.operations.slice(0, 6);
  const cd = chartData(chartMode);
  const lastBackup = state.settings.lastBackupAt || 0;
  const needBackup = state.operations.length >= 3 && Date.now() - lastBackup > 7 * 864e5;
  const monthStart = toISODate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const mt = totals(opsInRange(monthStart, '9999-12-31'));

  root.innerHTML = `
  <section class="hero">
    ${HERO_ART}
    <div class="hero-shade"></div>
    <button class="icon-btn glass hero-gear" data-go="more" aria-label="Настройки">${icon('more')}</button>
    <div class="hero-brand">
      ${HELMET}
      <div><h1>Стройка<br>Бюджет</h1><button class="obj-switch" data-objects>${icon('building')}<span>${esc(obj.name)}</span>${icon('chevron', 'chev-down')}</button></div>
    </div>
    <div class="balance-card">
      <div class="balance-label">${isAllObjects() ? 'Общий баланс всех объектов' : 'Баланс объекта'}</div>
      <div class="balance-value ${t.balance < 0 ? 'neg' : ''}" data-count="${t.balance}">${esc(money(t.balance))}</div>
      <div class="balance-foot">
        <span>В этом месяце: <b class="pos">+${esc(money(mt.income))}</b> · <b class="neg">−${esc(money(mt.expense))}</b></span>
        <span class="trend ${t.balance < 0 ? 'down' : ''}">${icon('trendUp')}</span>
      </div>
    </div>
  </section>

  <div class="page-pad home-body">
    <div class="kpi-row">
      <button class="kpi kpi-in" data-hist="income">
        <span class="kpi-ic">${icon('down')}</span>
        <span class="kpi-label">Поступления</span>
        <span class="kpi-value">${esc(money(t.income))}</span>
      </button>
      <button class="kpi kpi-out" data-hist="expense">
        <span class="kpi-ic">${icon('up')}</span>
        <span class="kpi-label">Расходы</span>
        <span class="kpi-value">${esc(money(t.expense))}</span>
      </button>
    </div>

    <section class="card chart-card">
      <div class="card-head">
        <h3>${esc(cd.title)}</h3>
        <div class="mini-seg" data-chart>
          <button class="${chartMode === 'month' ? 'active' : ''}" data-v="month">30 дн</button>
          <button class="${chartMode === 'half' ? 'active' : ''}" data-v="half">6 мес</button>
        </div>
      </div>
      ${barChart(cd.buckets, { showEvery: cd.every })}
      <div class="legend"><span><i class="dot in"></i>Поступления</span><span><i class="dot out"></i>Расходы</span></div>
    </section>

    <button class="btn btn-yellow btn-block btn-lg add-op" data-add>${icon('plus')} Добавить операцию</button>

    ${needBackup ? `<button class="banner" data-go="more" data-backup>
      <span class="banner-ic">${icon('cloud')}</span>
      <span><b>Сделайте резервную копию</b><small>${lastBackup ? 'Последняя копия: ' + new Date(lastBackup).toLocaleDateString('ru-RU') : 'Копий ещё не было'}. Данные хранятся только на этом iPhone.</small></span>
      ${icon('chevron')}
    </button>` : ''}

    ${isAllObjects() ? `<section class="section">
      <div class="section-head"><h3>По объектам</h3></div>
      <div class="menu-list card">${state.objects.map((o) => { const ot = objectTotals(o.id); return `
        <button class="menu-item obj-row" data-obj="${esc(o.id)}">${objectThumb(o, 'sm')}
          <span><b>${esc(o.name)}</b><small><span class="pos">+${esc(money(ot.income))}</span> · <span class="neg">−${esc(money(ot.expense))}</span></small></span>
          <em class="${ot.balance < 0 ? 'neg' : ''}">${esc(money(ot.balance))}</em></button>`; }).join('')}</div>
    </section>` : ''}

    <section class="section">
      <div class="section-head"><h3>Последние операции</h3>${recent.length ? `<button class="link" data-go="history">Все</button>` : ''}</div>
      ${recent.length
        ? `<div class="list card">${recent.map((o) => opRow(o, { showDate: true })).join('')}</div>`
        : emptyState('wallet', 'Пока нет операций', 'Добавьте первое поступление или расход — баланс посчитается автоматически.')}
    </section>
  </div>`;

  root.querySelector('[data-add]').addEventListener('click', () => app.addOperation());
  root.querySelector('[data-objects]').addEventListener('click', openObjects);
  root.querySelectorAll('[data-obj]').forEach((b) => b.addEventListener('click', async () => {
    const { switchObject } = await import('../data.js');
    await switchObject(b.dataset.obj);
    app.refresh();
  }));
  root.querySelectorAll('[data-hist]').forEach((b) => b.addEventListener('click', () => app.go('history', { type: b.dataset.hist })));
  root.querySelector('[data-chart]').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    chartMode = b.dataset.v;
    renderHome(root);
  });
  fitNumbers(root);
  animateCount(root.querySelector('[data-count]'), t.balance);
}

function animateCount(el, target) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || !target) return;
  const dur = 700, t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = money(Math.round((target * e) / 100) * 100);
    if (p < 1) requestAnimationFrame(step); else el.textContent = money(target);
  };
  requestAnimationFrame(step);
}

