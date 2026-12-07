/* acvi — 동작 전용. 없어도 내용은 전부 보임(첫 화면 판은 정적 SVG로 표시).
   메뉴 펼침, 첫 화면 모래 판, 프로젝트 신호별 보기, 소리 계측 시연, 문의 메일 작성, 나타나기. */
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () {
    menu();
    sand();
    tabs();
    live();
    ask();
    reveal();
  });

  /* ---------- 메뉴(좁은 화면) ---------- */
  function menu() {
    var btn = document.querySelector('.menu-btn'), box = document.getElementById('menu');
    if (!btn || !box) return;
    function set(open) {
      btn.setAttribute('aria-expanded', open);
      box.classList.toggle('open', open);
    }
    btn.addEventListener('click', function () { set(!box.classList.contains('open')); });
    box.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('open')) { set(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (box.classList.contains('open') && !e.target.closest('.gnav')) set(false); });
  }

  /* ---------- 첫 화면: 흩어진 모래가 마디선으로 모임 ----------
     마디선 = 정적 SVG의 .sand-line path. 입자 목표점은 그 path 위에서 뽑음.
     움직임 줄이기 설정이면 아무것도 하지 않음(정적 SVG 그대로). */
  function sand() {
    var fig = document.querySelector('[data-sand]');
    if (!fig || still) return;
    var cv = fig.querySelector('canvas'), line = fig.querySelector('.sand-line');
    if (!cv || !line || !cv.getContext || !line.getTotalLength) return;
    var g = cv.getContext('2d');
    var W = 0, D = 1, P = [], N, t0 = 0, raf = 0, seen = true, ptr = null, done = false;
    var INTRO = 2600, SAND = '#ECE7DB';
    var total = line.getTotalLength();

    function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
    function build() {
      N = W < 520 ? 1500 : 2600;
      P = [];
      for (var i = 0; i < N; i++) {
        var tx, ty, stray = Math.random() < .07;
        if (stray) { tx = Math.random(); ty = Math.random(); }
        else {
          var p = line.getPointAtLength(Math.random() * total), s = Math.random() < .14 ? .018 : .0065;
          tx = p.x / 100 + gauss() * s; ty = p.y / 100 + gauss() * s;
        }
        P.push({ tx: tx, ty: ty, x: Math.random(), y: Math.random(), sx: 0, sy: 0, vx: 0, vy: 0,
          d: Math.random() * 700, dur: 1500 + Math.random() * 900, a: stray ? .45 : (.6 + Math.random() * .4), r: Math.random() < .2 ? 1.6 : 1.1 });
      }
      P.forEach(function (p) { p.sx = p.x; p.sy = p.y; });
    }
    function size() {
      var r = cv.getBoundingClientRect();
      D = Math.min(window.devicePixelRatio || 1, 2); W = r.width;
      cv.width = Math.round(r.width * D); cv.height = Math.round(r.height * D);
      g.setTransform(D, 0, 0, D, 0, 0);
      if (!P.length) build();
      draw();
    }
    function draw() {
      g.clearRect(0, 0, W, W);
      g.fillStyle = SAND;
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        g.globalAlpha = p.a;
        g.fillRect(p.x * W - p.r / 2, p.y * W - p.r / 2, p.r, p.r);
      }
      g.globalAlpha = 1;
    }
    function ease(t) { return 1 - Math.pow(1 - t, 3); }
    function step(now) {
      raf = 0;
      if (!seen) return;
      var el = now - t0, moving = false, i, p;
      for (i = 0; i < P.length; i++) {
        p = P[i];
        if (!done) {
          var t = Math.max(0, Math.min(1, (el - p.d) / p.dur)), e = ease(t), j = (1 - e) * .006;
          p.x = p.sx + (p.tx - p.sx) * e + gauss() * j;
          p.y = p.sy + (p.ty - p.sy) * e + gauss() * j;
          if (t < 1) moving = true;
        } else {
          // 손을 올린 자리: 살짝 튀었다가 다시 마디선으로
          if (ptr) {
            var dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy;
            if (d2 < .006) { var f = (.006 - d2) * .9 + .0006; p.vx += dx * f * 26 + gauss() * .0012; p.vy += dy * f * 26 + gauss() * .0012; }
          }
          p.vx += (p.tx - p.x) * .045; p.vy += (p.ty - p.y) * .045;
          p.vx *= .84; p.vy *= .84;
          p.x += p.vx; p.y += p.vy;
          if (Math.abs(p.vx) + Math.abs(p.vy) > .00004 || Math.abs(p.x - p.tx) + Math.abs(p.y - p.ty) > .0004) moving = true;
          else { p.x = p.tx; p.y = p.ty; p.vx = p.vy = 0; }
        }
      }
      if (!done && el > INTRO + 800) done = true;
      draw();
      if (moving || ptr || !done) raf = requestAnimationFrame(step);
    }
    function kick() { if (!raf && seen) raf = requestAnimationFrame(step); }

    fig.classList.add('moving');
    size();
    t0 = performance.now();
    kick();
    window.addEventListener('resize', function () { size(); });
    cv.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !done) return;
      var r = cv.getBoundingClientRect();
      ptr = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      kick();
    });
    cv.addEventListener('pointerleave', function () { ptr = null; kick(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        seen = es[0].isIntersecting;
        if (seen) { if (!done) t0 = performance.now() - Math.min(performance.now() - t0, INTRO); kick(); }
      }).observe(fig);
    }
    document.addEventListener('visibilitychange', function () { seen = !document.hidden; if (seen) kick(); });
  }

  /* ---------- 프로젝트 신호별 보기 ---------- */
  function tabs() {
    var box = document.querySelector('.tabs');
    if (!box) return;
    box.classList.add('on');
    var btns = [].slice.call(box.querySelectorAll('button'));
    var cards = [].slice.call(document.querySelectorAll('.card'));
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-sig');
        btns.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        cards.forEach(function (c) { c.classList.toggle('off', k !== 'all' && (' ' + c.getAttribute('data-sig') + ' ').indexOf(' ' + k + ' ') < 0); });
      });
    });
  }

  /* ---------- 소리 계측 시연: 마이크 입력을 기기 안에서만 처리 ---------- */
  function live() {
    var box = document.querySelector('.live');
    if (!box) return;
    var btn = box.querySelector('.mic'), note = box.querySelector('.live-note');
    // 버튼은 항상 보임. 쓸 수 없는 환경이면 비활성 + 이유 표시(브라우저는 https · localhost에서만 마이크 허용)
    function off(why) { btn.disabled = true; if (note) note.textContent = why; }
    if (window.isSecureContext === false) return off('보안 연결(https)에서만 마이크 사용 가능');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !(window.AudioContext || window.webkitAudioContext)) return off('이 브라우저 마이크 입력 미지원');
    box.classList.add('on');
    var cv = box.querySelector('canvas'), g = cv.getContext('2d');
    var hz = box.querySelector('[data-m=hz]'), db = box.querySelector('[data-m=db]');
    var ac, an, stream, raf, td, fd, N = 2048;
    function size() { var r = window.devicePixelRatio || 1; cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; g.setTransform(r, 0, 0, r, 0, 0); }
    function frame() {
      var w = cv.clientWidth, h = cv.clientHeight, i;
      an.getFloatTimeDomainData(td); an.getFloatFrequencyData(fd);
      var rms = 0; for (i = 0; i < N; i++) rms += td[i] * td[i]; rms = Math.sqrt(rms / N);
      var peak = 1; for (i = 2; i < fd.length; i++) if (fd[i] > fd[peak]) peak = i;
      var gain = Math.min(8, .35 / Math.max(rms * 1.4, .02));
      g.clearRect(0, 0, w, h); g.strokeStyle = '#1A1B1D'; g.lineWidth = 1.2; g.lineJoin = 'round'; g.beginPath();
      for (i = 0; i < N; i += 2) { var x = i / (N - 1) * w, y = h / 2 - td[i] * gain * h / 2; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
      var level = 20 * Math.log10(Math.max(rms, 1e-6));
      hz.textContent = level > -60 ? Math.round(peak * ac.sampleRate / an.fftSize) + 'Hz' : '—';
      db.textContent = Math.max(-90, Math.round(level)) + 'dB';
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      if (ac) ac.close(); ac = stream = null; box.classList.remove('listening');
      btn.textContent = '마이크 켜기'; hz.textContent = db.textContent = '—';
    }
    btn.addEventListener('click', function () {
      if (ac) return stop();
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) {
        stream = s; ac = new (window.AudioContext || window.webkitAudioContext)();
        an = ac.createAnalyser(); an.fftSize = N; an.smoothingTimeConstant = .6;
        ac.createMediaStreamSource(s).connect(an);
        td = new Float32Array(N); fd = new Float32Array(an.frequencyBinCount);
        box.classList.add('listening'); size(); btn.textContent = '마이크 끄기'; frame();
      }).catch(function () { if (note) note.textContent = '마이크 권한 없음 · 브라우저 설정에서 허용 후 다시 시도'; });
    });
    window.addEventListener('resize', function () { if (ac) size(); });
  }

  /* ---------- 문의: 입력 내용을 메일 앱으로 ---------- */
  function ask() {
    var f = document.querySelector('form.ask');
    if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var lines = [], sig = [];
      [].forEach.call(f.elements, function (el) {
        if (!el.name) return;
        if (el.type === 'checkbox') { if (el.checked) sig.push(el.value); return; }
        if (el.value.trim()) lines.push(el.name + ': ' + el.value.trim());
      });
      if (sig.length) lines.splice(2, 0, '신호 종류: ' + sig.join(', '));
      var subj = '[acvi 문의] ' + (f.elements['감지 대상'].value.trim() || '의뢰');
      location.href = 'mailto:kim@acvi.net?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(lines.join('\n'));
    });
  }

  /* ---------- 화면에 들어올 때 나타나기 ---------- */
  function reveal() {
    if (still || !('IntersectionObserver' in window)) return;
    var els = [].slice.call(document.querySelectorAll('.news li, .card, .figures > div, .matrix tbody tr, .live, .highlights > div, .spec, .pnav'));
    els.forEach(function (el) { el.classList.add('rv'); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target, sib = [].indexOf.call(el.parentElement.children, el);
        el.style.transitionDelay = Math.min(sib, 5) * 60 + 'ms';
        el.classList.add('in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }
})();
