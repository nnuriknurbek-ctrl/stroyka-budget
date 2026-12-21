// Форма добавления/редактирования операции и карточка операции.
import { state, INCOME_METHODS, categoryById, saveOperation, removeOperation, photosForOp, opTitle, defaultObjectId, objectById } from '../data.js';
import { esc, money, today, parseAmount, formatAmountInput, formatNumber, fullDate, processPhoto, photoURL, revokePhotoURLs, uid, getCurrency, haptic, timeOf } from '../utils.js';
import { icon, openSheet, toast, confirmDialog, openViewer, fitNumbers } from '../ui.js';
import { catBadge, segmented } from '../components.js';
import { app } from '../app.js';

function uniqueValues(field, type) {
  const seen = new Map();
  for (const o of state.all) {
    if (type && o.type !== type) continue;
    const v = (o[field] || '').trim();
    if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v);
  }
  return [...seen.values()].slice(0, 50);
}

/** Открывает форму. op — существующая операция для редактирования или { type } для новой. */
export async function openOperationForm(op = {}) {
  const editing = !!op.id;
  const draft = {
    type: op.type || 'expense',
    party: op.party || '',
    purpose: op.purpose || '',
    amount: op.amount ? formatAmountInput(formatNumber(op.amount).replace(/\s/g, '')) : '',
    categoryId: op.categoryId || (state.categories[0] && state.categories[0].id) || '',
    method: op.method || INCOME_METHODS[0],
    date: op.date || today(),
    comment: op.comment || '',
    objectId: op.objectId || defaultObjectId(),
  };
  const existingPhotos = editing ? await photosForOp(op) : [];
  const newPhotos = []; // { id, type, data, thumb, w, h, createdAt, previewUrl }
  const removed = new Set();

  const sheet = openSheet({
    title: editing ? 'Редактирование' : 'Новая операция',
    full: true,
    cls: 'op-form-sheet',
    body: `<form class="op-form" novalidate autocomplete="off">
      ${editing ? '' : segmented('type', [['income', 'Поступление'], ['expense', 'Расход']], draft.type)}
      <div class="type-fields"></div>
      <div class="form-footer"><button type="submit" class="btn btn-primary btn-block btn-lg">${icon('check')} Сохранить</button></div>
    </form>`,
    onClose: () => newPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl)),
  });
  const form = sheet.el.querySelector('form');
  const fields = form.querySelector('.type-fields');

  const readDraft = () => {
    const f = new FormData(form);
    for (const k of ['party', 'purpose', 'amount', 'categoryId', 'method', 'date', 'comment', 'objectId']) if (f.has(k)) draft[k] = f.get(k);
  };

  const photosHtml = () => {
    const ex = existingPhotos.filter((p) => !removed.has(p.id)).map((p) => `
      <div class="ph-tile"><img src="${photoURL(p)}" alt="" data-view="${esc(p.id)}"><button type="button" class="ph-del" data-del-ex="${esc(p.id)}" aria-label="Удалить фото">${icon('close')}</button></div>`).join('');
    const nw = newPhotos.map((p) => `
      <div class="ph-tile"><img src="${p.previewUrl}" alt="" data-view-new="${esc(p.id)}"><button type="button" class="ph-del" data-del-new="${esc(p.id)}" aria-label="Удалить фото">${icon('close')}</button></div>`).join('');
    return `${ex}${nw}
      <button type="button" class="ph-add" data-pick="camera">${icon('camera')}<span>Камера</span></button>
      <button type="button" class="ph-add" data-pick="gallery">${icon('image')}<span>Галерея</span></button>`;
  };

  const render = () => {
    const isIncome = draft.type === 'income';
    const parties = uniqueValues('party', draft.type);
    const purposes = uniqueValues('purpose', 'expense');
    fields.innerHTML = `
      ${state.objects.length > 1 ? `<div class="field">
        <span class="field-label">Объект</span>
        <div class="chips">${state.objects.map((ob) => `<label class="chip chip-obj"><input type="radio" name="objectId" value="${esc(ob.id)}" ${ob.id === draft.objectId ? 'checked' : ''}><span>${icon('building', 'ic-xs')} ${esc(ob.name)}</span></label>`).join('')}</div>
      </div>` : ''}
      <label class="field">
        <span class="field-label">${isIncome ? 'От кого получены деньги' : 'Кому переданы деньги'}</span>
        <span class="input-wrap">${icon('user')}<input name="party" list="dl-party" value="${esc(draft.party)}" placeholder="${isIncome ? 'Например, Заказчик Иванов' : 'Например, ООО «СтройМир»'}" enterkeyhint="next" maxlength="120"></span>
        <datalist id="dl-party">${parties.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
      </label>
      ${isIncome ? '' : `
      <label class="field">
        <span class="field-label">На что потрачены</span>
        <span class="input-wrap">${icon('tag')}<input name="purpose" list="dl-purpose" value="${esc(draft.purpose)}" placeholder="Например, Цемент М500, 20 мешков" enterkeyhint="next" maxlength="160"></span>
        <datalist id="dl-purpose">${purposes.map((v) => `<option value="${esc(v)}">`).join('')}</datalist>
      </label>`}
      <label class="field">
        <span class="field-label">Сумма</span>
        <span class="input-wrap amount-wrap ${isIncome ? 'in' : 'out'}"><b class="cur">${esc(getCurrency())}</b><input name="amount" inputmode="decimal" value="${esc(draft.amount)}" placeholder="0" required></span>
        <span class="field-error" data-err="amount"></span>
      </label>
      ${isIncome ? `
      <div class="field">
        <span class="field-label">Способ получения</span>
        <div class="chips">${INCOME_METHODS.map((m) => `<label class="chip"><input type="radio" name="method" value="${esc(m)}" ${m === draft.method ? 'checked' : ''}><span>${esc(m)}</span></label>`).join('')}</div>
      </div>` : `
      <div class="field">
        <span class="field-label">Категория</span>
        <div class="cat-grid">${state.categories.map((c) => `<label class="cat-opt"><input type="radio" name="categoryId" value="${esc(c.id)}" ${c.id === draft.categoryId ? 'checked' : ''}>${catBadge(c, 'sm')}<span>${esc(c.name)}</span></label>`).join('')}</div>
        <span class="field-error" data-err="categoryId"></span>
      </div>`}
      <label class="field">
        <span class="field-label">Дата</span>
        <span class="input-wrap">${icon('calendar')}<input type="date" name="date" value="${esc(draft.date)}" required max="2100-12-31"></span>
      </label>
      <label class="field">
        <span class="field-label">Комментарий</span>
        <span class="input-wrap textarea-wrap">${icon('note')}<textarea name="comment" rows="2" maxlength="500" placeholder="Необязательно">${esc(draft.comment)}</textarea></span>
      </label>
      <div class="field">
        <span class="field-label">${isIncome ? 'Фото документа' : 'Фото чека или квитанции'} <em>(необязательно)</em></span>
        <div class="photo-grid">${photosHtml()}</div>
      </div>`;
  };
  render();

  const refreshPhotos = () => { fields.querySelector('.photo-grid').innerHTML = photosHtml(); };

  form.addEventListener('click', (e) => {
    const seg = e.target.closest('[data-seg="type"] button');
    if (seg) {
      readDraft();
      draft.type = seg.dataset.v;
      const s = form.querySelector('[data-seg]');
      s.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === seg));
      s.style.setProperty('--i', draft.type === 'income' ? 0 : 1);
      haptic();
      render();
      return;
    }
    const pick = e.target.closest('[data-pick]');
    if (pick) { pickPhotos(pick.dataset.pick); return; }
    const delEx = e.target.closest('[data-del-ex]');
    if (delEx) { removed.add(delEx.dataset.delEx); refreshPhotos(); return; }
    const delNew = e.target.closest('[data-del-new]');
    if (delNew) {
      const i = newPhotos.findIndex((p) => p.id === delNew.dataset.delNew);
      if (i >= 0) { URL.revokeObjectURL(newPhotos[i].previewUrl); newPhotos.splice(i, 1); }
      refreshPhotos();
      return;
    }
    const v = e.target.closest('[data-view],[data-view-new]');
    if (v) {
      const items = [
        ...existingPhotos.filter((p) => !removed.has(p.id)).map((p) => ({ id: p.id, src: photoURL(p, 'data') })),
        ...newPhotos.map((p) => ({ id: p.id, src: p.previewUrl })),
      ];
      const id = v.dataset.view || v.dataset.viewNew;
      openViewer(items, Math.max(0, items.findIndex((x) => x.id === id)));
    }
  });

  form.addEventListener('input', (e) => {
    if (e.target.name === 'amount') {
      const el = e.target;
      const before = el.value;
      const caretFromEnd = before.length - (el.selectionStart ?? before.length);
      el.value = formatAmountInput(before);
      const pos = Math.max(0, el.value.length - caretFromEnd);
      try { el.setSelectionRange(pos, pos); } catch (_) {}
      form.querySelector('[data-err="amount"]').textContent = '';
    }
  });

  function pickPhotos(kind) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (kind === 'camera') input.setAttribute('capture', 'environment');
    else input.multiple = true;
    input.style.display = 'none';
    document.body.appendChild(input);
    app.suspendLock(true);
    input.addEventListener('change', async () => {
      const files = [...(input.files || [])];
      input.remove();
      app.suspendLock(false);
      if (!files.length) return;
      const grid = fields.querySelector('.photo-grid');
      grid.classList.add('loading');
      for (const f of files) {
        try {
          const p = await processPhoto(f);
          const blob = new Blob([p.thumb], { type: 'image/jpeg' });
          newPhotos.push({ ...p, id: uid(), createdAt: Date.now(), previewUrl: URL.createObjectURL(blob) });
        } catch (err) {
          toast('Не удалось добавить фото: ' + err.message, 'err');
        }
      }
      grid.classList.remove('loading');
      refreshPhotos();
    });
    // если выбор отменён, снимаем паузу блокировки при возвращении фокуса
    window.addEventListener('focus', () => setTimeout(() => app.suspendLock(false), 1500), { once: true });
    input.click();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    readDraft();
    const amount = parseAmount(draft.amount);
    let ok = true;
    if (!Number.isFinite(amount) || amount <= 0) {
      form.querySelector('[data-err="amount"]').textContent = 'Укажите сумму больше нуля';
      form.querySelector('[name="amount"]').focus();
      ok = false;
    }
    if (draft.type === 'expense' && !draft.categoryId) {
      form.querySelector('[data-err="categoryId"]').textContent = 'Выберите категорию';
      ok = false;
    }
    if (!draft.date) draft.date = today();
    if (!ok) { haptic(); return; }
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    try {
      const rec = {
        ...(editing ? op : {}),
        type: draft.type,
        party: draft.party.trim(),
        amount,
        date: draft.date,
        comment: draft.comment.trim(),
        objectId: draft.objectId || defaultObjectId(),
      };
      if (draft.type === 'income') { rec.method = draft.method; delete rec.categoryId; delete rec.purpose; }
      else { rec.categoryId = draft.categoryId; rec.purpose = draft.purpose.trim(); delete rec.method; }
      const photos = newPhotos.map(({ previewUrl, ...p }) => p);
      await saveOperation(rec, photos, [...removed]);
      removed.forEach(revokePhotoURLs);
      haptic();
      toast(editing ? 'Изменения сохранены' : (draft.type === 'income' ? 'Поступление добавлено' : 'Расход добавлен'), 'ok');
      sheet.close();
      app.refresh();
    } catch (err) {
      console.error(err);
      toast('Ошибка сохранения: ' + (err.message || err), 'err');
      btn.disabled = false;
    }
  });
}

