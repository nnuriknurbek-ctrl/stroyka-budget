// «Ещё»: объект, категории, безопасность, резервные копии, оформление.
import { state, saveCategory, deleteCategory, setSetting, CATEGORY_COLORS, CATEGORY_ICONS, categoryById } from '../data.js';
import { esc, setCurrency, processPhoto } from '../utils.js';
import { icon, openSheet, toast, confirmDialog } from '../ui.js';
import { pageHeader, catBadge } from '../components.js';
import { exportBackup, readBackup, restoreBackup } from '../backup.js';
import { verifyPin, setPin } from '../security.js';
import { pinScreen } from './lock.js';
import * as db from '../db.js';
import { app } from '../app.js';
import { plural } from './history.js';

const AUTOLOCK = [[0, 'Сразу'], [60, 'Через 1 минуту'], [300, 'Через 5 минут'], [900, 'Через 15 минут']];
const THEMES = [['light', 'Светлая'], ['dark', 'Тёмная'], ['system', 'Как в системе']];
const CURRENCIES = ['₽', 'сом', '₸', '$', '€', 'сўм', '₴', 'BYN'];

function fmtBytes(b) {
  if (b > 1e9) return (b / 1e9).toFixed(1) + ' ГБ';
  if (b > 1e6) return (b / 1e6).toFixed(1) + ' МБ';
  return Math.max(1, Math.round(b / 1e3)) + ' КБ';
}

export async function renderMore(root) {
  const s = state.settings;
  const autoLock = s.autoLock ?? 60;
  const theme = s.theme || 'light';
  const objPhoto = s.objectPhoto ? URL.createObjectURL(new Blob([s.objectPhoto], { type: 'image/jpeg' })) : '';
  root.innerHTML = `
    ${pageHeader('Настройки')}
    <div class="page-pad more">
      <button class="object-card card" data-a="object">
        <span class="obj-photo">${objPhoto ? `<img src="${objPhoto}" alt="">` : icon('building')}</span>
        <span class="obj-text"><b>${esc(s.objectName || 'Мой объект')}</b><small>${esc(s.objectDesc || 'Нажмите, чтобы указать название стройки')}</small></span>
        ${icon('chevron', 'chev')}
      </button>

      <h4 class="group-title">Учёт</h4>
      <div class="menu-list card">
        <button class="menu-item" data-a="categories"><span class="mi-ic orange">${icon('tag')}</span><span><b>Категории расходов</b></span><em>${state.categories.length}</em>${icon('chevron')}</button>
        <button class="menu-item" data-a="currency"><span class="mi-ic green">${icon('coins')}</span><span><b>Валюта</b></span><em>${esc(s.currency || '₽')}</em>${icon('chevron')}</button>
      </div>

      <h4 class="group-title">PIN-код и безопасность</h4>
      <div class="menu-list card">
        <button class="menu-item" data-a="pin"><span class="mi-ic dark">${icon('lock')}</span><span><b>Изменить PIN-код</b></span>${icon('chevron')}</button>
        <button class="menu-item" data-a="autolock"><span class="mi-ic blue">${icon('restore')}</span><span><b>Автоблокировка</b></span><em>${esc((AUTOLOCK.find((x) => x[0] === autoLock) || AUTOLOCK[1])[1])}</em>${icon('chevron')}</button>
      </div>

      <h4 class="group-title">Данные</h4>
      <div class="menu-list card">
        <button class="menu-item" data-a="backup"><span class="mi-ic blue">${icon('cloud')}</span><span><b>Резервная копия</b><small>${s.lastBackupAt ? 'Последняя: ' + new Date(s.lastBackupAt).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'Ещё не создавалась'}</small></span>${icon('chevron')}</button>
        <button class="menu-item" data-a="restore"><span class="mi-ic purple">${icon('restore')}</span><span><b>Восстановление данных</b><small>Из файла резервной копии</small></span>${icon('chevron')}</button>
        <div class="menu-item static"><span class="mi-ic gray">${icon('storage')}</span><span><b>Хранилище</b><small class="storage-info">Подсчёт…</small></span></div>
      </div>

      <h4 class="group-title">Оформление</h4>
      <div class="menu-list card">
        <button class="menu-item" data-a="theme"><span class="mi-ic indigo">${icon('theme')}</span><span><b>Тема оформления</b></span><em>${esc(THEMES.find((x) => x[0] === theme)[1])}</em>${icon('chevron')}</button>
        <button class="menu-item" data-a="about"><span class="mi-ic blue">${icon('info')}</span><span><b>О приложении</b></span>${icon('chevron')}</button>
      </div>

      <button class="btn btn-outline-danger btn-block btn-lg" data-a="lock">${icon('lock')} Заблокировать приложение</button>
      <button class="link danger center-link" data-a="wipe">Удалить все данные</button>
      <p class="muted center small">Стройка Бюджет · версия ${esc(app.version)}<br>Все данные хранятся только на этом устройстве</p>
    </div>`;

  storageInfo(root);
  root.querySelector('.more').addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    const map = { object: editObject, categories: manageCategories, currency: pickCurrency, pin: changePin, autolock: pickAutolock, backup: doBackup, restore: doRestore, theme: pickTheme, about, lock: () => app.lock(), wipe };
    if (map[a]) map[a](root);
  });
}

