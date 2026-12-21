// Объекты (стройки): переключение, добавление, изменение, удаление.
import { state, currentObject, switchObject, saveObject, deleteObject, objectTotals, totals } from '../data.js';
import { esc, money, processPhoto } from '../utils.js';
import { icon, openSheet, toast, confirmDialog } from '../ui.js';
import { app } from '../app.js';
import { plural } from './history.js';

const photoCache = new Map();
export function objectPhotoURL(obj) {
  if (!obj || !obj.photo) return '';
  const key = obj.id + ':' + (obj.photo.byteLength || 0);
  if (!photoCache.has(key)) photoCache.set(key, URL.createObjectURL(new Blob([obj.photo], { type: 'image/jpeg' })));
  return photoCache.get(key);
}

export function objectThumb(obj, cls = '') {
  const url = objectPhotoURL(obj);
  return `<span class="obj-photo ${cls}">${url ? `<img src="${url}" alt="">` : icon(obj && obj.id === 'all' ? 'list' : 'building')}</span>`;
}

/** Лист со списком объектов: выбор текущего, «Все объекты», добавление и изменение. */
export function openObjects() {
  const sheet = openSheet({ title: 'Мои объекты', body: '<div class="objects-sheet"></div>' });
  const box = sheet.el.querySelector('.objects-sheet');
  const draw = () => {
    const cur = state.currentObjectId;
    const many = state.objects.length > 1;
    const allT = totals(state.all);
    box.innerHTML = `
      <div class="menu-list card">
        ${many ? `<button class="menu-item obj-item ${cur === 'all' ? 'on' : ''}" data-pick="all">
          ${objectThumb({ id: 'all' }, 'sm')}
          <span><b>Все объекты</b><small>Общий баланс: ${esc(money(allT.balance))}</small></span>
          ${cur === 'all' ? icon('check', 'tick') : ''}
        </button>` : ''}
        ${state.objects.map((o) => {
          const t = objectTotals(o.id);
          const n = state.all.filter((x) => x.objectId === o.id).length;
          return `<div class="menu-item obj-item ${cur === o.id ? 'on' : ''}">
            <button class="obj-pick" data-pick="${esc(o.id)}">
              ${objectThumb(o, 'sm')}
              <span><b>${esc(o.name)}</b><small>${esc(money(t.balance))} · ${n} ${plural(n, 'операция', 'операции', 'операций')}</small></span>
              ${cur === o.id ? icon('check', 'tick') : ''}
            </button>
            <button class="icon-btn obj-edit" data-edit="${esc(o.id)}" aria-label="Изменить">${icon('edit')}</button>
          </div>`;
        }).join('')}
      </div>
      <button class="btn btn-light btn-block btn-lg" data-new>${icon('plus')} Добавить объект</button>`;
  };
  draw();
  box.addEventListener('click', async (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      await switchObject(pick.dataset.pick);
      sheet.close();
      app.refresh();
      toast(currentObject().name, 'ok');
      return;
    }
    const ed = e.target.closest('[data-edit]');
    if (ed) { editObject(state.objects.find((o) => o.id === ed.dataset.edit), draw); return; }
    if (e.target.closest('[data-new]')) editObject(null, draw);
  });
}

export function editObject(obj, onDone = () => {}) {
  const o = obj ? { ...obj } : { name: '', desc: '', photo: null };
  const sheet = openSheet({
    title: obj ? 'Объект' : 'Новый объект',
    body: `<form class="op-form">
      <div class="obj-photo-edit">${o.photo ? `<img src="${objectPhotoURL(o)}" alt="">` : icon('building')}</div>
      <div class="chips center"><button type="button" class="chip-btn" data-ph>${icon('camera')} Фото объекта</button><button type="button" class="chip-btn" data-rm ${o.photo ? '' : 'hidden'}>Убрать фото</button></div>
      <label class="field"><span class="field-label">Название</span><span class="input-wrap">${icon('building')}<input name="name" value="${esc(o.name)}" placeholder="Например, Дом на Ленина 12" maxlength="80"></span><span class="field-error" data-err></span></label>
      <label class="field"><span class="field-label">Описание</span><span class="input-wrap">${icon('note')}<input name="desc" value="${esc(o.desc || '')}" placeholder="Стройка частного дома" maxlength="120"></span></label>
      <button class="btn btn-primary btn-block btn-lg" type="submit">Сохранить</button>
      ${obj && state.objects.length > 1 ? `<button class="btn btn-danger-soft btn-block" type="button" data-del>${icon('trash')} Удалить объект</button>` : ''}
    </form>`,
  });
  const form = sheet.el.querySelector('form');
  const showPhoto = () => {
    form.querySelector('.obj-photo-edit').innerHTML = o.photo ? `<img src="${URL.createObjectURL(new Blob([o.photo], { type: 'image/jpeg' }))}" alt="">` : icon('building');
    form.querySelector('[data-rm]').hidden = !o.photo;
  };
  form.addEventListener('click', async (e) => {
    if (e.target.closest('[data-rm]')) { o.photo = null; showPhoto(); }
    if (e.target.closest('[data-ph]')) {
      const input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*';
      app.suspendLock(true);
      input.onchange = async () => {
        app.suspendLock(false);
        const f = input.files[0];
        if (!f) return;
        try { o.photo = (await processPhoto(f)).thumb; showPhoto(); } catch (err) { toast(err.message, 'err'); }
      };
      input.click();
    }
    if (e.target.closest('[data-del]')) {
      const n = state.all.filter((x) => x.objectId === obj.id).length;
      const yes = await confirmDialog({
        title: `Удалить «${obj.name}»?`,
        text: n ? `Вместе с объектом будут удалены ${n} ${plural(n, 'операция', 'операции', 'операций')} и их фото. Отменить нельзя — сначала сделайте резервную копию.` : 'Операций в этом объекте нет.',
        ok: 'Удалить', danger: true,
      });
      if (!yes) return;
      await deleteObject(obj.id);
      sheet.close(); onDone(); app.refresh();
      toast('Объект удалён', 'ok');
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    if (!name) { form.querySelector('[data-err]').textContent = 'Введите название объекта'; form.name.focus(); return; }
    o.name = name;
    o.desc = form.desc.value.trim();
    const saved = await saveObject(o);
    if (!obj) await switchObject(saved.id);
    sheet.close(); onDone(); app.refresh();
    toast(obj ? 'Объект сохранён' : `Объект «${saved.name}» добавлен`, 'ok');
  });
}
