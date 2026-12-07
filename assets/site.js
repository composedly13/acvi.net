/* acvi — 동작 전용. 없어도 내용은 전부 보임.
   메뉴 펼침, 첫 화면 슬라이드, 프로젝트 신호별 보기, 소리 계측 시연, 화면에 들어올 때 나타나기. */
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('DOMContentLoaded', function () {
    menu();
    stage();
    tabs();
    live();
    ask();
    reveal();
  });

  /* ---------- 메뉴 ---------- */
  function menu() {
    var btn = document.querySelector('.menu-btn'), nav = document.getElementById('menu');
    if (!btn || !nav) return;
    function set(open) {
      btn.setAttribute('aria-expanded', open);
      nav.hidden = !open;
      document.body.classList.toggle('menu-open', open);
    }
    btn.addEventListener('click', function () { set(nav.hidden); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !nav.hidden) { set(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (!nav.hidden && !e.target.closest('.gnav')) set(false); });
  }

  /* ---------- 첫 화면 슬라이드 ---------- */
  function stage() {
    var el = document.querySelector('.stage');
    if (!el) return;
    var slides = [].slice.call(el.querySelectorAll('.slide'));
    var bars = [].slice.call(el.querySelectorAll('.bars button'));
    var count = el.querySelector('.count b'), pause = el.querySelector('.pause');
    var n = slides.length, i = 0, DUR = 6000, timer = null, left = DUR, t0 = 0;
    var paused = still, hover = false, seen = true;
    el.style.setProperty('--dur', DUR / 1000 + 's');

    function show(k) {
      i = (k + n) % n;
      slides.forEach(function (s, j) {
        var on = j === i;
        s.classList.toggle('is-on', on);
        if (on) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
        [].forEach.call(s.querySelectorAll('a'), function (a) { a.tabIndex = on ? 0 : -1; });
      });
      bars.forEach(function (b, j) {
        b.classList.toggle('done', j < i);
        if (j === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        var bar = b.querySelector('i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
      });
      count.textContent = (i + 1 < 10 ? '0' : '') + (i + 1);
      left = DUR; run();
    }
    function run() {
      clearTimeout(timer);
      var stop = paused || hover || !seen;
      el.classList.toggle('paused', stop);
      if (stop) return;
      t0 = Date.now();
      timer = setTimeout(function () { show(i + 1); }, left);
    }
    function hold() { if (timer && !el.classList.contains('paused')) left = Math.max(0, left - (Date.now() - t0)); }

    bars.forEach(function (b, j) { b.addEventListener('click', function () { show(j); }); });
    pause.addEventListener('click', function () {
      hold(); paused = !paused;
      pause.setAttribute('aria-label', paused ? '자동 넘김 재생' : '자동 넘김 정지');
      run();
    });
    el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hold(); hover = true; run(); } });
    el.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hover = false; run(); } });
    el.addEventListener('focusin', function () { hold(); hover = true; run(); });
    el.addEventListener('focusout', function () { hover = false; run(); });

    // 밀어서 넘기기
    var x0 = null;
    el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 48) show(i + (dx < 0 ? 1 : -1));
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') show(i + 1);
      else if (e.key === 'ArrowLeft') show(i - 1);
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { hold(); seen = es[0].isIntersecting; run(); }).observe(el);
    }
    document.addEventListener('visibilitychange', function () { hold(); seen = !document.hidden; run(); });
    if (paused) pause.setAttribute('aria-label', '자동 넘김 재생');
    show(0);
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
    if (!box || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !(window.AudioContext || window.webkitAudioContext)) return;
    box.classList.add('on');
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), btn = box.querySelector('.mic');
    var hz = box.querySelector('[data-m=hz]'), db = box.querySelector('[data-m=db]');
    var ac, an, stream, raf, td, fd, N = 2048;
    function size() { var r = window.devicePixelRatio || 1; cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; g.setTransform(r, 0, 0, r, 0, 0); idle(); }
    function idle() {
      var w = cv.clientWidth, h = cv.clientHeight;
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    }
    function frame() {
      var w = cv.clientWidth, h = cv.clientHeight, i;
      an.getFloatTimeDomainData(td); an.getFloatFrequencyData(fd);
      var rms = 0; for (i = 0; i < N; i++) rms += td[i] * td[i]; rms = Math.sqrt(rms / N);
      var peak = 1; for (i = 2; i < fd.length; i++) if (fd[i] > fd[peak]) peak = i;
      var gain = Math.min(8, .35 / Math.max(rms * 1.4, .02));
      g.clearRect(0, 0, w, h); g.strokeStyle = '#FF5B2E'; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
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
      btn.textContent = '마이크 켜기'; hz.textContent = db.textContent = '—'; idle();
    }
    btn.addEventListener('click', function () {
      if (ac) return stop();
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) {
        stream = s; ac = new (window.AudioContext || window.webkitAudioContext)();
        an = ac.createAnalyser(); an.fftSize = N; an.smoothingTimeConstant = .6;
        ac.createMediaStreamSource(s).connect(an);
        td = new Float32Array(N); fd = new Float32Array(an.frequencyBinCount);
        box.classList.add('listening'); btn.textContent = '마이크 끄기'; frame();
      }).catch(function () { btn.textContent = '마이크 사용 불가'; btn.disabled = true; });
    });
    window.addEventListener('resize', size); size();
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
