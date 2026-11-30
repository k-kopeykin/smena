/* assets/js/views/shift-form.js — создание и завершение смены + карточка деталей */
(function (SM) {
  'use strict';
  const U = SM.U, S = SM.Store, D = SM.D, O = SM.Overlay;
  let form = null, editId = null, odoMode = false;

  const blank = (date, userId) => {
    const last = D.lastShift(userId || (S.ui.user !== 'all' ? S.ui.user : null));
    const u = userId || (S.ui.user !== 'all' ? S.ui.user : (last ? last.userId : S.state.users[0].id));
    const d = date || S.ui.day || U.TODAY;
    const odo = D.lastOdo(u, d);
    return {
      id: U.uid(), userId: u, date: d, type: last ? last.type : 'clients',
      clients: 0, tt: 0, start: U.nowTime(), end: '',
      kmPlan: null, kmFact: null, odoStart: odo, odoEnd: null, status: 'open'
    };
  };

  function deliveryFields() {
    const nf = (k, label, color) =>
      '<div><div class="hl" style="margin-bottom:5px;color:' + color + '">' + label + '</div>' +
      '<div class="nf"><button data-act="fStep" data-k="' + k + '" data-d="-1" aria-label="Меньше">−</button>' +
      '<input type="number" inputmode="numeric" min="0" max="999" value="' + (form[k] || 0) + '" data-inp="fnum" data-k="' + k + '" aria-label="' + label + '">' +
      '<button data-act="fStep" data-k="' + k + '" data-d="1" aria-label="Больше">+</button><span class="unit">шт</span></div></div>';
    if (form.type === 'mixed') return '<div class="two">' + nf('clients', 'Клиенты × ' + U.num(S.state.rates.client) + ' ₽', 'var(--tcl)') + nf('tt', 'ТТ × ' + U.num(S.state.rates.tt) + ' ₽', 'var(--ttt)') + '</div>';
    if (form.type === 'tt') return nf('tt', 'Торговые точки × ' + U.num(S.state.rates.tt) + ' ₽', 'var(--ttt)');
    return nf('clients', 'Клиенты × ' + U.num(S.state.rates.client) + ' ₽', 'var(--tcl)');
  }

  function draw() {
    const opening = form.status === 'open';
    const dayChips = [0, 1, 2].map(i => {
      const d = U.iso(U.addD(new Date(), -i));
      return '<button class="qc' + (form.date === d ? ' on' : '') + '" data-act="fDate" data-d="' + d + '">' + (i === 0 ? 'Сегодня' : i === 1 ? 'Вчера' : 'Позавчера') + '</button>';
    }).join('');
    const odo = D.lastOdo(form.userId, form.date);

    const body =
      '<div class="fg"><div class="fl">Что делаем</div><div class="seg" id="fStatus">' +
      '<button data-act="fStatus" data-v="open" aria-selected="' + opening + '">' + SM.Ico('play', 14) + ' Начинаю смену</button>' +
      '<button data-act="fStatus" data-v="done" aria-selected="' + !opening + '">' + SM.Ico('check', 14) + ' Смена завершена</button></div>' +
      '<div class="hl">' + (opening ? 'Сохраните начало сейчас — доставки, время окончания и факт километража дозаполните после смены.' : 'Полная запись за смену: всё, что заработано, попадёт в статистику сразу.') + '</div></div>' +

      '<div class="fg"><div class="fl">Курьер <span class="req">*</span></div><div class="ug" id="fU">' +
      S.state.users.map(u => '<button class="ub' + (form.userId === u.id ? ' on' : '') + '" style="--u:' + u.color + '" data-act="fUser" data-u="' + u.id + '"><span class="av" style="--u:' + u.color + '">' + U.esc(D.ini(u.name)) + '</span><b>' + U.esc(u.name) + '</b></button>').join('') + '</div></div>' +

      '<div class="fg"><div class="fl">Тип смены <span class="req">*</span></div><div class="tg" id="fT">' +
      ['clients', 'tt', 'mixed'].map(t => '<button class="tb' + (form.type === t ? ' on' : '') + '" style="--tc:' + D.TYPES[t].c + '" data-act="fType" data-t="' + t + '"><b>' + D.TYPES[t].n + '</b><span>' + (t === 'clients' ? U.num(S.state.rates.client) + ' ₽/шт' : t === 'tt' ? U.num(S.state.rates.tt) + ' ₽/шт' : 'обе ставки') + '</span></button>').join('') + '</div></div>' +

      '<div class="fg"><div class="fl">Дата</div><input class="inp" type="date" value="' + form.date + '" data-inp="fdate"><div class="quick" id="fDays">' + dayChips + '</div><div class="hl" id="fDateHint"></div></div>' +

      '<div class="fg"><div class="fl">Доставки ' + (opening ? '<span class="opt2">— можно позже</span>' : '<span class="req">*</span>') + '</div><div id="fDel">' + deliveryFields() + '</div></div>' +

      '<div class="fg"><div class="fl">Километраж план <span class="opt2">— по нему считается оплата</span></div>' +
      '<div class="nf"><button data-act="fKmStep" data-k="kmPlan" data-d="-5" aria-label="Меньше">−</button>' +
      '<input type="number" inputmode="decimal" min="0" placeholder="0" value="' + (form.kmPlan == null ? '' : form.kmPlan) + '" data-inp="fkmPlan" aria-label="Километраж план">' +
      '<button data-act="fKmStep" data-k="kmPlan" data-d="5" aria-label="Больше">+</button><span class="unit">км</span></div>' +
      '<div class="quick">' + [40, 60, 80, 100, 120].map(v => '<button class="qc" data-act="fKmSet" data-v="' + v + '">' + v + ' км</button>').join('') + '</div>' +
      '<div class="hl" id="fPlanHint"></div></div>' +

      (opening ? '' :
        '<div class="fg"><div class="fl">Время работы</div><div class="two">' +
        '<input class="inp" type="time" value="' + U.esc(form.start) + '" data-inp="fstart" aria-label="Начало">' +
        '<input class="inp" type="time" value="' + U.esc(form.end) + '" data-inp="fend" aria-label="Конец"></div>' +
        '<div class="quick">' + [8, 10, 12].map(h => '<button class="qc" data-act="fLen" data-h="' + h + '">' + h + ' часов</button>').join('') +
        '<button class="qc" data-act="fNow">Закончить сейчас</button></div><div id="fTimeHint"></div></div>' +

        '<div class="fg"><div class="fl">Километраж факт <span class="opt2">— только для статистики</span></div>' +
        '<div class="nf"><button data-act="fKmStep" data-k="kmFact" data-d="-5" aria-label="Меньше">−</button>' +
        '<input type="number" inputmode="decimal" min="0" placeholder="не заполнено" value="' + (form.kmFact == null ? '' : form.kmFact) + '" data-inp="fkmFact" aria-label="Километраж факт">' +
        '<button data-act="fKmStep" data-k="kmFact" data-d="5" aria-label="Больше">+</button><span class="unit">км</span></div>' +
        '<div class="quick"><button class="qc' + (odoMode ? ' on' : '') + '" data-act="fOdoToggle">Посчитать по одометру</button>' +
        '<button class="qc" data-act="fFactEqPlan">Факт = план</button></div>' +
        (odoMode ? '<div class="two" style="margin-top:2px">' +
          '<input class="inp mono" type="number" inputmode="numeric" placeholder="начало" value="' + (form.odoStart == null ? '' : form.odoStart) + '" data-inp="fodoS" aria-label="Одометр начало">' +
          '<input class="inp mono" type="number" inputmode="numeric" placeholder="конец" value="' + (form.odoEnd == null ? '' : form.odoEnd) + '" data-inp="fodoE" aria-label="Одометр конец"></div>' +
          '<div class="hl">' + (odo != null ? 'Начало подставлено из конца прошлой смены: ' + U.num(odo) + ' км' : 'Прошлых показаний одометра пока нет') + '</div>' : '') +
        '<div id="fFactHint"></div></div>') +

      '<div class="pv" id="fPv"></div>';

    O.open(editId ? (opening ? 'Начало смены' : 'Редактирование смены') : 'Новая смена', body,
      '<button class="btn" data-act="close">Отмена</button>' +
      '<button class="btn ' + (opening ? 'go' : 'pri') + '" style="flex:1" id="fSave" data-act="fSave">' +
      SM.Ico(opening ? 'play' : 'check', 16) + (opening ? 'Начать смену' : editId ? 'Сохранить' : 'Внести смену') + '</button>');
    preview();
  }

  function preview() {
    if (!form) return;
    const c = D.calc(form), errs = [];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date)) errs.push('Укажите дату');
    if (form.status === 'open' && !form.start) errs.push('Укажите время начала');
    if (form.status === 'done' && c.orders < 1) errs.push('Нужна хотя бы одна доставка');

    U.$('#fPv').innerHTML = '<div class="pvt"><b>' + U.moneyX(c.total) + '</b><span>' + (form.status === 'open' ? 'уже заработано' : 'на руки') + '</span></div>' +
      (c.clients ? '<div class="pvr"><i style="background:var(--cl)"></i>' + c.clients + ' клиентов × ' + U.num(S.state.rates.client) + ' ₽<span>' + U.moneyX(c.payC) + '</span></div>' : '') +
      (c.tt ? '<div class="pvr"><i style="background:var(--tt)"></i>' + c.tt + ' ТТ × ' + U.num(S.state.rates.tt) + ' ₽<span>' + U.moneyX(c.payT) + '</span></div>' : '') +
      '<div class="pvr"><i style="background:var(--km)"></i>' + (c.kmPlan != null ? U.num(c.kmPlan) + ' км план × ' + U.num(S.state.rates.km, 1) + ' ₽' : 'километраж план не указан') + '<span>' + (c.kmPlan != null ? U.moneyX(c.payK) : '—') + '</span></div>' +
      '<div class="pvc"><span class="pch">' + c.orders + ' доставок</span>' +
      (form.status === 'done' ? '<span class="pch' + (c.hasTime ? '' : ' na') + '"' + (c.hasTime ? ' style="color:var(--thr)"' : '') + '>' + (c.hasTime ? U.dur(c.hours) : 'часы —') + '</span>' +
        '<span class="pch' + (c.delta != null ? '' : ' na') + '"' + (c.delta != null ? ' style="color:' + (c.delta > 0 ? 'var(--wn)' : 'var(--tkm)') + '"' : '') + '>' + (c.delta != null ? 'факт ' + U.signed(c.delta) + ' км' : 'факт —') + '</span>' : '') + '</div>' +
      (errs.length ? '<div class="err" style="margin-top:10px">' + SM.Ico('warn', 13) + U.esc(errs[0]) + '</div>' : '');

    U.$('#fDateHint').innerHTML = form.date === U.TODAY ? 'Сегодня · ' + U.full(form.date) :
      (form.date > U.TODAY ? '<span style="color:var(--wn)">Дата в будущем</span> · ' : 'Задним числом · ') + U.full(form.date);
    U.$('#fPlanHint').textContent = c.kmPlan != null ? 'Оплата за километраж: ' + U.moneyX(c.payK) : 'Без плана доплата за км не начисляется.';
    const th = U.$('#fTimeHint');
    if (th) th.innerHTML = c.hasTime ? (c.overnight ? '<div class="hl w">Через полночь — учтено ' + U.dur(c.hours) + '</div>' : '<div class="hl">Отработано ' + U.dur(c.hours) + '</div>') : '<div class="hl">Время можно дозаполнить позже.</div>';
    const fh = U.$('#fFactHint');
    if (fh) fh.innerHTML = c.delta != null
      ? '<div class="hl' + (Math.abs(c.deltaPct || 0) > 15 ? ' w' : '') + '">Расхождение с планом: ' + U.signed(c.delta) + ' км (' + U.signed(Math.round(c.deltaPct || 0)) + '%). На оплату не влияет.</div>'
      : '<div class="hl">Факт нужен только для сравнения с планом.</div>';
    U.$$('#fDays .qc').forEach(b => b.classList.toggle('on', b.dataset.d === form.date));
    U.$('#fSave').disabled = errs.length > 0;
  }

  function syncOdo() {
    if (form.odoStart != null && form.odoEnd != null && +form.odoEnd >= +form.odoStart) {
      form.kmFact = +form.odoEnd - +form.odoStart;
      const el = U.$('[data-inp=fkmFact]'); if (el) el.value = form.kmFact;
    }
  }

  const api = {
    reset() { form = null; editId = null; odoMode = false; },
    create(date, userId) { editId = null; odoMode = false; form = blank(date, userId); form.status = 'open'; draw(); },
    edit(id, finish) {
      const s = S.state.shifts.find(x => x.id === id); if (!s) return;
      editId = id; form = { ...s };
      if (finish) { form.status = 'done'; if (!form.end) form.end = U.nowTime(); }
      odoMode = form.odoStart != null && form.odoEnd != null;
      if (form.odoStart == null) form.odoStart = D.lastOdo(form.userId, form.date);
      draw();
    },
    duplicate(id) {
      const s = S.state.shifts.find(x => x.id === id); if (!s) return;
      editId = null; form = { ...s, id: U.uid(), date: U.TODAY, status: 'open', end: '', kmFact: null, odoStart: D.lastOdo(s.userId, U.TODAY), odoEnd: null };
      odoMode = false; draw();
    },
    save() {
      if (!form) return;
      const row = S.saveShift(form);
      const c = D.calc(row), wasEdit = !!editId, opening = row.status === 'open';
      O.close();
      if (opening) { SM.Sound.start(); U.buzz(14); } else { SM.Sound.cash(); U.buzz([12, 40, 18]); }
      O.toast(opening ? 'Смена начата' : wasEdit ? 'Смена обновлена' : 'Смена внесена',
        U.full(row.date) + ' · ' + U.money(c.total) + (opening ? ' · идёт учёт времени' : ' · ' + c.orders + ' доставок'), 'ok');
      if (!D.inR(row, D.range())) { S.ui.mode = 'month'; S.ui.y = U.pd(row.date).getFullYear(); S.ui.m = U.pd(row.date).getMonth(); }
      S.ui.day = null;
      SM.App.render();
      setTimeout(() => {
        const el = document.querySelector('.shift[data-id="' + row.id + '"]');
        if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'center', behavior: S.state.prefs.motion ? 'smooth' : 'auto' }); }
      }, 80);
    },
    detail(id) {
      const s = S.state.shifts.find(x => x.id === id); if (!s) return;
      const c = D.calc(s), u = D.userOf(s.userId), T = D.TYPES[s.type];
      const p = t => { const x = t.split(':'); return +x[0] * 60 + +x[1]; };
      const left = c.hasTime ? p(s.start) / 1440 * 100 : 0;
      const width = c.hasTime ? Math.min(100 - left, D.minutes(s.start, s.end) / 1440 * 100) : 0;
      const br = (i, col, l, f, v) => '<div class="br" style="--bc:' + col + '"><span class="bi">' + SM.Ico(i, 14) + '</span><div><div class="bl">' + l + '</div><div class="bf">' + f + '</div></div><span class="bv">' + v + '</span></div>';
      const body =
        '<div class="hero" style="--s:' + T.c + '"><div class="ht"><span class="badge">' + T.n + '</span>' +
        (c.open ? '<span class="badge" style="--s:var(--hr)">в работе</span>' : '') +
        '<span class="av" style="--u:' + u.color + '">' + U.esc(D.ini(u.name)) + '</span><b style="font-size:13px">' + U.esc(u.name) + '</b>' +
        '<span style="margin-left:auto;font-size:12px;color:var(--i2);font-weight:700">' + U.full(s.date) + '</span></div>' +
        '<div class="hm">' + U.moneyX(c.total) + '</div><div class="hs">' + c.orders + ' доставок · ' +
        (c.hasTime ? U.dur(c.hours) : 'время не указано') + ' · план ' + (c.kmPlan != null ? U.num(c.kmPlan) + ' км' : '—') + '</div></div>' +
        (c.open ? '<div class="note ok">' + SM.Ico('play', 16) + '<span>Смена ещё идёт. Нажмите «Завершить», чтобы добавить время окончания, доставки и фактический пробег.</span></div>' : '') +
        '<div class="card"><div class="ch"><h2>Как посчитано</h2></div><div class="cb">' +
        (c.clients ? br('box', 'var(--cl)', 'Клиенты', c.clients + ' × ' + U.num(S.state.rates.client) + ' ₽', U.moneyX(c.payC)) : '') +
        (c.tt ? br('box', 'var(--tt)', 'Торговые точки', c.tt + ' × ' + U.num(S.state.rates.tt) + ' ₽', U.moneyX(c.payT)) : '') +
        br('road', 'var(--km)', 'Километраж план', c.kmPlan != null ? U.num(c.kmPlan) + ' км × ' + U.num(S.state.rates.km, 1) + ' ₽' : 'не указан', c.kmPlan != null ? U.moneyX(c.payK) : '—') +
        br('ruble', 'var(--mo)', 'Итого на руки', 'без удержания налогов', U.moneyX(c.total)) + '</div></div>' +
        '<div class="card"><div class="ch"><h2>План и факт</h2><span class="hint">на оплату не влияет</span></div><div class="cb">' +
        '<div class="two"><div><div class="hl">План</div><b class="mono" style="font-size:17px;color:var(--tkm)">' + (c.kmPlan != null ? U.num(c.kmPlan) + ' км' : '—') + '</b></div>' +
        '<div><div class="hl">Факт</div><b class="mono" style="font-size:17px;color:' + (c.delta != null && c.delta > 0 ? 'var(--wn)' : 'var(--thr)') + '">' + (c.kmFact != null ? U.num(c.kmFact) + ' км' : '—') + '</b></div></div>' +
        (c.delta != null ? '<div class="rsum" style="margin-top:12px"><span class="t">Расхождение с планом</span><b style="color:' + (c.delta > 0 ? 'var(--wn)' : 'var(--ok)') + '">' + U.signed(c.delta) + ' км · ' + U.signed(Math.round(c.deltaPct || 0)) + '%</b></div>' : '<div class="hl" style="margin-top:10px">Факт не заполнен — сравнить пока нечего.</div>') +
        (s.odoStart != null && s.odoEnd != null ? '<div class="hl" style="margin-top:8px">Одометр: ' + U.num(s.odoStart) + ' → ' + U.num(s.odoEnd) + '</div>' : '') +
        '</div></div>' +
        '<div class="card"><div class="ch"><h2>Время работы</h2><span class="hint">' + (c.hasTime ? (c.overnight ? 'через полночь' : 'в пределах суток') : 'не заполнено') + '</span></div><div class="cb">' +
        (c.hasTime ? '<div style="display:flex;align-items:baseline;gap:8px"><b style="font-family:Unbounded;font-size:20px">' + U.dur(c.hours) + '</b><span class="mono" style="margin-left:auto;color:var(--i2);font-size:13px">' + U.esc(s.start) + ' → ' + U.esc(s.end) + '</span></div><div class="tl"><i style="left:' + left + '%;width:' + width + '%"></i></div><div class="tll"><span>00:00</span><span>12:00</span><span>24:00</span></div>'
          : '<div class="hl">' + (s.start ? 'Начало в ' + U.esc(s.start) + ', окончание ещё не внесено.' : 'Время не указано.') + '</div>') + '</div></div>';
      O.open('Смена ' + U.short(s.date), body,
        '<button class="btn" data-act="dup" data-id="' + s.id + '" aria-label="Дублировать">' + SM.Ico('copy', 16) + '</button>' +
        '<button class="btn dgr" data-act="del" data-id="' + s.id + '" aria-label="Удалить">' + SM.Ico('trash', 16) + '</button>' +
        (c.open
          ? '<button class="btn go" style="flex:1" data-act="finish" data-id="' + s.id + '">' + SM.Ico('check', 16) + 'Завершить</button>'
          : '<button class="btn pri" style="flex:1" data-act="edit" data-id="' + s.id + '">' + SM.Ico('edit', 16) + 'Редактировать</button>'));
    },
    handle(act, t) {
      if (!form && ['fUser', 'fType', 'fDate', 'fStep', 'fStatus', 'fKmStep', 'fKmSet', 'fLen', 'fNow', 'fOdoToggle', 'fFactEqPlan', 'fSave'].includes(act)) return false;
      switch (act) {
        case 'fStatus':
          form.status = t.dataset.v;
          if (form.status === 'done' && !form.end) form.end = U.nowTime();
          if (form.status === 'open') { form.end = ''; form.kmFact = null; form.odoEnd = null; }
          draw(); SM.Sound.tick(); return true;
        case 'fUser':
          form.userId = t.dataset.u; form.odoStart = D.lastOdo(form.userId, form.date);
          U.$$('#fU .ub').forEach(b => b.classList.toggle('on', b.dataset.u === form.userId)); draw(); return true;
        case 'fType':
          form.type = t.dataset.t;
          if (form.type === 'clients') form.tt = 0;
          if (form.type === 'tt') form.clients = 0;
          U.$$('#fT .tb').forEach(b => b.classList.toggle('on', b.dataset.t === form.type));
          U.$('#fDel').innerHTML = deliveryFields(); preview(); SM.Sound.tick(); return true;
        case 'fDate': form.date = t.dataset.d; form.odoStart = D.lastOdo(form.userId, form.date); draw(); return true;
        case 'fStep': {
          const k = t.dataset.k; form[k] = U.clamp((+form[k] || 0) + +t.dataset.d, 0, 999);
          const i = document.querySelector('input[data-inp=fnum][data-k="' + k + '"]'); if (i) i.value = form[k];
          preview(); U.buzz(6); return true;
        }
        case 'fKmStep': {
          const k = t.dataset.k, v = Math.max(0, (+form[k] || 0) + +t.dataset.d);
          form[k] = v; const i = U.$('[data-inp=f' + k + ']'); if (i) i.value = v; preview(); return true;
        }
        case 'fKmSet': form.kmPlan = +t.dataset.v; U.$('[data-inp=fkmPlan]').value = form.kmPlan; preview(); return true;
        case 'fFactEqPlan': form.kmFact = form.kmPlan; U.$('[data-inp=fkmFact]').value = form.kmFact == null ? '' : form.kmFact; preview(); return true;
        case 'fLen': {
          if (!form.start) form.start = '09:00';
          const p = form.start.split(':'), m = (+p[0] * 60 + +p[1]) + +t.dataset.h * 60;
          form.end = U.pad(Math.floor(m / 60) % 24) + ':' + U.pad(m % 60);
          U.$('[data-inp=fstart]').value = form.start; U.$('[data-inp=fend]').value = form.end; preview(); return true;
        }
        case 'fNow': form.end = U.nowTime(); if (!form.start) form.start = '09:00';
          U.$('[data-inp=fstart]').value = form.start; U.$('[data-inp=fend]').value = form.end; preview(); return true;
        case 'fOdoToggle': odoMode = !odoMode; if (odoMode && form.odoStart == null) form.odoStart = D.lastOdo(form.userId, form.date); draw(); return true;
        case 'fSave': api.save(); return true;
      }
      return false;
    },
    input(k, t) {
      if (!form) return false;
      if (k === 'fdate') { form.date = t.value; form.odoStart = D.lastOdo(form.userId, form.date); preview(); return true; }
      if (k === 'fstart') { form.start = t.value || ''; preview(); return true; }
      if (k === 'fend') { form.end = t.value || ''; preview(); return true; }
      if (k === 'fkmPlan') { form.kmPlan = t.value === '' ? null : Math.max(0, +t.value); preview(); return true; }
      if (k === 'fkmFact') { form.kmFact = t.value === '' ? null : Math.max(0, +t.value); preview(); return true; }
      if (k === 'fodoS') { form.odoStart = t.value === '' ? null : +t.value; syncOdo(); preview(); return true; }
      if (k === 'fodoE') { form.odoEnd = t.value === '' ? null : +t.value; syncOdo(); preview(); return true; }
      if (k === 'fnum') { form[t.dataset.k] = U.clamp(Math.round(+t.value || 0), 0, 999); preview(); return true; }
      return false;
    }
  };
  SM.ShiftForm = api;
})(window.SM = window.SM || {});