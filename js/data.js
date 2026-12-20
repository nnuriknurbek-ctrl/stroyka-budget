// Состояние приложения в памяти + работа с операциями и категориями.
import * as db from './db.js';
import { uid } from './utils.js';

export const DEFAULT_CATEGORIES = [
  { id: 'c-materials', name: 'Стройматериалы', icon: '🧱', color: '#EF4444' },
  { id: 'c-electric', name: 'Электрика', icon: '⚡', color: '#F59E0B' },
  { id: 'c-plumbing', name: 'Сантехника', icon: '💧', color: '#0EA5E9' },
  { id: 'c-tools', name: 'Инструменты', icon: '🔧', color: '#6366F1' },
  { id: 'c-salary', name: 'Зарплата рабочим', icon: '👷', color: '#16A34A' },
  { id: 'c-transport', name: 'Транспорт и доставка', icon: '🚚', color: '#F97316' },
  { id: 'c-rent', name: 'Аренда техники', icon: '🚜', color: '#CA8A04' },
  { id: 'c-food', name: 'Питание', icon: '🍲', color: '#E11D48' },
  { id: 'c-housing', name: 'Проживание', icon: '🏠', color: '#B45309' },
  { id: 'c-services', name: 'Услуги специалистов', icon: '🛠️', color: '#2563EB' },
  { id: 'c-household', name: 'Хозяйственные товары', icon: '🧤', color: '#EAB308' },
  { id: 'c-other', name: 'Прочие расходы', icon: '📦', color: '#64748B' },
];

export const INCOME_METHODS = ['Наличные', 'Перевод на карту', 'Банковский перевод', 'Через кассу / чек', 'Другое'];

export const CATEGORY_COLORS = ['#EF4444', '#F97316', '#F59E0B', '#EAB308', '#16A34A', '#10B981', '#0EA5E9', '#2563EB', '#6366F1', '#8B5CF6', '#E11D48', '#64748B'];
export const CATEGORY_ICONS = ['🧱', '⚡', '💧', '🔧', '👷', '🚚', '🚜', '🍲', '🏠', '🛠️', '🧤', '📦', '🪵', '🪟', '🚪', '🎨', '🔩', '🪜', '⛽', '📄', '🧰', '🏗️', '💡', '🧹'];

export const state = {
  operations: [],
  categories: [],
  settings: {},
};

export async function loadAll() {
  let cats = await db.getAll('categories');
  if (!cats.length && !(await db.getSetting('categoriesSeeded'))) {
    cats = DEFAULT_CATEGORIES.map((c, i) => ({ ...c, order: i, builtin: true }));
    for (const c of cats) await db.put('categories', c);
    await db.setSetting('categoriesSeeded', true);
  }
  state.categories = cats.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  state.operations = await db.getAll('operations');
  sortOps();
  const all = await db.getAll('settings');
  state.settings = Object.fromEntries(all.map((x) => [x.key, x.value]));
}

function sortOps() {
  state.operations.sort((a, b) => (b.date.localeCompare(a.date)) || (b.createdAt - a.createdAt));
}

export const categoryById = (id) =>
  state.categories.find((c) => c.id === id) || { id: '', name: 'Без категории', icon: '📦', color: '#94A3B8' };

export function totals(ops = state.operations) {
  let income = 0, expense = 0;
  for (const o of ops) (o.type === 'income' ? (income += o.amount) : (expense += o.amount));
  return { income, expense, balance: income - expense };
}

export const opsInRange = (start, end, ops = state.operations) => ops.filter((o) => o.date >= start && o.date <= end);

export function byCategory(ops) {
  const map = new Map();
  for (const o of ops) {
    if (o.type !== 'expense') continue;
    map.set(o.categoryId, (map.get(o.categoryId) || 0) + o.amount);
  }
  return [...map.entries()].map(([id, value]) => ({ cat: categoryById(id), value })).sort((a, b) => b.value - a.value);
}

export function opTitle(o) {
  if (o.type === 'income') return o.party || 'Поступление';
  return o.purpose || o.party || categoryById(o.categoryId).name;
}

export function opSubtitle(o) {
  if (o.type === 'income') return [o.method, o.comment].filter(Boolean).join(' · ') || 'Поступление';
  const cat = categoryById(o.categoryId).name;
  // Если «на что» не заполнено, заголовок — получатель, поэтому в подписи только категория
  return o.purpose ? [cat, o.party].filter(Boolean).join(' · ') : [cat, o.comment].filter(Boolean).join(' · ');
}

export async function saveOperation(op, newPhotos, removedIds) {
  const now = Date.now();
  const isNew = !op.id;
  const rec = { ...op, id: op.id || uid(), updatedAt: now, createdAt: op.createdAt || now };
  const photos = (newPhotos || []).map((p) => ({ ...p, opId: rec.id }));
  rec.photoIds = [...(rec.photoIds || []).filter((id) => !(removedIds || []).includes(id)), ...photos.map((p) => p.id)];
  await db.saveOperationWithPhotos(rec, photos, removedIds || []);
  if (isNew) state.operations.push(rec);
  else state.operations = state.operations.map((o) => (o.id === rec.id ? rec : o));
  sortOps();
  return rec;
}

export async function removeOperation(id) {
  await db.deleteOperation(id);
  state.operations = state.operations.filter((o) => o.id !== id);
}

export async function saveCategory(cat) {
  const rec = { ...cat };
  if (!rec.id) { rec.id = 'c-' + uid(); rec.order = state.categories.length; }
  await db.put('categories', rec);
  const i = state.categories.findIndex((c) => c.id === rec.id);
  if (i >= 0) state.categories[i] = rec; else state.categories.push(rec);
  return rec;
}

export async function deleteCategory(id, moveTo) {
  // Операции удаляемой категории переносятся в выбранную (по умолчанию — «Прочие расходы»)
  const affected = state.operations.filter((o) => o.categoryId === id);
  for (const o of affected) {
    const rec = { ...o, categoryId: moveTo, updatedAt: Date.now() };
    await db.put('operations', rec);
    Object.assign(o, rec);
  }
  await db.del('categories', id);
  state.categories = state.categories.filter((c) => c.id !== id);
}

export async function setSetting(key, value) {
  state.settings[key] = value;
  await db.setSetting(key, value);
}

export async function photosForOp(op) {
  if (!op.photoIds || !op.photoIds.length) return [];
  const res = await Promise.all(op.photoIds.map((id) => db.get('photos', id)));
  return res.filter(Boolean);
}

export async function allPhotos() {
  return db.getAll('photos');
}
