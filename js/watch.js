/* 리듬 하우스 메트로놈 — 애플워치 다리 (v1.13.0)
   아이폰 앱(Capacitor) 안에서만 움직여요. 웹에서는 아무 일도 하지 않아요.
   아이폰 → 워치 : 지금 상태(재생 여부 · 빠르기 · 박자 · 첫 박 시각 · 곡 목록)
   워치 → 아이폰 : 시작/멈춤 · 빠르기 · 곡 넘기기                                  */
(function () {
  'use strict';
  const RH = window.RH;
  if (!RH || !RH.engine) return;
  const eng = RH.engine;
  function port() {
    const w = window.webkit && window.webkit.messageHandlers;
    return (w && w.rhWatch) || null;
  }
  const TEST = !!window.__rhWatchTest;      // 시험용: window.__rhWatchOut 에 쌓음
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  if (!port() && !TEST && !NATIVE) return;   // 웹에서는 여기서 끝

  const S = RH.state;
  let t0 = 0, iv = 0, lastSig = '', lastSent = 0;

  function songs() {
    const p = window.__rhPad; if (!p) return { list: [], cur: -1, nx: -1, set: '' };
    const d = p.data(), st = d.sets[d.cur] || { songs: [], name: '' };
    return {
      list: st.songs.slice(0, 60).map(function (g) { return { n: g.name || '', b: g.bpm, m: g.beats + '/' + g.unit }; }),
      cur: p.state.active, nx: p.state.queued, set: st.name || ''
    };
  }
  function snapshot() {
    const s = S(), g = songs(), playing = !!eng.playing;
    return {
      v: 1, p: playing, bpm: s.bpm, n: s.beats, u: s.unit,
      iv: playing && iv ? Math.round(iv * 100) / 100 : Math.round(6000000 / s.bpm) / 100,
      t0: playing ? Math.round(t0) : 0,
      songs: g.list, cur: g.cur, nx: g.nx, set: g.set,
      role: RH.bandRole() || '', pro: RH.isPro ? !!RH.isPro() : true,
      lang: window.RHLANG || 'ko', ts: Date.now()
    };
  }
  function sig(o) { return [o.p, o.bpm, o.n, o.u, o.cur, o.nx, o.set, o.role, o.pro, o.lang, JSON.stringify(o.songs)].join('|'); }
  function send(force) {
    const o = snapshot(), sg = sig(o);
    if (!force && sg === lastSig) return;
    lastSig = sg; lastSent = Date.now();
    if (TEST) { (window.__rhWatchOut = window.__rhWatchOut || []).push(o); return; }
    const pt = port(); if (!pt) { lastSig = ''; return; }   // 다리가 아직 안 붙었으면 다음에 다시
    try { pt.postMessage(o); } catch (e) { /* 무시 */ }
  }

  // 첫 박이 스피커에서 나는 시각(휴대폰 시계 기준)을 잡아 둠 — 화면이 꺼져 있어도 잡힘
  const prevSched = eng.onSchedule;
  eng.onSchedule = function (ev) {
    if (prevSched) prevSched(ev);
    if (!ev || ev.pulse !== 0 || ev.countIn || !eng.ctx) return;
    const ctx = eng.ctx;
    const lat = (ctx.outputLatency || ctx.baseLatency || 0) + (S().offset || 0) / 1000;
    const nt0 = Date.now() + (ev.time + lat - ctx.currentTime) * 1000;
    const niv = ev.bpm ? 60000 / ev.bpm : 0;
    const changed = !t0 || !iv || Math.abs(niv - iv) > 0.01;
    t0 = nt0; iv = niv;
    // 빠르기가 바뀌었거나 4초가 지났으면 워치 시계를 다시 맞춤
    if (changed || Date.now() - lastSent > 4000) setTimeout(function () { send(true); }, 0);
  };

  const prevPlay = RH.onPlayState;
  RH.onPlayState = function (p, prog) {
    if (prevPlay) prevPlay(p, prog);
    if (!p) { t0 = 0; iv = 0; }
    setTimeout(function () { send(true); }, 30);
  };
  setInterval(function () { send(false); }, 500);

  // 워치에서 온 명령
  window.RH_watch = function (m) {
    if (!m || typeof m !== 'object') return false;
    const role = RH.bandRole();
    if (m.cmd === 'hello') { send(true); return true; }
    if (m.cmd === 'toggle') {
      if (typeof m.want === 'boolean' && m.want === !!eng.playing) { send(true); return true; }
      Promise.resolve(RH.togglePlay()).then(function () { setTimeout(function () { send(true); }, 60); });
      return true;
    }
    if (m.cmd === 'bpm') {
      if (role === 'member') { send(true); return true; }
      const v = Number(m.v); if (!isFinite(v)) return false;
      RH.setBpm(v); send(false); return true;
    }
    if (m.cmd === 'song') {
      const p = window.__rhPad, i = m.i | 0;
      if (!p || role === 'member') { send(true); return true; }
      p.pick(i); setTimeout(function () { send(true); }, 30); return true;
    }
    return false;
  };
  setTimeout(function () { send(true); }, 800);
})();
