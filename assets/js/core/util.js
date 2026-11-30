/* assets/js/core/util.js — форматирование, даты, DOM. Без зависимостей. */
(function (SM) {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad = n => String(n).padStart(2, '0');
  const NF = (d = 0) => new Intl.NumberFormat('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });
  const num = (v, d = 0) => NF(d).format(Number(v) || 0);
  const money = v => num(Math.round(v)) + ' ₽';
  const moneyX = v => num(v, Math.abs(v % 1) > 0.004 ? 2 : 0) + ' ₽';
  const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v));
  const compact = v => v >= 1e6 ? num(v / 1e6, 1) + 'М' : v >= 1000 ? num(v / 1000, v >= 1e4 ? 0 : 1) + 'к' : num(v);
  const dur = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' ч ' + pad(m % 60) + ' м'; };
  const clock = h => { const m = Math.round(h * 60); return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };

  const MON = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const MG = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const pd = s => { const p = String(s).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); };
  const addD = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const lastD = (y, m) => new Date(y, m + 1, 0).getDate();
  const wi = d => (d.getDay() + 6) % 7;
  const full = s => { const d = pd(s); return d.getDate() + ' ' + MG[d.getMonth()] + ', ' + WD[wi(d)]; };
  const short = s => { const d = pd(s); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1); };
  const nowTime = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const TODAY = iso(new Date());

  function mulberry(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function download(name, text, mime) {
    const b = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1500);
  }
  const buzz = ms => { try { if (navigator.vibrate && SM.Store.state.prefs.motion) navigator.vibrate(ms); } catch (e) {} };

  SM.U = { $, $$, esc, uid, clamp, pad, num, money, moneyX, signed, compact, dur, clock, MON, MG, WD, iso, pd, addD, lastD, wi, full, short, nowTime, TODAY, mulberry, download, buzz };
})(window.SM = window.SM || {});