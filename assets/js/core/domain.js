/* assets/js/core/domain.js — вся предметная логика: расчёт смены, периоды, агрегаты, выборки */
(function (SM) {
  'use strict';
  const U = SM.U, S = SM.Store;

  const TYPES = {
    clients: { n: 'Клиенты', c: 'var(--cl)', t: 'var(--tcl)' },
    tt: { n: 'ТТ', c: 'var(--tt)', t: 'var(--ttt)' },
    mixed: { n: 'Смешанная', c: 'var(--mx)', t: 'var(--tmx)' }
  };
  const minutes = (a, b) => {
    const p = t => { const x = String(t || '').split(':'); return (+x[0] || 0) * 60 + (+x[1] || 0); };
    let s = p(a), e = p(b); if (e <= s) e += 1440; return e - s;
  };

  /* Оплата считается по ПЛАНОВОМУ километражу. Факт — только для статистики расхождения. */
  function calc(s) {
    const R = S.state.rates, P = S.state.prefs;
    const clients = s.type === 'tt' ? 0 : (+s.clients || 0);
    const tt = s.type === 'clients' ? 0 : (+s.tt || 0);
    const hasTime = !!(s.start && s.end);
    const hours = hasTime ? minutes(s.start, s.end) / 60 : 0;
    const kmPlan = s.kmPlan == null ? null : (P.roundKm ? Math.round(s.kmPlan) : s.kmPlan);
    const kmFact = s.kmFact == null ? null : (P.roundKm ? Math.round(s.kmFact) : s.kmFact);
    const payC = clients * R.client, payT = tt * R.tt, payK = (kmPlan || 0) * R.km;
    const total = payC + payT + payK;
    const hasDelta = kmPlan != null && kmFact != null;
    return {
      clients, tt, orders: clients + tt, hasTime, hours, kmPlan, kmFact,
      payC, payT, payK, total,
      delta: hasDelta ? kmFact - kmPlan : null,
      deltaPct: hasDelta && kmPlan > 0 ? (kmFact - kmPlan) / kmPlan * 100 : null,
      perHour: hasTime && hours > 0 ? total / hours : 0,
      open: s.status === 'open',
      overnight: hasTime && minutes(s.start, s.end) > 0 && (() => { const p = t => { const x = t.split(':'); return +x[0] * 60 + +x[1]; }; return p(s.end) <= p(s.start); })(),
      filled: hasTime && kmPlan != null && kmFact != null
    };
  }
  function openHours(s) {
    if (!s.start) return 0;
    const p = s.start.split(':'), d = U.pd(s.date);
    d.setHours(+p[0], +p[1], 0, 0);
    return Math.max(0, (Date.now() - d.getTime()) / 3600000);
  }
  function agg(list) {
    const a = { n: list.length, clients: 0, tt: 0, orders: 0, hours: 0, timedN: 0, timedMoney: 0, kmPlan: 0, planN: 0, kmFact: 0, factN: 0, delta: 0, deltaN: 0, payC: 0, payT: 0, payK: 0, total: 0, open: 0, days: new Set() };
    list.forEach(s => {
      const c = calc(s);
      a.clients += c.clients; a.tt += c.tt; a.orders += c.orders;
      a.payC += c.payC; a.payT += c.payT; a.payK += c.payK; a.total += c.total;
      if (c.hasTime) { a.hours += c.hours; a.timedN++; a.timedMoney += c.total; }
      if (c.kmPlan != null) { a.kmPlan += c.kmPlan; a.planN++; }
      if (c.kmFact != null) { a.kmFact += c.kmFact; a.factN++; }
      if (c.delta != null) { a.delta += c.delta; a.deltaN++; }
      if (c.open) a.open++;
      a.days.add(s.date);
    });
    a.perHour = a.hours > 0 ? a.timedMoney / a.hours : 0;
    a.perShift = a.n ? a.total / a.n : 0;
    a.dayCount = a.days.size;
    a.perDay = a.dayCount ? a.total / a.dayCount : 0;
    a.deltaPct = a.deltaN && a.kmPlan ? a.delta / a.kmPlan * 100 : 0;
    return a;
  }
  function range() {
    const ui = S.ui;
    if (ui.mode === 'custom') {
      let a = ui.from, b = ui.to; if (a > b) { const t = a; a = b; b = t; }
      return { from: a, to: b, label: U.short(a) + ' — ' + U.short(b) };
    }
    const y = ui.y, m = ui.m, ld = U.lastD(y, m);
    if (ui.mode === 'first') return { from: U.iso(new Date(y, m, 1)), to: U.iso(new Date(y, m, 15)), label: '1–15 ' + U.MON[m] + ' ' + y };
    if (ui.mode === 'second') return { from: U.iso(new Date(y, m, 16)), to: U.iso(new Date(y, m, ld)), label: '16–' + ld + ' ' + U.MON[m] + ' ' + y };
    return { from: U.iso(new Date(y, m, 1)), to: U.iso(new Date(y, m, ld)), label: U.MON[m] + ' ' + y };
  }
  function prevRange(r) {
    const ui = S.ui;
    if (ui.mode === 'custom') { const a = U.pd(r.from), b = U.pd(r.to), n = Math.round((b - a) / 864e5) + 1; return { from: U.iso(U.addD(a, -n)), to: U.iso(U.addD(a, -1)) }; }
    const d = new Date(ui.y, ui.m - 1, 1), y = d.getFullYear(), m = d.getMonth(), ld = U.lastD(y, m);
    if (ui.mode === 'first') return { from: U.iso(new Date(y, m, 1)), to: U.iso(new Date(y, m, 15)) };
    if (ui.mode === 'second') return { from: U.iso(new Date(y, m, 16)), to: U.iso(new Date(y, m, ld)) };
    return { from: U.iso(new Date(y, m, 1)), to: U.iso(new Date(y, m, ld)) };
  }
  const inR = (s, r) => s.date >= r.from && s.date <= r.to;
  const byUser = (s, u) => u === 'all' || s.userId === u;
  const periodShifts = r => S.state.shifts.filter(s => inR(s, r) && byUser(s, S.ui.user));
  const expected = (r, userId) => agg(S.state.shifts.filter(s => inR(s, r) && byUser(s, userId))).total;
  const userOf = id => S.state.users.find(u => u.id === id) || S.state.users[0];
  const ini = n => (n || '?').trim().charAt(0).toUpperCase();
  const openShifts = () => S.state.shifts.filter(s => s.status === 'open').sort((a, b) => (a.date < b.date ? 1 : -1));

  function journal() {
    const ui = S.ui, r = range();
    let l = periodShifts(r);
    if (ui.type !== 'all') l = l.filter(s => s.type === ui.type);
    if (ui.onlyOpen) l = l.filter(s => s.status === 'open');
    if (ui.day) l = l.filter(s => s.date === ui.day);
    const q = ui.q.trim().toLowerCase();
    if (q) l = l.filter(s => (s.date + ' ' + U.full(s.date) + ' ' + TYPES[s.type].n + ' ' + userOf(s.userId).name + ' ' + s.start + ' ' + s.end).toLowerCase().includes(q));
    const key = s => {
      const c = calc(s);
      return {
        'date-desc': -U.pd(s.date).getTime(), 'date-asc': U.pd(s.date).getTime(),
        'money-desc': -c.total, 'hours-desc': -c.hours, 'km-desc': -(c.kmPlan || 0),
        'orders-desc': -c.orders, 'delta-desc': -Math.abs(c.delta || 0)
      }[ui.sort];
    };
    return l.slice().sort((a, b) => (key(a) - key(b)) || (a.start < b.start ? 1 : -1));
  }
  function daysInfo(r) {
    const worked = new Set(periodShifts(r).map(s => s.date));
    const a = U.pd(r.from), b = U.pd(r.to), n = Math.round((b - a) / 864e5) + 1;
    let off = 0, future = 0;
    for (let i = 0; i < n; i++) {
      const ds = U.iso(U.addD(a, i));
      if (worked.has(ds)) continue;
      if (ds > U.TODAY) future++; else off++;
    }
    return { total: n, worked: worked.size, off, future };
  }
  /* Одометр по умолчанию continues с конца прошлой сохранённой смены этого курьера */
  function lastOdo(userId, date) {
    const p = S.state.shifts
      .filter(s => s.userId === userId && s.odoEnd != null && (s.date < date || (s.date === date)))
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.updated || 0) - (a.updated || 0)))[0];
    return p ? p.odoEnd : null;
  }
  function lastShift(userId) {
    return S.state.shifts.filter(s => !userId || s.userId === userId).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.updated || 0) - (a.updated || 0)))[0] || null;
  }
  function buckets(list, r) {
    const a = U.pd(r.from), b = U.pd(r.to), n = Math.round((b - a) / 864e5) + 1, out = [], map = {};
    if (n <= 62) {
      for (let i = 0; i < n; i++) { const ds = U.iso(U.addD(a, i)); const o = { key: ds, label: String(U.pd(ds).getDate()), full: U.full(ds), list: [] }; out.push(o); map[ds] = o; }
      list.forEach(s => { if (map[s.date]) map[s.date].list.push(s); });
    } else {
      for (let i = 0; i < n; i++) {
        const d = U.addD(a, i), k = d.getFullYear() + '-' + U.pad(d.getMonth() + 1);
        if (!map[k]) { map[k] = { key: k, label: U.MON[d.getMonth()].slice(0, 3), full: U.MON[d.getMonth()] + ' ' + d.getFullYear(), list: [] }; out.push(map[k]); }
      }
      list.forEach(s => { const k = s.date.slice(0, 7); if (map[k]) map[k].list.push(s); });
    }
    out.forEach(x => {
      const g = agg(x.list);
      Object.assign(x, { total: g.total, orders: g.orders, hours: g.hours, km: g.kmPlan, kmFact: g.kmFact, payC: g.payC, payT: g.payT, payK: g.payK, clients: g.clients, tt: g.tt, n: g.n, open: g.open });
    });
    return out;
  }

  SM.D = { TYPES, calc, agg, range, prevRange, periodShifts, expected, userOf, ini, openShifts, openHours, journal, daysInfo, lastOdo, lastShift, buckets, minutes, inR };
})(window.SM = window.SM || {});