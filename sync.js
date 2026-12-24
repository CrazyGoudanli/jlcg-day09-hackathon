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
  const JUDGE_SESSION_KEY = 'jlcg_day09_judge_tab_v1';
  const STUDENT_SESSION_KEY = 'jlcg_day09_student_session_v1';
  const BC_CHANNEL_NAME = 'jlcg_day09_sync_channel_v3';

  const surface = (document.body && document.body.dataset && document.body.dataset.surface) || '';
  const notStudentRole = new URLSearchParams(global.location.search).get('role') !== 'student';
  const teacherPage = surface === 'teacher' && notStudentRole;
  const judgePage = surface === 'judge' && notStudentRole;
  const staffPage = teacherPage || judgePage;
  // The old release stored the teacher credential across tabs. Never reuse it.
  try { localStorage.removeItem(TEACHER_SESSION_KEY); } catch (_) {}
  let teacherPass = '';
  let judgeProfile = null;
  let loginAttempt = 0;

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

  // 已有课堂可能还停在旧的抽签页，读取时回到开场，不改写课堂数据。
  const normalizeStage = tab => ['pitch','awards','finale'].includes(tab) ? tab : 'overview';

  function createDefaultRoom(roomId) {
    return {
      roomId: roomId || CFG.roomId || 'day09-2026',
      studentPasscode: String(CFG.defaultStudentPasscode || 'qieman1224'),
      activeTab: 'overview',
      submitOpen: true,
      voteOpen: false,
      revealAllRanks: false,
      maxVotes: Number(CFG.defaultMaxVotes) || 3,
      battleSeconds: 100 * 60,
      battleRunning: false,
      battleEndsAt: null,
      pitchOrder: D.students.map((s) => s.id),
      pitchIndex: 0,
      pitchDone: {},
      revealedRanks: { 1: false },
      judgeScores: {},
      manualVotes: {}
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
      if (old.tab) r.activeTab = normalizeStage(old.tab);
      if (Array.isArray(old.pitchOrder) && old.pitchOrder.length) r.pitchOrder = old.pitchOrder;
      if (typeof old.pitchIndex === 'number') r.pitchIndex = old.pitchIndex;
      if (old.pitchDone) r.pitchDone = old.pitchDone;
      if (old.revealedRanks) r.revealedRanks = old.revealedRanks;
      if (typeof old.battleSeconds === 'number') r.battleSeconds = old.battleSeconds;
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
      return {
        mode: creds.isConfigured ? 'cloud' : 'local',
        connected: !creds.isConfigured,
        cloudError: '',
        lastSyncAt: Date.now(),
        room: { ...def.room, ...parsed.room, voteOpen:false, activeTab: normalizeStage(parsed.room?.activeTab) },
        draws: parsed.draws || {},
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
  function isTeacherAuthed() {
    return staffPage && !!teacherPass;
  }

  function requireTeacher() {
    if (!isTeacherAuthed()) throw new Error(judgePage ? '请先登录评委打分端' : '请先登录老师端');
  }

  async function verifyStaffPasscode(inputPass) {
    const trimmed = String(inputPass || '').trim();
    if (!staffPage || !trimmed) return false;
    const attempt = ++loginAttempt;
    if (creds.isConfigured) {
      // Cloud permissions come from the room. A failed check never falls back to local mode.
      const res = await sbFetch('/rest/v1/rpc/verify_hackathon_teacher', {
        method: 'POST',
        signal: roomDeadline(),
        body: JSON.stringify({ p_room_id: creds.roomId, p_pass: trimmed })
      });
      if (!res.ok) throw new Error('暂时无法验证老师口令，请检查网络后重试');
      if (await res.json() !== true) return false;
    } else if (CFG.teacherPasscodeHash && sha256Hex(trimmed) !== CFG.teacherPasscodeHash) {
      return false;
    } else if (!CFG.teacherPasscodeHash && !judgePage) {
      return false;
    }
    if (attempt !== loginAttempt) return false;
    teacherPass = trimmed;
    ensureCloudRoomInitialized().catch(() => {});
    return true;
  }

  async function verifyTeacherPass(inputPass) {
    if (!teacherPage) return false;
    return verifyStaffPasscode(inputPass);
  }

  function logoutTeacher() {
    loginAttempt++;
    teacherPass = '';
  }

  function normalizeJudgeProfile(info) {
    const rawId = String((info && info.judgeId) || '').trim();
    const preset = (D.judges || []).find((j) => j.id === rawId);
    if (preset) {
      return { judgeId: preset.id, judgeName: preset.name, judgeRole: preset.role };
    }
    const cleanName = String((info && info.judgeName) || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!cleanName) throw new Error('请选择评委身份或填写评委署名');
    const byName = (D.judges || []).find((j) => j.name === cleanName);
    if (byName) {
      return { judgeId: byName.id, judgeName: byName.name, judgeRole: byName.role };
    }
    const customId = 'custom_' + sha256Hex(cleanName).slice(0, 10);
    return {
      judgeId: customId,
      judgeName: cleanName,
      judgeRole: String((info && info.judgeRole) || '特邀评委').trim().slice(0, 16) || '特邀评委'
    };
  }

  async function loginJudge(info) {
    if (!judgePage) throw new Error('当前页面不是评委打分端');
    const profile = normalizeJudgeProfile(info);
    const ok = await verifyStaffPasscode(info && info.passcode);
    if (!ok) return null;
    judgeProfile = profile;
    try {
      sessionStorage.setItem(JUDGE_SESSION_KEY, JSON.stringify({
        ...profile,
        pass: teacherPass,
        loginAt: Date.now()
      }));
    } catch (_) {}
    return judgeProfile;
  }

  async function restoreJudgeSession() {
    if (!judgePage) return null;
    if (judgeProfile && teacherPass) return judgeProfile;
    try {
      const raw = sessionStorage.getItem(JUDGE_SESSION_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (!saved || !saved.pass || !saved.judgeName) return null;
      const profile = normalizeJudgeProfile(saved);
      const ok = await verifyStaffPasscode(saved.pass);
      if (!ok) {
        sessionStorage.removeItem(JUDGE_SESSION_KEY);
        return null;
      }
      judgeProfile = profile;
      return judgeProfile;
    } catch (_) {
      return null;
    }
  }

  function getJudgeSession() {
    return judgePage && teacherPass ? judgeProfile : null;
  }

  function logoutJudge() {
    loginAttempt++;
    teacherPass = '';
    judgeProfile = null;
    try { sessionStorage.removeItem(JUDGE_SESSION_KEY); } catch (_) {}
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
      requireTeacher();
      h['x-teacher-pass'] = teacherPass;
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
    return {
      roomId: row.room_id || def.roomId,
      studentPasscode: row.student_passcode != null ? String(row.student_passcode) : def.studentPasscode,
      activeTab: normalizeStage(row.active_tab),
      submitOpen: row.submit_open !== false,
      voteOpen: false,
      revealAllRanks: Boolean(row.reveal_all_ranks),
      maxVotes: Number(row.max_votes) || 3,
      battleSeconds: typeof row.battle_seconds === 'number' ? row.battle_seconds : 6000,
      battleRunning: Boolean(row.battle_running),
      battleEndsAt: row.battle_ends_at ? Number(row.battle_ends_at) : null,
      pitchOrder: (() => {
        const allIds = D.students.map((s) => s.id);
        if (!Array.isArray(row.pitch_order) || !row.pitch_order.length) return def.pitchOrder;
        const kept = row.pitch_order.filter((id) => allIds.includes(id));
        const missing = allIds.filter((id) => !kept.includes(id));
        return missing.filter((id) => id === '00').concat(kept, missing.filter((id) => id !== '00'));
      })(),
      pitchIndex: typeof row.pitch_index === 'number' ? row.pitch_index : 0,
      pitchDone: row.pitch_done || {},
      revealedRanks: Object.assign({ 1: false }, row.revealed_ranks || {}),
      judgeScores: row.judge_scores || {},
      manualVotes: row.manual_votes || {}
    };
  }

  function mapRoomPatchToDb(patch) {
    const map = {
      studentPasscode: 'student_passcode',
      activeTab: 'active_tab',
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
      judgeScores: 'judge_scores',
      manualVotes: 'manual_votes'
    };
    const out = { updated_at: new Date().toISOString() };
    Object.keys(patch).forEach((k) => {
      if (map[k]) out[map[k]] = patch[k];
    });
    return out;
  }

  async function ensureCloudRoomInitialized() {
    if (!creds.isConfigured || !isTeacherAuthed()) return;
    const attempt = loginAttempt;
    const rid = encodeURIComponent(creds.roomId);
    const res = await sbFetch(`/rest/v1/hackathon_room?room_id=eq.${rid}&select=room_id,vote_open`);
    if (!res.ok) return;
    const rows = await res.json();
    if (attempt !== loginAttempt) return;
    if (rows[0]?.vote_open) {
      // Retire voting for old clients too, without touching submissions or the live stage.
      await updateRoom({voteOpen:false});
    } else if (!rows.length) {
      const initRow = Object.assign(
        { room_id: creds.roomId },
        mapRoomPatchToDb(snapshot.room)
      );
      await fetch(`${creds.supabaseUrl}/rest/v1/hackathon_room`, {
        method: 'POST',
        headers: sbHeaders({ Prefer: 'resolution=merge-duplicates' }, true),
        body: JSON.stringify(initRow)
      });
    }
  }

  // A stalled request must release the polling and stage-control locks.
  function roomDeadline() {
    if (global.AbortSignal?.timeout) return global.AbortSignal.timeout(12000);
    const c = new AbortController();
    setTimeout(() => c.abort(), 12000);
    return c.signal;
  }

  async function pullCloudSnapshot() {
    if (!creds.isConfigured) return;
    if (isPulling) { pullAgain = true; return; }
    isPulling = true;
    const beforeRoom = roomRevision;
    const rid = encodeURIComponent(creds.roomId);
    try {
      const options = { signal: roomDeadline() };
      const [rRes, sRes] = await Promise.all([
        sbFetch(`/rest/v1/hackathon_room?room_id=eq.${rid}&select=*`, options),
        sbFetch(`/rest/v1/hackathon_submissions?room_id=eq.${rid}&select=student_id,work_title,work_url,work_note,has_html,has_handoff,submitted,updated_at`, options),
      ]);

      if (!rRes.ok || !sRes.ok) {
        const errTxt = await rRes.text().catch(() => '');
        snapshot.mode = 'cloud';
        snapshot.connected = false;
        snapshot.cloudError = `云端表未就绪 (${rRes.status})，请在 Supabase 执行初始化 SQL`;
        if (errTxt) console.warn('[HackathonSync pull]', errTxt);
        notify();
        return;
      }

      const [rRows, sRows] = await Promise.all([
        rRes.json(), sRes.json()
      ]);

      snapshot.mode = 'cloud';
      snapshot.connected = true;
      snapshot.cloudError = '';
      if (rRows.length > 0) {
        if (beforeRoom === roomRevision) snapshot.room = mapRoomFromDb(rRows[0]);
      } else if (isTeacherAuthed()) {
        ensureCloudRoomInitialized().catch(() => {});
      }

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
                { event: '*', schema: 'public', table: 'hackathon_submissions' },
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
          } else {
            scheduleCloudPull(30);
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
    requireTeacher();
    // Never present a local-only pause as a successful lock on students' phones.
    // PATCH only the fields changed here. A full-row upsert can overwrite live AI scores.
    if (creds.isConfigured) {
      const res = await sbFetch('/rest/v1/hackathon_room?room_id=eq.' + encodeURIComponent(creds.roomId), {
        method: 'PATCH', headers: { Prefer: 'return=representation' },
        signal: roomDeadline(),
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

    return snapshot.room;
  }

  const HANDOFF_ZIP_PREFIX = 'HACKATHON-ZIP/1\n';
  const MAX_HANDOFF_ZIP_BYTES = 2 * 1024 * 1024;

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function bytesToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function base64ToBytes(base64) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function readHandoffZipFile(file) {
    if (!file) throw new Error('请选择 ZIP 压缩包');
    const name = String(file.name || 'handoff.zip').replace(/[\r\n\x00-\x1f]/g, '').trim() || 'handoff.zip';
    if (!/\.zip$/i.test(name)) {
      throw new Error('请选择 .zip 格式的压缩包');
    }
    if (file.size <= 0) {
      throw new Error('压缩包为空，请检查后重新选择');
    }
    if (file.size > MAX_HANDOFF_ZIP_BYTES) {
      throw new Error(`ZIP 附件不能超过 ${formatBytes(MAX_HANDOFF_ZIP_BYTES)}，请精简后再上传`);
    }
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const validMagic =
      bytes.length >= 4 &&
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
        (bytes[2] === 0x05 && bytes[3] === 0x06) ||
        (bytes[2] === 0x07 && bytes[3] === 0x08));
    if (!validMagic) {
      throw new Error('文件不是有效的 ZIP 压缩包，请重新打包后再上传');
    }
    return {
      name,
      size: file.size,
      base64: bytesToBase64(bytes)
    };
  }

  function packHandoff({ text, zip }) {
    const cleanText = String(text || '').trim();
    if (zip && zip.base64) {
      const meta = {
        name: String(zip.name || 'handoff.zip'),
        size: Number(zip.size) || 0
      };
      if (cleanText) meta.note = cleanText;
      return `${HANDOFF_ZIP_PREFIX}${JSON.stringify(meta)}\n${zip.base64}`;
    }
    return cleanText;
  }

  function parseHandoff(raw) {
    const str = String(raw || '');
    if (!str.startsWith(HANDOFF_ZIP_PREFIX)) {
      return { isZip: false, text: str };
    }
    const firstBreak = str.indexOf('\n', HANDOFF_ZIP_PREFIX.length);
    if (firstBreak < 0) return { isZip: false, text: str };
    try {
      const meta = JSON.parse(str.slice(HANDOFF_ZIP_PREFIX.length, firstBreak));
      const base64 = str.slice(firstBreak + 1).trim();
      if (!meta || !base64) return { isZip: false, text: str };
      return {
        isZip: true,
        name: String(meta.name || 'handoff.zip'),
        size: Number(meta.size) || Math.floor((base64.length * 3) / 4),
        note: String(meta.note || ''),
        base64
      };
    } catch (_) {
      return { isZip: false, text: str };
    }
  }

  function listZipEntries(base64) {
    try {
      const bytes = base64ToBytes(base64);
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
      let eocd = -1;
      const minStart = Math.max(0, bytes.length - 65557);
      for (let i = bytes.length - 22; i >= minStart; i--) {
        if (view.getUint32(i, true) === 0x06054b50) {
          eocd = i;
          break;
        }
      }
      if (eocd < 0) return [];
      const cdSize = view.getUint32(eocd + 12, true);
      const cdOffset = view.getUint32(eocd + 16, true);
      const decoder = new TextDecoder('utf-8', { fatal: false });
      const entries = [];
      let pos = cdOffset;
      const end = Math.min(bytes.length, cdOffset + cdSize);
      while (pos + 46 <= end && entries.length < 80) {
        if (view.getUint32(pos, true) !== 0x02014b50) break;
        const nameLen = view.getUint16(pos + 28, true);
        const extraLen = view.getUint16(pos + 30, true);
        const commentLen = view.getUint16(pos + 32, true);
        const nameStart = pos + 46;
        const nameEnd = nameStart + nameLen;
        if (nameEnd > end) break;
        const name = decoder.decode(bytes.subarray(nameStart, nameEnd));
        if (name && !name.startsWith('__MACOSX/') && !name.endsWith('/.DS_Store') && name !== '.DS_Store') {
          entries.push(name);
        }
        pos = nameEnd + extraLen + commentLen;
      }
      return entries;
    } catch (_) {
      return [];
    }
  }

  function downloadHandoffZip(zip) {
    if (!zip || !zip.base64) return;
    const bytes = base64ToBytes(zip.base64);
    const blob = new Blob([bytes], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = zip.name || 'handoff.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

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
    const by = opts?.by === 'teacher' ? 'teacher' : 'student';
    if (by === 'teacher') requireTeacher();
    if (by === 'student' && !snapshot.room.submitOpen) {
      throw new Error('老师已锁卷停止提交，如需补交请找现场助教');
    }

    const prev = snapshot.submissions[studentId] || {};
    const workTitle = payload.workTitle !== undefined ? String(payload.workTitle).trim() : (prev.workTitle || '');
    const rawUrl = payload.workUrl !== undefined ? String(payload.workUrl).trim() : (prev.workUrl || '');
    const workUrl = workLink(rawUrl);
    if (rawUrl && !workUrl) throw new Error('请填写有效的参赛作品链接');
    const workNote = payload.workNote !== undefined ? String(payload.workNote).trim() : (prev.workNote || '');

    const hasNewHtml = typeof payload.workHtml === 'string';
    const hasNewHandoff = typeof payload.handoffMd === 'string';
    const hasHtml = hasNewHtml ? Boolean(payload.workHtml.trim()) : Boolean(prev.hasHtml);
    const hasHandoff = hasNewHandoff ? Boolean(payload.handoffMd.trim()) : Boolean(prev.hasHandoff);
    const submitted = payload.submitted !== undefined ? Boolean(payload.submitted) : Boolean(workUrl || hasHtml);

    if (hasNewHtml && payload.workHtml.length > 900 * 1024) {
      throw new Error('HTML 单文件请控制在 900KB 以内（图片建议用外链或 SVG）');
    }
    if (hasNewHandoff && payload.handoffMd.length > 3.2 * 1024 * 1024) {
      throw new Error('交接附件过大，请将 ZIP 压缩包控制在 2 MB 以内');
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
        if (res.status === 413) {
          throw new Error('交接附件过大，请将 ZIP 压缩包控制在 2 MB 以内');
        }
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

  // Only link to actual work. Previously submitted URLs can also point at the teacher gate.
  function workLink(raw) {
    const value = String(raw || '').trim();
    if (!value) return '';
    try {
      const relative = /^(?:[./?#]|index\.html\b|work\.html\b)/i.test(value);
      const u = new URL(relative || /^https?:\/\//i.test(value) ? value : 'https://' + value, global.location.href);
      if (!['http:', 'https:'].includes(u.protocol)) return '';
      const base = new URL('./', global.location.href);
      const path = decodeURIComponent(u.pathname).replace(/\/+/g, '/').replace(/\/index\.html$/i, '/');
      if (u.host === base.host && path.replace(/\/$/, '') === decodeURIComponent(base.pathname).replace(/\/$/, '')) return '';
      return u.href;
    } catch (_) {
      return '';
    }
  }

  function getEffectiveWorkUrl(studentId, baseHref) {
    const sub = snapshot.submissions[studentId];
    if (!sub) return '';
    if (sub.workUrl && sub.workUrl.trim()) return workLink(sub.workUrl);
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

  function getJudgePortalUrl(customBase) {
    if (customBase && customBase.trim()) {
      const clean = customBase.trim();
      if (/judge\.html/i.test(clean)) return clean;
      return new URL('judge.html', clean.endsWith('/') ? clean : clean + '/').href;
    }
    try {
      return new URL('judge.html', global.location.href).href;
    } catch (_) {
      return 'judge.html';
    }
  }

  async function teacherResetClassroom() {
    requireTeacher();
    const keepPass = snapshot.room.studentPasscode || String(CFG.defaultStudentPasscode || 'qieman1224');
    const keepMaxVotes = Number(snapshot.room.maxVotes) || Number(CFG.defaultMaxVotes) || 3;
    const freshRoom = Object.assign(createDefaultRoom(creds.roomId), {
      studentPasscode: keepPass,
      maxVotes: keepMaxVotes,
      voteOpen: false
    });
    snapshot.room = freshRoom;
    snapshot.submissions = {};
    snapshot.votes = [];
    snapshot.draws = {};
    persistLocalSnapshot(true);
    notify();

    if (creds.isConfigured) {
      const rid = encodeURIComponent(creds.roomId);
      const [roomRes, subRes, voteRes] = await Promise.all([
        sbFetch(
          `/rest/v1/hackathon_room?room_id=eq.${rid}`,
          {
            method: 'PATCH',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({
              active_tab: freshRoom.activeTab,
              submit_open: freshRoom.submitOpen,
              vote_open: freshRoom.voteOpen,
              reveal_all_ranks: false,
              battle_seconds: freshRoom.battleSeconds,
              battle_running: false,
              battle_ends_at: null,
              pitch_order: freshRoom.pitchOrder,
              pitch_index: 0,
              pitch_done: {},
              revealed_ranks: { 1: false },
              judge_scores: {},
              manual_votes: {},
              updated_at: new Date().toISOString()
            })
          },
          true
        ),
        // 严格排除 GEO 共享前缀 geo__*，只清空黑客松学员提交记录
        sbFetch(`/rest/v1/hackathon_submissions?room_id=eq.${rid}&student_id=not.like.geo__*`, { method: 'DELETE' }, true),
        sbFetch(`/rest/v1/hackathon_votes?room_id=eq.${rid}`, { method: 'DELETE' }, true)
      ]);
      if (!roomRes.ok || !subRes.ok || !voteRes.ok) {
        await pullCloudSnapshot();
        throw new Error('云端重置未完全成功，请核对网络后重试');
      }
      await pullCloudSnapshot();
    }
  }

  // ==================== 多评委并发安全打分与十维均分引擎 ====================
  function validDimensionScores(arr) {
    return (
      Array.isArray(arr) &&
      arr.length === D.scoring.dimensions.length &&
      arr.every((n) => Number.isInteger(n) && n >= 0 && n <= 10)
    );
  }

  function formatScore(num) {
    if (typeof num !== 'number' || !Number.isFinite(num)) return '—';
    const rounded1 = Math.round(num * 10) / 10;
    return Math.abs(rounded1 - Math.round(rounded1)) < 1e-9
      ? String(Math.round(rounded1))
      : rounded1.toFixed(1);
  }

  function normalizeJudgeStore(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const judgesOut = {};
    const rawJudges = src.judges && typeof src.judges === 'object' ? src.judges : {};
    Object.keys(rawJudges).forEach((jid) => {
      const j = rawJudges[jid];
      if (!j || typeof j !== 'object') return;
      const sheetsOut = {};
      const rawSheets = j.sheets && typeof j.sheets === 'object' ? j.sheets : {};
      Object.keys(rawSheets).forEach((sid) => {
        const sh = rawSheets[sid];
        if (!sh || !validDimensionScores(sh.scores)) return;
        sheetsOut[sid] = {
          scores: sh.scores.slice(),
          comment: String(sh.comment || '').trim().slice(0, 160),
          updatedAt: String(sh.updatedAt || j.updatedAt || new Date().toISOString())
        };
      });
      judgesOut[jid] = {
        id: jid,
        name: String(j.name || jid).trim().slice(0, 20) || jid,
        role: String(j.role || '评委').trim().slice(0, 16) || '评委',
        updatedAt: String(j.updatedAt || new Date().toISOString()),
        sheets: sheetsOut
      };
    });
    const out = {
      version: D.scoring.version,
      judges: judgesOut
    };
    if (Object.prototype.hasOwnProperty.call(src, '_rev') && src._rev != null) {
      out._rev = String(src._rev);
    }
    return out;
  }

  async function mutateJudgeScores(mutator) {
    requireTeacher();
    if (!creds.isConfigured) {
      const latestLocal = loadLocalSnapshot();
      const base = normalizeJudgeStore(latestLocal.room.judgeScores);
      const next = mutator(base);
      next._rev = String((Number(base._rev) || 0) + 1);
      snapshot.room.judgeScores = next;
      persistLocalSnapshot(true);
      notify();
      return next;
    }

    const rid = encodeURIComponent(creds.roomId);
    for (let attempt = 0; attempt < 6; attempt++) {
      const getRes = await sbFetch(
        `/rest/v1/hackathon_room?room_id=eq.${rid}&select=judge_scores`,
        { signal: roomDeadline() }
      );
      if (!getRes.ok) throw new Error('读取云端评分失败，请检查网络连接');
      let getRows = await getRes.json();
      if (!getRows || !getRows.length) {
        await ensureCloudRoomInitialized();
        const retryGet = await sbFetch(
          `/rest/v1/hackathon_room?room_id=eq.${rid}&select=judge_scores`,
          { signal: roomDeadline() }
        );
        getRows = retryGet.ok ? await retryGet.json() : [];
      }
      if (!getRows || !getRows.length) {
        throw new Error('未找到当前云端课堂，请先在老师大屏登录初始化');
      }

      const rawCurrent = getRows[0].judge_scores || {};
      const hasRawRev = rawCurrent && Object.prototype.hasOwnProperty.call(rawCurrent, '_rev') && rawCurrent._rev != null;
      const prevRev = hasRawRev ? String(rawCurrent._rev) : null;
      const base = normalizeJudgeStore(rawCurrent);
      const next = mutator(base);
      next._rev = String((Number(prevRev) || 0) + 1);

      const revFilter = prevRev === null
        ? 'judge_scores-%3E%3E_rev=is.null'
        : `judge_scores-%3E%3E_rev=eq.${encodeURIComponent(prevRev)}`;

      const patchRes = await sbFetch(
        `/rest/v1/hackathon_room?room_id=eq.${rid}&${revFilter}`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          signal: roomDeadline(),
          body: JSON.stringify({
            judge_scores: next,
            updated_at: new Date().toISOString()
          })
        },
        true
      );
      if (!patchRes.ok) {
        throw new Error('保存评分失败，请确认口令有效并检查网络');
      }
      const updatedRows = await patchRes.json();
      if (Array.isArray(updatedRows) && updatedRows.length > 0) {
        roomRevision++;
        snapshot.room = mapRoomFromDb(updatedRows[0]);
        persistLocalSnapshot(true);
        notify();
        scheduleCloudPull(120);
        return snapshot.room.judgeScores;
      }
      await new Promise((r) => setTimeout(r, 55 + Math.floor(Math.random() * 110)));
    }
    throw new Error('多位评委同时提交较密集，请再点一次保存');
  }

  async function saveJudgeScore(studentId, payload, explicitJudge) {
    requireTeacher();
    const stu = D.students.find((s) => s.id === studentId);
    if (!stu) throw new Error('无效的学员编号');
    const scores = payload && Array.isArray(payload.scores) ? payload.scores.map((n) => Number(n)) : [];
    if (!validDimensionScores(scores)) {
      throw new Error('请为全部 10 个维度选择 0–10 的整数分');
    }
    const comment = String((payload && payload.comment) || '').trim().slice(0, 160);
    const activeJudge = explicitJudge
      ? normalizeJudgeProfile(explicitJudge)
      : (judgeProfile || { judgeId: 'daijiaobu', judgeName: '呆胶布', judgeRole: '主讲导师' });
    const nowIso = new Date().toISOString();

    return mutateJudgeScores((store) => {
      const existing = store.judges[activeJudge.judgeId] || {
        id: activeJudge.judgeId,
        name: activeJudge.judgeName,
        role: activeJudge.judgeRole,
        updatedAt: nowIso,
        sheets: {}
      };
      existing.name = activeJudge.judgeName;
      existing.role = activeJudge.judgeRole;
      existing.updatedAt = nowIso;
      existing.sheets[studentId] = {
        scores: scores.slice(),
        comment,
        updatedAt: nowIso
      };
      store.judges[activeJudge.judgeId] = existing;
      return store;
    });
  }

  async function clearJudgeScore(studentId, explicitJudgeId) {
    requireTeacher();
    const targetJudgeId = explicitJudgeId || (judgeProfile && judgeProfile.judgeId);
    if (!targetJudgeId) throw new Error('未指定要撤回的评委身份');
    const nowIso = new Date().toISOString();

    return mutateJudgeScores((store) => {
      const j = store.judges[targetJudgeId];
      if (j && j.sheets && j.sheets[studentId]) {
        delete j.sheets[studentId];
        j.updatedAt = nowIso;
      }
      return store;
    });
  }

  function scoreReport() {
    const { room, submissions } = snapshot;
    const store = normalizeJudgeStore(room.judgeScores);
    const presetIds = (D.judges || []).map((j) => j.id);
    const allJudgeIds = presetIds.concat(
      Object.keys(store.judges)
        .filter((id) => !presetIds.includes(id))
        .sort()
    );

    const contestantIds = new Set(D.students.filter((s) => s.id !== '00').map((s) => s.id));
    const judges = allJudgeIds.map((jid) => {
      const preset = (D.judges || []).find((p) => p.id === jid);
      const saved = store.judges[jid];
      const sheets = (saved && saved.sheets) || {};
      const scoredIds = Object.keys(sheets).filter((sid) => validDimensionScores(sheets[sid]?.scores));
      const contestantScoredIds = scoredIds.filter((sid) => contestantIds.has(sid));
      return {
        id: jid,
        name: (saved && saved.name) || (preset && preset.name) || jid,
        role: (saved && saved.role) || (preset && preset.role) || '特邀评委',
        updatedAt: (saved && saved.updatedAt) || '',
        scoredCount: scoredIds.length,
        contestantScoredCount: contestantScoredIds.length,
        sheets
      };
    });
    const activeJudges = judges.filter((j) => j.contestantScoredCount > 0);

    function buildStudentRow(student) {
      const sub = submissions[student.id];
      const submitted = Boolean(sub && sub.submitted);
      const judgeBreakdown = [];
      judges.forEach((j) => {
        const sh = j.sheets[student.id];
        if (!sh || !validDimensionScores(sh.scores)) return;
        const jTotal = sh.scores.reduce((sum, n) => sum + n, 0);
        judgeBreakdown.push({
          judgeId: j.id,
          judgeName: j.name,
          judgeRole: j.role,
          scores: sh.scores.slice(),
          total: jTotal,
          comment: sh.comment || '',
          updatedAt: sh.updatedAt || ''
        });
      });

      const judgeCount = judgeBreakdown.length;
      const baseRow = {
        student,
        sub,
        submitted,
        judgeCount,
        judgeBreakdown
      };

      if (judgeCount > 0) {
        const dimCount = D.scoring.dimensions.length;
        const avgScores = Array.from({ length: dimCount }, (_, idx) =>
          judgeBreakdown.reduce((sum, b) => sum + b.scores[idx], 0) / judgeCount
        );
        const avgTotal = judgeBreakdown.reduce((sum, b) => sum + b.total, 0) / judgeCount;
        const comments = judgeBreakdown
          .filter((b) => b.comment)
          .map((b) => `${b.judgeName}：${b.comment}`);
        return {
          ...baseRow,
          scores: avgScores,
          displayScores: avgScores.map(formatScore),
          total: avgTotal,
          displayTotal: formatScore(avgTotal),
          feedback: comments.join('；'),
          status: '已评分'
        };
      }

      return {
        ...baseRow,
        status: submitted ? '待打分' : '未交卷'
      };
    }

    const demoStudent = D.students.find((s) => s.id === '00');
    const demoRow = demoStudent ? buildStudentRow(demoStudent) : null;

    const rawRows = D.students
      .filter((student) => student.id !== '00')
      .map(buildStudentRow);

    const EPS = 1e-9;
    const ranked = rawRows
      .filter((row) => row.judgeCount > 0)
      .sort((a, b) => {
        if (Math.abs(a.total - b.total) > EPS) return b.total - a.total;
        for (let i = 0; i < a.scores.length; i++) {
          if (Math.abs(a.scores[i] - b.scores[i]) > EPS) return b.scores[i] - a.scores[i];
        }
        if (a.judgeCount !== b.judgeCount) return b.judgeCount - a.judgeCount;
        const ta = a.sub && a.sub.updatedAt ? Date.parse(a.sub.updatedAt) : Number.POSITIVE_INFINITY;
        const tb = b.sub && b.sub.updatedAt ? Date.parse(b.sub.updatedAt) : Number.POSITIVE_INFINITY;
        if (ta !== tb) return ta - tb;
        return a.student.id.localeCompare(b.student.id);
      });

    ranked.forEach((row, i) => { row.rank = i + 1; });

    const enteredRows = rawRows.filter((row) => row.submitted);
    const unscoredEntered = enteredRows.filter((row) => row.judgeCount === 0).length;
    const totalBallots = rawRows.reduce((sum, row) => sum + row.judgeCount, 0);
    const complete = ranked.length > 0 && unscoredEntered === 0;
    const signature = ranked.length > 0
      ? ranked.map((r) => `${r.student.id}:${r.displayTotal}:${r.judgeCount}`).join('|')
      : '';

    return {
      rows: [...ranked, ...rawRows.filter((row) => !row.judgeCount)],
      ranked,
      demoRow,
      judges,
      activeJudges,
      totalBallots,
      entered: enteredRows.length,
      unscoredEntered,
      complete,
      online: snapshot.connected && activeJudges.length > 0,
      signature
    };
  }
  const computeStandings = () => scoreReport().ranked;

  // ==================== 云端连接动态配置 ====================
  async function configureCloud(newCfg) {
    requireTeacher();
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
    const next = getCloudCredentials();
    if (next.supabaseUrl !== creds.supabaseUrl || next.roomId !== creds.roomId) logoutTeacher();
    creds = next;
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

  // Keep teacher and judge capabilities off the student portal and the work viewer.
  const api = {
    getSnapshot: () => snapshot,
    getCredentials: () => creds,
    pullNow: pullCloudSnapshot,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    fetchWorkDetail, workLink, getEffectiveWorkUrl,
    MAX_HANDOFF_ZIP_BYTES, formatBytes, readHandoffZipFile, packHandoff, parseHandoff, listZipEntries, downloadHandoffZip,
    formatScore, scoreReport, computeStandings
  };
  if (teacherPage) {
    Object.assign(api, {
      isTeacherAuthed, verifyTeacherPass, logoutTeacher, configureCloud,
      updateRoom, teacherResetClassroom, getStudentPortalUrl, getJudgePortalUrl,
      submitWork, saveJudgeScore, clearJudgeScore
    });
  } else if (judgePage) {
    Object.assign(api, {
      isTeacherAuthed, loginJudge, restoreJudgeSession, getJudgeSession, logoutJudge,
      saveJudgeScore, clearJudgeScore, getJudgePortalUrl
    });
  } else if (document.getElementById('stu-app-view')) {
    Object.assign(api, {
      getStudentSession, loginStudent, logoutStudent,
      submitWork: (studentId, payload) => submitWork(studentId, payload)
    });
  }
  global.HackathonSync = api;
})(window);
