/* assets/js/views/settings.js — ставки, курьеры, вид, резервная копия */
(function (SM) {
  'use strict';
  const U = SM.U, S = SM.Store, D = SM.D, O = SM.Overlay;
  const RD = [
    { k: 'client', n: 'Клиент', tg: 'за доставку клиенту', c: 'var(--cl)', min: 0, max: 800, step: 10 },
    { k: 'tt', n: 'Торговая точка', tg: 'за доставку на ТТ', c: 'var(--tt)', min: 0, max: 800, step: 10 },
    { k: 'km', n: 'Километр', tg: 'за плановый километраж', c: 'var(--km)', min: 0, max: 20, step: .1 }
  ];
  let skip = false;

  const ratesHTML = () => RD.map(d => {
    const v = S.state.rates[d.k], p = (v - d.min) / (d.max - d.min) * 100;
    return '<div class="rr"><div class="rt"><span class="nm">' + d.n + '</span><span class="tg">' + d.tg + '</span>' +
      '<span class="stp"><button data-act="rateStep" data-k="' + d.k + '" data-d="-1" aria-label="Меньше">−</button>' +
      '<span class="v" data-rv="' + d.k + '">' + U.num(v, d.k === 'km' ? 1 : 0) + ' ₽</span>' +
      '<button data-act="rateStep" data-k="' + d.k + '" data-d="1" aria-label="Больше">+</button></span></div>' +
      '<input type="range" data-inp="rate" data-k="' + d.k + '" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" value="' + v + '" style="--p:' + p + '%;--rc:' + d.c + '" aria-label="' + d.n + '"></div>';
  }).join('');

  function sync() {
    RD.forEach(d => {
      const v = S.state.rates[d.k];
      U.$$('[data-rv="' + d.k + '"]').forEach(e => e.textContent = U.num(v, d.k === 'km' ? 1 : 0) + ' ₽');
      U.$$('input[data-inp=rate][data-k="' + d.k + '"]').forEach(e => {
        if (document.activeElement !== e) e.value = v;
        e.style.setProperty('--p', ((v - d.min) / (d.max - d.min) * 100) + '%');
      });
    });
    const el = U.$('[data-rsum]'); if (el) el.textContent = U.money(D.agg(D.periodShifts(D.range())).total);
  }

  function render() {
    if (skip) { sync(); return; }
    const p = S.state.prefs;
    const sw = (k, v) => '<button class="sw" data-act="pref" data-k="' + k + '" aria-pressed="' + !!v + '" aria-label="' + k + '"></button>';
    const opt = (t, d, c) => '<div class="opt"><div><div class="ol">' + t + '</div><div class="od">' + d + '</div></div><div class="oc">' + c + '</div></div>';
    U.$('#setBody').innerHTML =
      '<div class="card"><div class="ch"><h2>Ставки оплаты</h2><button class="btn s gh" data-act="resetRates" style="margin-left:auto">↺ 280 / 240 / 3.5</button></div>' +
      '<div class="cb">' + ratesHTML() + '<div class="rsum"><span class="t">Все суммы «на руки».Changing ставки мгновенно пересчитывает журнал.</span><b data-rsum>' + U.money(D.agg(D.periodShifts(D.range())).total) + '</b></div></div></div>' +

      '<div class="card"><div class="ch"><h2>Курьеры</h2><span class="hint">два пользователя</span></div><div class="cb">' +
      S.state.users.map((u, i) => '<div class="ue"><span class="av" style="--u:' + u.color + '">' + U.esc(D.ini(u.name)) + '</span>' +
        '<input type="text" value="' + U.esc(u.name) + '" data-inp="uname" data-i="' + i + '" maxlength="24" aria-label="Имя курьера ' + (i + 1) + '">' +
        '<input type="color" value="' + u.color + '" data-inp="ucolor" data-i="' + i + '" aria-label="Цвет курьера ' + (i + 1) + '"></div>').join('') + '</div></div>' +

      '<div class="card"><div class="ch"><h2>Вид и поведение</h2></div><div class="cb">' +
      opt('Тема', 'Ночная — для вечерних смен', '<div class="seg s2b" style="width:150px"><button data-act="themeSet" data-v="night" aria-selected="' + (p.theme === 'night') + '">Ночь</button><button data-act="themeSet" data-v="day" aria-selected="' + (p.theme === 'day') + '">День</button></div>') +
      opt('Плотность списка', 'Компакт помещает больше смен на экран', '<div class="seg s2b" style="width:170px"><button data-act="dens" data-v="cozy" aria-selected="' + (p.density === 'cozy') + '">Комфорт</button><button data-act="dens" data-v="compact" aria-selected="' + (p.density === 'compact') + '">Компакт</button></div>') +
      opt('Звук кассы', '«Дзынь» при сохранении завершённой смены', sw('sound', p.sound)) +
      opt('Округлять километраж', 'План и факт до целого км перед расчётом', sw('roundKm', p.roundKm)) +
      opt('Анимации', 'Плавные появления и счётчики', sw('motion', p.motion)) + '</div></div>' +

      '<div class="card"><div class="ch"><h2>Резервная копия</h2></div><div class="cb">' +
      '<div class="hl" style="margin-bottom:11px">Копия — это один файл со всеми сменами, выплатами и настройками. Сохраните его, чтобы перенести историю на другой телефон или восстановить, если что-то пойдёт не так. Сейчас в базе <b>' + S.state.shifts.length + '</b> смен и <b>' + S.state.payouts.length + '</b> выплат.</div>' +
      '<div class="dg">' +
      '<button class="btn" data-act="backup">' + SM.Ico('down', 16) + 'Сохранить копию</button>' +
      '<button class="btn" data-act="restore">' + SM.Ico('up', 16) + 'Загрузить копию</button>' +
      '<button class="btn" data-act="demo">' + SM.Ico('bolt', 16) + 'Демо-данные</button>' +
      '<button class="btn dgr" data-act="wipe">' + SM.Ico('trash', 16) + 'Удалить смены</button>' +
      '</div></div></div>';
    sync();
  }

  SM.Settings = {
    render,
    handle(act, t) {
      switch (act) {
        case 'rateStep': {
          const k = t.dataset.k, d = RD.find(x => x.k === k);
          S.state.rates[k] = U.clamp(+(S.state.rates[k] + +t.dataset.d * d.step).toFixed(2), d.min, d.max);
          S.setDoc('rates', S.state.rates); SM.Sound.tick(); SM.App.render(); return true;
        }
        case 'resetRates': S.setDoc('rates', { ...S.DEF_RATES }); SM.App.render(); O.toast('Ставки сброшены', '280 ₽ клиент · 240 ₽ ТТ · 3,5 ₽/км', 'ok'); return true;
        case 'themeSet': S.state.prefs.theme = t.dataset.v; S.setDoc('prefs', S.state.prefs); SM.App.render(); return true;
        case 'dens': S.state.prefs.density = t.dataset.v; S.setDoc('prefs', S.state.prefs); SM.App.render(); return true;
        case 'pref': {
          const k = t.dataset.k; S.state.prefs[k] = !S.state.prefs[k]; S.setDoc('prefs', S.state.prefs);
          if (k === 'sound' && S.state.prefs.sound) SM.Sound.cash();
          SM.App.render(); return true;
        }
        case 'backup':
          U.download('smena-копия-' + U.TODAY + '.json', JSON.stringify(S.state, null, 2), 'application/json');
          O.toast('Копия сохранена', S.state.shifts.length + ' смен в одном файле', 'ok'); return true;
        case 'restore': U.$('#file').click(); return true;
        case 'demo': {
          const before = { shifts: S.state.shifts.slice(), payouts: S.state.payouts.slice() };
          S.loadDemo(); SM.App.render();
          O.toast('Демо-данные загружены', S.state.shifts.length + ' смен за 3 месяца', 'ok',
            { label: 'Отменить', fn: () => { S.state.shifts = before.shifts; S.state.payouts = before.payouts; S.setDoc('shifts', S.state.shifts); S.replaceAll(S.state); SM.App.render(); } });
          return true;
        }
        case 'wipe': {
          const gone = S.clearShifts();
          if (!gone.length) { O.toast('База уже пуста', '', 'info'); return true; }
          SM.App.render();
          O.toast('Все смены удалены', gone.length + ' записей', 'danger',
            { label: 'Вернуть', fn: () => { S.restoreShifts(gone); SM.App.render(); } });
          return true;
        }
      }
      return false;
    },
    input(k, t) {
      if (k === 'rate') {
        const d = RD.find(x => x.k === t.dataset.k);
        S.state.rates[d.k] = U.clamp(+t.value, d.min, d.max);
        skip = true; S.setDoc('rates', S.state.rates); SM.App.render(); skip = false; return true;
      }
      if (k === 'ucolor') {
        S.state.users[+t.dataset.i].color = t.value;
        skip = true; S.setDoc('users', S.state.users); SM.App.render(); skip = false; return true;
      }
      return false;
    },
    change(k, t) {
      if (k === 'uname') {
        const i = +t.dataset.i;
        S.state.users[i].name = (t.value.trim() || 'Курьер ' + (i + 1)).slice(0, 24);
        S.setDoc('users', S.state.users); SM.App.render(); return true;
      }
      return false;
    }
  };
})(window.SM = window.SM || {});