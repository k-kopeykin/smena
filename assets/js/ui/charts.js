/* assets/js/ui/charts.js — столбчатые графики, пончик и спарклайны на чистом SVG */
(function (SM) {
  'use strict';
  const U = SM.U;

  function bars(host, tip, data, series, opt) {
    opt = opt || {};
    const W = opt.width || 800, H = opt.height || 250, pl = 46, pr = 8, pt = 14, pb = 28;
    const pw = W - pl - pr, ph = H - pt - pb;
    const tot = data.map(b => series.reduce((s, x) => s + (b[x.k] || 0), 0));
    const max = Math.max.apply(null, tot.concat([1]));
    const nice = Math.pow(10, Math.floor(Math.log10(max)));
    const top = Math.ceil(max / nice * 2) / 2 * nice || 1;
    const step = pw / Math.max(1, data.length), bw = Math.max(3, Math.min(opt.maxBar || 30, step * .62));
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const y = pt + ph - ph * i / 4;
      g += '<line class="gl" x1="' + pl + '" y1="' + y + '" x2="' + (W - pr) + '" y2="' + y + '"/>' +
        '<text class="ax" x="' + (pl - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + opt.fmtAxis(top * i / 4) + '</text>';
    }
    let bs = '', hits = '', lab = '';
    const every = data.length > 20 ? Math.ceil(data.length / 12) : 1;
    data.forEach((b, i) => {
      const cx = pl + step * i + step / 2, x = cx - bw / 2;
      let acc = 0, seg = '';
      series.forEach(s => {
        const v = b[s.k] || 0; if (v <= 0) return;
        const h = v / top * ph, y = pt + ph - acc - h; acc += h;
        seg += '<rect x="' + x + '" y="' + y + '" width="' + bw + '" height="' + Math.max(.6, h) + '" fill="' + s.c + '"/>';
      });
      if (acc > 0) {
        bs += '<g class="bar' + (opt.animate ? ' grow' : '') + '" data-b="' + i + '" style="animation-delay:' + (i * 10) + 'ms">' +
          '<clipPath id="' + opt.id + i + '"><rect x="' + x + '" y="' + (pt + ph - acc) + '" width="' + bw + '" height="' + acc + '" rx="' + Math.min(4, bw / 2) + '"/></clipPath>' +
          '<g clip-path="url(#' + opt.id + i + ')">' + seg + '</g></g>';
      } else {
        bs += '<rect class="bar" data-b="' + i + '" x="' + x + '" y="' + (pt + ph - 2) + '" width="' + bw + '" height="2" rx="1" fill="var(--ln)"/>';
      }
      hits += '<rect class="hit" data-i="' + i + '" x="' + (pl + step * i) + '" y="0" width="' + step + '" height="' + H + '"/>';
      if (i % every === 0 || i === data.length - 1) lab += '<text class="ax" x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle">' + U.esc(b.label) + '</text>';
      if (b.key === U.TODAY) lab += '<circle cx="' + cx + '" cy="' + (H - 2) + '" r="2.2" fill="var(--cl)"/>';
    });
    host.innerHTML = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img">' + g + bs + lab + hits + '</svg>';

    const wrap = host.parentElement;
    const show = e => {
      const h = e.target.closest('.hit');
      if (!h) { if (e.type === 'pointermove' && e.pointerType === 'mouse') { tip.classList.remove('on'); U.$$('.bar', wrap).forEach(b => b.classList.remove('dim')); } return; }
      const i = +h.dataset.i, b = data[i];
      U.$$('.bar', wrap).forEach(x => x.classList.toggle('dim', +x.dataset.b !== i));
      tip.innerHTML = '<b>' + U.esc(b.full || b.label) + '</b>' + opt.tipRows(b, tot[i]);
      tip.style.left = U.clamp((pl + step * i + step / 2) / W * 100, 16, 84) + '%';
      tip.classList.add('on');
    };
    wrap.onpointermove = show; wrap.onpointerdown = show;
    wrap.onpointerleave = () => { tip.classList.remove('on'); U.$$('.bar', wrap).forEach(b => b.classList.remove('dim')); };
    wrap.onclick = e => { const h = e.target.closest('.hit'); if (h && opt.onPick) opt.onPick(data[+h.dataset.i]); };
  }

  function donut(el, parts, centerTop, centerBottom) {
    const tot = parts.reduce((s, p) => s + p.v, 0) || 1, R = 62, C = 2 * Math.PI * R;
    let off = 0, arcs = '';
    parts.forEach(p => {
      const len = p.v / tot * C;
      arcs += '<circle cx="80" cy="80" r="' + R + '" fill="none" stroke="' + p.c + '" stroke-width="21" stroke-dasharray="' +
        Math.max(0, len - 2) + ' ' + (C - Math.max(0, len - 2)) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 80 80)"/>';
      off += len;
    });
    el.innerHTML = '<svg class="donut" viewBox="0 0 160 160"><circle cx="80" cy="80" r="' + R + '" fill="none" stroke="var(--tr)" stroke-width="21"/>' + arcs +
      '<text x="80" y="76" text-anchor="middle" fill="var(--ink)" style="font-family:Unbounded;font-size:19px;font-weight:800">' + centerTop + '</text>' +
      '<text x="80" y="95" text-anchor="middle" fill="var(--i3)" style="font-size:10px;font-weight:700">' + centerBottom + '</text></svg>';
  }

  function spark(vals, color) {
    if (!vals.length) return '';
    const max = Math.max.apply(null, vals) || 1, H = 26, id = 'sp' + Math.random().toString(36).slice(2, 7);
    const pts = vals.map((x, i) => [vals.length === 1 ? 50 : i / (vals.length - 1) * 100, H - 2 - x / max * (H - 5)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    return '<svg class="spark" viewBox="0 0 100 26" preserveAspectRatio="none"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + color + '" stop-opacity=".38"/><stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + d + ' L100 26 L0 26 Z" fill="url(#' + id + ')"/><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>';
  }
  SM.Charts = { bars, donut, spark };
})(window.SM = window.SM || {});