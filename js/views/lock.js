// Экран PIN-кода: создание, вход, смена.
import { icon } from '../ui.js';
import { haptic } from '../utils.js';

const PIN_LEN = 4;
const FAIL_KEY = 'sb_pin_fail';

function failState() {
  try { return JSON.parse(localStorage.getItem(FAIL_KEY)) || { n: 0, until: 0 }; } catch (_) { return { n: 0, until: 0 }; }
}
function setFail(s) { try { localStorage.setItem(FAIL_KEY, JSON.stringify(s)); } catch (_) {} }

/**
 * Показывает экран ввода PIN.
 * steps: [{ title, sub, check: async (pin, ctx) => true | 'текст ошибки' }]
 * Возвращает Promise, который резолвится после успешного прохождения всех шагов.
 */
export function pinScreen({ steps, cancellable = false, onForgot = null, limitAttempts = false, container }) {
  return new Promise((resolve) => {
    const host = container || document.getElementById('lock');
    const el = document.createElement('div');
    el.className = 'pin-screen';
    el.innerHTML = `
      <div class="pin-top">
        ${cancellable ? `<button class="icon-btn light pin-cancel" aria-label="Отмена">${icon('close')}</button>` : ''}
        <div class="pin-logo">${icon('lock')}</div>
        <h2 class="pin-title"></h2>
        <p class="pin-sub"></p>
        <div class="pin-dots">${'<i></i>'.repeat(PIN_LEN)}</div>
        <p class="pin-err" aria-live="polite"></p>
      </div>
      <div class="pin-pad">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-k="${n}">${n}<small>${['', 'АБВГ', 'ДЕЖЗ', 'ИЙКЛ', 'МНОП', 'РСТУ', 'ФХЦЧ', 'ШЩЪЫ', 'ЬЭЮЯ'][n - 1]}</small></button>`).join('')}
        <button class="pin-aux" data-forgot>${onForgot ? 'Забыли?' : ''}</button>
        <button data-k="0">0</button>
        <button class="pin-aux" data-k="del" aria-label="Стереть">${icon('backspace')}</button>
      </div>`;
    host.appendChild(el);
    host.classList.add('show');
    requestAnimationFrame(() => el.classList.add('open'));

    let step = 0;
    let pin = '';
    let busy = false;
    const ctx = {};
    const dots = el.querySelectorAll('.pin-dots i');
    const err = el.querySelector('.pin-err');

    const showStep = () => {
      el.querySelector('.pin-title').textContent = steps[step].title;
      el.querySelector('.pin-sub').textContent = steps[step].sub || '';
      pin = '';
      paint();
    };
    const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const finish = (val) => {
      el.classList.remove('open');
      setTimeout(() => { el.remove(); if (!host.children.length) host.classList.remove('show'); }, 280);
      document.removeEventListener('keydown', onKey);
      resolve(val);
    };
    const lockedFor = () => Math.max(0, Math.ceil((failState().until - Date.now()) / 1000));
    let timer = null;
    const showLockout = () => {
      const s = lockedFor();
      if (!s) { if (timer) { err.textContent = ''; clearInterval(timer); timer = null; } return false; }
      err.textContent = `Слишком много попыток. Подождите ${s} с`;
      if (!timer) timer = setInterval(showLockout, 1000);
      return true;
    };
    if (limitAttempts) showLockout();

    const submit = async () => {
      busy = true;
      const res = await steps[step].check(pin, ctx);
      busy = false;
      if (res === true) {
        if (limitAttempts) setFail({ n: 0, until: 0 });
        haptic();
        if (step < steps.length - 1) { step++; err.textContent = ''; showStep(); }
        else finish(true);
      } else {
        el.querySelector('.pin-dots').classList.add('shake');
        try { navigator.vibrate && navigator.vibrate([40, 40, 40]); } catch (_) {}
        setTimeout(() => el.querySelector('.pin-dots').classList.remove('shake'), 450);
        err.textContent = typeof res === 'string' ? res : (res && res.msg) || 'Неверный PIN-код';
        if (limitAttempts) {
          const f = failState();
          f.n += 1;
          if (f.n >= 5) f.until = Date.now() + Math.min(300, 30 * Math.pow(2, f.n - 5)) * 1000;
          setFail(f);
          showLockout();
        }
        if (res && typeof res === 'object' && res.toStep !== undefined) step = res.toStep;
        setTimeout(showStep, 350);
      }
    };

    const press = (k) => {
      if (busy) return;
      if (limitAttempts && lockedFor()) { showLockout(); return; }
      if (k === 'del') { pin = pin.slice(0, -1); paint(); return; }
      if (pin.length >= PIN_LEN) return;
      pin += k;
      haptic();
      paint();
      if (pin.length === PIN_LEN) setTimeout(submit, 120);
    };
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
      else if (e.key === 'Escape' && cancellable) finish(false);
    };
    document.addEventListener('keydown', onKey);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('pin-cancel')) return finish(false);
      if (b.dataset.forgot !== undefined) { if (onForgot) onForgot(finish); return; }
      if (b.dataset.k) press(b.dataset.k);
    });
    showStep();
  });
}

export function setupSteps(setPinFn) {
  return [
    { title: 'Придумайте PIN-код', sub: '4 цифры для входа в приложение', check: async (pin, ctx) => { ctx.first = pin; return true; } },
    {
      title: 'Повторите PIN-код', sub: 'Чтобы не ошибиться',
      check: async (pin, ctx) => {
        if (pin !== ctx.first) return { msg: 'PIN-коды не совпали. Попробуйте снова', toStep: 0 };
        await setPinFn(pin);
        return true;
      },
    },
  ];
}

