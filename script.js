(() => {
  const N = 33;
  const STEP = 360 / N;
  const GAME_TIME = 30;

  const $ = id => document.getElementById(id);
  const stage = $('stage'), ring = $('ring');
  const mainEl = $('main'), subEl = $('sub'), timeEl = $('time'), comboEl = $('combo');
  const centerNum = $('centerNum'), hint = $('hint');

  let mode = 'zikr';
  let rot = 0, vel = 0;          // daraja, daraja/soniya
  let dragging = false, lastA = 0, lastT = 0;
  let lastM = 0;                 // oxirgi kesib o'tilgan munchoq indeksi
  let count = 0, rounds = 0;
  let score = 0, combo = 0, time = GAME_TIME, running = false, timer = null;
  let soundOn = true;
  let types = [];
  let beads = [];
  let R = 150;
  let best = +(localStorage.getItem('chotkiBest') || 0);
  $('best').textContent = best;

  /* ---------- ovoz ---------- */
  let ac;
  function tone(freq, dur = .06, vol = .12, type = 'sine') {
    if (!soundOn) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + dur);
      o.connect(g).connect(ac.destination);
      o.start(); o.stop(ac.currentTime + dur);
    } catch (e) {}
  }
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  /* ---------- munchoqlar ---------- */
  function randType() {
    const r = Math.random();
    if (r < .12) return 'gold';
    if (r < .27) return 'red';
    return 'normal';
  }
  function buildTypes() {
    types = [];
    for (let i = 0; i < N; i++) {
      types.push(mode === 'game' ? randType() : (i === 0 ? 'imom' : 'normal'));
    }
  }
  function build() {
    ring.querySelectorAll('.bead').forEach(b => b.remove());
    beads = [];
    for (let i = 0; i < N; i++) {
      const b = document.createElement('div');
      b.appendChild(document.createElement('i'));
      ring.appendChild(b);
      beads.push(b);
    }
    paintTypes();
    size();
  }
  function paintTypes() {
    beads.forEach((b, i) => b.className = 'bead ' + types[i]);
  }
  function size() {
    const w = stage.clientWidth;
    R = w / 2 - w * 0.075;
    const bs = Math.max(20, Math.round(w * 0.082));
    stage.style.setProperty('--bs', bs + 'px');
    render();
  }
  function render() {
    for (let i = 0; i < N; i++) {
      const a = i * STEP + rot;
      beads[i].style.transform = `rotate(${a}deg) translateY(${-R}px)`;
    }
  }

  /* ---------- hisob ---------- */
  function bump() {
    centerNum.classList.add('bump');
    setTimeout(() => centerNum.classList.remove('bump'), 90);
  }
  function popBead(i) {
    const b = beads[i];
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  }
  function updateHud() {
    if (mode === 'zikr') {
      mainEl.textContent = count;
      subEl.textContent = rounds;
      centerNum.textContent = count % N;
    } else {
      mainEl.textContent = score;
      subEl.textContent = count;
      centerNum.textContent = score;
      comboEl.textContent = 'x' + combo;
      timeEl.textContent = Math.ceil(time);
    }
  }
  function onPass(i) {
    popBead(i);
    const t = types[i];
    if (mode === 'zikr') {
      count++;
      if (count % N === 0) { rounds++; tone(660, .25, .15); buzz(40); }
      else { tone(420 + (count % N) * 4, .04, .08); buzz(6); }
      hint.textContent = (count % N === 0) ? 'Bir aylanish tugadi!' : 'Davom eting…';
    } else {
      if (!running) return;
      count++;
      if (t === 'gold') {
        combo++;
        score += 3 + combo;
        tone(880 + combo * 30, .12, .15, 'triangle'); buzz(15);
      } else if (t === 'red') {
        combo = 0;
        score = Math.max(0, score - 3);
        tone(130, .18, .2, 'sawtooth'); buzz(60);
        stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
      } else {
        score += 1;
        tone(480, .04, .07);
      }
      types[i] = randType();
      // bir oz kechikib rangni yangilaymiz (o'tib bo'lgach)
      setTimeout(() => { beads[i].className = 'bead ' + types[i]; }, 150);
    }
    bump();
    updateHud();
  }
  function checkCross() {
    const m = Math.floor(rot / STEP);
    if (m === lastM) return;
    if (m > lastM) {
      // oldinga (soat yo'nalishi): har bir kesib o'tilgan munchoq hisoblanadi
      const steps = Math.min(m - lastM, 6);
      for (let k = 1; k <= steps; k++) {
        const idx = (((-(lastM + k)) % N) + N) % N;
        onPass(idx);
      }
    }
    lastM = m;
  }

  /* ---------- harakat ---------- */
  const angleOf = e => {
    const r = stage.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    return Math.atan2(dx, -dy) * 180 / Math.PI;
  };
  stage.addEventListener('pointerdown', e => {
    dragging = true; vel = 0;
    stage.setPointerCapture(e.pointerId);
    lastA = angleOf(e); lastT = performance.now();
    ac && ac.state === 'suspended' && ac.resume();
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    const a = angleOf(e), t = performance.now();
    let d = a - lastA;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    rot += d;
    const dt = Math.max(1, t - lastT) / 1000;
    vel = vel * .6 + (d / dt) * .4;
    lastA = a; lastT = t;
    checkCross(); render();
  });
  const endDrag = () => { dragging = false; };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  function nudge() { vel = Math.max(vel, 0) + 260; tone(300, .05, .05); }
  $('nudge').addEventListener('click', nudge);
  window.addEventListener('keydown', e => {
    if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); nudge(); }
  });
  stage.addEventListener('wheel', e => { e.preventDefault(); vel += e.deltaY * 1.2; }, { passive: false });

  let prev = performance.now();
  function loop(now) {
    const dt = Math.min(.05, (now - prev) / 1000); prev = now;
    if (!dragging && Math.abs(vel) > 1) {
      rot += vel * dt;
      vel *= Math.pow(.18, dt);   // ishqalanish
      checkCross(); render();
    }
    if (running) {
      time -= dt;
      if (time <= 0) endGame();
      timeEl.textContent = Math.max(0, Math.ceil(time));
    }
    requestAnimationFrame(loop);
  }

  /* ---------- o'yin ---------- */
  function startGame() {
    score = 0; combo = 0; count = 0; time = GAME_TIME; running = true;
    buildTypes(); paintTypes();
    hint.textContent = 'Oltinni ushlang, qizildan qoching!';
    $('startBtn').textContent = 'Jarayonda…';
    updateHud();
    $('overlay').classList.remove('show');
  }
  function endGame() {
    running = false; time = 0;
    $('startBtn').textContent = 'Boshlash';
    $('finalScore').textContent = score;
    if (score > best) {
      best = score; localStorage.setItem('chotkiBest', best);
      $('finalBest').textContent = '🏆 Yangi rekord!';
    } else $('finalBest').textContent = 'Rekord: ' + best;
    $('best').textContent = best;
    $('overlay').classList.add('show');
    tone(523, .2, .15); setTimeout(() => tone(659, .2, .15), 150); setTimeout(() => tone(784, .3, .15), 300);
  }
  $('startBtn').addEventListener('click', () => { if (!running) startGame(); });
  $('again').addEventListener('click', startGame);

  function resetAll() {
    running = false; count = 0; rounds = 0; score = 0; combo = 0; time = GAME_TIME; vel = 0;
    $('startBtn').textContent = 'Boshlash';
    $('overlay').classList.remove('show');
    buildTypes(); paintTypes();
    hint.textContent = mode === 'game' ? '«Boshlash» ni bosing' : 'Munchoqni aylantiring';
    updateHud();
  }
  $('reset').addEventListener('click', resetAll);
  $('sound').addEventListener('click', e => {
    soundOn = !soundOn; e.target.textContent = soundOn ? '🔊' : '🔇';
  });

  document.querySelectorAll('.mode').forEach(btn => btn.addEventListener('click', () => {
    document.querySelectorAll('.mode').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    mode = btn.dataset.mode;
    document.body.dataset.mode = mode;
    $('lblMain').textContent = mode === 'game' ? 'Ball' : 'Sanoq';
    $('lblSub').textContent = mode === 'game' ? 'Munchoq' : 'Aylanish';
    resetAll();
  }));

  window.addEventListener('resize', size);
  document.body.dataset.mode = mode;
  buildTypes(); build(); updateHud();
  requestAnimationFrame(loop);
})();
