// Лёгкие SVG-диаграммы без внешних библиотек.
import { esc, moneyShort, money } from './utils.js';

/**
 * Сгруппированная столбчатая диаграмма доходов и расходов.
 * buckets: [{ label, income, expense }]
 */
export function barChart(buckets, { height = 170, showEvery = 1 } = {}) {
  const W = 340, H = height, padL = 4, padR = 4, padT = 10, padB = 22;
  const max = Math.max(1, ...buckets.map((b) => Math.max(b.income, b.expense)));
  const n = buckets.length || 1;
  const slot = (W - padL - padR) / n;
  const bw = Math.max(2, Math.min(14, slot * 0.34));
  const gap = Math.min(3, bw * 0.25);
  const ch = H - padT - padB;
  let bars = '';
  let labels = '';
  buckets.forEach((b, i) => {
    const cx = padL + slot * i + slot / 2;
    const hi = b.income ? Math.max(3, (b.income / max) * ch) : 0;
    const he = b.expense ? Math.max(3, (b.expense / max) * ch) : 0;
    const delay = (i * 0.025).toFixed(3);
    if (hi) bars += `<rect class="bar bar-in" style="animation-delay:${delay}s" x="${(cx - bw - gap / 2).toFixed(1)}" y="${(padT + ch - hi).toFixed(1)}" width="${bw.toFixed(1)}" height="${hi.toFixed(1)}" rx="${Math.min(4, bw / 2).toFixed(1)}"><title>${esc(b.label)}: +${esc(money(b.income))}</title></rect>`;
    if (he) bars += `<rect class="bar bar-out" style="animation-delay:${delay}s" x="${(cx + gap / 2).toFixed(1)}" y="${(padT + ch - he).toFixed(1)}" width="${bw.toFixed(1)}" height="${he.toFixed(1)}" rx="${Math.min(4, bw / 2).toFixed(1)}"><title>${esc(b.label)}: −${esc(money(b.expense))}</title></rect>`;
    if (i % showEvery === 0 || i === n - 1) {
      if (i === n - 1 && i % showEvery !== 0 && (n - 1) % showEvery < showEvery / 2) { /* пропуск, чтобы не налезали */ }
      else labels += `<text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(b.label)}</text>`;
    }
  });
  const grid = [0.25, 0.5, 0.75, 1].map((f) => {
    const y = (padT + ch - f * ch).toFixed(1);
    return `<line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}"/>`;
  }).join('');
  return `<svg class="chart-bars" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="График доходов и расходов">
    <g class="grid">${grid}<line class="base" x1="${padL}" x2="${W - padR}" y1="${padT + ch}" y2="${padT + ch}"/></g>
    <g>${bars}</g><g class="axis">${labels}</g>
    <text class="maxlabel" x="${W - padR}" y="${padT - 1}" text-anchor="end">${esc(moneyShort(max))}</text>
  </svg>`;
}

/** Кольцевая диаграмма. segments: [{ value, color, label }] */
export function donutChart(segments, { size = 150, thickness = 26, center = '' , sub = '' } = {}) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const C = 2 * Math.PI * r;
  const c = size / 2;
  let offset = 0;
  let arcs = '';
  if (!total) {
    arcs = `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${thickness}"/>`;
  } else {
    segments.forEach((s, i) => {
      const len = (s.value / total) * C;
      const gapLen = segments.length > 1 ? Math.min(2, len * 0.3) : 0;
      arcs += `<circle class="donut-seg" style="animation-delay:${(i * 0.06).toFixed(2)}s" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${esc(s.color)}" stroke-width="${thickness}"
        stroke-dasharray="${Math.max(0, len - gapLen).toFixed(2)} ${(C - len + gapLen).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"
        transform="rotate(-90 ${c} ${c})"><title>${esc(s.label)}</title></circle>`;
      offset += len;
    });
  }
  return `<svg class="chart-donut" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="Расходы по категориям">
    ${arcs}
    ${center ? `<text x="${c}" y="${c + 1}" text-anchor="middle" class="donut-center">${esc(center)}</text>` : ''}
    ${sub ? `<text x="${c}" y="${c + 17}" text-anchor="middle" class="donut-sub">${esc(sub)}</text>` : ''}
  </svg>`;
}
