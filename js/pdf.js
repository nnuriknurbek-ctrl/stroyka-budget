// Генерация PDF-отчёта без внешних библиотек:
// страница рисуется на canvas (кириллица отображается системным шрифтом),
// затем страницы упаковываются в PDF как JPEG-изображения.
import { money, shortDate } from './utils.js';

const PW = 1240, PH = 1754; // A4 при 150 dpi
const M = 80;
const FONT = '-apple-system, "SF Pro Text", "Helvetica Neue", Roboto, Arial, sans-serif';

function newPage() {
  const c = document.createElement('canvas');
  c.width = PW; c.height = PH;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, PW, PH);
  ctx.textBaseline = 'alphabetic';
  return { c, ctx };
}

function font(ctx, size, weight = 400) { ctx.font = `${weight} ${size}px ${FONT}`; }

function roundRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t + '…';
}

/**
 * data: { objectName, periodLabel, income, expense, balance, categories:[{name,color,value}], operations:[{date,type,title,sub,category,amount}] }
 */
export async function buildReportPDF(data) {
  const pages = [];
  let { c, ctx } = newPage();
  let y = M;

  // Шапка
  const grad = ctx.createLinearGradient(0, 0, PW, 0);
  grad.addColorStop(0, '#1E4FD8'); grad.addColorStop(1, '#2F7BF6');
  roundRect(ctx, M, y, PW - 2 * M, 190, 28, grad);
  ctx.fillStyle = '#FACC15';
  ctx.beginPath(); ctx.arc(M + 90, y + 105, 44, Math.PI, 0); ctx.fill();
  roundRect(ctx, M + 34, y + 100, 112, 18, 9, '#EAB308');
  ctx.fillStyle = '#fff';
  font(ctx, 48, 800); ctx.fillText('Стройка Бюджет', M + 170, y + 82);
  font(ctx, 28, 500); ctx.globalAlpha = 0.9;
  ctx.fillText(fitText(ctx, data.objectName || 'Финансовый отчёт', PW - 2 * M - 200), M + 170, y + 124);
  ctx.globalAlpha = 0.8; font(ctx, 24, 400);
  ctx.fillText(`Отчёт: ${data.periodLabel}  ·  сформирован ${shortDate(new Date().toISOString().slice(0, 10))}`, M + 170, y + 160);
  ctx.globalAlpha = 1;
  y += 230;

  // Итоги
  const cw = (PW - 2 * M - 40) / 3;
  const cards = [
    ['Поступления', data.income, '#16A34A', '#EAF8EF'],
    ['Расходы', data.expense, '#DC2626', '#FDECEC'],
    ['Остаток', data.balance, data.balance < 0 ? '#DC2626' : '#1E4FD8', '#EAF0FE'],
  ];
  cards.forEach(([label, val, col, bg], i) => {
    const x = M + i * (cw + 20);
    roundRect(ctx, x, y, cw, 150, 24, bg);
    ctx.fillStyle = '#475569'; font(ctx, 26, 600); ctx.fillText(label, x + 28, y + 52);
    ctx.fillStyle = col; font(ctx, 40, 800);
    ctx.fillText(fitText(ctx, money(val), cw - 50), x + 28, y + 110);
  });
  y += 200;

  // Расходы по категориям
  ctx.fillStyle = '#0F172A'; font(ctx, 34, 800); ctx.fillText('Расходы по категориям', M, y); y += 30;
  const cats = data.categories;
  const total = cats.reduce((s, x) => s + x.value, 0);
  if (!total) {
    ctx.fillStyle = '#64748B'; font(ctx, 26); ctx.fillText('Расходов за период нет', M, y + 50); y += 90;
  } else {
    const cx = M + 170, cy = y + 190, R = 150, r = 88;
    let a = -Math.PI / 2;
    for (const s of cats) {
      const da = (s.value / total) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a, a + da); ctx.closePath();
      ctx.fillStyle = s.color; ctx.fill();
      a += da;
    }
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.fillStyle = '#0F172A'; font(ctx, 26, 800); ctx.textAlign = 'center';
    ctx.fillText(fitText(ctx, money(total), 2 * r - 20), cx, cy + 4);
    font(ctx, 20, 500); ctx.fillStyle = '#64748B'; ctx.fillText('всего расходов', cx, cy + 34);
    ctx.textAlign = 'left';
    // легенда-таблица
    const lx = M + 380, lw = PW - M - lx;
    let ly = y + 30;
    const rowsMax = Math.min(cats.length, 12);
    for (let i = 0; i < rowsMax; i++) {
      const s = cats[i];
      ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(lx + 10, ly + 18, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0F172A'; font(ctx, 24, 500);
      ctx.fillText(fitText(ctx, s.name, lw - 330), lx + 34, ly + 26);
      font(ctx, 24, 700); ctx.textAlign = 'right';
      ctx.fillText(money(s.value), PW - M - 90, ly + 26);
      ctx.fillStyle = '#64748B'; font(ctx, 22, 600);
      ctx.fillText(Math.round((s.value / total) * 100) + '%', PW - M, ly + 26);
      ctx.textAlign = 'left';
      ly += 32;
    }
    y = Math.max(cy + R + 40, ly + 30);
  }

  // Таблица операций
  const cols = [M, M + 150, M + 640, PW - M];
  const header = () => {
    ctx.fillStyle = '#0F172A'; font(ctx, 34, 800); ctx.fillText('Операции', M, y); y += 24;
    roundRect(ctx, M, y, PW - 2 * M, 50, 12, '#F1F5F9');
    ctx.fillStyle = '#475569'; font(ctx, 22, 700);
    ctx.fillText('Дата', cols[0] + 16, y + 33);
    ctx.fillText('Операция', cols[1] + 10, y + 33);
    ctx.fillText('Категория / способ', cols[2], y + 33);
    ctx.textAlign = 'right'; ctx.fillText('Сумма', cols[3] - 16, y + 33); ctx.textAlign = 'left';
    y += 64;
  };
  const footer = () => {
    ctx.fillStyle = '#94A3B8'; font(ctx, 20, 500);
    ctx.fillText('Стройка Бюджет · личный учёт финансов на стройке', M, PH - 40);
    ctx.textAlign = 'right'; ctx.fillText(`Стр. ${pages.length + 1}`, PW - M, PH - 40); ctx.textAlign = 'left';
  };
  if (y > PH - 300) { footer(); pages.push(c); ({ c, ctx } = newPage()); y = M; }
  header();
  if (!data.operations.length) {
    ctx.fillStyle = '#64748B'; font(ctx, 24); ctx.fillText('Операций за период нет', M + 16, y + 10);
  }
  data.operations.forEach((o, i) => {
    const rowH = 64;
    if (y + rowH > PH - 90) {
      footer(); pages.push(c); ({ c, ctx } = newPage()); y = M;
      header();
    }
    if (i % 2 === 1) roundRect(ctx, M, y - 6, PW - 2 * M, rowH - 4, 10, '#F8FAFC');
    ctx.fillStyle = '#334155'; font(ctx, 22, 500);
    ctx.fillText(shortDate(o.date), cols[0] + 16, y + 26);
    ctx.fillStyle = '#0F172A'; font(ctx, 23, 700);
    ctx.fillText(fitText(ctx, o.title, cols[2] - cols[1] - 30), cols[1] + 10, y + 22);
    ctx.fillStyle = '#64748B'; font(ctx, 19, 400);
    ctx.fillText(fitText(ctx, o.sub || '', cols[2] - cols[1] - 30), cols[1] + 10, y + 46);
    ctx.fillStyle = '#334155'; font(ctx, 22, 500);
    ctx.fillText(fitText(ctx, o.category || '', cols[3] - cols[2] - 230), cols[2], y + 26);
    ctx.textAlign = 'right'; font(ctx, 24, 800);
    ctx.fillStyle = o.type === 'income' ? '#16A34A' : '#DC2626';
    ctx.fillText((o.type === 'income' ? '+' : '−') + money(o.amount), cols[3] - 16, y + 28);
    ctx.textAlign = 'left';
    y += rowH;
  });
  footer();
  pages.push(c);

  const jpegs = pages.map((p) => dataUrlBytes(p.toDataURL('image/jpeg', 0.9)));
  return new Blob([makePDF(jpegs)], { type: 'application/pdf' });
}