async function storageInfo(root) {
  const el = root.querySelector('.storage-info');
  const photos = await db.getAll('photos');
  const bytes = photos.reduce((s, p) => s + (p.data?.byteLength || 0) + (p.thumb?.byteLength || 0), 0);
  let txt = `${state.operations.length} ${plural(state.operations.length, 'операция', 'операции', 'операций')} · ${photos.length} фото (${fmtBytes(bytes)})`;
  if (navigator.storage && navigator.storage.persisted) {
    const p = await navigator.storage.persisted().catch(() => false);
    txt += p ? ' · защищено от очистки' : '';
  }
  if (el) el.textContent = txt;
}

function choiceSheet(title, items, current, onPick, note = '') {
  const s = openSheet({
    title,
    body: `${note ? `<p class="muted">${esc(note)}</p>` : ''}<div class="menu-list card">${items.map(([v, l]) => `<button class="menu-item choice ${v === current ? 'on' : ''}" data-v="${esc(String(v))}"><span><b>${esc(l)}</b></span>${v === current ? icon('check', 'tick') : ''}</button>`).join('')}</div>`,
  });
  s.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    const it = items.find(([v]) => String(v) === b.dataset.v);
    s.close();
    await onPick(it[0]);
  });
}

function pickCurrency() {
  choiceSheet('Валюта', CURRENCIES.map((c) => [c, c]), state.settings.currency || '₽', async (v) => {
    await setSetting('currency', v); setCurrency(v); app.refresh();
  }, 'Меняется только знак валюты, суммы не пересчитываются.');
}

function pickAutolock() {
  choiceSheet('Автоблокировка', AUTOLOCK, state.settings.autoLock ?? 60, async (v) => {
    await setSetting('autoLock', v); app.refresh();
  }, 'Через какое время после сворачивания приложение снова попросит PIN-код.');
}

function pickTheme() {
  choiceSheet('Тема оформления', THEMES, state.settings.theme || 'light', async (v) => {
    await setSetting('theme', v); app.applyTheme(); app.refresh();
  });
}

function editObject(root) {
  const s = state.settings;
  let photo = s.objectPhoto || null;
  const sheet = openSheet({
    title: 'Мой объект',
    body: `<form class="op-form">
      <div class="obj-photo-edit">${photo ? `<img src="${URL.createObjectURL(new Blob([photo], { type: 'image/jpeg' }))}" alt="">` : icon('building')}</div>
      <div class="chips center"><button type="button" class="chip-btn" data-ph>${icon('camera')} Фото объекта</button>${photo ? '<button type="button" class="chip-btn" data-rm>Убрать фото</button>' : ''}</div>
      <label class="field"><span class="field-label">Название</span><span class="input-wrap">${icon('building')}<input name="name" value="${esc(s.objectName || '')}" placeholder="Например, Дом в Подмосковье" maxlength="80"></span></label>
      <label class="field"><span class="field-label">Описание</span><span class="input-wrap">${icon('note')}<input name="desc" value="${esc(s.objectDesc || '')}" placeholder="Стройка частного дома" maxlength="120"></span></label>
      <button class="btn btn-primary btn-block btn-lg" type="submit">Сохранить</button>
    </form>`,
  });
  const form = sheet.el.querySelector('form');
  form.addEventListener('click', (e) => {
    if (e.target.closest('[data-rm]')) { photo = null; form.querySelector('.obj-photo-edit').innerHTML = icon('building'); e.target.closest('[data-rm]').remove(); }
    if (e.target.closest('[data-ph]')) {
      const input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*';
      app.suspendLock(true);
      input.onchange = async () => {
        app.suspendLock(false);
        const f = input.files[0];
        if (!f) return;
        const p = await processPhoto(f);
        photo = p.thumb;
        form.querySelector('.obj-photo-edit').innerHTML = `<img src="${URL.createObjectURL(new Blob([photo], { type: 'image/jpeg' }))}" alt="">`;
      };
      input.click();
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    await setSetting('objectName', form.name.value.trim());
    await setSetting('objectDesc', form.desc.value.trim());
    await setSetting('objectPhoto', photo);
    sheet.close();
    toast('Сохранено', 'ok');
    app.refresh();
  });
}

function manageCategories() {
  const sheet = openSheet({ title: 'Категории расходов', full: true, body: '<div class="cats-manage"></div>' });
  const box = sheet.el.querySelector('.cats-manage');
  const draw = () => {
    const counts = new Map();
    for (const o of state.operations) if (o.type === 'expense') counts.set(o.categoryId, (counts.get(o.categoryId) || 0) + 1);
    box.innerHTML = `<div class="menu-list card">${state.categories.map((c) => `
      <button class="menu-item" data-id="${esc(c.id)}">${catBadge(c, 'sm')}<span><b>${esc(c.name)}</b>${counts.get(c.id) ? `<small>${counts.get(c.id)} ${plural(counts.get(c.id), 'операция', 'операции', 'операций')}</small>` : ''}</span>${icon('chevron')}</button>`).join('')}
    </div>
    <button class="btn btn-light btn-block btn-lg" data-new>${icon('plus')} Добавить категорию</button>`;
  };
  draw();
  box.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) editCategory(null, draw);
    const b = e.target.closest('[data-id]');
    if (b) editCategory(categoryById(b.dataset.id), draw);
  });
}

