/* 리듬 하우스 메트로놈 — 합주 모드 (여러 기기 박 맞추기)

   원리
   1) 시계 맞추기: 따라가는 기기가 리더에게 "지금 몇 시?"를 여러 번 묻고(4개 시각 교환, NTP 방식),
      왕복이 가장 빨랐던 답들만 골라 리더 시계와의 차이(offset)를 구합니다.
   2) 미래 시각 약속: 리더는 "공통 시계로 몇 시 몇 초에 몇 번째 박, 몇 BPM"이라는 시간표(seg)를 보냅니다.
      메시지가 조금 늦게 와도 약속한 시각 전에만 오면 모든 기기가 같은 순간에 칩니다.
      템포 · 박자를 바꾸면 "다음 마디 첫 박부터" 새 시간표가 시작됩니다.

   연결 방식
   - Firebase 실시간 데이터베이스 (js/firebase-config.js에 설정을 넣으면): 서로 다른 기기끼리
   - 같은 기기 시험 모드 (설정 전): 같은 브라우저의 다른 창끼리 (BroadcastChannel) */
(function (global) {
  'use strict';

  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const params = new URLSearchParams(global.location.search);
  const SKEW = Number(params.get('syncskew') || 0); // 시험용: 이 기기 시계를 일부러 어긋나게
  // v1.7.1: performance.timeOrigin은 iOS 15부터라, 없으면 지금 시각으로 한 번 계산해 둠 (iOS 14 이하 대비)
  const ORIGIN = (typeof performance.timeOrigin === 'number' && isFinite(performance.timeOrigin) && performance.timeOrigin > 0)
    ? performance.timeOrigin : Date.now() - performance.now();
  const localNow = function () { return ORIGIN + performance.now() + SKEW; };
  const uid0 = function () { let s = ''; for (let i = 0; i < 20; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; };
  // v1.8.0: 방 번호는 숫자 4자리 (1000~9999) — 키패드로 4번만 누르면 들어감. 예전 6자리 영문 코드 링크도 계속 받음
  const makeCode = function () { return String(1000 + Math.floor(Math.random() * 9000)); };
  const makeLegacyCode = function () { let s = ''; for (let i = 0; i < 6; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return s; };
  const normCode = function (c) {
    c = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return /^[0-9]{4}$/.test(c) || /^[A-Z0-9]{6}$/.test(c) ? c : '';
  };
  const STALE = 12 * 3600 * 1000; // 리더가 떠난 지 12시간 지난 방 번호는 다른 리더가 다시 쓸 수 있음

  /* ---------- 같은 Wi-Fi 찾기 ----------
     휴대폰 브라우저 · 앱은 주변 기기를 직접 찾을 수 없어서, "밖에서 보이는 인터넷 주소(IP)"가 같은 기기끼리 묶음.
     같은 Wi-Fi에 붙은 기기들은 공유기 하나를 거쳐 나가서 이 주소가 같음.
     주소 그대로는 저장하지 않고, 되돌릴 수 없는 짧은 값(해시)으로 바꿔서 그 값 아래에만 방 번호를 적어 둠. */
  const NET_OVERRIDE = params.get('net'); // 시험용
  const hash64 = function (str, seed) {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  };
  const netId = function (ip) { const k = 'rhm-net-v1|' + ip; return 'n' + hash64(k, 7) + hash64(k, 1931).slice(0, 7); };
  const fetchText = function (url, ms) {
    return new Promise(function (resolve) {
      let done = false;
      const t = setTimeout(function () { if (!done) { done = true; resolve(''); } }, ms);
      try {
        fetch(url, { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.ok ? r.text() : ''; })
          .then(function (x) { if (!done) { done = true; clearTimeout(t); resolve(String(x || '').trim()); } }, function () { if (!done) { done = true; clearTimeout(t); resolve(''); } });
      } catch (e) { done = true; clearTimeout(t); resolve(''); }
    });
  };
  let netCache = null, netAt = 0, netBusy = null;
  async function netKeys() {
    if (NET_OVERRIDE) return [netId('test|' + NET_OVERRIDE)];
    if (netCache && Date.now() - netAt < 60000) return netCache;
    if (netBusy) return netBusy;
    netBusy = (async function () {
      const v4p = fetchText('https://api.ipify.org', 3000).then(function (x) { return x || fetchText('https://ipv4.icanhazip.com', 3000); });
      const v6p = fetchText('https://api6.ipify.org', 3000);
      const res = await Promise.all([v4p, v6p]);
      const keys = [];
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(res[0])) keys.push(netId(res[0]));
      // IPv6는 기기마다 끝자리가 달라서, 같은 공유기 구간(앞 4묶음 = /64)으로 묶음
      if (/^[0-9a-f:]+$/i.test(res[1]) && res[1].indexOf(':') > 0) {
        let parts = res[1].toLowerCase().split('::');
        const head = parts[0] ? parts[0].split(':') : [];
        const tail = parts.length > 1 && parts[1] ? parts[1].split(':') : [];
        const full = head.concat(new Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), tail);
        keys.push(netId(full.slice(0, 4).map(function (x) { return parseInt(x || '0', 16).toString(16); }).join(':') + '::/64'));
      }
      netCache = keys; netAt = Date.now(); netBusy = null;
      return keys;
    })();
    return netBusy;
  }

  /* ---------- 연결 1: Firebase 실시간 데이터베이스 ----------
     모듈 방식 SDK(js/vendor/fb)를 씀. 로그인은 팝업 · 리다이렉트용 숨은 창을 띄우지 않는 방식으로 초기화해서
     아이폰 · 안드로이드 앱(Capacitor) 안에서도 멈추지 않음 */
  let FB = null;
  async function loadFB() {
    if (FB) return FB;
    const base = new URL('js/vendor/fb/', document.baseURI).href;
    const mods = await Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-auth.js'),
      import(base + 'firebase-database.js')
    ]);
    FB = { app: mods[0], auth: mods[1], db: mods[2] };
    return FB;
  }
  function FirebaseBus(cfg, emu) {
    this.cfg = cfg; this.emu = emu; this.room = null; this.subs = [];
  }
  FirebaseBus.prototype.kind = 'firebase';
  FirebaseBus.prototype.init = async function () {
    if (this.db) return this.uid;
    const F = await loadFB();
    const A = F.auth, D = F.db;
    let app = F.app.getApps().find(function (x) { return x.name === 'rhm-sync'; });
    let auth;
    if (!app) {
      app = F.app.initializeApp(this.cfg, 'rhm-sync');
      auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence, A.inMemoryPersistence] });
      if (this.emu) A.connectAuthEmulator(auth, 'http://' + this.emu.auth, { disableWarnings: true });
    } else auth = A.getAuth(app);
    const db = D.getDatabase(app, this.cfg.databaseURL);
    if (this.emu && !db._rhEmu) { D.connectDatabaseEmulator(db, this.emu.dbHost, this.emu.dbPort); db._rhEmu = true; }
    const cred = await A.signInAnonymously(auth);
    this.uid = cred.user.uid;
    this.db = db;
    this.D = D;
    return this.uid;
  };
  FirebaseBus.prototype.ref = function (p) { return this.D.ref(this.db, 'rooms/' + this.code + (p ? '/' + p : '')); };
  FirebaseBus.prototype.create = async function (code, meta) {
    this.code = code;
    const uid = this.uid;
    let reused = false, stale = false;
    // 빈 번호 · 내가 리더인 번호 · 내가 처음 연 번호(지금 리더가 없을 때) · 12시간 넘게 비어 있던 번호면 씀
    const r = await this.D.runTransaction(this.ref('meta'), function (cur) {
      if (!cur) { reused = false; return meta; }
      const old = Date.now() - (cur.created || 0) > STALE;
      const mine = cur.leader === uid || (cur.owner === uid && !cur.leaderOnline);
      if (mine || (!cur.leaderOnline && old)) { reused = true; stale = !mine; return meta; }
      return undefined;
    });
    if (!r.committed) throw new Error('code-taken');
    if (reused) {
      // 남아 있던 기록 정리 (내 방이었으면 지금 들어와 있는 기기는 그대로 둠)
      const D = this.D;
      try {
        const snap = await D.get(this.ref());
        const v = snap.val() || {};
        const jobs = [];
        if (stale) Object.keys(v.members || {}).forEach((u) => { if (u !== uid) jobs.push(D.remove(this.ref('members/' + u))); });
        Object.keys(v.ping || {}).forEach((u) => { if (stale || !(v.members || {})[u]) jobs.push(D.remove(this.ref('ping/' + u))); });
        Object.keys(v.pong || {}).forEach((u) => { if (stale || !(v.members || {})[u]) jobs.push(D.remove(this.ref('pong/' + u))); });
        if (v.state) jobs.push(D.remove(this.ref('state')));
        await Promise.all(jobs);
      } catch (e) { /* 정리 실패는 무시 */ }
    }
  };
  // 서버 보안 규칙이 1.8.0용으로 바뀌었는지 (4자리 방 읽기가 되는지). 예전 규칙이면 예전 6자리 코드로 방을 만듦
  FirebaseBus.prototype.rulesOk = async function () {
    if (this._rulesOk) return true;
    try { await this.D.get(this.D.ref(this.db, 'rooms/0000/meta')); this._rulesOk = true; return true; }
    catch (e) { return false; }
  };
  FirebaseBus.prototype.memberCount = async function (code) {
    try { const s = await this.D.get(this.D.ref(this.db, 'rooms/' + code + '/members')); return Object.keys(s.val() || {}).length; } catch (e) { return 0; }
  };
  FirebaseBus.prototype.peek = async function (code) {
    try { const s = await this.D.get(this.D.ref(this.db, 'rooms/' + code + '/meta')); return s.val(); } catch (e) { return null; }
  };
  // 방 상태를 계속 지켜봄 (최근 방 카드: 리더가 방을 열면 바로 보이게)
  FirebaseBus.prototype.watchMeta = function (code, fn) {
    return this.D.onValue(this.D.ref(this.db, 'rooms/' + code + '/meta'), function (s) { fn(s.val()); }, function () { fn(null); });
  };
  /* 같은 Wi-Fi 방 목록 */
  FirebaseBus.prototype.announce = async function (keys, info) {
    const D = this.D, code = this.code;
    this.lobbyRefs = (this.lobbyRefs || []);
    for (let i = 0; i < keys.length; i++) {
      const r = D.ref(this.db, 'lobby/' + keys[i] + '/' + code);
      try {
        D.onDisconnect(r).remove();
        await D.set(r, { leader: this.uid, title: info.title, ts: D.serverTimestamp() });
        if (this.lobbyRefs.indexOf(r.toString()) < 0) this.lobbyRefs.push(r.toString());
        this.lobbyKeys = keys;
      } catch (e) { /* 규칙 거절 등 — 목록에만 안 뜸 */ }
    }
    // 잠깐 끊겼다 다시 붙으면(onDisconnect로 지워졌으니) 다시 올림
    if (!this._connUn) {
      const self = this; let first = true;
      this._connUn = D.onValue(D.ref(this.db, '.info/connected'), function (s) {
        if (first) { first = false; return; }
        if (s.val() === true && self.code && self.lobbyKeys && self._lobbyInfo) self.announce(self.lobbyKeys, self._lobbyInfo);
      });
    }
    this._lobbyInfo = info;
  };
  FirebaseBus.prototype.unannounce = async function () {
    const D = this.D, code = this.code;
    const keys = this.lobbyKeys || [];
    this.lobbyKeys = null; this._lobbyInfo = null;
    if (this._connUn) { try { this._connUn(); } catch (e) { /* 무시 */ } this._connUn = null; }
    for (let i = 0; i < keys.length; i++) {
      const r = D.ref(this.db, 'lobby/' + keys[i] + '/' + code);
      try { D.onDisconnect(r).cancel(); await D.remove(r); } catch (e) { /* 무시 */ }
    }
  };
  FirebaseBus.prototype.watchLobby = function (keys, fn) {
    const D = this.D, db = this.db, lists = {};
    const uns = keys.map(function (k) {
      return D.onValue(D.ref(db, 'lobby/' + k), function (s) {
        lists[k] = s.val() || {};
        const out = {};
        Object.keys(lists).forEach(function (kk) { Object.keys(lists[kk]).forEach(function (code) { const e = lists[kk][code]; if (e && (!out[code] || (e.ts || 0) > (out[code].ts || 0))) out[code] = e; }); });
        fn(out);
      }, function () { fn({}); });
    });
    return function () { uns.forEach(function (u) { try { u(); } catch (e) { /* 무시 */ } }); };
  };
  FirebaseBus.prototype.exists = async function (code) {
    this.code = code;
    const s = await this.D.get(this.ref('meta'));
    return s.exists();
  };
  FirebaseBus.prototype.open = function (code, h) {
    this.code = code;
    const self = this, D = this.D;
    this.subs = [];
    const on = function (path, fn, ev) {
      const r = self.ref(path);
      const un = ev === 'added' ? D.onChildAdded(r, fn) : ev === 'changed' ? D.onChildChanged(r, fn) : D.onValue(r, fn);
      self.subs.push(un);
    };
    on('meta', function (s) { h.meta(s.val()); });
    on('state', function (s) { h.state(s.val()); });
    on('members', function (s) { h.members(s.val() || {}); });
    on('pong/' + this.uid, function (s) { const v = s.val(); if (v) h.pong(v); });
    // 리더일 때만 의미 있음: 따라가는 기기들의 질문
    on('ping', function (s) { h.ping(s.key, s.val()); }, 'added');
    on('ping', function (s) { h.ping(s.key, s.val()); }, 'changed');
  };
  FirebaseBus.prototype.setMember = function (info) {
    const D = this.D;
    const r = this.ref('members/' + this.uid);
    D.onDisconnect(r).remove();
    D.onDisconnect(this.ref('ping/' + this.uid)).remove();
    D.onDisconnect(this.ref('pong/' + this.uid)).remove();
    return D.set(r, info);
  };
  FirebaseBus.prototype.updateMember = function (patch) { return this.D.update(this.ref('members/' + this.uid), patch); };
  FirebaseBus.prototype.leaderPresence = function () {
    // 리더 연결이 끊기면 서버가 알아서 leaderOnline=false로 바꿔 둠 → 다른 기기가 이어받음
    this.D.onDisconnect(this.ref('meta/leaderOnline')).set(false);
    return this.D.update(this.ref('meta'), { leader: this.uid, leaderOnline: true });
  };
  FirebaseBus.prototype.setMeta = function (patch) { return this.D.update(this.ref('meta'), patch); };
  FirebaseBus.prototype.claim = async function () {
    const uid = this.uid;
    const r = await this.D.runTransaction(this.ref('meta'), function (cur) {
      if (!cur) return undefined;
      if (cur.leaderOnline && cur.leader !== uid) return undefined;
      cur.leader = uid; cur.leaderOnline = true;
      return cur;
    });
    return r.committed;
  };
  FirebaseBus.prototype.setState = function (st) { return this.D.set(this.ref('state'), st); };
  FirebaseBus.prototype.ping = function (msg) { return this.D.set(this.ref('ping/' + this.uid), msg); };
  FirebaseBus.prototype.pong = function (to, msg) { return this.D.set(this.ref('pong/' + to), msg); };
  FirebaseBus.prototype.close = async function (removeRoom) {
    (this.subs || []).forEach(function (un) { try { un(); } catch (e) { /* 무시 */ } });
    this.subs = [];
    if (!this.code) return;
    const D = this.D;
    try {
      D.onDisconnect(this.ref('members/' + this.uid)).cancel();
      D.onDisconnect(this.ref('meta/leaderOnline')).cancel();
      if (this.lobbyKeys) await this.unannounce();
      if (removeRoom) await D.remove(this.ref());
      else {
        await D.remove(this.ref('members/' + this.uid));
        await D.remove(this.ref('ping/' + this.uid));
        await D.remove(this.ref('pong/' + this.uid));
      }
    } catch (e) { /* 이미 닫힘 */ }
    this.code = null;
  };

  /* ---------- 연결 2: 같은 기기 시험 모드 (다른 창끼리) ---------- */
  function LocalBus() { this.uid = uid0(); }
  LocalBus.prototype.kind = 'local';
  LocalBus.prototype.init = async function () { return this.uid; };
  LocalBus.prototype._store = function () { try { return JSON.parse(localStorage.getItem('rhm.sync.local.' + this.code) || 'null'); } catch (e) { return null; } };
  LocalBus.prototype._save = function (room) { try { localStorage.setItem('rhm.sync.local.' + this.code, JSON.stringify(room)); } catch (e) { /* 무시 */ } };
  LocalBus.prototype._send = function (msg) {
    // 실제 네트워크처럼 20~70ms 늦게 도착하게 흉내
    const ch = this.ch;
    setTimeout(function () { try { ch.postMessage(msg); } catch (e) { /* 닫힘 */ } }, 20 + Math.random() * 50);
  };
  LocalBus.prototype._room = function (fn) {
    const room = this._store() || { meta: null, state: null, members: {} };
    fn(room);
    this._save(room);
    this._send({ type: 'room', room: room });
    this._apply(room);
  };
  LocalBus.prototype._apply = function (room) {
    if (!this.h) return;
    this.h.meta(room.meta); this.h.state(room.state); this.h.members(room.members || {});
  };
  LocalBus.prototype.create = async function (code, meta) {
    this.code = code;
    if (this._store()) throw new Error('code-taken');
    this._save({ meta: meta, state: null, members: {} });
  };
  LocalBus.prototype.exists = async function (code) { this.code = code; return !!this._store(); };
  LocalBus.prototype.rulesOk = async function () { return true; };
  LocalBus.prototype.memberCount = async function (code) { try { const r = JSON.parse(localStorage.getItem('rhm.sync.local.' + code) || 'null'); return Object.keys((r && r.members) || {}).length; } catch (e) { return 0; } };
  LocalBus.prototype.peek = async function (code) { try { const r = JSON.parse(localStorage.getItem('rhm.sync.local.' + code) || 'null'); return r && r.meta; } catch (e) { return null; } };
  LocalBus.prototype.watchMeta = function (code, fn) {
    const self = this; let last = '';
    const tick = function () { self.peek(code).then(function (m) { const k = JSON.stringify(m); if (k !== last) { last = k; fn(m); } }); };
    tick(); const t = setInterval(tick, 1500);
    return function () { clearInterval(t); };
  };
  // 시험 모드: 같은 브라우저 = 같은 Wi-Fi로 침
  LocalBus.prototype.announce = async function (keys, info) {
    this.lobbyKeys = keys;
    try { const L = JSON.parse(localStorage.getItem('rhm.sync.lobby') || '{}'); L[this.code] = { leader: this.uid, title: info.title, ts: Date.now() }; localStorage.setItem('rhm.sync.lobby', JSON.stringify(L)); } catch (e) { /* 무시 */ }
  };
  LocalBus.prototype.unannounce = async function () {
    this.lobbyKeys = null;
    try { const L = JSON.parse(localStorage.getItem('rhm.sync.lobby') || '{}'); delete L[this.code]; localStorage.setItem('rhm.sync.lobby', JSON.stringify(L)); } catch (e) { /* 무시 */ }
  };
  LocalBus.prototype.watchLobby = function (keys, fn) {
    let last = '';
    const tick = function () {
      let L = {}; try { L = JSON.parse(localStorage.getItem('rhm.sync.lobby') || '{}'); } catch (e) { /* 무시 */ }
      Object.keys(L).forEach(function (c) { let r = null; try { r = JSON.parse(localStorage.getItem('rhm.sync.local.' + c) || 'null'); } catch (e) { /* 무시 */ } if (!r || !r.meta || !r.meta.leaderOnline) delete L[c]; });
      const k = JSON.stringify(L); if (k !== last) { last = k; fn(L); }
    };
    tick(); const t = setInterval(tick, 1500);
    return function () { clearInterval(t); };
  };
  LocalBus.prototype.open = function (code, h) {
    this.code = code; this.h = h;
    const self = this;
    this.ch = new BroadcastChannel('rhm-sync-' + code);
    this.ch.onmessage = function (e) {
      const m = e.data;
      if (m.type === 'room') self._apply(m.room);
      else if (m.type === 'ping') h.ping(m.from, m.msg);
      else if (m.type === 'pong' && m.to === self.uid) h.pong(m.msg);
    };
    this._apply(this._store() || { meta: null, state: null, members: {} });
    this._beat = setInterval(function () { self._room(function (r) { if (r.members[self.uid]) r.members[self.uid].seen = Date.now(); }); }, 2000);
    global.addEventListener('pagehide', this._bye = function () { self.close(false); });
  };
  LocalBus.prototype.setMember = function (info) { const u = this.uid; this._room(function (r) { r.members[u] = Object.assign({ seen: Date.now() }, info); }); };
  LocalBus.prototype.updateMember = function (patch) { const u = this.uid; this._room(function (r) { if (r.members[u]) Object.assign(r.members[u], patch); }); };
  LocalBus.prototype.leaderPresence = function () { const u = this.uid; this._room(function (r) { r.meta.leader = u; r.meta.leaderOnline = true; }); };
  LocalBus.prototype.setMeta = function (patch) { this._room(function (r) { Object.assign(r.meta, patch); }); };
  LocalBus.prototype.claim = async function () {
    const u = this.uid; let ok = false;
    this._room(function (r) { if (r.meta && !r.meta.leaderOnline) { r.meta.leader = u; r.meta.leaderOnline = true; ok = true; } });
    return ok;
  };
  LocalBus.prototype.setState = function (st) { this._room(function (r) { r.state = st; }); };
  LocalBus.prototype.ping = function (msg) { this._send({ type: 'ping', from: this.uid, msg: msg }); };
  LocalBus.prototype.pong = function (to, msg) { this._send({ type: 'pong', to: to, msg: msg }); };
  LocalBus.prototype.close = async function (removeRoom) {
    const u = this.uid;
    clearInterval(this._beat);
    if (this.code && this.lobbyKeys) await this.unannounce();
    if (this.code && this.ch) {
      if (removeRoom) { try { localStorage.removeItem('rhm.sync.local.' + this.code); } catch (e) { /* 무시 */ } this._send({ type: 'room', room: { meta: null, state: null, members: {} } }); }
      else this._room(function (r) { delete r.members[u]; if (r.meta && r.meta.leader === u) r.meta.leaderOnline = false; });
    }
    const ch = this.ch;
    setTimeout(function () { try { ch && ch.close(); } catch (e) { /* 무시 */ } }, 200);
    if (this._bye) global.removeEventListener('pagehide', this._bye);
    this.h = null; this.code = null; this.ch = null;
  };

  /* ---------- 합주 관리 ---------- */
  function Sync() {
    this.role = null;      // 'leader' | 'member' | null
    this.code = null;
    this.offset = 0;       // 공통 시계 = 이 기기 시계 + offset (ms)
    this.target = 0;
    this.samples = [];
    this.err = null;       // 맞춤 정확도 추정 (ms)
    this.rtt = null;
    this.meta = null; this.state = null; this.members = {};
    this.handlers = {};
    this.seq = 0;
    this.joinedAt = 0;
    const cfg = global.RH_FIREBASE;
    const host = global.location.hostname;
    if (params.get('emu') === '1' && (host === 'localhost' || host === '127.0.0.1')) {
      this.bus = new FirebaseBus({ apiKey: 'demo-key', projectId: 'demo-rhm', databaseURL: 'http://127.0.0.1:9000?ns=demo-rhm-default-rtdb', appId: 'demo' },
        { auth: '127.0.0.1:9099', dbHost: '127.0.0.1', dbPort: 9000 });
    } else if (cfg && cfg.databaseURL) {
      this.bus = new FirebaseBus(cfg, null);
    } else {
      this.bus = new LocalBus();
    }
    this.kind = this.bus.kind;
  }
  Sync.prototype.on = function (ev, fn) { this.handlers[ev] = fn; };
  // v1.8.1: 참가 기기 목록에 버전이 보이게, 역할 칸에 버전을 함께 적음 (예: "m1.8.1"). 1.8.0 이하는 "member" / "leader"
  Sync.prototype._role = function (k) {
    const v = String(this.ver || '');
    return /^[0-9]+\.[0-9]+\.[0-9]+$/.test(v) && v.length <= 9 ? k + v : (k === 'l' ? 'leader' : 'member');
  };
  Sync.prototype.emit = function (ev, a) { const f = this.handlers[ev]; if (f) try { f(a); } catch (e) { console.error(e); } };
  Sync.prototype.now = function () { return localNow() + this.offset; };
  Sync.prototype.localNow = localNow;
  // 공통 시계(ms) → 이 기기의 performance.now() 기준(ms)
  Sync.prototype.toPerf = function (shared) { return shared - this.offset - ORIGIN - SKEW; };
  Sync.prototype.active = function () { return !!this.role; };

  Sync.prototype._handlers = function () {
    const self = this;
    return {
      meta: function (m) {
        const prev = self.meta;
        self.meta = m;
        if (!self.role) return;
        if (!m) { self.emit('closed', RHT('리더가 합주를 끝냈어요')); self.leave(true); return; }
        if (m.leader === self.bus.uid && self.role !== 'leader') self._becomeLeader();
        else if (m.leader !== self.bus.uid && self.role === 'leader') { self.role = 'member'; self.emit('role', 'member'); self._startPinging(); }
        if (!m.leaderOnline && self.role === 'member') self._maybeClaim();
        if (!prev || prev.leader !== m.leader || prev.leaderOnline !== m.leaderOnline) self.emit('meta', m);
      },
      state: function (st) {
        if (!self.role || !st) return;
        if (self.state && st.seq != null && self.state.seq != null && st.seq < self.state.seq && self.role === 'leader') return;
        self.state = st;
        self.emit('state', st);
      },
      members: function (mm) { self.members = mm; self.emit('members', mm); },
      ping: function (from, msg) {
        if (self.role !== 'leader' || !msg || from === self.bus.uid) return;
        const t1 = self.now();
        self.bus.pong(from, { t0: msg.t0, n: msg.n, t1: t1, t2: self.now() });
      },
      pong: function (msg) { self._onPong(msg); }
    };
  };

  // opts.want: 쓰고 싶은 번호 (다음에도 이 번호로 열기) — 다른 리더가 쓰고 있으면 새 번호
  Sync.prototype.create = async function (name, opts) {
    opts = opts || {};
    await this.bus.init();
    const modern = await this.bus.rulesOk();
    this.legacy = !modern;
    const gen = modern ? makeCode : makeLegacyCode;
    const want = modern && /^[0-9]{4}$/.test(opts.want || '') ? opts.want : '';
    let code = want || gen(), tries = 0;
    this.gotWanted = false;
    for (;;) {
      try {
        const meta = { leader: this.bus.uid, leaderOnline: true, created: Date.now(), v: modern ? 2 : 1 };
        if (modern) { meta.title = String(opts.title || name || '').slice(0, 24); meta.owner = this.bus.uid; }
        await this.bus.create(code, meta);
        this.gotWanted = !!want && code === want;
        break;
      } catch (e) {
        if (++tries > 8) throw e;
        code = gen();
      }
    }
    this.code = code; this.role = 'leader'; this.offset = 0; this.target = 0; this.err = 0; this.rtt = 0;
    this.joinedAt = Date.now();
    this.bus.open(code, this._handlers());
    await this.bus.setMember({ name: name, joined: this.joinedAt, role: this._role('l'), err: 0 });
    await this.bus.leaderPresence();
    this.emit('role', 'leader');
    return code;
  };

  Sync.prototype.join = async function (code, name) {
    code = normCode(code);
    if (!code) throw new Error('no-room');
    await this.bus.init();
    if (!(await this.bus.exists(code))) throw new Error('no-room');
    // 리더도 참가자도 없이 남은 방(갑자기 끊긴 뒤 남은 기록)에는 들어가지 않음
    const m = await this.bus.peek(code);
    if (m && m.leaderOnline === false && !(await this.bus.memberCount(code))) throw new Error('no-room');
    this.code = code; this.role = 'member'; this.samples = []; this.err = null;
    this.joinedAt = Date.now();
    this.bus.open(code, this._handlers());
    await this.bus.setMember({ name: name, joined: this.joinedAt, role: this._role('m'), err: -1 });
    this.emit('role', 'member');
    this._startPinging();
    return code;
  };

  Sync.prototype.leave = async function (silent) {
    const wasLeader = this.role === 'leader';
    clearInterval(this._pingTimer); clearInterval(this._slew); clearTimeout(this._claimT);
    this._pingTimer = this._slew = null;
    // 리더가 나가면: 남은 기기 중 가장 먼저 들어온 기기에게 넘기고, 아무도 없으면 방 정리
    let removeRoom = false;
    if (wasLeader) {
      const others = Object.keys(this.members || {}).filter((u) => u !== this.bus.uid)
        .sort((a, b) => (this.members[a].joined || 0) - (this.members[b].joined || 0));
      if (others.length) { try { await this.bus.setMeta({ leader: others[0], leaderOnline: false }); } catch (e) { /* 무시 */ } }
      else removeRoom = true;
    }
    this.role = null;
    await this.bus.close(removeRoom);
    this.code = null; this.state = null; this.meta = null; this.members = {};
    this.offset = 0; this.target = 0; this.samples = [];
    if (!silent) this.emit('left');
    this.emit('role', null);
  };

  /* 리더 이어받기: 리더 연결이 끊기면 가장 먼저 들어온 기기가 맡음 */
  Sync.prototype._maybeClaim = function () {
    const self = this;
    clearTimeout(this._claimT);
    this._claimT = setTimeout(async function () {
      if (!self.role || !self.meta || self.meta.leaderOnline) return;
      const mine = self.bus.uid;
      const ids = Object.keys(self.members || {}).filter((u) => u !== self.meta.leader)
        .sort((a, b) => (self.members[a].joined || 0) - (self.members[b].joined || 0));
      // 지정받았거나(손으로 넘김) 가장 먼저 들어온 기기면 맡기
      if (self.meta.leader === mine || ids[0] === mine) {
        try { if (await self.bus.claim()) self._becomeLeader(); } catch (e) { /* 다른 기기가 먼저 맡음 */ }
      }
    }, 1500 + Math.random() * 500);
  };
  Sync.prototype._becomeLeader = function () {
    if (this.role === 'leader') return;
    clearInterval(this._pingTimer); this._pingTimer = null;
    this.role = 'leader';
    // 지금까지 맞춘 offset을 그대로 고정 → 시간표의 기준 시계가 바뀌지 않음
    this.target = this.offset; this.err = 0;
    this.bus.leaderPresence();
    this.bus.updateMember({ role: this._role('l'), err: 0 });
    this.emit('role', 'leader');
  };

  /* 시계 맞추기 */
  Sync.prototype._startPinging = function () {
    const self = this;
    let n = 0, burst = 0;
    clearInterval(this._pingTimer);
    const fire = function () {
      if (self.role !== 'member') return;
      self._pending = self._pending || {};
      n++;
      self._pending[n] = localNow();
      self.bus.ping({ t0: self._pending[n], n: n });
    };
    // 처음에는 0.15초마다 20번, 그 뒤로는 5초마다 3번씩
    this._pingTimer = setInterval(function () {
      burst++;
      if (burst <= 20 || burst % 33 < 3) fire();
    }, 150);
    fire();
    clearInterval(this._slew);
    // 갑자기 크게 바꾸지 않고 조금씩 따라감 (최대 1초에 4ms)
    this._slew = setInterval(function () {
      const d = self.target - self.offset;
      if (Math.abs(d) > 200) self.offset = self.target;
      else self.offset += Math.max(-1, Math.min(1, d));
    }, 250);
  };
  Sync.prototype._onPong = function (m) {
    const t3 = localNow();
    if (!this._pending || this._pending[m.n] == null || this._pending[m.n] !== m.t0) return;
    delete this._pending[m.n];
    const delay = (t3 - m.t0) - (m.t2 - m.t1);
    const off = ((m.t1 - m.t0) + (m.t2 - t3)) / 2;
    this.samples.push({ off: off, delay: delay, at: t3 });
    if (this.samples.length > 40) this.samples.shift();
    const best = this.samples.slice().sort((a, b) => a.delay - b.delay).slice(0, Math.max(3, Math.ceil(this.samples.length / 4)));
    const offs = best.map((s) => s.off).sort((a, b) => a - b);
    const med = offs[Math.floor(offs.length / 2)];
    const first = this.err == null;
    this.target = med;
    if (first || this.samples.length <= 6) this.offset = med;
    // 정확도: 고른 답들 사이의 흩어짐 (왕복이 빠를수록, 고를수록 작음)
    const spread = (offs[offs.length - 1] - offs[0]) / 2;
    this.rtt = best[0].delay;
    this.err = Math.max(1, Math.round(Math.min(spread, best[0].delay / 2)));
    if (this.samples.length % 5 === 0 || first) {
      this.bus.updateMember({ err: this.err, rtt: Math.round(this.rtt) });
      this.emit('clock', { err: this.err, rtt: this.rtt, offset: this.offset });
    }
  };

  /* 리더: 상태 보내기 */
  Sync.prototype.publish = function (st) {
    if (this.role !== 'leader') return;
    st.seq = ++this.seq + Math.floor(Date.now() / 1000) * 1000;
    st.by = this.bus.uid;
    this.state = st;
    this.bus.setState(JSON.parse(JSON.stringify(st)));
  };
  Sync.prototype.isReady = function () {
    if (this.role === 'leader') return true;
    return this.role === 'member' && this.samples.length >= 6;
  };

  /* 같은 Wi-Fi · 최근 방 (합주 시작 전 화면) */
  Sync.prototype.netKeys = netKeys;
  Sync.prototype.announce = async function (title) {
    if (this.role !== 'leader' || !this.code || !/^[0-9]{4}$/.test(this.code)) return false;
    const keys = this.kind === 'local' ? ['local'] : await netKeys();
    if (!keys.length || this.role !== 'leader') return false;
    await this.bus.announce(keys, { title: String(title || '').slice(0, 24) });
    return true;
  };
  Sync.prototype.unannounce = function () { return this.bus.lobbyKeys ? this.bus.unannounce() : Promise.resolve(); };
  Sync.prototype.watchLobby = async function (fn) {
    await this.bus.init();
    const keys = this.kind === 'local' ? ['local'] : await netKeys();
    if (!keys.length) { fn(null); return function () { /* 없음 */ }; }
    const self = this;
    return this.bus.watchLobby(keys, function (all) {
      const now = Date.now(), out = [];
      Object.keys(all || {}).forEach(function (code) {
        const e = all[code];
        if (!e || !/^[0-9]{4}$/.test(code) || (e.ts && now - e.ts > STALE) || e.leader === self.bus.uid) return;
        out.push({ code: code, title: e.title || '', ts: e.ts || 0 });
      });
      out.sort(function (a, b) { return b.ts - a.ts; });
      fn(out);
    });
  };
  Sync.prototype.watchRoom = async function (code, fn) {
    await this.bus.init();
    return this.bus.watchMeta(code, fn);
  };

  global.RHSync = { create: function () { return new Sync(); }, makeCode: makeCode, normCode: normCode };
})(window);
