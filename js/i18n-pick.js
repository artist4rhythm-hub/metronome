/* 리듬 하우스 메트로놈 — 언어 고르기 (v1.12.0)
   어떤 말로 보여 줄지 정하고, 그 말의 사전 파일 하나만 불러옴.
   · 저장: localStorage 'rhm.lang' (auto · ko · en · ja · zhs · zht · es · de · fr · pt)
   · 시험 · 스토어 화면 캡처용: 주소 끝에 ?lang=ja 처럼 */
(function (w, d) {
  'use strict';
  var CODES = ['ko', 'en', 'ja', 'zhs', 'zht', 'es', 'de', 'fr', 'pt'];
  var pick = 'auto';
  try { pick = localStorage.getItem('rhm.lang') || 'auto'; } catch (e) { /* 무시 */ }
  var m = /[?&]lang=([a-z]{2,3})\b/.exec(location.search);
  if (m && CODES.indexOf(m[1]) >= 0) pick = m[1];
  if (CODES.indexOf(pick) < 0) pick = 'auto';
  function fromSystem() {
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'ko'];
    for (var i = 0; i < list.length; i++) {
      var s = String(list[i] || '').toLowerCase();
      if (s.indexOf('zh') === 0) return /hant|-tw|-hk|-mo/.test(s) ? 'zht' : 'zhs';
      var p = s.slice(0, 2);
      if (CODES.indexOf(p) >= 0) return p;
    }
    return 'en';
  }
  var lang = pick === 'auto' ? fromSystem() : pick;
  w.RH_LANGINFO = { pick: pick, lang: lang, codes: CODES };
  if (lang !== 'ko') {
    var src = d.currentScript && d.currentScript.src ? d.currentScript.src.replace(/i18n-pick\.js.*$/, '') : 'js/';
    d.write('<script src="' + src + 'i18n-' + lang + '.js"><\/script>');
  }
})(window, document);
