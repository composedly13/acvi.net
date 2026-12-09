/* acvi 연재 — 글 페이지 동작: 목차, 수식(KaTeX), 코드 색(highlight.js), 강의 영상 불러오기.
   JS 없어도 본문 · 그림 · 코드 그대로 읽힘(수식은 원문 TeX로 표시). */
(function () {
  'use strict';
  var prose = document.querySelector('.prose');
  if (!prose) return;

  /* ---------- 수식: \( … \) 줄 안, \[ … \] · $$ … $$ 단독 ---------- */
  if (window.renderMathInElement) {
    window.renderMathInElement(prose, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false }
      ],
      ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code'],
      throwOnError: false
    });
  }

  /* ---------- 코드: <pre><code class="language-python"> ---------- */
  [].forEach.call(prose.querySelectorAll('pre > code'), function (el) {
    var m = /language-([\w-]+)/.exec(el.className);
    if (m) el.parentNode.setAttribute('data-lang', m[1]);
    if (window.hljs) window.hljs.highlightElement(el);
  });

  /* ---------- 목차: 본문 h2로 자동 ---------- */
  var toc = document.querySelector('.toc ol');
  var heads = [].slice.call(prose.querySelectorAll('h2'));
  if (toc && heads.length) {
    heads.forEach(function (h, i) {
      if (!h.id) h.id = 's' + (i + 1);
      var li = document.createElement('li'), a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent;
      li.appendChild(a);
      toc.appendChild(li);
    });
    var links = [].slice.call(toc.querySelectorAll('a'));
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function () {
        var cur = 0;
        heads.forEach(function (h, i) { if (h.getBoundingClientRect().top < window.innerHeight * 0.35) cur = i; });
        links.forEach(function (a, i) { if (i === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      }, { rootMargin: '0px 0px -60% 0px' });
      heads.forEach(function (h) { io.observe(h); });
    }
  } else if (toc) {
    toc.closest('.toc').hidden = true;
  }

  /* ---------- 강의 영상: <div class="video" data-yt="영상ID"> — 누를 때만 YouTube 불러옴 ---------- */
  [].forEach.call(document.querySelectorAll('.video[data-yt]'), function (box) {
    var id = box.getAttribute('data-yt'), title = box.getAttribute('data-title') || '강의 영상';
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
})();