function dataUrlBytes(url) {
  const bin = atob(url.split(',')[1]);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

function makePDF(jpegs) {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let pos = 0;
  const push = (d) => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); pos += b.length; };
  const W = 595.28, H = 841.89;
  const n = jpegs.length;
  // объекты: 1 каталог, 2 pages, далее на каждую страницу: page, image, content
  const pageId = (i) => 3 + i * 3;
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const obj = (id, body) => { offsets[id] = pos; push(`${id} 0 obj\n`); body(); push('\nendobj\n'); };
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Count ${n} /Kids [${jpegs.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] >>`));
  jpegs.forEach((jpg, i) => {
    const pid = pageId(i), iid = pid + 1, cid = pid + 2;
    obj(pid, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${iid} 0 R >> >> /Contents ${cid} 0 R >>`));
    obj(iid, () => {
      push(`<< /Type /XObject /Subtype /Image /Width ${PW} /Height ${PH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
      push(jpg);
      push('\nendstream');
    });
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
    obj(cid, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
  });
  const total = 3 + n * 3;
  const xref = pos;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  push(x);
  push(`trailer\n<< /Size ${total} /Root 1 0 R /Info << /Producer (Stroyka Budget) >> >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(pos);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

/** CSV с BOM — корректно открывается в Excel и Numbers. */
export function buildCSV(rows) {
  const escCell = (v) => {
    const s = String(v ?? '');
    return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const text = rows.map((r) => r.map(escCell).join(';')).join('\r\n');
  return new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' });
}

