/* assets/js/core/sound.js — кассовый «дзынь», старт смены, отмена. WebAudio, без файлов. */
(function (SM) {
  'use strict';
  let ctx = null, noiseBuf = null;
  function ac() {
    if (!SM.Store.state.prefs.sound) return null;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function noise(c) {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(c.sampleRate * .35), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    noiseBuf = b; return b;
  }
  function bell(c, t, f, gain, life) {
    /* металлический призвук: основной тон + негармонические партиалы */
    [[1, 1], [2.76, .35], [5.4, .16], [8.9, .07]].forEach(([mul, amp]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * mul, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * amp, t + .006);
      g.gain.exponentialRampToValueAtTime(.0001, t + life / (1 + mul * .35));
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + life + .05);
    });
  }
  function rattle(c, t, dur, freq, gain) {
    const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise(c); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.4;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(c.destination); s.start(t); s.stop(t + dur + .02);
  }
  const api = {
    /* «дзынь» кассового аппарата — при сохранении завершённой смены */
    cash() {
      const c = ac(); if (!c) return; const t = c.currentTime;
      rattle(c, t, .07, 2600, .05);
      bell(c, t + .035, 1046.5, .10, 1.15);
      bell(c, t + .105, 1568.0, .085, 1.35);
      rattle(c, t + .02, .12, 900, .035);
    },
    start() {
      const c = ac(); if (!c) return; const t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(440, t); o.frequency.exponentialRampToValueAtTime(880, t + .16);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .25);
    },
    tick() {
      const c = ac(); if (!c) return; const t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(880, t);
      g.gain.setValueAtTime(.03, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .07);
    },
    del() {
      const c = ac(); if (!c) return; const t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(150, t + .14);
      g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.0001, t + .16);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .18);
    },
    undo() {
      const c = ac(); if (!c) return; const t = c.currentTime;
      [[440, 0], [660, .06]].forEach(([f, d]) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(f, t + d);
        g.gain.setValueAtTime(.05, t + d); g.gain.exponentialRampToValueAtTime(.0001, t + d + .1);
        o.connect(g); g.connect(c.destination); o.start(t + d); o.stop(t + d + .12);
      });
    }
  };
  SM.Sound = api;
})(window.SM = window.SM || {});