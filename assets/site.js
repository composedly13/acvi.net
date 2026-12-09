/* acvi — 동작 전용. 없어도 내용은 전부 보임(첫 화면 계측 화면은 정적 SVG로 표시).
   메뉴 펼침, 첫 화면 측정 커서, 프로젝트 신호별 보기, 소리 계측 시연, 문의 메일 작성, 나타나기, 영상 불러오기. */
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ready(fn) { if (document.readyState !== 'loading') fn(); else document.addEventListener('DOMContentLoaded', fn); }
  ready(function () {
    menu();
    scope();
    tabs();
    live();
    ask();
    reveal();
    videos();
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

  /* ---------- 첫 화면: XY 계측 화면 ----------
     로고 a와 같은 기하: 원 궤적(소리 X · 진동 Y, Δφ 90°) + 안쪽 커서(X +0.60) + 측정점 2(Y ±0.80).
     로드 시 한 번(약 1.8초): 궤적이 그려지고 커서가 바깥(X +1)에서 제자리로 미끄러져 측정점이 켜짐.
     그 뒤 마우스 X를 따라 커서가 살짝(+0.35 ~ +0.85) 움직이고 판독값이 바뀜.
     움직임 줄이기 · JS 없음이면 정적 SVG(최종 상태) 그대로. */
  function scope() {
    var fig = document.querySelector('[data-scope]');
    if (!fig || still) return;
    function $(n) { return document.getElementById('sc-' + n); }
    var trace = $('trace'), glow = $('glow'), ghost = $('ghost'), cur = $('cur'), seg = $('seg'), p1 = $('p1'), p2 = $('p2');
    if (!trace || !cur || !trace.getTotalLength) return;
    var ro = fig.querySelector('.readout'), rx = fig.querySelector('[data-ro=x]'), ry = fig.querySelector('[data-ro=y]');
    var hero = fig.closest('.hero') || fig;
    var C = 320, R = 240, S = 640, U0 = .6, u = U0, target = U0, raf = 0, ready = false;
    var L = 2 * Math.PI * R, DRAW = 900, SLIDE = 900;

    function n(v) { return v.toFixed(2); }
    function set(v) {
      var y = R * Math.sqrt(Math.max(0, 1 - v * v)), x = C + R * v, big = v > 0 ? 1 : 0;
      var a = 'M' + n(x) + ' ' + n(C - y), b = ' ' + n(x) + ' ' + n(C + y);
      var tr = a + 'A' + R + ' ' + R + ' 0 ' + big + ' 0' + b;
      trace.setAttribute('d', tr); glow.setAttribute('d', tr);
      ghost.setAttribute('d', a + 'A' + R + ' ' + R + ' 0 ' + (1 - big) + ' 1' + b);
      cur.setAttribute('transform', 'translate(' + n(x) + ' 0)');
      seg.setAttribute('d', 'M0 ' + n(C - y) + 'V' + n(C + y));
      p1.setAttribute('transform', 'translate(0 ' + n(C - y) + ')');
      p2.setAttribute('transform', 'translate(0 ' + n(C + y) + ')');
      if (ro) { ro.style.left = (x / S * 100).toFixed(2) + '%'; ro.style.top = ((C - y) / S * 100).toFixed(2) + '%'; }
      if (rx) rx.textContent = (v < 0 ? '−' : '+') + Math.abs(v).toFixed(2);
      if (ry) ry.textContent = '±' + (y / R).toFixed(2);
    }
    function op(el, v) { if (el) el.style.opacity = v; }
    function ease(t) { return 1 - Math.pow(1 - t, 3); }

    // 첫 화면이 안 보이는 채로 열리면(#문의 등 바로가기 · 새로고침 스크롤) 소개 움직임 없이 최종 상태에서 추적만
    if (fig.getBoundingClientRect().bottom <= 0 || /^#(?!main$)./.test(location.hash)) { set(U0); ready = true; }
    else intro0();
    function intro0() {
      // 시작 상태: 커서 · 측정점 · 판독 숨김, 궤적은 안 그려진 원
      set(.999);
      [trace, glow].forEach(function (p) { p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
      op(cur, 0); op(p1, 0); op(p2, 0); op(ghost, 0); op(ro, 0);
      var t0 = performance.now();
      function intro(now) {
        var t = now - t0;
        if (t < DRAW) {
          var e = ease(t / DRAW);
          [trace, glow].forEach(function (p) { p.style.strokeDashoffset = L * (1 - e); });
          raf = requestAnimationFrame(intro); return;
        }
        [trace, glow].forEach(function (p) { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; });
        var k = Math.min(1, (t - DRAW) / SLIDE), e2 = ease(k);
        u = .999 + (U0 - .999) * e2;
        set(u);
        op(cur, Math.min(1, k * 4)); op(ghost, e2);
        op(p1, e2); op(p2, e2); op(ro, Math.max(0, (k - .6) / .4));
        if (k < 1) { raf = requestAnimationFrame(intro); return; }
        [cur, p1, p2, ghost, ro].forEach(function (el) { if (el) el.style.opacity = ''; });
        raf = 0; u = U0; ready = true;
      }
      raf = requestAnimationFrame(intro);
    }

    function follow() {
      raf = 0;
      u += (target - u) * .14;
      if (Math.abs(target - u) < .001) u = target;
      set(u);
      if (u !== target) raf = requestAnimationFrame(follow);
    }
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !ready) return;
      var r = hero.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width;
      target = Math.max(.35, Math.min(.85, U0 + (nx - .5) * .5));
      if (!raf) raf = requestAnimationFrame(follow);
    });
    hero.addEventListener('pointerleave', function () {
      if (!ready) return;
      target = U0; if (!raf) raf = requestAnimationFrame(follow);
    });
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
    var cv = box.querySelector('canvas'), g = cv.getContext('2d'), chl = box.querySelector('.live-ch');
    var hz = box.querySelector('[data-m=hz]'), db = box.querySelector('[data-m=db]');
    var ac, an, stream, raf, td, fd, N = 2048;
    function size() { var r = window.devicePixelRatio || 1; cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r; g.setTransform(r, 0, 0, r, 0, 0); }
    function frame() {
      var w = cv.clientWidth, h = cv.clientHeight, i;
      an.getFloatTimeDomainData(td); an.getFloatFrequencyData(fd);
      var rms = 0; for (i = 0; i < N; i++) rms += td[i] * td[i]; rms = Math.sqrt(rms / N);
      var peak = 1; for (i = 2; i < fd.length; i++) if (fd[i] > fd[peak]) peak = i;
      var gain = Math.min(8, .35 / Math.max(rms * 1.4, .02));
      g.clearRect(0, 0, w, h); g.strokeStyle = '#4FE3D6'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath();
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
      btn.textContent = '측정 시작'; hz.textContent = db.textContent = '—';
      if (chl) chl.textContent = 'CH1 · 음향 · 대기';
    }
    btn.addEventListener('click', function () {
      if (ac) return stop();
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (s) {
        stream = s; ac = new (window.AudioContext || window.webkitAudioContext)();
        an = ac.createAnalyser(); an.fftSize = N; an.smoothingTimeConstant = .6;
        ac.createMediaStreamSource(s).connect(an);
        td = new Float32Array(N); fd = new Float32Array(an.frequencyBinCount);
        box.classList.add('listening'); size(); btn.textContent = '측정 중지';
        if (chl) chl.textContent = 'CH1 · 음향 · 입력';
        frame();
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
      if (sig.length) lines.splice(2, 0, '계측 신호: ' + sig.join(', '));
      var subj = '[acvi 문의] ' + (f.elements['검출 대상'].value.trim() || '의뢰');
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

  /* ---------- 영상: <div class="video" data-yt="영상ID" data-title="제목"> — 누를 때만 YouTube 불러옴(홈 · 연재 글 공용) ---------- */
  function videos() {
    [].forEach.call(document.querySelectorAll('.video[data-yt]'), function (box) {
      var id = box.getAttribute('data-yt'), title = box.getAttribute('data-title') || '영상';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'video-play';
      btn.setAttribute('aria-label', title + ' 재생');
      var shade = 'linear-gradient(rgba(7,13,26,.55),rgba(7,13,26,.55)),', ytimg = 'https://i.ytimg.com/vi/' + encodeURIComponent(id);
      btn.style.backgroundImage = shade + 'url(' + ytimg + '/hqdefault.jpg)';
      /* 16:9 고해상도 표지가 있으면 그것으로(없으면 YouTube가 120px 빈 그림을 줌) */
      var hi = new Image();
      hi.onload = function () { if (hi.naturalWidth > 120) btn.style.backgroundImage = shade + 'url(' + hi.src + ')'; };
      hi.src = ytimg + '/maxresdefault.jpg';
      btn.innerHTML = '<svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="34"/><path d="M29 24v24l20-12z" fill="#4FE3D6" stroke="none"/></svg><span>' + title.replace(/[<>&]/g, '') + '</span>';
      btn.addEventListener('click', function () {
        var f = document.createElement('iframe');
        f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
        f.title = title;
        f.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
        f.allowFullscreen = true;
        box.replaceChild(f, btn);
      });
      var fb = box.querySelector('a');
      if (fb) box.removeChild(fb);
      box.appendChild(btn);
    });
  }
})();
