// Резервное копирование: один JSON-файл со всеми операциями, категориями,
// настройками и фотографиями чеков (в base64). PIN-код в копию не попадает.
import * as db from './db.js';
import { bufToBase64, base64ToBuf, fileStamp, saveFile } from './utils.js';

const FORMAT = 'stroyka-budget-backup';
const PRIVATE_KEYS = ['pinHash', 'pinSalt', 'pinIter', 'autoLock'];

export async function exportBackup() {
  const [operations, categories, settings, photos] = await Promise.all([
    db.getAll('operations'), db.getAll('categories'), db.getAll('settings'), db.getAll('photos'),
  ]);
  // Собираем файл по частям, чтобы не держать в памяти одну огромную строку
  const parts = [];
  parts.push(`{"format":"${FORMAT}","version":1,"exportedAt":"${new Date().toISOString()}",`);
  parts.push(`"counts":${JSON.stringify({ operations: operations.length, photos: photos.length, categories: categories.length })},`);
  parts.push(`"operations":${JSON.stringify(operations)},`);
  parts.push(`"categories":${JSON.stringify(categories)},`);
  parts.push(`"settings":${JSON.stringify(settings.filter((s) => !PRIVATE_KEYS.includes(s.key)))},`);
  parts.push('"photos":[');
  photos.forEach((p, i) => {
    const { data, thumb, ...meta } = p;
    parts.push((i ? ',' : '') + JSON.stringify({ ...meta, data: bufToBase64(data), thumb: thumb ? bufToBase64(thumb) : null }));
  });
  parts.push(']}');
  const blob = new Blob(parts, { type: 'application/json' });
  const name = `stroyka-budget-backup_${fileStamp()}.json`;
  const result = await saveFile(blob, name);
  if (result !== 'cancelled') await db.setSetting('lastBackupAt', Date.now());
  return { result, size: blob.size, operations: operations.length, photos: photos.length };
}

/** Читает и проверяет файл копии. Ничего не записывает. */
export async function readBackup(file) {
  const text = await file.text();
  let data;
  try { data = JSON.parse(text); } catch (_) { throw new Error('Файл повреждён или это не резервная копия'); }
  if (!data || data.format !== FORMAT || !Array.isArray(data.operations)) {
    throw new Error('Это не резервная копия «Стройка Бюджет»');
  }
  const ops = data.operations.filter((o) => o && o.id && (o.type === 'income' || o.type === 'expense') && Number.isFinite(o.amount) && /^\d{4}-\d{2}-\d{2}$/.test(o.date));
  const photos = (data.photos || []).filter((p) => p && p.id && typeof p.data === 'string');
  return {
    raw: data,
    summary: {
      exportedAt: data.exportedAt,
      operations: ops.length,
      photos: photos.length,
      categories: (data.categories || []).length,
    },
    ops, photos,
  };
}

/** Полностью заменяет данные на устройстве содержимым копии. */
export async function restoreBackup(parsed) {
  const { raw, ops, photos } = parsed;
  const decoded = photos.map((p) => ({
    ...p,
    data: base64ToBuf(p.data),
    thumb: p.thumb ? base64ToBuf(p.thumb) : undefined,
  }));
  const settings = (raw.settings || []).filter((s) => s && s.key && !PRIVATE_KEYS.includes(s.key));
  if (!settings.find((s) => s.key === 'categoriesSeeded')) settings.push({ key: 'categoriesSeeded', value: true });
  await db.replaceAll({
    operations: ops,
    photos: decoded,
    categories: (raw.categories || []).filter((c) => c && c.id && c.name),
    settings,
  });
}
