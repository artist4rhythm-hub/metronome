/* 리듬 하우스 메트로놈 — 연주 모드 (v1.13.0)
   곡마다 이름 · 빠르기 · 박자를 칸에 담아 두고, 연주하면서 칸을 눌러 다음 곡 박으로 넘어감.
   · 멈춰 있을 때: 누르면 바로 바뀜
   · 재생 중: 다음 마디 첫 박부터 바뀜 (박이 끊기지 않음)
   · 합주 리더: 누르면 방의 모든 기기가 다음 마디부터 함께 바뀜 / 참가자: 리더를 따라감
   · 저장: localStorage 'rhm.sets.v1' — 세트리스트 3개까지 무료 */
(function () {
  'use strict';
  const RH = window.RH, T = window.RHT || function (s) { return s; };
  if (!RH || !document.getElementById('viewPlay')) return;
  const $ = function (id) { return document.getElementById(id); };
  const KEY = 'rhm.sets.v1', FREE_SETS = 3, MAX_SONGS = 60;
  const S = RH.state;

  function clean(d) {
    const out = { cur: 0, sets: [] };
    try {
      (d && Array.isArray(d.sets) ? d.sets : []).slice(0, 40).forEach(function (st) {
        const songs = (st && Array.isArray(st.songs) ? st.songs : []).slice(0, MAX_SONGS).map(function (g) {
          return { name: String(g.name || '').slice(0, 24), bpm: RH.clampBpm(Number(g.bpm) || 96), beats: Math.min(16, Math.max(1, g.beats | 0 || 4)), unit: g.unit === 8 ? 8 : 4 };
        });
        out.sets.push({ name: String((st && st.name) || '').slice(0, 24), songs: songs });
      });
      out.cur = Math.min(Math.max(0, d.cur | 0), Math.max(0, out.sets.length - 1));
    } catch (e) { /* 기본값 */ }
    if (!out.sets.length) out.sets.push({ name: T('세트 ') + '1', songs: [] });
    return out;
  }
  let D;
  try { D = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { D = clean(null); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* 무시 */ } }
  const P = { active: -1, queued: -1, edit: false, form: null, delArm: 0 };
  function set() { return D.sets[D.cur]; }
  function isOn() { return S().ui === 'play' && RH.getView() === 'home'; }

  function mk(tag, cls, text) { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; }

  function renderNow() {
    const s = S(), g = set().songs[P.active];
    $('ppName').textContent = g ? (g.name || T('이름 없는 곡')) : T('곡을 골라 주세요');
    $('ppBpm').textContent = s.bpm;
    $('ppMeter').textContent = s.beats + '/' + s.unit;
    const dots = $('ppDots');
    if (dots.children.length !== s.beats) { dots.textContent = ''; for (let i = 0; i < s.beats; i++) dots.appendChild(mk('i')); }
    const playing = RH.engine.playing, role = RH.bandRole();
    $('ppPlay').classList.toggle('playing', playing);
    $('ppPlay').setAttribute('aria-label', playing ? T('멈춤') : T('재생'));
    $('ppHint').textContent = role === 'member' ? T('합주 중에는 리더가 곡을 넘겨요') : role === 'leader' ? T('곡을 누르면 모두 다음 마디부터 함께 넘어가요') : playing ? T('곡을 누르면 다음 마디부터 넘어가요') : T('곡을 누르면 바로 바뀌어요');
  }
  function render() {
    if (!isOn()) return;
    const sets = $('ppSets'); sets.textContent = '';
    D.sets.forEach(function (st, i) {
      const b = mk('button', 'pp-set', st.name || (T('세트 ') + (i + 1)));
      b.type = 'button'; b.setAttribute('aria-pressed', String(i === D.cur));
      b.addEventListener('click', function () { if (D.cur === i) return; D.cur = i; P.active = -1; P.queued = -1; RH.engine.queued = null; save(); render(); });
      sets.appendChild(b);
    });
    const add = mk('button', 'pp-set pp-add', '+'); add.type = 'button'; add.setAttribute('aria-label', T('새 세트'));
    add.addEventListener('click', function () {
      if (D.sets.length >= FREE_SETS && !RH.isPro()) { RH.showPaywall('sets'); return; }
      openForm({ kind: 'set', index: -1 });
    });
    sets.appendChild(add);
    $('ppEdit').textContent = P.edit ? T('완료') : T('편집');
    $('ppEdit').setAttribute('aria-pressed', String(P.edit));
    $('ppTools').hidden = !P.edit;
    $('ppDelSet').hidden = D.sets.length < 2;
    $('ppDelSet').textContent = P.delArm ? T('한 번 더 누르면 지워요') : T('세트 지우기');
    const grid = $('ppGrid'); grid.textContent = '';
    grid.classList.toggle('editing', P.edit);
    set().songs.forEach(function (g, i) {
      const b = mk('button', 'pp-tile' + (i === P.active ? ' on' : '') + (i === P.queued ? ' nx' : '')); b.type = 'button'; b.dataset.i = i;
      b.appendChild(mk('span', 'pp-n', String(i + 1)));
      b.appendChild(mk('span', 'pp-t', g.name || T('이름 없는 곡')));
      const row = mk('span', 'pp-r'); row.appendChild(mk('span', 'pp-b', String(g.bpm))); row.appendChild(mk('span', 'pp-m', g.beats + '/' + g.unit)); b.appendChild(row);
      if (P.edit) b.appendChild(mk('span', 'pp-pen', T('고치기')));
      b.addEventListener('click', function () { if (P.edit) openForm({ kind: 'song', index: i }); else pick(i); });
      grid.appendChild(b);
    });
    if (set().songs.length < MAX_SONGS) {
      const plus = mk('button', 'pp-tile pp-plus'); plus.type = 'button';
      plus.appendChild(mk('span', 'pp-plus-i', '+')); plus.appendChild(mk('span', 'pp-plus-t', T('곡 추가')));
      plus.addEventListener('click', function () { openForm({ kind: 'song', index: -1 }); });
      grid.appendChild(plus);
    }
    renderNow();
  }
  function mark() {
    const tiles = $('ppGrid').querySelectorAll('.pp-tile[data-i]');
    for (let i = 0; i < tiles.length; i++) { tiles[i].classList.toggle('on', i === P.active); tiles[i].classList.toggle('nx', i === P.queued); }
    renderNow();
  }

  // 곡 누르기
  function pick(i) {
    const g = set().songs[i]; if (!g) return;
    const role = RH.bandRole(), eng = RH.engine;
    if (role === 'member') { RH.toast(T('합주 중에는 리더가 곡을 넘겨요')); return; }
    if (eng.playing && !role && !eng.program) {
      if (i === P.active && P.queued < 0) return;
      P.queued = i; mark();
      eng.queued = function () { P.active = i; P.queued = -1; RH.applyPreset(g.bpm, g.beats, g.unit); mark(); };
      return;
    }
    P.active = i; P.queued = -1;
    RH.applyPreset(g.bpm, g.beats, g.unit);
    mark();
  }

  // 박에 맞춰 깜빡임
  let lastDot = null;
  RH.onBeat = function (ev) {
    if (!isOn() || ev.pulse == null) return;
    const dots = $('ppDots').children, d = dots[ev.pulse];
    if (lastDot && lastDot !== d) lastDot.className = '';
    if (d) { d.className = ev.pulse === 0 ? 'on first' : 'on'; lastDot = d; }
    if (Number($('ppBpm').textContent) !== S().bpm || dots.length !== S().beats) renderNow();
    if (ev.level === 0) return;
    const cls = ev.pulse === 0 ? 'bt1' : 'bt';
    const now = $('ppNow'); now.classList.remove('bt', 'bt1'); void now.offsetWidth; now.classList.add(cls);
    const el = P.active >= 0 ? $('ppGrid').querySelector('.pp-tile[data-i="' + P.active + '"]') : null;
    if (el) { el.classList.remove('bt', 'bt1'); void el.offsetWidth; el.classList.add(cls); }
  };
  const prevPlay = RH.onPlayState;
  RH.onPlayState = function (p, prog) {
    if (prevPlay) prevPlay(p, prog);
    if (!p) { if (P.queued >= 0) { P.queued = -1; } if (lastDot) { lastDot.className = ''; lastDot = null; } }
    if (isOn()) mark();
  };

  // 곡 · 세트 고치는 시트
  const meterSel = $('padMeter');
  RH.METERS.forEach(function (m) { const o = mk('option', '', m[0] + '/' + m[1]); o.value = m[0] + '/' + m[1]; meterSel.appendChild(o); });
  function openForm(f) {
    P.form = f;
    const isSet = f.kind === 'set', g = !isSet && f.index >= 0 ? set().songs[f.index] : null, s = S();
    $('padTitle').textContent = isSet ? (f.index >= 0 ? T('세트 이름 바꾸기') : T('새 세트')) : (g ? T('곡 고치기') : T('새 곡'));
    $('padNameL').textContent = isSet ? T('세트 이름') : T('곡 이름');
    $('padSongFields').hidden = isSet;
    $('padName').value = isSet ? (f.index >= 0 ? D.sets[f.index].name : T('세트 ') + (D.sets.length + 1)) : (g ? g.name : '');
    $('padBpm').value = g ? g.bpm : s.bpm;
    const mv = g ? g.beats + '/' + g.unit : s.beats + '/' + s.unit;
    if (![].some.call(meterSel.options, function (o) { return o.value === mv; })) { const o = mk('option', '', mv); o.value = mv; meterSel.appendChild(o); }
    meterSel.value = mv;
    $('padDel').hidden = isSet || !g;
    RH.showSheet('sheetPad');
    setTimeout(function () { try { $('padName').focus(); $('padName').select(); } catch (e) { /* 무시 */ } }, 60);
  }
  $('padForm').addEventListener('submit', function (e) {
    e.preventDefault();
    const f = P.form; if (!f) return;
    const name = $('padName').value.trim().slice(0, 24);
    if (f.kind === 'set') {
      if (f.index >= 0) D.sets[f.index].name = name || D.sets[f.index].name;
      else { D.sets.push({ name: name || (T('세트 ') + (D.sets.length + 1)), songs: [] }); D.cur = D.sets.length - 1; P.active = -1; P.queued = -1; RH.engine.queued = null; P.edit = false; }
    } else {
      const mm = meterSel.value.split('/'), g = { name: name, bpm: RH.clampBpm(Number($('padBpm').value) || S().bpm), beats: Math.min(16, Math.max(1, mm[0] | 0 || 4)), unit: Number(mm[1]) === 8 ? 8 : 4 };
      if (f.index >= 0) set().songs[f.index] = g; else set().songs.push(g);
    }
    save(); RH.closeSheet(); render();
  });
  $('padDel').addEventListener('click', function () {
    const f = P.form; if (!f || f.kind !== 'song' || f.index < 0) return;
    set().songs.splice(f.index, 1);
    if (P.active === f.index) P.active = -1; else if (P.active > f.index) P.active--;
    P.queued = -1; RH.engine.queued = null;
    save(); RH.closeSheet(); render();
  });
  $('ppEdit').addEventListener('click', function () { P.edit = !P.edit; P.delArm = 0; render(); });
  $('ppRename').addEventListener('click', function () { openForm({ kind: 'set', index: D.cur }); });
  let armT = 0;
  $('ppDelSet').addEventListener('click', function () {
    if (D.sets.length < 2) return;
    if (!P.delArm) { P.delArm = 1; render(); clearTimeout(armT); armT = setTimeout(function () { P.delArm = 0; if (isOn()) render(); }, 3000); return; }
    clearTimeout(armT); P.delArm = 0;
    D.sets.splice(D.cur, 1); D.cur = Math.max(0, D.cur - 1); P.active = -1; P.queued = -1; RH.engine.queued = null; P.edit = false;
    save(); render();
  });
  $('ppPlay').addEventListener('click', function () { RH.togglePlay(); });

  const vp = $('viewPlay'), homeEl = $('viewHome');
  [].forEach.call(document.querySelectorAll('#ppLook [data-pl]'), function (b) { b.addEventListener('click', function () { RH.setPadLook(b.dataset.pl); }); });
  RH.padSync = function () {
    const on = isOn(), mix = on && RH.padMix(), root = document.documentElement;
    // 섞어 보기: 패드를 홈 화면 오른쪽 칸으로 옮김 / 아니면 제자리(따로 한 화면)
    if (mix && vp.parentNode !== homeEl) homeEl.appendChild(vp);
    if (!mix && vp.parentNode === homeEl) homeEl.parentNode.insertBefore(vp, $('viewSongs'));
    vp.classList.toggle('in-home', mix);
    root.classList.toggle('pad-mix', mix);
    if (RH.getView() === 'home') homeEl.hidden = on && !mix;
    vp.hidden = !on;
    root.classList.toggle('land-other', RH.getView() !== 'home' || (on && !mix)); // 가로 화면에서는 다른 화면들처럼 넓게
    const lk = S().padLook || 'basic';
    [].forEach.call(document.querySelectorAll('#ppLook [data-pl]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.pl === lk)); });
    if (on) render();
  };
  RH.padSync();
  window.__rhPad = { data: function () { return D; }, state: P, pick: pick, render: render };
})();