function editCategory(cat, onDone) {
  const c = cat ? { ...cat } : { name: '', icon: CATEGORY_ICONS[12], color: CATEGORY_COLORS[7] };
  const sheet = openSheet({
    title: cat ? 'Категория' : 'Новая категория',
    body: `<form class="op-form">
      <div class="cat-preview">${catBadge(c, 'lg')}</div>
      <label class="field"><span class="field-label">Название</span><span class="input-wrap">${icon('tag')}<input name="name" value="${esc(c.name)}" placeholder="Например, Кровля" maxlength="40" required></span><span class="field-error" data-err></span></label>
      <div class="field"><span class="field-label">Значок</span><div class="icon-pick">${CATEGORY_ICONS.map((i) => `<button type="button" class="${i === c.icon ? 'on' : ''}" data-icon="${i}">${i}</button>`).join('')}</div></div>
      <div class="field"><span class="field-label">Цвет</span><div class="color-pick">${CATEGORY_COLORS.map((col) => `<button type="button" class="${col === c.color ? 'on' : ''}" data-color="${col}" style="--c:${col}" aria-label="Цвет"></button>`).join('')}</div></div>
      <button class="btn btn-primary btn-block btn-lg" type="submit">Сохранить</button>
      ${cat ? `<button class="btn btn-danger-soft btn-block" type="button" data-del>${icon('trash')} Удалить категорию</button>` : ''}
    </form>`,
  });
  const form = sheet.el.querySelector('form');
  const preview = () => { form.querySelector('.cat-preview').innerHTML = catBadge(c, 'lg'); };
  form.addEventListener('click', async (e) => {
    const ic = e.target.closest('[data-icon]');
    if (ic) { c.icon = ic.dataset.icon; form.querySelectorAll('[data-icon]').forEach((b) => b.classList.toggle('on', b === ic)); preview(); }
    const col = e.target.closest('[data-color]');
    if (col) { c.color = col.dataset.color; form.querySelectorAll('[data-color]').forEach((b) => b.classList.toggle('on', b === col)); preview(); }
    if (e.target.closest('[data-del]')) {
      if (state.categories.length <= 1) { toast('Нужна хотя бы одна категория', 'err'); return; }
      const count = state.operations.filter((o) => o.categoryId === cat.id).length;
      const others = state.categories.filter((x) => x.id !== cat.id);
      const fallback = others.find((x) => x.id === 'c-other') || others[others.length - 1];
      const yes = await confirmDialog({
        title: `Удалить «${cat.name}»?`,
        text: count ? `${count} ${plural(count, 'операция будет перенесена', 'операции будут перенесены', 'операций будут перенесены')} в категорию «${fallback.name}».` : 'Операций в этой категории нет.',
        ok: 'Удалить', danger: true,
      });
      if (!yes) return;
      await deleteCategory(cat.id, fallback.id);
      sheet.close(); onDone(); app.refresh();
      toast('Категория удалена', 'ok');
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    if (!name) { form.querySelector('[data-err]').textContent = 'Введите название'; return; }
    if (state.categories.some((x) => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase())) {
      form.querySelector('[data-err]').textContent = 'Такая категория уже есть'; return;
    }
    c.name = name;
    await saveCategory(c);
    sheet.close(); onDone(); app.refresh();
    toast(cat ? 'Категория изменена' : 'Категория добавлена', 'ok');
  });
}

async function changePin() {
  const ok = await pinScreen({
    cancellable: true,
    limitAttempts: true,
    container: document.getElementById('lock'),
    steps: [
      { title: 'Текущий PIN-код', sub: 'Введите действующий PIN', check: async (pin) => (await verifyPin(pin)) || 'Неверный PIN-код' },
      { title: 'Новый PIN-код', sub: '4 цифры', check: async (pin, ctx) => { ctx.first = pin; return true; } },
      { title: 'Повторите новый PIN', check: async (pin, ctx) => { if (pin !== ctx.first) return { msg: 'PIN-коды не совпали', toStep: 1 }; await setPin(pin); return true; } },
    ],
  });
  if (ok) toast('PIN-код изменён', 'ok');
}

async function doBackup(root) {
  const photos = await db.getAll('photos');
  const sheet = openSheet({
    title: 'Резервная копия',
    body: `<div class="backup-info">
      <div class="big-ic blue">${icon('cloud')}</div>
      <p>В файл попадут все <b>${state.operations.length}</b> ${plural(state.operations.length, 'операция', 'операции', 'операций')}, <b>${photos.length}</b> фото чеков, категории и настройки. PIN-код в копию не записывается.</p>
      <p class="muted small">На iPhone откроется меню «Поделиться»: выберите «Сохранить в Файлы» (iCloud Drive) или отправьте файл себе в мессенджер.</p>
      <button class="btn btn-primary btn-block btn-lg" data-go>${icon('share')} Создать и сохранить копию</button>
    </div>`,
  });
  sheet.el.querySelector('[data-go]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = 'Подготовка файла…';
    try {
      const r = await exportBackup();
      state.settings.lastBackupAt = Date.now();
      if (r.result !== 'cancelled') { toast(`Копия создана (${fmtBytes(r.size)})`, 'ok'); sheet.close(); app.refresh(); }
      else { btn.disabled = false; btn.textContent = 'Создать и сохранить копию'; }
    } catch (err) {
      console.error(err);
      toast('Ошибка: ' + err.message, 'err');
      btn.disabled = false; btn.textContent = 'Создать и сохранить копию';
    }
  });
}

