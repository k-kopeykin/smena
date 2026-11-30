/* assets/js/views/payouts.js — фактическая зарплата за период: ожидание против реальности */
(function (SM) {
  'use strict';
  const U = SM.U, S = SM.Store, D = SM.D, O = SM.Overlay;

  const keyOf = (r, u) => r.from + '|' + r.to + '|' + u;
  const current = () => { const r = D.range(); return S.state.payouts.find(p => p.from === r.from && p.to === r.to && p.userId === S.ui.user) || null; };

  function render() {
    const r = D.range(), exp = D.expected(r, S.ui.user), p = current();
    const diff = p ? p.amount - exp : null;
    const pct = p && exp > 0 ? diff / exp * 100 : null;
    const dc = diff == null ? 'var(--i3)' : Math.abs(diff) < 1 ? 'var(--ok)' : diff > 0 ? 'var(--ok)' : 'var(--dg)';

    const hist = S.state.payouts.slice().sort((a, b) => (a.from < b.from ? 1 : -1)).slice(0, 8);
    const chartData = hist.slice().reverse().map(x => ({
      key: x.id, label: U.short(x.from), full: U.short(x.from) + ' — ' + U.short(x.to),
      exp: D.expected({ from: x.from, to: x.to }, x.userId), fact: x.amount
    }));

    U.$('#payCard').innerHTML =
      '<div class="ch"><h2>Ожидание и реальность</h2><span class="hint">' + U.esc(r.label) + '</span></div>' +
      '<div class="cb pay">' +
      '<div class="paygrid">' +
      '<div class="paybox" style="--pc:var(--tcl)"><div class="l">Расчёт по сменам</div><div class="v">' + U.money(exp) + '</div></div>' +
      '<div class="paybox" style="--pc:' + (p ? 'var(--tkm)' : 'var(--i3)') + '"><div class="l">Фактически пришло</div><div class="v">' + (p ? U.money(p.amount) : '—') + '</div></div>' +
      '</div>' +
      (p ? '<div class="bigdelta" style="--dc:' + dc + '">' + SM.Ico('scales', 20) +
        '<b>' + U.signed(Math.round(diff)) + ' ₽</b><span>' +
        (Math.abs(diff) < 1 ? 'Сошлось копейка в копейку.' : diff > 0 ? 'Пришло больше расчёта на ' + U.num(Math.abs(pct || 0), 1) + '%.' : 'Недоплата к расчёту — ' + U.num(Math.abs(pct || 0), 1) + '%.') +
        '</span><button class="btn s dgr" data-act="payDel" data-id="' + p.id + '" style="margin-left:auto" aria-label="Удалить выплату">' + SM.Ico('trash', 14) + '</button></div>' : '') +
      '<div class="payin"><input type="number" inputmode="decimal" min="0" step="100" placeholder="Сумма, которая пришла" value="' + (p ? p.amount : '') + '" data-inp="payAmount" aria-label="Фактическая зарплата за период">' +
      '<button class="btn pri" data-act="paySave">' + SM.Ico('check', 16) + (p ? 'Обновить' : 'Записать') + '</button></div>' +
      '<div class="hl">Введите сумму, которую вам реально перевели за выбранный период' + (S.ui.user !== 'all' ? ' для ' + U.esc(D.userOf(S.ui.user).name) : ' по всем курьерам') + '. Расчёт берётся из журнала смен.</div>' +
      (chartData.length > 1 ? '<div class="cw" id="pWrap" style="margin-top:4px"><div id="pChart"></div><div class="tip" id="pTip"></div></div>' +
        '<div class="leg"><span class="lg"><i style="background:var(--cl)"></i>Расчёт</span><span class="lg"><i style="background:var(--km)"></i>Факт</span></div>' : '') +
      (hist.length ? '<div class="hist">' + hist.map(x => {
        const e = D.expected({ from: x.from, to: x.to }, x.userId), d = x.amount - e;
        const col = Math.abs(d) < 1 ? 'var(--ok)' : d > 0 ? 'var(--ok)' : 'var(--dg)';
        return '<div class="hrow" style="--dc:' + col + '"><button class="hl2" data-act="payGo" data-id="' + x.id + '" style="text-align:left">' +
          '<b>' + U.short(x.from) + ' — ' + U.short(x.to) + ' · ' + (x.userId === 'all' ? 'все' : U.esc(D.userOf(x.userId).name)) + '</b>' +
          '<span>расчёт ' + U.money(e) + ' · факт ' + U.money(x.amount) + '</span></button>' +
          '<span class="hd">' + U.signed(Math.round(d)) + ' ₽</span>' +
          '<button class="hx" data-act="payDel" data-id="' + x.id + '" aria-label="Удалить">' + SM.Ico('trash', 13) + '</button></div>';
      }).join('') + '</div>' : '') +
      '</div>';

    if (chartData.length > 1) {
      SM.Charts.bars(U.$('#pChart'), U.$('#pTip'), chartData,
        [{ k: 'exp', c: 'var(--cl)', n: 'Расчёт' }, { k: 'fact', c: 'var(--km)', n: 'Факт' }], {
        id: 'pay', width: 800, height: 190, maxBar: 34, animate: S.state.prefs.motion,
        fmtAxis: v => U.compact(v),
        tipRows: b => '<div class="tr"><i style="background:var(--cl)"></i>Расчёт<span>' + U.money(b.exp) + '</span></div>' +
          '<div class="tr"><i style="background:var(--km)"></i>Факт<span>' + U.money(b.fact) + '</span></div>' +
          '<div class="tr" style="border-top:1px dashed var(--ln);margin-top:6px;padding-top:5px">Разница<span>' + U.signed(Math.round(b.fact - b.exp)) + ' ₽</span></div>',
        onPick: b => { const p2 = S.state.payouts.find(x => x.id === b.key); if (p2) go(p2); }
      });
    }
  }
  function go(p) {
    Object.assign(S.ui, { mode: 'custom', from: p.from, to: p.to, user: p.userId, day: null });
    SM.App.render();
    window.scrollTo({ top: 0, behavior: S.state.prefs.motion ? 'smooth' : 'auto' });
  }
  SM.Payouts = {
    render,
    handle(act, t) {
      if (act === 'paySave') {
        const inp = U.$('[data-inp=payAmount]'), v = parseFloat(String(inp.value).replace(',', '.'));
        if (!isFinite(v) || v < 0) { O.toast('Введите сумму', 'Например: 68 400', 'warn'); inp.focus(); return true; }
        const r = D.range(), p = current();
        S.savePayout({ id: p ? p.id : U.uid(), userId: S.ui.user, from: r.from, to: r.to, amount: v });
        SM.Sound.cash(); U.buzz(16); SM.App.render();
        const d = v - D.expected(r, S.ui.user);
        O.toast(p ? 'Выплата обновлена' : 'Фактическая зарплата записана',
          U.money(v) + ' · разница ' + U.signed(Math.round(d)) + ' ₽', Math.abs(d) < 1 ? 'ok' : d > 0 ? 'ok' : 'warn');
        return true;
      }
      if (act === 'payDel') {
        const gone = S.removePayout(t.dataset.id); SM.Sound.del(); SM.App.render();
        if (gone) O.toast('Запись о выплате удалена', U.short(gone.from) + ' — ' + U.short(gone.to), 'danger',
          { label: 'Вернуть', fn: () => { S.savePayout(gone); SM.Sound.undo(); SM.App.render(); } });
        return true;
      }
      if (act === 'payGo') { const p = S.state.payouts.find(x => x.id === t.dataset.id); if (p) go(p); return true; }
      return false;
    }
  };
})(window.SM = window.SM || {});