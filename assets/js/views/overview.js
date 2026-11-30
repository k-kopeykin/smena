/* assets/js/views/overview.js — главный экран: активная смена, KPI, графики, журнал */
(function (SM) {
  'use strict';
  const U = SM.U, S = SM.Store, D = SM.D;
  const kPrev = {};
  let timer = null, chartSig = '';

  function anim(el, to, fmt) {
    const from = typeof el._v === 'number' ? el._v : 0; el._v = to;
    if (!S.state.prefs.motion || Math.abs(to - from) < .5) { el.innerHTML = fmt(to); return; }
    const t0 = performance.now();
    const step = t => { const p = U.clamp((t - t0) / 560, 0, 1), e = 1 - Math.pow(1 - p, 3); el.innerHTML = fmt(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function delta(c, p) {
    if (!p) return '<span class="dl fl">нет базы</span>';
    const x = (c - p) / p * 100;
    if (Math.abs(x) < .5) return '<span class="dl fl">≈ 0%</span>';
    return '<span class="dl ' + (x > 0 ? 'up' : 'dn') + '">' + (x > 0 ? '▲' : '▼') + ' ' + U.num(Math.abs(x)) + '%</span>';
  }
  function renderActive() {
    const list = D.openShifts();
    if (!list.length) {
      U.$('#active').innerHTML = '<div class="startcard">' + SM.Ico('play', 22) +
        '<div class="txt">Смена ещё не начата. Нажмите «Начать» — зафиксируем время, а доставки и пробег дозаполните вечером.</div>' +
        '<button class="btn go" data-act="new" style="margin-left:auto">' + SM.Ico('play', 16) + 'Начать</button></div>';
      return;
    }
    U.$('#active').innerHTML = '<div class="active">' + list.map(s => {
      const c = D.calc(s), u = D.userOf(s.userId), h = D.openHours(s);
      return '<div class="act"><div class="ah"><span class="pulse"></span><b>Смена идёт</b>' +
        '<span class="badge" style="--s:' + D.TYPES[s.type].c + '">' + D.TYPES[s.type].n + '</span>' +
        '<span class="av" style="--u:' + u.color + '">' + U.esc(D.ini(u.name)) + '</span><b>' + U.esc(u.name) + '</b>' +
        '<span style="margin-left:auto;font-size:11.5px;color:var(--i2);font-weight:700">' + U.full(s.date) + ' · с ' + U.esc(s.start || '—') + '</span></div>' +
        '<div class="timer" data-elapsed="' + s.id + '">' + U.clock(h) + '</div>' +
        '<div class="mini" style="margin-top:8px"><span>доставок <b>' + c.orders + '</b></span><span>план <b>' + (c.kmPlan != null ? U.num(c.kmPlan) + ' км' : '—') + '</b></span>' +
        '<span>уже заработано <b>' + U.money(c.total) + '</b></span></div>' +
        (h > 16 ? '<div class="hl w" style="margin-top:8px">Смена открыта больше 16 часов — возможно, забыли завершить.</div>' : '') +
        '<div class="ar"><button class="btn go" data-act="finish" data-id="' + s.id + '">' + SM.Ico('check', 16) + 'Завершить смену</button>' +
        '<button class="btn" data-act="edit" data-id="' + s.id + '">' + SM.Ico('edit', 16) + 'Поправить</button>' +
        '<button class="btn dgr" data-act="del" data-id="' + s.id + '">' + SM.Ico('trash', 16) + '</button></div></div>';
    }).join('') + '</div>';
  }
  function tick() {
    U.$$('[data-elapsed]').forEach(el => {
      const s = S.state.shifts.find(x => x.id === el.dataset.elapsed);
      if (s) el.textContent = U.clock(D.openHours(s));
    });
  }
  function renderKPIs(a, p, bs) {
    const defs = [
      { k: 'money', m: 'money', n: 'Заработок', i: 'ruble', c: 'var(--mo)', v: a.total, f: v => U.money(v), s: a.n + ' смен · ' + U.money(a.perShift) + ' за смену', sp: bs.map(b => b.total), p: p.total },
      { k: 'orders', m: 'orders', n: 'Доставки', i: 'box', c: 'var(--cl)', v: a.orders, f: v => U.num(Math.round(v)), s: a.clients + ' клиентов · ' + a.tt + ' ТТ', sp: bs.map(b => b.orders), p: p.orders },
      { k: 'hours', m: 'hours', n: 'Часы', i: 'clock', c: 'var(--hr)', v: a.hours, f: v => U.num(v, 1) + '<small>ч</small>', s: 'по ' + a.timedN + ' из ' + a.n + ' смен', sp: bs.map(b => b.hours), p: p.hours },
      { k: 'km', m: 'km', n: 'Км план', i: 'road', c: 'var(--km)', v: a.kmPlan, f: v => U.num(Math.round(v)) + '<small>км</small>', s: 'факт ' + U.num(a.kmFact) + ' км · ' + U.signed(a.delta) + ' км', sp: bs.map(b => b.km), p: p.kmPlan }
    ];
    U.$('#kpis').innerHTML = defs.map(d =>
      '<button class="kpi' + (S.ui.metric === d.m ? ' act' : '') + '" style="--c:' + d.c + '" data-act="metric" data-m="' + d.m + '">' +
      '<div class="kt"><span class="ki">' + SM.Ico(d.i, 15) + '</span><span class="kn">' + d.n + '</span></div>' +
      '<div class="kv" id="kv-' + d.k + '"></div><div class="kf"><span class="ks">' + U.esc(d.s) + '</span>' + delta(d.v, d.p) + '</div>' +
      SM.Charts.spark(d.sp, d.c) + '</button>').join('');
    defs.forEach(d => { const el = U.$('#kv-' + d.k); el._v = kPrev[d.k] || 0; anim(el, d.v, d.f); kPrev[d.k] = d.v; });
  }
  function renderDaily(bs, r) {
    const sig = JSON.stringify([r.from, r.to, S.ui.metric, S.ui.user, S.state.rates, S.state.prefs.roundKm, S.meta.version]);
    const animate = sig !== chartSig && S.state.prefs.motion; chartSig = sig;
    const series = S.ui.metric === 'money' ? [{ k: 'payC', c: 'var(--cl)', n: 'Клиенты' }, { k: 'payT', c: 'var(--tt)', n: 'ТТ' }, { k: 'payK', c: 'var(--km)', n: 'Км план' }]
      : S.ui.metric === 'orders' ? [{ k: 'clients', c: 'var(--cl)', n: 'Клиенты' }, { k: 'tt', c: 'var(--tt)', n: 'ТТ' }]
        : S.ui.metric === 'hours' ? [{ k: 'hours', c: 'var(--hr)', n: 'Часы' }]
          : [{ k: 'km', c: 'var(--km)', n: 'Км план' }, { k: 'kmFact', c: 'var(--mx)', n: 'Км факт' }];
    U.$('#chTitle').textContent = { money: 'Заработок по дням', orders: 'Доставки по дням', hours: 'Часы по дням', km: 'Километраж: план и факт' }[S.ui.metric];
    U.$('#chHint').textContent = bs.length > 62 ? 'по месяцам' : 'по дням · ' + bs.length;
    SM.Charts.bars(U.$('#dChart'), U.$('#dTip'), bs, series, {
      id: 'day', animate,
      fmtAxis: v => U.compact(v),
      tipRows: (b, total) => series.map(s => '<div class="tr"><i style="background:' + s.c + '"></i>' + s.n + '<span>' +
        (S.ui.metric === 'money' ? U.money(b[s.k]) : U.num(b[s.k], S.ui.metric === 'hours' ? 1 : 0)) + '</span></div>').join('') +
        '<div class="tr" style="border-top:1px dashed var(--ln);margin-top:6px;padding-top:5px">' + (b.n ? 'Итого' : 'Выходной') + '<span>' +
        (b.n ? (S.ui.metric === 'money' ? U.money(b.total) : U.num(total, S.ui.metric === 'hours' ? 1 : 0)) : '—') + '</span></div>' +
        (b.open ? '<div class="tr" style="color:var(--hr)">в работе: ' + b.open + '</div>' : ''),
      onPick: b => {
        if (bs.length > 62) { const p = b.key.split('-'); S.ui.mode = 'month'; S.ui.y = +p[0]; S.ui.m = +p[1] - 1; S.ui.day = null; }
        else S.ui.day = S.ui.day === b.key ? null : b.key;
        SM.Sound.tick(); SM.App.render();
        const j = U.$('#journal'); if (j) j.scrollIntoView({ block: 'start', behavior: S.state.prefs.motion ? 'smooth' : 'auto' });
      }
    });
    U.$('#dLeg').innerHTML = series.map(s => '<span class="lg"><i style="background:' + s.c + '"></i>' + s.n + '</span>').join('') +
      '<span class="lg" style="margin-left:auto;color:var(--i3)">нажмите столбец — фильтр по дню</span>';
  }
  function renderStructure(a) {
    const parts = [
      { n: 'Клиенты', v: a.payC, c: 'var(--cl)', s: a.clients + ' доставок' },
      { n: 'Торговые точки', v: a.payT, c: 'var(--tt)', s: a.tt + ' доставок' },
      { n: 'Километраж план', v: a.payK, c: 'var(--km)', s: U.num(a.kmPlan) + ' км' }
    ];
    const tot = parts.reduce((s, p) => s + p.v, 0) || 1;
    SM.Charts.donut(U.$('#donut'), parts, U.compact(a.total), '₽ за период');
    U.$('#dList').innerHTML = parts.map(p => '<div class="dli"><i style="background:' + p.c + '"></i><div><div class="n">' + p.n + '</div><div class="s">' + p.s + '</div></div><div class="v"><b>' + U.money(p.v) + '</b><span>' + U.num(p.v / tot * 100, 1) + '%</span></div></div>').join('') +
      (a.deltaN ? '<div class="dli" style="border-top:1px dashed var(--ln2);padding-top:9px"><i style="background:' + (a.delta > 0 ? 'var(--wn)' : 'var(--ok)') + '"></i><div><div class="n">План / факт</div><div class="s">по ' + a.deltaN + ' сменам</div></div><div class="v"><b style="color:' + (a.delta > 0 ? 'var(--wn)' : 'var(--ok)') + '">' + U.signed(a.delta) + ' км</b><span>' + U.signed(Math.round(a.deltaPct)) + '%</span></div></div>' : '');
  }
  function renderUsers(list) {
    const max = Math.max.apply(null, S.state.users.map(u => D.agg(list.filter(s => s.userId === u.id)).total).concat([1]));
    U.$('#cmpHint').textContent = S.ui.user === 'all' ? 'за период' : 'фильтр: ' + D.userOf(S.ui.user).name;
    U.$('#uCompare').innerHTML = S.state.users.map(u => {
      const a = D.agg(list.filter(s => s.userId === u.id)), w = a.total / max * 100, seg = v => a.total ? v / a.total * 100 : 0;
      return '<div class="r"><div class="t"><span class="av" style="--u:' + u.color + '">' + U.esc(D.ini(u.name)) + '</span><b>' + U.esc(u.name) + '</b><span class="tot">' + U.money(a.total) + '</span></div>' +
        '<div class="stack" style="width:' + Math.max(2, w) + '%"><i style="width:' + seg(a.payC) + '%;background:var(--cl)"></i><i style="width:' + seg(a.payT) + '%;background:var(--tt)"></i><i style="width:' + seg(a.payK) + '%;background:var(--km)"></i></div>' +
        '<div class="mini"><span>смен <b>' + a.n + '</b></span><span>доставок <b>' + a.orders + '</b></span><span>часов <b>' + U.num(a.hours, 1) + '</b></span><span>км <b>' + U.num(a.kmPlan) + '</b></span><span>₽/ч <b>' + U.num(a.perHour) + '</b></span></div></div>';
    }).join('');
  }

  SM.Overview = {
    render() {
      if (timer) { clearInterval(timer); timer = null; }
      const r = D.range(), list = D.periodShifts(r), a = D.agg(list), p = D.agg(D.periodShifts(D.prevRange(r))), bs = D.buckets(list, r), di = D.daysInfo(r);
      renderActive();
      renderKPIs(a, p, bs);
      U.$('#strip').innerHTML =
        '<div style="--c2:var(--tcl)"><b>' + di.worked + '</b><span>рабочих дней</span></div>' +
        '<div><b>' + di.off + '</b><span>выходных</span></div>' +
        '<div style="--c2:var(--tkm)"><b>' + U.num(a.perDay) + '</b><span>₽ в рабочий день</span></div>' +
        '<div style="--c2:' + (a.open ? 'var(--wn)' : 'var(--ok)') + '"><b>' + a.open + '</b><span>незавершённых</span></div>';
      renderDaily(bs, r);
      renderStructure(a);
      renderUsers(list);
      SM.Payouts.render();
      SM.Shifts.render();
      if (D.openShifts().length) timer = setInterval(tick, 1000);
    },
    stop() { if (timer) { clearInterval(timer); timer = null; } }
  };
})(window.SM = window.SM || {});