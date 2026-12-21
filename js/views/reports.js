// Отчёты за день / неделю / месяц / год / всё время с диаграммами и экспортом.
import { state, totals, opsInRange, byCategory, categoryById, opTitle, opSubtitle, currentObject, isAllObjects, objectById } from '../data.js';
import { esc, money, periodRange, eachDay, fromISODate, MONTHS_SHORT, WEEKDAYS_SHORT, capitalize, saveFile, shortDate, fileStamp, getCurrency, formatNumber } from '../utils.js';
import { icon, openSheet, toast, emptyState } from '../ui.js';
import { fitNumbers } from '../ui.js';
import { pageHeader, segmented, opRow, catBadge } from '../components.js';
import { barChart, donutChart } from '../charts.js';
import { buildReportPDF, buildCSV } from '../pdf.js';
import { plural } from './history.js';

const rs = { kind: 'month', offset: 0 };

function currentReport() {
  const range = periodRange(rs.kind, rs.offset);
  const ops = opsInRange(range.start, range.end);
  return { range, ops, t: totals(ops), cats: byCategory(ops) };
}

function buckets(range, ops) {
  if (rs.kind === 'week' || rs.kind === 'month') {
    const days = eachDay(range.start, range.end);
    const map = new Map(days.map((d) => [d, { income: 0, expense: 0 }]));
    for (const o of ops) map.get(o.date) && (map.get(o.date)[o.type] += o.amount);
    return {
      list: days.map((d) => {
        const dt = fromISODate(d);
        return { label: rs.kind === 'week' ? capitalize(WEEKDAYS_SHORT[dt.getDay()]) : String(dt.getDate()), ...map.get(d) };
      }),
      every: rs.kind === 'week' ? 1 : 5,
    };
  }
  if (rs.kind === 'year') {
    const y = Number(range.start.slice(0, 4));
    const list = MONTHS_SHORT.map((m) => ({ label: capitalize(m), income: 0, expense: 0 }));
    for (const o of ops) if (Number(o.date.slice(0, 4)) === y) list[Number(o.date.slice(5, 7)) - 1][o.type] += o.amount;
    return { list, every: 2 };
  }
  if (rs.kind === 'all') {
    if (!ops.length) return null;
    const dates = ops.map((o) => o.date).sort();
    const first = fromISODate(dates[0]);
    const last = fromISODate(dates[dates.length - 1]);
    const months = (last.getFullYear() - first.getFullYear()) * 12 + last.getMonth() - first.getMonth() + 1;
    if (months <= 1) return null;
    const list = [];
    for (let i = 0; i < months; i++) {
      const d = new Date(first.getFullYear(), first.getMonth() + i, 1);
      list.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: capitalize(MONTHS_SHORT[d.getMonth()]), income: 0, expense: 0 });
    }
    const idx = new Map(list.map((b, i) => [b.key, i]));
    for (const o of ops) list[idx.get(o.date.slice(0, 7))][o.type] += o.amount;
    return { list: list.slice(-24), every: Math.max(1, Math.ceil(Math.min(24, list.length) / 8)) };
  }
  return null;
}

