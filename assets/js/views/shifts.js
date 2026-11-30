/* assets/js/views/shifts.js — журнал смен: поиск, фильтры, сортировка, виды, массовые действия, отмена */
(function (SM) {
  'use strict';
  const U = SM.U, S = SM.Store, D = SM.D, O = SM.Overlay;
  const BASE_VIEWS = [
    { id: 'v-all', name: 'Все смены', f: { type: 'all', user: 'all', sort: 'date-desc', q: '', onlyOpen: false } },
    { id: 'v-open', name: 'Незавершённые', f: { type: 'all', user: 'all', sort: 'date-desc', q: '', onlyOpen: true } },
    { id: 'v-top', name: 'Самые доходные', f: { type: 'all', user: 'all', sort: 'money-desc', q: '', onlyOpen: false } },
    { id: 'v-delta', name: 'Расхождение км', f: { type: 'all', user: 'all', sort: 'delta-desc', q: '', onlyOpen: false } }
  ];
  let drag = null, suppressClick = false, longPress = null;

  const findView = id => BASE_VIEWS.concat(S.state.views).find(v => v.id === id);

  function row(s, withDate) {
    const c = D.calc(s), u = D.userOf(s.userId), T = D.TYPES[s.type], sel = S.ui.sel.has(s.id);
    return '<button class="shift' + (sel ? ' sel' : '') + '" style="--s:' + T.c + '" data-act="' + (S.ui.bulk ? 'selShift' : 'detail') + '" data-id="' + s.id + '">' +
      (S.ui.bulk ? '<span class="cbx">' + SM.Ico('check', 13) + '</span>' : '') +
      '<span class="sm"><span class="s1">' + (withDate ? '<span class="tm">' + U.short(s.date) + '</span>' : '') +
      '<span class="badge">' + T.n + '</span>' +
      (c.open ? '<span class="badge" style="--s:var(--hr)">в работе</span>' : '') +
      (c.hasTime ? '<span class="tm">' + U.esc(s.start) + '–' + U.esc(s.end) + '</span>' : s.start ? '<span class="tm" style="color:var(--i3)">с ' + U.esc(s.start) + '</span>' : '') +
      (c.overnight ? '<span class="badge" style="--s:var(--hr)">ночь</span>' : '') + '</span>' +
      '<span class="s2"><span class="met" style="color:var(--tcl)">' + SM.Ico('box', 12) + c.orders + '</span>' +
      '<span class="met' + (c.hasTime ? '' : ' na') + '"' + (c.hasTime ? ' style="color:var(--thr)"' : '') + '>' + SM.Ico('clock', 12) + (c.hasTime ? U.dur(c.hours) : '— ч') + '</span>' +
      '<span class="met" style="color:var(--tkm)">' + SM.Ico('road', 12) + (c.kmPlan != null ? U.num(c.kmPlan) + ' км' : '— км') + '</span>' +
      (c.delta != null ? '<span class="met" style="color:' + (c.delta > 0 ? 'var(--wn)' : 'var(--ok)') + '">факт ' + U.signed(c.delta) + '</span>' : '') +
      '</span></span><span class="sr2"><span class="mn">' + U.money(c.total) + '</span>' +
      '<span class="av sav" style="--u:' + u.color + '">' + U.esc(D.ini(u.name)) + '</span></span></button>';
  }

  function renderViews() {
    U.$('#views').innerHTML = BASE_VIEWS.concat(S.state.views).map(v =>
      '<button class="vc' + (S.ui.savedView === v.id ? ' on' : '') + '" data-act="applyView" data-id="' + v.id + '">' + SM.Ico('star', 12) + U.esc(v.name) +
      (BASE_VIEWS.some(b => b.id === v.id) ? '' : '<span class="vx" data-act="delView" data-id="' + v.id + '">✕</span>') + '</button>').join('') +
      '<button class="vc" data-act="saveView">＋ вид</button>';
  }

  function render() {
    const list = D.journal(), a = D.agg(list);
    U.$('#jHint').textContent = a.n + ' записей';
    U.$('#jSum').innerHTML = '<span><b>' + a.n + '</b> смен</span><span>·</span><span><b>' + U.money(a.total) + '</b></span><span>·</span>' +
      '<span><b>' + U.num(a.hours, 1) + '</b> ч</span><span>·</span><span>план <b>' + U.num(a.kmPlan) + '</b> км</span>' +
      (a.deltaN ? '<span>·</span><span>расхождение <b style="color:' + (a.delta > 0 ? 'var(--wn)' : 'var(--ok)') + '">' + U.signed(a.delta) + ' км</b></span>' : '') +
      (S.ui.day ? '<button class="fc on" style="--f:var(--km);height:26px" data-act="clearDay">' + U.full(S.ui.day) + ' ✕</button>' : '');
    renderViews();

    if (!list.length) {
      U.$('#journal').innerHTML = '<div class="empty">' + SM.Ico('empty', 50) + '<b>Смен не найдено</b>' +
        '<p>За выбранный период и фильтры записей нет. Пустые даты считаются выходными.</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="btn pri" data-act="new">' + SM.Ico('plus', 16) + 'Внести смену</button>' +
        '<button class="btn" data-act="resetF">Сбросить фильтры</button></div></div>';
    } else if (S.ui.sort.startsWith('date')) {
      const groups = []; let cur = null;
      list.forEach(s => { if (!cur || cur.date !== s.date) { cur = { date: s.date, items: [] }; groups.push(cur); } cur.items.push(s); });
      U.$('#journal').innerHTML = groups.map(g => {
        const t = D.agg(g.items);
        return '<div><div class="dh"><span class="d">' + U.pd(g.date).getDate() + ' ' + U.MG[U.pd(g.date).getMonth()] + '</span>' +
          '<span class="w">' + U.WD[U.wi(U.pd(g.date))] + '</span>' +
          (g.date === U.TODAY ? '<span class="badge" style="--s:var(--cl)">сегодня</span>' : '') +
          '<span class="t">' + U.money(t.total) + '</span></div>' + g.items.map(s => row(s)).join('') + '</div>';
      }).join('');
    } else {
      U.$('#journal').innerHTML = list.map(s => row(s, true)).join('');
    }

    U.$('#bulkHost').innerHTML = (!S.ui.bulk || !S.ui.sel.size) ? '' :
      '<div class="bulk"><b>' + S.ui.sel.size + ' выбрано</b><span style="font-size:11.5px;color:var(--i3)">' +
      U.money(D.agg(S.state.shifts.filter(s => S.ui.sel.has(s.id))).total) + '</span>' +
      '<button class="btn s" data-act="selAll" style="margin-left:auto">Все</button>' +
      '<button class="btn s dgr" data-act="bulkDel">' + SM.Ico('trash', 14) + 'Удалить</button></div>';
  }

  function remove(ids) {
    const gone = S.Store_removeShifts ? S.Store_removeShifts(ids) : S.removeShifts(ids);
    S.ui.sel.clear(); SM.Sound.del(); U.buzz(12); SM.App.render();
    O.toast(gone.length === 1 ? 'Смена удалена' : 'Удалено смен: ' + gone.length,
      U.money(D.agg(gone).total) + ' · даты снова считаются выходными', 'danger',
      { label: 'Вернуть', fn: () => { S.restoreShifts(gone); SM.Sound.undo(); SM.App.render(); O.toast('Восстановлено', 'Смены снова в журнале', 'ok'); } });
  }

  function csv() {
    const l = D.journal();
    if (!l.length) { O.toast('Нечего выгружать', 'За период нет смен', 'warn'); return; }
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const head = ['Дата', 'Курьер', 'Тип', 'Статус', 'Клиенты', 'ТТ', 'Начало', 'Конец', 'Часы', 'Км план', 'Км факт', 'Расхождение', 'Оплата доставки', 'Оплата км', 'Итого'];
    const rows = l.map(s => {
      const c = D.calc(s);
      return [s.date, D.userOf(s.userId).name, D.TYPES[s.type].n, c.open ? 'в работе' : 'завершена', c.clients, c.tt, s.start, s.end,
        c.hasTime ? U.num(c.hours, 2) : '', c.kmPlan == null ? '' : c.kmPlan, c.kmFact == null ? '' : c.kmFact,
        c.delta == null ? '' : c.delta, U.num(c.payC + c.payT, 2), U.num(c.payK, 2), U.num(c.total, 2)].map(q).join(';');
    });
    const r = D.range();
    U.download('smena_' + r.from + '_' + r.to + '.csv', '\ufeff' + head.map(q).join(';') + '\n' + rows.join('\n'), 'text/csv;charset=utf-8');
    O.toast('CSV выгружен', l.length + ' смен за ' + r.label, 'ok');
  }

  function bindDrag() {
    const host = U.$('#views');
    host.addEventListener('pointerdown', e => {
      const c = e.target.closest('.vc[data-id]');
      if (!c || e.target.closest('.vx') || !S.state.views.some(v => v.id === c.dataset.id)) return;
      const chips = U.$$('#views .vc[data-id]').filter(x => S.state.views.some(v => v.id === x.dataset.id));
      drag = {
        id: c.dataset.id, el: c, x: e.clientX, y: e.clientY, active: false, target: null, idx: chips.indexOf(c),
        items: chips.map(x => ({ id: x.dataset.id, el: x, cx: x.getBoundingClientRect().left + x.offsetWidth / 2, w: x.offsetWidth }))
      };
      try { c.setPointerCapture(e.pointerId); } catch (err) {}
    });
    host.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.active && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) { drag.active = true; drag.el.classList.add('drag'); }
      if (!drag.active) return;
      e.preventDefault();
      drag.el.style.transform = 'translateX(' + dx + 'px) scale(1.05)';
      const me = drag.items[drag.idx], center = me.cx + dx;
      let target = drag.idx;
      drag.items.forEach((it, i) => {
        if (i === drag.idx) return;
        if (i < drag.idx && center < it.cx) target = Math.min(target, i);
        if (i > drag.idx && center > it.cx) target = Math.max(target, i);
      });
      drag.target = target;
      drag.items.forEach((it, i) => {
        if (i === drag.idx) return;
        let sh = 0;
        if (drag.idx < target && i > drag.idx && i <= target) sh = -(me.w + 7);
        if (drag.idx > target && i < drag.idx && i >= target) sh = me.w + 7;
        it.el.style.transform = sh ? 'translateX(' + sh + 'px)' : '';
      });
    });
    const end = () => {
      if (!drag) return;
      const d = drag; drag = null;
      d.items.forEach(it => it.el.style.transform = ''); d.el.classList.remove('drag');
      if (!d.active) return;
      suppressClick = true; setTimeout(() => suppressClick = false, 300);
      const order = U.$$('#views .vc[data-id]').map(c => c.dataset.id).filter(id => S.state.views.some(v => v.id === id));
      const from = order.indexOf(d.id), to = d.target == null ? from : d.target;
      const arr = order.slice(), item = arr.splice(from, 1)[0]; arr.splice(to, 0, item);
      S.setDoc('views', arr.map(id => S.state.views.find(v => v.id === id)).filter(Boolean));
      SM.Sound.tick(); renderViews();
    };
    host.addEventListener('pointerup', end);
    host.addEventListener('pointercancel', end);
    host.addEventListener('dblclick', e => {
      const c = e.target.closest('.vc[data-id]'); if (!c) return;
      const v = S.state.views.find(x => x.id === c.dataset.id); if (!v) return;
      const n = prompt('Название вида', v.name);
      if (n && n.trim()) { v.name = n.trim().slice(0, 22); S.setDoc('views', S.state.views); renderViews(); }
    });
    document.addEventListener('pointerdown', e => {
      const r = e.target.closest('.shift'); if (!r || S.ui.bulk) return;
      longPress = { t: setTimeout(() => { S.ui.bulk = true; S.ui.sel.add(r.dataset.id); U.buzz(20); SM.App.render(); }, 520), x: e.clientX, y: e.clientY };
    });
    ['pointerup', 'pointercancel', 'pointermove'].forEach(ev => document.addEventListener(ev, e => {
      if (!longPress) return;
      if (ev === 'pointermove' && Math.abs(e.clientX - longPress.x) < 8 && Math.abs(e.clientY - longPress.y) < 8) return;
      clearTimeout(longPress.t); longPress = null;
    }));
  }

  SM.Shifts = {
    render, csv, remove, bindDrag,
    handle(act, t) {
      switch (act) {
        case 'ftype': S.ui.type = t.dataset.t; S.ui.savedView = null; SM.App.render(); return true;
        case 'fopen': S.ui.onlyOpen = !S.ui.onlyOpen; S.ui.savedView = null; SM.App.render(); return true;
        case 'clearQ': S.ui.q = ''; U.$('#q').value = ''; SM.App.render(); return true;
        case 'clearDay': S.ui.day = null; SM.App.render(); return true;
        case 'resetF': Object.assign(S.ui, { type: 'all', q: '', day: null, user: 'all', onlyOpen: false, savedView: null }); SM.App.render(); return true;
        case 'bulkToggle': S.ui.bulk = !S.ui.bulk; S.ui.sel.clear(); SM.App.render(); return true;
        case 'selShift': { const id = t.dataset.id; S.ui.sel.has(id) ? S.ui.sel.delete(id) : S.ui.sel.add(id); SM.App.render(); return true; }
        case 'selAll': { const l = D.journal(); if (S.ui.sel.size === l.length) S.ui.sel.clear(); else l.forEach(s => S.ui.sel.add(s.id)); SM.App.render(); return true; }
        case 'bulkDel': remove(Array.from(S.ui.sel)); return true;
        case 'csv': csv(); return true;
        case 'applyView': {
          if (suppressClick) { suppressClick = false; return true; }
          const v = findView(t.dataset.id); if (!v) return true;
          Object.assign(S.ui, { type: v.f.type, user: v.f.user, sort: v.f.sort, q: v.f.q || '', onlyOpen: !!v.f.onlyOpen, day: null, savedView: v.id });
          SM.App.render(); return true;
        }
        case 'delView': {
          const id = t.dataset.id, g = S.state.views.find(v => v.id === id);
          S.setDoc('views', S.state.views.filter(v => v.id !== id));
          if (S.ui.savedView === id) S.ui.savedView = null;
          SM.App.render();
          if (g) O.toast('Вид удалён', g.name, 'danger', { label: 'Вернуть', fn: () => { S.state.views.push(g); S.setDoc('views', S.state.views); SM.App.render(); } });
          return true;
        }
        case 'saveView': {
          const v = { id: U.uid(), name: 'Вид ' + (S.state.views.length + 1), f: { type: S.ui.type, user: S.ui.user, sort: S.ui.sort, q: S.ui.q, onlyOpen: S.ui.onlyOpen } };
          S.state.views.push(v); S.ui.savedView = v.id; S.setDoc('views', S.state.views); SM.App.render();
          O.toast('Вид сохранён', 'Двойное нажатие — переименовать, перетаскивание — порядок', 'ok');
          return true;
        }
      }
      return false;
    }
  };
})(window.SM = window.SM || {});