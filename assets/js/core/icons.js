/* assets/js/core/icons.js — единый набор линейных иконок */
(function (SM) {
  'use strict';
  const P = {
    box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.2 2"/>',
    road: '<path d="M6 3L4 21M18 3l2 18M12 4v3M12 11v3M12 18v3"/>',
    ruble: '<path d="M8.5 20V4h4.8a4.6 4.6 0 010 9.2H6M6 17.2h7"/>',
    edit: '<path d="M4 20h4L20.5 7.5l-4-4L4 16z"/><path d="M14.5 5.5l4 4"/>',
    trash: '<path d="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 012-2h8"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    play: '<path d="M7 4.5l12 7.5-12 7.5z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2.5"/>',
    down: '<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14"/>',
    up: '<path d="M12 20V9M7.5 13L12 8.5l4.5 4.5M5 4h14"/>',
    bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    star: '<path d="M12 3.5l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.9l6-.8z"/>',
    gear: '<path d="M4 7h7M15 7h5M4 17h5M13 17h7"/><circle cx="13" cy="7" r="2.2"/><circle cx="11" cy="17" r="2.2"/>',
    back: '<path d="M14 6l-6 6 6 6"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>',
    sndOn: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M15.6 9.4a4 4 0 010 5.2M18.2 7a7.5 7.5 0 010 10"/>',
    sndOff: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z"/><path d="M16 10l4 4M20 10l-4 4"/>',
    cloud: '<path d="M7 18.5a4.2 4.2 0 01-.3-8.4A5.6 5.6 0 0117.6 9a3.8 3.8 0 01-.6 9.5z"/>',
    scales: '<path d="M12 4v16M6 8h12M4 8l-2 6h4zM20 8l-2 6h4z"/><path d="M8 20h8"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    empty: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/><path d="M2 2l20 20" stroke-width="1.4"/>'
  };
  SM.Ico = (k, w = 18) => '<svg viewBox="0 0 24 24" width="' + w + '" height="' + w + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (P[k] || '') + '</svg>';
})(window.SM = window.SM || {});