export function renderReports(root) {
  const { range, ops, t, cats } = currentReport();
  const b = buckets(range, ops);
  const totalExp = cats.reduce((s, x) => s + x.value, 0);
  const segs = cats.map((c) => ({ value: c.value, color: c.cat.color, label: `${c.cat.name}: ${money(c.value)}` }));
  const avgDays = rs.kind === 'all' ? 0 : eachDay(range.start, range.end).length;

  root.innerHTML = `
    ${pageHeader('Отчёты', { right: `<button class="icon-btn" data-export aria-label="Экспорт">${icon('share')}</button>` })}
    <div class="page-pad">
      ${segmented('kind', [['day', 'День'], ['week', 'Неделя'], ['month', 'Месяц'], ['year', 'Год'], ['all', 'Всё']], rs.kind)}
      ${rs.kind !== 'all' ? `<div class="period-nav">
        <button class="icon-btn round" data-shift="-1" aria-label="Назад">${icon('left')}</button>
        <h2>${esc(range.label)}<small class="period-obj">${esc(currentObject().name)}</small></h2>
        <button class="icon-btn round" data-shift="1" aria-label="Вперёд" ${rs.offset >= 0 ? 'disabled' : ''}>${icon('right')}</button>
      </div>` : `<div class="period-nav"><h2>За всё время</h2></div>`}

      <div class="kpi-row compact">
        <div class="kpi kpi-in"><span class="kpi-ic">${icon('down')}</span><span class="kpi-label">Поступления</span><span class="kpi-value">${esc(money(t.income))}</span></div>
        <div class="kpi kpi-out"><span class="kpi-ic">${icon('up')}</span><span class="kpi-label">Расходы</span><span class="kpi-value">${esc(money(t.expense))}</span></div>
      </div>
      <div class="balance-strip ${t.balance < 0 ? 'neg' : ''}">
        <span class="bs-ic">${icon('wallet')}</span>
        <span><small>Остаток за период</small><b>${esc(money(t.balance))}</b></span>
        <span class="bs-count">${ops.length} ${plural(ops.length, 'операция', 'операции', 'операций')}</span>
      </div>

      ${b ? `<section class="card chart-card">
        <div class="card-head"><h3>Доходы и расходы</h3></div>
        ${barChart(b.list, { showEvery: b.every })}
        <div class="legend"><span><i class="dot in"></i>Поступления</span><span><i class="dot out"></i>Расходы</span></div>
      </section>` : ''}

      <section class="card">
        <div class="card-head"><h3>Расходы по категориям</h3></div>
        ${cats.length ? `<div class="donut-row">
          ${donutChart(segs, { size: 150, thickness: 24, center: money(totalExp), sub: 'расходы' })}
          <ul class="donut-legend">${cats.slice(0, 5).map((c) => `<li><i style="background:${esc(c.cat.color)}"></i><span>${esc(c.cat.name)}</span><b>${Math.round((c.value / totalExp) * 100)}%</b></li>`).join('')}
          ${cats.length > 5 ? `<li class="muted"><i style="background:#CBD5E1"></i><span>Ещё ${cats.length - 5}</span><b>${Math.round((cats.slice(5).reduce((s, x) => s + x.value, 0) / totalExp) * 100)}%</b></li>` : ''}</ul>
        </div>
        <div class="cat-bars">${cats.map((c) => `
          <div class="cat-bar">
            ${catBadge(c.cat, 'sm')}
            <div class="cb-main"><div class="cb-top"><span>${esc(c.cat.name)}</span><b>${esc(money(c.value))}</b></div>
            <div class="cb-track"><i style="width:${((c.value / cats[0].value) * 100).toFixed(1)}%;background:${esc(c.cat.color)}"></i></div></div>
          </div>`).join('')}</div>` : `<p class="muted center pad">Расходов за этот период нет</p>`}
      </section>

      ${avgDays > 1 && t.expense ? `<div class="stat-grid">
        <div class="stat"><small>Средний расход в день</small><b>${esc(money(Math.round(t.expense / avgDays)))}</b></div>
        <div class="stat"><small>Крупнейший расход</small><b>${esc(money(Math.max(...ops.filter((o) => o.type === 'expense').map((o) => o.amount))))}</b></div>
      </div>` : ''}

      <div class="export-row">
        <button class="btn btn-light" data-pdf>${icon('pdf')} Экспорт в PDF</button>
        <button class="btn btn-light" data-csv>${icon('csv')} Экспорт в CSV</button>
      </div>

      <section class="section">
        <div class="section-head"><h3>Операции за период</h3></div>
        ${ops.length ? `<div class="list card">${ops.slice(0, 100).map((o) => opRow(o, { showDate: true })).join('')}</div>${ops.length > 100 ? `<p class="muted center">Показаны первые 100 из ${ops.length}. Полный список — в PDF/CSV.</p>` : ''}`
          : emptyState('chart', 'Нет операций', 'За выбранный период операций нет.')}
      </section>
    </div>`;

  root.querySelector('[data-seg="kind"]').addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    rs.kind = btn.dataset.v; rs.offset = 0;
    renderReports(root);
  });
  root.querySelectorAll('[data-shift]').forEach((btn) => btn.addEventListener('click', () => {
    rs.offset = Math.min(0, rs.offset + Number(btn.dataset.shift));
    renderReports(root);
  }));
  fitNumbers(root);
  root.querySelector('[data-pdf]').addEventListener('click', exportPDF);
  root.querySelector('[data-csv]').addEventListener('click', exportCSV);
  root.querySelector('[data-export]').addEventListener('click', () => {
    const s = openSheet({
      title: 'Экспорт отчёта',
      body: `<p class="muted">${esc(range.label)} · ${ops.length} ${plural(ops.length, 'операция', 'операции', 'операций')}</p>
        <div class="menu-list card">
          <button class="menu-item" data-x="pdf"><span class="mi-ic red">${icon('pdf')}</span><span><b>PDF-отчёт</b><small>Итоги, диаграмма и все операции</small></span>${icon('chevron')}</button>
          <button class="menu-item" data-x="csv"><span class="mi-ic green">${icon('csv')}</span><span><b>Таблица CSV</b><small>Для Excel, Numbers, Google Таблиц</small></span>${icon('chevron')}</button>
        </div>`,
    });
    s.el.addEventListener('click', (e) => {
      const x = e.target.closest('[data-x]')?.dataset.x;
      if (!x) return;
      s.close();
      x === 'pdf' ? exportPDF() : exportCSV();
    });
  });
}

