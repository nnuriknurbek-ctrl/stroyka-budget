// Точка входа: загрузка данных, PIN-код, навигация между разделами.
import { openDB, clearAll } from './db.js';
import { state, loadAll } from './data.js';
import { setCurrency, revokeAllPhotoURLs } from './utils.js';
import { icon, closeAllSheets, toast, confirmDialog, fitNumbers } from './ui.js';
import { hasPin, setPin, verifyPin } from './security.js';

export const app = {
  version: '1.0.0',
  current: 'home',
  params: {},
  locked: false,
  lockSuspended: false,
  hiddenAt: 0,
  go, refresh, addOperation, lock, applyTheme, suspendLock, reload,
};

const TABS = [
  ['home', 'Главная', 'home'],
  ['history', 'История', 'list'],
  ['reports', 'Отчёты', 'chart'],
  ['receipts', 'Чеки', 'receipt'],
  ['more', 'Ещё', 'more'],
];

let views = null;
async function loadViews() {
  if (views) return views;
  const [home, history, reports, receipts, more, operation] = await Promise.all([
    import('./views/home.js'), import('./views/history.js'), import('./views/reports.js'),
    import('./views/receipts.js'), import('./views/more.js'), import('./views/operation.js'),
  ]);
  views = {
    home: home.renderHome, history: history.renderHistory, reports: reports.renderReports,
    receipts: receipts.renderReceipts, more: more.renderMore,
    form: operation.openOperationForm, detail: operation.openOperationDetail,
  };
  return views;
}

function renderTabbar() {
  const nav = document.getElementById('tabbar');
  nav.innerHTML = TABS.map(([id, label, ic]) => `
    <button class="tab ${id === app.current ? 'active' : ''}" data-tab="${id}" aria-label="${label}">
      ${icon(ic)}<span>${label}</span>
    </button>`).join('');
}

function go(view, params = {}) {
  app.current = view;
  app.params = params;
  const hash = '#' + view;
  if (location.hash !== hash) history.replaceState(null, '', hash);
  render(true);
}

async function render(scrollTop = false) {
  const v = await loadViews();
  const root = document.getElementById('view');
  renderTabbar();
  root.className = 'view view-' + app.current;
  root.classList.remove('enter');
  void root.offsetWidth;
  root.classList.add('enter');
  await v[app.current](root, app.params);
  fitNumbers(root);
  app.params = {};
  if (scrollTop) window.scrollTo(0, 0);
}

function refresh() {
  const y = window.scrollY;
  const root = document.getElementById('view');
  Promise.resolve(views && views[app.current](root, {})).then(() => { fitNumbers(root); window.scrollTo(0, y); });
}

async function addOperation(type = 'expense') {
  const v = await loadViews();
  v.form({ type });
}

function applyTheme() {
  const t = state.settings.theme || 'light';
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#0B1220' : '#F4F6FB');
}

function suspendLock(on) { app.lockSuspended = on; }

async function lock() {
  if (app.locked) return;
  app.locked = true;
  closeAllSheets();
  document.body.classList.add('is-locked');
  const { pinScreen } = await import('./views/lock.js');
  await pinScreen({
    limitAttempts: true,
    steps: [{ title: 'Введите PIN-код', sub: state.settings.objectName || 'Стройка Бюджет', check: async (pin) => (await verifyPin(pin)) || 'Неверный PIN-код' }],
    onForgot: async (finish) => {
      const yes = await confirmDialog({
        title: 'Забыли PIN-код?',
        text: 'Восстановить PIN нельзя — он нигде не хранится в открытом виде. Можно только удалить все данные на устройстве и начать заново (затем восстановить их из резервной копии).',
        ok: 'Удалить данные', danger: true,
      });
      if (!yes) return;
      await clearAll();
      localStorage.clear();
      location.reload();
    },
  });
  app.locked = false;
  document.body.classList.remove('is-locked');
}

