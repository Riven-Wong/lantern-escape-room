// Tiny WebAudio bleeps for The Lantern Room — no audio files, no network.
// Sounds are created lazily on the first user gesture so autoplay policies
// are respected; every call is a no-op until then.
(function () {
  'use strict';
  let ctx = null;
  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, when) {
    const ac = ensure();
    if (!ac) return;
    const t = ac.currentTime + (when || 0);
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain || 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  window.LanternAudio = {
    unlock: function () { ensure(); },
    click: function () { tone(660, 0.07, 'triangle', 0.04); },
    key: function () { tone(880, 0.06, 'square', 0.025); },
    good: function () { tone(523, 0.14, 'sine', 0.06); tone(784, 0.2, 'sine', 0.06, 0.1); },
    bad: function () { tone(160, 0.22, 'sawtooth', 0.04); },
    clunk: function () { tone(110, 0.18, 'triangle', 0.09); tone(72, 0.26, 'sine', 0.08, 0.03); },
    win: function () { // door opens: a small rising arpeggio
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.32, 'sine', 0.06, i * 0.13); });
    },
  };
})();