function fileBase(range) {
  const map = { day: 'den', week: 'nedelya', month: 'mesyac', year: 'god', all: 'vse-vremya' };
  return `otchet_${map[range.kind]}_${range.kind === 'all' ? fileStamp() : range.start}`;
}

async function exportPDF() {
  const { range, ops, t, cats } = currentReport();
  toast('Готовим PDF…');
  try {
    const blob = await buildReportPDF({
      objectName: currentObject().name,
      periodLabel: range.label,
      income: t.income, expense: t.expense, balance: t.balance,
      categories: cats.map((c) => ({ name: c.cat.name, color: c.cat.color, value: c.value })),
      operations: [...ops].reverse().map((o) => ({
        date: o.date, type: o.type, amount: o.amount, title: opTitle(o), sub: (isAllObjects() ? (objectById(o.objectId)?.name || '') + ' · ' : '') + opSubtitle(o),
        category: o.type === 'income' ? (o.method || 'Поступление') : categoryById(o.categoryId).name,
      })),
    });
    const r = await saveFile(blob, fileBase(range) + '.pdf');
    if (r === 'downloaded') toast('PDF сохранён', 'ok');
  } catch (e) {
    console.error(e);
    toast('Не удалось создать PDF: ' + e.message, 'err');
  }
}

async function exportCSV() {
  const { range, ops, t } = currentReport();
  const cur = getCurrency();
  const num = (c) => formatNumber(c, { decimals: 2 }).replace(/\s/g, '');
  const rows = [
    ['Стройка Бюджет — отчёт', range.label],
    ['Объект', currentObject().name],
    ['Всего поступлений', num(t.income), cur],
    ['Всего расходов', num(t.expense), cur],
    ['Остаток', num(t.balance), cur],
    [],
    [...(isAllObjects() ? ['Объект'] : []), 'Дата', 'Тип', 'От кого / Кому', 'На что', 'Категория', 'Способ получения', `Сумма (${cur})`, 'Комментарий', 'Фото'],
    ...[...ops].reverse().map((o) => [
      ...(isAllObjects() ? [objectById(o.objectId)?.name || ''] : []),
      shortDate(o.date), o.type === 'income' ? 'Поступление' : 'Расход', o.party || '', o.purpose || '',
      o.type === 'expense' ? categoryById(o.categoryId).name : '', o.method || '',
      (o.type === 'income' ? '' : '-') + num(o.amount), o.comment || '', (o.photoIds || []).length,
    ]),
  ];
  const r = await saveFile(buildCSV(rows), fileBase(range) + '.csv');
  if (r === 'downloaded') toast('CSV сохранён', 'ok');
}
