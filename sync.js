// 九炼成钢 Day 09 · 平安夜黑客松 · 双端实时同步核心（Supabase 云同步 + 本地多标签页离线双引擎）
// 零第三方 SDK 依赖，支持 GitHub Pages 纯静态直连，国内微信/4G/5G 秒开

(function (global) {
  'use strict';

  const D = global.HACKATHON_DATA;
  const CFG = global.HACKATHON_CONFIG || {};

  const LOCAL_STATE_KEY = 'jlcg_day09_dual_state_v3';
  const LOCAL_HTML_PREFIX = 'jlcg_day09_work_detail_v3_';
  const CLOUD_OVERRIDE_KEY = 'jlcg_day09_supabase_override_v1';
  const TEACHER_SESSION_KEY = 'jlcg_day09_teacher_pass_v1';
  const STUDENT_SESSION_KEY = 'jlcg_day09_student_session_v1';
  const BC_CHANNEL_NAME = 'jlcg_day09_sync_channel_v3';

  const DEFAULT_TEACHER_HASH =
    CFG.teacherPasscodeHash || 'ea61a04ad4f9efbc88479348bb8cbe7923f33a9bf78abb3f87c341f249574100';

  // ==================== 纯原生 SHA-256（兼容 https / http / file:// 全环境） ====================
  function sha256Hex(asciiStr) {
    const bytes = new TextEncoder().encode(String(asciiStr));
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const bitLen = bytes.length * 8;
    const totalLen = (((bytes.length + 9 + 63) >> 6) << 6);
    const buf = new Uint8Array(totalLen);
    buf.set(bytes);
    buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(totalLen - 4, bitLen >>> 0, false);

    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let off = 0; off < totalLen; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map((v) => v.toString(16).padStart(8, '0')).join('');
  }

  // ==================== 无碰撞错位排布算法（14 人盲盒零撞车） ====================
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createDerangement(ids) {
    if (ids.length < 2) return ids.slice();
    for (let attempt = 0; attempt < 250; attempt++) {
      const cand = shuffle(ids);
      if (cand.every((id, idx) => id !== ids[idx])) return cand;
    }
    return ids.slice(1).concat(ids[0]);
  }

  function buildBalancedFormatDeck(count) {
    const deck = [];
    for (let i = 0; i < count; i++) deck.push(D.formats[i % D.formats.length].id);
    return shuffle(deck);
  }

  function generatePredrawnDeck() {
    const ids = D.students.map((s) => s.id);
    const problemOrder = createDerangement(ids);
    const formatDeck = buildBalancedFormatDeck(ids.length);
    const eggOrder = shuffle(ids.map((_, i) => D.eveEggs[i % D.eveEggs.length]));
    const deck = {};
    ids.forEach((sid, idx) => {
      deck[sid] = {
        problemOwnerId: problemOrder[idx],
        formatId: formatDeck[idx],
        eveEgg: eggOrder[idx]
      };
    });
    return deck;
  }

  // ==================== 默认数据结构与老版本平滑迁移 ====================
  function createDefaultRoom(roomId) {
    const mode = 'swap';
    return {
      roomId: roomId || CFG.roomId || 'day09-2026',
      studentPasscode: String(CFG.defaultStudentPasscode || 'qieman1224'),
      activeTab: 'overview',
      drawMode: mode,
      drawOpen: true,
      submitOpen: true,
      voteOpen: true,
      revealAllRanks: false,
      maxVotes: Number(CFG.defaultMaxVotes) || 3,
      battleSeconds: 100 * 60,
      battleRunning: false,
      battleEndsAt: null,
      pitchOrder: D.students.map((s) => s.id),
      pitchIndex: 0,
      pitchDone: {},
      revealedRanks: { 1: false, 2: false, 3: false },
      customCards: {},
      judgeScores: {},
      manualVotes: {},
      predrawnDeck: generatePredrawnDeck()
    };
  }

  function createDefaultSnapshot(roomId) {
    return {
      mode: 'local',
      connected: true,
      cloudError: '',
      lastSyncAt: Date.now(),
      room: createDefaultRoom(roomId),
      draws: {},
      submissions: {},
      votes: []
    };
  }

  function migrateLegacyV2IfNeeded(defSnap) {
    try {
      const legacyRaw = localStorage.getItem('jlcg_day09_hackathon_v2');
      if (!legacyRaw) return defSnap;
      const old = JSON.parse(legacyRaw);
      if (!old || typeof old !== 'object') return defSnap;
      const r = defSnap.room;
      if (old.tab) r.activeTab = old.tab;
      if (old.customCards) r.customCards = old.customCards;
      if (Array.isArray(old.pitchOrder) && old.pitchOrder.length) r.pitchOrder = old.pitchOrder;
      if (typeof old.pitchIndex === 'number') r.pitchIndex = old.pitchIndex;
      if (old.pitchDone) r.pitchDone = old.pitchDone;
      if (old.revealedRanks) r.revealedRanks = old.revealedRanks;
      if (typeof old.battleSeconds === 'number') r.battleSeconds = old.battleSeconds;
      if (old.assignments && typeof old.assignments === 'object') {
        Object.entries(old.assignments).forEach(([sid, a]) => {
          if (a && a.problemOwnerId) {
            defSnap.draws[sid] = {
              studentId: sid,
              problemOwnerId: a.problemOwnerId,
              formatId: a.formatId || 'game',
              eveEgg: a.eveEgg || D.eveEggs[0],
              drawnBy: 'teacher',
              updatedAt: new Date().toISOString()
            };
          }
        });
      }
      if (old.urls || old.submitted) {
        D.students.forEach((s) => {
          const u = (old.urls && old.urls[s.id]) || '';
          const sub = Boolean((old.submitted && old.submitted[s.id]) || u);
          if (sub || u) {
            defSnap.submissions[s.id] = {
              studentId: s.id,
              workTitle: '',
              workUrl: u,
              workNote: '',
              hasHtml: false,
              hasHandoff: false,
              submitted: sub,
              updatedAt: new Date().toISOString()
            };
          }
        });
      }
      if (old.scores && typeof old.scores === 'object') {
        Object.entries(old.scores).forEach(([sid, sc]) => {
          if (!sc) return;
          if (sc.judge !== '' && sc.judge != null) r.judgeScores[sid] = sc.judge;
          if (sc.votes !== '' && sc.votes != null) r.manualVotes[sid] = sc.votes;
        });
      }
    } catch (_) {}
    return defSnap;
  }

  // ==================== 云端配置读取 ====================
  function getCloudCredentials() {
    let override = null;
    try {
      const raw = localStorage.getItem(CLOUD_OVERRIDE_KEY);
      if (raw) override = JSON.parse(raw);
    } catch (_) {}
    const url = String((override && override.supabaseUrl) || CFG.supabaseUrl || '').trim().replace(/\/+$/, '');
    const anonKey = String((override && override.supabaseAnonKey) || CFG.supabaseAnonKey || '').trim();
    const roomId = String((override && override.roomId) || CFG.roomId || 'day09-2026').trim();
    return {
      roomId,
      supabaseUrl: url,
      supabaseAnonKey: anonKey,
      isConfigured: Boolean(url && anonKey && /^https?:\/\//i.test(url))
    };
  }

  // ==================== 核心实例状态 ====================
  const maxRedraws = 2;
  const roster = new Set(D.students.map(s => s.id));
  let drawRevision = 0;
  let roomRevision = 0;
  let creds = getCloudCredentials();
  let snapshot = loadLocalSnapshot();
  const listeners = new Set();
  let bc = null;
  let ws = null;
  let wsHeartbeatTimer = null;
  let wsReconnectTimer = null;
  let pollTimer = null;
  let pullDebounceTimer = null;
  let isPulling = false;
  let pullAgain = false;

  function loadLocalSnapshot() {
    const def = createDefaultSnapshot(creds.roomId);
    try {
      const raw = localStorage.getItem(LOCAL_STATE_KEY);
      const parsed = raw ? JSON.parse(raw) : migrateLegacyV2IfNeeded(def);
      if (parsed.room?.roomId && parsed.room.roomId !== creds.roomId) return def;
      const draws = {};
      for (const sid of roster) {
        const record = parsed.draws?.[sid];
        if (!validPick(sid, record)) continue;
        draws[sid] = record.firstAt && Array.isArray(record.history) ? record : addPick(sid, record);
      }
      return {
        mode: creds.isConfigured ? 'cloud' : 'local',
        connected: !creds.isConfigured,
        cloudError: '',
        lastSyncAt: Date.now(),
        room: { ...def.room, ...parsed.room, drawMode: 'swap' },
        draws,
        submissions: parsed.submissions || {},
        votes: Array.isArray(parsed.votes) ? parsed.votes : []
      };
    } catch (_) {
      return def;
    }
  }

  function persistLocalSnapshot(broadcast) {
    try {
      const payload = JSON.stringify({
        room: snapshot.room,
        draws: snapshot.draws,
        submissions: snapshot.submissions,
        votes: snapshot.votes,
        ts: Date.now()
      });
      localStorage.setItem(LOCAL_STATE_KEY, payload);
      if (broadcast && bc) {
        bc.postMessage({ type: 'SYNC_SNAPSHOT', ts: Date.now() });
      }
    } catch (_) {}
  }

  function notify() {
    snapshot.lastSyncAt = Date.now();
    listeners.forEach((fn) => {
      try { fn(snapshot); } catch (err) { console.error('[HackathonSync listener]', err); }
    });
  }

  // ==================== 口令鉴权 ====================
  function getCachedTeacherPass() {
    try {
      return localStorage.getItem(TEACHER_SESSION_KEY) || '';
    } catch (_) {
      return '';
    }
  }

  function isTeacherAuthed() {
    const pass = getCachedTeacherPass();
    if (!pass) return false;
    return sha256Hex(pass) === DEFAULT_TEACHER_HASH;
  }

  async function verifyTeacherPass(inputPass) {
    const trimmed = String(inputPass || '').trim();
    if (!trimmed) return false;
    const localMatch = sha256Hex(trimmed) === DEFAULT_TEACHER_HASH;
    if (creds.isConfigured) {
      try {
        const res = await sbFetch('/rest/v1/rpc/verify_hackathon_teacher', {
          method: 'POST',
          body: JSON.stringify({ p_room_id: creds.roomId, p_pass: trimmed })
        });
        if (res.ok) {
          const ok = await res.json();
          if (ok === true) {
            try { localStorage.setItem(TEACHER_SESSION_KEY, trimmed); } catch (_) {}
            // 若云端房间尚未初始化 predrawn_deck，顺手补齐
            ensureCloudRoomInitialized(trimmed).catch(() => {});
            return true;
          }
          if (ok === false && !localMatch) return false;
        }
      } catch (_) {}
    }
    if (localMatch) {
      try { localStorage.setItem(TEACHER_SESSION_KEY, trimmed); } catch (_) {}
      return true;
    }
    return false;
  }

  function logoutTeacher() {
    try { localStorage.removeItem(TEACHER_SESSION_KEY); } catch (_) {}
  }

  function getStudentSession() {
    try {
      const raw = localStorage.getItem(STUDENT_SESSION_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && obj.studentId && D.students.some((s) => s.id === obj.studentId)) return obj;
      return null;
    } catch (_) {
      return null;
    }
  }

  function loginStudent(studentId, inputPass) {
    const stu = D.students.find((s) => s.id === studentId);
    if (!stu) throw new Error('请选择你的姓名');
    const expected = String(snapshot.room.studentPasscode || CFG.defaultStudentPasscode || 'qieman1224').trim();
    const given = String(inputPass || '').trim();
    if (!given || given !== expected) {
      throw new Error('课堂口令不正确，请看老师大屏上的口令');
    }
    const sess = { studentId: stu.id, loginAt: Date.now() };
    try { localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(sess)); } catch (_) {}
    return sess;
  }

  function logoutStudent() {
    try { localStorage.removeItem(STUDENT_SESSION_KEY); } catch (_) {}
  }

  // ==================== Supabase REST & Realtime 适配层 ====================
  function sbHeaders(extra, includeTeacherKey) {
    const h = Object.assign(
      {
        apikey: creds.supabaseAnonKey,
        Authorization: `Bearer ${creds.supabaseAnonKey}`,
        'Content-Type': 'application/json'
      },
      extra || {}
    );
    if (includeTeacherKey) {
      const tp = getCachedTeacherPass();
      if (tp) h['x-teacher-pass'] = tp;
    }
    return h;
  }

  function sbFetch(path, opts, includeTeacherKey) {
    const options = Object.assign({}, opts || {});
    options.headers = sbHeaders(options.headers, includeTeacherKey);
    return fetch(`${creds.supabaseUrl}${path}`, options);
  }

  function mapRoomFromDb(row) {
    const def = createDefaultRoom(creds.roomId);
    if (!row) return def;
    const deck = row.predrawn_deck && Object.keys(row.predrawn_deck).length === D.students.length
      ? row.predrawn_deck
      : def.predrawnDeck;
    return {
      roomId: row.room_id || def.roomId,
      studentPasscode: row.student_passcode != null ? String(row.student_passcode) : def.studentPasscode,
      activeTab: row.active_tab || def.activeTab,
      drawMode: 'swap',
      drawOpen: row.draw_open !== false,
      submitOpen: row.submit_open !== false,
      voteOpen: row.vote_open !== false,
      revealAllRanks: Boolean(row.reveal_all_ranks),
      maxVotes: Number(row.max_votes) || 3,
      battleSeconds: typeof row.battle_seconds === 'number' ? row.battle_seconds : 6000,
      battleRunning: Boolean(row.battle_running),
      battleEndsAt: row.battle_ends_at ? Number(row.battle_ends_at) : null,
      pitchOrder: Array.isArray(row.pitch_order) && row.pitch_order.length ? row.pitch_order : def.pitchOrder,
      pitchIndex: typeof row.pitch_index === 'number' ? row.pitch_index : 0,
      pitchDone: row.pitch_done || {},
      revealedRanks: Object.assign({ 1: false, 2: false, 3: false }, row.revealed_ranks || {}),
      customCards: row.custom_cards || {},
      judgeScores: row.judge_scores || {},
      manualVotes: row.manual_votes || {},
      predrawnDeck: deck
    };
  }

  function mapRoomPatchToDb(patch) {
    const map = {
      studentPasscode: 'student_passcode',
      activeTab: 'active_tab',
      drawMode: 'draw_mode',
      drawOpen: 'draw_open',
      submitOpen: 'submit_open',
      voteOpen: 'vote_open',
      revealAllRanks: 'reveal_all_ranks',
      maxVotes: 'max_votes',
      battleSeconds: 'battle_seconds',
      battleRunning: 'battle_running',
      battleEndsAt: 'battle_ends_at',
      pitchOrder: 'pitch_order',
      pitchIndex: 'pitch_index',
      pitchDone: 'pitch_done',
      revealedRanks: 'revealed_ranks',
      customCards: 'custom_cards',
      judgeScores: 'judge_scores',
      manualVotes: 'manual_votes',
      predrawnDeck: 'predrawn_deck'
    };
    const out = { updated_at: new Date().toISOString() };
    Object.keys(patch).forEach((k) => {
      if (map[k]) out[map[k]] = patch[k];
    });
    return out;
  }

  async function ensureCloudRoomInitialized(teacherPass) {
    if (!creds.isConfigured) return;
    const tp = teacherPass || getCachedTeacherPass();
    if (!tp) return;
    const rid = encodeURIComponent(creds.roomId);
    const res = await sbFetch(`/rest/v1/hackathon_room?room_id=eq.${rid}&select=room_id,predrawn_deck,draw_mode`);
    if (!res.ok) return;
    const rows = await res.json();
    if (!rows.length) {
      const initRow = Object.assign(
        { room_id: creds.roomId },
        mapRoomPatchToDb(snapshot.room)
      );
      await fetch(`${creds.supabaseUrl}/rest/v1/hackathon_room`, {
        method: 'POST',
        headers: Object.assign(sbHeaders({ Prefer: 'resolution=merge-duplicates' }, false), { 'x-teacher-pass': tp }),
        body: JSON.stringify(initRow)
      });
    } else if (!rows[0].predrawn_deck || Object.keys(rows[0].predrawn_deck).length < D.students.length) {
      const deck = generatePredrawnDeck();
      await fetch(`${creds.supabaseUrl}/rest/v1/hackathon_room?room_id=eq.${rid}`, {
        method: 'PATCH',
        headers: Object.assign(sbHeaders({}, false), { 'x-teacher-pass': tp }),
        body: JSON.stringify({ predrawn_deck: deck, updated_at: new Date().toISOString() })
      });
    }
  }

  async function pullCloudSnapshot() {
    if (!creds.isConfigured) return;
    if (isPulling) { pullAgain = true; return; }
    isPulling = true;
    const revision = drawRevision;
    const beforeRoom = roomRevision;
    const rid = encodeURIComponent(creds.roomId);
    try {
      const [rRes, dRes, sRes, vRes] = await Promise.all([
        sbFetch(`/rest/v1/hackathon_room?room_id=eq.${rid}&select=*`),
        sbFetch(`/rest/v1/hackathon_draws?room_id=eq.${rid}&select=*`),
        sbFetch(`/rest/v1/hackathon_submissions?room_id=eq.${rid}&select=student_id,work_title,work_url,work_note,has_html,has_handoff,submitted,updated_at`),
        sbFetch(`/rest/v1/hackathon_votes?room_id=eq.${rid}&select=voter_id,target_id`)
      ]);

      if (!rRes.ok || !dRes.ok || !sRes.ok || !vRes.ok) {
        const errTxt = await rRes.text().catch(() => '');
        snapshot.mode = 'cloud';
        snapshot.connected = false;
        snapshot.cloudError = `云端表未就绪 (${rRes.status})，请在 Supabase 执行初始化 SQL`;
        if (errTxt) console.warn('[HackathonSync pull]', errTxt);
        notify();
        return;
      }

      const [rRows, dRows, sRows, vRows] = await Promise.all([
        rRes.json(), dRes.json(), sRes.json(), vRes.json()
      ]);

      snapshot.mode = 'cloud';
      snapshot.connected = true;
      snapshot.cloudError = '';
      if (rRows.length > 0) {
        if (beforeRoom === roomRevision) snapshot.room = mapRoomFromDb(rRows[0]);
      } else if (isTeacherAuthed()) {
        ensureCloudRoomInitialized().catch(() => {});
      }

      if (revision === drawRevision) snapshot.draws = readDrawRows(dRows || []);

      const nextSubs = {};
      (sRows || []).forEach((s) => {
        nextSubs[s.student_id] = {
          studentId: s.student_id,
          workTitle: s.work_title || '',
          workUrl: s.work_url || '',
          workNote: s.work_note || '',
          hasHtml: Boolean(s.has_html),
          hasHandoff: Boolean(s.has_handoff),
          submitted: Boolean(s.submitted),
          updatedAt: s.updated_at
        };
      });
      snapshot.submissions = nextSubs;

      snapshot.votes = (vRows || []).map((v) => ({
        voterId: v.voter_id,
        targetId: v.target_id
      }));

      persistLocalSnapshot(false);
      notify();
    } catch (err) {
      snapshot.mode = 'cloud';
      snapshot.connected = false;
      snapshot.cloudError = '网络连接波动，正在自动重连…';
      notify();
    } finally {
      isPulling = false;
      if (pullAgain) {
        pullAgain = false;
        scheduleCloudPull(40);
      }
    }
  }

  function scheduleCloudPull(delayMs) {
    clearTimeout(pullDebounceTimer);
    pullDebounceTimer = setTimeout(() => pullCloudSnapshot(), delayMs || 100);
  }

  function stopCloudRealtime() {
    clearInterval(wsHeartbeatTimer);
    clearTimeout(wsReconnectTimer);
    clearInterval(pollTimer);
    wsHeartbeatTimer = null;
    wsReconnectTimer = null;
    pollTimer = null;
    if (ws) {
      try { ws.onclose = null; ws.close(); } catch (_) {}
      ws = null;
    }
  }

  function startCloudRealtime() {
    stopCloudRealtime();
    if (!creds.isConfigured) return;

    pullCloudSnapshot();

    // 稳健兜底：页面可见时每 3.5 秒轻量拉取一次（仅 ~2KB），防止现场防火墙拦截 WebSocket
    pollTimer = setInterval(() => {
      if (document.visibilityState !== 'hidden') pullCloudSnapshot();
    }, 3500);

    try {
      const wsBase = creds.supabaseUrl.replace(/^http/i, 'ws');
      const wsUrl = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(creds.supabaseAnonKey)}&vsn=1.0.0`;
      ws = new WebSocket(wsUrl);
      let ref = 1;

      ws.onopen = () => {
        const joinMsg = {
          topic: 'realtime:public:hackathon',
          event: 'phx_join',
          payload: {
            config: {
              broadcast: { self: false },
              presence: { key: '' },
              postgres_changes: [
                { event: '*', schema: 'public', table: 'hackathon_room' },
                { event: '*', schema: 'public', table: 'hackathon_draws' },
                { event: '*', schema: 'public', table: 'hackathon_submissions' },
                { event: '*', schema: 'public', table: 'hackathon_votes' }
              ]
            }
          },
          ref: String(ref++)
        };
        ws.send(JSON.stringify(joinMsg));
        wsHeartbeatTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref++) }));
          }
        }, 25000);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.event === 'postgres_changes') {
            scheduleCloudPull(80);
          }
        } catch (_) {}
      };

      ws.onclose = () => {
        clearInterval(wsHeartbeatTimer);
        if (creds.isConfigured) {
          wsReconnectTimer = setTimeout(startCloudRealtime, 4000);
        }
      };
    } catch (_) {}
  }

  // ==================== 本地多标签页广播通道 ====================
  function initLocalSync() {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel(BC_CHANNEL_NAME);
        bc.onmessage = () => {
          if (!creds.isConfigured) {
            snapshot = loadLocalSnapshot();
            notify();
          }
        };
      } catch (_) {}
    }
    global.addEventListener('storage', (ev) => {
      if (ev.key === LOCAL_STATE_KEY && !creds.isConfigured) {
        snapshot = loadLocalSnapshot();
        notify();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && creds.isConfigured) {
        pullCloudSnapshot();
      }
    });
  }

  // ==================== 业务写入动作（云端 + 本地乐观更新） ====================
  async function updateRoom(patch) {
    if ('drawMode' in patch) patch.drawMode = 'swap';
    // Never present a local-only pause as a successful lock on students' phones.
    if (creds.isConfigured && ['drawOpen','activeTab','pitchDone','battleSeconds','submitOpen','voteOpen'].some(k => k in patch)) {
      const res = await sbFetch('/rest/v1/hackathon_room?room_id=eq.' + encodeURIComponent(creds.roomId), {
        method: 'PATCH', headers: { Prefer: 'return=representation' },
        body: JSON.stringify(mapRoomPatchToDb(patch))
      }, true);
      if (!res.ok || !(await res.json()).length) throw new Error('课堂设置没有保存，请检查网络和老师登录状态。');
      roomRevision++;
      Object.assign(snapshot.room, patch);
      persistLocalSnapshot(true);
      notify();
      scheduleCloudPull(100);
      return snapshot.room;
    }
    Object.assign(snapshot.room, patch);
    persistLocalSnapshot(true);
    notify();

    if (creds.isConfigured) {
      const rid = encodeURIComponent(creds.roomId);
      const bodyObj = Object.assign({ room_id: creds.roomId }, mapRoomPatchToDb(snapshot.room));
      const res = await sbFetch(
        `/rest/v1/hackathon_room?on_conflict=room_id`,
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(bodyObj)
        },
        true
      );
      if (!res.ok) {
        // 兼容 PATCH
        await sbFetch(
          `/rest/v1/hackathon_room?room_id=eq.${rid}`,
          { method: 'PATCH', body: JSON.stringify(mapRoomPatchToDb(patch)) },
          true
        );
      }
    }
    return snapshot.room;
  }

  // A teacher deals the first hand. Students can INSERT but cannot UPDATE a
  // draw in Supabase. Each redraw therefore has its own immutable slot under
  // the existing (room_id, student_id) primary key. The initial timestamp
  // scopes both slots to this deal, including across refreshes and devices.

  function validPick(sid, pick) {
    return pick && roster.has(pick.problemOwnerId) && sid !== pick.problemOwnerId &&
      D.formats.some(f => f.id === pick.formatId);
  }

  function slotKey(sid, firstAt, attempt) {
    return `${sid}~${Date.parse(firstAt)}~${attempt}`;
  }

  function addPick(sid, pick, previous) {
    const history = previous ? previous.history.concat({
      problemOwnerId: previous.problemOwnerId, formatId: previous.formatId, eveEgg: previous.eveEgg
    }) : [];
    return {
      ...pick, studentId: sid, firstAt: previous?.firstAt || pick.updatedAt,
      history, redraws: history.length
    };
  }

  function readDrawRows(rows) {
    const byKey = new Map(rows.map(row => [row.student_id, row]));
    const draws = {};
    for (const sid of roster) {
      let key = sid;
      for (let i = 0; i <= maxRedraws; i++) {
        const row = byKey.get(key);
        if (!row) break;
        const pick = {
          problemOwnerId: row.problem_owner_id, formatId: row.format_id,
          eveEgg: row.eve_egg, drawnBy: row.drawn_by, updatedAt: new Date(row.updated_at).toISOString()
        };
        const last = draws[sid];
        if (!validPick(sid, pick) || (last && [last, ...last.history].some(d =>
          d.problemOwnerId === pick.problemOwnerId || d.formatId === pick.formatId))) break;
        draws[sid] = addPick(sid, pick, last);
        key = slotKey(sid, draws[sid].firstAt, i + 1);
      }
    }
    return draws;
  }

  function drawRow(key, pick) {
    return {
      room_id: creds.roomId, student_id: key, problem_owner_id: pick.problemOwnerId,
      format_id: pick.formatId, eve_egg: pick.eveEgg, drawn_by: pick.drawnBy,
      updated_at: pick.updatedAt
    };
  }

  const drawsPath = '/rest/v1/hackathon_draws';
  let drawBusy = false;
  async function writeDraw(action) {
    if (drawBusy) throw new Error('正在抽签，请稍候。');
    drawBusy = true;
    try {
      if (!creds.isConfigured) {
        const applyLocal = () => {
          snapshot = loadLocalSnapshot();
          return action();
        };
        return await (global.navigator?.locks
          ? navigator.locks.request(LOCAL_STATE_KEY, applyLocal) : applyLocal());
      }
      if (!snapshot.connected) throw new Error('正在连接课堂，请稍后再试。');
      return await action();
    } finally {
      drawBusy = false;
    }
  }

  async function saveDrawRows(method, rows) {
    if (!creds.isConfigured) return;
    const batch = Array.isArray(rows);
    const reset = method === 'DELETE';
    const query = reset ? '?room_id=eq.' + encodeURIComponent(creds.roomId)
      : batch ? '?on_conflict=room_id,student_id' : '';
    try {
      const res = await sbFetch(drawsPath + query, {
        method, body: rows && JSON.stringify(rows),
        headers: { Prefer: batch ? 'resolution=merge-duplicates,return=minimal' : 'return=minimal' },
        signal: global.AbortSignal?.timeout?.(12000)
      }, batch || reset);
      if (res.ok) return;
      if (res.status === 409) throw new Error('这次重抽已经完成，正在同步结果。');
      if (res.status === 403) throw new Error('抽签权限已变更，请检查老师是否已暂停重抽。');
      throw new Error('抽签未保存，请刷新后再试。');
    } catch (err) {
      scheduleCloudPull(30);
      if (err.name !== 'Error') throw new Error('暂时无法确认结果，请等课堂同步后再试。');
      throw err;
    }
  }

  function commitDraws(draws) {
    drawRevision++;
    snapshot.draws = draws;
    persistLocalSnapshot(true);
    notify();
    if (creds.isConfigured) scheduleCloudPull(150);
  }

  function redraw(studentId, expected) {
    return writeDraw(async () => {
      const current = snapshot.draws[studentId];
      if (getStudentSession()?.studentId !== studentId) throw new Error('请先用自己的名字登录。');
      if (!current || Object.keys(snapshot.draws).length !== roster.size) throw new Error('请等老师开抽。');
      if (!snapshot.room.drawOpen) throw new Error('老师已暂停重抽。');
      if (current.redraws >= maxRedraws) throw new Error('两次重抽机会都用完了。');
      if (current.firstAt !== expected.firstAt || current.redraws !== expected.redraws) {
        notify();
        throw new Error('你的签已更新，请查看最新结果。');
      }
      const past = [current, ...current.history];
      const eligible = [...roster].filter(id => id !== studentId && !past.some(d => d.problemOwnerId === id));
      // Prefer an unassigned client, then the least requested. Other students keep their hands.
      const load = id => Object.values(snapshot.draws).filter(d => d.problemOwnerId === id).length;
      const owner = shuffle(eligible).sort((a, b) => load(a) - load(b))[0];
      const format = shuffle(D.formats.filter(f => !past.some(d => d.formatId === f.id)))[0];
      const egg = shuffle(D.eveEggs.filter(e => !past.some(d => d.eveEgg === e)))[0];
      const next = addPick(studentId, {
        problemOwnerId: owner, formatId: format.id, eveEgg: egg,
        updatedAt: new Date().toISOString(), drawnBy: 'student'
      }, current);
      const key = slotKey(studentId, current.firstAt, next.redraws);
      await saveDrawRows('POST', drawRow(key, next));
      const latest = snapshot.draws[studentId];
      if (latest?.firstAt !== current.firstAt) throw new Error('老师已重新开签，请查看最新结果。');
      if (latest.redraws < next.redraws) commitDraws({ ...snapshot.draws, [studentId]: next });
      return snapshot.draws[studentId];
    });
  }

  function teacherDrawAll(replaceExisting = false) {
    return writeDraw(async () => {
      if (!isTeacherAuthed()) throw new Error('请先登录老师端。');
      if (!replaceExisting && Object.keys(snapshot.draws).length) throw new Error('已开签，请先确认是否要重新抽签。');
      const deck = generatePredrawnDeck();
      const now = new Date().toISOString();
      const draws = {};
      const rows = [];
      for (const sid of roster) {
        const pick = addPick(sid, { ...deck[sid], updatedAt: now, drawnBy: 'teacher' });
        draws[sid] = pick;
        rows.push(drawRow(sid, pick));
      }
      await saveDrawRows('POST', rows);
      commitDraws(draws);
    });
  }

  function teacherResetDraws() {
    return writeDraw(async () => {
      if (!isTeacherAuthed()) throw new Error('请先登录老师端。');
      await saveDrawRows('DELETE');
      commitDraws({});
    });
  }

  // ==================== 作业提交与免部署 HTML 托管 ====================
  function saveLocalWorkDetail(studentId, workHtml, handoffMd) {
    try {
      const existing = getLocalWorkDetail(studentId);
      const next = {
        workHtml: workHtml !== undefined ? workHtml : existing.workHtml,
        handoffMd: handoffMd !== undefined ? handoffMd : existing.handoffMd
      };
      localStorage.setItem(LOCAL_HTML_PREFIX + studentId, JSON.stringify(next));
    } catch (_) {}
  }

  function getLocalWorkDetail(studentId) {
    try {
      const raw = localStorage.getItem(LOCAL_HTML_PREFIX + studentId);
      if (!raw) return { workHtml: '', handoffMd: '' };
      return JSON.parse(raw) || { workHtml: '', handoffMd: '' };
    } catch (_) {
      return { workHtml: '', handoffMd: '' };
    }
  }

  async function submitWork(studentId, payload, opts) {
    const by = (opts && opts.by) || 'student';
    if (by === 'student' && !snapshot.room.submitOpen) {
      throw new Error('老师已锁卷停止提交，如需补交请找现场助教');
    }

    const prev = snapshot.submissions[studentId] || {};
    const workTitle = payload.workTitle !== undefined ? String(payload.workTitle).trim() : (prev.workTitle || '');
    let workUrl = payload.workUrl !== undefined ? String(payload.workUrl).trim() : (prev.workUrl || '');
    if (workUrl && !/^https?:\/\//i.test(workUrl) && !workUrl.startsWith('work.html')) {
      workUrl = 'https://' + workUrl;
    }
    const workNote = payload.workNote !== undefined ? String(payload.workNote).trim() : (prev.workNote || '');

    const hasNewHtml = typeof payload.workHtml === 'string';
    const hasNewHandoff = typeof payload.handoffMd === 'string';
    const hasHtml = hasNewHtml ? Boolean(payload.workHtml.trim()) : Boolean(prev.hasHtml);
    const hasHandoff = hasNewHandoff ? Boolean(payload.handoffMd.trim()) : Boolean(prev.hasHandoff);
    const submitted = payload.submitted !== undefined ? Boolean(payload.submitted) : Boolean(workTitle || workUrl || hasHtml || true);

    if (hasNewHtml && payload.workHtml.length > 900 * 1024) {
      throw new Error('HTML 单文件请控制在 900KB 以内（图片建议用外链或 SVG）');
    }

    saveLocalWorkDetail(
      studentId,
      hasNewHtml ? payload.workHtml : undefined,
      hasNewHandoff ? payload.handoffMd : undefined
    );

    const nowIso = new Date().toISOString();
    snapshot.submissions[studentId] = {
      studentId,
      workTitle,
      workUrl,
      workNote,
      hasHtml,
      hasHandoff,
      submitted,
      updatedAt: nowIso
    };
    persistLocalSnapshot(true);
    notify();

    if (creds.isConfigured) {
      const dbRow = {
        room_id: creds.roomId,
        student_id: studentId,
        work_title: workTitle,
        work_url: workUrl,
        work_note: workNote,
        has_html: hasHtml,
        has_handoff: hasHandoff,
        submitted,
        updated_at: nowIso
      };
      if (hasNewHtml) dbRow.work_html = payload.workHtml;
      if (hasNewHandoff) dbRow.handoff_md = payload.handoffMd;

      const res = await sbFetch(
        '/rest/v1/hackathon_submissions?on_conflict=room_id,student_id',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(dbRow)
        },
        by === 'teacher'
      );
      if (!res.ok) {
        throw new Error('云端保存失败，请检查网络或确认未锁卷');
      }
      await pullCloudSnapshot();
    }
    return snapshot.submissions[studentId];
  }

  async function fetchWorkDetail(studentId) {
    if (creds.isConfigured) {
      try {
        const rid = encodeURIComponent(creds.roomId);
        const sid = encodeURIComponent(studentId);
        const res = await sbFetch(
          `/rest/v1/hackathon_submissions?room_id=eq.${rid}&student_id=eq.${sid}&select=work_title,work_url,work_note,work_html,handoff_md,has_html,has_handoff`
        );
        if (res.ok) {
          const rows = await res.json();
          if (rows && rows[0]) {
            return {
              workTitle: rows[0].work_title || '',
              workUrl: rows[0].work_url || '',
              workNote: rows[0].work_note || '',
              workHtml: rows[0].work_html || '',
              handoffMd: rows[0].handoff_md || ''
            };
          }
        }
      } catch (_) {}
    }
    const sub = snapshot.submissions[studentId] || {};
    const local = getLocalWorkDetail(studentId);
    return {
      workTitle: sub.workTitle || '',
      workUrl: sub.workUrl || '',
      workNote: sub.workNote || '',
      workHtml: local.workHtml || '',
      handoffMd: local.handoffMd || ''
    };
  }

  function getEffectiveWorkUrl(studentId, baseHref) {
    const sub = snapshot.submissions[studentId];
    if (!sub) return '';
    if (sub.workUrl && sub.workUrl.trim()) {
      const u = sub.workUrl.trim();
      return /^https?:\/\//i.test(u) ? u : 'https://' + u;
    }
    if (sub.hasHtml) {
      try {
        const base = baseHref || global.location.href;
        return new URL(`work.html?room=${encodeURIComponent(creds.roomId)}&sid=${encodeURIComponent(studentId)}`, base).href;
      } catch (_) {
        return `work.html?room=${encodeURIComponent(creds.roomId)}&sid=${encodeURIComponent(studentId)}`;
      }
    }
    return '';
  }

  function getStudentPortalUrl(customBase) {
    if (customBase && customBase.trim()) {
      const clean = customBase.trim();
      if (/student\.html/i.test(clean)) return clean;
      return new URL('student.html', clean.endsWith('/') ? clean : clean + '/').href;
    }
    try {
      return new URL('student.html', global.location.href).href;
    } catch (_) {
      return 'student.html';
    }
  }

  // ==================== 现场心动投票动作 ====================
  async function toggleVote(voterId, targetId) {
    if (!snapshot.room.voteOpen) {
      throw new Error('投票通道已锁定，等待大屏揭晓大奖');
    }
    if (!voterId || !targetId) throw new Error('参数无效');
    if (voterId === targetId) {
      throw new Error('不能给自己的作品投票哦，把票投给最打动你的同学吧！');
    }

    const myVotes = snapshot.votes.filter((v) => v.voterId === voterId);
    const already = myVotes.some((v) => v.targetId === targetId);
    const maxV = Number(snapshot.room.maxVotes) || 3;

    if (already) {
      snapshot.votes = snapshot.votes.filter((v) => !(v.voterId === voterId && v.targetId === targetId));
      persistLocalSnapshot(true);
      notify();
      if (creds.isConfigured) {
        const rid = encodeURIComponent(creds.roomId);
        await sbFetch(
          `/rest/v1/hackathon_votes?room_id=eq.${rid}&voter_id=eq.${encodeURIComponent(voterId)}&target_id=eq.${encodeURIComponent(targetId)}`,
          { method: 'DELETE' },
          false
        );
        await pullCloudSnapshot();
      }
      return { action: 'removed' };
    }

    if (myVotes.length >= maxV) {
      throw new Error(`每人最多投 ${maxV} 张心动票，如需改投请先取消已投的一票`);
    }

    snapshot.votes.push({ voterId, targetId });
    persistLocalSnapshot(true);
    notify();

    if (creds.isConfigured) {
      const res = await sbFetch(
        '/rest/v1/hackathon_votes?on_conflict=room_id,voter_id,target_id',
        {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({
            room_id: creds.roomId,
            voter_id: voterId,
            target_id: targetId
          })
        },
        false
      );
      if (!res.ok) {
        await pullCloudSnapshot();
        throw new Error('投票失败，投票通道可能已被老师锁定');
      }
      await pullCloudSnapshot();
    }
    return { action: 'added' };
  }

  async function teacherClearScoresAndVotes() {
    snapshot.room.judgeScores = {};
    snapshot.room.manualVotes = {};
    snapshot.room.revealedRanks = { 1: false, 2: false, 3: false };
    snapshot.room.revealAllRanks = false;
    snapshot.votes = [];
    persistLocalSnapshot(true);
    notify();

    if (creds.isConfigured) {
      const rid = encodeURIComponent(creds.roomId);
      await Promise.all([
        updateRoom({
          judgeScores: {},
          manualVotes: {},
          revealedRanks: { 1: false, 2: false, 3: false },
          revealAllRanks: false
        }),
        sbFetch(`/rest/v1/hackathon_votes?room_id=eq.${rid}`, { method: 'DELETE' }, true)
      ]);
      await pullCloudSnapshot();
    }
  }

  // ==================== 统一排行榜与倒计时计算 ====================
  function getRemainingBattleSeconds() {
    const r = snapshot.room;
    if (r.battleRunning && r.battleEndsAt) {
      return Math.max(0, Math.round((r.battleEndsAt - Date.now()) / 1000));
    }
    return Math.max(0, Number(r.battleSeconds) || 0);
  }

  function getLiveVoteCount(studentId) {
    return snapshot.votes.filter((v) => v.targetId === studentId).length;
  }

  function computeStandings() {
    const r = snapshot.room;
    const raw = D.students.map((s) => {
      const liveVotes = getLiveVoteCount(s.id);
      const manual = r.manualVotes && r.manualVotes[s.id];
      const hasManual = manual !== undefined && manual !== null && manual !== '';
      const effectiveVotes = hasManual ? Math.max(0, Number(manual) || 0) : liveVotes;
      const judgeRaw = r.judgeScores && r.judgeScores[s.id];
      const judge = Math.min(100, Math.max(0, Number(judgeRaw) || 0));
      return {
        student: s,
        judge,
        judgeRaw: judgeRaw !== undefined && judgeRaw !== null ? judgeRaw : '',
        liveVotes,
        manualRaw: hasManual ? manual : '',
        votes: effectiveVotes
      };
    });
    const maxVotes = Math.max(0, ...raw.map((x) => x.votes));
    const list = raw.map((x) => {
      const audienceNorm = maxVotes > 0 ? (x.votes / maxVotes) * 100 : 0;
      const total = x.judge * D.scoring.judgeWeight + audienceNorm * D.scoring.audienceWeight;
      return Object.assign(x, {
        audienceNorm: Number(audienceNorm.toFixed(1)),
        total: Number(total.toFixed(1))
      });
    });
    list.sort((a, b) => b.total - a.total || b.judge - a.judge || b.votes - a.votes);
    return list;
  }

  // ==================== 云端连接动态配置 ====================
  async function configureCloud(newCfg) {
    const clean = {
      roomId: String((newCfg && newCfg.roomId) || CFG.roomId || 'day09-2026').trim(),
      supabaseUrl: String((newCfg && newCfg.supabaseUrl) || '').trim().replace(/\/+$/, ''),
      supabaseAnonKey: String((newCfg && newCfg.supabaseAnonKey) || '').trim()
    };
    try {
      if (clean.supabaseUrl && clean.supabaseAnonKey) {
        localStorage.setItem(CLOUD_OVERRIDE_KEY, JSON.stringify(clean));
      } else {
        localStorage.removeItem(CLOUD_OVERRIDE_KEY);
      }
    } catch (_) {}
    creds = getCloudCredentials();
    if (creds.isConfigured) {
      snapshot.mode = 'cloud';
      snapshot.connected = false;
      await ensureCloudRoomInitialized().catch(() => {});
      startCloudRealtime();
    } else {
      stopCloudRealtime();
      snapshot.mode = 'local';
      snapshot.connected = true;
      snapshot.cloudError = '';
      notify();
    }
    return creds;
  }

  // ==================== 初始化启动 ====================
  function init() {
    initLocalSync();
    if (creds.isConfigured) {
      snapshot.mode = 'cloud';
      snapshot.connected = false;
      startCloudRealtime();
    } else {
      snapshot.mode = 'local';
      snapshot.connected = true;
    }
  }

  init();

  global.HackathonSync = {
    sha256Hex,
    getSnapshot: () => snapshot,
    getCredentials: () => creds,
    configureCloud,
    pullNow: pullCloudSnapshot,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    // 鉴权
    isTeacherAuthed,
    verifyTeacherPass,
    logoutTeacher,
    getStudentSession,
    loginStudent,
    logoutStudent,
    // 老师控场与抽卡
    updateRoom,
    maxRedraws,
    redraw,
    teacherDrawAll,
    teacherResetDraws,
    // 作业与预览
    submitWork,
    fetchWorkDetail,
    getEffectiveWorkUrl,
    getStudentPortalUrl,
    // 投票与排行
    toggleVote,
    teacherClearScoresAndVotes,
    getRemainingBattleSeconds,
    getLiveVoteCount,
    computeStandings
  };
})(window);
