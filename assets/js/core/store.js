/* assets/js/core/store.js — единый источник состояния: данные, UI, хранилище, синхронизация, undo */
(function (SM) {
  'use strict';
  const U = SM.U;
  const KEY = 'smena.v3';
  const DEF_RATES = { client: 280, tt: 240, km: 3.5 };
  const DEF_PREFS = { theme: 'night', density: 'cozy', sound: true, motion: true, roundKm: false, showPerHour: true };
  const DEF_USERS = [{ id: 'u1', name: 'Артём', color: '#FF6B3D' }, { id: 'u2', name: 'Даша', color: '#9B7BFF' }];

  const state = { users: DEF_USERS.map(u => ({ ...u })), rates: { ...DEF_RATES }, prefs: { ...DEF_PREFS }, shifts: [], payouts: [], views: [] };
  const ui = {
    view: 'overview', mode: 'month', y: new Date().getFullYear(), m: new Date().getMonth(),
    from: U.iso(U.addD(new Date(), -13)), to: U.TODAY, user: 'all', type: 'all', q: '', sort: 'date-desc',
    metric: 'money', bulk: false, sel: new Set(), onlyOpen: false, savedView: null, day: null
  };
  const meta = { remote: false, rev: 0, err: false, lastSync: 0, version: 0 };
  let queue = [], flushTimer = null, subs = [];

  /* --- нормализация входящих данных --- */
  const tm = v => /^\d{2}:\d{2}$/.test(v || '') ? v : '';
  const nOrNull = v => (v === '' || v == null || isNaN(+v)) ? null : U.clamp(+v, 0, 9999999);
  const cnt = v => U.clamp(Math.round(+v || 0), 0, 999);

  function cleanShift(s) {
    if (!s || typeof s !== 'object') return null;
    const type = ['clients', 'tt', 'mixed'].includes(s.type) ? s.type : 'clients';
    const odoStart = nOrNull(s.odoStart), odoEnd = nOrNull(s.odoEnd);
    let kmFact = nOrNull(s.kmFact);
    if (kmFact == null && odoStart != null && odoEnd != null && odoEnd >= odoStart) kmFact = odoEnd - odoStart;
    return {
      id: String(s.id || U.uid()),
      userId: String(s.userId || 'u1'),
      date: /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : U.TODAY,
      type,
      clients: type === 'tt' ? 0 : cnt(s.clients),
      tt: type === 'clients' ? 0 : cnt(s.tt),
      start: tm(s.start), end: tm(s.end),
      kmPlan: nOrNull(s.kmPlan), kmFact,
      odoStart, odoEnd,
      status: s.status === 'open' ? 'open' : 'done',
      updated: +s.updated || Date.now()
    };
  }
  function cleanPayout(p) {
    if (!p || typeof p !== 'object') return null;
    const ok = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
    if (!ok(p.from) || !ok(p.to)) return null;
    return { id: String(p.id || U.uid()), userId: String(p.userId || 'all'), from: p.from, to: p.to, amount: Math.max(0, +p.amount || 0), updated: +p.updated || Date.now() };
  }
  function normalize(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    let users = Array.isArray(s.users) && s.users.length
      ? s.users.slice(0, 2).map((u, i) => ({
        id: String(u.id || 'u' + (i + 1)),
        name: String(u.name || 'Курьер ' + (i + 1)).slice(0, 24),
        color: /^#[0-9a-f]{6}$/i.test(u.color || '') ? u.color : (DEF_USERS[i] || DEF_USERS[0]).color
      }))
      : DEF_USERS.map(u => ({ ...u }));
    while (users.length < 2) users.push({ ...DEF_USERS[users.length] });
    const r = s.rates || {};
    return {
      users,
      rates: { client: U.clamp(+r.client || DEF_RATES.client, 0, 5000), tt: U.clamp(+r.tt || DEF_RATES.tt, 0, 5000), km: U.clamp(r.km == null ? DEF_RATES.km : +r.km, 0, 200) },
      prefs: { ...DEF_PREFS, ...(s.prefs || {}) },
      shifts: (Array.isArray(s.shifts) ? s.shifts : []).map(cleanShift).filter(Boolean),
      payouts: (Array.isArray(s.payouts) ? s.payouts : []).map(cleanPayout).filter(Boolean),
      views: (Array.isArray(s.views) ? s.views : []).slice(0, 12).map(v => ({
        id: String(v.id || U.uid()), name: String(v.name || 'Вид').slice(0, 22),
        f: { type: (v.f && v.f.type) || 'all', user: (v.f && v.f.user) || 'all', sort: (v.f && v.f.sort) || 'date-desc', q: String((v.f && v.f.q) || '').slice(0, 40), onlyOpen: !!(v.f && v.f.onlyOpen) }
      }))
    };
  }
  function apply(next) { Object.keys(state).forEach(k => delete state[k]); Object.assign(state, next); }

  /* --- демо-данные: 3 месяца, пропуски, незавершённые смены --- */
  function seed() {
    const rnd = U.mulberry(20261130), out = [], odo = {}, pay = [];
    state.users.forEach((u, i) => odo[u.id] = i ? 132900 : 84300);
    for (let k = 91; k >= 0; k--) {
      const d = U.addD(new Date(), -k), ds = U.iso(d), w = U.wi(d);
      state.users.forEach((u, idx) => {
        if (rnd() < (w === 6 ? .6 : .24)) return;
        if (k === 0 && idx === 1) return;
        const r = rnd(), type = r < .4 ? 'clients' : r < .75 ? 'tt' : 'mixed';
        let clients = 0, tt = 0;
        if (type === 'clients') clients = 5 + Math.floor(rnd() * 9);
        else if (type === 'tt') tt = 4 + Math.floor(rnd() * 7);
        else { clients = 3 + Math.floor(rnd() * 6); tt = 2 + Math.floor(rnd() * 5); }
        const orders = clients + tt;
        const night = rnd() < .07, sh = night ? 18 + Math.floor(rnd() * 2) : 8 + Math.floor(rnd() * 4), sm = Math.floor(rnd() * 4) * 15;
        const s0 = sh * 60 + sm, s1 = Math.round(s0 + (6.5 + rnd() * 5) * 60);
        const plan = Math.round(orders * (5.5 + rnd() * 3.5) + 12 + rnd() * 25);
        const fact = Math.max(1, Math.round(plan * (.9 + rnd() * .35)));
        const os = odo[u.id] + Math.round(2 + rnd() * 12), oe = os + fact; odo[u.id] = oe;
        const partial = rnd() < .12;
        out.push(cleanShift({
          id: U.uid(), userId: u.id, date: ds, type, clients, tt,
          start: U.pad(Math.floor(s0 / 60) % 24) + ':' + U.pad(s0 % 60),
          end: U.pad(Math.floor(s1 / 60) % 24) + ':' + U.pad(s1 % 60),
          kmPlan: plan, kmFact: partial ? null : fact,
          odoStart: partial ? null : os, odoEnd: partial ? null : oe, status: 'done'
        }));
      });
    }
    /* две незавершённые смены — «начал и ещё едет» */
    const t = new Date();
    out.push(cleanShift({ id: U.uid(), userId: state.users[0].id, date: U.TODAY, type: 'clients', clients: 6, tt: 0, start: U.pad(Math.max(0, t.getHours() - 4)) + ':15', end: '', kmPlan: 78, kmFact: null, odoStart: odo[state.users[0].id], odoEnd: null, status: 'open' }));
    /* фактические выплаты за прошлые периоды */
    const n = new Date();
    for (let i = 2; i >= 1; i--) {
      const d = new Date(n.getFullYear(), n.getMonth() - i, 1);
      const from = U.iso(d), to = U.iso(new Date(d.getFullYear(), d.getMonth(), U.lastD(d.getFullYear(), d.getMonth())));
      const exp = out.filter(s => s.date >= from && s.date <= to).reduce((a, s) => a + s.clients * DEF_RATES.client + s.tt * DEF_RATES.tt + (s.kmPlan || 0) * DEF_RATES.km, 0);
      pay.push(cleanPayout({ id: U.uid(), userId: 'all', from, to, amount: Math.round(exp * (0.93 + rnd() * .1) / 100) * 100 }));
    }
    return { shifts: out, payouts: pay };
  }

  /* --- хранилище --- */
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function readLocal() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function notify() { subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
  function commit(ops) {
    meta.version++; persist();
    if (meta.remote) { queue.push.apply(queue, ops); clearTimeout(flushTimer); flushTimer = setTimeout(flush, 220); }
    notify();
  }
  async function flush() {
    if (!meta.remote || !queue.length) return;
    const ops = queue.splice(0, queue.length);
    try {
      const r = await fetch('api/mutate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) });
      if (!r.ok) throw 0;
      const s = await r.json(); meta.rev = s.rev || meta.rev; apply(normalize(s)); persist();
      meta.lastSync = Date.now(); meta.err = false; notify();
    } catch (e) {
      meta.err = true; queue.unshift.apply(queue, ops); notify();
      SM.Overlay.toast('Сервер недоступен', 'Сохранили на телефоне, отправим позже', 'warn');
    }
  }
  async function pull(force) {
    if (!meta.remote || queue.length) return;
    try {
      const r = await fetch('api/state', { cache: 'no-store' }); if (!r.ok) throw 0;
      const s = await r.json();
      if (force || s.rev !== meta.rev) { meta.rev = s.rev; apply(normalize(s)); meta.version++; persist(); notify(); }
      meta.lastSync = Date.now(); meta.err = false; notify();
    } catch (e) { meta.err = true; notify(); }
  }

  /* --- публичные операции --- */
  const api = {
    state, ui, meta, DEF_RATES, DEF_PREFS,
    subscribe(f) { subs.push(f); },
    normalize, cleanShift, cleanPayout,
    saveShift(s) {
      const row = cleanShift({ ...s, updated: Date.now() });
      const i = state.shifts.findIndex(x => x.id === row.id);
      if (i >= 0) state.shifts[i] = row; else state.shifts.push(row);
      commit([{ t: 'shift.upsert', shift: row }]);
      return row;
    },
    removeShifts(ids) {
      const gone = state.shifts.filter(s => ids.includes(s.id));
      state.shifts = state.shifts.filter(s => !ids.includes(s.id));
      commit([{ t: 'shift.delete', ids }]);
      return gone;
    },
    restoreShifts(list) { commit(list.map(s => { const i = state.shifts.findIndex(x => x.id === s.id); if (i >= 0) state.shifts[i] = s; else state.shifts.push(s); return { t: 'shift.upsert', shift: s }; })); },
    savePayout(p) {
      const row = cleanPayout({ ...p, updated: Date.now() });
      const i = state.payouts.findIndex(x => x.id === row.id);
      if (i >= 0) state.payouts[i] = row; else state.payouts.push(row);
      commit([{ t: 'payout.upsert', payout: row }]);
      return row;
    },
    removePayout(id) {
      const gone = state.payouts.find(p => p.id === id);
      state.payouts = state.payouts.filter(p => p.id !== id);
      commit([{ t: 'payout.delete', ids: [id] }]);
      return gone;
    },
    setDoc(key, value) { state[key] = value; commit([{ t: 'doc', key, value }]); },
    replaceAll(next) { apply(normalize(next)); commit([{ t: 'replace', state }]); },
    loadDemo() { const d = seed(); state.shifts = d.shifts; state.payouts = d.payouts; commit([{ t: 'replace', state }]); },
    clearShifts() { const gone = state.shifts.slice(); state.shifts = []; commit([{ t: 'replace', state }]); return gone; },
     async boot() {
      const local = readLocal();
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2000);
        const r = await fetch('api/state', { cache: 'no-store', signal: ctl.signal }); clearTimeout(t);
        if (!r.ok) throw 0;
        const s = await r.json();
        meta.remote = true; meta.rev = s.rev || 0; apply(normalize(s));
        meta.lastSync = Date.now();
      } catch (e) {
        meta.remote = false; apply(normalize(local || {}));
      }
      persist();
    },
    pull, flush
  };
  SM.Store = api;
})(window.SM = window.SM || {});