async function reload() {
  revokeAllPhotoURLs();
  closeAllSheets();
  await loadAll();
  setCurrency(state.settings.currency || '₽');
  applyTheme();
  render(true);
}

async function onboarding() {
  const { pinScreen, setupSteps } = await import('./views/lock.js');
  document.body.classList.add('is-locked');
  const welcome = document.createElement('div');
  welcome.className = 'welcome';
  welcome.innerHTML = `
    <div class="welcome-card">
      <img src="icons/icon-192.png" alt="" class="welcome-logo">
      <h1>Стройка Бюджет</h1>
      <p>Учёт поступлений и расходов на стройке. Чеки, отчёты и баланс — всегда под рукой, даже без интернета.</p>
      <ul>
        <li>${icon('lock')}<span>Данные защищены PIN-кодом</span></li>
        <li>${icon('storage')}<span>Всё хранится только на вашем iPhone</span></li>
        <li>${icon('receipt')}<span>Фото чеков прямо с камеры</span></li>
      </ul>
      <button class="btn btn-yellow btn-block btn-lg" data-start>Начать</button>
    </div>`;
  document.getElementById('lock').appendChild(welcome);
  document.getElementById('lock').classList.add('show');
  await new Promise((r) => welcome.querySelector('[data-start]').addEventListener('click', r, { once: true }));
  welcome.remove();
  await pinScreen({ steps: setupSteps(setPin) });
  document.body.classList.remove('is-locked');
  toast('PIN-код установлен', 'ok');
}

function setupLockOnHide() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      app.hiddenAt = Date.now();
    } else if (app.hiddenAt && !app.locked) {
      const limit = (state.settings.autoLock ?? 60) * 1000;
      const away = Date.now() - app.hiddenAt;
      app.hiddenAt = 0;
      if (app.lockSuspended) return;
      if (away >= limit) lock();
    }
  });
  // pageshow для возврата из bfcache
  window.addEventListener('pageshow', (e) => { if (e.persisted && !app.locked) lock(); });
}

async function init() {
  try {
    await openDB();
  } catch (e) {
    document.getElementById('view').innerHTML = `<div class="fatal"><h2>Не удалось открыть хранилище</h2><p>${String(e.message || e)}</p><p>Отключите режим «Частный доступ» в Safari и откройте приложение снова.</p></div>`;
    return;
  }
  await loadAll();
  setCurrency(state.settings.currency || '₽');
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

  // Просим браузер не удалять данные при нехватке места
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  const h = location.hash.replace('#', '');
  if (TABS.some((t) => t[0] === h)) app.current = h;
  window.addEventListener('resize', () => fitNumbers(document.getElementById('view')));

  document.getElementById('tabbar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) go(b.dataset.tab, b.dataset.tab === 'history' ? { type: 'all' } : {});
  });
  document.getElementById('view').addEventListener('click', async (e) => {
    const op = e.target.closest('[data-op]');
    if (op) { (await loadViews()).detail(op.dataset.op); return; }
    const g = e.target.closest('[data-go]');
    if (g && g.tagName === 'BUTTON') go(g.dataset.go);
  });
  window.addEventListener('hashchange', () => {
    const v = location.hash.replace('#', '');
    if (TABS.some((t) => t[0] === v) && v !== app.current) go(v);
  });

  await loadViews();
  await render();
  document.getElementById('splash')?.classList.add('hide');
  setTimeout(() => document.getElementById('splash')?.remove(), 500);

  if (await hasPin()) await lock();
  else await onboarding();
  setupLockOnHide();
  registerSW();
}

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('service-worker.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('Доступно обновление — перезапустите приложение');
      });
    });
  }).catch((e) => console.warn('SW:', e));
}

window.addEventListener('error', (e) => console.error('Ошибка:', e.message));
window.addEventListener('unhandledrejection', (e) => console.error('Ошибка:', e.reason));

init();

