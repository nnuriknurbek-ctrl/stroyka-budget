// Общие помощники: деньги, даты, изображения, экранирование.

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Деньги (храним в копейках, целыми числами) ----------
let currency = '₽';
export const setCurrency = (c) => { currency = c || '₽'; };
export const getCurrency = () => currency;

export function parseAmount(str) {
  if (typeof str === 'number') return Math.round(str * 100);
  const clean = String(str || '').replace(/\s/g, '').replace(',', '.').replace(/[^0-9.]/g, '');
  if (!clean) return NaN;
  const n = Number(clean);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

export function formatNumber(cents, { decimals = 'auto' } = {}) {
  const v = (cents || 0) / 100;
  const hasFrac = Math.round(Math.abs(cents || 0)) % 100 !== 0;
  const d = decimals === 'auto' ? (hasFrac ? 2 : 0) : decimals;
  return v.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u00a0/g, ' ').replace(/\u202f/g, ' ');
}

export function money(cents, opts = {}) {
  const sign = opts.sign && cents > 0 ? '+' : (cents < 0 ? '−' : '');
  return `${sign}${formatNumber(Math.abs(cents))}\u00a0${currency}`;
}

/** Короткая запись для осей графиков: 1,2 млн / 350 тыс */
export function moneyShort(cents) {
  const v = Math.abs(cents) / 100;
  if (v >= 1e6) return (v / 1e6).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' млн';
  if (v >= 1e3) return (v / 1e3).toLocaleString('ru-RU', { maximumFractionDigits: 0 }) + ' тыс';
  return v.toLocaleString('ru-RU', { maximumFractionDigits: 0 });
}

export function formatAmountInput(str) {
  // Красиво форматирует ввод суммы с разделителями тысяч
  let s = String(str).replace(/[^0-9,.]/g, '').replace('.', ',');
  const parts = s.split(',');
  let int = parts[0].replace(/^0+(?=\d)/, '');
  int = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (parts.length > 1) return int + ',' + parts.slice(1).join('').slice(0, 2);
  return int;
}

// ---------- Даты (YYYY-MM-DD в локальном времени) ----------
const pad = (n) => String(n).padStart(2, '0');
export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISODate(new Date());
export function fromISODate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
export const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export function humanDate(iso, { withYear = true } = {}) {
  const d = fromISODate(iso);
  const t = today();
  const y = toISODate(new Date(Date.now() - 864e5));
  if (iso === t) return 'Сегодня';
  if (iso === y) return 'Вчера';
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${withYear && d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}`;
}
export function fullDate(iso) {
  const d = fromISODate(iso);
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()} г.`;
}
export const shortDate = (iso) => { const d = fromISODate(iso); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`; };
export const timeOf = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Границы периода: day|week|month|year|all, со смещением offset (0 = текущий). */
export function periodRange(kind, offset = 0, ref = new Date()) {
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  let start, end, label;
  if (kind === 'day') {
    start = new Date(d); start.setDate(d.getDate() + offset);
    end = new Date(start);
    label = humanDate(toISODate(start));
    if (label === 'Сегодня' || label === 'Вчера') label += ', ' + `${start.getDate()} ${MONTHS_GEN[start.getMonth()]}`;
    else label = fullDate(toISODate(start));
  } else if (kind === 'week') {
    const wd = (d.getDay() + 6) % 7; // понедельник = 0
    start = new Date(d); start.setDate(d.getDate() - wd + offset * 7);
    end = new Date(start); end.setDate(start.getDate() + 6);
    const sameMonth = start.getMonth() === end.getMonth();
    label = sameMonth
      ? `${start.getDate()}–${end.getDate()} ${MONTHS_GEN[end.getMonth()]} ${end.getFullYear()}`
      : `${start.getDate()} ${MONTHS_GEN[start.getMonth()]} – ${end.getDate()} ${MONTHS_GEN[end.getMonth()]} ${end.getFullYear()}`;
  } else if (kind === 'month') {
    start = new Date(d.getFullYear(), d.getMonth() + offset, 1);
    end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    label = `${capitalize(MONTHS[start.getMonth()])} ${start.getFullYear()}`;
  } else if (kind === 'year') {
    start = new Date(d.getFullYear() + offset, 0, 1);
    end = new Date(d.getFullYear() + offset, 11, 31);
    label = `${start.getFullYear()} год`;
  } else {
    return { start: '0000-01-01', end: '9999-12-31', label: 'За всё время', kind };
  }
  return { start: toISODate(start), end: toISODate(end), label, kind };
}

export function eachDay(startIso, endIso) {
  const out = [];
  const d = fromISODate(startIso);
  const e = fromISODate(endIso);
  while (d <= e) { out.push(toISODate(d)); d.setDate(d.getDate() + 1); }
  return out;
}

// ---------- Изображения ----------
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось прочитать изображение'));
    img.src = src;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    if (canvas.toBlob) canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Ошибка сжатия'))), type, quality);
    else {
      const url = canvas.toDataURL(type, quality);
      resolve(dataURLToBlob(url));
    }
  });
}

async function resizeTo(img, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await canvasToBlob(c, 'image/jpeg', quality);
  return { blob, w, h };
}

/**
 * Готовит фото к сохранению: уменьшает до 1800px (чеки остаются читаемыми),
 * делает миниатюру и переводит в ArrayBuffer — так данные надёжно
 * переживают перезапуск приложения в Safari/iOS.
 */
export async function processPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const full = await resizeTo(img, 1800, 0.82);
    const thumb = await resizeTo(img, 360, 0.72);
    return {
      type: 'image/jpeg',
      data: await full.blob.arrayBuffer(),
      thumb: await thumb.blob.arrayBuffer(),
      w: full.w,
      h: full.h,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const urlCache = new Map();
/** URL для показа фото; кэшируется, чтобы не плодить blob-ссылки. */
export function photoURL(photo, which = 'thumb') {
  const key = photo.id + ':' + which;
  if (urlCache.has(key)) return urlCache.get(key);
  const buf = which === 'thumb' ? (photo.thumb || photo.data) : photo.data;
  const url = URL.createObjectURL(new Blob([buf], { type: photo.type || 'image/jpeg' }));
  urlCache.set(key, url);
  return url;
}
export function revokePhotoURLs(id) {
  for (const k of [id + ':thumb', id + ':data']) {
    if (urlCache.has(k)) { URL.revokeObjectURL(urlCache.get(k)); urlCache.delete(k); }
  }
}
export function revokeAllPhotoURLs() {
  for (const u of urlCache.values()) URL.revokeObjectURL(u);
  urlCache.clear();
}

export function bufToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(bin);
}
export function base64ToBuf(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
export function dataURLToBlob(url) {
  const [head, b64] = url.split(',');
  const type = head.match(/:(.*?);/)[1];
  return new Blob([base64ToBuf(b64)], { type });
}

// ---------- Сохранение файлов ----------
/** На iPhone открывает меню «Поделиться» (Сохранить в Файлы, AirDrop, Telegram…), иначе скачивает. */
export async function saveFile(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return 'downloaded';
}

export function fileStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
}

export const haptic = () => { try { navigator.vibrate && navigator.vibrate(8); } catch (_) {} };
