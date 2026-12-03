/* 리듬 하우스 메트로놈 — 언어 (v1.9.0)
   한국어가 원본이고, 영어는 js/i18n-en.js의 사전으로 바꿔 보여 줌.
   · 고르는 곳: 설정 → 언어 · Language (기기 따라 / 한국어 / English)
   · 스크립트 안의 글: RHT('한국어 글') → 영어일 때 사전의 글
   · 화면(HTML)에 처음부터 있는 글: 이 파일이 열릴 때 한 번 바꿈
   · 시험 · 스토어 화면 캡처용: 주소 끝에 ?lang=en 또는 ?lang=ko */
(function (w, d) {
  'use strict';
  var KEY = 'rhm.lang';
  var pick = 'auto';
  try { pick = localStorage.getItem(KEY) || 'auto'; } catch (e) { /* 무시 */ }
  var m = /[?&]lang=(en|ko)\b/.exec(location.search);
  if (m) pick = m[1];
  if (pick !== 'ko' && pick !== 'en') pick = 'auto';
  var sys = String((navigator.languages && navigator.languages[0]) || navigator.language || 'ko').toLowerCase();
  var lang = pick === 'auto' ? (sys.indexOf('ko') === 0 ? 'ko' : 'en') : pick;
  var EN = w.RH_EN || {};
  var missing = {};
  w.RHLANG = lang;
  w.RHT = function (s) {
    if (lang !== 'en') return s;
    var v = EN[s];
    if (v === undefined) { missing[s] = 1; return s; }
    return v;
  };
  w.__rhMissing = missing; // 시험용: 사전에 없는 글

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function trText(node) {
    var raw = node.nodeValue, k = norm(raw);
    if (!k || !/[가-힣]/.test(k)) return;
    var v = EN[k];
    if (v === undefined) { missing[k] = 1; return; }
    node.nodeValue = raw.replace(/^(\s*)[\s\S]*?(\s*)$/, function (_, a, b) { return a + v + b; });
  }
  var ATTRS = ['aria-label', 'placeholder', 'title', 'alt'];
  function trEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (a && /[가-힣]/.test(a)) { var v = EN[norm(a)]; if (v !== undefined) el.setAttribute(ATTRS[i], v); else missing[norm(a)] = 1; }
    }
  }
  function walk(root) {
    var tw = d.createTreeWalker(root, 5 /* 요소 + 글 */, null, false), n, skip = null;
    while ((n = tw.nextNode())) {
      if (skip) { if (skip.contains(n)) continue; skip = null; }
      if (n.nodeType === 1) {
        if (n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.hasAttribute('data-noi18n')) { skip = n; continue; }
        trEl(n);
      } else trText(n);
    }
  }
  d.documentElement.lang = lang;
  if (lang === 'en') {
    walk(d.body);
    d.title = 'Rhythm House Metronome';
    var md = d.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', 'A metronome made in a drum lesson room · practice mode · band sync');
    var links = d.querySelectorAll('a[href="privacy.html"]');
    for (var i = 0; i < links.length; i++) links[i].setAttribute('href', 'privacy-en.html');
  }
  // 언어 고르기 (설정 시트)
  var seg = d.getElementById('langSeg');
  if (seg) {
    var bs = seg.querySelectorAll('[data-lang]');
    for (var j = 0; j < bs.length; j++) {
      (function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === pick));
        b.addEventListener('click', function () {
          var v = b.getAttribute('data-lang');
          try { if (v === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) { /* 무시 */ }
          // ?lang= 로 열었을 때는 그 꼬리를 떼고 다시 엶
          var url = location.pathname + location.search.replace(/([?&])lang=(en|ko)(&|$)/, function (_, a, __, c) { return c ? a : ''; }) + location.hash;
          location.replace(url);
          if (url === location.pathname + location.search + location.hash) location.reload();
        });
      })(bs[j]);
    }
  }
})(window, document);
