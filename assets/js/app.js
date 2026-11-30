/* assets/js/app.js — оболочка: шапка, период, маршрутизация событий, запуск */
(function (SM) {
  'use strict';
  const U = SM.U, S = SM.Store, D = SM.D, O = SM.Overlay;

  function chrome() {
    const p = S.state.prefs, root = document.documentElement;
    root.dataset.theme = p.theme === 'day' ? 'day' : 'night';
    root.dataset.motion = p.motion ? 'on' : 'off';
    root.dataset.density = p.density;
    U.$('meta[name=theme-color]').content = p.theme === 'day' ? '#F4EFE6' : '#0A0D13';
    U.$('#thBtn').innerHTML = SM.Ico(p.theme === 'day' ? 'moon' : 'sun');
    U.$('#sndBtn').innerHTML = SM.Ico(p.sound ? 'sndOn' : 'sndOff');
    U.$('#sndBtn').setAttribute('aria-pressed', String(!!p.sound));
    U.$('#sndBtn').classList.toggle('on', !!p.sound);
    U.$('#setBtn').innerHTML = SM.Ico(S.ui.view === 'settings' ? 'back' : 'gear');
    U.$('#setBtn').classList.toggle('on', S.ui.view === 'settings');
    U.$('#brandSub').textContent = S.ui.view === 'settings' ? 'настройки' : 'доставки · км · заработок';
    U.$('#syncDot').className = 'dot ' + (S.meta.err ? 'err' : S.meta.remote ? 'on' : 'loc');
    U.$('#syncLabel').textContent = S.meta.err ? 'Ошибка' : S.meta.remote ? 'VPS' : 'Локально';
    U.$('#periodBar').hidden = S.ui.view === 'settings';
    U.$('#fab').style.display = S.ui.bulk || S.ui.view === 'settings' ? 'none' : '';

    U.$$('#pseg button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === S.ui.mode)));
    const r = D.range();
    U.$('#mnav').hidden = S.ui.mode === 'custom';
    U.$('#crange').hidden = S.ui.mode !== 'custom';
    U.$('#mLabel').textContent = S.ui.mode === 'custom' ? '' : r.label;
    if (document.activeElement !== U.$('#dFrom')) U.$('#dFrom').value = S.ui.from;
    if (document.activeElement !== U.$('#dTo')) U.$('#dTo').value = S.ui.to;
    U.$('#uChips').innerHTML = '<button class="uc only' + (S.ui.user === 'all' ? ' on' : '') + '" data-act="fuser" data-u="all" style="--u:var(--cl)">Все</button>' +
      S.state.users.map(u => '<button class="uc' + (S.ui.user === u.id ? ' on' : '') + '" data-act="fuser" data-u="' + u.id + '" style="--u:' + u.color + '"><span class="av" style="--u:' + u.color + '">' + U.esc(D.ini(u.name)) + '</span>' + U.esc(u.name) + '</button>').join('');
    U.$$('#mseg button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.m === S.ui.metric)));
    U.$$('#tChips .fc').forEach(b => b.classList.toggle('on', b.dataset.act === 'fopen' ? S.ui.onlyOpen : b.dataset.t === S.ui.type));
    if (document.activeElement !== U.$('#q')) U.$('#q').value = S.ui.q;
    U.$('#sortSel').value = S.ui.sort;
    U.$('#bulkBtn').textContent = S.ui.bulk ? '✕ Отмена' : '☑ Выбрать';
    U.$$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + S.ui.view));
  }

  function render() {
    chrome();
    if (S.ui.view === 'overview') SM.Overview.render();
    else { SM.Overview.stop(); SM.Settings.render(); }
  }

  function removeShift(id) {
    O.close();
    setTimeout(() => SM.Shifts.remove([id]), 140);
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const act = t.dataset.act;
    if (t.tagName === 'A') e.preventDefault();

    if (act === 'home') { S.ui.view = 'overview'; render(); window.scrollTo({ top: 0, behavior: S.state.prefs.motion ? 'smooth' : 'auto' }); return; }
    if (act === 'settings') { S.ui.view = S.ui.view === 'settings' ? 'overview' : 'settings'; S.ui.bulk = false; S.ui.sel.clear(); render(); window.scrollTo({ top: 0, behavior: S.state.prefs.motion ? 'smooth' : 'auto' }); return; }
    if (act === 'close') { O.close(); return; }
    if (act === 'new') { SM.ShiftForm.create(); return; }
    if (act === 'detail') { SM.ShiftForm.detail(t.dataset.id); return; }
    if (act === 'edit') { O.close(); setTimeout(() => SM.ShiftForm.edit(t.dataset.id), 160); return; }
    if (act === 'finish') { O.close(); setTimeout(() => SM.ShiftForm.edit(t.dataset.id, true), 160); return; }
    if (act === 'dup') { O.close(); setTimeout(() => SM.ShiftForm.duplicate(t.dataset.id), 160); return; }
    if (act === 'del') { removeShift(t.dataset.id); return; }
    if (act === 'sound') { S.state.prefs.sound = !S.state.prefs.sound; S.setDoc('prefs', S.state.prefs); if (S.state.prefs.sound) SM.Sound.cash(); render(); return; }
    if (act === 'theme') { S.state.prefs.theme = S.state.prefs.theme === 'day' ? 'night' : 'day'; S.setDoc('prefs', S.state.prefs); render(); return; }
    if (act === 'sync') {
      O.toast(S.meta.remote ? 'Синхронизация с VPS' : 'Работаем локально',
        S.meta.remote ? (S.meta.err ? 'Сервер не ответил, данные сохранены локально' : 'Последний обмен: ' + (S.meta.lastSync ? new Date(S.meta.lastSync).toLocaleTimeString('ru-RU') : '—'))
          : 'Запустите start.py на VPS — база станет общей для двух курьеров',
        S.meta.err ? 'warn' : 'info', S.meta.remote ? { label: 'Обновить', fn: () => S.pull(true) } : null);
      return;
    }
    if (act === 'pmode') { S.ui.mode = t.dataset.mode; S.ui.day = null; SM.Sound.tick(); render(); return; }
    if (act === 'mstep') { const d = new Date(S.ui.y, S.ui.m + +t.dataset.d, 1); S.ui.y = d.getFullYear(); S.ui.m = d.getMonth(); SM.Sound.tick(); render(); return; }
    if (act === 'fuser') { S.ui.user = t.dataset.u; S.ui.savedView = null; render(); return; }
    if (act === 'metric') { S.ui.metric = t.dataset.m; SM.Sound.tick(); render(); return; }

    if (SM.ShiftForm.handle(act, t)) return;
    if (SM.Shifts.handle(act, t)) return;
    if (SM.Payouts.handle(act, t)) return;
    if (SM.Settings.handle(act, t)) return;
  });

  document.addEventListener('input', e => {
    const t = e.target, k = t.dataset.inp; if (!k) return;
    if (k === 'q') { S.ui.q = t.value; S.ui.savedView = null; SM.Shifts.render(); return; }
    if (k === 'from' || k === 'to') { S.ui[k] = t.value || S.ui[k]; S.ui.day = null; render(); return; }
    if (SM.ShiftForm.input(k, t)) return;
    if (SM.Settings.input(k, t)) return;
  });
  document.addEventListener('change', e => {
    const t = e.target, k = t.dataset.inp;
    if (k === 'sort') { S.ui.sort = t.value; S.ui.savedView = null; SM.Shifts.render(); return; }
    if (k) SM.Settings.change(k, t);
  });

  U.$('#file').addEventListener('change', e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const inc = S.normalize(JSON.parse(String(rd.result)));
        if (!inc.shifts.length && !inc.payouts.length) throw 0;
        const before = JSON.parse(JSON.stringify(S.state));
        S.replaceAll(inc); render();
        O.toast('Копия загружена', inc.shifts.length + ' смен, ' + inc.payouts.length + ' выплат', 'ok',
          { label: 'Отменить', fn: () => { S.replaceAll(before); render(); } });
      } catch (err) { O.toast('Файл не подошёл', 'Нужна копия, сохранённая этим приложением', 'danger'); }
      e.target.value = '';
    };
    rd.readAsText(f);
  });

  SM.App = { render };

  (async function boot() {
    S.subscribe(() => { chrome(); });
    await S.boot();
    SM.Shifts.bindDrag();
    render();
    if (location.protocol.indexOf('http') === 0 && S.meta.remote) {
      setInterval(() => { if (document.visibilityState === 'visible' && !O.isOpen()) S.pull(false); }, 25000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') S.pull(false); });
      window.addEventListener('online', () => { S.flush(); S.pull(true); });
    }
  })();
})(window.SM = window.SM || {});