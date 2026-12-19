/* 리듬 하우스 메트로놈 — 언어 (v1.12.0)
   한국어가 원본이고, 다른 말은 js/i18n-<말>.js 사전으로 바꿔 보여 줌.
   · 어떤 말인지는 js/i18n-pick.js가 먼저 정하고 그 사전만 불러 둠
   · 고르는 곳: 설정 → 언어 · Language (목록)
   · 스크립트 안의 글: RHT('한국어 글') → 고른 말의 사전 글
   · 화면(HTML)에 처음부터 있는 글: 이 파일이 열릴 때 한 번 바꿈
   · 시험 · 스토어 화면 캡처용: 주소 끝에 ?lang=en · ?lang=ja … */
(function (w, d) {
  'use strict';
  var KEY = 'rhm.lang';
  var info = w.RH_LANGINFO || { pick: 'auto', lang: 'ko' };
  var pick = info.pick, lang = info.lang;
  var DICTS = w.RH_DICT || {};
  if (w.RH_EN) DICTS.en = w.RH_EN;
  var DICT = lang === 'ko' ? null : (DICTS[lang] || null);
  if (lang !== 'ko' && !DICT) { lang = 'ko'; } // 사전 파일을 못 불러왔으면 한국어로
  // html lang · 날짜 표기에 쓰는 이름
  var HTML_LANG = { ko: 'ko', en: 'en', ja: 'ja', zhs: 'zh-Hans', zht: 'zh-Hant', es: 'es', de: 'de', fr: 'fr', pt: 'pt' };
  var LOCALE = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zhs: 'zh-CN', zht: 'zh-TW', es: 'es-ES', de: 'de-DE', fr: 'fr-FR', pt: 'pt-BR' };
  var missing = {};
  w.RHLANG = lang;
  w.RHLOCALE = LOCALE[lang] || 'en-US';
  w.RHT = function (s) {
    if (!DICT) return s;
    var v = DICT[s];
    if (v === undefined) { missing[s] = 1; return s; }
    return v;
  };
  w.__rhMissing = missing; // 시험용: 사전에 없는 글

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function trText(node) {
    var raw = node.nodeValue, k = norm(raw);
    if (!k || !/[가-힣]/.test(k)) return;
    var v = DICT[k];
    if (v === undefined) { missing[k] = 1; return; }
    node.nodeValue = raw.replace(/^(\s*)[\s\S]*?(\s*)$/, function (_, a, b) { return a + v + b; });
  }
  var ATTRS = ['aria-label', 'placeholder', 'title', 'alt'];
  function trEl(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = el.getAttribute && el.getAttribute(ATTRS[i]);
      if (a && /[가-힣]/.test(a)) { var v = DICT[norm(a)]; if (v !== undefined) el.setAttribute(ATTRS[i], v); else missing[norm(a)] = 1; }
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
  var DESC = {
    en: 'A metronome made in a drum lesson room · practice mode · band sync',
    ja: 'ドラム教室で生まれたメトロノーム · 練習モード · バンド同期',
    zhs: '在鼓教室里诞生的节拍器 · 练习模式 · 乐队同步',
    zht: '在鼓教室裡誕生的節拍器 · 練習模式 · 樂團同步',
    es: 'Un metrónomo nacido en un aula de batería · modo práctica · sincronía de banda',
    de: 'Ein Metronom aus dem Schlagzeug-Unterrichtsraum · Übungsmodus · Band-Sync',
    fr: 'Un métronome né dans une salle de cours de batterie · mode pratique · synchro groupe',
    pt: 'Um metrônomo nascido numa sala de aula de bateria · modo prática · sincronia de banda'
  };
  d.documentElement.lang = HTML_LANG[lang] || lang;
  if (lang !== 'ko') {
    walk(d.body);
    d.title = 'Rhythm House Metronome';
    var md = d.querySelector('meta[name="description"]');
    if (md && DESC[lang]) md.setAttribute('content', DESC[lang]);
    var links = d.querySelectorAll('a[href="privacy.html"]');
    for (var i = 0; i < links.length; i++) links[i].setAttribute('href', 'privacy-en.html');
  }
  // 언어 고르기 (설정 시트의 목록)
  function choose(v) {
    try { if (v === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, v); } catch (e) { /* 무시 */ }
    // ?lang= 로 열었을 때는 그 꼬리를 떼고 다시 엶
    var url = location.pathname + location.search.replace(/([?&])lang=[a-z]{2,3}(&|$)/, function (_, a, c) { return c ? a : ''; }) + location.hash;
    location.replace(url);
    if (url === location.pathname + location.search + location.hash) location.reload();
  }
  var sel = d.getElementById('langSel');
  if (sel) {
    sel.value = pick;
    sel.addEventListener('change', function () { choose(sel.value); });
  }
})(window, document);
