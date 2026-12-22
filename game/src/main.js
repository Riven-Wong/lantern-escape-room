// The Lantern Room — a one-room escape in three locks.
// Static canvas game: no network, mouse + keyboard. Search the room, read
// the clues in plain sight, and chain the locks open:
//   keypad safe (the year on the painting) -> brass key -> locked drawer
//   -> crank handle -> symbol dials (the rug) -> iron key -> the door.
(function () {
  'use strict';
  const cv = document.getElementById('game');
  const ctx = cv.getContext('2d');
  const W = 1280, H = 720;
  const SYMBOLS = ['sun', 'moon', 'star', 'wave', 'key', 'lantern'];
  const DIAL_TARGET = ['moon', 'star', 'wave'];
  const SAFE_CODE = '1874';

  const S = {
    started: Date.now(), elapsed: 0, won: false, winTime: 0,
    focus: null,            // null | note | calendar | painting | keypad | dial
    code: '', codeFlash: 0, codeOk: false,
    dials: [0, 3, 1], dialFlash: 0,
    inv: [],                // 'brass' | 'crank' | 'iron'
    safeOpen: false, drawerOpen: false, dialDone: false, doorOpen: false,
    msg: 'The door is locked. Three locks, one room — start searching.',
    msgT: 0, hints: 0, hover: null, mouse: { x: -99, y: -99 },
    shake: 0, sparkle: [],
  };

  // ---------- shot presets (screenshots / dossier stills) ----------
  const shot = new URLSearchParams(location.search).get('shot');
  if (shot) { // screenshot mode: canvas fills the frame exactly
    document.getElementById('hint').style.display = 'none';
    document.body.style.display = 'block';
    cv.style.width = '1280px'; cv.style.height = '720px'; cv.style.borderRadius = '0';
  }
  if (shot === 'keypad') { S.focus = 'keypad'; S.code = '18'; S.msg = 'A four-digit keypad. Something in this room remembers a year.'; }
  if (shot === 'dial') { S.inv = ['brass', 'crank']; S.safeOpen = true; S.drawerOpen = true; S.focus = 'dial'; S.dials = [1, 2, 0]; S.msg = 'The crank turns. Set the three dials the way the rug remembers.'; }
  if (shot === 'done') { S.inv = ['brass', 'crank', 'iron']; S.safeOpen = S.drawerOpen = S.dialDone = S.doorOpen = true; S.won = true; S.winTime = 214; S.msg = 'The iron key turns. Cold night air, and freedom.'; }

  // ---------- helpers ----------
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function rect(x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  function text(str, x, y, size, color, align, weight) {
    ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.font = (weight || '') + ' ' + size + 'px Georgia, serif';
    ctx.fillText(str, x, y);
  }
  function grad(x, y, w, h, c1, c2) {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  }
  function say(m) { S.msg = m; S.msgT = Date.now(); }
  function has(item) { return S.inv.indexOf(item) >= 0; }
  function give(item, m) {
    if (!has(item)) S.inv.push(item);
    say(m); LanternAudio.good(); burst(640, 660);
  }
  function burst(x, y) {
    for (let i = 0; i < 26; i++) {
      S.sparkle.push({ x: x, y: y, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4 - 1, life: 1 });
    }
  }
  function fmt(sec) {
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  // ---------- hotspots ----------
  const SPOTS = [
    { id: 'window', x: 92, y: 108, w: 208, h: 224, label: 'Window — moonlit, barred' },
    { id: 'painting', x: 348, y: 102, w: 176, h: 186, label: 'Painting — the lighthouse' },
    { id: 'shelf', x: 546, y: 108, w: 122, h: 326, label: 'Bookshelf' },
    { id: 'calendar', x: 692, y: 112, w: 104, h: 136, label: 'Calendar — June' },
    { id: 'clock', x: 818, y: 104, w: 84, h: 104, label: 'Wall clock' },
    { id: 'safe', x: 78, y: 398, w: 196, h: 164, label: 'Safe — keypad lock' },
    { id: 'note', x: 452, y: 428, w: 96, h: 44, label: 'Note on the desk' },
    { id: 'drawer', x: 556, y: 468, w: 176, h: 66, label: 'Desk drawer — brass lock' },
    { id: 'rug', x: 428, y: 556, w: 428, h: 82, label: 'Rug — woven symbols' },
    { id: 'dial', x: 902, y: 296, w: 98, h: 140, label: 'Symbol dials — crank socket' },
    { id: 'door', x: 1012, y: 98, w: 182, h: 446, label: 'Door — iron lock' },
  ];
  function spotAt(x, y) {
    if (S.focus) return null;
    for (let i = SPOTS.length - 1; i >= 0; i--) {
      const s = SPOTS[i];
      if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s;
    }
    return null;
  }

  // ---------- interactions ----------
  function clickSpot(id) {
    LanternAudio.click();
    if (S.won) return;
    if (id === 'window') say('Moonlight and iron bars. No way out that way — the door it is.');
    else if (id === 'painting') S.focus = 'painting';
    else if (id === 'calendar') S.focus = 'calendar';
    else if (id === 'note') S.focus = 'note';
    else if (id === 'clock') say('The clock ticks at 11:47. Thirteen minutes to midnight, give or take.');
    else if (id === 'shelf') say('Sea charts, tide tables, a novel with a pressed flower. Nothing hidden.');
    else if (id === 'rug') say('Woven into the rug, left to right: a MOON, a STAR, a WAVE. A pattern worth remembering.');
    else if (id === 'safe') {
      if (S.safeOpen) say('The safe stands open and empty. The brass key is yours.');
      else S.focus = 'keypad';
    } else if (id === 'drawer') {
      if (S.drawerOpen) say('The drawer is open; the crank handle was the prize.');
      else if (has('brass')) {
        S.drawerOpen = true; LanternAudio.clunk();
        give('crank', 'The brass key turns. Inside the drawer: a crank handle!');
      } else { S.shake = 6; LanternAudio.bad(); say('Locked. A small brass keyhole — find the brass key first.'); }
    } else if (id === 'dial') {
      if (S.dialDone) say('The dials rest at moon, star, wave. The iron key is yours.');
      else if (has('crank')) S.focus = 'dial';
      else { S.shake = 6; LanternAudio.bad(); say('Three symbol dials and an empty crank socket. It needs a handle.'); }
    } else if (id === 'door') {
      if (has('iron')) {
        S.doorOpen = true; S.won = true; S.winTime = S.elapsed;
        LanternAudio.win(); burst(1100, 320);
        say('The iron key turns. Cold night air, and freedom.');
      } else { S.shake = 6; LanternAudio.bad(); say('Bolted shut. A heavy iron lock — you need the iron key.'); }
    }
  }

  function pressKey(d) {
    if (S.codeOk) return;
    LanternAudio.key();
    if (d === 'C') { S.code = ''; return; }
    if (S.code.length >= 4) return;
    S.code += d;
    if (S.code.length === 4) {
      if (S.code === SAFE_CODE) {
        S.codeOk = true; S.codeFlash = Date.now();
        setTimeout(function () {
          S.focus = null; S.safeOpen = true; LanternAudio.clunk();
          give('brass', '1874 — the year she first shone. The safe clicks open: a brass key!');
        }, 650);
      } else {
        S.codeFlash = Date.now(); LanternAudio.bad(); S.shake = 6;
        setTimeout(function () { S.code = ''; }, 550);
        say('Wrong code. The keypad blinks red. What year matters in this room?');
      }
    }
  }

  function turnDial(i) {
    LanternAudio.click();
    S.dials[i] = (S.dials[i] + 1) % SYMBOLS.length;
    const now = S.dials.map(function (d) { return SYMBOLS[d]; });
    if (now.join() === DIAL_TARGET.join()) {
      S.dialFlash = Date.now();
      setTimeout(function () {
        S.focus = null; S.dialDone = true; LanternAudio.clunk();
        give('iron', 'Moon, star, wave — a panel slides open. The iron key!');
      }, 650);
    }
  }

  function hint() {
    S.hints++; LanternAudio.click();
    if (!S.safeOpen) say('Hint: the note mentions a year. The painting knows which one.');
    else if (!S.drawerOpen) say('Hint: the brass key fits the desk drawer.');
    else if (!S.dialDone) say('Hint: crank the dials to the rug\'s pattern — moon, star, wave.');
    else if (!S.won) say('Hint: the iron key, the door. You know the rest.');
  }

  // ---------- input ----------
  function pos(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  cv.addEventListener('mousemove', function (e) { S.mouse = pos(e); S.hover = spotAt(S.mouse.x, S.mouse.y); });
  cv.addEventListener('click', function (e) {
    LanternAudio.unlock();
    const p = pos(e);
    if (S.focus) { overlayClick(p.x, p.y); return; }
    const s = spotAt(p.x, p.y);
    if (s) clickSpot(s.id);
  });
  window.addEventListener('keydown', function (e) {
    LanternAudio.unlock();
    if (e.key === 'Escape') S.focus = null;
    else if (e.key === 'h' || e.key === 'H') hint();
    else if (e.key === 'r' || e.key === 'R') location.search = '';
    else if (S.focus === 'keypad' && /^[0-9]$/.test(e.key)) pressKey(e.key);
    else if (S.focus === 'keypad' && e.key === 'Backspace') S.code = S.code.slice(0, -1);
  });

  // overlay button geometry, shared by draw + click
  const KEYPAD = { x: 490, y: 150, w: 300, h: 420 };
  const DIALBOX = { x: 390, y: 170, w: 500, h: 380 };
  const CLOSE = { x: 0, y: 0, w: 44, h: 44 };
  function overlayClick(x, y) {
    const box = S.focus === 'keypad' ? KEYPAD : S.focus === 'dial' ? DIALBOX : { x: 340, y: 140, w: 600, h: 440 };
    if (x > box.x + box.w - 52 && x < box.x + box.w - 8 && y > box.y + 8 && y < box.y + 52) { S.focus = null; LanternAudio.click(); return; }
    if (S.focus === 'keypad') {
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'];
      for (let i = 0; i < 12; i++) {
        const kx = KEYPAD.x + 45 + (i % 3) * 74, ky = KEYPAD.y + 168 + Math.floor(i / 3) * 58;
        if (x >= kx && x <= kx + 62 && y >= ky && y <= ky + 48) {
          if (keys[i] === '←') S.code = S.code.slice(0, -1); else pressKey(keys[i]);
          return;
        }
      }
    } else if (S.focus === 'dial') {
      for (let i = 0; i < 3; i++) {
        const cx = DIALBOX.x + 110 + i * 140, cy = DIALBOX.y + 190;
        if (Math.hypot(x - cx, y - cy) < 58) { turnDial(i); return; }
      }
    } else S.focus = null;
  }

  // ---------- drawing ----------
  function drawSymbol(name, x, y, r, color) {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3;
    if (name === 'moon') {
      ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.35, Math.PI * 1.65); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + r * 0.55, y, r * 0.82, Math.PI * 1.5, Math.PI * 0.5, true); ctx.stroke();
    } else if (name === 'star') {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r;
        const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fill();
    } else if (name === 'wave') {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const px = x - r + (2 * r * i) / 24, py = y + Math.sin(i / 24 * Math.PI * 2) * r * 0.45;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    } else if (name === 'sun') {
      ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 7); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
        ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke();
      }
    } else if (name === 'key') {
      ctx.beginPath(); ctx.arc(x - r * 0.4, y, r * 0.45, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r, y);
      ctx.moveTo(x + r * 0.7, y); ctx.lineTo(x + r * 0.7, y + r * 0.45);
      ctx.moveTo(x + r, y); ctx.lineTo(x + r, y + r * 0.55); ctx.stroke();
    } else { // lantern
      rr(x - r * 0.55, y - r * 0.7, r * 1.1, r * 1.4, 6); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, y - r * 0.7); ctx.lineTo(x, y - r); ctx.stroke();
    }
  }

  function padlock(x, y, s, body, open) {
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y - s * 0.35, s * 0.42, Math.PI, open ? Math.PI * 1.7 : 0); ctx.stroke();
    rr(x - s * 0.55, y - s * 0.35, s * 1.1, s * 0.95, 5);
    ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#1c140d';
    ctx.beginPath(); ctx.arc(x, y + s * 0.05, s * 0.14, 0, 7); ctx.fill();
    ctx.fillRect(x - s * 0.06, y + s * 0.05, s * 0.12, s * 0.3);
  }

  function drawRoom() {
    // wall + wallpaper
    grad(0, 64, W, 456, '#4a3626', '#3a2a1c');
    ctx.fillStyle = 'rgba(255,214,150,0.05)';
    for (let x = 24; x < W; x += 48) for (let y = 92; y < 510; y += 48) {
      ctx.beginPath(); ctx.arc(x + ((y / 48) % 2) * 24, y, 3, 0, 7); ctx.fill();
    }
    rect(0, 508, W, 12, '#2a1d12'); // skirting
    // floor planks
    grad(0, 520, W, 120, '#5d4128', '#46301d');
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    for (let x = 0; x <= W; x += 128) { ctx.beginPath(); ctx.moveTo(x, 520); ctx.lineTo(x - 40, 640); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, 572); ctx.lineTo(W, 572); ctx.stroke();

    // window with moon + bars
    grad(104, 120, 184, 200, '#101c33', '#24365c');
    ctx.fillStyle = '#f4e9c8'; ctx.beginPath(); ctx.arc(240, 168, 26, 0, 7); ctx.fill();
    ctx.fillStyle = '#16233f'; ctx.beginPath(); ctx.arc(228, 160, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#dfe8ff';
    [[140, 150], [180, 210], [150, 270], [262, 250], [205, 140]].forEach(function (p) { ctx.fillRect(p[0], p[1], 3, 3); });
    ctx.strokeStyle = '#20160d'; ctx.lineWidth = 10; ctx.strokeRect(104, 120, 184, 200);
    ctx.lineWidth = 6;
    [150, 196, 242].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x, 120); ctx.lineTo(x, 320); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(104, 220); ctx.lineTo(288, 220); ctx.stroke();
    grad(92, 108, 34, 224, '#7a2e35', '#5c2129'); grad(266, 108, 34, 224, '#7a2e35', '#5c2129');

    // painting: lighthouse, plaque EST. 1874
    rect(348, 102, 176, 176, '#8a6a35'); rect(358, 112, 156, 156, '#1d2c47');
    grad(358, 112, 156, 100, '#2c4470', '#7d94b8');
    ctx.fillStyle = '#f7e7b0'; ctx.beginPath();
    ctx.moveTo(446, 150); ctx.lineTo(514, 128); ctx.lineTo(514, 176); ctx.closePath();
    ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1;
    ctx.fillStyle = '#e8e2d4'; ctx.fillRect(432, 146, 26, 86);
    ctx.fillStyle = '#b03a3a'; ctx.fillRect(432, 166, 26, 16); ctx.fillRect(432, 198, 26, 16);
    rect(428, 132, 34, 16, '#2b2b2b'); ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(445, 140, 6, 0, 7); ctx.fill();
    grad(358, 232, 156, 36, '#274b63', '#16283a');
    ctx.strokeStyle = 'rgba(220,240,255,.7)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(366 + i * 38, 248); ctx.lineTo(388 + i * 38, 248); ctx.stroke(); }
    rr(396, 282, 80, 22, 4); ctx.fillStyle = '#c8a75a'; ctx.fill();
    text('EST. 1874', 436, 294, 15, '#3a2a12', 'center', 'bold');

    // bookshelf
    rect(546, 108, 122, 326, '#4e3520');
    const bookCols = ['#8c3b34', '#33526e', '#5d7247', '#a4762f', '#6e3a5c', '#38655f'];
    for (let shelf = 0; shelf < 4; shelf++) {
      const sy = 128 + shelf * 78;
      rect(554, sy + 56, 106, 8, '#382612');
      let bx = 558;
      for (let i = 0; i < 7; i++) {
        const bw = 11 + ((i * 7 + shelf * 3) % 6), bh = 42 + ((i * 5 + shelf) % 12);
        rect(bx, sy + 56 - bh, bw, bh, bookCols[(i + shelf * 2) % 6]);
        rect(bx + 2, sy + 56 - bh + 6, bw - 4, 3, 'rgba(255,230,180,.55)');
        bx += bw + 3;
      }
    }

    // calendar: JUNE, the 3rd circled
    rect(692, 112, 104, 136, '#efe6d0'); rect(692, 112, 104, 30, '#8c3b34');
    text('JUNE', 744, 128, 19, '#f7ecd2', 'center', 'bold');
    ctx.fillStyle = '#4a3a26'; ctx.font = '13px Georgia, serif'; ctx.textAlign = 'center';
    let day = 1;
    for (let r = 0; r < 5 && day <= 30; r++) for (let c = 0; c < 7 && day <= 30; c++, day++) {
      const dx = 706 + c * 13, dy = 158 + r * 17;
      ctx.fillText(String(day), dx, dy);
      if (day === 3) { ctx.strokeStyle = '#b03a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(dx, dy - 1, 8, 0, 7); ctx.stroke(); }
    }

    // clock 11:47
    ctx.fillStyle = '#efe6d0'; ctx.beginPath(); ctx.arc(860, 156, 42, 0, 7); ctx.fill();
    ctx.strokeStyle = '#5d4128'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = '#33241a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(860, 156); ctx.lineTo(848, 132); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(860, 156); ctx.lineTo(838, 172); ctx.stroke();
    ctx.fillStyle = '#b03a3a'; ctx.beginPath(); ctx.arc(860, 156, 4, 0, 7); ctx.fill();

    // dial mechanism panel
    rr(902, 296, 98, 140, 8); grad(902, 296, 98, 140, '#5a4630', '#40301f');
    ctx.strokeStyle = '#2a1d12'; ctx.lineWidth = 3; rr(902, 296, 98, 140, 8); ctx.stroke();
    text('DIALS', 951, 316, 14, '#e8cf9e', 'center', 'bold');
    for (let i = 0; i < 3; i++) {
      const cy = 348 + i * 34;
      ctx.fillStyle = S.dialDone ? '#7fae6a' : '#2e2115';
      ctx.beginPath(); ctx.arc(934, cy, 14, 0, 7); ctx.fill();
      drawSymbol(SYMBOLS[S.dials[i]], 934, cy, 9, '#f2dfae');
      text(SYMBOLS[S.dials[i]], 954, cy, 12, '#cdb488', 'left');
    }
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(976, 324, 9, 0, 7); ctx.stroke();
    if (has('crank')) { ctx.beginPath(); ctx.moveTo(976, 324); ctx.lineTo(992, 308); ctx.stroke(); ctx.fillStyle = '#8c3b34'; ctx.beginPath(); ctx.arc(994, 306, 6, 0, 7); ctx.fill(); }

    // door
    if (S.doorOpen) {
      grad(1012, 98, 182, 446, '#ffe9a3', '#e8a94e');
      ctx.fillStyle = 'rgba(255,240,190,.85)';
      ctx.beginPath(); ctx.moveTo(1012, 544); ctx.lineTo(1194, 544); ctx.lineTo(1260, 640); ctx.lineTo(940, 640); ctx.closePath(); ctx.fill();
    }
    if (!S.doorOpen) grad(1012, 98, 182, 446, '#6b4a2c', '#523722');
    ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 3;
    [1058, 1103, 1148].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x, 98); ctx.lineTo(x, 544); ctx.stroke(); });
    rr(1032, 130, 142, 150, 6); ctx.stroke(); rr(1032, 330, 142, 170, 6); ctx.stroke();
    if (!S.doorOpen) {
      rect(1012, 536, 182, 8, '#ffd98a'); // light under the door
      ctx.fillStyle = '#d8b25e'; ctx.beginPath(); ctx.arc(1042, 330, 11, 0, 7); ctx.fill();
      padlock(1103, 330, 44, '#4c4c52', false);
      text('IRON LOCK', 1103, 392, 15, '#e8cf9e', 'center', 'bold');
    } else text('FREE!', 1103, 300, 40, '#5c3a10', 'center', 'bold');

    // safe with keypad
    rr(78, 398, 196, 164, 10); grad(78, 398, 196, 164, '#3f4a52', '#2b333a');
    ctx.strokeStyle = '#161c21'; ctx.lineWidth = 4; rr(78, 398, 196, 164, 10); ctx.stroke();
    rr(94, 414, 104, 132, 8); ctx.strokeStyle = '#59666f'; ctx.lineWidth = 3; rr(94, 414, 104, 132, 8); ctx.stroke();
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(146, 480, 26, 0, 7); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3 + (S.safeOpen ? 0.7 : 0);
      ctx.beginPath(); ctx.moveTo(146, 480); ctx.lineTo(146 + Math.cos(a) * 26, 480 + Math.sin(a) * 26); ctx.stroke();
    }
    // keypad panel
    rr(208, 420, 54, 96, 6); ctx.fillStyle = '#1d242a'; ctx.fill();
    rr(216, 428, 38, 20, 3); ctx.fillStyle = S.safeOpen ? '#7fae6a' : '#9fd8a8'; ctx.fill();
    text(S.safeOpen ? 'OPEN' : '····', 235, 439, 12, '#14301a', 'center', 'bold');
    ctx.fillStyle = '#aeb9c2';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { rr(216 + c * 14, 456 + r * 14, 10, 10, 2); ctx.fill(); }
    text('SAFE', 146, 580, 15, '#cdb488', 'center', 'bold');

    // desk + lamp + note + drawer
    grad(420, 452, 340, 18, '#7a5636', '#5d4128');
    rect(438, 470, 16, 92, '#4e3520'); rect(726, 470, 16, 92, '#4e3520');
    // lamp glow
    const glow = ctx.createRadialGradient(690, 400, 8, 690, 400, 190);
    glow.addColorStop(0, 'rgba(255,205,110,0.5)'); glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow; ctx.fillRect(490, 200, 400, 360);
    ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(690, 452); ctx.lineTo(690, 408); ctx.stroke();
    ctx.fillStyle = '#2e6b5e'; ctx.beginPath();
    ctx.moveTo(656, 408); ctx.lineTo(724, 408); ctx.lineTo(706, 372); ctx.lineTo(674, 372); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a3'; ctx.beginPath(); ctx.arc(690, 406, 9, 0, 7); ctx.fill();
    // note
    ctx.save(); ctx.translate(500, 450); ctx.rotate(-0.06);
    rect(-46, -20, 92, 40, '#f2e8cf');
    ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2;
    [ -8, 2, 12 ].forEach(function (y) { ctx.beginPath(); ctx.moveTo(-36, y); ctx.lineTo(34, y); ctx.stroke(); });
    ctx.restore();
    text('a note…', 500, 486, 14, '#e8cf9e', 'center', 'italic');
    // drawer
    rr(556, 468, 176, 66, 6); grad(556, 468, 176, 66, '#6b4a2c', '#523722');
    ctx.strokeStyle = '#33241a'; ctx.lineWidth = 3; rr(556, 468, 176, 66, 6); ctx.stroke();
    if (S.drawerOpen) { rect(566, 478, 156, 20, '#241a10'); text('empty — crank taken', 644, 489, 13, '#cdb488', 'center'); }
    padlock(644, 512, 26, '#b08a3e', S.drawerOpen);
    text('DRAWER', 644, 548, 13, '#e8cf9e', 'center', 'bold');
    // mug + books on desk
    rect(452, 428, 54, 12, '#8c3b34'); rect(458, 416, 46, 12, '#33526e');
    rr(606, 428, 26, 24, 4); ctx.fillStyle = '#38655f'; ctx.fill();

    // rug with the symbol pattern
    rr(428, 556, 428, 82, 14); grad(428, 556, 428, 82, '#7a2e35', '#5c2129');
    ctx.strokeStyle = '#c8a75a'; ctx.lineWidth = 3; rr(440, 566, 404, 62, 10); ctx.stroke();
    drawSymbol('moon', 540, 597, 22, '#f2dfae');
    drawSymbol('star', 642, 597, 22, '#f2dfae');
    drawSymbol('wave', 744, 597, 24, '#f2dfae');
    // sleeping cat
    ctx.fillStyle = '#3a3a42';
    ctx.beginPath(); ctx.ellipse(822, 620, 30, 13, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(796, 613, 12, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(768, 596); ctx.lineTo(772, 584); ctx.lineTo(778, 594); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(780, 594); ctx.lineTo(786, 584); ctx.lineTo(788, 596); ctx.closePath(); ctx.fill();
    text('z z', 758, 584, 15, '#cdb488', 'center', 'italic');

    // hover highlight + label
    if (S.hover && !S.focus) {
      const s = S.hover;
      ctx.strokeStyle = 'rgba(255,217,138,0.95)'; ctx.lineWidth = 3;
      rr(s.x - 4, s.y - 4, s.w + 8, s.h + 8, 10); ctx.stroke();
      ctx.font = 'bold 16px Georgia, serif';
      const tw = ctx.measureText(s.label).width + 24;
      const lx = Math.min(Math.max(S.mouse.x - tw / 2, 8), W - tw - 8);
      const ly = Math.max(s.y - 40, 72);
      rr(lx, ly, tw, 30, 8); ctx.fillStyle = 'rgba(24,16,10,0.92)'; ctx.fill();
      text(s.label, lx + tw / 2, ly + 16, 16, '#ffe9b8', 'center', 'bold');
    }
  }

  function drawChrome() {
    // top banner
    grad(0, 0, W, 64, '#241a12', '#1a120c');
    drawSymbol('lantern', 40, 32, 20, '#ffd98a');
    text('THE LANTERN ROOM', 74, 26, 24, '#f2dfae', 'left', 'bold');
    text('an escape in three locks', 76, 48, 14, '#b39a72', 'left', 'italic');
    const locks = [
      { label: 'SAFE', done: S.safeOpen }, { label: 'DRAWER', done: S.drawerOpen },
      { label: 'DIALS', done: S.dialDone }, { label: 'DOOR', done: S.doorOpen },
    ];
    locks.forEach(function (l, i) {
      const x = 560 + i * 118;
      padlock(x, 34, 22, l.done ? '#7fae6a' : '#8a6a35', l.done);
      text(l.label, x + 26, 34, 14, l.done ? '#a8d89a' : '#cdb488', 'left', 'bold');
    });
    text('⏱ ' + fmt(S.won ? S.winTime : S.elapsed), 1246, 34, 22, '#f2dfae', 'right', 'bold');

    // message strip + inventory bar
    grad(0, 640, W, 80, '#241a12', '#170f09');
    rect(0, 640, W, 3, '#8a6a35');
    text(S.msg, 28, 664, 19, '#f7ecd2', 'left');
    text('INVENTORY', 28, 698, 13, '#b39a72', 'left', 'bold');
    const items = [
      { id: 'brass', name: 'Brass key', col: '#d8b25e' },
      { id: 'crank', name: 'Crank handle', col: '#c97b4a' },
      { id: 'iron', name: 'Iron key', col: '#c9c9c9' },
    ];
    items.forEach(function (it, i) {
      const x = 150 + i * 190;
      rr(x, 682, 176, 32, 8);
      ctx.fillStyle = has(it.id) ? 'rgba(255,217,138,0.16)' : 'rgba(255,255,255,0.04)'; ctx.fill();
      ctx.strokeStyle = has(it.id) ? '#c8a75a' : '#4a3a26'; ctx.lineWidth = 2; rr(x, 682, 176, 32, 8); ctx.stroke();
      if (has(it.id)) {
        if (it.id === 'crank') {
          ctx.strokeStyle = it.col; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(x + 16, 706); ctx.lineTo(x + 34, 690); ctx.stroke();
          ctx.fillStyle = '#8c3b34'; ctx.beginPath(); ctx.arc(x + 38, 688, 6, 0, 7); ctx.fill();
        } else drawSymbol('key', x + 26, 698, 13, it.col);
        text(it.name, x + 52, 699, 16, '#f2dfae', 'left', 'bold');
      } else text('· empty slot ·', x + 88, 699, 14, '#6e5a40', 'center', 'italic');
    });
    text('H hint · R restart', 1246, 698, 14, '#b39a72', 'right');
  }

  function overlayShell(box, title) {
    ctx.fillStyle = 'rgba(10,6,4,0.72)'; ctx.fillRect(0, 64, W, 576);
    rr(box.x, box.y, box.w, box.h, 14); grad(box.x, box.y, box.w, box.h, '#3a2a1c', '#2a1d12');
    ctx.strokeStyle = '#c8a75a'; ctx.lineWidth = 3; rr(box.x, box.y, box.w, box.h, 14); ctx.stroke();
    text(title, box.x + box.w / 2, box.y + 32, 24, '#f2dfae', 'center', 'bold');
    rr(box.x + box.w - 52, box.y + 8, 44, 44, 10); ctx.fillStyle = '#8c3b34'; ctx.fill();
    text('✕', box.x + box.w - 30, box.y + 31, 20, '#fff', 'center', 'bold');
  }

  function drawOverlay() {
    if (!S.focus) return;
    if (S.focus === 'keypad') {
      overlayShell(KEYPAD, 'SAFE KEYPAD');
      const bad = S.code.length === 4 && !S.codeOk && Date.now() - S.codeFlash < 550;
      rr(KEYPAD.x + 45, KEYPAD.y + 62, 210, 56, 8);
      ctx.fillStyle = S.codeOk ? '#7fae6a' : bad ? '#a03a34' : '#14231a'; ctx.fill();
      text(S.codeOk ? 'OPEN ✓' : (S.code + '····').slice(0, 4).split('').join(' '),
        KEYPAD.x + 150, KEYPAD.y + 91, 34, '#eaffea', 'center', 'bold');
      text('four digits — a year this room remembers', KEYPAD.x + 150, KEYPAD.y + 142, 15, '#cdb488', 'center', 'italic');
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'];
      keys.forEach(function (k, i) {
        const kx = KEYPAD.x + 45 + (i % 3) * 74, ky = KEYPAD.y + 168 + Math.floor(i / 3) * 58;
        rr(kx, ky, 62, 48, 9); grad(kx, ky, 62, 48, '#5d4128', '#46301d');
        ctx.strokeStyle = '#c8a75a'; ctx.lineWidth = 2; rr(kx, ky, 62, 48, 9); ctx.stroke();
        text(k, kx + 31, ky + 25, 24, '#f7ecd2', 'center', 'bold');
      });
    } else if (S.focus === 'dial') {
      overlayShell(DIALBOX, 'SYMBOL DIALS');
      text('click a dial to turn it — the rug remembers the order', DIALBOX.x + 250, DIALBOX.y + 72, 16, '#cdb488', 'center', 'italic');
      for (let i = 0; i < 3; i++) {
        const cx = DIALBOX.x + 110 + i * 140, cy = DIALBOX.y + 190;
        ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.arc(cx, cy, 58, 0, 7); ctx.fill();
        ctx.strokeStyle = '#c8a75a'; ctx.lineWidth = 4; ctx.stroke();
        ctx.strokeStyle = 'rgba(200,167,90,.5)'; ctx.lineWidth = 2;
        for (let t = 0; t < 6; t++) {
          const a = t * Math.PI / 3;
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 48, cy + Math.sin(a) * 48);
          ctx.lineTo(cx + Math.cos(a) * 56, cy + Math.sin(a) * 56); ctx.stroke();
        }
        drawSymbol(SYMBOLS[S.dials[i]], cx, cy, 30, '#ffe9b8');
        text(SYMBOLS[S.dials[i]].toUpperCase(), cx, cy + 84, 17, '#f2dfae', 'center', 'bold');
      }
      const now = S.dials.map(function (d) { return SYMBOLS[d]; }).join(' · ');
      text(now, DIALBOX.x + 250, DIALBOX.y + 330, 20, '#b39a72', 'center');
    } else {
      const box = { x: 340, y: 140, w: 600, h: 440 };
      if (S.focus === 'note') {
        overlayShell(box, 'THE NOTE');
        rr(box.x + 90, box.y + 80, 420, 280, 6); ctx.fillStyle = '#f2e8cf'; ctx.fill();
        text('“If you are reading this, the tide', box.x + 300, box.y + 140, 23, '#4a3a26', 'center', 'italic');
        text('has locked you in with my locks.', box.x + 300, box.y + 176, 23, '#4a3a26', 'center', 'italic');
        text('The safe remembers the year she', box.x + 300, box.y + 228, 23, '#4a3a26', 'center', 'italic');
        text('first shone. The drawer wants brass.', box.x + 300, box.y + 264, 23, '#4a3a26', 'center', 'italic');
        text('The dials follow the rug. — M.”', box.x + 300, box.y + 316, 23, '#4a3a26', 'center', 'italic');
      } else if (S.focus === 'painting') {
        overlayShell(box, 'THE LIGHTHOUSE');
        grad(box.x + 120, box.y + 70, 360, 250, '#2c4470', '#7d94b8');
        ctx.fillStyle = '#e8e2d4'; ctx.fillRect(box.x + 272, box.y + 130, 44, 150);
        ctx.fillStyle = '#b03a3a'; ctx.fillRect(box.x + 272, box.y + 162, 44, 26); ctx.fillRect(box.x + 272, box.y + 216, 44, 26);
        rect(box.x + 264, box.y + 104, 60, 28, '#2b2b2b');
        ctx.fillStyle = '#ffe9a3'; ctx.beginPath(); ctx.arc(box.x + 294, box.y + 118, 10, 0, 7); ctx.fill();
        grad(box.x + 120, box.y + 280, 360, 40, '#274b63', '#16283a');
        rr(box.x + 230, box.y + 336, 140, 36, 5); ctx.fillStyle = '#c8a75a'; ctx.fill();
        text('EST. 1874', box.x + 300, box.y + 355, 22, '#3a2a12', 'center', 'bold');
        text('“the year she first shone”', box.x + 300, box.y + 402, 18, '#cdb488', 'center', 'italic');
      } else if (S.focus === 'calendar') {
        overlayShell(box, 'JUNE');
        rr(box.x + 170, box.y + 70, 260, 320, 6); ctx.fillStyle = '#efe6d0'; ctx.fill();
        rect(box.x + 170, box.y + 70, 260, 52, '#8c3b34');
        text('JUNE', box.x + 300, box.y + 97, 30, '#f7ecd2', 'center', 'bold');
        ctx.fillStyle = '#4a3a26'; ctx.font = '19px Georgia, serif'; ctx.textAlign = 'center';
        let day = 1;
        for (let r = 0; r < 5 && day <= 30; r++) for (let c = 0; c < 7 && day <= 30; c++, day++) {
          const dx = box.x + 196 + c * 35, dy = box.y + 156 + r * 42;
          ctx.fillText(String(day), dx, dy);
          if (day === 3) { ctx.strokeStyle = '#b03a3a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(dx, dy - 2, 15, 0, 7); ctx.stroke(); }
        }
        text('the 3rd is circled, twice, in red', box.x + 300, box.y + 416, 18, '#cdb488', 'center', 'italic');
      }
    }
  }

  function drawWin() {
    if (!S.won) return;
    const grade = S.winTime <= 180 && S.hints === 0 ? 'S' : S.winTime <= 300 ? 'A' : S.winTime <= 480 ? 'B' : 'C';
    rr(390, 210, 500, 250, 16);
    ctx.fillStyle = 'rgba(26,18,12,0.94)'; ctx.fill();
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3; rr(390, 210, 500, 250, 16); ctx.stroke();
    text('YOU ESCAPED!', 640, 262, 42, '#ffe9b8', 'center', 'bold');
    text('three locks · one room · ' + fmt(S.winTime) + ' · ' + S.hints + ' hint' + (S.hints === 1 ? '' : 's'),
      640, 308, 19, '#cdb488', 'center');
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(640, 372, 38, 0, 7); ctx.fill();
    text(grade, 640, 374, 44, '#5c3a10', 'center', 'bold');
    text('press R to play again', 640, 434, 16, '#b39a72', 'center', 'italic');
  }

  function frame() {
    if (!S.won && !shot) S.elapsed = (Date.now() - S.started) / 1000;
    ctx.save();
    if (S.shake > 0) { ctx.translate((Math.random() - 0.5) * S.shake, 0); S.shake *= 0.82; if (S.shake < 0.4) S.shake = 0; }
    drawRoom();
    ctx.restore();
    drawChrome();
    drawOverlay();
    drawWin();
    // sparkles
    S.sparkle = S.sparkle.filter(function (p) { return p.life > 0; });
    S.sparkle.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.02;
      ctx.globalAlpha = Math.max(p.life, 0);
      drawSymbol('star', p.x, p.y, 7, '#ffd98a');
      ctx.globalAlpha = 1;
    });
    requestAnimationFrame(frame);
  }
  frame();
})();
