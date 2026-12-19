/* v1.8.2 (2026-12-03): 관제탑 접속 통계를 ☰ 화면 설정 서랍 맨 아래 «관리자» 칸으로 옮김(관제탑 주인에게만), 떠 있는 단추 숨김(data-menu) */
/* 리듬 하우스 메트로놈 — 화면과 조작 (1-1 단계)
   F1 빠르기 · F2 탭 템포 · F3 박자 · 분할 · 세기 · 폴리리듬 · F4 소리 · 깜빡임 · 진동 · 화면 지연 보정 */
(function () {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };
  /* 앱(안드로이드 · 아이폰) 안에서 돌 때만 쓰는 기능 */
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const PLUG = (NATIVE && window.Capacitor.Plugins) || {};
  const WEB_URL = 'https://artist4rhythm-hub.github.io/metronome/'; // 합주 QR이 가리킬 공개 주소
  if (NATIVE) document.documentElement.classList.add('native');
  const engine = new window.RHEngine();
  const KEY = 'rhm.settings.v1';
  const MIN = 20, MAX = 400;

  const COUNT_WORDS = [RHT('하나'), RHT('둘'), RHT('셋'), RHT('넷'), RHT('다섯'), RHT('여섯'), RHT('일곱'), RHT('여덟'), RHT('아홉'), RHT('열'), RHT('열하나'), RHT('열둘'), RHT('열셋'), RHT('열넷'), RHT('열다섯'), RHT('열여섯')];
  const LEVEL_NAME = { 3: RHT('강'), 2: RHT('보통'), 1: RHT('약'), 0: RHT('끔') };
  // [이 값보다 느리면, 이름, 뜻]
  const TEMPO_NAMES = [
    [25, 'Larghissimo', RHT('가장 느리게')], [40, 'Grave', RHT('아주 느리고 무겁게')], [60, 'Largo', RHT('느리고 넓게')],
    [66, 'Larghetto', RHT('조금 느리게')], [76, 'Adagio', RHT('느리게')], [108, 'Andante', RHT('걷는 빠르기')],
    [120, 'Moderato', RHT('보통 빠르기')], [156, 'Allegro', RHT('빠르게')], [176, 'Vivace', RHT('생기 있게')],
    [200, 'Presto', RHT('매우 빠르게')], [Infinity, 'Prestissimo', RHT('가장 빠르게')]
  ];
  const SUBDIVS = [
    ['none', RHT('없음'), RHT('분할 없음')], ['eighth', RHT('8분'), RHT('8분 분할')], ['triplet', RHT('셋잇단'), RHT('셋잇단 분할')],
    ['sixteenth', RHT('16분'), RHT('16분 분할')], ['quintuplet', RHT('5연음'), RHT('5연음 분할')], ['sextuplet', RHT('6연음'), RHT('6연음 분할')]
  ];
  const SLOTS = { none: 1, eighth: 2, triplet: 3, sixteenth: 4, quintuplet: 5, sextuplet: 6 };
  // 자주 쓰는 리듬 패턴 [모양, 이름]
  const PRESETS = {
    eighth: [[[1, 1], RHT('모두')], [[0, 1], RHT('엇박')]],
    triplet: [[[1, 1, 1], RHT('모두')], [[1, 0, 1], RHT('셔플')], [[1, 1, 0], RHT('끝 쉼')], [[0, 1, 1], RHT('첫 쉼')]],
    sixteenth: [[[1, 1, 1, 1], RHT('모두')], [[1, 1, 1, 0], RHT('갤럽')], [[1, 0, 1, 1], RHT('역갤럽')], [[1, 1, 0, 1], RHT('셋째 쉼')], [[1, 0, 0, 1], RHT('양끝')], [[0, 1, 0, 1], RHT('엇박')]],
    quintuplet: [[[1, 1, 1, 1, 1], RHT('모두')]],
    sextuplet: [[[1, 1, 1, 1, 1, 1], RHT('모두')], [[1, 0, 1, 1, 0, 1], RHT('셔플 16')]]
  };
  const SLOT_SAY = {
    1: [RHT('박')], 2: [RHT('박'), '&'], 3: [RHT('박'), RHT('트'), RHT('렛')], 4: [RHT('박'), 'e', '&', 'a'],
    5: [RHT('박'), '2', '3', '4', '5'], 6: [RHT('박'), '2', '3', '4', '5', '6']
  };
  const METERS = [[2, 4], [3, 4], [4, 4], [5, 4], [6, 8], [7, 8], [9, 8], [12, 8]];

  const DEFAULTS = {
    bpm: 96, beats: 4, unit: 4, grouping: null, accents: [3, 2, 2, 2], subdiv: 'none',
    poly: { on: false, n: 3 }, beatVol: 1, subVol: 0.6, polyVol: 0.7,
    voices: {
      accent: { sound: 'click', pitch: 4, hz: 1500, wave: 'sine' },
      beat: { sound: 'click', pitch: 0, hz: 1000, wave: 'sine' },
      sub: { sound: 'hihat', pitch: 0, hz: 1800, wave: 'sine' },
      poly: { sound: 'click', pitch: -6, hz: 700, wave: 'sine' }
    },
    flash: 'first', vibrate: false, offset: 0, wake: true, viewMode: 'pendulum',
    patterns: {}, accentLink: true,
    skin: 'forest', appearance: 'auto',
    practice: { on: false, every: 5, unit: 'min', step: 5, target: 140 },
    gap: { on: false, play: 4, mute: 4 }, // v1.9.0 무음 마디 연습
    timer: 0, pracBig: false, ui: 'basic', padLook: 'basic',
    land: 'a', // v1.9.1 가로 화면 구성 (a~h)
    mix: false, // v1.10.0 음악과 같이 듣기 (끄면 무음 모드에서도 소리)
    look: 'studio' // v1.11 홈 화면 모양: studio(큰 숫자 · 눈금자) · console(타일)
  };
  const ROLES = ['accent', 'beat', 'sub', 'poly'];

  /* ---------- 저장 ---------- */
  let HAD_SETTINGS = false; // 이 기기에서 전에 쓴 적이 있는지 (업데이트 소식용)
  function load() {
    let s = JSON.parse(JSON.stringify(DEFAULTS));
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        HAD_SETTINGS = true;
        const v = JSON.parse(raw);
        s = Object.assign(s, v);
        s.poly = Object.assign({ on: false, n: 3 }, v.poly || {});
        if (!/^[a-h]$/.test(String(v.land || ''))) s.land = 'a';
        if (s.look !== 'studio' && s.look !== 'console') s.look = 'studio';
        // 예전 버전 설정 옮기기
        const base = JSON.parse(JSON.stringify(DEFAULTS.voices));
        if (!v.voices && v.sound) ROLES.forEach(function (r) { base[r].sound = v.sound; });
        if (v.voices) ROLES.forEach(function (r) { base[r] = Object.assign(base[r], v.voices[r] || {}); });
        // 없어진 소리는 비슷한 소리로
        ROLES.forEach(function (r) {
          const nw = window.RHSounds.RENAMED[base[r].sound];
          if (nw) base[r].sound = nw;
        });
        s.voices = base;
        if (v.accentLink == null && v.voices) {
          const A = base.accent, B = base.beat;
          s.accentLink = A.sound === B.sound && (A.wave || 'sine') === (B.wave || 'sine') && Math.abs(A.pitch - (B.pitch + 4)) < 0.05;
        }
        if (!v.viewMode && v.pendulum === false) s.viewMode = 'dots';
        s.practice = Object.assign({}, DEFAULTS.practice, v.practice || {});
        s.gap = Object.assign({}, DEFAULTS.gap, v.gap || {});
        s.patterns = Object.assign({}, v.patterns || {});
        if (v.subdiv === 'shuffle') { s.subdiv = 'triplet'; s.patterns.triplet = [1, 0, 1]; }
      }
    } catch (e) { /* 저장소를 못 쓰면 기본값 */ }
    s.bpm = clampBpm(s.bpm);
    s.beats = Math.min(16, Math.max(1, s.beats | 0));
    if (s.unit !== 4 && s.unit !== 8) s.unit = 4;
    if (!Array.isArray(s.accents) || s.accents.length !== s.beats) s.accents = accentsFor(s.beats, s.grouping);
    if (!SLOTS[s.subdiv]) s.subdiv = 'none';
    return s;
  }
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ }
      if (typeof bandChanged === 'function') bandChanged();
    }, 250);
  }
  // v1.9.2: 창을 닫거나 새로 고칠 때 아직 안 쓴 설정을 바로 저장
  window.addEventListener('pagehide', function () {
    if (!saveTimer) return;
    clearTimeout(saveTimer); saveTimer = null;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ }
  });

  function clampBpm(v) {
    v = Math.round(Number(v));
    if (!isFinite(v)) v = 96;
    return Math.min(MAX, Math.max(MIN, v));
  }

  /* ---------- 박자 계산 ---------- */
  function groupOptions(n) {
    const all = [];
    (function walk(rest, parts) {
      if (all.length > 400) return;
      if (rest === 0) { all.push(parts.slice()); return; }
      if (rest >= 2) { parts.push(2); walk(rest - 2, parts); parts.pop(); }
      if (rest >= 3) { parts.push(3); walk(rest - 3, parts); parts.pop(); }
    })(n, []);
    const uniform = function (g) { return g.every(function (x) { return x === g[0]; }); };
    // 같은 묶음끼리(3+3+3, 2+2+2)가 먼저, 그다음 묶음 수가 적은 순서
    const rank = function (g) { return uniform(g) ? (g[0] === 3 ? 0 : 1) : 2; };
    all.sort(function (a, b) {
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      if (a.length !== b.length) return a.length - b.length;
      return a.join('').localeCompare(b.join(''));
    });
    return all.slice(0, 6);
  }

  function defaultGrouping(n, unit) {
    if (unit !== 8 || n < 4) return null;
    if (n % 3 === 0) return new Array(n / 3).fill(3);
    if (n === 5) return [2, 3];
    if (n === 7) return [2, 2, 3];
    if (n % 2 === 0) return new Array(n / 2).fill(2);
    return groupOptions(n)[0] || null;
  }

  function accentsFor(beats, grouping) {
    const a = new Array(beats).fill(2);
    if (grouping) {
      a.fill(1);
      let i = 0;
      for (const g of grouping) { if (i < beats) a[i] = 2; i += g; }
    }
    a[0] = 3;
    return a;
  }

  function countLabels() {
    const out = [];
    if (S.grouping) {
      for (const g of S.grouping) for (let i = 0; i < g; i++) out.push(COUNT_WORDS[i]);
    } else {
      for (let i = 0; i < S.beats; i++) out.push(COUNT_WORDS[i]);
    }
    return out;
  }

  let S = load();
  engine.mix = !!S.mix; // v1.10.0 소리 세션 (무음 모드에서도 소리)

  /* ---------- 색상 테마: skin(8가지) × mode(밝게 · 어둡게) ---------- */
  // [id, 이름, 설명, 프로, 밝게 견본[bg, surface, brand, accent, ink, dot, brandInk], 어둡게 견본]
  const SKINS = [["forest", RHT("숲"), RHT("짙은 녹색 · 기본"), false, ["#F6F7F4", "#FFFFFF", "#123B2A", "#E8590C", "#14231B", "#C3CCC6", "#FFFFFF"], ["#101418", "#182024", "#7FC4A0", "#F08C4A", "#EEF2F0", "#3A4542", "#0E1A14"]], ["contrast", RHT("고대비"), RHT("가장 또렷하게 · 시력 배려"), false, ["#FFFFFF", "#FFFFFF", "#000000", "#0040C1", "#000000", "#8F8F8F", "#FFFFFF"], ["#000000", "#0B0B0B", "#FFE500", "#00E1FF", "#FFFFFF", "#6E6E6E", "#000000"]], ["ocean", RHT("바다"), RHT("네이비 · 산호"), true, ["#EAF2F9", "#FFFFFF", "#0B3D66", "#E0482F", "#0F1E2E", "#BFCAD5", "#FFFFFF"], ["#0B1420", "#13202E", "#6FB7E8", "#FF7A62", "#EAF1F8", "#33465C", "#06182A"]], ["sunset", RHT("노을"), RHT("자주 · 주황"), true, ["#FCEEE6", "#FFFAF7", "#6A1F45", "#E4572E", "#2A1712", "#DCC7BB", "#FFFFFF"], ["#1A1012", "#24171A", "#F2A07B", "#FF8A5C", "#F8ECE8", "#4A3436", "#2A0F08"]], ["classic", RHT("클래식"), RHT("호두나무 · 황동"), true, ["#F7F1E8", "#FFFDF8", "#4A2C17", "#A86A12", "#241A12", "#D3C3AE", "#F7E7C6"], ["#15100B", "#1F1811", "#D9A84E", "#E07B39", "#F5ECDD", "#45382A", "#1E1407"]], ["stage", RHT("무대"), RHT("검정 · 네온 · 공연용"), true, ["#EEEEF6", "#FFFFFF", "#1E1E2C", "#D6006A", "#12121A", "#C6C6D3", "#D4FF5A"], ["#07070B", "#121219", "#C8FF3D", "#FF3D8B", "#F4F4FA", "#34344A", "#0A0F00"]], ["ink", RHT("먹"), RHT("흑백 · 붉은 점"), true, ["#F5F5F3", "#FFFFFF", "#1A1A1A", "#D32F2F", "#111111", "#C4C4BF", "#FFFFFF"], ["#0E0E0E", "#181818", "#EDEDEA", "#FF5A4F", "#F0F0EE", "#3C3C3A", "#111111"]], ["blossom", RHT("벚꽃"), RHT("분홍 · 청록 · 어린 학생용"), true, ["#FFF6F8", "#FFFFFF", "#9D2B5B", "#0B7C7C", "#2B1420", "#E7C6D2", "#FFFFFF"], ["#1A0F15", "#24161E", "#F59BBE", "#4FD1C5", "#FBEFF4", "#4C3441", "#2B0A18"]]];
  /* ---------- v2.0 프로 평생 이용권 ----------
     앱: Apple 앱 내 구입(비소모품, 가족 공유). 웹 · 결제 플러그인이 없는 옛 앱: 무료 체험 창구라 모두 열어 둠 */
  const PRO_ID = 'com.artist4rhythm.metronome.pro.lifetime';
  const PRO_KEY = 'rhm.pro.v1';
  const STORE = PLUG.RHStore || null;
  let proOwned = false;
  try { proOwned = localStorage.getItem(PRO_KEY) === '1'; } catch (e) { /* 무시 */ }
  function isPro() { return !STORE || proOwned; }
  function setProOwned(v) {
    proOwned = !!v;
    try { localStorage.setItem(PRO_KEY, proOwned ? '1' : '0'); } catch (e) { /* 무시 */ }
    applyPro();
  }
  function applyPro() {
    // 결제가 없는 곳(웹)에서는 PRO 표시를 숨김
    document.documentElement.classList.toggle('pro-open', !STORE);
    document.documentElement.classList.toggle('is-pro', isPro());
    const st = document.getElementById('proState');
    if (st) st.textContent = isPro() ? RHT('프로 사용 중이에요. 고마워요!') : '';
  }
  applyPro();
  const darkMQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function resolvedMode() {
    if (S.appearance === 'light' || S.appearance === 'dark') return S.appearance;
    // 미리보기 화면처럼 바깥에서 밝게/어둡게를 정해 주면 그걸 따름
    const host = document.documentElement.getAttribute('data-theme');
    if (host === 'light' || host === 'dark') return host;
    return darkMQ && darkMQ.matches ? 'dark' : 'light';
  }
  // v2.0: 세로 화면 · 기본 화면 · '패널' 모양일 때 홈 위쪽이 진한 색 패널
  function lookPanel() {
    const r = document.documentElement;
    return r.classList.contains('look-alt') && !r.classList.contains('land') && !r.classList.contains('land-other');
  }
  // v1.13 연주 모드 섞어 보기: 넓은 가로 화면(패드)에서는 기본 · 심플 화면 옆에 곡 칸을 함께 보여 줌
  function padMix() {
    const w = window.innerWidth, h = window.innerHeight;
    return S.ui === 'play' && S.padLook !== 'pad' && w >= 1000 && h >= 600 && w > h * 1.12;
  }
  function uiSimple() { return S.ui === 'simple' || (padMix() && S.padLook === 'simple'); }
  let mixWas = null;
  function applyLook() {
    const r = document.documentElement, alt = !uiSimple();
    r.classList.toggle('look-alt', alt);
    r.classList.toggle('look-studio', alt && S.look === 'studio');
    r.classList.toggle('look-console', alt && S.look === 'console');
    document.querySelectorAll('[data-look]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.look === S.look)); });
    setTimeout(function () { try { applyLand(); } catch (e) { /* 처음 불릴 때는 아직 준비 전 */ } }, 0); // 패드 가로 배치(html.wide)는 모양에 따라 달라짐
  }
  function applyTheme() {
    if (!SKINS.some(function (k) { return k[0] === S.skin; })) S.skin = 'forest';
    const r = document.documentElement;
    r.setAttribute('data-skin', S.skin);
    r.setAttribute('data-mode', resolvedMode());
    if (window.__rhVizRefresh) window.__rhVizRefresh();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', getComputedStyle(r).getPropertyValue('--bg').trim() || '#F6F7F4');
    // 앱(안드로이드 · 아이폰): 맨 위 시계 · 배터리 글자색을 테마 밝기에 맞춤 (어두운 테마 → 흰 글자)
    const pnl = false; // v1.11: 위쪽 진한 패널 없음
    if (meta && pnl) meta.setAttribute('content', getComputedStyle(r).getPropertyValue('--pnl').trim() || '#123B2A');
    try { if (PLUG.SystemBars) PLUG.SystemBars.setStyle({ style: (pnl || resolvedMode() === 'dark') ? 'DARK' : 'LIGHT' }); } catch (e) { /* 무시 */ }
  }
  // v1.9.2: 손가락 두 개로 화면이 확대 · 축소되지 않게 (사파리 · 홈 화면 앱)
  (function () {
    const stop = function (e) { e.preventDefault(); };
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (n) { document.addEventListener(n, stop, { passive: false }); });
    document.addEventListener('touchmove', function (e) { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  })();
  ['chipMeter', 'chipSub', 'chipSound'].forEach(function (id) { const c = $(id); if (c) c.setAttribute('data-k', RHT(c.getAttribute('data-k'))); });
  // v1.11 심플: 큰 네 칸 버튼의 작은 설명
  ['minus', 'plus', 'tap', 'play'].forEach(function (id) { const c = $(id); if (!c) return; ['data-sub', 'data-sub2'].forEach(function (k) { if (c.getAttribute(k)) c.setAttribute(k, RHT(c.getAttribute(k))); }); });
  applyLook();
  applyTheme();
  if (darkMQ) {
    const onMQ = function () { if (S.appearance === 'auto') { applyTheme(); if (typeof renderSkins === 'function') renderSkins(); } };
    if (darkMQ.addEventListener) darkMQ.addEventListener('change', onMQ); else if (darkMQ.addListener) darkMQ.addListener(onMQ);
  }
  try {
    new MutationObserver(function () { if (S.appearance === 'auto') applyTheme(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch (e) { /* 무시 */ }

  // 지금 분할의 패턴 (자리마다 1 소리 · 0 쉼표)
  function pattern() {
    const n = SLOTS[S.subdiv] || 1;
    const p = S.patterns[S.subdiv];
    return Array.isArray(p) && p.length === n ? p.slice() : new Array(n).fill(1);
  }
  function patternName() {
    const p = pattern().join('');
    const list = PRESETS[S.subdiv] || [];
    const f = list.find(function (x) { return x[0].join('') === p; });
    if (f) return f[1] === RHT('모두') ? '' : f[1];
    return RHT('내 패턴');
  }
  function gapForEngine() {
    return S.gap && S.gap.on ? { on: true, play: S.gap.play, mute: S.gap.mute } : null;
  }
  function practiceForEngine() {
    return S.practice.on ? { on: true, every: S.practice.every, unit: S.practice.unit, step: S.practice.step, target: S.practice.target } : null;
  }

  function pushEngine() {
    engine.set({
      bpm: S.bpm, beats: S.beats, accents: S.accents.slice(), subdiv: S.subdiv,
      pattern: S.subdiv === 'none' ? null : pattern(), practice: practiceForEngine(), gap: gapForEngine(),
      poly: { on: S.poly.on, n: S.poly.n },
      voices: JSON.parse(JSON.stringify(S.voices)),
      beatVol: S.beatVol, subVol: S.subVol, polyVol: S.polyVol
    });
  }

  /* ---------- 빠르기 (F1) ---------- */
  const R = 128;
  function renderTempo() {
    $('bpmNum').textContent = S.bpm;
    $('bpmNum').classList.toggle('wide', S.bpm >= 100);
    $('sNum').textContent = S.bpm;
    $('sNum').classList.toggle('wide', S.bpm >= 100);
    $('sUnit').textContent = (S.unit === 8 ? '♪' : '♩') + ' = BPM';
    const name = TEMPO_NAMES.find(function (t) { return S.bpm < t[0]; });
    const pl = pracShown() ? '' : practiceLine();
    $('tempoName').textContent = pl || (name[1] + ' · ' + name[2]);
    $('tempoName').classList.toggle('practice', !!pl);
    $('unitNote').textContent = S.unit === 8 ? '♪' : '♩';
    const dial = $('dial');
    dial.setAttribute('aria-valuenow', S.bpm);
    dial.setAttribute('aria-valuetext', S.bpm + ' BPM, ' + name[2]);
    // v1.6.1: 아래가 트인 300° 다이얼 — 왼쪽 아래 끝 20, 오른쪽 아래 끝 400 (느린 쪽을 넓게 보이게 로그 눈금)
    const frac = Math.min(1, Math.max(0, Math.log(S.bpm / MIN) / Math.log(MAX / MIN)));
    const ARC = 128 * 300 * Math.PI / 180; // 300° 고리의 실제 길이
    $('dialArc').setAttribute('stroke-dasharray', Math.max(0.5, frac * ARC).toFixed(1) + ' ' + (ARC + 10).toFixed(1));
    const ang = (120 + 300 * frac) * Math.PI / 180;
    $('dialKnob').setAttribute('cx', (140 + R * Math.cos(ang)).toFixed(1));
    $('dialKnob').setAttribute('cy', (140 + R * Math.sin(ang)).toFixed(1));
    const rl = $('ruler');
    if (rl) { rl.style.setProperty('--bpm', S.bpm); rl.setAttribute('aria-valuenow', S.bpm); }
    renderPrac();
  }

  function setBpm(v) {
    const nv = clampBpm(v);
    if (nv === S.bpm) return;
    S.bpm = nv;
    pracStart = nv; // 손으로 바꾸면 연습 계단도 여기서 다시 시작
    engine.set({ bpm: nv });
    renderTempo();
    save();
  }

  // 끝(20 · 400)에 닿으면: 더 가지 않고 살짝 튕기며 알려 줌
  let limitT = 0;
  function hitLimit() {
    const d = $('dial');
    if (d.classList.contains('limit')) return;
    d.classList.add('limit');
    clearTimeout(limitT);
    limitT = setTimeout(function () { d.classList.remove('limit'); }, 350);
    try { if (PLUG.Haptics) PLUG.Haptics.impact({ style: 'MEDIUM' }); else if (navigator.vibrate) navigator.vibrate(15); } catch (e) { /* 무시 */ }
  }
  // 끝을 넘겨 계속 돌려도 거기서 멈춤. 반대로 돌리면 바로 다시 움직임 (넘긴 만큼 되감을 필요 없음)
  function dragTo(st, raw) {
    if (raw < MIN || raw > MAX) {
      const edge = raw < MIN ? MIN : MAX;
      st.base = edge; st.acc = 0;
      setBpm(edge);
      hitLimit();
      return;
    }
    setBpm(raw);
  }

  // 다이얼 돌리기: 5도마다 1 BPM
  (function dialDrag() {
    const dial = $('dial');
    let drag = null;
    dial.addEventListener('pointerdown', function (e) {
      if (e.target.closest('#bpmBtn') || e.target.closest('.pnl-steps')) return;
      if (lookPanel()) return; // 패널 모양: 돌리는 다이얼이 없음 (숫자를 위아래로 밀어 조절)
      const r = dial.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      drag = { cx: cx, cy: cy, rmin: r.width * 0.16, last: Math.atan2(e.clientY - cy, e.clientX - cx), acc: 0, base: S.bpm };
      dial.setPointerCapture(e.pointerId);
      dial.classList.add('dragging');
      e.preventDefault();
    });
    dial.addEventListener('pointermove', function (e) {
      if (!drag) return;
      const dx = e.clientX - drag.cx, dy = e.clientY - drag.cy;
      // 손가락이 한가운데를 지나가면 방향이 뒤집혀 숫자가 튀므로 무시
      if (dx * dx + dy * dy < drag.rmin * drag.rmin) return;
      const a = Math.atan2(dy, dx);
      let d = a - drag.last;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      drag.last = a;
      drag.acc += d * 180 / Math.PI;
      dragTo(drag, drag.base + Math.round(drag.acc / 5));
    });
    const end = function () { drag = null; dial.classList.remove('dragging'); };
    dial.addEventListener('pointerup', end);
    dial.addEventListener('pointercancel', end);
    dial.addEventListener('keydown', function (e) {
      const step = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { if (S.bpm >= MAX) hitLimit(); setBpm(S.bpm + step); e.preventDefault(); e.stopPropagation(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { if (S.bpm <= MIN) hitLimit(); setBpm(S.bpm - step); e.preventDefault(); e.stopPropagation(); }
    });
  })();

  // − / + 길게 누르면 계속, 2초 넘게 누르면 5씩
  function hold(btn, dir) {
    let t1 = null, t2 = null, start = 0;
    const fire = function () {
      if ((dir < 0 && S.bpm <= MIN) || (dir > 0 && S.bpm >= MAX)) { hitLimit(); return; }
      if (performance.now() - start > 2000) {
        setBpm(dir > 0 ? Math.floor(S.bpm / 5) * 5 + 5 : Math.ceil(S.bpm / 5) * 5 - 5);
      } else {
        setBpm(S.bpm + dir);
      }
    };
    const end = function () { clearTimeout(t1); clearInterval(t2); t1 = t2 = null; };
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      start = performance.now();
      fire();
      t1 = setTimeout(function () { t2 = setInterval(fire, 90); }, 400);
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { btn.addEventListener(ev, end); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); setBpm(S.bpm + dir); }
    });
  }
  hold($('minus'), -1);
  hold($('plus'), 1);
  hold($('pMinus'), -1);
  hold($('pPlus'), 1);
  // v1.11 스튜디오 눈금자: 좌우로 밀면 눈금이 흘러가며 빠르기가 바뀜 (6px = 1 BPM)
  (function () {
    const rl = $('ruler');
    if (!rl) return;
    let sx = 0, sb = 0, on = false;
    rl.addEventListener('pointerdown', function (e) {
      on = true; sx = e.clientX; sb = S.bpm;
      try { rl.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      e.preventDefault();
    });
    rl.addEventListener('pointermove', function (e) {
      if (!on) return;
      const nb = sb - Math.round((e.clientX - sx) / 6);
      if (nb !== S.bpm) setBpm(nb);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { rl.addEventListener(ev, function () { on = false; }); });
    rl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setBpm(S.bpm + 1); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setBpm(S.bpm - 1); }
    });
  })();

  /* ---------- 탭 템포 (F2) ---------- */
  let taps = [];
  function tap() {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
    taps.push(now);
    if (taps.length > 9) taps.shift();
    const btn = $('tap');
    btn.classList.remove('hit');
    void btn.offsetWidth;
    btn.classList.add('hit');
    if (taps.length < 2) { $('tapLabel').textContent = RHT('한 번 더'); return; }
    const iv = [];
    for (let i = 1; i < taps.length; i++) iv.push(taps[i] - taps[i - 1]);
    const sorted = iv.slice().sort(function (a, b) { return a - b; });
    const med = sorted[Math.floor(sorted.length / 2)];
    const good = iv.filter(function (x) { return Math.abs(x - med) < med * 0.25; });
    const avg = good.reduce(function (a, b) { return a + b; }, 0) / good.length;
    setBpm(60000 / avg);
    $('tapLabel').textContent = RHT('탭 ') + taps.length;
    clearTimeout(tap.reset);
    tap.reset = setTimeout(function () { $('tapLabel').textContent = RHT('탭'); }, 2100);
  }
  // 두드리면 탭 템포, 좌우로 밀면 빠르기 조절 (5px마다 1 BPM)
  (function tapSwipe() {
    const btn = $('tap');
    let sw = null;
    btn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      const before = S.bpm;
      tap();
      sw = { x: e.clientX, base: before, moved: false };
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    });
    btn.addEventListener('pointermove', function (e) {
      if (!sw) return;
      const dx = e.clientX - sw.x;
      if (!sw.moved && Math.abs(dx) > 10) {
        // 밀기 시작: 방금 누른 탭은 취소
        sw.moved = true;
        sw.x0 = e.clientX; // 여기서부터 5px마다 1 BPM
        taps = [];
        clearTimeout(tap.reset);
        setBpm(sw.base);
        btn.classList.add('swiping');
      }
      if (sw.moved) {
        const raw = sw.base + Math.round((e.clientX - sw.x0) / 5);
        if (raw < MIN || raw > MAX) {
          // 끝에서 멈추고, 지금 손가락 위치를 새 기준으로 → 반대로 밀면 바로 움직임
          const edge = raw < MIN ? MIN : MAX;
          sw.base = edge; sw.x0 = e.clientX;
          setBpm(edge); hitLimit();
        } else setBpm(raw);
        $('tapLabel').textContent = S.bpm;
      }
    });
    const end = function () {
      if (sw && sw.moved) {
        btn.classList.remove('swiping');
        $('tapLabel').textContent = RHT('탭');
      }
      sw = null;
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { btn.addEventListener(ev, end); });
  })();
  $('tap').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); tap(); }
  });

  /* ---------- 박 점 (세기) ---------- */
  function renderBeats() {
    const box = $('beats');
    box.innerHTML = '';
    scheduleFit();
    sringKey = '';
    if (uiSimple()) setTimeout(buildSring, 0); // 박자가 바뀌면 원의 칸 수도
    box.classList.toggle('many', S.beats > 8);
    const labels = countLabels();
    for (let i = 0; i < S.beats; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'beat lvl-' + S.accents[i];
      if (S.grouping && i > 0 && labels[i] === COUNT_WORDS[0]) b.classList.add('group-start');
      b.setAttribute('aria-label', (i + 1) + RHT('번째 박 ') + labels[i] + ', ' + LEVEL_NAME[S.accents[i]]);
      const dot = document.createElement('span');
      dot.className = 'dot';
      const lbl = document.createElement('span');
      lbl.className = 'lbl';
      lbl.textContent = S.beats > 8 && !S.grouping ? String(i + 1) : labels[i];
      b.appendChild(dot);
      if (S.subdiv !== 'none') {
        const subs = document.createElement('span');
        subs.className = 'subs';
        subs.setAttribute('aria-hidden', 'true');
        pattern().forEach(function (on, k) {
          const m = document.createElement('i');
          if (!on) m.className = 'r';
          if (k === 0) m.classList.add('first');
          subs.appendChild(m);
        });
        b.appendChild(subs);
      }
      b.appendChild(lbl);
      b.addEventListener('click', function () {
        const cur = S.accents[i];
        S.accents[i] = cur === 0 ? 3 : cur - 1;
        engine.set({ accents: S.accents.slice() });
        renderBeats();
        save();
        const again = $('beats').children[i];
        if (again) again.focus();
      });
      box.appendChild(b);
    }
    if (S.viewMode === 'score') renderScore();
  }

  /* ---------- 칩 ---------- */
  function soundName(id) {
    const f = window.RHSounds.LIST.find(function (x) { return x[0] === id; });
    return f ? f[1] : RHT('클릭');
  }
  function renderChips() {
    const oddGroup = S.grouping && S.grouping.some(function (g) { return g !== S.grouping[0]; });
    const shortChip = document.documentElement.classList.contains('land') && innerHeight < 500; // 폰 가로: '4/4'만
    $('chipMeter').textContent = S.beats + '/' + S.unit + (oddGroup ? ' · ' + S.grouping.join('+') : (shortChip ? '' : RHT(' 박자')));
    $('chipMeter').setAttribute('aria-label', RHT('박자 ') + S.beats + '/' + S.unit + (S.grouping ? RHT(', 묶음 ') + S.grouping.join('+') : ''));
    const sd = SUBDIVS.find(function (x) { return x[0] === S.subdiv; }) || SUBDIVS[0];
    const cs = $('chipSub');
    cs.innerHTML = '';
    cs.appendChild(window.RHNotation.icon(S.subdiv, pattern()));
    const ct = document.createElement('span');
    const pn = S.subdiv === 'none' ? '' : patternName();
    ct.textContent = (S.subdiv === 'none' ? RHT('분할 없음') : sd[1] + (pn ? ' · ' + pn : '')) + (S.poly.on ? RHT(' · 폴리 ') + S.poly.n + ':' + S.beats : '');
    cs.setAttribute('aria-label', RHT('분할 ') + ct.textContent);
    cs.appendChild(ct);
    const bv = S.voices.beat;
    const sc = $('chipSound');
    sc.innerHTML = '<svg class="chip-ic" width="16" height="16" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 8 H6 L10 4.5 V15.5 L6 12 H3 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"></path><path d="M13 7.5 C14.5 9 14.5 11 13 12.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path></svg>';
    const sn = document.createElement('span');
    sn.textContent = bv.sound === 'freq' ? bv.hz + 'Hz' : soundName(bv.sound);
    sc.appendChild(sn);
    sc.setAttribute('aria-label', RHT('소리 ') + sn.textContent);
  }

  // v1.13 연주 모드: 곡 하나의 빠르기 · 박자를 한 번에 적용
  function applyPreset(bpm, beats, unit) {
    beats = Math.min(16, Math.max(1, beats | 0)); unit = unit === 8 ? 8 : 4;
    if (beats !== S.beats || unit !== S.unit) {
      S.beats = beats; S.unit = unit;
      S.grouping = defaultGrouping(S.beats, S.unit);
      S.accents = accentsFor(S.beats, S.grouping);
    }
    S.bpm = clampBpm(bpm);
    pracStart = S.bpm;
    pushEngine();
    renderAll();
    save();
  }

  /* ---------- 박자 시트 ---------- */
  function setMeter(beats, unit) {
    S.beats = Math.min(16, Math.max(1, beats));
    S.unit = unit;
    S.grouping = defaultGrouping(S.beats, S.unit);
    S.accents = accentsFor(S.beats, S.grouping);
    pushEngine();
    renderAll();
    save();
  }

  function buildMeterSheet() {
    const grid = $('meterGrid');
    METERS.forEach(function (m) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt opt-ts';
      b.appendChild(window.RHNotation.timeSig(m[0], m[1]));
      b.setAttribute('aria-label', m[0] + '/' + m[1] + RHT(' 박자'));
      b.dataset.meter = m[0] + '/' + m[1];
      b.addEventListener('click', function () { setMeter(m[0], m[1]); });
      grid.appendChild(b);
    });
    $('beatsMinus').addEventListener('click', function () { setMeter(S.beats - 1, S.unit); });
    $('beatsPlus').addEventListener('click', function () { setMeter(S.beats + 1, S.unit); });
    $('unit4').addEventListener('click', function () { setMeter(S.beats, 4); });
    $('unit8').addEventListener('click', function () { setMeter(S.beats, 8); });

    const sg = $('subGrid');
    SUBDIVS.forEach(function (s) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt opt-note';
      b.appendChild(window.RHNotation.icon(s[0], S.patterns[s[0]]));
      const lb = document.createElement('span');
      lb.textContent = s[1];
      b.appendChild(lb);
      b.dataset.sub = s[0];
      b.addEventListener('click', function () {
        S.subdiv = s[0];
        engine.set({ subdiv: S.subdiv, pattern: S.subdiv === 'none' ? null : pattern() });
        renderAll();
        save();
      });
      sg.appendChild(b);
    });

    $('polyOn').addEventListener('change', function (e) {
      S.poly.on = e.target.checked;
      pushEngine(); renderAll(); save();
    });
    $('polyMinus').addEventListener('click', function () {
      S.poly.n = Math.max(2, S.poly.n - 1); pushEngine(); renderAll(); save();
    });
    $('polyPlus').addEventListener('click', function () {
      S.poly.n = Math.min(12, S.poly.n + 1); pushEngine(); renderAll(); save();
    });
  }

  function setPattern(p) {
    S.patterns[S.subdiv] = p.slice();
    engine.set({ pattern: p.slice() });
    renderAll();
    save();
  }
  function renderPattern() {
    const wrap = $('patternWrap');
    wrap.hidden = S.subdiv === 'none';
    if (wrap.hidden) return;
    const cur = pattern();
    const pr = $('patPresets');
    pr.innerHTML = '';
    (PRESETS[S.subdiv] || []).forEach(function (x) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt opt-note pat';
      b.appendChild(window.RHNotation.icon(S.subdiv, x[0]));
      const lb = document.createElement('span');
      lb.textContent = x[1];
      b.appendChild(lb);
      b.setAttribute('aria-pressed', String(x[0].join('') === cur.join('')));
      b.addEventListener('click', function () { setPattern(x[0]); });
      pr.appendChild(b);
    });
    const ed = $('patEdit');
    ed.innerHTML = '';
    const flags = S.subdiv === 'eighth' || S.subdiv === 'triplet' ? 1 : 2;
    const say = SLOT_SAY[cur.length] || [];
    cur.forEach(function (on, k) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot' + (on ? '' : ' rest') + (k === 0 ? ' first' : '');
      b.setAttribute('aria-pressed', String(!!on));
      b.setAttribute('aria-label', (k === 0 ? RHT('박 자리') : (k + 1) + RHT('번째 자리')) + ', ' + (on ? RHT('소리') : RHT('쉼표')));
      b.appendChild(window.RHNotation.slot(on, flags));
      const lb = document.createElement('span');
      lb.textContent = say[k] || String(k + 1);
      b.appendChild(lb);
      b.addEventListener('click', function () {
        const p = pattern();
        p[k] = p[k] ? 0 : 1;
        setPattern(p);
        const again = $('patEdit').children[k];
        if (again) again.focus();
      });
      ed.appendChild(b);
    });
  }

  function renderMeterSheet() {
    const key = S.beats + '/' + S.unit;
    $('meterGrid').querySelectorAll('.opt').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.meter === key));
    });
    $('beatsVal').textContent = S.beats;
    $('unit4').setAttribute('aria-pressed', String(S.unit === 4));
    $('unit8').setAttribute('aria-pressed', String(S.unit === 8));

    const opts = S.unit === 8 ? groupOptions(S.beats) : [];
    const wrap = $('groupWrap');
    wrap.hidden = opts.length < 2;
    const go = $('groupOpts');
    go.innerHTML = '';
    opts.forEach(function (g) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.textContent = g.join('+');
      b.setAttribute('aria-pressed', String(!!S.grouping && S.grouping.join('+') === g.join('+')));
      b.addEventListener('click', function () {
        S.grouping = g.slice();
        S.accents = accentsFor(S.beats, S.grouping);
        pushEngine(); renderAll(); save();
      });
      go.appendChild(b);
    });

    $('subGrid').querySelectorAll('.opt').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.sub === S.subdiv));
      const s0 = b.dataset.sub;
      const ic = b.querySelector('.note-icon');
      if (ic) b.replaceChild(window.RHNotation.icon(s0, S.patterns[s0]), ic);
    });
    renderPattern();
    const sd = SUBDIVS.find(function (x) { return x[0] === S.subdiv; }) || SUBDIVS[0];
    $('sumMeter').textContent = S.beats + '/' + S.unit + (S.grouping ? ' · ' + S.grouping.join('+') : '');
    $('sumSub').textContent = sd[2];
    $('polySum').textContent = S.poly.on ? S.poly.n + ' : ' + S.beats : RHT('꺼짐');
    $('customMeter').open = $('customMeter').open || !METERS.some(function (m) { return m[0] === S.beats && m[1] === S.unit; });
    $('polyOn').checked = S.poly.on;
    $('polyVal').textContent = S.poly.n;
    $('polyHint').textContent = RHT('한 마디에 ') + S.poly.n + RHT('번 · ') + S.poly.n + ' : ' + S.beats + (S.poly.on ? '' : RHT(' (꺼짐)'));
  }

  /* ---------- 소리 시트 (F4) ---------- */
  /* ---------- 소리: 박 소리 · 분할 소리 (· 폴리 소리) ----------
     카드를 고르고 → 음색 타일을 누르면 바로 들림.
     첫 박은 기본으로 "같은 소리 + 4반음 높게"를 자동으로 따라감. */
  let card = 'beat';      // 지금 고치는 카드
  let editAccent = false; // 박 카드에서 '첫 박'을 따로 고치는 중인지
  const ACCENT_UP = 4;
  const HZ_MIN = 40, HZ_MAX = 8000;
  const hzToRange = function (hz) { return Math.round(1000 * Math.log(hz / HZ_MIN) / Math.log(HZ_MAX / HZ_MIN)); };
  const rangeToHz = function (v) { return Math.round(HZ_MIN * Math.pow(HZ_MAX / HZ_MIN, v / 1000)); };
  const NOTE_NAMES = [RHT('도'), RHT('도#'), RHT('레'), RHT('레#'), RHT('미'), RHT('파'), RHT('파#'), RHT('솔'), RHT('솔#'), RHT('라'), RHT('라#'), RHT('시')];
  function hzNote(hz) {
    const m = 69 + 12 * Math.log2(hz / 440);
    const r = Math.round(m);
    const cents = Math.round((m - r) * 100);
    return NOTE_NAMES[((r % 12) + 12) % 12] + (Math.floor(r / 12) - 1) + (cents ? (cents > 0 ? ' +' : ' ') + cents + RHT('센트') : '');
  }
  function roleNow() {
    if (card === 'beat') return S.accentLink || !editAccent ? 'beat' : 'accent';
    return card;
  }
  function voice() { return S.voices[roleNow()]; }
  function syncAccent() {
    if (!S.accentLink) return;
    const b = S.voices.beat, a = S.voices.accent;
    a.sound = b.sound;
    a.wave = b.wave;
    a.pitch = Math.min(12, Math.round((b.pitch + ACCENT_UP) * 10) / 10);
    a.hz = Math.min(HZ_MAX, Math.round(b.hz * Math.pow(2, ACCENT_UP / 12)));
  }
  function voiceChanged(preview) {
    syncAccent();
    engine.set({ voices: JSON.parse(JSON.stringify(S.voices)) });
    renderSoundSheet();
    renderChips();
    save();
    if (preview) previewSoon();
  }
  let previewTimer = null;
  function previewSoon() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(async function () {
      try {
        await engine.init();
        if (engine.playing) return;
        if (card === 'beat' && (S.accentLink || !editAccent)) engine.preview(); // 첫 박 + 박 두 번
        else engine.previewRole(roleNow());
      } catch (e) { /* 무시 */ }
    }, 100);
  }
  const VOL_KEY = { beat: 'beatVol', sub: 'subVol', poly: 'polyVol' };

  function buildSoundSheet() {
    const box = $('soundOpts');
    let group = '';
    window.RHSounds.LIST.forEach(function (s) {
      if (s[2] !== group) {
        group = s[2];
        const h = document.createElement('span');
        h.className = 'sound-group';
        h.textContent = group;
        box.appendChild(h);
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'snd';
      b.setAttribute('role', 'radio');
      b.dataset.sound = s[0];
      b.innerHTML = window.RHSounds.icon(s[0]);
      const nm = document.createElement('span'); nm.className = 'snd-name'; nm.textContent = s[1];
      const ds = document.createElement('span'); ds.className = 'snd-desc'; ds.textContent = s[3];
      b.appendChild(nm); b.appendChild(ds);
      b.addEventListener('click', function () {
        voice().sound = s[0];
        voiceChanged(true);
      });
      box.appendChild(b);
    });

    document.querySelectorAll('[data-card]').forEach(function (t) {
      t.addEventListener('click', function () { card = t.dataset.card; editAccent = false; renderSoundSheet(); previewSoon(); });
    });
    $('accentLink').addEventListener('change', function (e) {
      S.accentLink = e.target.checked;
      editAccent = false;
      voiceChanged(true);
    });
    document.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () { editAccent = b.dataset.edit === 'accent'; renderSoundSheet(); previewSoon(); });
    });

    const setPitch = function (v) {
      voice().pitch = Math.round(Math.min(12, Math.max(-12, v)) * 10) / 10;
      voiceChanged(true);
    };
    $('pitch').addEventListener('input', function (e) { setPitch(Number(e.target.value)); });
    $('pitchDown').addEventListener('click', function () { setPitch(voice().pitch - 0.1); });
    $('pitchUp').addEventListener('click', function () { setPitch(voice().pitch + 0.1); });

    const setHz = function (v) {
      v = Math.round(Number(v));
      if (!isFinite(v)) return;
      voice().hz = Math.min(HZ_MAX, Math.max(HZ_MIN, v));
      voiceChanged(true);
    };
    $('hzRange').addEventListener('input', function (e) { setHz(rangeToHz(Number(e.target.value))); });
    $('hz').addEventListener('change', function (e) { setHz(e.target.value); });
    $('hzDown').addEventListener('click', function () { setHz(voice().hz - 1); });
    $('hzUp').addEventListener('click', function () { setHz(voice().hz + 1); });
    [[440, RHT('라 440')], [880, '880'], [1000, '1000'], [1760, '1760']].forEach(function (p) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt small';
      b.textContent = p[1];
      b.addEventListener('click', function () { setHz(p[0]); });
      $('hzPresets').appendChild(b);
    });
    document.querySelectorAll('[data-wave]').forEach(function (b) {
      b.addEventListener('click', function () { voice().wave = b.dataset.wave; voiceChanged(true); });
    });

    $('vol').addEventListener('input', function (e) {
      S[VOL_KEY[card]] = Number(e.target.value) / 100;
      $('volVal').textContent = e.target.value + '%';
      engine.set({ beatVol: S.beatVol, subVol: S.subVol, polyVol: S.polyVol });
      save();
    });
    $('vol').addEventListener('change', previewSoon);
  }

  function renderSkins() {
    const box = $('skinGrid');
    if (!box) return;
    const dark = resolvedMode() === 'dark';
    box.innerHTML = '';
    SKINS.forEach(function (k) {
      const c = dark ? k[5] : k[4];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'skin';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(S.skin === k[0]));
      b.tabIndex = S.skin === k[0] ? 0 : -1;
      // 작은 미리보기: 배경 · 다이얼 링(주색) · 지금 박(강조색) · 버튼
      b.innerHTML = '<svg class="skin-mini" viewBox="0 0 120 72" aria-hidden="true">' +
        '<rect x="0.5" y="0.5" width="119" height="71" rx="10" fill="' + c[0] + '" stroke="' + c[5] + '"/>' +
        '<circle cx="38" cy="32" r="17" fill="none" stroke="' + c[5] + '" stroke-width="4"/>' +
        '<path d="M 38 15 A 17 17 0 1 1 22.5 39" fill="none" stroke="' + c[2] + '" stroke-width="4" stroke-linecap="round"/>' +
        '<text x="38" y="37" text-anchor="middle" font-size="13" font-weight="700" fill="' + c[4] + '" font-family="Space Grotesk, sans-serif">96</text>' +
        '<circle cx="70" cy="22" r="4" fill="' + c[2] + '"/><circle cx="82" cy="22" r="4" fill="' + c[3] + '"/><circle cx="94" cy="22" r="4" fill="' + c[5] + '"/><circle cx="106" cy="22" r="4" fill="' + c[5] + '"/>' +
        '<rect x="66" y="36" width="44" height="12" rx="6" fill="' + c[1] + '" stroke="' + c[5] + '"/>' +
        '<circle cx="88" cy="60" r="7" fill="' + c[3] + '"/><rect x="85.5" y="57.5" width="5" height="5" rx="1" fill="' + (dark ? c[0] : '#FFFFFF') + '"/>' +
        '</svg>';
      const nm = document.createElement('span');
      nm.className = 'skin-name';
      nm.textContent = k[1];
      if (k[3]) {
        const pro = document.createElement('span');
        pro.className = 'pro-tag';
        pro.textContent = 'PRO';
        nm.appendChild(pro);
      }
      const ds = document.createElement('span');
      ds.className = 'skin-desc';
      ds.textContent = k[2];
      b.appendChild(nm);
      b.appendChild(ds);
      b.setAttribute('aria-label', k[1] + RHT(' 테마, ') + k[2] + (k[3] ? RHT(', 프로') : ''));
      b.addEventListener('click', function () {
        if (k[3] && !isPro()) { showPaywall('theme'); return; }
        S.skin = k[0];
        applyTheme();
        renderSkins();
        save();
        const again = box.querySelector('[aria-checked="true"]');
        if (again) again.focus();
      });
      box.appendChild(b);
    });
    document.querySelectorAll('[data-appearance]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.appearance === S.appearance));
    });
    $('proNote').hidden = true;
  }

  function buildScreenSheet() {
    document.querySelectorAll('[data-appearance]').forEach(function (b) {
      b.addEventListener('click', function () { S.appearance = b.dataset.appearance; applyTheme(); renderSkins(); save(); });
    });
    document.querySelectorAll('[data-flash]').forEach(function (b) {
      b.addEventListener('click', function () { S.flash = b.dataset.flash; renderScreenSheet(); save(); });
    });
    buildViewGrid();
    buildLandGrid();
    const canVibrate = !!PLUG.Haptics || typeof navigator.vibrate === 'function';
    $('vibrate').disabled = !canVibrate;
    if (!canVibrate) $('vibrateNote').textContent = RHT('이 기기의 브라우저는 지원하지 않아요 · 앱 버전에서 지원');
    $('vibrate').addEventListener('change', function (e) { S.vibrate = e.target.checked; save(); });
    $('mixAudio').addEventListener('change', function (e) { S.mix = e.target.checked; engine.setMix(S.mix); save(); });
    $('wake').addEventListener('change', function (e) {
      S.wake = e.target.checked;
      if (!S.wake) releaseWake(); else if (engine.playing) requestWake();
      save();
    });
    $('offset').addEventListener('input', function (e) {
      S.offset = Number(e.target.value);
      $('offsetVal').textContent = (S.offset > 0 ? '+' : '') + S.offset + 'ms';
      save();
    });
  }
  function renderScreenSheet() {
    renderSkins();
    document.querySelectorAll('[data-flash]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.flash === S.flash));
    });
    renderViewGrid();
    renderLandGrid();
    $('vibrate').checked = S.vibrate && !$('vibrate').disabled;
    $('wake').checked = S.wake;
    $('mixAudio').checked = !!S.mix;
    $('offset').value = S.offset;
    $('offsetVal').textContent = (S.offset > 0 ? '+' : '') + S.offset + 'ms';
  }

  function voiceLabel(v) { return v.sound === 'freq' ? v.hz + 'Hz' : soundName(v.sound); }
  function renderSoundSheet() {
    if (card === 'poly' && !S.poly.on) card = 'beat';
    // 카드: 아이콘 + 지금 소리 이름
    document.querySelectorAll('[data-card]').forEach(function (t) {
      const c = t.dataset.card;
      if (c === 'poly') t.hidden = !S.poly.on;
      const on = c === card;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const v = S.voices[c];
      t.querySelector('.vc-ic').innerHTML = window.RHSounds.icon(v.sound);
      t.querySelector('.vc-v').textContent = voiceLabel(v);
      let more = t.querySelector('.vc-more');
      if (!more) { more = document.createElement('span'); more.className = 'vc-more'; t.querySelector('.vc-text').appendChild(more); }
      more.textContent = c === 'beat' && !S.accentLink ? RHT('첫 박 · ') + voiceLabel(S.voices.accent)
        : c === 'sub' && S.subdiv === 'none' ? RHT('분할 꺼짐') : '';
      more.hidden = !more.textContent;
    });
    $('voicePanel').setAttribute('aria-label', card === 'beat' ? RHT('박 소리') : card === 'sub' ? RHT('분할 소리') : RHT('폴리 소리'));
    $('accentRow').hidden = card !== 'beat';
    $('accentLink').checked = !!S.accentLink;
    $('accentEdit').hidden = !!S.accentLink;
    document.querySelectorAll('[data-edit]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.edit === 'accent') === editAccent));
    });
    $('subOff').hidden = !(card === 'sub' && S.subdiv === 'none');

    const v = voice();
    $('soundOpts').querySelectorAll('.snd').forEach(function (b) {
      const on = b.dataset.sound === v.sound;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    const isFreq = v.sound === 'freq';
    $('pitchBox').hidden = isFreq;
    $('freqBox').hidden = !isFreq;
    $('pitch').value = v.pitch;
    $('pitchVal').textContent = (v.pitch > 0 ? '+' : '') + v.pitch.toFixed(1) + RHT(' 반음');
    if (document.activeElement !== $('hz')) $('hz').value = v.hz;
    $('hzRange').value = hzToRange(v.hz);
    $('hzRange').setAttribute('aria-valuetext', v.hz + 'Hz, ' + hzNote(v.hz));
    $('hz').setAttribute('aria-describedby', 'hzNote');
    let note = $('hzNote');
    if (!note) {
      note = document.createElement('span');
      note.id = 'hzNote';
      note.className = 'hz-note';
      $('freqBox').querySelector('.tune-head').appendChild(note);
    }
    note.textContent = hzNote(v.hz);
    document.querySelectorAll('[data-wave]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.wave === (v.wave || 'sine')));
    });
    const vv = Math.round(S[VOL_KEY[card]] * 100);
    $('vol').value = vv;
    $('volVal').textContent = vv + '%';
  }

  /* ---------- 빠르기 입력 시트 ---------- */
  function buildBpmSheet() {
    const q = $('bpmQuick');
    [60, 80, 100, 120].forEach(function (v) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.textContent = v;
      b.addEventListener('click', function () { setBpm(v); closeSheet(); });
      q.appendChild(b);
    });
    $('bpmForm').addEventListener('submit', function (e) {
      e.preventDefault();
      const v = Number($('bpmInput').value);
      if (!isFinite(v) || v < MIN || v > MAX) {
        toast(RHT('20–400 사이 숫자를 넣어 주세요'));
        $('bpmInput').focus();
        return;
      }
      setBpm(v);
      closeSheet();
    });
  }

  /* ---------- 연습 모드 · 타이머 ---------- */
  function mmss(sec) {
    sec = Math.max(0, Math.ceil(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  var gapNow = null; // 지금 마디가 무음인지 (showBeat가 채움)
  function practiceLine() {
    const pr = S.practice;
    const parts = [];
    if (S.gap.on && !inBandSafe()) {
      const tot = S.gap.play + S.gap.mute;
      if (engine.playing && !engine.program && gapNow && gapNow.pos >= 0) {
        parts.push(gapNow.muted ? RHT('무음 마디 ') + (gapNow.pos - S.gap.play + 1) + '/' + S.gap.mute : RHT('소리 마디 ') + (gapNow.pos + 1) + '/' + S.gap.play);
      } else parts.push(RHT('무음 연습 · ') + S.gap.play + '+' + S.gap.mute + RHT('마디'));
    }
    if (engine.playing && !engine.program && engine.ctx) {
      const now = engine.ctx.currentTime;
      const info = pr.on ? engine.practiceInfo(now) : null;
      if (info) {
        if (info.reached) parts.push(RHT('목표 ') + pr.target + RHT(' 도달'));
        else parts.push('▲ ' + info.next + ' · ' + (info.bars != null ? info.bars + RHT('마디 뒤') : mmss(info.sec)));
      }
      if (S.timer) parts.push('⏱ ' + mmss(S.timer * 60 - (now - engine.startedAt)));
    } else if (pr.on) {
      parts.push(RHT('연습 · ') + pr.every + (pr.unit === 'bar' ? RHT('마디') : RHT('분')) + RHT('마다 +') + pr.step);
    }
    return parts.join(' · ');
  }
  function inBandSafe() { try { return !!(band.sync && band.sync.role); } catch (e) { return false; } }
  function gapChanged() {
    engine.set({ gap: gapForEngine() });
    if (!S.gap.on) { gapNow = null; document.body.classList.remove('gap-muted'); }
    renderPracticeSheet();
    renderTempo();
    save();
  }
  function practiceChanged() {
    pracStart = S.bpm;
    engine.set({ practice: practiceForEngine() });
    renderPracticeSheet();
    renderTempo();
    save();
  }
  function buildPracticeSheet() {
    const P = S.practice;
    $('prOn').addEventListener('change', function (e) {
      P.on = e.target.checked;
      if (P.on && P.target <= S.bpm) P.target = Math.min(MAX, Math.ceil((S.bpm + 20) / 5) * 5);
      practiceChanged();
    });
    const lim = function () { return P.unit === 'bar' ? [1, 64] : [1, 30]; };
    $('prEveryMinus').addEventListener('click', function () { P.every = Math.max(lim()[0], P.every - 1); practiceChanged(); });
    $('prEveryPlus').addEventListener('click', function () { P.every = Math.min(lim()[1], P.every + 1); practiceChanged(); });
    document.querySelectorAll('[data-prunit]').forEach(function (b) {
      b.addEventListener('click', function () {
        P.unit = b.dataset.prunit;
        P.every = P.unit === 'bar' ? (P.every < 4 ? 8 : Math.min(64, P.every)) : Math.min(30, P.every);
        practiceChanged();
      });
    });
    $('prStepMinus').addEventListener('click', function () { P.step = Math.max(1, P.step - 1); practiceChanged(); });
    $('prStepPlus').addEventListener('click', function () { P.step = Math.min(30, P.step + 1); practiceChanged(); });
    $('prTargetMinus').addEventListener('click', function () { P.target = Math.max(MIN, P.target - 5); practiceChanged(); });
    $('prTargetPlus').addEventListener('click', function () { P.target = Math.min(MAX, P.target + 5); practiceChanged(); });
    document.querySelectorAll('[data-timer]').forEach(function (b) {
      b.addEventListener('click', function () { S.timer = Number(b.dataset.timer); renderPracticeSheet(); renderTempo(); save(); });
    });
    // v1.9.0 무음 마디 연습
    const G = S.gap;
    $('gapOn').addEventListener('change', function (e) { G.on = e.target.checked; gapChanged(); });
    $('gapPlayMinus').addEventListener('click', function () { G.play = Math.max(1, G.play - 1); gapChanged(); });
    $('gapPlayPlus').addEventListener('click', function () { G.play = Math.min(16, G.play + 1); gapChanged(); });
    $('gapMuteMinus').addEventListener('click', function () { G.mute = Math.max(1, G.mute - 1); gapChanged(); });
    $('gapMutePlus').addEventListener('click', function () { G.mute = Math.min(16, G.mute + 1); gapChanged(); });
  }
  function renderPracticeSheet() {
    const P = S.practice;
    $('prOn').checked = P.on;
    $('prOnState').textContent = P.on ? RHT('켜짐') : RHT('꺼짐');
    $('prOnState').classList.toggle('on', P.on);
    $('prCards').classList.toggle('off', !P.on);
    $('prEvery').textContent = P.every;
    $('prStep').textContent = '+' + P.step;
    $('prTarget').textContent = P.target;
    document.querySelectorAll('[data-prunit]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.prunit === P.unit)); });
    document.querySelectorAll('[data-timer]').forEach(function (b) { b.setAttribute('aria-pressed', String(Number(b.dataset.timer) === S.timer)); });
    $('gapOn').checked = S.gap.on;
    $('gapOnState').textContent = S.gap.on ? RHT('켜짐') : RHT('꺼짐');
    $('gapOnState').classList.toggle('on', S.gap.on);
    $('gapCards').classList.toggle('off', !S.gap.on);
    $('gapPlay').textContent = S.gap.play;
    $('gapMute').textContent = S.gap.mute;
    $('btnPractice').setAttribute('aria-pressed', String(P.on || S.timer > 0 || S.gap.on));
    $('prBadge').hidden = !(P.on || S.timer > 0 || S.gap.on);
    $('prBadge').textContent = P.on ? RHT('연습') : S.timer > 0 ? mmss(S.timer * 60).replace(':00', RHT('분')) : RHT('무음');
    // 계단 그림: 시작 → 목표까지
    const plan = $('prPlan');
    plan.innerHTML = '';
    const start = S.bpm;
    const steps = P.target > start ? Math.ceil((P.target - start) / P.step) : 0;
    const txt = document.createElement('p');
    txt.className = 'pr-plan-text';
    if (!steps) {
      txt.textContent = RHT('지금 빠르기(') + start + RHT(')가 목표보다 같거나 빨라요. 목표를 올려 주세요.');
    } else {
      const total = steps * P.every;
      txt.textContent = start + ' → ' + P.target + ' BPM · ' + steps + RHT('번 올림 · 목표까지 ') +
        (P.unit === 'bar' ? total + RHT('마디') : (total >= 60 ? Math.floor(total / 60) + RHT('시간 ') + (total % 60 ? total % 60 + RHT('분') : '') : total + RHT('분')));
    }
    plan.appendChild(txt);
    if (steps) {
      const NS = 'http://www.w3.org/2000/svg';
      const W = 320, H = 72, n = Math.min(steps, 40);
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.setAttribute('class', 'pr-stairs');
      svg.setAttribute('aria-hidden', 'true');
      let d = '';
      const sw = (W - 8) / (n + 1);
      for (let i = 0; i <= n; i++) {
        const v = Math.min(P.target, start + i * P.step);
        const y = H - 6 - (v - start) / Math.max(1, P.target - start) * (H - 18);
        d += (i === 0 ? 'M 4 ' : ' L ' + (4 + i * sw).toFixed(1) + ' ') + y.toFixed(1) + ' H ' + (4 + (i + 1) * sw).toFixed(1);
      }
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', 'stairs');
      svg.appendChild(path);
      plan.appendChild(svg);
    }
    $('prPlan').hidden = !P.on;
  }

  /* ---------- 연습 기록: 재생한 시간을 날짜별로 ---------- */
  const LOG_KEY = 'rhm.log.v1';
  let LOG = { days: {} };
  try { const raw = localStorage.getItem(LOG_KEY); if (raw) LOG = JSON.parse(raw) || LOG; } catch (e) { /* 무시 */ }
  if (!LOG.days) LOG.days = {};
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  let logLast = null, logTimer = null;
  function logAdd() {
    if (!engine.ctx || logLast == null) return;
    const t = engine.ctx.currentTime;
    const dt = t - logLast;
    logLast = t;
    if (!(dt > 0) || dt > 3600) return;
    const k = dayKey();
    const day = LOG.days[k] || (LOG.days[k] = { s: 0, max: 0 });
    day.s = Math.round((day.s + dt) * 10) / 10;
    const bpm = engine.program ? 0 : S.bpm;
    if (bpm > day.max) day.max = bpm;
    // v2.0: 템포별 · 연습 방식별 시간 (통계용)
    if (bpm) { day.b = day.b || {}; day.b[bpm] = Math.round(((day.b[bpm] || 0) + dt) * 10) / 10; }
    const mode = inBand() ? 'band' : engine.program ? 'song' : S.practice.on ? 'auto' : S.gap.on ? 'gap' : 'basic';
    day.m = day.m || {};
    day.m[mode] = Math.round(((day.m[mode] || 0) + dt) * 10) / 10;
    try { localStorage.setItem(LOG_KEY, JSON.stringify(LOG)); } catch (e) { /* 무시 */ }
    if (view === 'log') renderLog();
    renderWeek();
  }
  function logStart() {
    logLast = engine.ctx ? engine.ctx.currentTime : null;
    clearInterval(logTimer);
    logTimer = setInterval(function () { if (engine.playing) logAdd(); }, 2000);
  }
  function logStop() {
    logAdd();
    logLast = null;
    clearInterval(logTimer);
    logTimer = null;
  }

  /* ---------- v2.0 연습 통계: 기간(이번 주 · 30일 · 전체) · 막대 · 많이 쓴 템포 · 연습 스타일 ----------
     기록은 계속 쌓임. 무료는 최근 30일까지 보이고, 전체 기간은 프로 (시범 기간에는 모두 열림). */
  let stRange = 'week';
  function fmtDur(sec, short) {
    if (sec > 0 && sec < 60) return RHT('1분 미만');
    const m = Math.round(sec / 60);
    if (m < 60) return m + RHT('분');
    const h = Math.floor(m / 60), r = m % 60;
    return h + RHT('시간') + (r && !short ? ' ' + r + RHT('분') : '');
  }
  function fmtClock(sec) { const m = Math.round(sec / 60); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }
  function noon(d) { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function weekStart(d) { const x = noon(d); const wd = (x.getDay() + 6) % 7; return addDays(x, -wd); } // 월요일
  function daySec(d) { const x = LOG.days[dayKey(d)]; return x ? x.s || 0 : 0; }
  // v1.12.0: 요일 · 날짜는 고른 말에 맞춰 Intl로 (한국어는 예전 그대로)
  function ifmt(opt, d) { try { return new Intl.DateTimeFormat(window.RHLOCALE || 'en-US', opt).format(d); } catch (e) { return null; } }
  const WD = function () {
    const L = window.RHLANG || 'ko';
    if (L === 'ko') return ['월', '화', '수', '목', '금', '토', '일'];
    if (L === 'en') return ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const out = []; const base = new Date(2024, 0, 1, 12); // 2024-01-01은 월요일
    for (let i = 0; i < 7; i++) { const v = ifmt({ weekday: (L === 'ja' || L === 'zhs' || L === 'zht') ? 'narrow' : 'short' }, addDays(base, i)); out.push(v ? v.replace(/\.$/, '').replace(/^周|^週|^星期/, '') : 'MTWTFSS'[i]); }
    return out;
  };
  function mdText(d) {
    const L = window.RHLANG || 'ko';
    if (L === 'ko') return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
    if (L === 'en') return (d.getMonth() + 1) + '/' + d.getDate();
    return ifmt({ month: 'numeric', day: 'numeric' }, d) || ((d.getMonth() + 1) + '/' + d.getDate());
  }
  function monthLabel(y, m) {
    const L = window.RHLANG || 'ko';
    if (L === 'ko') return { t: (m + 1) + '월', tip: y + '년 ' + (m + 1) + '월' };
    if (L === 'en') return { t: String(m + 1), tip: (m + 1) + '/' + y };
    const dt = new Date(y, m, 15, 12);
    return { t: ifmt({ month: (L === 'ja' || L === 'zhs' || L === 'zht') ? 'numeric' : 'short' }, dt) || String(m + 1), tip: ifmt({ year: 'numeric', month: 'long' }, dt) || ((m + 1) + '/' + y) };
  }
  // 기간 안의 날짜 키 목록
  function rangeKeys(range) {
    const today = noon(new Date());
    const keys = [];
    if (range === 'week') { const s0 = weekStart(today); for (let i = 0; i < 7; i++) { const d = addDays(s0, i); if (d <= today) keys.push(dayKey(d)); } }
    else if (range === '30') { for (let i = 29; i >= 0; i--) keys.push(dayKey(addDays(today, -i))); }
    else keys.push.apply(keys, Object.keys(LOG.days));
    return keys;
  }
  function buildLog() {
    document.querySelectorAll('[data-strange]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.strange === 'all' && !isPro()) { showPaywall('stats'); return; }
        stRange = b.dataset.strange; renderLog();
      });
    });
    $('logClear').addEventListener('click', function () { $('logConfirm').hidden = false; $('logClear').hidden = true; $('logCancel').focus(); });
    $('logCancel').addEventListener('click', function () { $('logConfirm').hidden = true; $('logClear').hidden = false; $('logClear').focus(); });
    $('logDoClear').addEventListener('click', function () {
      LOG = { days: {} };
      try { localStorage.setItem(LOG_KEY, JSON.stringify(LOG)); } catch (e) { /* 무시 */ }
      $('logConfirm').hidden = true; $('logClear').hidden = false;
      renderLog(); renderWeek();
      toast(RHT('연습 기록을 지웠어요'));
    });
    $('weekCard').addEventListener('click', function () { setView('log'); });
    $('songCard').addEventListener('click', function () { const t = document.querySelector('.tab[data-view="songs"]'); if (t) t.click(); });
    $('roomCard').addEventListener('click', function () { $('btnBand').click(); });
  }
  // 홈 화면 '이번 주 연습' 카드
  function renderWeek() {
    const box = $('wkBars');
    if (!box) return;
    const today = noon(new Date()), s0 = weekStart(today);
    let tot = 0, mx = 1;
    const v = [];
    for (let i = 0; i < 7; i++) { const d = addDays(s0, i); const x = d <= today ? daySec(d) : -1; v.push(x); if (x > 0) { tot += x; mx = Math.max(mx, x); } }
    $('wkVal').textContent = tot ? fmtDur(tot) : RHT('아직 없어요');
    const k = v.join(',');
    if (box.getAttribute('data-k') === k) return;
    box.setAttribute('data-k', k);
    box.innerHTML = '';
    v.forEach(function (x, i) {
      const b = document.createElement('i');
      const isToday = dayKey(addDays(s0, i)) === dayKey(today);
      b.className = x < 0 ? 'fut' : isToday ? 'today' : '';
      b.style.height = (x > 0 ? Math.max(12, Math.round(x / mx * 100)) : 10) + '%';
      box.appendChild(b);
    });
  }
  function renderLog() {
    const days = LOG.days;
    const today = noon(new Date());
    document.querySelectorAll('[data-strange]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.strange === stRange)); });
    const keys = rangeKeys(stRange);
    const sumOf = function (ks) { let t = 0; ks.forEach(function (k) { t += (days[k] && days[k].s) || 0; }); return t; };
    const total = sumOf(keys);
    // 1) 큰 카드: 기간 합계 + 지난 기간과 비교 + 막대
    const label = { week: RHT('이번 주 연습 시간'), '30': RHT('최근 30일 연습 시간'), all: RHT('전체 연습 시간') }[stRange];
    $('stHeroLabel').textContent = label;
    $('stHeroVal').textContent = fmtClock(total);
    let diff = '';
    if (stRange === 'week') {
      const s0 = weekStart(today); const ks = [];
      for (let i = 7; i >= 1; i--) ks.push(dayKey(addDays(s0, -i)));
      const prev = sumOf(ks), dm = Math.round((total - prev) / 60);
      if (total || prev) diff = RHT('지난주보다 ') + (dm >= 0 ? '+' : '−') + fmtDur(Math.abs(dm) * 60 || 0);
      if (dm === 0 && (total || prev)) diff = RHT('지난주와 같아요');
    } else if (stRange === '30') {
      const ks = []; for (let i = 59; i >= 30; i--) ks.push(dayKey(addDays(today, -i)));
      const prev = sumOf(ks), dm = Math.round((total - prev) / 60);
      if (prev) diff = RHT('그 전 30일보다 ') + (dm >= 0 ? '+' : '−') + fmtDur(Math.abs(dm) * 60);
    } else {
      const n = Object.keys(days).filter(function (k) { return days[k].s >= 60; }).length;
      if (n) diff = RHT('연습한 날 ') + n + RHT('일');
    }
    $('stHeroDiff').textContent = diff;
    // 막대 자료
    let bars = [];
    if (stRange === 'week') {
      const s0 = weekStart(today), wd = WD();
      for (let i = 0; i < 7; i++) { const d = addDays(s0, i); bars.push({ v: d <= today ? daySec(d) : -1, t: wd[i], tip: mdText(d), today: dayKey(d) === dayKey(today) }); }
    } else if (stRange === '30') {
      for (let i = 29; i >= 0; i--) { const d = addDays(today, -i); bars.push({ v: daySec(d), t: i % 7 === 0 ? (d.getMonth() + 1) + '/' + d.getDate() : '', tip: mdText(d), today: i === 0 }); }
    } else {
      // 달마다 (기록 시작한 달부터, 최근 12달)
      const first = Object.keys(days).sort()[0];
      const start = first ? new Date(Number(first.slice(0, 4)), Number(first.slice(5, 7)) - 1, 1) : new Date(today.getFullYear(), today.getMonth(), 1);
      const ms = [];
      for (let y = start.getFullYear(), m = start.getMonth(); y < today.getFullYear() || (y === today.getFullYear() && m <= today.getMonth()); m++) { if (m > 11) { m = 0; y++; if (y > today.getFullYear() || (y === today.getFullYear() && m > today.getMonth())) break; } ms.push([y, m]); }
      ms.slice(-12).forEach(function (ym, i, arr) {
        const pre = ym[0] + '-' + String(ym[1] + 1).padStart(2, '0');
        let t = 0; Object.keys(days).forEach(function (k) { if (k.slice(0, 7) === pre) t += days[k].s || 0; });
        const ml = monthLabel(ym[0], ym[1]);
        bars.push({ v: t, t: ml.t, tip: ml.tip, today: i === arr.length - 1 });
      });
    }
    const mx = Math.max(1, Math.max.apply(null, bars.map(function (b) { return b.v; })));
    const bx = $('stBars'), tx = $('stTicks');
    bx.innerHTML = ''; tx.innerHTML = '';
    bx.style.setProperty('--n', bars.length); tx.style.setProperty('--n', bars.length);
    const note = $('logNote');
    bars.forEach(function (b) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'st-bar' + (b.v < 0 ? ' fut' : b.today ? ' today' : '');
      el.style.height = (b.v > 0 ? Math.max(6, Math.round(b.v / mx * 100)) : 5) + '%';
      el.setAttribute('aria-label', b.tip + ' · ' + (b.v > 0 ? fmtDur(b.v) : RHT('연습 안 함')));
      el.disabled = b.v < 0;
      el.addEventListener('click', function () {
        bx.querySelectorAll('.sel').forEach(function (z) { z.classList.remove('sel'); });
        el.classList.add('sel');
        note.textContent = b.tip + ' · ' + (b.v > 0 ? fmtDur(b.v) : RHT('연습 안 함'));
      });
      bx.appendChild(el);
      const t = document.createElement('span'); t.textContent = b.t; tx.appendChild(t);
    });
    note.textContent = total ? RHT('막대를 누르면 그날 연습 시간이 보여요') : RHT('아직 기록이 없어요. 메트로놈을 켜면 여기부터 쌓여요.');

    // 2) 숫자 타일: 자주 쓴 BPM · 연속 연습 · 연습한 날
    const bmap = {}, mmap = {};
    keys.forEach(function (k) {
      const d = days[k]; if (!d) return;
      if (d.b) Object.keys(d.b).forEach(function (x) { bmap[x] = (bmap[x] || 0) + d.b[x]; });
      else if (d.max && d.s) bmap[d.max] = (bmap[d.max] || 0) + d.s; // 예전 기록: 그날 가장 빠른 템포로
      if (d.m) Object.keys(d.m).forEach(function (x) { mmap[x] = (mmap[x] || 0) + d.m[x]; });
      else if (d.s) mmap.basic = (mmap.basic || 0) + d.s;
    });
    const tempos = Object.keys(bmap).map(function (x) { return [Number(x), bmap[x]]; }).sort(function (a, b) { return b[1] - a[1]; });
    let streak = 0;
    for (let i = daySec(today) >= 60 ? 0 : 1; i < 3650; i++) { if (daySec(addDays(today, -i)) >= 60) streak++; else break; }
    const active = keys.filter(function (k) { return days[k] && days[k].s >= 60; }).length;
    const tiles = [[RHT('자주 쓴 BPM'), tempos.length ? String(tempos[0][0]) : '—', ''], [RHT('연속 연습'), String(streak), RHT('일')], [RHT('연습한 날'), String(active), RHT('일')]];
    const st = $('logStats');
    st.innerHTML = '';
    tiles.forEach(function (t) {
      const d = document.createElement('div'); d.className = 'stat';
      const a = document.createElement('span'); a.className = 'stat-label'; a.textContent = t[0];
      const b = document.createElement('span'); b.className = 'stat-val'; b.textContent = t[1];
      if (t[2]) { const u = document.createElement('small'); u.textContent = t[2]; b.appendChild(u); }
      d.appendChild(a); d.appendChild(b); st.appendChild(d);
    });

    // 3) 많이 연습한 템포 (상위 3)
    const tb = $('stTempos');
    tb.innerHTML = '';
    if (!tempos.length) { const p = document.createElement('p'); p.className = 'st-empty'; p.textContent = RHT('연습하면 자주 쓴 템포가 여기 보여요'); tb.appendChild(p); }
    const tmax = tempos.length ? tempos[0][1] : 1;
    tempos.slice(0, 3).forEach(function (t, i) {
      const row = document.createElement('div'); row.className = 'st-trow';
      const n = document.createElement('b'); n.textContent = t[0];
      const bar = document.createElement('span'); bar.className = 'st-tbar'; const fill = document.createElement('i'); fill.style.width = Math.max(6, Math.round(t[1] / tmax * 100)) + '%'; if (i === 0) fill.className = 'top'; bar.appendChild(fill);
      const tm = document.createElement('span'); tm.className = 'st-tt'; tm.textContent = fmtClock(t[1]);
      row.appendChild(n); row.appendChild(bar); row.appendChild(tm); tb.appendChild(row);
    });

    // 4) 연습 스타일 (방식별 비율)
    const MODES = [['basic', RHT('기본 연습')], ['auto', RHT('자동 템포 올리기')], ['gap', RHT('무음 마디')], ['song', RHT('곡 지도')], ['band', RHT('합주')]];
    const mt = MODES.reduce(function (a, m) { return a + (mmap[m[0]] || 0); }, 0);
    const stack = $('stStack'), leg = $('stLegend');
    stack.innerHTML = ''; leg.innerHTML = '';
    MODES.forEach(function (m) {
      const v = mmap[m[0]] || 0;
      if (!mt || !v) return;
      const pct = Math.round(v / mt * 100);
      const seg = document.createElement('span'); seg.className = 'm-' + m[0]; seg.style.width = (v / mt * 100) + '%'; stack.appendChild(seg);
      const l = document.createElement('span'); l.className = 'm-' + m[0]; l.textContent = m[1] + ' ' + pct + '%'; leg.appendChild(l);
    });
    if (!mt) { const p = document.createElement('p'); p.className = 'st-empty'; p.textContent = RHT('연습하면 어떤 방식으로 연습했는지 보여요'); leg.appendChild(p); }

    // 5) 날짜별 표
    const rows = $('logRows');
    rows.innerHTML = '';
    keys.slice().filter(function (k) { return days[k]; }).sort().reverse().slice(0, 90).forEach(function (k) {
      const tr = document.createElement('tr');
      [k.slice(5).replace('-', '/'), fmtDur(days[k].s), days[k].max ? days[k].max + ' BPM' : '—'].forEach(function (c) {
        const td = document.createElement('td'); td.textContent = c; tr.appendChild(td);
      });
      rows.appendChild(tr);
    });
  }

  /* ---------- 합주 모드: 여러 기기 박 맞추기 ----------
     리더는 "공통 시계로 언제, 몇 번째 박부터, 몇 BPM"이라는 시간표(seg)를 보내고,
     모든 기기(리더 포함)는 그 시간표를 자기 오디오 시계로 바꿔서 칩니다. */
  const band = { sync: null, diff: null, diffAt: 0, pubKey: '', progCache: null, onProgEnd: null, follow: true };
  const BAND_BACKUP = 'rhm.band.backup';
  const bmod = function (a, n) { return ((a % n) + n) % n; };
  function bandRole() { return band.sync ? band.sync.role : null; }
  function newRun() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function inBand() { return !!bandRole(); }
  if (S.bandLat == null) S.bandLat = 0;
  if (!S.bandName) S.bandName = RHT('기기-') + Math.random().toString(36).slice(2, 6).toUpperCase();

  function bandSync() {
    if (band.sync) return band.sync;
    const sy = window.RHSync.create();
    sy.ver = APP_VERSION;
    band.sync = sy;
    sy.on('role', function (role) {
      if (role === 'leader') { band.pubKey = JSON.stringify(bandSettings()); announceRoom(); }
      document.body.classList.toggle('band-member', role === 'member');
      renderBand();
    });
    sy.on('state', function (st) { if (bandRole() === 'member') applyBandState(st); renderBand(); });
    sy.on('members', renderBand);
    sy.on('meta', renderBand);
    sy.on('clock', function () {
      renderBandStatus();
      if (bandRole() === 'member' && sy.state) applyBandState(sy.state);
    });
    sy.on('closed', function (msg) { toast(msg); });
    sy.on('left', function () {
      document.body.classList.remove('band-member');
      if (engine.playing && engine.follow) { engine.stop(); releaseWake(); }
      restoreBackup();
      renderPlay();
      renderBand();
    });
    return sy;
  }

  /* 공통 시계(ms) → 이 기기 오디오 시각(초)
     v1.7.1: 아이폰(웹킷) 대응
     - 아이폰은 getOutputTimestamp가 엉터리 값(contextTime ≈ 0.001)을 줘서, 그대로 쓰면 박 시각이 몇 초씩 틀어짐
       → 리더는 소리가 안 나고, 참가자는 박이 뒤죽박죽이었던 원인. 이제 값이 말이 될 때만 씀
     - 아이폰은 currentTime이 덩어리(약 20~40ms)로 갱신돼서, 읽을 때마다 값이 들쭉날쭉
       → 최근 2초 동안 읽은 값의 "위쪽 끝"을 기준으로 삼고, 한 번 정하면 아주 천천히만 따라감 (박 간격이 흔들리지 않게) */
  function validLatency(x) { return typeof x === 'number' && isFinite(x) && x > 0 && x < 0.5 ? x : 0; }
  function audioClockSample() {
    const ctx = engine.ctx, nowMs = performance.now(), ct = ctx.currentTime;
    try {
      const ts = ctx.getOutputTimestamp && ctx.getOutputTimestamp();
      // 소리가 실제로 나가는 시각까지 알려 주는 브라우저(크롬 · 안드로이드)만 — 값이 상식적인지 확인
      if (ts && isFinite(ts.contextTime) && isFinite(ts.performanceTime) &&
          ts.contextTime > ct - 0.5 && ts.contextTime <= ct + 0.05 &&
          ts.performanceTime > nowMs - 1000 && ts.performanceTime <= nowMs + 50 && ts.contextTime > 0.05) {
        return { d: ts.contextTime - ts.performanceTime / 1000, exact: true };
      }
    } catch (e) { /* 무시 */ }
    return { d: ct - nowMs / 1000 - validLatency(ctx.outputLatency || ctx.baseLatency), exact: false };
  }
  function ctxDiff() {
    const nowMs = performance.now();
    const c = band.clk || (band.clk = { est: null, win: [], at: 0, born: nowMs });
    if (c.est != null && nowMs - c.at < 20) return c.est;
    const smp = audioClockSample();
    c.win.push({ at: nowMs, d: smp.d });
    while (c.win.length && c.win[0].at < nowMs - 2000) c.win.shift();
    // 정확한 값(크롬)은 가운데 값, 들쭉날쭉한 값(아이폰)은 위쪽 끝
    let ref;
    if (smp.exact) { const ds = c.win.map(function (x) { return x.d; }).sort(function (a, b) { return a - b; }); ref = ds[Math.floor(ds.length / 2)]; }
    else { ref = -Infinity; c.win.forEach(function (x) { if (x.d > ref) ref = x.d; }); }
    // 처음 1초(첫 박 전 준비 시간)는 바로 맞추고, 소리가 끊겼다 다시 켜진 경우(크게 틀어짐)도 바로 맞춤
    if (c.est == null || nowMs - c.born < 1000 || Math.abs(ref - c.est) > 0.08) c.est = ref;
    else {
      // 아주 천천히 따라감: 1초에 최대 2ms
      const dt = Math.max(0, Math.min(0.25, (nowMs - c.at) / 1000));
      const step = 0.002 * dt;
      c.est += Math.max(-step, Math.min(step, ref - c.est));
    }
    c.at = nowMs;
    band.diff = c.est;
    return c.est;
  }
  function toCtx(sharedMs) {
    return band.sync.toPerf(sharedMs) / 1000 + ctxDiff() - (S.bandLat || 0) / 1000;
  }

  // 곡 지도: 박마다 공통 시계 기준 시각표를 한 번만 계산
  function progTable(p) {
    if (band.progCache && band.progCache.id === p.id) return band.progCache;
    const rows = [];
    let off = 0;
    p.bars.forEach(function (bar, bi) {
      for (let q = 0; q < bar.beats; q++) {
        const bpm = bar.bpm0 + (bar.bpm1 - bar.bpm0) * (q / bar.beats);
        rows.push({ off: off, d: 60 / bpm, bpm: bpm, pulse: q, bar: bi, beats: bar.beats, levels: bar.accents, countIn: !!bar.countIn });
        off += 60000 / bpm;
      }
    });
    band.progCache = { id: p.id, rows: rows };
    return band.progCache;
  }
  function segAt(segs, k) {
    let seg = null;
    (segs || []).forEach(function (s) { if (s.k0 <= k && (!seg || s.k0 >= seg.k0)) seg = s; });
    return seg;
  }
  // 박 k를 언제 어떻게 칠지 (엔진이 계속 물어봄)
  function bandBeat(k) {
    const sy = band.sync;
    const st = sy && sy.state;
    if (!st || !st.running) return null;
    let r;
    if (st.program) {
      const tb = progTable(st.program), i = k - (st.program.k0 || 0);
      if (i < 0 || i >= tb.rows.length) return null;
      const row = tb.rows[i];
      r = { shared: st.program.t0 + row.off, pulse: row.pulse, beats: row.beats, levels: row.levels, d: row.d, bpm: row.bpm,
        subdiv: st.program.subdiv || 'none', pattern: st.program.pattern || null, countIn: row.countIn, bar: row.bar,
        barIndex: bandRole() === 'leader' ? row.bar : null, prog: true };
    } else {
      const seg = segAt(st.segs, k);
      if (!seg) return null;
      const beatMs = 60000 / seg.bpm, pulse = bmod(k - seg.k0, seg.beats);
      r = { shared: seg.t0 + (k - seg.k0) * beatMs, pulse: pulse, beats: seg.beats, levels: seg.accents, d: beatMs / 1000, bpm: seg.bpm,
        subdiv: seg.subdiv, pattern: seg.pattern || null, countIn: false, bar: Math.floor((k - seg.k0) / seg.beats), barIndex: null };
    }
    r.level = r.levels && r.levels[r.pulse] != null ? r.levels[r.pulse] : 2;
    r.t = toCtx(r.shared);
    return r;
  }
  // 이 시각(공통 시계) 뒤에 오는 첫 박 번호
  function firstBeatAfter(st, T) {
    if (st.program) {
      const tb = progTable(st.program);
      for (let i = 0; i < tb.rows.length; i++) if (st.program.t0 + tb.rows[i].off >= T) return (st.program.k0 || 0) + i;
      return (st.program.k0 || 0) + tb.rows.length;
    }
    const segs = (st.segs || []).slice().sort(function (a, b) { return a.k0 - b.k0; });
    if (!segs.length) return 0;
    let seg = segs[0];
    segs.forEach(function (s) { if (s.t0 <= T) seg = s; });
    const beatMs = 60000 / seg.bpm;
    let k = seg.k0 + Math.max(0, Math.ceil((T - seg.t0) / beatMs));
    const later = segs.find(function (s) { return s.k0 > seg.k0 && s.k0 <= k; });
    if (later) k = later.k0 + Math.max(0, Math.ceil((T - later.t0) / (60000 / later.bpm)));
    return k;
  }

  // v1.7.1: 소리가 잠겨 있으면(아이폰: 한동안 안 눌렀거나 전화가 왔다 간 뒤) 화면을 한 번 누르면 바로 따라 울림
  let bandUnlockWait = false;
  function waitTapToUnlock() {
    if (bandUnlockWait) return;
    bandUnlockWait = true;
    toast(RHT('화면을 한 번 눌러 주세요 — 소리를 켜고 합주를 따라가요'));
    const go = function () {
      document.removeEventListener('pointerdown', go, true);
      document.removeEventListener('touchend', go, true);
      bandUnlockWait = false;
      engine.init().then(function () { if (engine.ctx && engine.ctx.state === 'running') startBandEngine(); });
    };
    document.addEventListener('pointerdown', go, true);
    document.addEventListener('touchend', go, true);
  }
  async function startBandEngine() {
    const sy = band.sync, st = sy && sy.state;
    if (!st || !st.running || !sy.isReady()) return;
    if (!(await ensureAudio())) return;
    if (engine.ctx && engine.ctx.state !== 'running') { waitTapToUnlock(); return; }
    band.diff = null;
    band.clk = null;
    band.curRun = st.run;
    const k = firstBeatAfter(st, sy.now() + 150);
    engine.startFollow(bandBeat, k, onBandEnd);
    if (st.program && bandRole() === 'leader') engine.program = st.program.bars;
    pend = null;
    requestWake();
    loop();
    renderPlay();
  }
  function onBandEnd() {
    releaseWake();
    renderPlay();
    const st = band.sync && band.sync.state;
    const wasProg = st && st.program;
    if (bandRole() === 'leader') {
      band.sync.publish({ running: false, settings: bandSettings(), segs: [], program: null });
      if (wasProg && band.onProgEnd) { const f = band.onProgEnd; band.onProgEnd = null; f(); }
    } else if (wasProg) toast(RHT('곡이 끝났어요'));
  }

  /* 리더 */
  function bandSettings() {
    return { bpm: S.bpm, beats: S.beats, unit: S.unit, grouping: S.grouping || null, accents: S.accents.slice(),
      subdiv: S.subdiv, pattern: S.subdiv === 'none' ? null : pattern() };
  }
  async function bandStart() {
    if (!(await ensureAudio())) return;
    const set = bandSettings();
    band.pubKey = JSON.stringify(set);
    const t0 = band.sync.now() + 900; // 다른 기기가 받을 시간을 주고 시작
    band.sync.publish({ running: true, run: newRun(), settings: set, segs: [Object.assign({ k0: 0, t0: t0 }, set)], program: null });
    startBandEngine();
  }
  function bandStop() {
    band.sync.publish({ running: false, settings: bandSettings(), segs: [], program: null });
    if (engine.playing) engine.stop();
    releaseWake();
    renderPlay();
  }
  async function bandStartProgram(bars, onEnd) {
    if (!(await ensureAudio())) return false;
    band.onProgEnd = onEnd || null;
    const t0 = band.sync.now() + 900;
    const prog = { id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), k0: 0, t0: t0, bars: bars,
      subdiv: S.subdiv, pattern: S.subdiv === 'none' ? null : pattern() };
    band.sync.publish({ running: true, run: newRun(), settings: bandSettings(), segs: [], program: prog });
    await startBandEngine();
    return true;
  }
  // 리더가 템포 · 박자 등을 바꾸면: 재생 중이면 다음 마디 첫 박부터 새 시간표
  let bandPubTimer = null;
  function bandChanged() {
    if (bandRole() !== 'leader') return;
    clearTimeout(bandPubTimer);
    bandPubTimer = setTimeout(function () {
      const sy = band.sync, st = sy.state || { running: false };
      const set = bandSettings(), key = JSON.stringify(set);
      if (key === band.pubKey) return;
      band.pubKey = key;
      if (!st.running || st.program) { sy.publish(Object.assign({}, st, { settings: set, running: !!st.running })); return; }
      // 같은 연주(run) 안에서 다음 마디부터 바꿈
      const segs = (st.segs || []).slice().sort(function (a, b) { return a.k0 - b.k0; });
      const T = sy.now() + 400; // 다른 기기에 닿을 여유
      let cur = segs[0];
      segs.forEach(function (s) { if (s.t0 <= T) cur = s; });
      const beatMs = 60000 / cur.bpm;
      const kAfter = cur.k0 + Math.max(0, Math.ceil((T - cur.t0) / beatMs));
      const kNext = cur.k0 + Math.ceil((kAfter - cur.k0) / cur.beats) * cur.beats;
      const tNext = cur.t0 + (kNext - cur.k0) * beatMs;
      const keep = segs.filter(function (s) { return s.k0 < kNext; }).slice(-2);
      sy.publish({ running: true, run: st.run, settings: set, segs: keep.concat([Object.assign({ k0: kNext, t0: tNext }, set)]), program: null });
    }, 60);
  }

  /* 따라가는 기기 */
  function saveBackup() {
    try {
      if (localStorage.getItem(BAND_BACKUP)) return;
      localStorage.setItem(BAND_BACKUP, JSON.stringify({ bpm: S.bpm, beats: S.beats, unit: S.unit, grouping: S.grouping, accents: S.accents, subdiv: S.subdiv, patterns: S.patterns }));
    } catch (e) { /* 무시 */ }
  }
  function restoreBackup() {
    try {
      const raw = localStorage.getItem(BAND_BACKUP);
      if (!raw) return;
      localStorage.removeItem(BAND_BACKUP);
      Object.assign(S, JSON.parse(raw));
      pushEngine();
      renderAll();
      save();
    } catch (e) { /* 무시 */ }
  }
  function applyBandState(st) {
    if (!st) return;
    const set = st.settings;
    if (set) {
      S.bpm = set.bpm; S.beats = set.beats; S.unit = set.unit; S.grouping = set.grouping || null;
      S.accents = (set.accents || []).slice(); S.subdiv = set.subdiv || 'none';
      if (set.pattern) { S.patterns = Object.assign({}, S.patterns); S.patterns[S.subdiv] = set.pattern.slice(); }
      engine.set({ beats: S.beats, accents: S.accents.slice(), subdiv: S.subdiv, pattern: set.pattern || null });
      renderAll();
    }
    if (st.running && band.follow) {
      if (!engine.playing || !engine.follow || band.curRun !== st.run) startBandEngine();
    } else if (engine.playing && engine.follow) {
      engine.stop();
      releaseWake();
      renderPlay();
    }
  }

  /* 화면 */
  function bandModeText() {
    const sy = bandSync();
    return sy.kind === 'local'
      ? RHT('지금은 Firebase 설정 전이라 같은 기기의 다른 창끼리만 연결돼요 (시험용). 설정을 넣으면 서로 다른 휴대폰 · 태블릿끼리 연결돼요.')
      : RHT('인터넷으로 연결돼요. 같은 Wi-Fi가 아니어도 되지만, 같은 Wi-Fi면 더 정확해요.');
  }
  function joinUrl(code) {
    // v1.12: 초대 링크 · QR은 공개 주소의 참가 페이지(join/)로 → 앱이 깔린 아이폰 · 아이패드는 앱이 바로 열리고(유니버설 링크),
    // 앱이 없으면 그 페이지가 'App Store에서 받기' 또는 '웹에서 바로 참가'를 안내함
    const web = !NATIVE && /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (web && !/github\.io$/.test(location.hostname)) return location.origin + location.pathname + '#join=' + code; // 시험용 주소
    return WEB_URL + 'join/?c=' + code;
  }
  function renderQr(code) {
    const box = $('bandQr');
    box.innerHTML = '';
    const draw = function () {
      try {
        const qr = window.qrcode(0, 'M');
        qr.addData(joinUrl(code));
        qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
      } catch (e) { box.textContent = code; }
    };
    if (window.qrcode) draw();
    else {
      const s = document.createElement('script');
      s.src = 'js/vendor/qrcode.js';
      s.onload = draw;
      s.onerror = function () { box.textContent = code; };
      document.head.appendChild(s);
    }
  }
  function renderBandStatus() {
    const sy = band.sync;
    if (!sy || bandRole() !== 'member') return;
    const m = sy.meta, mm = sy.members || {};
    const leader = m && mm[m.leader];
    $('bandStatusTitle').textContent = m && !m.leaderOnline ? RHT('리더 연결이 끊겼어요 · 이어받는 중…') : (leader ? leader.name + RHT(' 님이 리더예요') : RHT('리더와 연결됨'));
    $('bandStatusSub').textContent = sy.err == null ? RHT('시계 맞추는 중…') : RHT('박 맞춤 ±') + sy.err + RHT('ms · 왕복 ') + Math.round(sy.rtt) + 'ms';
    $('bandLive').classList.toggle('ok', sy.err != null && sy.err <= 10);
  }
  // v1.11 스튜디오 (패드): 홈의 합주 방 카드
  // v1.11: 곡 지도 카드 (패드 가로 오른쪽 칸)
  function renderSongCard() {
    if (!$('scCount')) return;
    let list = [];
    try { list = JSON.parse(localStorage.getItem('rhm.songs.v1') || '[]') || []; } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    list = list.filter(function (x) { return x && !x.sample; });
    $('scCount').textContent = list.length + RHT('곡');
    if (list.length) {
      list.sort(function (a, b) { return (b.updated || 0) - (a.updated || 0); });
      $('scSub').textContent = RHT('최근 · ') + (list[0].name || '');
    } else $('scSub').textContent = RHT('곡을 구간으로 나눠 한 번에');
  }
  function renderRoomCard() {
    const sy = band.sync, role = bandRole();
    if (!$('rcCode')) return;
    if (role && sy) {
      const n = Object.keys(sy.members || {}).length;
      $('rcCode').textContent = sy.code || '—';
      $('rcSub').textContent = n + RHT('명 연결 · ') + (role === 'leader' ? RHT('리더') : RHT('참가'));
    } else {
      $('rcCode').textContent = RHT('열기');
      $('rcSub').textContent = RHT('여러 기기 박 맞추기 · 무료');
    }
  }
  function renderBand() {
    const sy = band.sync, role = bandRole();
    renderRoomCard();
    const badge = $('bandBadge');
    const count = sy ? Object.keys(sy.members || {}).length : 0;
    badge.hidden = !role;
    badge.textContent = role === 'leader' ? RHT('리더 ') + count : RHT('합주');
    $('btnBand').setAttribute('aria-pressed', String(!!role));
    if ($('sheetBand').hidden) return;
    $('bandIdle').hidden = !!role;
    $('bandLeader').hidden = role !== 'leader';
    $('bandMember').hidden = role !== 'member';
    $('bandRoom').hidden = !role;
    $('bandMode').textContent = bandModeText();
    $('bandLat').value = S.bandLat || 0;
    $('bandLatVal').textContent = (S.bandLat > 0 ? '+' : '') + (S.bandLat || 0) + 'ms';
    $('bandFollow').checked = band.follow;
    if (!role) { startBandWatch(); renderBandHome(); return; }
    stopBandWatch();
    if (role === 'member' && sy.meta && sy.meta.title) rememberRoom(sy.code, sy.meta.title, true);
    if (role === 'leader') {
      if ($('bandCodeBig').textContent !== sy.code) { $('bandCodeBig').textContent = sy.code; renderQr(sy.code); }
      $('bandFixed').checked = !!S.bandFixed && S.bandFixedCode === sy.code;
      $('bandFixed').closest('label').hidden = !/^[0-9]{4}$/.test(sy.code); // 예전 규칙일 때(6자리 코드)는 숨김
      $('bandLobbyState').textContent = bj.lobbyState === 'on' ? RHT('같은 Wi-Fi의 기기에는 이 방이 목록에 바로 떠요')
        : bj.lobbyState === 'off' ? RHT('지금은 같은 Wi-Fi 목록에 올리지 못했어요 · 번호나 QR로 참가해 주세요') : '';
    }
    renderBandStatus();
    const ul = $('bandMembers');
    ul.innerHTML = '';
    const mm = sy.members || {}, meta = sy.meta || {};
    const ids = Object.keys(mm).sort(function (a, b) { return (mm[a].joined || 0) - (mm[b].joined || 0); });
    const oldOnes = [];
    $('bandCount').textContent = ids.length;
    ids.forEach(function (id) {
      const m = mm[id];
      const li = document.createElement('li');
      const nm = document.createElement('span'); nm.className = 'm-name'; nm.textContent = m.name || RHT('기기');
      if (id === meta.leader) { const t = document.createElement('span'); t.className = 'm-tag lead'; t.textContent = RHT('리더'); nm.appendChild(t); }
      if (id === sy.bus.uid) { const t = document.createElement('span'); t.className = 'm-tag me'; t.textContent = RHT('나'); nm.appendChild(t); }
      const ver = memberVer(m);
      const vt = document.createElement('span');
      vt.className = 'm-tag ' + (ver ? 'ver' : 'old');
      vt.textContent = ver ? ver : RHT('옛 버전');
      if (!ver) oldOnes.push(m.name || RHT('기기'));
      nm.appendChild(vt);
      const st = document.createElement('span'); st.className = 'm-state';
      st.textContent = id === meta.leader ? RHT('기준 시계') : (m.err == null || m.err < 0 ? RHT('맞추는 중…') : '±' + m.err + 'ms');
      li.appendChild(nm); li.appendChild(st);
      ul.appendChild(li);
    });
    const warn = $('bandOldWarn');
    warn.hidden = !oldOnes.length;
    if (oldOnes.length) warn.textContent = RHT('"옛 버전" 기기(') + oldOnes.join(', ') + RHT(')는 박이 맞지 않거나 소리가 안 날 수 있어요. 그 기기에서 웹은 앱을 닫았다 다시 열고, Xcode로 설치한 앱은 다시 설치해 주세요 (버전은 설정 맨 위).');
  }
  // 참가 기기의 앱 버전 (1.8.1부터 역할 칸에 적힘). 없으면 1.8.0 이하
  function memberVer(m) {
    const r = /^[ml]([0-9]+\.[0-9]+\.[0-9]+)$/.exec((m && m.role) || '');
    return r ? r[1] : '';
  }

  /* ---------- v1.8.0: 원탭 참가 ----------
     - 최근에 들어갔던 방이 지금 열려 있으면 큰 카드 → "바로 들어가기" 한 번
     - 같은 Wi-Fi(같은 인터넷 주소)에서 열린 방도 목록에 바로 뜸
     - 처음이면 숫자 4자리 키패드(4번째 숫자에서 바로 들어감) 또는 QR 찍기 */
  const bj = { view: 'home', lobby: null, metas: {}, invite: '', unLobby: null, unRooms: [], watching: false, digits: '', busy: false, lobbyState: '', stream: null, scanT: 0 };
  if (!Array.isArray(S.bandRecent)) S.bandRecent = [];
  const DEFAULT_NAME = /^기기-[A-Z0-9]{4}$/;
  function bjHaptic(style) { try { if (PLUG.Haptics) PLUG.Haptics.impact({ style: style }); } catch (e) { /* 무시 */ } }
  function rememberRoom(code, title, onlyTitle) {
    if (!/^[0-9]{4}$/.test(code || '')) return;
    const list = S.bandRecent.slice();
    const i = list.findIndex(function (r) { return r.code === code; });
    if (onlyTitle) { if (i < 0 || list[i].title === title) return; list[i].title = String(title).slice(0, 24); }
    else { const old = i >= 0 ? list.splice(i, 1)[0] : {}; list.unshift({ code: code, title: String(title || old.title || '').slice(0, 24), at: Date.now() }); }
    S.bandRecent = list.slice(0, 3);
    save();
  }
  function startBandWatch() {
    if (bj.watching || inBand() || $('sheetBand').hidden) return;
    bj.watching = true; bj.lobby = null; bj.metas = {};
    const sy = bandSync();
    sy.watchLobby(function (list) { bj.lobby = list === null ? false : list; renderBandHome(); })
      .then(function (un) { if (bj.watching) bj.unLobby = un; else un(); }, function () { bj.lobby = false; renderBandHome(); });
    const codes = S.bandRecent.map(function (r) { return r.code; });
    if (bj.invite && codes.indexOf(bj.invite) < 0) codes.unshift(bj.invite);
    codes.forEach(function (c) {
      sy.watchRoom(c, function (m) { bj.metas[c] = m || null; renderBandHome(); })
        .then(function (un) { if (bj.watching) bj.unRooms.push(un); else un(); }, function () { /* 무시 */ });
    });
  }
  function stopBandWatch() {
    if (!bj.watching) return;
    bj.watching = false;
    try { if (bj.unLobby) bj.unLobby(); } catch (e) { /* 무시 */ }
    bj.unRooms.forEach(function (u) { try { u(); } catch (e) { /* 무시 */ } });
    bj.unLobby = null; bj.unRooms = [];
  }
  function bandCandidates() {
    const out = [], seen = {};
    const add = function (code, title, src) { if (seen[code]) return; seen[code] = 1; out.push({ code: code, title: title || '', src: src }); };
    if (bj.invite) { const m = bj.metas[bj.invite]; add(bj.invite, (m && m.title) || '', 'invite'); }
    S.bandRecent.forEach(function (r) { const m = bj.metas[r.code]; if (m && m.leaderOnline) add(r.code, m.title || r.title, 'recent'); });
    (bj.lobby || []).forEach(function (r) { add(r.code, r.title, 'net'); });
    return out;
  }
  const SRC_TEXT = { invite: RHT('초대받은 방이에요'), recent: RHT('지난번에 들어간 방 · 지금 열려 있어요'), net: RHT('같은 Wi-Fi에서 열려 있어요') };
  function roomName(c) { return (c.title ? c.title + ' · ' : RHT('방 ')) + c.code; }
  function renderBandHome() {
    if ($('sheetBand').hidden || inBand()) return;
    $('bandHome').hidden = bj.view !== 'home';
    $('bandPad').hidden = bj.view !== 'pad';
    $('bandScan').hidden = bj.view !== 'scan';
    // 이름
    const named = !DEFAULT_NAME.test(S.bandName);
    $('bandMeText').innerHTML = '';
    if (named) { $('bandMeText').appendChild(document.createTextNode(RHT('내 이름 '))); const b = document.createElement('b'); b.id = 'bandMeName'; b.textContent = S.bandName; $('bandMeText').appendChild(b); }
    else $('bandMeText').textContent = RHT('내 이름을 정해 두면 리더 화면에 보여요');
    $('bandMeEdit').textContent = named ? RHT('바꾸기') : RHT('정하기');
    $('bandMe').classList.toggle('unnamed', !named);
    // 방 목록
    const box = $('bandRooms');
    const cands = bandCandidates();
    const key = JSON.stringify(cands) + bj.busy;
    if (box.getAttribute('data-k') !== key) {
      box.setAttribute('data-k', key);
      box.innerHTML = '';
      cands.slice(0, 5).forEach(function (c, i) {
        if (i === 0) {
          const card = document.createElement('div'); card.className = 'bj-card'; card.setAttribute('data-src', c.src);
          const top = document.createElement('div'); top.className = 'bj-card-t';
          top.innerHTML = '<span class="bj-av" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.6"/><path d="M2.5 19c.6-3.2 2.9-5 5.5-5s4.9 1.8 5.5 5M14 14.3c2.9-.6 6.4.6 7.4 4.7"/></svg></span>';
          const tx = document.createElement('div'); tx.className = 'bj-card-x';
          const nm = document.createElement('div'); nm.className = 'bj-card-n'; nm.textContent = roomName(c);
          const sb = document.createElement('div'); sb.className = 'bj-card-s';
          if (c.src !== 'invite') { const d = document.createElement('span'); d.className = 'bj-live'; sb.appendChild(d); }
          sb.appendChild(document.createTextNode(SRC_TEXT[c.src]));
          tx.appendChild(nm); tx.appendChild(sb); top.appendChild(tx); card.appendChild(top);
          const go = document.createElement('button'); go.type = 'button'; go.className = 'bj-go'; go.setAttribute('data-join', c.code);
          go.textContent = bj.busy ? RHT('들어가는 중…') : RHT('바로 들어가기'); go.disabled = bj.busy;
          card.appendChild(go);
          box.appendChild(card);
        } else {
          const row = document.createElement('button'); row.type = 'button'; row.className = 'bj-row'; row.setAttribute('data-join', c.code); row.disabled = bj.busy;
          const t = document.createElement('span'); t.className = 'bj-row-x';
          const n = document.createElement('b'); n.textContent = roomName(c);
          const s2 = document.createElement('small'); s2.textContent = SRC_TEXT[c.src];
          t.appendChild(n); t.appendChild(s2);
          const g = document.createElement('span'); g.className = 'bj-row-go'; g.textContent = RHT('들어가기');
          row.appendChild(t); row.appendChild(g);
          box.appendChild(row);
        }
      });
    }
    let net = '';
    if (!cands.length) {
      if (bj.lobby === null) net = RHT('같은 Wi-Fi에서 열린 방을 찾는 중…');
      else if (bj.lobby === false) net = '';
      else net = RHT('같은 Wi-Fi에서 열린 방이 아직 없어요 · 리더가 방을 열면 여기에 바로 떠요');
    }
    $('bandNet').textContent = net;
    $('bandNet').hidden = !net;
    // 키패드
    const ds = $('bandDigits').children;
    for (let i = 0; i < 4; i++) { ds[i].textContent = bj.digits[i] || ''; ds[i].classList.toggle('cur', i === bj.digits.length && !bj.busy); }
    $('bandDigits').setAttribute('aria-label', RHT('넣은 번호 ') + (bj.digits || RHT('없음')));
  }
  function setBandView(v) {
    if (bj.view === 'scan' && v !== 'scan') stopScan();
    bj.view = v;
    if (v === 'pad') { bj.digits = ''; $('bandPadHint').textContent = RHT('4자리를 다 누르면 바로 들어가요'); $('bandDigits').classList.remove('bad'); }
    renderBandHome();
  }
  async function joinCode(code, from) {
    if (bj.busy || inBand()) return false;
    bj.busy = true; renderBandHome();
    let ok = false;
    try {
      if (engine.playing) { engine.stop(); renderPlay(); }
      await ensureAudio(); // 누른 순간 소리를 깨워 둠 (아이폰)
      saveBackup();
      const c = await bandSync().join(code, S.bandName);
      const cand = bandCandidates().find(function (x) { return x.code === c; });
      rememberRoom(c, (band.sync.meta && band.sync.meta.title) || (cand && cand.title) || '');
      bj.invite = ''; bj.view = 'home';
      toast(RHT('합주에 참가했어요 · 리더가 시작하면 같이 울려요'));
      ok = true;
    } catch (e) {
      restoreBackup();
      const none = e && e.message === 'no-room';
      if (from !== 'pad') toast(none ? RHT('그 번호의 합주 방이 없어요') : RHT('참가할 수 없어요 · 인터넷 연결을 확인해 주세요'));
      if (from === 'pad') {
        $('bandPadHint').textContent = none ? RHT('그 번호의 방이 없어요 · 다시 눌러 주세요') : RHT('연결이 안 돼요 · 인터넷을 확인해 주세요');
        const d = $('bandDigits'); d.classList.remove('bad'); void d.offsetWidth; d.classList.add('bad');
        bj.digits = '';
      }
    }
    bj.busy = false;
    renderBand();
    return ok;
  }
  function padKey(k) {
    if (bj.busy || bj.view !== 'pad') return;
    if (k === 'del') bj.digits = bj.digits.slice(0, -1);
    else if (/^[0-9]$/.test(k) && bj.digits.length < 4) bj.digits += k;
    if (k !== 'del') $('bandDigits').classList.remove('bad');
    renderBandHome();
    if (bj.digits.length === 4) { $('bandPadHint').textContent = RHT('들어가는 중…'); joinCode(bj.digits, 'pad'); }
  }

  /* QR 찍기: 카메라 → (BarcodeDetector가 있으면 그것, 없으면 jsQR) → #join=번호 */
  function codeFromText(t) {
    t = String(t || '').trim();
    const m = /#join=([A-Za-z0-9]{4}|[A-Za-z0-9]{6})\b/.exec(t) || /\/join\/?\?(?:[^#]*&)?c=([A-Za-z0-9]{4}|[A-Za-z0-9]{6})\b/.exec(t) || /^rhythmhouse:\/\/join\?c=([A-Za-z0-9]{4}|[A-Za-z0-9]{6})\b/.exec(t) || /^([0-9]{4})$/.exec(t);
    return m ? window.RHSync.normCode(m[1]) : '';
  }
  function loadJsQR() {
    if (window.jsQR) return Promise.resolve(window.jsQR);
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = 'js/vendor/jsQR.js';
      s.onload = function () { window.jsQR ? resolve(window.jsQR) : reject(new Error('jsqr')); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  function stopScan() {
    clearTimeout(bj.scanT); bj.scanT = 0;
    if (bj.stream) { bj.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) { /* 무시 */ } }); bj.stream = null; }
    const v = $('bandVideo'); try { v.pause(); } catch (e) { /* 무시 */ } v.srcObject = null;
  }
  async function startScan() {
    setBandView('scan');
    $('bandScanLab').textContent = RHT('카메라를 켜는 중…');
    const fail = function (why) {
      stopScan();
      toast(why || RHT('카메라를 쓸 수 없어요 · 휴대폰 카메라 앱으로 QR을 찍어도 바로 들어가요'));
      if (bj.view === 'scan') setBandView('home');
    };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { fail(); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); }
    catch (e) { fail(e && e.name === 'NotAllowedError' ? RHT('카메라 권한이 꺼져 있어요 · 휴대폰 설정에서 켜거나, 번호로 참가해 주세요') : null); return; }
    if (bj.view !== 'scan') { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
    bj.stream = stream;
    const v = $('bandVideo');
    v.srcObject = stream;
    try { await v.play(); } catch (e) { /* autoplay 속성으로 재생됨 */ }
    $('bandScanLab').textContent = RHT('리더 화면의 QR을 네모 안에 비추세요');
    let det = null, jsqr = null;
    try { if ('BarcodeDetector' in window) det = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { det = null; }
    if (!det) { try { jsqr = await loadJsQR(); } catch (e) { fail(RHT('QR 읽기 도구를 불러오지 못했어요 · 번호로 참가해 주세요')); return; } }
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    let warned = false;
    const tick = async function () {
      if (!bj.stream || bj.view !== 'scan') return;
      let text = '';
      try {
        if (v.readyState >= 2 && v.videoWidth) {
          if (det) { const r = await det.detect(v); if (r && r[0]) text = r[0].rawValue; }
          else {
            const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
            cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k);
            cx.drawImage(v, 0, 0, cv.width, cv.height);
            const img = cx.getImageData(0, 0, cv.width, cv.height);
            const r = jsqr(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (r) text = r.data;
          }
        }
      } catch (e) { /* 다음 장면에서 다시 */ }
      if (text) {
        const code = codeFromText(text);
        if (code) { stopScan(); bjHaptic('MEDIUM'); joinCode(code, 'scan'); return; }
        if (!warned) { warned = true; toast(RHT('리듬 하우스 합주 QR이 아니에요')); }
      }
      bj.scanT = setTimeout(tick, 160);
    };
    tick();
  }

  /* 리더: 같은 Wi-Fi 목록에 올리기 · 초대 보내기 */
  function announceRoom() {
    const sy = band.sync;
    if (!sy || bandRole() !== 'leader') return;
    bj.lobbyState = '';
    sy.announce(S.bandName).then(function (ok) { bj.lobbyState = ok ? 'on' : 'off'; renderBand(); }, function () { bj.lobbyState = 'off'; renderBand(); });
  }
  function copyText(text, okMsg) {
    const fallback = function () { toast(text); };
    try { navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback); } catch (e) { fallback(); }
  }
  async function shareInvite() {
    const code = band.sync && band.sync.code; if (!code) return;
    const url = joinUrl(code);
    const text = RHT('리듬 하우스 메트로놈 합주에 초대해요 · 방 번호 ') + code;
    const cancelled = function (e) { return e && (e.name === 'AbortError' || /cancel/i.test(String(e.message || e))); };
    if (NATIVE && PLUG.Share) {
      try { await PLUG.Share.share({ title: RHT('합주 초대'), text: text, url: url, dialogTitle: RHT('합주 초대 보내기') }); return; } catch (e) { if (cancelled(e)) return; }
    } else if (navigator.share) {
      try { await navigator.share({ title: RHT('합주 초대'), text: text, url: url }); return; } catch (e) { if (cancelled(e)) return; }
    }
    copyText(text + '\n' + url, RHT('초대 글을 복사했어요 · 카톡에 붙여 넣으세요'));
  }

  function buildBand() {
    $('btnBand').addEventListener('click', function () { bandSync(); bj.view = 'home'; showSheet('sheetBand'); renderBand(); });
    // 이름
    const openName = function () { $('bandMe').hidden = true; $('bandMeForm').hidden = false; $('bandName').value = DEFAULT_NAME.test(S.bandName) ? '' : S.bandName; $('bandName').focus(); };
    const saveName = function () {
      const v = ($('bandName').value || '').trim().slice(0, 12);
      if (v) { S.bandName = v; save(); }
      $('bandMe').hidden = false; $('bandMeForm').hidden = true;
      renderBandHome();
    };
    $('bandMeEdit').addEventListener('click', openName);
    $('bandMeOk').addEventListener('click', saveName);
    $('bandName').addEventListener('keydown', function (e) { if (e.key === 'Enter') saveName(); });
    // 방 목록 · 원탭
    $('bandRooms').addEventListener('click', function (e) {
      const b = e.target.closest && e.target.closest('[data-join]');
      if (b) joinCode(b.getAttribute('data-join'), 'card');
    });
    // 키패드
    $('bandPadOpen').addEventListener('click', function () { setBandView('pad'); });
    $('bandPadBack').addEventListener('click', function () { setBandView('home'); });
    $('bandKeys').addEventListener('click', function (e) {
      const b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.id === 'bandPadQr') { startScan(); return; }
      if (b.id === 'bandPadDel') { padKey('del'); return; }
      const k = b.getAttribute('data-k'); if (k) { bjHaptic('LIGHT'); padKey(k); }
    });
    document.addEventListener('keydown', function (e) {
      if (bj.view !== 'pad' || $('sheetBand').hidden || inBand()) return;
      if (/^[0-9]$/.test(e.key)) { padKey(e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { padKey('del'); e.preventDefault(); }
    });
    // QR
    $('bandScanOpen').addEventListener('click', startScan);
    $('bandScanBack').addEventListener('click', function () { setBandView('home'); });
    // 리더
    $('bandCreate').addEventListener('click', async function () {
      const btn = this;
      btn.disabled = true;
      try {
        if (engine.playing) { engine.stop(); renderPlay(); }
        await ensureAudio();
        const want = S.bandFixed && /^[0-9]{4}$/.test(S.bandFixedCode || '') ? S.bandFixedCode : '';
        const code = await bandSync().create(S.bandName, { want: want, title: S.bandName });
        band.sync.publish({ running: false, settings: bandSettings(), segs: [], program: null });
        if (S.bandFixed && /^[0-9]{4}$/.test(code)) {
          if (want && code !== want) toast(want + RHT('번은 다른 방이 쓰고 있어서 ') + code + RHT('번으로 열었어요'));
          else toast(code + RHT('번 방을 열었어요 · 지난번과 같은 번호예요'));
          S.bandFixedCode = code; save();
        } else toast(code + RHT('번 방을 열었어요 · 번호나 QR로 참가해요'));
      } catch (e) {
        console.error(e);
        toast(RHT('방을 만들 수 없어요 · 인터넷 연결과 Firebase 설정을 확인해 주세요'));
      }
      btn.disabled = false;
      renderBand();
    });
    $('bandShare').addEventListener('click', shareInvite);
    $('bandCopy').addEventListener('click', function () { copyText(joinUrl(band.sync.code), RHT('참가 링크를 복사했어요')); });
    $('bandFixed').addEventListener('change', function (e) {
      S.bandFixed = e.target.checked;
      if (S.bandFixed && band.sync && band.sync.code) { S.bandFixedCode = band.sync.code; toast(RHT('다음에도 ') + band.sync.code + RHT('번으로 열어요')); }
      save();
    });
    $('bandFollow').addEventListener('change', function (e) {
      band.follow = e.target.checked;
      if (band.follow) { if (band.sync.state && band.sync.state.running) startBandEngine(); }
      else if (engine.playing) { engine.stop(); releaseWake(); renderPlay(); }
    });
    $('bandLat').addEventListener('input', function (e) {
      S.bandLat = Number(e.target.value);
      $('bandLatVal').textContent = (S.bandLat > 0 ? '+' : '') + S.bandLat + 'ms';
      save();
    });
    $('bandLeave').addEventListener('click', async function () {
      const wasLeader = bandRole() === 'leader';
      if (engine.playing && engine.follow) { engine.stop(); releaseWake(); }
      bj.lobbyState = '';
      await band.sync.leave();
      toast(wasLeader ? RHT('합주를 나왔어요') : RHT('합주에서 나왔어요'));
      bj.view = 'home';
      renderPlay();
      renderBand();
    });
    // 따라가는 기기: 템포 · 박자 조작은 리더가 해요
    const lockIds = ['dial', 'bpmBtn', 'sNumBtn', 'minus', 'plus', 'pMinus', 'pPlus', 'tap', 'chipMeter', 'chipSub', 'beats'];
    ['pointerdown', 'click', 'keydown', 'wheel'].forEach(function (evName) {
      document.addEventListener(evName, function (e) {
        if (bandRole() !== 'member') return;
        if (evName === 'keydown' && !(e.target && e.target.closest && e.target.closest('#dial'))) return;
        const t = e.target && e.target.closest && e.target.closest(lockIds.map(function (x) { return '#' + x; }).join(','));
        if (!t) return;
        e.preventDefault();
        e.stopPropagation();
        if (evName === 'click' || evName === 'keydown') toast(RHT('합주 중에는 리더가 템포 · 박자를 정해요'));
      }, true);
    });
    // 초대 링크 · QR로 들어온 경우: #join=번호 → 그 방이 큰 카드로 떠서 "바로 들어가기" 한 번
    // (누르는 순간 소리를 깨워야 아이폰에서 바로 울려서, 저절로 들어가지는 않음)
    const checkJoin = function () {
      const m = /^#join=([A-Za-z0-9]{4}|[A-Za-z0-9]{6})$/.exec(location.hash || '');
      if (!m) return;
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 무시 */ }
      setTimeout(function () {
        bandSync();
        if (bandRole()) { toast(RHT('이미 합주 중이에요')); return; }
        stopBandWatch();
        bj.invite = window.RHSync.normCode(m[1]);
        bj.view = 'home';
        showSheet('sheetBand');
        renderBand();
        toast(RHT('"바로 들어가기"를 누르면 합주에 들어가요'));
      }, 300);
    };
    checkJoin();
    window.addEventListener('hashchange', checkJoin);
    // v1.12: 앱이 초대 링크(유니버설 링크 · rhythmhouse://)로 열리면 네이티브가 이 함수를 불러 줌
    window.RH_join = function (code) {
      code = String(code || '').replace(/[^A-Za-z0-9]/g, '');
      if (!/^([A-Za-z0-9]{4}|[A-Za-z0-9]{6})$/.test(code)) return false;
      location.hash = '#join=' + code;
      checkJoin();
      return true;
    };
    // v1.9.0 템포 링크: #bpm=120&meter=6/8&sub=triplet → 그 설정으로 열림 (교재 QR · 숙제 링크용)
    const checkPreset = function () {
      const h = (location.hash || '').replace(/^#/, '');
      if (!/(^|&)bpm=\d/.test(h)) return;
      const q = {};
      h.split('&').forEach(function (kv) { const i = kv.indexOf('='); if (i > 0) q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); });
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 무시 */ }
      if (bandRole()) return;
      const mm = /^(\d{1,2})\/(4|8)$/.exec(q.meter || '');
      if (mm) setMeter(Number(mm[1]), Number(mm[2]));
      if (q.sub && SLOTS[q.sub]) { S.subdiv = q.sub; engine.set({ subdiv: S.subdiv, pattern: S.subdiv === 'none' ? null : pattern() }); }
      const b = Number(q.bpm);
      if (b) setBpm(b);
      renderAll();
      save();
      toast(RHT('링크의 설정으로 열었어요 · ') + S.bpm + ' BPM · ' + S.beats + '/' + S.unit);
    };
    checkPreset();
    window.addEventListener('hashchange', checkPreset);
    window.addEventListener('hashchange', checkJoin);
  }

  /* ---------- v2.0 보면대 모드: 박 번호를 화면 가득 (패드 · 무대 · 레슨) ---------- */
  let standOpen = false, standT = 0, standNow = -1;
  function standBuild() {
    const box = $('standTiles');
    const n = Math.max(1, S.beats);
    box.innerHTML = '';
    // 가로: 한 줄(4박까지) · 두 줄 · 세 줄 / 세로: 두 칸씩(4박까지) · 세 칸씩
    const tall = window.innerHeight > window.innerWidth * 1.1;
    const cols = tall ? (n <= 4 ? Math.min(n, 2) : 3) : (n <= 4 ? n : n <= 8 ? Math.ceil(n / 2) : Math.ceil(n / 3));
    box.style.setProperty('--cols', String(cols));
    box.style.setProperty('--rows', String(Math.ceil(n / cols)));
    for (let i = 0; i < n; i++) {
      const t = document.createElement('div');
      t.className = 'sd-tile' + ((S.accents[i] || 0) === 0 ? ' off' : '');
      t.textContent = String(i + 1);
      box.appendChild(t);
    }
    standNow = -1;
  }
  function standSync() {
    $('standBpm').textContent = String(S.bpm);
    $('standMeta').innerHTML = 'BPM<br>' + S.beats + '/' + S.unit;
    $('standPlay').textContent = engine.playing ? RHT('정지') : RHT('시작');
    $('standPlay').classList.toggle('on', engine.playing);
    if ($('standTiles').children.length !== Math.max(1, S.beats)) standBuild();
    if (!engine.playing && standNow >= 0) { const o = $('standTiles').children[standNow]; if (o) o.classList.remove('now'); standNow = -1; }
  }
  function standBeat(p) {
    const tiles = $('standTiles').children;
    if (standNow >= 0 && tiles[standNow]) tiles[standNow].classList.remove('now');
    const t = tiles[p];
    if (t) { t.classList.add('now'); standNow = p; }
  }
  function openStand() {
    closeSheet(true);
    standBuild(); standSync();
    $('stand').hidden = false;
    standOpen = true;
    document.documentElement.classList.add('stand-on');
    clearInterval(standT); standT = setInterval(standSync, 250);
    requestWake();
    $('standClose').focus({ preventScroll: true });
  }
  function closeStand() {
    $('stand').hidden = true;
    standOpen = false;
    document.documentElement.classList.remove('stand-on');
    clearInterval(standT);
    if (!engine.playing) releaseWake();
  }
  window.addEventListener('resize', function () { if (standOpen) { standBuild(); } });
  $('btnStand').addEventListener('click', openStand);
  $('openStand').addEventListener('click', openStand);
  $('standClose').addEventListener('click', closeStand);
  $('standPlay').addEventListener('click', function () { $('play').click(); setTimeout(standSync, 60); });
  hold($('standMinus'), -1);
  hold($('standPlus'), 1);
  document.addEventListener('keydown', function (e) { if (standOpen && e.key === 'Escape') closeStand(); });

  /* ---------- v2.0 프로 구매 화면 ---------- */
  let proPrice = '';
  function showPaywall(reason) {
    const why = { theme: RHT('이 색 테마는 프로에서 쓸 수 있어요'), view: RHT('이 박 보기는 프로에서 쓸 수 있어요'), stats: RHT('30일보다 오래된 기록은 프로에서 볼 수 있어요. 기록은 지우지 않고 계속 쌓여 있어요.'), rooms: RHT('합주 방 저장은 프로에서 쓸 수 있어요'), sets: RHT('세트리스트는 3개까지 무료예요. 더 만들려면 프로가 필요해요.') }[reason] || '';
    $('proWhy').textContent = why;
    $('proWhy').hidden = !why;
    showSheet('sheetPro');
    loadProProduct();
  }
  async function loadProProduct() {
    if (!STORE || proPrice) return;
    try {
      const r = await STORE.getProduct({ id: PRO_ID });
      if (r && r.price) { proPrice = r.price; $('proPrice').textContent = r.price; }
    } catch (e) { /* 가격은 기본 표시 그대로 */ }
  }
  async function buyPro() {
    if (!STORE) { toast(RHT('앱에서 구입할 수 있어요')); return; }
    const btn = $('proBuy');
    btn.disabled = true;
    try {
      const r = await STORE.purchase({ id: PRO_ID });
      if (r && r.owned) { setProOwned(true); closeSheet(); toast(RHT('프로가 열렸어요. 고마워요!')); }
      else if (r && r.pending) toast(RHT('구입 승인을 기다리고 있어요'));
    } catch (e) { toast(RHT('구입하지 못했어요. 잠시 뒤 다시 해 주세요')); }
    btn.disabled = false;
  }
  async function restorePro(quiet) {
    if (!STORE) return;
    try {
      const r = await STORE.restore({ sync: !quiet });
      const owned = !!(r && r.owned && r.owned.indexOf(PRO_ID) >= 0);
      setProOwned(owned);
      if (!quiet) toast(owned ? RHT('프로를 다시 열었어요') : RHT('이 Apple 계정에는 구입 기록이 없어요'));
      if (owned && !quiet) closeSheet();
    } catch (e) { if (!quiet) toast(RHT('구입 내역을 불러오지 못했어요')); }
  }
  $('proBuy').addEventListener('click', buyPro);
  $('proRestore').addEventListener('click', function () { restorePro(false); });
  document.querySelectorAll('[data-open-pro]').forEach(function (b) { b.addEventListener('click', function () { showPaywall(''); }); });
  if (STORE) setTimeout(function () { restorePro(true); }, 1500); // 다른 기기 · 가족 공유 · 환불 반영

  /* ---------- 시트 열고 닫기 ---------- */
  let openSheet = null, lastFocus = null;
  function showSheet(id) {
    closeSheet(true);
    lastFocus = document.activeElement;
    if (id === 'sheetMeter') renderMeterSheet();
    if (id === 'sheetSound') renderSoundSheet();
    if (id === 'sheetScreen') renderScreenSheet();
    if (id === 'sheetPractice') renderPracticeSheet();
    if (id === 'sheetBpm') $('bpmInput').value = S.bpm;
    const el = $(id);
    el.hidden = false;
    $('backdrop').hidden = false;
    openSheet = el;
    requestAnimationFrame(function () { el.classList.add('open'); });
    const f = id === 'sheetBpm' ? $('bpmInput') : el.querySelector('[data-close]');
    if (f) f.focus({ preventScroll: true });
    if (id === 'sheetBpm') $('bpmInput').select();
  }
  function closeSheet(silent) {
    if (!openSheet) return;
    if (openSheet.id === 'sheetBand') { stopScan(); stopBandWatch(); bj.view = 'home'; }
    openSheet.classList.remove('open');
    openSheet.hidden = true;
    $('backdrop').hidden = true;
    openSheet = null;
    if (!silent && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { closeSheet(); }); });
  $('backdrop').addEventListener('click', function () { closeSheet(); });

  $('chipMeter').addEventListener('click', function () { showSheet('sheetMeter'); });
  $('chipSub').addEventListener('click', function () {
    showSheet('sheetMeter');
    const sub = $('subGrid');
    if (sub && sub.scrollIntoView) sub.scrollIntoView({ block: 'center' });
  });
  $('chipSound').addEventListener('click', function () { showSheet('sheetSound'); });
  $('btnSound').addEventListener('click', function () { showSheet('sheetSound'); });
  $('btnPractice').addEventListener('click', function () { showSheet('sheetPractice'); });
  $('tabSettings').addEventListener('click', function () { showSheet('sheetScreen'); });
  // v1.6.2: 숫자를 위아래 · 좌우로 밀면 1씩 섬세하게 (위 · 오른쪽 = 빠르게). 그냥 누르면 직접 입력
  const SCRUB_PX = 7;
  let scrubClick = false;
  function makeScrub(btn, host) {
    let scrub = null;
    const tick = function () { try { if (PLUG.Haptics && PLUG.Haptics.selectionChanged) PLUG.Haptics.selectionChanged(); } catch (e) { /* 무시 */ } };
    btn.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      scrub = { x: e.clientX, y: e.clientY, on: false };
    });
    btn.addEventListener('pointermove', function (e) {
      if (!scrub) return;
      if (!scrub.on) {
        const dx = e.clientX - scrub.x, dy = e.clientY - scrub.y;
        if (dx * dx + dy * dy < 64) return; // 8px 넘게 움직여야 "밀기"
        scrub.on = true; scrub.x0 = e.clientX; scrub.y0 = e.clientY; scrub.base = S.bpm;
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
        host.classList.add('scrub');
        try { if (PLUG.Haptics && PLUG.Haptics.selectionStart) PLUG.Haptics.selectionStart(); } catch (err) { /* 무시 */ }
      }
      e.preventDefault();
      const raw = scrub.base + Math.round(((e.clientX - scrub.x0) - (e.clientY - scrub.y0)) / SCRUB_PX);
      if (raw < MIN || raw > MAX) {
        // 끝에서 멈추고, 지금 손가락 자리를 새 기준으로 → 반대로 밀면 바로 움직임
        const edge = raw < MIN ? MIN : MAX;
        scrub.base = edge; scrub.x0 = e.clientX; scrub.y0 = e.clientY;
        if (S.bpm !== edge) setBpm(edge);
        hitLimit();
        return;
      }
      if (raw !== S.bpm) { setBpm(raw); tick(); }
    });
    const end = function () {
      if (scrub && scrub.on) {
        scrubClick = true; // 밀기가 끝난 직후 따라오는 click은 무시
        setTimeout(function () { scrubClick = false; }, 400);
        host.classList.remove('scrub');
        try { if (PLUG.Haptics && PLUG.Haptics.selectionEnd) PLUG.Haptics.selectionEnd(); } catch (err) { /* 무시 */ }
      }
      scrub = null;
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { btn.addEventListener(ev, end); });
  }
  makeScrub($('bpmBtn'), $('dial'));
  makeScrub($('sNumBtn'), $('sring'));
  ['bpmBtn', 'sNumBtn'].forEach(function (id) {
    $(id).addEventListener('click', function (e) {
      if (scrubClick) { scrubClick = false; e.preventDefault(); return; }
      showSheet('sheetBpm');
    });
  });
  document.querySelectorAll('.tab.soon').forEach(function (b) {
    b.addEventListener('click', function () { toast(b.dataset.soon); });
  });

  /* ---------- 화면 바꾸기: 메트로놈 · 곡 목록 · 곡 편집 ---------- */
  let view = 'home';
  const VIEWS = { home: 'viewHome', songs: 'viewSongs', editor: 'viewEditor', log: 'viewLog' };
  function setView(name) {
    view = name;
    Object.keys(VIEWS).forEach(function (k) {
      const el = $(VIEWS[k]);
      if (el) el.hidden = k !== name;
    });
    document.querySelectorAll('.tab[data-view]').forEach(function (t) {
      const on = t.dataset.view === name || (name === 'editor' && t.dataset.view === 'songs');
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    document.documentElement.classList.toggle('land-other', name !== 'home');
    applyTheme();
    if (name === 'home') { renderAll(); renderSongCard(); scheduleFit(); }
    if (name === 'log') renderLog();
    if (window.RH && window.RH.padSync) window.RH.padSync();
  }
  document.querySelectorAll('.tab[data-view]').forEach(function (t) {
    t.addEventListener('click', function () {
      if (t.dataset.view === 'songs' && window.RH.openSongs) window.RH.openSongs();
      else setView(t.dataset.view);
    });
  });

  /* ---------- 알림 ---------- */
  let toastTimer = null;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ---------- 재생 ---------- */
  let wakeLock = null;
  async function requestWake() {
    if (!S.wake) return;
    if (PLUG.KeepAwake) { try { await PLUG.KeepAwake.keepAwake(); wakeLock = 'native'; } catch (e) { /* 무시 */ } return; }
    if (!('wakeLock' in navigator)) return;
    try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { wakeLock = null; }
  }
  function releaseWake() {
    if (PLUG.KeepAwake) { try { PLUG.KeepAwake.allowSleep(); } catch (e) { /* 무시 */ } wakeLock = null; return; }
    try { if (wakeLock) wakeLock.release(); } catch (e) { /* 무시 */ }
    wakeLock = null;
  }
  document.addEventListener('visibilitychange', function () {
    // v1.9.0: 화면이 가려진 동안에는 박을 더 멀리 미리 예약 (타이머가 드문드문 깨어나도 박이 빠지지 않게)
    engine.setBackground(document.visibilityState !== 'visible');
    if (document.visibilityState === 'visible' && engine.playing) requestWake();
    // 다시 화면으로 돌아오면 멈춰 있던 소리를 깨움 (합주 시계 기준은 ctxDiff가 다시 맞춤)
    if (document.visibilityState === 'visible' && engine.ctx && engine.ctx.state !== 'running') engine.init().catch(function () {});
  });

  async function ensureAudio() {
    try {
      await engine.init();
      return true;
    } catch (e) {
      toast(RHT('이 브라우저에서는 소리를 낼 수 없어요'));
      return false;
    }
  }

  async function togglePlay() {
    if (!(await ensureAudio())) return;
    if (inBand()) {
      if (bandRole() === 'leader') { if (engine.playing) bandStop(); else bandStart(); return; }
      // 따라가는 기기: 내 소리만 켜고 끄기
      band.follow = !(engine.playing && engine.follow);
      if (!band.follow) { engine.stop(); releaseWake(); renderPlay(); toast(RHT('내 기기 소리를 껐어요 · 합주는 계속돼요')); }
      else if (band.sync.state && band.sync.state.running) startBandEngine();
      else toast(RHT('리더가 시작하면 같이 울려요'));
      return;
    }
    if (engine.playing) {
      engine.stop();
      releaseWake();
    } else {
      pushEngine();
      engine.start();
      timerDone = false;
      coach.taps = []; coach.calib = null;
      requestWake();
      loop();
    }
    renderPlay();
  }
  let timerDone = false;
  function checkTimer() {
    if (!S.timer || timerDone || engine.program || engine.follow || !engine.playing) return;
    if (engine.ctx.currentTime - engine.startedAt >= S.timer * 60) {
      timerDone = true;
      engine.finishBar(function () {
        releaseWake();
        renderPlay();
        toast(RHT('연습 ') + S.timer + RHT('분이 끝났어요. 수고했어요!'));
      });
    }
  }
  $('play').addEventListener('click', togglePlay);

  // 곡 지도 재생 (songs.js에서 부름)
  async function playProgram(bars, onEnd) {
    if (!(await ensureAudio())) return false;
    if (bandRole() === 'leader') return bandStartProgram(bars, onEnd);
    if (bandRole() === 'member') { toast(RHT('합주 중에는 리더의 곡 지도를 따라가요')); return false; }
    pushEngine();
    engine.startProgram(bars, function () {
      releaseWake();
      renderPlay();
      if (onEnd) onEnd();
    });
    requestWake();
    loop();
    renderPlay();
    return true;
  }
  function stopAll() {
    if (bandRole() === 'leader') { bandStop(); return; }
    if (engine.playing) engine.stop();
    releaseWake();
    renderPlay();
  }

  function renderPlay() {
    const p = engine.playing;
    if (p && !pracWasPlaying) pracStart = S.bpm;
    pracWasPlaying = p;
    if (p && logLast == null) logStart();
    if (!p && logLast != null) logStop();
    renderTempo();
    $('play').classList.toggle('playing', p);
    landPlaying(p);
    $('play').setAttribute('aria-label', p ? RHT('멈춤') : RHT('재생'));
    if (!p) clearBeat();
    if (window.RH && window.RH.onPlayState) window.RH.onPlayState(p, !!engine.program);
  }

  /* ---------- 박 표시 (소리를 따라감) ---------- */
  let raf = 0, nowEl = null, lastInfo = 0, subEl = null;
  // 홈 박 점 아래 작은 표식: 지금 울리는 분할 자리
  const SUBPOS = { none: [0], eighth: [0, 1 / 2], triplet: [0, 1 / 3, 2 / 3], sixteenth: [0, 1 / 4, 2 / 4, 3 / 4], quintuplet: [0, 0.2, 0.4, 0.6, 0.8], sextuplet: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6] };
  function drawSubMark(now) {
    if (S.subdiv === 'none' || !pend || pend.p < 0 || engine.program) { if (subEl) { subEl.classList.remove('on'); subEl = null; } return; }
    const ph = (now - pend.t) / pend.d;
    const pos = SUBPOS[S.subdiv];
    let k = 0;
    for (let i = 0; i < pos.length; i++) if (ph >= pos[i] - 0.001) k = i;
    const b = $('beats').children[pend.p];
    const m = b ? b.querySelectorAll('.subs i')[k] : null;
    if (m !== subEl) {
      if (subEl) subEl.classList.remove('on');
      if (m) m.classList.add('on');
      subEl = m;
    }
  }
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function loop() {
    cancelAnimationFrame(raf);
    pend = null;
    const rod = $('pendRod');
    rod.classList.remove('resting');
    const step = function () {
      if (!engine.playing) { clearBeat(); return; }
      const ctx = engine.ctx;
      const lat = (ctx.outputLatency || ctx.baseLatency || 0) + S.offset / 1000;
      const ev = engine.takeDue(ctx.currentTime - lat);
      if (ev) showBeat(ev);
      if (S.viewMode === 'pendulum') drawPendulum(ctx.currentTime - lat);
      else if (S.viewMode === 'score') { prepPend(); drawScore(ctx.currentTime - lat); }
      else if (isViz()) { prepPend(); drawViz(ctx.currentTime - lat); }
      drawSubMark(ctx.currentTime - lat);
      if (ctx.currentTime - lastInfo > 0.25) {
        lastInfo = ctx.currentTime;
        checkTimer();
        if (S.practice.on || S.timer) renderTempo();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function showBeat(ev) {
    pendBeat(ev);
    // v1.9.0 무음 마디: 소리가 쉬는 마디는 화면을 흐리게, 마디가 바뀔 때 안내 줄을 고침
    if (S.gap.on && ev.gapPos != null && ev.gapPos >= 0 && !ev.follow) {
      if (!gapNow || gapNow.pos !== ev.gapPos || gapNow.muted !== !!ev.muted) {
        gapNow = { pos: ev.gapPos, muted: !!ev.muted };
        document.body.classList.toggle('gap-muted', !!ev.muted);
        renderTempo();
      }
    } else if (gapNow) { gapNow = null; document.body.classList.remove('gap-muted'); }
    // 연습 모드로 빠르기가 올라가면 화면 숫자도 따라감 (엔진에는 다시 보내지 않음)
    if (ev.barIndex == null && !ev.prog && !(ev.follow && bandRole() === 'leader') && ev.bpm && Math.round(ev.bpm) !== S.bpm) {
      const up = ev.bpm > S.bpm;
      S.bpm = Math.round(ev.bpm);
      renderTempo();
      save();
      if (up) {
        toast(S.practice.on && S.bpm >= S.practice.target ? RHT('목표 ') + S.bpm + RHT(' BPM에 닿았어요!') : RHT('빠르기 ▲ ') + S.bpm + ' BPM');
        const d = $('dial');
        d.classList.remove('bump'); void d.offsetWidth; d.classList.add('bump');
        const fb = $('pfBpm');
        fb.classList.remove('bump'); void fb.offsetWidth; fb.classList.add('bump');
        const sr = $('sring');
        sr.classList.remove('bump'); void sr.offsetWidth; sr.classList.add('bump');
      }
    }
    if (ev.barIndex != null) {
      if (standOpen && ev.pulse != null) standBeat(ev.pulse);
      if (window.RH.onProgramBeat) window.RH.onProgramBeat(ev);
      flashAndVibrate(ev);
      return;
    }
    if (standOpen) standBeat(ev.pulse);
    const el = $('beats').children[ev.pulse];
    if (nowEl && nowEl !== el) nowEl.classList.remove('now');
    if (el) { el.classList.add('now'); nowEl = el; }
    if (uiSimple()) sringBeat(ev);
    if (window.RH.onBeat) window.RH.onBeat(ev);
    flashAndVibrate(ev);
  }
  function flashAndVibrate(ev) {
    const doFlash = ev.level > 0 && (S.flash === 'all' || (S.flash === 'first' && ev.pulse === 0));
    if (doFlash) {
      const f = $('flash');
      const peak = ev.pulse === 0 ? (reduceMotion ? 0.18 : 0.32) : 0.14;
      if (f.animate) f.animate([{ opacity: peak }, { opacity: 0 }], { duration: 140, easing: 'ease-out' });
    }
    if (S.vibrate && ev.level > 0) {
      if (PLUG.Haptics) { try { PLUG.Haptics.impact({ style: ev.pulse === 0 ? 'HEAVY' : 'LIGHT' }); } catch (e) { /* 무시 */ } }
      else if (navigator.vibrate) { try { navigator.vibrate(ev.pulse === 0 ? 35 : 15); } catch (e) { /* 무시 */ } }
    }
  }
  /* ---------- 진자: 박마다 왼쪽 끝 · 오른쪽 끝에 닿음 ---------- */
  const SWING = 42; // 도
  let pend = null;
  function prepPend() {
    if (!pend && engine.events.length) {
      // 첫 박 전: 반대쪽 끝에서 출발
      const e0 = engine.events[0];
      pend = { t: e0.time - e0.dur, d: e0.dur, n: e0.n - 1, p: -1 };
    }
  }
  function drawPendulum(now) {
    prepPend();
    if (!pend) return;
    let ph = (now - pend.t) / pend.d;
    if (ph < 0) ph = 0;
    if (ph > 1) ph = 1;
    const sign = pend.n % 2 === 0 ? 1 : -1;
    const a = SWING * sign * Math.cos(Math.PI * ph);
    $('pendRod').style.transform = 'rotate(' + a.toFixed(2) + 'deg)';
  }
  function pendBeat(ev) {
    const pbar = !ev.follow && ev.barIndex != null && engine.program ? engine.program[ev.barIndex] : null;
    pend = { t: ev.time, d: ev.dur, n: ev.n, p: ev.pulse,
      beats: ev.beats || (pbar ? pbar.beats : S.beats), levels: ev.levels || (pbar ? pbar.accents : S.accents) };
    if (scoreObj && ev.barIndex == null) {
      if (scoreCur) scoreCur.classList.remove('cur');
      const nn = scoreObj.notes[ev.pulse];
      scoreCur = nn ? nn.el : null;
      if (scoreCur) scoreCur.classList.add('cur');
    }
    const bob = $('pendBob');
    bob.classList.remove('hit', 'strong');
    bob.classList.add('hit');
    if (ev.pulse === 0) bob.classList.add('strong');
    clearTimeout(pendBeat.t);
    pendBeat.t = setTimeout(function () { bob.classList.remove('hit', 'strong'); }, 110);
  }
  function restPendulum() {
    pend = null;
    if (isViz()) setTimeout(function () { drawViz(); }, 0);
    const rod = $('pendRod');
    rod.classList.add('resting');
    rod.style.transform = 'rotate(0deg)';
    if (scoreObj) {
      if (scoreCur) scoreCur.classList.remove('cur');
      scoreCur = null;
      const x = scoreObj.X(0, 0);
      scoreObj.cursor.setAttribute('x1', x);
      scoreObj.cursor.setAttribute('x2', x);
      scoreObj.cursor.classList.add('idle');
    }
  }

  /* ---------- 박 보기 목록: 기본 3 + 프로 6 ---------- */
  const VIEW_LIST = [
    ['pendulum', RHT('진자'), RHT('박마다 좌우로'), false],
    ['score', RHT('악보'), RHT('종이 위 한 마디'), false],
    ['dots', RHT('점만'), RHT('가장 단순하게'), false]
  ].concat(window.RHViz.MODES);
  const VIZ_MODES = window.RHViz.MODES.map(function (m) { return m[0]; });
  const VIEW_ICON = {
    pendulum: '<path d="M12 21 L12 5"/><path d="M12 21 L17 7" opacity=".35"/><circle cx="12" cy="8" r="2.6"/><path d="M5 9 A9 9 0 0 1 19 9"/>',
    score: '<path d="M3 8 H21 M3 12 H21 M3 16 H21"/><circle cx="8" cy="16" r="1.8" fill="currentColor"/><path d="M9.6 16 V6"/><circle cx="15" cy="12" r="1.8" fill="currentColor"/><path d="M16.6 12 V4"/>',
    dots: '<circle cx="5" cy="12" r="2.4" fill="currentColor"/><circle cx="10" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="20" cy="12" r="2"/>',
    highway: '<path d="M3 12 H21"/><path d="M6 6 V18" stroke-width="2.4"/><circle cx="11" cy="12" r="2.2" fill="currentColor"/><circle cx="15.5" cy="12" r="1.2"/><circle cx="20" cy="12" r="2.2"/>',
    orbit: '<circle cx="12" cy="12" r="8"/><path d="M12 4 A8 8 0 0 1 19.4 15" stroke-width="2.6"/><circle cx="19.4" cy="15" r="1.8" fill="currentColor"/>',
    bounce: '<path d="M3 20 H21"/><path d="M5 20 Q9 4 13 20" stroke-dasharray="2 2"/><circle cx="17" cy="9" r="2.6" fill="currentColor"/>',
    ring: '<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r="8.5" stroke-dasharray="3 2"/>',
    conduct: '<path d="M12 19 Q6 10 4 15 Q12 14 20 15 Q19 9 15 9 Q12 0 12 19"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/>',
    coach: '<path d="M3 15 H21"/><path d="M12 8 V20" stroke-width="2.2"/><circle cx="9" cy="15" r="1.6" fill="currentColor"/><circle cx="16" cy="15" r="2.2" fill="currentColor"/><path d="M4 9 L7 9 M17 9 L20 9"/>'
  };
  let vizObj = null;
  window.__rhVizRefresh = function () { if (vizObj) { vizObj.colors(); if (!engine.playing) drawViz(); } };
  const coach = { taps: [], mic: false, msg: '', calib: null };
  if (!S.coachOff) S.coachOff = { tap: 0, mic: 0 };

  /* ---------- 악보 보기: 종이 위 한 마디, 연필 커서가 소리에 맞춰 지나감 ---------- */
  let scoreObj = null, scoreCur = null;
  function renderScore() {
    const box = $('score');
    box.innerHTML = '';
    scoreObj = window.RHNotation.score({ beats: S.beats, unit: S.unit, subdiv: S.subdiv, accents: S.accents, grouping: S.grouping });
    box.appendChild(scoreObj.svg);
    scoreCur = null;
  }
  function drawScore(now) {
    if (!scoreObj || !pend) return;
    let ph = (now - pend.t) / pend.d;
    if (ph < 0) ph = 0;
    if (ph > 1) ph = 1;
    const p = pend.p < 0 ? 0 : pend.p;
    if (pend.p < 0) ph = 0;
    if (p >= S.beats) return;
    const x = scoreObj.X(p, ph).toFixed(1);
    scoreObj.cursor.classList.remove('idle');
    scoreObj.cursor.setAttribute('x1', x);
    scoreObj.cursor.setAttribute('x2', x);
  }
  function isViz() { return VIZ_MODES.indexOf(S.viewMode) >= 0; }
  // v1.6.2: 박 보기(진자 · 악보 · 박 흐름 화면)를 탭하면 다음 모양으로. 점만 · 타이밍 코치는 설정에서만
  const TAP_CYCLE = VIEW_LIST.map(function (v) { return v[0]; }).filter(function (id) { return id !== 'dots' && id !== 'coach'; });
  function cycleView() {
    if (S.viewMode === 'coach') return;
    const i = TAP_CYCLE.indexOf(S.viewMode);
    const nx = TAP_CYCLE[(i + 1) % TAP_CYCLE.length];
    S.viewMode = nx;
    renderScreenSheet();
    renderViewMode();
    save();
    const m = VIEW_LIST.find(function (v) { return v[0] === nx; });
    const el = nx === 'pendulum' ? $('pendulum') : nx === 'score' ? $('score') : $('viz');
    el.classList.remove('vw-in'); void el.offsetWidth; el.classList.add('vw-in');
    toast(RHT('박 보기: ') + m[1] + ' · ' + m[2]);
  }
  ['pendulum', 'score', 'viz'].forEach(function (id) {
    $(id).addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#vizHit, #vizTools, button, a')) return;
      cycleView();
    });
  });
  function renderViewMode() {
    if (!VIEW_LIST.some(function (v) { return v[0] === S.viewMode; })) S.viewMode = 'pendulum';
    $('pendulum').hidden = S.viewMode !== 'pendulum';
    $('score').hidden = S.viewMode !== 'score';
    if (S.viewMode === 'score') renderScore(); else scoreObj = null;
    const vz = isViz();
    $('viz').hidden = !vz;
    $('viz').classList.toggle('coach', S.viewMode === 'coach');
    $('vizHit').hidden = S.viewMode !== 'coach';
    $('vizTools').hidden = S.viewMode !== 'coach';
    if (S.viewMode !== 'coach' && coach.mic) micOff();
    renderPrac();
    scheduleFit();
    if (vz) {
      if (!vizObj) vizObj = window.RHViz.create($('vizCanvas'));
      const m = VIEW_LIST.find(function (v) { return v[0] === S.viewMode; });
      $('vizCanvas').setAttribute('aria-label', m[1] + ': ' + m[2]);
      vizObj.resize();
      drawViz();
    }
  }
  /* ---------- v1.6.2: 화면 맞춤 — 어떤 기종이든 재생 버튼까지 한 화면에 ----------
     다이얼 · 박 보기(진자 · 악보 · 박 흐름)만 늘이고 줄여서, 홈 화면 내용이 쓸 수 있는 높이에 꼭 맞게 함.
     키 큰 화면(패드)에서는 조금 크게(최대 1.3배), 낮은 화면(아이폰 SE · 6)에서는 작게(최소 0.5배). */
  const FIT_MIN = 0.4, FIT_MAX = 1.3, FIT_GAP = 8;
  let fitRaf = 0;
  function homeNeed(home) {
    let sum = 0, n = 0;
    const kids = home.children;
    for (let i = 0; i < kids.length; i++) {
      const el = kids[i];
      if (el.hidden) continue;
      if (el.id === 'play' && lookPanel()) continue; // 스튜디오 · 콘솔: 재생 버튼은 탭 옆 같은 줄
      if (el.id === 'homeSide') { // 카드 줄: 최소 높이만 (패드 가로에서는 오른쪽 칸이라 세지 않음)
        if (lookPanel() && !document.documentElement.classList.contains('wide') && $('weekCard').offsetParent) { sum += 140; n++; }
        continue;
      }
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed') continue;
      sum += el.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0);
      n++;
    }
    const hs = getComputedStyle(home);
    // 옛 기종(간격 대신 여백을 넣는 도우미 사용 중)이면 여백에 이미 들어 있으니 최소 간격만
    const gap = document.documentElement.classList.contains('no-flex-gap') ? 0 : Math.max(FIT_GAP, parseFloat(hs.rowGap) || 0);
    return sum + Math.max(0, n - 1) * gap + (parseFloat(hs.paddingTop) || 0) + (parseFloat(hs.paddingBottom) || 0) + 4;
  }
  function fitHome() {
    fitRaf = 0;
    const home = $('viewHome');
    if (!home || home.hidden) return;
    if (!document.documentElement.classList.contains('land') && !home.clientHeight) return;
    if (home.classList.contains('focus')) { home.style.setProperty('--fit', '1'); $('app').style.removeProperty('--pnl-h'); return; }
    const root = document.documentElement;
    // v1.11 심플: 원 · 네 칸 버튼 크기는 CSS가 화면에 맞춰 정함
    if (home.classList.contains('simple')) {
      root.classList.remove('fit-tight');
      home.classList.remove('no-view', 'scroll', 'tightish');
      home.style.setProperty('--fit', '1');
      svgMins();
      return;
    }
    // v1.9.1 가로 화면: 크기는 CSS가 화면에 맞춰 정함 (세로용 맞춤 계산은 쉼)
    if (root.classList.contains('land')) {
      root.classList.remove('fit-tight');
      home.classList.remove('no-view', 'scroll');
      home.style.setProperty('--fit', '1');
      home.style.removeProperty('--vfit');
      svgMins();
      return;
    }
    root.classList.remove('fit-tight');
    home.classList.remove('no-view', 'no-week');
    home.style.removeProperty('--vfit');
    // 1) 다이얼 · 박 보기를 같이 늘이고 줄여 봄
    let f = fitVar(home, '--fit', FIT_MIN, FIT_MAX);
    // v2.0 패널 모양: 자리가 모자라면 '이번 주 연습' 카드부터 접음
    // 2) 많이 줄여야 하면(작은 폰): 다이얼은 0.72배로 지키고, 박 보기만 더 줄여 봄
    const DIAL_KEEP = 0.62;
    if (f < DIAL_KEEP && hasView(home)) {
      home.style.setProperty('--fit', String(DIAL_KEEP));
      const v = fitVar(home, '--vfit', 0.45, DIAL_KEEP); // 박 보기는 0.45배보다 작아지면 어색해서 접음
      if (homeNeed(home) > home.clientHeight) {
        // 3) 그래도 모자라면 박 보기를 잠시 접고(박 점은 그대로) 다이얼만 맞춤
        home.style.removeProperty('--vfit');
        home.classList.add('no-view');
        f = fitVar(home, '--fit', FIT_MIN, FIT_MAX);
      } else f = v < DIAL_KEEP ? DIAL_KEEP : f;
    }
    // 4) 그래도 많이 작으면 간격 · 버튼을 한 단계 작게 (누르는 곳은 38px 이상 유지)
    if (parseFloat(home.style.getPropertyValue('--fit')) < 0.66) {
      root.classList.add('fit-tight');
      if (home.style.getPropertyValue('--vfit')) fitVar(home, '--vfit', 0.45, DIAL_KEEP);
      else fitVar(home, '--fit', FIT_MIN, FIT_MAX);
    }
    home.classList.toggle('scroll', homeNeed(home) > home.clientHeight + 1);
    svgMins();
    panelSize();
  }
  // v2.0: 패널 배경 높이 = 화면 맨 위부터 박 줄 아래까지
  function panelSize() {
    const app = $('app');
    app.style.removeProperty('--pnl-h'); return; // v1.11: 패널 배경 없음
    const b = $('beats').getBoundingClientRect(), a = app.getBoundingClientRect();
    if (!b.height) return;
    app.style.setProperty('--pnl-h', Math.round(b.bottom - a.top + 14) + 'px');
  }
  try { new ResizeObserver(function () { panelSize(); }).observe($('beats')); } catch (e) { /* 옛 기종 */ }
  window.addEventListener('resize', function () { setTimeout(panelSize, 60); });
  function hasView(home) {
    return ['pendulum', 'score', 'viz'].some(function (id) { const e = $(id); return e && !e.hidden && getComputedStyle(e).display !== 'none'; });
  }
  // 이진 탐색: CSS 변수 name을 lo~hi 사이에서 가장 크게 (다 들어가는 한도 안에서)
  function fitVar(home, name, lo, hi) {
    const avail = home.clientHeight;
    const setF = function (f) { home.style.setProperty(name, f.toFixed(3)); };
    home.classList.remove('scroll');
    setF(hi);
    if (homeNeed(home) <= avail) return hi;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      setF(mid);
      if (homeNeed(home) <= avail) lo = mid; else hi = mid;
    }
    setF(lo);
    return lo;
  }
  // 그림(SVG) 안의 글자 · 손잡이는 그림이 작아지면 같이 작아져서, 화면에서 최소 크기를 지키게 보정
  function svgMins() {
    const dw = $('dial').getBoundingClientRect().width;
    if (dw > 0) {
      const k = 300 / dw; // 그림 1단위 → 화면 px의 역수
      const ends = document.querySelectorAll('.dial-end');
      const showEnds = dw >= 170;
      ends.forEach(function (t) { t.style.display = showEnds ? '' : 'none'; t.style.fontSize = Math.max(15, 12 * k).toFixed(1) + 'px'; });
      $('dialKnob').setAttribute('r', Math.min(22, Math.max(15, 11 * k)).toFixed(1));
    }
    const sw = $('sring').getBoundingClientRect().width;
    if (sw > 0) {
      const k2 = 300 / sw;
      document.querySelectorAll('.sr-lab').forEach(function (t) { t.style.fontSize = Math.max(17, 13 * k2).toFixed(1) + 'px'; });
    }
  }
  function scheduleFit() {
    if (fitRaf) return;
    fitRaf = (window.requestAnimationFrame || setTimeout)(fitHome);
  }
  window.addEventListener('resize', scheduleFit);
  applyLand();
  renderSongCard();
  window.addEventListener('storage', function (e) { if (e.key === 'rhm.songs.v1') renderSongCard(); });
  window.addEventListener('rh-layout', scheduleFit); // 옛 기종 도우미가 간격을 다시 넣었을 때
  window.addEventListener('orientationchange', function () { setTimeout(fitHome, 250); });
  try { new ResizeObserver(scheduleFit).observe($('viewHome')); } catch (e) { /* 옛 기종: resize로 대신 */ }
  try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleFit); } catch (e) { /* 무시 */ }

  /* ---------- v1.7.0: 심플 화면 (박 원) ---------- */
  let sringKey = '', sringNow = -1;
  function sringCount() { return Math.max(1, $('beats').children.length || S.beats || 4); }
  function buildSring() {
    const n = sringCount();
    const key = n + '';
    if (key === sringKey) return;
    sringKey = key;
    const svg = $('sringSvg');
    const NS = 'http://www.w3.org/2000/svg';
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const R = 145, C = 150, gap = n > 1 ? Math.min(14, 120 / n) : 0; // 칸 사이 틈(도)
    const pt = function (deg) { const a = (deg - 90) * Math.PI / 180; return [C + R * Math.cos(a), C + R * Math.sin(a)]; };
    for (let i = 0; i < n; i++) {
      // 1박 칸이 12시 방향 가운데 (시계처럼 1 · 2 · 3 · 4가 위 · 오른쪽 · 아래 · 왼쪽)
      const a0 = (i - 0.5) * 360 / n + gap / 2, a1 = (i + 0.5) * 360 / n - gap / 2;
      const p0 = pt(a0), p1 = pt(n === 1 ? a1 - 0.01 : a1);
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', 'M ' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + ' A ' + R + ' ' + R + ' 0 ' + ((a1 - a0) > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2));
      path.setAttribute('class', 'sr-seg' + (i === 0 ? ' first-seg' : ''));
      svg.appendChild(path);
      if (n <= 16) {
        // 칸 가운데 안쪽에 박 번호
        const mid = (a0 + a1) / 2, a = (mid - 90) * Math.PI / 180, rr = R - 26;
        const t = document.createElementNS(NS, 'text');
        t.setAttribute('x', (C + rr * Math.cos(a)).toFixed(1));
        t.setAttribute('y', (C + rr * Math.sin(a) + 6).toFixed(1));
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('class', 'sr-lab');
        t.textContent = String(i + 1);
        svg.appendChild(t);
      }
    }
    sringNow = -1;
    svgMins();
  }
  function sringBeat(ev) {
    const svg = $('sringSvg');
    if (!svg.firstChild) return;
    const segs = svg.querySelectorAll('.sr-seg'), labs = svg.querySelectorAll('.sr-lab');
    const k = ev ? ev.pulse : -1;
    for (let i = 0; i < segs.length; i++) {
      const c = 'sr-seg' + (k >= 0 && i < k ? ' done' : '') + (i === k ? ' now' : '') + (i === k && k === 0 ? ' first' : '');
      segs[i].setAttribute('class', c);
      if (labs[i]) labs[i].setAttribute('class', 'sr-lab' + (i === k ? ' now' : '') + (i === k && k === 0 ? ' first' : ''));
    }
    sringNow = k;
    if (ev && ev.level > 0) {
      const g = $('sringGlow');
      if (g.animate && !reduceMotion) g.animate([{ opacity: k === 0 ? 0.42 : 0.24 }, { opacity: 0.1 }], { duration: k === 0 ? 260 : 180, easing: 'ease-out' });
    }
  }
  function renderUi() {
    const simple = uiSimple();
    const home = $('viewHome');
    home.classList.toggle('simple', simple);
    document.documentElement.classList.toggle('ui-simple', simple);
    document.documentElement.classList.toggle('ui-play', S.ui === 'play');
    if (window.RH && window.RH.padSync) window.RH.padSync();
    $('sring').hidden = !simple;
    document.querySelectorAll('[data-ui]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.ui === S.ui)); });
    // 심플에서는 합주 버튼을 숨김 (합주 중이면 그대로 보임)
    let inBand = false;
    try { inBand = !!bandRole(); } catch (e) { /* 아직 준비 전 */ }
    $('btnBand').hidden = simple && !inBand;
    if (simple) buildSring();
    applyLook();
    applyTheme();
    renderPrac();
    scheduleFit();
  }
  // v2.0: 홈 화면 모양 (설정)
  document.querySelectorAll('[data-look]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (S.look === b.dataset.look) return;
      S.look = b.dataset.look;
      applyLook();
      applyTheme();
      scheduleFit();
      save();
    });
  });
  document.querySelectorAll('[data-ui]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (S.ui === b.dataset.ui) return;
      S.ui = b.dataset.ui;
      renderUi();
      save();
      toast(S.ui === 'simple' ? RHT('심플 화면') : S.ui === 'play' ? RHT('연주 화면') : RHT('기본 화면'));
    });
  });

  /* ---------- v1.7.0: 버전 · 업데이트 소식 ---------- */
  const APP_VERSION = '1.13.0';
  const CHANGELOG = [
    ['1.13.0', '2026-12-20', [RHT('새 연주 모드. 곡마다 이름 · 빠르기 · 박자를 칸에 담아 두고, 연주하면서 칸을 눌러 다음 곡 박으로 넘어가요. 재생 중에는 다음 마디부터 바뀌어 박이 끊기지 않고, 합주 방에서는 리더가 누르면 모두 함께 넘어가요. 세트리스트는 3개까지 무료예요.'), RHT('애플워치 앱이 생겼어요. 손목에서 시작 · 멈춤, 빠르기 조절, 다음 곡 넘기기를 하고, 박을 손목 진동으로 느낄 수 있어요.')]],
    ['1.12.0', '2026-12-18', [RHT('이제 여러 나라 말로 볼 수 있어요. 일본어 · 중국어(간체 · 번체) · 스페인어 · 독일어 · 프랑스어 · 포르투갈어가 더해졌고, 설정 → 언어에서 골라요.')]],
    ['1.11.1', '2026-12-16', [RHT('합주 방 초대 링크를 누르면, 앱이 있으면 앱에서 바로 열리고 없으면 앱 받기 · 웹에서 참가를 고를 수 있어요.')]],
    ['1.11.0', '2026-12-15', [RHT('화면을 새로 디자인했어요. 큰 숫자와 흘러가는 템포 눈금자의 스튜디오 화면이 기본이고, 채워진 타일의 콘솔 화면은 설정 → 홈 화면 모양에서 고를 수 있어요.'),
      RHT('심플 모드가 더 크고 시원해졌어요. 박 원 아래 − · + · 탭 · 재생 네 칸 버튼을 크게 눌러요.'),
      RHT('아이패드를 넓게 써요. 가로로 두면 왼쪽 메뉴, 가운데 메트로놈, 오른쪽에 이번 주 연습 · 합주 방 · 곡 지도 카드가 보여요. 보면대 모드로 박을 화면 가득 크게 볼 수도 있어요.'),
      RHT('새 앱 아이콘이에요.')]],
    ['1.10.0', '2026-12-13', [RHT('새 홈 화면이에요. 위쪽 패널에 큰 숫자와 ＋ · − 버튼, 박 막대가 모였고, 아래에 탭 · 재생 버튼이 나란히 있어요. 예전 다이얼 화면은 설정 → 홈 화면 모양에서 고를 수 있어요.'),
      RHT('기록 화면이 연습 통계로 바뀌었어요. 이번 주 · 30일 · 전체 연습 시간, 자주 쓴 BPM, 많이 연습한 템포, 연습 스타일(기본 · 자동 템포 · 무음 마디 · 곡 지도 · 합주)을 한눈에 봐요.'),
      RHT('합주 방 만들기를 누구나 무료로 쓸 수 있어요.'),
      RHT('무음 모드(무음 스위치)에서도 소리가 나요. 다른 앱 음악과 같이 들으려면 설정 → 기타 → 음악과 같이 듣기를 켜요.')]],
    ['1.9.3', '2026-12-13', [RHT('가로 화면 오른쪽 끝에 시계 · 배터리가 세로로 보여요. 아이폰은 가로로 돌리면 기본 상태바를 숨기기 때문에 앱이 대신 보여 줘요.')]],
    ['1.9.2', '2026-12-13', [RHT('손가락으로 두 번 누르거나 벌려도 화면이 커졌다 작아졌다 하지 않게 했어요.'),
      RHT('가로 화면 A의 크기를 다시 맞췄어요. 패드에서는 다이얼이 더 크게, 폰에서는 아래 빈 띠 없이 꽉 차게 보여요.')]],
    ['1.9.1', '2026-12-11', [RHT('가로 화면이 생겼어요. 폰 · 패드를 가로로 돌리면 화면을 넓게 써요. 설정 → 가로 화면에서 여덟 가지(A~H) 중에 고를 수 있어요. 기본은 A예요.'),
      RHT('가로 화면에서는 설정 창이 오른쪽에서 열려요.')]],
    ['1.9.0', '2026-12-04', [RHT('영어 화면이 생겼어요. 설정 → 언어에서 한국어 · English를 골라요.'),
      RHT('무음 마디 연습이 생겼어요 (연습 설정). 몇 마디는 클릭이 나고 몇 마디는 조용해져서, 속으로 박을 지키는 연습을 해요.'),
      RHT('지금 빠르기 · 박자 · 분할을 링크로 복사해서 보낼 수 있어요 (설정 → 지금 설정 나누기).'),
      RHT('글꼴을 앱 안에 넣어서 인터넷이 없어도 화면이 똑같이 보여요. 화면이 가려져도 박이 덜 끊기게 했어요.')]],
    ['1.8.1', '2026-11-19', [RHT('합주 리더 화면의 "참가한 기기"에 기기마다 앱 버전이 보여요. 옛 버전 기기는 빨간 표시와 함께 업데이트 방법을 알려 줘요.'),
      RHT('앱(아이폰 · 안드로이드)에서 새 버전이 나오면 알려 드려요 (설정 맨 위).')]],
    ['1.8.0', '2026-11-19', [RHT('합주 참가가 쉬워졌어요. 같은 Wi-Fi에서 열린 방과 지난번에 들어간 방이 바로 떠서 "바로 들어가기" 한 번이면 돼요.'),
      RHT('방 번호가 숫자 4자리가 됐어요. 4번째 숫자를 누르면 바로 들어가요. 앱 안에서 QR도 찍을 수 있어요.'),
      RHT('리더는 "카톡으로 초대"로 링크를 보내고, "다음에도 이 번호로 열기"로 매번 같은 번호를 쓸 수 있어요.')]],
    ['1.7.2', '2026-11-19', [RHT('작은 폰(아이폰 SE · 6s · 작은 갤럭시)에서 아이콘 · 버튼 · 글자가 너무 작아지지 않게 했어요.'),
      RHT('화면이 좁으면 움직이는 그림을 먼저 줄이거나 접고, 다이얼과 버튼은 손가락으로 누르기 좋은 크기를 지켜요.')]],
    ['1.7.1', '2026-11-19', [RHT('합주 모드를 아이폰에서 고쳤어요. 리더 소리가 안 나거나, 참가한 기기의 박이 뒤죽박죽이던 문제예요.'),
      RHT('참가한 기기의 소리가 잠겨 있으면 "화면을 한 번 눌러 주세요"라고 알려 주고, 누르면 바로 따라 울려요.')]],
    ['1.7.0', '2026-11-19', [RHT('심플 화면이 생겼어요. 머리줄 왼쪽 "기본 | 심플"로 바꿔요. 박마다 큰 원이 차오르고, 숫자를 밀어서 빠르기를 바꿔요.'),
      RHT('설정 맨 위에서 지금 버전과 업데이트 내역을 볼 수 있어요. 새 버전이 되면 이렇게 소식으로 알려 드려요.')]],
    ['1.6.4', '2026-11-19', [RHT('연습 모드를 켜고 끄기 쉬워졌어요. 연습 설정 맨 위 스위치, 홈 화면 연습 계기판의 "끄기" 버튼.')]],
    ['1.6.3', '2026-11-19', [RHT('새 버전이 나오면 한 번만 열어도 바로 바뀌어요.'), RHT('아이폰 SE · 6s 같은 작은 화면을 다시 정리했어요.')]],
    ['1.6.2', '2026-11-18', [RHT('어떤 휴대폰 · 패드에서도 재생 버튼까지 한 화면에 꼭 맞아요.'), RHT('박 보기를 탭하면 모양이 바뀌어요.'), RHT('가운데 숫자를 위아래로 밀어서 1씩 조절해요.'), RHT('아이폰 6 같은 옛 기종에서도 쓸 수 있어요.')]],
    ['1.6.1', '2026-11-17', [RHT('다이얼이 20과 400에서 멈춰요.'), RHT('연습 계기판과 크게 보기가 생겼어요.')]],
    ['1.6.0', '2026-11-11', [RHT('아이폰 무음 스위치를 켜도 소리가 나요.'), RHT('개인정보처리방침을 넣었어요.')]]
  ];
  const SEEN_KEY = 'rhm.seenVersion';
  function newsHtml(list, currentFirst) {
    return list.map(function (c, i) {
      return '<div class="news-ver"><b>' + c[0] + '</b><span>' + c[1].replace(/-/g, '.') + '</span>' + (i === 0 && currentFirst ? RHT('<span class="now">지금 버전</span>') : '') + '</div>' +
        '<ul class="news-list">' + c[2].map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
    }).join('');
  }
  /* v1.8.1: 앱(아이폰 · 안드로이드)은 설치한 버전 그대로 남아서, 웹에 새 버전이 올라오면 알려 줌
     (웹은 열 때 저절로 바뀌니 필요 없음). 기기마다 버전이 다르면 합주 박이 안 맞을 수 있음 */
  function cmpVer(a, b) {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  let updToasted = false, updAt = 0;
  function checkAppUpdate() {
    if (!NATIVE || Date.now() - updAt < 30 * 60000) return;
    updAt = Date.now();
    try {
      fetch(WEB_URL + 'version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        const v = j && j.version;
        if (!v || !/^[0-9]+\.[0-9]+\.[0-9]+$/.test(v) || cmpVer(v, APP_VERSION) <= 0) return;
        $('aboutUpd').hidden = false;
        $('aboutUpd').textContent = RHT('새 버전 ') + v + RHT('이 나왔어요 · 앱을 업데이트해 주세요');
        if (!updToasted) { updToasted = true; setTimeout(function () { toast(RHT('새 버전 ') + v + RHT('이 나왔어요 · 앱을 업데이트해 주세요')); }, 2500); }
      }, function () { /* 무시 */ });
    } catch (e) { /* 무시 */ }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkAppUpdate(); });
  function showNews(all) {
    $('newsTitle').textContent = all ? RHT('업데이트 내역') : APP_VERSION + RHT(' 업데이트 소식');
    $('newsBody').innerHTML = newsHtml(all ? CHANGELOG : CHANGELOG.slice(0, 1), true) +
      (all ? '' : RHT('<button type="button" class="news-more" id="newsAll">지난 업데이트도 보기</button>'));
    const more = $('newsAll');
    if (more) more.addEventListener('click', function () { showNews(true); });
    showSheet('sheetNews');
  }
  $('appVer').textContent = APP_VERSION;
  $('aboutVer').textContent = APP_VERSION;
  $('aboutCard').addEventListener('click', function () { closeSheet(); setTimeout(function () { showNews(true); }, 220); });
  function checkNews() {
    let seen = null;
    const hadSettings = HAD_SETTINGS;
    try { seen = localStorage.getItem(SEEN_KEY); } catch (e) { return; }
    try { localStorage.setItem(SEEN_KEY, APP_VERSION); } catch (e) { /* 무시 */ }
    // 처음 설치면 조용히, 쓰던 사람이 새 버전을 처음 열면 소식 한 번
    if ((seen && seen !== APP_VERSION) || (!seen && hadSettings)) setTimeout(function () { if (!openSheet) showNews(false); }, 900);
  }

  /* ---------- v1.6.1: 연습 계기판 · 크게 보기 ---------- */
  let pracStart = null, pracWasPlaying = false, pracLadderKey = '', pracLayoutKey = '';
  function mmssUp(sec) { // 흐른 시간은 내림 (0:59 다음에 1:00)
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, x = String(sec % 60).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + x : m + ':' + x;
  }
  function pracShown() {
    if (!(S.practice.on || S.timer > 0)) return false;
    try { if (band.sync && band.sync.role) return false; } catch (e) { /* 아직 준비 전 */ }
    return true;
  }
  function todaySec() {
    try { const d = LOG.days[dayKey()]; return d ? d.s : 0; } catch (e) { return 0; }
  }
  function pracData() {
    const P = S.practice;
    const run = !!(engine.playing && !engine.program && !engine.follow && engine.ctx);
    const now = run ? engine.ctx.currentTime : 0;
    const elapsed = run ? now - engine.startedAt : 0;
    const start = run && pracStart != null ? Math.min(pracStart, S.bpm) : S.bpm;
    const d = { run: run, elapsed: elapsed, P: P, start: start, n: 0, cur: 0 };
    if (P.on && P.target > start) {
      d.n = Math.ceil((P.target - start) / P.step);
      d.cur = Math.max(0, Math.min(d.n, Math.ceil((S.bpm - start) / P.step - 1e-6)));
      if (S.bpm >= P.target) d.cur = d.n;
    }
    d.reached = P.on && S.bpm >= P.target;
    d.info = run && P.on ? engine.practiceInfo(now) : null;
    return d;
  }
  function renderPrac() {
    const home = $('viewHome');
    if (!home) return;
    const show = pracShown();
    const big = show && !!S.pracBig && !uiSimple();
    const pkey = show + '|' + big + '|' + isViz();
    if (pkey !== pracLayoutKey) { pracLayoutKey = pkey; scheduleFit(); }
    home.classList.toggle('practicing', show);
    home.classList.toggle('focus', big);
    $('prac').hidden = !show;
    $('prac').classList.toggle('slim', show && isViz());
    home.classList.toggle('pr-slim', show && isViz());
    $('pfocus').hidden = !big;
    $('sPr').hidden = !show;
    if (!show) return;
    const d = pracData(), P = d.P;
    const timerLeft = S.timer ? S.timer * 60 - d.elapsed : 0;

    // 왼쪽: 연습한 시간
    $('pcElapsed').textContent = mmssUp(d.elapsed);
    $('pfElapsed').textContent = mmssUp(d.elapsed);
    $('pcElapsedSub').textContent = (P.on && S.timer) ? RHT('⏱ 남은 ') + mmss(timerLeft) : RHT('오늘 ') + fmtToday();

    // 오른쪽: 다음 빠르기까지 (연습 모드) 또는 남은 시간 (타이머만)
    let lbl, val, frac = 0, done = false, sub = '';
    if (!P.on) {
      lbl = RHT('남은 연습 시간');
      val = mmss(timerLeft);
      frac = S.timer ? Math.min(1, d.elapsed / (S.timer * 60)) : 0;
      sub = RHT('끝나면 마디 끝에서 멈춰요');
    } else if (d.reached) {
      done = true;
      lbl = RHT('목표 도달!');
      val = P.target + '<small>BPM</small>';
      sub = RHT('이 빠르기로 계속해요');
    } else {
      const nxt = Math.min(P.target, S.bpm + P.step);
      lbl = RHT('다음 <b>▲ ') + nxt + RHT('</b> 까지');
      if (d.info) {
        if (d.info.bars != null) { val = d.info.bars + RHT('<small>마디</small>'); frac = (P.every - d.info.bars) / P.every; }
        else { val = mmss(d.info.sec); frac = 1 - d.info.sec / (P.every * 60); }
      } else {
        val = P.unit === 'bar' ? P.every + RHT('<small>마디</small>') : mmss(P.every * 60);
      }
    }
    frac = Math.max(0, Math.min(1, frac));
    $('pcNextTile').classList.toggle('done', done);
    $('pcNextTile').classList.toggle('next', !done);
    $('pcNextLbl').innerHTML = lbl;
    $('pcNext').innerHTML = val;
    $('pcBarWrap').hidden = done;
    $('pcBar').style.width = (frac * 100).toFixed(1) + '%';
    $('pcNextSub').hidden = !done;
    $('pcNextSub').textContent = sub;
    // 크게 보기
    $('pfBpm').textContent = S.bpm;
    $('pfBpm').classList.toggle('wide', S.bpm >= 100);
    $('pfLab').innerHTML = (S.unit === 8 ? '♪' : '♩') + ' = BPM' + (P.on ? RHT(' · 목표 <b>') + P.target + '</b>' : '');
    $('pfNextLbl').innerHTML = lbl;
    $('pfCd').innerHTML = val;
    $('pfBarWrap').hidden = done;
    $('pfBar').style.width = (frac * 100).toFixed(1) + '%';
    $('pfocus').querySelector('.pf-next').classList.toggle('done', done);
    // 심플 화면: 원 안에 한 줄로
    const plain = String(val).replace(/<small>/g, ' ').replace(/<[^>]+>/g, '');
    $('sPr').textContent = !P.on ? RHT('⏱ 남은 ') + plain : done ? RHT('목표 ') + P.target + RHT(' 도달!') : '▲ ' + Math.min(P.target, S.bpm + P.step) + RHT('까지 ') + plain;
    $('sPr').classList.toggle('done', done);

    // 계단: 시작 → 목표
    $('pcLadder').hidden = !(P.on && d.n);
    let cap = '';
    if (P.on && d.n) {
      const key = d.start + '|' + P.target + '|' + d.n + '|' + d.cur;
      if (key !== pracLadderKey) {
        pracLadderKey = key;
        $('pcFrom').textContent = d.start;
        $('pcTo').textContent = P.target;
        const box = $('pcSteps');
        box.innerHTML = '';
        const m = Math.min(d.n, 30); // 너무 많으면 묶어서 보여 줌
        const curM = Math.floor(d.cur * m / d.n);
        for (let i = 0; i < m; i++) {
          const el = document.createElement('i');
          el.style.height = (30 + 70 * (m > 1 ? i / (m - 1) : 1)).toFixed(0) + '%';
          if (d.cur >= d.n || i < curM) el.className = 'st-ok';
          else if (i === curM) el.className = 'st-cur';
          box.appendChild(el);
        }
      }
      const stepNo = Math.min(d.n, d.cur + (d.reached ? 0 : 1));
      if (d.reached) cap = '<b>' + d.n + ' / ' + d.n + RHT('</b> 단계 · 목표 완료');
      else {
        const leftSteps = d.n - d.cur;
        let left;
        if (P.unit === 'bar') left = RHT('약 ') + leftSteps * P.every + RHT('마디');
        else {
          const sec = (leftSteps - 1) * P.every * 60 + (d.info && d.info.sec != null ? d.info.sec : P.every * 60);
          left = RHT('약 ') + Math.max(1, Math.ceil(sec / 60)) + RHT('분');
        }
        cap = '<b>' + stepNo + ' / ' + d.n + RHT('</b> 단계 · 목표까지 ') + left;
      }
    } else if (P.on) {
      cap = RHT('목표(') + P.target + RHT(')를 지금 빠르기보다 높여 주세요');
    } else {
      cap = '⏱ ' + S.timer + RHT('분 타이머');
    }
    $('pcCap').innerHTML = cap;
    $('pfStage').innerHTML = cap;
  }
  function fmtToday() {
    const m = Math.floor(todaySec() / 60);
    if (m < 1) return RHT('1분 미만');
    return m >= 60 ? Math.floor(m / 60) + RHT('시간 ') + (m % 60) + RHT('분') : m + RHT('분');
  }
  $('pcBig').addEventListener('click', function () { S.pracBig = true; renderPrac(); save(); });
  // v1.6.4: 홈 화면에서 바로 연습 모드(+ 타이머) 끄기
  function practiceOff() {
    const hadTimer = S.timer > 0;
    S.practice.on = false;
    S.timer = 0;
    S.pracBig = false;
    practiceChanged();
    renderPrac();
    toast(hadTimer ? RHT('연습 모드와 타이머를 껐어요') : RHT('연습 모드를 껐어요'));
  }
  $('pcOff').addEventListener('click', practiceOff);
  $('pfOff').addEventListener('click', practiceOff);
  $('pfBack').addEventListener('click', function () { S.pracBig = false; renderPrac(); save(); });

  /* ---------- 박 흐름 보조 화면 (프로) ---------- */
  function vizState(now) {
    const beats = (pend && pend.beats) || S.beats;
    const st = {
      beats: beats, levels: (pend && pend.levels) || S.accents,
      sub: SUBPOS[S.subdiv] || [0], mask: pattern(),
      groups: S.unit === 8 && S.grouping ? S.grouping : null, unit: S.unit,
      coach: coach, playing: false, pre: false, n: 0, pulse: 0, ph: 0
    };
    if (engine.playing && pend && now != null) {
      let ph = (now - pend.t) / pend.d;
      if (ph < 0) ph = 0;
      if (ph > 1) ph = 1;
      st.playing = true;
      st.n = pend.n;
      st.ph = ph;
      if (pend.p < 0) { st.pre = true; st.pulse = beats - 1; } else st.pulse = pend.p;
    }
    return st;
  }
  function drawViz(now) {
    if (!vizObj || !isViz()) return;
    vizObj.draw(S.viewMode, vizState(now));
  }
  try {
    new ResizeObserver(function () { if (vizObj && isViz()) { vizObj.resize(); if (!engine.playing) drawViz(); } }).observe($('viz'));
  } catch (e) { /* 무시 */ }

  /* 타이밍 코치: 친 순간(소리가 귀에 닿는 시각 기준) → 가장 가까운 박 · 분할과의 차이 */
  function coachRecord(T, kind) {
    if (!engine.playing || !pend || pend.p < 0) {
      coach.msg = RHT('메트로놈을 켜고 박에 맞춰 쳐 보세요');
      if (!engine.playing) drawViz();
      return;
    }
    const x = (T - pend.t) / pend.d;
    const sub = SUBPOS[S.subdiv] || [0], mask = pattern();
    let best = null;
    for (let kk = -1; kk <= 2; kk++) {
      sub.forEach(function (o, j) {
        if (mask[j] === 0) return;
        const c = kk + o;
        if (best == null || Math.abs(x - c) < Math.abs(x - best)) best = c;
      });
    }
    if (best == null) return;
    const raw = (x - best) * pend.d * 1000;
    if (coach.calib) {
      coach.calib.vals.push(raw);
      const left = coach.calib.need - coach.calib.vals.length;
      if (left > 0) { coach.msg = RHT('보정 중 · 박에 맞춰 ') + left + RHT('번 더'); return; }
      const v = coach.calib.vals.slice().sort(function (a, b) { return a - b; });
      const med = v[Math.floor(v.length / 2)];
      S.coachOff[coach.calib.kind] = Math.round(med);
      coach.calib = null;
      coach.taps = [];
      coach.msg = RHT('보정했어요. 이제 박에 맞춰 쳐 보세요');
      save();
      toast((kind === 'mic' ? RHT('마이크') : RHT('화면 터치')) + RHT(' 지연 ') + (med > 0 ? '+' : '') + Math.round(med) + RHT('ms 보정했어요'));
      return;
    }
    const ms = raw - (S.coachOff[kind] || 0);
    coach.taps.push({ ms: ms, t: T });
    if (coach.taps.length > 24) coach.taps.shift();
  }
  // 화면 터치 시각 → 오디오 시계 (지금 스피커에서 나오는 소리 기준)
  function touchTime(e) {
    const ctx = engine.ctx;
    if (!ctx) return 0;
    try {
      if (ctx.getOutputTimestamp && e && e.timeStamp) {
        const ts = ctx.getOutputTimestamp();
        if (ts && ts.performanceTime) return ts.contextTime + (e.timeStamp - ts.performanceTime) / 1000;
      }
    } catch (er) { /* 무시 */ }
    return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  }
  $('vizHit').addEventListener('pointerdown', function (e) { e.preventDefault(); coachRecord(touchTime(e), 'tap'); });
  $('vizHit').addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); e.stopPropagation(); coachRecord(touchTime(null), 'tap'); }
  });
  $('coachReset').addEventListener('click', function () { coach.taps = []; coach.msg = ''; coach.calib = null; drawViz(); });
  $('calBtn').addEventListener('click', function () {
    if (!engine.playing) { toast(RHT('먼저 메트로놈을 켜 주세요')); return; }
    coach.calib = { kind: coach.mic ? 'mic' : 'tap', need: 8, vals: [] };
    coach.taps = [];
    coach.msg = RHT('보정 중 · 박에 맞춰 8번 ') + (coach.mic ? RHT('연주하세요') : RHT('누르세요'));
  });

  /* 마이크: 소리가 갑자기 커지는 순간(타격)을 찾아 그 시각을 보냄 */
  let mic = null;
  const ONSET_SRC = 'class RHOnset extends AudioWorkletProcessor{constructor(){super();this.avg=0.002;this.hold=0;}' +
    'process(inp){const ch=inp[0]&&inp[0][0];if(!ch)return true;let e=0;for(let i=0;i<ch.length;i++)e+=ch[i]*ch[i];' +
    'const rms=Math.sqrt(e/ch.length);if(this.hold>0){this.hold--;}else if(rms>0.03&&rms>this.avg*4){' +
    'const th=Math.max(0.03,this.avg*4)*0.6;let k=0;for(let i=0;i<ch.length;i++){if(Math.abs(ch[i])>th){k=i;break;}}' +
    'this.port.postMessage((currentFrame+k)/sampleRate);this.hold=Math.round(0.08*sampleRate/128);}' +
    'this.avg=this.avg*0.99+rms*0.01;return true;}}registerProcessor("rh-onset",RHOnset);';
  async function micOn() {
    try {
      await engine.init();
      const ctx = engine.ctx;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
      if (!mic || !mic.loaded) {
        const url = URL.createObjectURL(new Blob([ONSET_SRC], { type: 'text/javascript' }));
        await ctx.audioWorklet.addModule(url);
        mic = { loaded: true };
      }
      const src = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, 'rh-onset');
      const sink = ctx.createGain();
      sink.gain.value = 0;
      src.connect(node); node.connect(sink); sink.connect(ctx.destination);
      // 마이크로 들어온 시각에서 입력 지연(대략)과 출력 지연을 빼서 "친 순간"으로 되돌림. 남는 차이는 보정으로 맞춤
      node.port.onmessage = function (ev) {
        const comp = (ctx.outputLatency || ctx.baseLatency || 0.01) + 0.012;
        coachRecord(ev.data - comp, 'mic');
      };
      mic.stream = stream; mic.src = src; mic.node = node; mic.sink = sink;
      coach.mic = true;
      coach.msg = RHT('마이크 켜짐 · 이어폰을 끼면 클릭을 연주로 잘못 듣지 않아요');
    } catch (e) {
      coach.mic = false;
      toast(RHT('마이크를 쓸 수 없어요 · 브라우저에서 마이크 허용을 확인해 주세요'));
    }
    renderMic();
  }
  function micOff() {
    if (mic && mic.stream) {
      mic.stream.getTracks().forEach(function (t) { t.stop(); });
      try { mic.src.disconnect(); mic.node.disconnect(); mic.sink.disconnect(); } catch (e) { /* 무시 */ }
      mic.stream = null;
    }
    coach.mic = false;
    coach.msg = '';
    renderMic();
  }
  function renderMic() {
    $('micBtn').setAttribute('aria-pressed', String(coach.mic));
    $('micTxt').textContent = coach.mic ? RHT('마이크 켜짐') : RHT('마이크');
    drawViz();
  }
  $('micBtn').addEventListener('click', function () { if (coach.mic) micOff(); else micOn(); });

  /* 설정의 박 보기 카드 */
  /* ---------- v1.9.1: 가로 화면 구성 (A~H) ----------
     폰 · 패드를 가로로 돌리면 html에 .land 와 data-land="a~h" 가 붙고, 배치는 CSS가 맡음.
     E(집중형): 재생하면 박과 숫자만 남고, 화면을 누르면 3초 동안 조작이 다시 보임.
     G(카드형): 화면을 옆으로 밀면 메트로놈 · 곡 지도 · 기록이 넘어감. */
  function landList() { return [
    ['a', RHT('A · 좌우 2단'), RHT('왼쪽 다이얼, 오른쪽 조작 · 기본')],
    ['b', RHT('B · 무대형'), RHT('큰 숫자와 박 막대, 조작은 오른쪽 띠')],
    ['c', RHT('C · 작업대형'), RHT('조작 옆에 박 보기 패널')],
    ['d', RHT('D · 페달보드형'), RHT('화면 가득 큰 버튼 네 개')],
    ['e', RHT('E · 집중형'), RHT('재생하면 박만 남고, 누르면 조작이 나와요')],
    ['f', RHT('F · 둥근 메뉴형'), RHT('가운데 다이얼, 기능은 양옆에')],
    ['g', RHT('G · 카드형'), RHT('옆으로 밀어 메트로놈 · 곡 지도 · 기록')],
    ['h', RHT('H · 카메라형'), RHT('오른쪽 큰 재생 버튼, 화면 글자 목록')]
  ]; }
  function applyLand() {
    const root = document.documentElement;
    const w = window.innerWidth, h = window.innerHeight;
    const mixNow = padMix();
    if (mixWas !== null && mixWas !== mixNow) { mixWas = mixNow; renderUi(); }
    mixWas = mixNow;
    // v1.11: 패드 가로(넓고 높은 화면) + 스튜디오 · 콘솔 → 왼쪽 메뉴 · 가운데 메트로놈 · 오른쪽 카드 (html.wide)
    // v1.11 심플: 가로면 폰 · 패드 모두 왼쪽 메뉴 + 원 · 네 칸 버튼
    const wide = (root.classList.contains('look-alt') && w >= 1000 && h >= 600 && w > h * 1.12) || (uiSimple() && w >= 560 && w > h * 1.12);
    const wasWide = root.classList.contains('wide');
    root.classList.toggle('wide', wide);
    const on = !wide && w >= 560 && w > h * 1.12;
    const was = root.classList.contains('land');
    if (wasWide !== wide) scheduleFit();
    setTimeout(function () { try { renderChips(); } catch (e) { /* 준비 전 */ } }, 0); // 폰 가로에서는 박자 칩을 짧게
    root.classList.toggle('land', on);
    root.setAttribute('data-land', S.land || 'a');
    if (!on) root.classList.remove('land-hide', 'land-peek');
    else landPlaying(engine.playing);
    if (was !== on) scheduleFit();
    lsbUpdate();
    applyTheme();
  }
  // v1.9.3: 가로 화면 상태 줄 — 시스템 상태바가 없을 때(아이폰 가로)만 시계 · 배터리 · 연결 상태를 직접 보여 줌
  var lsbT = 0, lsbBatT = 0;
  function lsbTick() {
    const d = new Date();
    const el = $('lsbTime'); if (!el) return;
    const hh = d.getHours(), mm = d.getMinutes();
    const AP = { ko: ['오전', '오후'], ja: ['午前', '午後'], zhs: ['上午', '下午'], zht: ['上午', '下午'] }[window.RHLANG] || ['AM', 'PM'];
    const h24 = ['es', 'de', 'fr', 'pt'].indexOf(window.RHLANG) >= 0; // 이 말들은 24시간제가 보통
    const ampm = h24 ? '' : (hh < 12 ? AP[0] : AP[1]);
    el.innerHTML = (ampm ? '<small>' + ampm + '</small>' : '') + '<span>' + (h24 ? hh : (((hh + 11) % 12) + 1)) + ':' + String(mm).padStart(2, '0') + '</span>';
    const net = $('lsbNet');
    if (net) { net.hidden = navigator.onLine !== false; net.textContent = RHT('오프라인'); }
  }
  function lsbBattery() {
    const show = function (level, charging) {
      const box = $('lsbBat'); if (!box) return;
      if (typeof level !== 'number' || !(level >= 0)) { box.hidden = true; return; }
      const pct = Math.round(level * 100);
      box.hidden = false;
      $('lsbPct').textContent = pct + '%';
      $('lsbLevel').style.height = 'calc((100% - 3px) * ' + (pct / 100) + ')';
      $('lsbChg').hidden = !charging;
      box.classList.toggle('low', pct <= 20 && !charging);
    };
    if (PLUG.Device && PLUG.Device.getBatteryInfo) {
      PLUG.Device.getBatteryInfo().then(function (b) { show(b && b.batteryLevel, b && b.isCharging); }).catch(function () { show(null); });
    } else if (navigator.getBattery) {
      navigator.getBattery().then(function (b) { show(b.level, b.charging); }).catch(function () { show(null); });
    } else show(null);
  }
  function lsbUpdate() {
    const root = document.documentElement;
    const probe = $('lsbProbe');
    const safeTop = probe ? parseFloat(getComputedStyle(probe).paddingTop) || 0 : 0;
    const on = root.classList.contains('land') && safeTop < 8;
    root.classList.toggle('lsb-on', on);
    const bar = $('lsb'); if (bar) bar.hidden = !on;
    clearInterval(lsbT); clearInterval(lsbBatT);
    if (on) { lsbTick(); lsbBattery(); lsbT = setInterval(lsbTick, 15000); lsbBatT = setInterval(lsbBattery, 60000); }
  }
  window.addEventListener('online', function () { if (document.documentElement.classList.contains('lsb-on')) lsbTick(); });
  window.addEventListener('offline', function () { if (document.documentElement.classList.contains('lsb-on')) lsbTick(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && document.documentElement.classList.contains('lsb-on')) { lsbTick(); lsbBattery(); } });
  var landPeekT = 0, landHintShown = false;
  function landPlaying(p) {
    const root = document.documentElement;
    const hide = !!p && S.land === 'e' && root.classList.contains('land') && !engine.program;
    root.classList.toggle('land-hide', hide);
    if (!hide) { root.classList.remove('land-peek'); clearTimeout(landPeekT); }
    else if (!landHintShown) { landHintShown = true; toast(RHT('화면을 누르면 조작이 잠깐 나와요')); }
  }
  document.addEventListener('pointerdown', function (e) {
    const root = document.documentElement;
    if (!root.classList.contains('land-hide')) return;
    if (e.target.closest && e.target.closest('#play, .sheet')) return;
    root.classList.add('land-peek');
    clearTimeout(landPeekT);
    landPeekT = setTimeout(function () { root.classList.remove('land-peek'); }, 3000);
  }, true);
  // G(카드형): 옆으로 밀어 화면 넘기기
  (function () {
    let sx = 0, sy = 0, ok = false;
    const ORDER = ['home', 'songs', 'log'];
    const app = $('app');
    app.addEventListener('pointerdown', function (e) {
      const root = document.documentElement;
      ok = root.classList.contains('land') && S.land === 'g' && e.isPrimary !== false &&
        !(e.target.closest && e.target.closest('.dial, .tap, .sring, .beats, input, select, textarea, .editor, .viz, [role="slider"]'));
      sx = e.clientX; sy = e.clientY;
    });
    app.addEventListener('pointerup', function (e) {
      if (!ok) return;
      ok = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) < 80 || Math.abs(dy) > 60) return;
      const cur = document.querySelector('.tab[data-view][aria-current="page"]');
      let i = ORDER.indexOf(cur ? cur.dataset.view : 'home');
      if (i < 0) i = 0;
      const j = i + (dx < 0 ? 1 : -1);
      if (j < 0 || j >= ORDER.length) return;
      const tab = document.querySelector('.tab[data-view="' + ORDER[j] + '"]');
      if (tab) tab.click();
    });
  })();
  window.addEventListener('resize', applyLand);
  window.addEventListener('orientationchange', function () { setTimeout(applyLand, 250); });
  function buildLandGrid() {
    const box = $('landGrid');
    if (!box) return;
    landList().forEach(function (v) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vw lw';
      b.setAttribute('role', 'radio');
      b.dataset.land = v[0];
      const nm = document.createElement('span');
      nm.className = 'vw-name';
      nm.textContent = v[1];
      const ds = document.createElement('span');
      ds.className = 'vw-desc';
      ds.textContent = v[2];
      b.appendChild(nm);
      b.appendChild(ds);
      b.addEventListener('click', function () {
        S.land = v[0];
        renderLandGrid();
        applyLand();
        landPlaying(engine.playing);
        scheduleFit();
        save();
        if (!document.documentElement.classList.contains('land')) toast(RHT('폰 · 패드를 가로로 돌리면 바뀌어요'));
      });
      box.appendChild(b);
    });
  }
  function renderLandGrid() {
    const box = $('landGrid');
    if (!box) return;
    box.querySelectorAll('.lw').forEach(function (b) {
      const on = b.dataset.land === S.land;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }

  function buildViewGrid() {
    const box = $('viewGrid');
    VIEW_LIST.forEach(function (v) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'vw';
      b.setAttribute('role', 'radio');
      b.dataset.viewMode = v[0];
      b.innerHTML = '<svg class="vw-ic" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (VIEW_ICON[v[0]] || '') + '</svg>';
      const nm = document.createElement('span');
      nm.className = 'vw-name';
      nm.textContent = v[1];
      if (v[3]) { const t = document.createElement('span'); t.className = 'pro-tag'; t.textContent = 'PRO'; nm.appendChild(t); }
      const ds = document.createElement('span');
      ds.className = 'vw-desc';
      ds.textContent = v[2];
      b.appendChild(nm);
      b.appendChild(ds);
      b.setAttribute('aria-label', v[1] + RHT(' 보기, ') + v[2] + (v[3] ? RHT(', 프로') : ''));
      b.addEventListener('click', function () {
        if (v[3] && !isPro()) { showPaywall('view'); return; }
        S.viewMode = v[0];
        renderScreenSheet();
        renderViewMode();
        save();
      });
      box.appendChild(b);
    });
  }
  function renderViewGrid() {
    $('viewGrid').querySelectorAll('.vw').forEach(function (b) {
      const on = b.dataset.viewMode === S.viewMode;
      b.setAttribute('aria-checked', String(on));
      b.setAttribute('aria-pressed', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }


  function clearBeat() {
    if (gapNow) { gapNow = null; document.body.classList.remove('gap-muted'); renderTempo(); }
    sringBeat(null);
    if (nowEl) nowEl.classList.remove('now');
    nowEl = null;
    if (subEl) subEl.classList.remove('on');
    subEl = null;
    restPendulum();
  }

  /* ---------- 키보드 ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openSheet) { closeSheet(); return; }
    if (openSheet) return;
    const t = e.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');
    if (typing) return;
    if (view === 'editor') {
      if (e.key === ' ' && !(t && t.tagName === 'BUTTON') && window.RH.toggleSong) { e.preventDefault(); window.RH.toggleSong(); }
      return;
    }
    if (view !== 'home') return;
    if (e.key === ' ' && !(t && t.tagName === 'BUTTON')) { e.preventDefault(); togglePlay(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setBpm(S.bpm + (e.shiftKey ? 10 : 1)); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setBpm(S.bpm - (e.shiftKey ? 10 : 1)); }
    else if (e.key === 't' || e.key === 'T') { tap(); }
    else if (S.viewMode === 'coach' && /^[jfJF]$/.test(e.key) && !e.repeat) { coachRecord(touchTime(e), 'tap'); }
  });

  /* ---------- 처음 그리기 ---------- */
  function renderAll() {
    renderTempo();
    renderViewMode();
    renderBeats();
    renderChips();
    if (openSheet && openSheet.id === 'sheetMeter') renderMeterSheet();
    if (openSheet && openSheet.id === 'sheetSound') renderSoundSheet();
  }

  buildMeterSheet();
  buildSoundSheet();
  buildScreenSheet();
  buildBpmSheet();
  buildPracticeSheet();
  buildLog();
  renderWeek();
  buildBand();
  renderPracticeSheet();
  pushEngine();
  renderAll();
  renderUi();
  renderPlay();
  checkNews();
  checkAppUpdate();

  // v1.9.0 지금 설정(빠르기 · 박자 · 분할)을 링크로 복사
  function presetUrl() {
    return WEB_URL + '#bpm=' + S.bpm + '&meter=' + S.beats + '/' + S.unit + (S.subdiv !== 'none' ? '&sub=' + S.subdiv : '');
  }
  if ($('copyPreset')) $('copyPreset').addEventListener('click', function () {
    copyText(presetUrl(), RHT('이 설정의 링크를 복사했어요 · ') + S.bpm + ' BPM · ' + S.beats + '/' + S.unit);
  });

  // 다른 파일(songs.js)과 같이 쓰는 것들
  window.RH = Object.assign(window.RH || {}, {
    engine: engine,
    METERS: METERS,
    accentsFor: accentsFor,
    defaultGrouping: defaultGrouping,
    countWords: COUNT_WORDS,
    toast: toast,
    setView: setView,
    playProgram: playProgram,
    stopAll: stopAll,
    clampBpm: clampBpm,
    getView: function () { return view; },
    state: function () { return S; },
    applyPreset: applyPreset,
    padMix: padMix,
    setPadLook: function (v) { if (S.padLook === v) return; S.padLook = v; save(); mixWas = padMix(); renderUi(); applyLand(); scheduleFit(); },
    togglePlay: togglePlay,
    setBpm: setBpm,
    bandRole: bandRole,
    showSheet: showSheet,
    closeSheet: closeSheet,
    isPro: isPro,
    showPaywall: showPaywall
  });

  // 시험용
  window.__rh = { band: band, bandRole: bandRole, skins: SKINS, applyTheme: applyTheme, engine: engine, state: function () { return S; }, setMeter: setMeter, setBpm: setBpm, renderViewMode: function () { renderViewMode(); }, renderUi: function () { renderUi(); }, log: function () { return LOG; }, renderLog: function () { renderLog(); } };
})();
