/* assets/js/ui/overlay.js — шторка (детали/форма) и всплывающие уведомления с отменой */
(function (SM) {
  'use strict';
  const U = SM.U;
  let lastFocus = null;
  const api = {
    open(title, body, foot) {
      lastFocus = document.activeElement;
      U.$('#shTitle').textContent = title;
      U.$('#shBody').innerHTML = body;
      U.$('#shFoot').innerHTML = foot || '';
      U.$('#shBody').scrollTop = 0;
      U.$('#scrim').classList.add('on'); U.$('#sheet').classList.add('on');
      document.body.classList.add('lock');
      setTimeout(() => { const f = U.$('#shBody').querySelector('input,button'); if (f && innerWidth >= 900) f.focus(); }, 120);
    },
    close() {
      U.$('#scrim').classList.remove('on'); U.$('#sheet').classList.remove('on');
      document.body.classList.remove('lock');
      if (SM.ShiftForm) SM.ShiftForm.reset();
      if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
    },
    isOpen() { return U.$('#sheet').classList.contains('on'); },
    toast(title, sub, tone, action) {
      const col = { ok: 'var(--ok)', warn: 'var(--wn)', danger: 'var(--dg)', info: 'var(--km)' }[tone] || 'var(--cl)';
      const ic = { ok: 'check', warn: 'warn', danger: 'trash', info: 'info' }[tone] || 'check';
      const el = document.createElement('div');
      el.className = 'toast'; el.style.setProperty('--tc', col);
      el.innerHTML = '<span class="ti2">' + SM.Ico(ic, 15) + '</span><span class="tt">' + U.esc(title) +
        (sub ? '<small>' + U.esc(sub) + '</small>' : '') + '</span>' +
        (action ? '<button class="tact">' + U.esc(action.label) + '</button>' : '');
      U.$('#toasts').appendChild(el);
      let done = false;
      const kill = () => { if (done) return; done = true; el.classList.add('out'); setTimeout(() => el.remove(), 260); };
      if (action) el.querySelector('.tact').onclick = () => { action.fn(); kill(); };
      const t = setTimeout(kill, action ? 6500 : 3600);
      el.onclick = e => { if (!e.target.closest('.tact')) { clearTimeout(t); kill(); } };
    }
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && api.isOpen()) api.close();
    if (e.key === 'Tab' && api.isOpen()) {
      const f = U.$$('#sheet button:not([disabled]),#sheet input,#sheet select,#sheet textarea').filter(x => x.offsetParent !== null);
      if (!f.length) return;
      const a = f[0], b = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
      else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
    }
  });
  SM.Overlay = api;
})(window.SM = window.SM || {});