function doRestore() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json,text/plain';
  app.suspendLock(true);
  input.onchange = async () => {
    app.suspendLock(false);
    const f = input.files[0];
    if (!f) return;
    let parsed;
    try { parsed = await readBackup(f); } catch (e) { toast(e.message, 'err'); return; }
    const sm = parsed.summary;
    const yes = await confirmDialog({
      title: 'Перезаписать данные?',
      text: `Все текущие данные на этом устройстве (${state.operations.length} ${plural(state.operations.length, 'операция', 'операции', 'операций')}) будут заменены содержимым копии от ${sm.exportedAt ? new Date(sm.exportedAt).toLocaleString('ru-RU') : '—'}: ${sm.operations} ${plural(sm.operations, 'операция', 'операции', 'операций')}, ${sm.photos} фото. Отменить это действие нельзя.`,
      ok: 'Восстановить', danger: true,
    });
    if (!yes) return;
    try {
      toast('Восстановление…');
      await restoreBackup(parsed);
      await app.reload();
      toast(`Восстановлено: ${sm.operations} ${plural(sm.operations, 'операция', 'операции', 'операций')}, ${sm.photos} фото`, 'ok');
    } catch (e) {
      console.error(e);
      toast('Ошибка восстановления: ' + e.message, 'err');
    }
  };
  input.click();
}

function about() {
  openSheet({
    title: 'О приложении',
    body: `<div class="about">
      <img src="icons/icon-192.png" alt="" class="about-logo">
      <h3>Стройка Бюджет</h3>
      <p class="muted">Версия ${esc(app.version)}</p>
      <p>Личный учёт денег на строительном объекте: поступления, расходы, чеки и отчёты. Приложение работает без интернета, все данные и фотографии хранятся только на вашем устройстве.</p>
      <p class="muted small">Совет: регулярно делайте резервную копию и сохраняйте её в «Файлы» → iCloud Drive. Если удалить приложение с экрана «Домой» или очистить данные Safari, локальные данные будут удалены.</p>
    </div>`,
  });
}

async function wipe() {
  const yes = await confirmDialog({
    title: 'Удалить все данные?',
    text: 'Будут удалены все операции, фото чеков, категории и PIN-код. Рекомендуем сначала сделать резервную копию.',
    ok: 'Удалить всё', danger: true,
  });
  if (!yes) return;
  const sure = await confirmDialog({ title: 'Точно удалить?', text: 'Это действие нельзя отменить.', ok: 'Да, удалить', danger: true });
  if (!sure) return;
  await db.clearAll();
  localStorage.clear();
  location.reload();
}