/** Карточка операции с фото, редактированием и удалением. */
export async function openOperationDetail(id) {
  const o = state.all.find((x) => x.id === id);
  if (!o) { toast('Операция не найдена', 'err'); return; }
  const photos = await photosForOp(o);
  const isIncome = o.type === 'income';
  const cat = categoryById(o.categoryId);
  const rows = [
    [isIncome ? 'От кого' : 'Кому', o.party],
    !isIncome && ['На что', o.purpose],
    !isIncome && ['Категория', `${cat.icon} ${cat.name}`],
    isIncome && ['Способ получения', o.method],
    state.objects.length > 1 && ['Объект', objectById(o.objectId)?.name],
    ['Дата', fullDate(o.date)],
    ['Комментарий', o.comment],
    ['Добавлено', new Date(o.createdAt).toLocaleDateString('ru-RU') + ' в ' + timeOf(o.createdAt)],
  ].filter((r) => r && r[1]);
  const sheet = openSheet({
    title: isIncome ? 'Поступление' : 'Расход',
    body: `<div class="detail">
      <div class="detail-hero ${isIncome ? 'in' : 'out'}">
        <span class="detail-ic">${icon(isIncome ? 'down' : 'up')}</span>
        <div class="detail-amt">${isIncome ? '+' : '−'}${esc(money(o.amount))}</div>
        <div class="detail-title">${esc(opTitle(o))}</div>
      </div>
      <dl class="detail-list">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      ${photos.length ? `<h4 class="detail-sub">${isIncome ? 'Документы' : 'Чеки'} · ${photos.length}</h4>
      <div class="photo-grid">${photos.map((p, i) => `<div class="ph-tile"><img src="${photoURL(p)}" alt="Фото" data-i="${i}"></div>`).join('')}</div>` : ''}
      <div class="detail-actions">
        <button class="btn btn-light" data-a="edit">${icon('edit')} Изменить</button>
        <button class="btn btn-danger-soft" data-a="delete">${icon('trash')} Удалить</button>
      </div>
    </div>`,
  });
  requestAnimationFrame(() => fitNumbers(sheet.el));
  sheet.el.addEventListener('click', async (e) => {
    const img = e.target.closest('img[data-i]');
    if (img) {
      openViewer(photos.map((p) => ({ src: photoURL(p, 'data'), caption: opTitle(o), sub: `${fullDate(o.date)} · ${money(o.amount)}` })), Number(img.dataset.i));
      return;
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'edit') { sheet.close(); openOperationForm(o); }
    if (a === 'delete') {
      const yes = await confirmDialog({
        title: 'Удалить операцию?',
        text: `${opTitle(o)} на сумму ${money(o.amount)}${photos.length ? ` и ${photos.length} фото` : ''} будут удалены без возможности восстановления.`,
        ok: 'Удалить', danger: true,
      });
      if (!yes) return;
      await removeOperation(o.id);
      photos.forEach((p) => revokePhotoURLs(p.id));
      sheet.close();
      toast('Операция удалена', 'ok');
      app.refresh();
    }
  });
}
