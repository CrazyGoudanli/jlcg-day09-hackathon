// 九炼成钢 Day 09 · 平安夜老板盲盒奇袭黑客松 · 老师大屏展示与全局控场端
(function () {
  'use strict';

  // 若携带 ?role=student 参数则直达学员互动端
  if (new URLSearchParams(window.location.search).get('role') === 'student') {
    window.location.replace('student.html');
    return;
  }

  const D = window.HACKATHON_DATA;
  const ART = window.HACKATHON_ART;
  const SYNC = window.HackathonSync;
  const UI_PREF_KEY = 'jlcg_day09_teacher_ui_v3';

  const Flow = window.EventFlow;

  function loadUiPref() {
    const def = { soundOn: true, motionOn: true };
    try {
      const raw = localStorage.getItem(UI_PREF_KEY);
      return raw ? Object.assign(def, JSON.parse(raw)) : def;
    } catch (_) {
      return def;
    }
  }

  const ui = loadUiPref();
  function saveUiPref() {
    try { localStorage.setItem(UI_PREF_KEY, JSON.stringify(ui)); } catch (_) {}
  }

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    if (!el) return;
    const holder = $('dialog[open]') || document.body;
    if (el.parentNode !== holder) holder.append(el);
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==================== 音效与礼花粒子 ====================
  let audioCtx = null;
  function getAudio() {
    if (!ui.soundOn) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playBeep(freq, duration, type, gainVal) {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playWhistle() {
    playBeep(880, 0.16, 'sine', 0.16);
    setTimeout(() => playBeep(1174, 0.28, 'sine', 0.18), 160);
  }

  function playFanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => playBeep(f, 0.34, 'triangle', 0.16), idx * 105);
    });
  }

  const confettiParticles = [];
  let confettiRunning = false;

  function launchConfetti(count) {
    if (!ui.motionOn) return;
    const canvas = $('#confetti-canvas');
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const n = count || 85;
    for (let i = 0; i < n; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const speed = 7 + Math.random() * 11;
      confettiParticles.push({
        x: window.innerWidth * ((i % 2 ? 0.85 : 0.15) + (Math.random() - 0.5) * 0.2),
        y: window.innerHeight * 0.55,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: 6 + Math.random() * 9,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.25,
        color: i % 3 === 0 ? '#f6f6f3' : '#ffde00',
        life: 1
      });
    }
    if (!confettiRunning) {
      confettiRunning = true;
      requestAnimationFrame(tickConfetti);
    }
  }

  function tickConfetti() {
    const canvas = $('#confetti-canvas');
    if (!canvas) { confettiRunning = false; return; }
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = confettiParticles.length - 1; i >= 0; i--) {
      const p = confettiParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.rot += p.vr;
      p.life -= 0.011;
      if (p.life <= 0 || p.y > canvas.height + 40) {
        confettiParticles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }
    if (confettiParticles.length > 0) requestAnimationFrame(tickConfetti);
    else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      confettiRunning = false;
    }
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(okMsg || '已复制到剪贴板'),
        () => fallbackCopy(text, okMsg)
      );
    } else {
      fallbackCopy(text, okMsg);
    }
  }

  function fallbackCopy(text, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(okMsg || '已复制到剪贴板');
    } catch (_) {
      showToast('复制失败，请手动选中复制');
    }
    document.body.removeChild(ta);
  }

  function downloadCsv(filename, rows) {
    const csv = '\uFEFF' + rows
      .map((r) => r.map((cell) => `"${String(cell == null ? '' : cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getStudent(id) {
    return D.students.find((s) => s.id === id) || D.students[0];
  }

  function getCard(studentId) {
    const snap = SYNC.getSnapshot();
    const base = getStudent(studentId);
    const custom = snap.room.customCards && snap.room.customCards[studentId];
    return {
      id: base.id,
      ownerName: base.name,
      industry: base.industry,
      isOfficialCard: base.isOfficialCard,
      problemTitle: (custom && custom.problemTitle) || base.problemTitle,
      problemBrief: (custom && custom.problemBrief) || base.problemBrief,
      clientHook: (custom && custom.clientHook) || base.clientHook
    };
  }

  function getFormat(formatId) {
    return D.formats.find((f) => f.id === formatId) || D.formats[0];
  }

  function formatMMSS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  // 老师口令门禁
  function renderTeacherGate() {
    const authed = SYNC.isTeacherAuthed();
    const gate = $('#teacher-gate');
    gate.classList.toggle('open', !authed);
    $('.topbar').inert = !authed;
    $('.projection').inert = !authed;
    if (!authed) {
      setTimeout(() => $('#teacher-pass-input') && $('#teacher-pass-input').focus(), 60);
    }
  }

  function initTeacherGate() {
    renderTeacherGate();
    $('#teacher-gate-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = $('#teacher-pass-input');
      const errEl = $('#teacher-gate-error');
      errEl.textContent = '';
      const ok = await SYNC.verifyTeacherPass(inp.value);
      if (!ok) {
        errEl.textContent = '控场口令错误，请重试（参赛同学请点下方进入学员端）';
        inp.select();
        return;
      }
      inp.value = '';
      renderTeacherGate();
      playBeep(880, 0.1, 'sine', 0.12);
    });

    $('#btn-lock-teacher').addEventListener('click', () => {
      SYNC.logoutTeacher();
      renderTeacherGate();
      showToast('已锁定老师控场端');
    });
  }

  // ==================== 学员扫码大弹窗 & 云同步设置弹窗 ====================
  function renderSyncStatusBadge() {
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    const dot = $('#sync-status-dot');
    const txt = $('#sync-status-text');
    dot.classList.remove('online', 'err');
    if (creds.isConfigured) {
      if (snap.connected) {
        dot.classList.add('online');
        txt.textContent = '云端联机';
      } else {
        dot.classList.add('err');
        txt.textContent = '云端待连';
      }
    } else {
      txt.textContent = '本地模式';
    }
    const summary = $('.tool-menu summary');
    summary.title = `控场工具 · ${txt.textContent}`;
    summary.setAttribute('aria-label', summary.title);
  }

  function renderStudentQrModal() {
    const snap = SYNC.getSnapshot();
    const portalUrl = SYNC.getStudentPortalUrl();
    $('#qr-modal-passcode').textContent = snap.room.studentPasscode || 'qieman1224';
    $('#student-portal-url-input').value = portalUrl;
    $('#btn-open-portal-tab').href = portalUrl;

    const drawnCount = Object.keys(snap.draws).length;
    const subCount = D.students.filter((s) => snap.submissions[s.id] && snap.submissions[s.id].submitted).length;
    const voterSet = new Set(snap.votes.map((v) => v.voterId));
    $('#qr-modal-live-stats').textContent =
      `${drawnCount} 人已抽签　·　${subCount} 人已交卷　·　${voterSet.size} 人已投票`;

    const canvas = $('#student-portal-qr');
    try {
      window.SimpleQR.renderToCanvas(canvas, portalUrl, { fg: '#070708', bg: '#ffffff', quietZone: 3 });
    } catch (_) {}
  }

  function openStudentQrModal() {
    renderStudentQrModal();
    openSheet('modal-student-qr');
  }

  function openCloudSettingsModal() {
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    $('#set-student-pass').value = snap.room.studentPasscode || 'qieman1224';
    $('#set-max-votes').value = snap.room.maxVotes || 3;
    $('#chk-draw-open').checked = snap.room.drawOpen !== false;
    $('#chk-submit-open').checked = snap.room.submitOpen !== false;
    $('#chk-vote-open').checked = snap.room.voteOpen !== false;
    $('#chk-reveal-all').checked = Boolean(snap.room.revealAllRanks);

    $('#set-room-id').value = creds.roomId || 'day09-2026';
    $('#set-sb-url').value = creds.supabaseUrl || '';
    $('#set-sb-key').value = creds.supabaseAnonKey || '';
    $('#cloud-diag-msg').textContent = creds.isConfigured
      ? (snap.connected ? '✓ 已连接 Supabase 云端实时数据库' : (snap.cloudError || '正在连接云端…'))
      : '当前为同机多标签页演示模式；填入 Supabase 参数并写入 config.js 后即可全班手机跨网联机。';
    openSheet('modal-cloud-settings');
  }

  function initPortalAndCloudModals() {
    $('#btn-student-qr').addEventListener('click', openStudentQrModal);
    $('#btn-close-qr-modal').addEventListener('click', () => $('#modal-student-qr').close());
    $('#btn-copy-portal-url').addEventListener('click', () => {
      const snap = SYNC.getSnapshot();
      const url = $('#student-portal-url-input').value;
      copyText(
        `【九炼成钢 Day 09 平安夜黑客松 · 学员端】\n入口链接：${url}\n课堂口令：${snap.room.studentPasscode || 'qieman1224'}`,
        '学员端链接与口令已复制，可直接发微信群！'
      );
    });

    $('#btn-cloud-settings').addEventListener('click', openCloudSettingsModal);
    $('#btn-close-cloud-modal').addEventListener('click', () => $('#modal-cloud-settings').close());

    $('#btn-save-room-settings').addEventListener('click', async () => {
      const studentPasscode = $('#set-student-pass').value.trim() || 'qieman1224';
      const maxVotes = Math.min(13, Math.max(1, Number($('#set-max-votes').value) || 3));
      try {
        await SYNC.updateRoom({
          studentPasscode,
          maxVotes,
          drawOpen: $('#chk-draw-open').checked,
          submitOpen: $('#chk-submit-open').checked,
          voteOpen: $('#chk-vote-open').checked,
          revealAllRanks: $('#chk-reveal-all').checked
        });
      } catch (err) {
        showToast(err.message);
        return;
      }
      renderAll();
      showToast(`课堂参数已更新（学员口令：${studentPasscode}）`);
    });

    $('#btn-connect-cloud').addEventListener('click', async () => {
      const roomId = $('#set-room-id').value.trim() || 'day09-2026';
      const supabaseUrl = $('#set-sb-url').value.trim();
      const supabaseAnonKey = $('#set-sb-key').value.trim();
      if (!supabaseUrl || !supabaseAnonKey) {
        $('#cloud-diag-msg').textContent = '请完整填写 Supabase Project URL 与 Anon Key';
        return;
      }
      $('#cloud-diag-msg').textContent = '正在连接并校验云端数据表…';
      await SYNC.configureCloud({ roomId, supabaseUrl, supabaseAnonKey });
      await SYNC.pullNow();
      renderAll();
      const snap = SYNC.getSnapshot();
      $('#cloud-diag-msg').textContent = snap.connected
        ? '✓ 云端实时同步已连接！记得点左侧「生成 config.js 代码」更新到 GitHub 仓库，让同学手机扫码也能直连。'
        : (snap.cloudError || '连接未成功，请确认已在 Supabase 执行 supabase-init.sql');
    });

    $('#btn-disconnect-cloud').addEventListener('click', async () => {
      await SYNC.configureCloud({ roomId: $('#set-room-id').value.trim() || 'day09-2026', supabaseUrl: '', supabaseAnonKey: '' });
      renderAll();
      $('#cloud-diag-msg').textContent = '已切回本地模式';
    });

    $('#btn-copy-config-js').addEventListener('click', () => {
      const roomId = $('#set-room-id').value.trim() || 'day09-2026';
      const supabaseUrl = $('#set-sb-url').value.trim();
      const supabaseAnonKey = $('#set-sb-key').value.trim();
      const snap = SYNC.getSnapshot();
      const code = `window.HACKATHON_CONFIG = {\n  roomId: '${roomId}',\n  supabaseUrl: '${supabaseUrl}',\n  supabaseAnonKey: '${supabaseAnonKey}',\n  defaultStudentPasscode: '${snap.room.studentPasscode || 'qieman1224'}',\n  defaultMaxVotes: ${snap.room.maxVotes || 3},\n  teacherPasscodeHash: '${window.HACKATHON_CONFIG.teacherPasscodeHash}'\n};\n`;
      copyText(code, '已复制 config.js 配置代码！粘贴覆盖 config.js 推上 GitHub 即可全员联机');
    });
  }

  // ==================== 顶部导航 & 快捷键 ====================
  let displayedTab = '';
  let saving = false;
  async function saveControl(patch) {
    if (saving || !SYNC.isTeacherAuthed()) return false;
    saving = true;
    try {
      await SYNC.updateRoom(patch);
      return true;
    } catch (e) {
      const message = '操作未保存，请检查网络和老师登录状态后重试。';
      if ($('dialog[open]')) alert(message);
      else showToast(message);
      return false;
    } finally {
      saving = false;
    }
  }

  function displayStage(tab) {
    if (displayedTab === tab) return;
    displayedTab = tab;
    $$('.view-panel').forEach(el => el.classList.toggle('active', el.id === 'panel-' + tab));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  async function publish(tab) {
    const {room:r, submissions, connected} = SYNC.getSnapshot();
    if (!connected) { alert('还没有连接课堂，请稍后重试。'); return; }
    if (dealing || $('#deal-wall .rolling-now')) { alert('请等待所有同学落签。'); return; }
    if (tab === r.activeTab) return;
    const count = D.students.filter(s => submissions[s.id]?.submitted).length;
    const patch = { activeTab: tab };
    const rem = SYNC.getRemainingBattleSeconds();
    if (r.activeTab === 'battle' && r.battleRunning) {
      Object.assign(patch, { battleSeconds: rem, battleRunning: false, battleEndsAt: null });
    }
    if (r.activeTab === 'pitch' || r.activeTab === 'break') {
      const t = Flow.clock(r);
      patch.pitchDone = Flow.clockPatch(r, t.mode, false, t.seconds);
    }
    if (tab === 'draw') Object.assign(patch, {drawOpen:true, voteOpen:false});
    if (tab === 'battle') {
      Object.assign(patch, { drawOpen:false, voteOpen:false, submitOpen:true,
        battleRunning:false, battleSeconds:rem || 6000, battleEndsAt:null });
    }
    if (tab === 'break') {
      if (!confirm(`已交卷 ${count} / ${D.students.length}。${r.activeTab==='battle' && rem ? '创作还剩 '+formatMMSS(rem)+'。' : ''}确认锁卷并开始 15 分钟茶歇？`)) return;
      Object.assign(patch, { drawOpen:false, submitOpen:false, voteOpen:false, pitchDone:Flow.clockPatch(r,'break',true) });
    }
    if (tab === 'pitch') {
      const early = r.activeTab === 'break' && Flow.clock(r).seconds;
      if ((early || r.submitOpen) && !confirm(`${early ? '茶歇尚未结束。' : ''}已交卷 ${count} / ${D.students.length}，确认锁卷并开放路演投票？`)) return;
      Object.assign(patch, { drawOpen:false, submitOpen:false, voteOpen:true,
        pitchDone:r.pitchDone?._clock?.mode !== 'break' && r.pitchDone?._clock ? r.pitchDone : Flow.clockPatch(r,'pitch') });
    }
    if (tab === 'awards' || tab === 'finale') {
      if (r.voteOpen && !confirm('确认停止投票并进入下一环节？')) return;
      Object.assign(patch, {voteOpen:false, drawOpen:false, submitOpen:false});
    }
    if (await saveControl(patch)) {
      $$('dialog[open]').forEach(d=>d.close());
      $('.tool-menu').open = false;
      displayStage(tab);
    }
  }

  // 用原生对话框把低频操作和说明留在主画面之外。
  function openSheet(id) {
    $('.tool-menu').open = false;
    const sheet = document.getElementById(id);
    $('dialog[open]')?.close();
    sheet.showModal();
    sheet.scrollTop = 0;
  }

  function initStageControls() {
    Flow.init(publish);
    $('[data-peek]').onclick = () => Flow.preview('overview');
    $$('[data-jump]').forEach((btn) => btn.addEventListener('click', () => publish(btn.dataset.jump)));
    $$('[data-icon]').forEach((el) => { el.innerHTML = ART.icon(el.dataset.icon); });
    $$('[data-sheet]').forEach((btn) => {
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.addEventListener('click', () => openSheet(btn.dataset.sheet));
    });
    $$('[data-close]').forEach((btn) => btn.addEventListener('click', () => btn.closest('dialog').close()));
    $$('dialog').forEach((sheet) => {
      sheet.addEventListener('click', (e) => {
        if (e.target !== sheet) return;
        const box = sheet.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) sheet.close();
      });
    });
    const tools = $('.tool-menu');
    document.addEventListener('click', (e) => {
      if (!tools.contains(e.target) || e.target.closest('#btn-lock-teacher')) tools.open = false;
    });

    const lockBtn = $('#btn-lock-teacher');
    lockBtn.innerHTML = ART.icon('lock') + '锁定大屏';

    const full = $('#btn-fullscreen');
    const syncFullscreen = () => {
      full.innerHTML = ART.icon(document.fullscreenElement ? 'shrink' : 'expand');
      full.title = document.fullscreenElement ? '退出全屏 (F)' : '全屏投影 (F)';
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);

    const tool = (btn, name, enabled, icon) => {
      btn.innerHTML = ART.icon(icon) + name + '<small>' + (enabled ? '开启' : '关闭') + '</small>';
      btn.setAttribute('aria-label', name);
      btn.setAttribute('aria-pressed', enabled);
      btn.title = (enabled ? '关闭' : '开启') + name;
    };
    const btnSound = $('#btn-sound');
    const syncSound = () => {
      btnSound.classList.toggle('on', ui.soundOn);
      tool(btnSound, '音效', ui.soundOn, ui.soundOn ? 'sound' : 'mute');
    };
    syncSound();
    btnSound.addEventListener('click', () => {
      ui.soundOn = !ui.soundOn;
      saveUiPref();
      syncSound();
      if (ui.soundOn) playBeep(660, 0.08);
    });

    const btnMotion = $('#btn-motion');
    const syncMotion = () => {
      document.body.classList.toggle('calm', !ui.motionOn);
      btnMotion.classList.toggle('on', ui.motionOn);
      tool(btnMotion, '动效', ui.motionOn, 'motion');
    };
    syncMotion();
    btnMotion.addEventListener('click', () => {
      ui.motionOn = !ui.motionOn;
      saveUiPref();
      syncMotion();
    });

    $('#btn-fullscreen').addEventListener('click', toggleFullscreen);

    document.addEventListener('keydown', (e) => {
      if (!SYNC.isTeacherAuthed()) return;
      if ($('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        tools.open = false;
        $('#photo-overlay').classList.remove('open');
        return;
      }
      if (e.target.matches('input, textarea') || $('#photo-overlay').classList.contains('open')) return;
      if (e.key === 'f' || e.key === 'F') { toggleFullscreen(); return; }
      if (e.key === 'q' || e.key === 'Q') { openStudentQrModal(); return; }
      if (/^[1-7]$/.test(e.key)) Flow.preview(Flow.tabs[Number(e.key) - 1][0]);
    });
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen && document.exitFullscreen().catch(() => {});
    }
  }

  // ==================== 平安夜极简金黄微雪 ====================
  function initSnow() {
    const canvas = $('#snow-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0;
    const flakes = [];
    const resize = () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; };
    resize();
    window.addEventListener('resize', resize);
    for (let i = 0; i < 48; i++) {
      flakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.4 + 0.4,
        vy: Math.random() * 0.45 + 0.2,
        vx: (Math.random() - 0.5) * 0.25,
        a: Math.random() * 0.55 + 0.2
      });
    }
    const tick = () => {
      const curTab = SYNC.getSnapshot().room.activeTab || 'overview';
      if (ui.motionOn && curTab === 'overview') {
        ctx.clearRect(0, 0, W, H);
        for (const f of flakes) {
          f.y += f.vy; f.x += f.vx;
          if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
          if (f.x < -4) f.x = W + 4;
          if (f.x > W + 4) f.x = -4;
          ctx.fillStyle = `rgba(255, 222, 0, ${f.a})`;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 2 * Math.PI); ctx.fill();
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // 开场任务与比赛指南
  function renderOverview() {
    const parts = [
      ['boxProblem', '全班抽签', '帮另一位同学解决生意难题'],
      ['boxFun', '做一个网页', '小游戏、趣味测试或拆礼物'],
      ['boxEve', '藏好彩蛋再交卷', '提交作品和交接文档']
    ];
    $('#formula-visual').innerHTML = parts.map(([key, title, desc]) => `
      <div class="route-stop">${ART.formula[key]}<div><h2>${title}</h2><p>${desc}</p></div></div>`
    ).join(ART.icon('arrow'));

    const selectGuide = (page) => {
      $$('[data-guide]').forEach((btn) => {
        const active = page === btn.dataset.guide;
        btn.setAttribute('aria-pressed', active);
        document.getElementById('overview-' + btn.dataset.guide).hidden = !active;
      });
    };
    $$('[data-guide]').forEach((btn) => btn.addEventListener('click', () => selectGuide(btn.dataset.guide)));
    $('#open-guide').addEventListener('click', () => selectGuide('formats'));
    selectGuide('formats');
    window.StudioDemos.mount($('#overview-formats'));
    const agenda = [
      '抽取题目和玩法', '确认需求', '制作网页', '互测、交卷和交接',
      '茶歇，检查作品链接', '路演、试玩和投票', '锁票和颁奖', '启动陪跑，全班合影'
    ];
    $('#overview-timeline').innerHTML = D.schedule.map((item, i) => `
      <button data-jump-tl="${i ? i+1 : 1}" title="${escapeHtml(item.desc)}">
        <time>${escapeHtml(item.time)}</time><strong>${escapeHtml(agenda[i] || item.title)}</strong>${ART.icon('arrow')}
      </button>`).join('');
    $$('[data-jump-tl]').forEach((el) => {
      el.addEventListener('click', () => Flow.preview(Number(el.dataset.jumpTl)));
    });

    $('#overview-prizes').innerHTML = D.awards.top3.map((p, i) => `
      <div class="card prize-visual-card">
        ${ART.prizes['rank' + (i + 1)]}
        <div class="fv-code">${escapeHtml(p.rank)}</div>
        <h4>${escapeHtml(p.prize)}</h4>
        <strong>${escapeHtml(p.value)}</strong><p>${escapeHtml(p.extra)}</p>
      </div>`).join('');
  }

  // ==================== 环节 02：全班同抽，个人重抽 ====================
  const seats = new Map();
  const Reel = window.DrawReel;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  let syncedOnce = SYNC.getSnapshot().connected;
  let dealing = false;
  let awaitingDeal = false;
  let selectedTask = null;

  function drawDetail(sid) {
    const pick = SYNC.getSnapshot().draws[sid];
    if (!pick) {
      $('#task').close();
      return;
    }
    const card = getCard(pick.problemOwnerId);
    const format = getFormat(pick.formatId);
    $('#task-heading').textContent = `${getStudent(sid).name} → ${card.ownerName}`;
    $('#task-attempt').textContent = `第 ${pick.redraws + 1} 签 · 剩余 ${SYNC.maxRedraws - pick.redraws} 次重抽机会`;
    $('#task-problem').textContent = card.problemTitle;
    $('#slot-problem-brief').textContent = card.problemBrief;
    $('#task-format').textContent = format.tag;
    $('#slot-format-desc').textContent = format.winTip;
    $('#task-eve').textContent = pick.eveEgg;
  }

  function buildSeats() {
    D.students.forEach((s, index) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'deal-seat';
      el.dataset.sid = s.id;
      el.setAttribute('aria-haspopup', 'dialog');
      el.innerHTML = `<span class="seat-label"><span>${s.id}</span><strong>${escapeHtml(s.name)}</strong></span>
        <span class="seat-window"></span>
        <span class="seat-chances"></span>`;
      const seat = { el, index, id: s.id, window: $('.seat-window', el), key: '', reel: null };
      seats.set(s.id, seat);
      el.addEventListener('click', () => {
        if (seat.reel || !SYNC.getSnapshot().draws[s.id]) return;
        selectedTask = s.id;
        drawDetail(s.id);
        openSheet('task');
      });
      $('#deal-wall').append(el);
    });
  }

  function updateLights(seat, used = 0) {
    $('.seat-chances', seat.el).innerHTML = Reel.lights(SYNC.maxRedraws - used);
  }

  function startReel(seat, past = []) {
    clearTimeout(seat.timer);
    seat.reel?.cancel();
    seat.el.disabled = true;
    seat.el.classList.remove('landed');
    seat.el.classList.add('rolling-now');
    seat.el.setAttribute('aria-busy', 'true');
    seat.group = !past.length;
    if (seat.group) updateLights(seat);
    seat.reel = Reel.spin(seat.window, seat.id, { past, quiet: !ui.motionOn });
  }

  function settle(seat, landed = false) {
    const pick = SYNC.getSnapshot().draws[seat.id];
    seat.reel?.cancel();
    seat.reel = null;
    seat.group = false;
    clearTimeout(seat.timer);
    seat.el.removeAttribute('aria-busy');
    seat.el.classList.remove('rolling-now');
    seat.el.classList.toggle('landed', landed);
    seat.el.disabled = !pick;
    updateLights(seat, pick?.redraws);
    if (!pick) seat.window.innerHTML = ART.formula.boxProblem;
    else if (!landed) seat.window.replaceChildren(Reel.card(pick));
    if (landed) seat.timer = setTimeout(() => seat.el.classList.remove('landed'), 1650);
  }

  async function landReel(seat, pick, minimumMs, stagger = 0) {
    const reel = seat.reel;
    await reel.stop(pick, minimumMs, stagger);
    // A reset or another redraw may have replaced this reel in the meantime.
    if (seat.reel !== reel) return;
    settle(seat, true);
    if (!dealing || seat.index % 3 === 0) playBeep(520 + 25 * seat.index, .075, 'triangle', .07);
    updateDealStatus();
  }

  function updateDealStatus() {
    const { room, draws, connected } = SYNC.getSnapshot();
    const count = Object.keys(draws).length;
    const complete = count === seats.size;
    const rolling = [...seats.values()].filter(seat => seat.reel);
    const busy = dealing || rolling.length > 0;
    const group = dealing || rolling.some(seat => seat.group);
    const landed = seats.size - rolling.length;
    $('#deal-wall').classList.toggle('solo-roll', !group && rolling.length > 0);
    const launch = $('#btn-draw-all');
    launch.textContent = group ? '正在抽签…' : count ? '新一轮抽签' : '全班开抽';
    launch.disabled = busy || !connected;
    launch.classList.toggle('btn-primary', !complete || group);
    $('#show-draws').disabled = busy;
    $('#btn-reset-draw').disabled = busy || !count || !connected;
    $('#to-battle').hidden = !complete || group;
    $('#to-battle').disabled = busy;
    const gate = $('#btn-toggle-draw-open');
    gate.hidden = !complete || group;
    gate.disabled = busy || !connected;
    gate.textContent = room.drawOpen ? '暂停重抽' : '开放重抽';
    $('#draw-progress-text').textContent = !connected ? '正在连接课堂…'
      : group ? (landed ? `已落签 ${landed} / ${seats.size}` : '全班抽签中') : rolling.length ? `${rolling.length} 人重抽中`
      : count ? `已落签 ${count} / ${seats.size}` : `全班 ${seats.size} 人`;
    $('#draw-hint').textContent = group ? '正在抽取同学和玩法…'
      : rolling.length ? `${rolling.length <= 3 ? rolling.map(s => getStudent(s.id).name).join('、') : rolling.length + ' 位同学'} 正在重抽…`
      : !count ? '给另一位同学做一个网页。首轮统一抽签，每人可再重抽 2 次。'
      : !complete ? '上轮还有同学未落签，开始新一轮可为全班重新分配。'
      : room.drawOpen ? '点名字看题目 · 每盏亮灯代表 1 次重抽机会' : '已暂停重抽 · 点名字看题目';
  }

  function renderDrawSection() {
    const snap = SYNC.getSnapshot();
    const live = syncedOnce && $('#panel-draw').classList.contains('active') && SYNC.isTeacherAuthed();
    if (snap.connected) syncedOnce = true;
    for (const seat of seats.values()) {
      const pick = snap.draws[seat.id];
      const key = pick ? `${pick.firstAt}/${pick.redraws}` : 'waiting';
      if (key === seat.key) continue;
      const redraw = pick?.redraws > 0 && seat.key.startsWith(pick.firstAt + '/');
      const newRound = pick && seat.key && !seat.key.startsWith(pick.firstAt + '/');
      seat.key = key;
      // During the initial spin, an update to the previous hand must not
      // take over the new round. Once published, allow immediate redraws.
      if (awaitingDeal || (dealing && !redraw)) continue;
      if (live && (redraw || newRound)) {
        startReel(seat, pick.history);
        landReel(seat, pick, 1400, redraw ? 0 : Math.random() * 1600);
      } else {
        settle(seat);
      }
    }
    updateDealStatus();
    if ($('#task').open) drawDetail(selectedTask);
    $('#draw-table-body').innerHTML = D.students.map(s => {
      const a = snap.draws[s.id];
      const c = a && getCard(a.problemOwnerId);
      const values = a ? [c.ownerName, c.problemTitle, getFormat(a.formatId).tag, a.eveEgg, a.redraws + ' / 2']
        : ['待抽签', '—', '—', '—', '—'];
      return `<tr><td><strong>${escapeHtml(s.id + ' · ' + s.name)}</strong></td>${values.map(v => `<td>${escapeHtml(v)}</td>`).join('')}</tr>`;
    }).join('');
  }

  async function dealClass() {
    if (dealing) return;
    const replace = Object.keys(SYNC.getSnapshot().draws).length > 0;
    if (replace && !confirm('为全班重新抽签？每个人的题目和玩法会重新分配，重抽次数恢复为 2 次。已交作品和投票会保留。')) return;
    dealing = true;
    awaitingDeal = true;
    for (const seat of seats.values()) startReel(seat);
    updateDealStatus();
    playBeep(440, .12, 'sine', .1);
    try {
      // Keep the windows moving during the network write, even if it is slow.
      await wait(1800);
      await SYNC.teacherDrawAll(replace);
      awaitingDeal = false;
      const { draws } = SYNC.getSnapshot();
      // Spread the finishes across the room in a fresh order each round.
      await Promise.all(shuffle([...seats.values()]).map((seat, i) =>
        landReel(seat, draws[seat.id], 1800, (i + Math.random()) * 120)));
      playFanfare();
    } catch (err) {
      showToast(err.message || '全班抽签失败，请重试。');
    } finally {
      dealing = false;
      awaitingDeal = false;
      for (const seat of seats.values()) if (seat.reel && seat.group) settle(seat);
      renderDrawSection();
    }
  }

  function initDrawEvents() {
    buildSeats();
    $('#btn-draw-all').addEventListener('click', dealClass);
    $('#btn-toggle-draw-open').addEventListener('click', async () => {
      const open = !SYNC.getSnapshot().room.drawOpen;
      try {
        await SYNC.updateRoom({ drawOpen: open });
      } catch (err) { showToast(err.message); }
    });
    $('#btn-reset-draw').addEventListener('click', async () => {
      if (!confirm('清空全班抽签结果和重抽次数，回到等待开抽？已交作品和投票会保留。')) return;
      try {
        await SYNC.teacherResetDraws();
        $('#draw-options').close();
      } catch (err) { showToast(err.message); }
    });

    $('#btn-copy-draw-summary').addEventListener('click', () => {
      const snap = SYNC.getSnapshot();
      const lines = ['【九炼成钢 Day 09 · 全班跨界抽签结果】'];
      D.students.forEach((s) => {
        const a = snap.draws[s.id];
        if (!a) lines.push(`${s.id} ${s.name}：待抽签`);
        else {
          const c = getCard(a.problemOwnerId);
          const f = getFormat(a.formatId);
          const who = `给 ${c.ownerName}`;
          lines.push(`${s.id} ${s.name}｜[${who}] ${c.problemTitle} ×【${f.tag}】`);
        }
      });
      copyText(lines.join('\n'), '全班抽签结果已复制，可直接发微信群！');
    });

    $('#btn-export-draw-csv').addEventListener('click', () => {
      const snap = SYNC.getSnapshot();
      const rows = [['学号', '参赛老板', '甲方归属', '问题盲盒卡', '好玩形态卡', '平安夜彩蛋', '已重抽次数']];
      D.students.forEach((s) => {
        const a = snap.draws[s.id];
        if (!a) rows.push([s.id, s.name, '待抽签', '', '', '', '']);
        else {
          const c = getCard(a.problemOwnerId);
          const f = getFormat(a.formatId);
          rows.push([s.id, s.name, c.ownerName, c.problemTitle, f.tag, a.eveEgg, a.redraws]);
        }
      });
      downloadCsv('九炼成钢Day09-平安夜盲盒抽签表.csv', rows);
      showToast('已导出抽签 CSV 表格');
    });

    const modal = $('#modal-edit-cards');
    $('#btn-edit-cards').addEventListener('click', () => {
      $('#edit-cards-list').innerHTML = D.students
        .map((s) => {
          const c = getCard(s.id);
          return `
          <div class="card" style="padding:14px;">
            <div style="font-family:var(--font-mono);font-size:13px;color:var(--gold);margin-bottom:6px;">NO.${s.id} · ${escapeHtml(s.name)}（${escapeHtml(s.industry)}）</div>
            <input class="text-input edit-title" data-sid="${s.id}" value="${escapeHtml(c.problemTitle)}" style="width:100%;margin-bottom:8px;" />
            <input class="text-input edit-brief" data-sid="${s.id}" value="${escapeHtml(c.problemBrief)}" style="width:100%;" />
          </div>`;
        })
        .join('');
      openSheet(modal.id);
    });
    $('#btn-close-modal').addEventListener('click', () => modal.close());
    $('#btn-save-cards').addEventListener('click', async () => {
      const customCards = {};
      $$('.edit-title').forEach((inp) => {
        const sid = inp.dataset.sid;
        const briefEl = $(`.edit-brief[data-sid="${sid}"]`);
        customCards[sid] = {
          problemTitle: inp.value.trim() || getStudent(sid).problemTitle,
          problemBrief: (briefEl && briefEl.value.trim()) || getStudent(sid).problemBrief
        };
      });
      await SYNC.updateRoom({ customCards });
      modal.close();
      renderDrawSection();
      showToast('14 张问题盲盒卡已同步更新！');
    });
    $('#btn-restore-default-cards').addEventListener('click', async () => {
      await SYNC.updateRoom({ customCards: {} });
      modal.close();
      renderDrawSection();
      showToast('已恢复默认题库');
    });
  }

  // ==================== 环节 03：100 分钟全员同步倒计时 & 实时交卷墙 ====================
  let battleTickTimer = null;
  let lastPhaseId = null, soundedAt = null;

  const phaseCopy = {
    phase1: ['定需求', '20 分钟', '先和出题人聊 5 分钟，只定一个玩法，先别写代码。'],
    phase2: ['做网页', '60 分钟', '先把核心玩法做出来，剩 50 分钟时用手机试一遍。'],
    phase3: ['互测交卷', '20 分钟', '请同学试玩，修好问题后提交网页和交接文档。']
  };

  function getActivePhase(sec) {
    return D.phases[Flow.phase(sec)];
  }

  // Reuse the flip clock's leaves between ticks, including repeated room updates.
  function renderCounter(time) {
    const dial = $('#battle-clock-digits');
    if (dial.getAttribute('aria-label') === time) return;
    dial.setAttribute('aria-label', time);
    const rebuild = dial.children.length !== time.length;
    if (rebuild) {
      dial.replaceChildren(...Array.from(time, (char) => {
        const leaf = document.createElement('span');
        leaf.className = char === ':' ? 'separator' : 'leaf';
        leaf.setAttribute('aria-hidden', 'true');
        return leaf;
      }));
    }
    const animate = !rebuild && ui.motionOn && $('#panel-battle').classList.contains('active') &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let i = 0; i < time.length; i++) {
      const leaf = dial.children[i];
      if (leaf.textContent === time[i]) continue;
      leaf.textContent = time[i];
      if (animate && leaf.animate) {
        leaf.animate([{ transform: 'perspective(4em) rotateX(-22deg)', opacity: .68 },
          { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
      }
    }
  }

  function renderBattleClock() {
    const snap = SYNC.getSnapshot();
    const r = snap.room;
    const sec = SYNC.getRemainingBattleSeconds();
    const phase = getActivePhase(sec);
    const box = $('#battle-clock-box');
    const isUrgent = sec <= 20 * 60;
    const elapsedPct = Math.min(100, Math.max(0, ((100 * 60 - sec) / (100 * 60)) * 100));

    if (lastPhaseId && lastPhaseId !== phase.id && r.battleRunning && r.activeTab==='battle' && SYNC.isTeacherAuthed()) {
      playWhistle();
      showToast(phaseCopy[phase.id][0]);
    }
    lastPhaseId = phase.id;

    if (r.activeTab === 'battle' && r.battleRunning && !sec && SYNC.isTeacherAuthed() && soundedAt !== r.battleEndsAt) {
      soundedAt = r.battleEndsAt;
      playFanfare();
      showToast('创作时间到，请核对交卷进度');
    }

    box.classList.toggle('urgent', isUrgent);
    const [name, , task] = phaseCopy[phase.id];
    const hint = phase.id === 'phase2' && sec <= 50 * 60 ? '拿手机点一遍，修好卡住的地方，再加平安夜彩蛋。' : task;
    $('#battle-phase-badge').textContent = sec ? name : '时间到';
    renderCounter(formatMMSS(sec));
    $('#battle-phase-alert').textContent = !sec
      ? (r.submitOpen === false ? '已锁卷，确认后进入茶歇。' : '请停止修改，提交最后的作品。')
      : hint;
    $('#runner-bar-fill').style.width = `${elapsedPct}%`;
    $('#btn-battle-toggle').hidden = !sec;
    $('#to-break').className = sec ? 'text-link' : 'btn btn-primary';
    $('#to-break').textContent = r.submitOpen ? '锁卷并茶歇' : '开始茶歇';
    $('#btn-battle-toggle').textContent = r.battleRunning ? '暂停计时' : sec < 100 * 60 && sec > 0 ? '继续计时' : '开始倒计时';
    $$('#battle-phase-cards span').forEach((el) => el.classList.toggle('active', el.dataset.phaseId === phase.id));
  }

  let activeModalPromptBody = '';

  function openTextModal(kicker, title, bodyText) {
    activeModalPromptBody = bodyText;
    $('#mp-kicker').textContent = kicker;
    $('#mp-title').textContent = title;
    $('#mp-body').textContent = bodyText;
    openSheet('modal-prompt-view');
  }

  function renderBattleStatic() {
    $('#battle-phase-cards').innerHTML = D.phases.map((ph) => {
      const [name, duration] = phaseCopy[ph.id];
      return `<span data-phase-id="${ph.id}">${name} <small>${duration}</small></span>`;
    }).join('');

    $('#battle-bots').innerHTML = D.prompts
      .map(
        (p) => `
      <div class="bot-card" data-bot-copy="${p.step}">
        ${ART.bots[p.step]}
        <div class="bot-step">BOT ${escapeHtml(p.step)} · ${escapeHtml(p.bot.split(' Bot')[0])}</div>
        <h4>${escapeHtml(p.title)}</h4>
        <div class="btn-group">
          <button class="btn btn-primary btn-sm" data-copy-prompt="${p.step}">复制指令</button>
          <button class="btn btn-sm" data-view-prompt="${p.step}">看全文</button>
        </div>
      </div>`
      )
      .join('');

    $$('[data-copy-prompt]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const p = D.prompts.find((x) => x.step === btn.dataset.copyPrompt);
        if (p) { playBeep(740, 0.08); copyText(p.body, `已复制「${p.bot}」开工指令！`); }
      });
    });

    $$('[data-view-prompt]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const p = D.prompts.find((x) => x.step === btn.dataset.viewPrompt);
        if (p) openTextModal(`BOT ${p.step} · ${p.bot}`, p.title, p.body);
      });
    });

    $$('[data-bot-copy]').forEach((card) => {
      card.addEventListener('click', () => {
        const p = D.prompts.find((x) => x.step === card.dataset.botCopy);
        if (p) { playBeep(740, 0.08); copyText(p.body, `已复制「${p.bot}」开工指令！`); }
      });
    });

    $('#btn-close-prompt-modal').addEventListener('click', () => $('#modal-prompt-view').close());
    $('#btn-copy-modal-prompt').addEventListener('click', () => copyText(activeModalPromptBody, '内容已复制！'));

    renderSubmitWall();
    renderBattleClock();
  }

  function renderSubmitWall() {
    const snap = SYNC.getSnapshot();
    const subs = snap.submissions || {};
    const doneCount = D.students.filter((s) => subs[s.id] && subs[s.id].submitted).length;
    $('#submit-count-tag').textContent = `${snap.room.submitOpen === false ? '已锁卷' : '已交卷'} ${doneCount} / ${D.students.length}`;
    $('#btn-toggle-submit-open').textContent = snap.room.submitOpen !== false ? '锁定交卷' : '重新开放交卷';

    $('#submit-wall').innerHTML = D.students
      .map((s) => {
        const sub = subs[s.id];
        const ok = Boolean(sub && sub.submitted);
        const workLabel = sub && sub.workTitle
          ? sub.workTitle
          : (sub && sub.hasHtml ? '已传 HTML 作品' : (sub && sub.workUrl ? '已交在线链接' : ''));
        return `
        <button class="submit-tile ${ok ? 'submitted' : ''}" data-sub-sid="${s.id}" title="${ok ? '点击打开作品（Shift+点击切换交卷状态）' : '点击手动标记交卷'}">
          <div class="lamp"></div>
          <div class="st-name">${escapeHtml(s.name)}</div>
          <div class="st-flag">${ok ? 'NO.' + s.id + ' 已交卷 ✓' : 'NO.' + s.id + ' 开发中'}</div>
          ${workLabel ? `<div class="st-work">${escapeHtml(workLabel)}</div>` : ''}
        </button>`;
      })
      .join('');

    $$('[data-sub-sid]').forEach((tile) => {
      tile.addEventListener('click', async (ev) => {
        const sid = tile.dataset.subSid;
        const effUrl = SYNC.getEffectiveWorkUrl(sid);
        const cur = Boolean(subs[sid] && subs[sid].submitted);
        if (cur && effUrl && !ev.shiftKey) {
          window.open(effUrl, '_blank', 'noopener');
          return;
        }
        await SYNC.submitWork(sid, { submitted: !cur }, { by: 'teacher' });
        if (!cur) playBeep(880, 0.08, 'sine', 0.1);
        renderSubmitWall();
      });
    });
  }

  function initBattleEvents() {
    battleTickTimer = setInterval(() => {
      Flow.render();
      renderBattleClock();
      renderPitchTimer();
    }, 500);

    $('#btn-toggle-submit-open').addEventListener('click', async () => {
      const cur = SYNC.getSnapshot().room.submitOpen !== false;
      if (!await saveControl({ submitOpen: !cur })) return;
      renderSubmitWall();
      showToast(!cur ? '已开启学员端交卷通道' : '已锁卷！学员端将暂停修改作业');
    });

    $('#btn-battle-toggle').addEventListener('click', async () => {
      const r = SYNC.getSnapshot().room;
      if (r.battleRunning) {
        const rem = SYNC.getRemainingBattleSeconds();
        await saveControl({ battleRunning: false, battleSeconds: rem, battleEndsAt: null });
      } else {
        let baseSec = SYNC.getRemainingBattleSeconds();
        if (baseSec <= 0) baseSec = 100 * 60;
        playWhistle();
        await saveControl({
          battleRunning: true,
          battleSeconds: baseSec,
          battleEndsAt: Date.now() + baseSec * 1000
        });
      }
      renderBattleClock();
    });

    const adjustMinutes = async (deltaMin) => {
      const r = SYNC.getSnapshot().room;
      const nextSec = Math.min(180 * 60, Math.max(0, SYNC.getRemainingBattleSeconds() + deltaMin * 60));
      if (!await saveControl({
        battleSeconds: nextSec,
        battleRunning: r.battleRunning && nextSec > 0,
        battleEndsAt: r.battleRunning && nextSec > 0 ? Date.now() + nextSec * 1000 : null
      })) return;
      renderBattleClock();
      showToast('剩余 ' + formatMMSS(nextSec));
    };

    $('#btn-battle-plus5').addEventListener('click', () => adjustMinutes(5));
    $('#btn-battle-minus5').addEventListener('click', () => adjustMinutes(-5));
    $('#btn-battle-whistle').addEventListener('click', () => {
      playWhistle();
      showToast('已吹哨提醒');
    });

    $$('[data-preset-min]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sec = Number(btn.dataset.presetMin) * 60;
        if (!await saveControl({ battleRunning: false, battleSeconds: sec, battleEndsAt: null })) return;
        renderBattleClock();
        $('#clock-options').close();
      });
    });
  }

  // ==================== 环节 04：快闪路演（自动同步学员作品二维码与实时票池） ====================
  const RING_CIRC = 2 * Math.PI * 42;
  let reviewer = '', lastClockEnd = null, warnedEnd = null;
  const nextMode = { pitch: 'review', review:'vote' };
  function renderPitchTimer() {
    const r = SYNC.getSnapshot().room;
    const t = Flow.clock(r);
    const over = !t.seconds;
    const active = SYNC.getSnapshot().connected && ['pitch','break'].includes(r.activeTab) && !(r.activeTab === 'pitch' && Flow.finished(r));
    if (active && t.end && t.end !== lastClockEnd && SYNC.isTeacherAuthed()) {
      if (over) {
        lastClockEnd = t.end;
        playWhistle();
        showToast(t.label + '结束，请老师确认下一步');
      } else if (t.seconds <= 30 && warnedEnd !== t.end) {
        warnedEnd = t.end;
        playBeep(880,.16);
      }
    }
    const toggle = t.running ? '暂停计时' : over ? '重新计时' : t.seconds < t.max ? '继续计时' : '开始计时';
    if (r.activeTab === 'break') {
      $('#tea-clock').textContent = formatMMSS(t.seconds);
      $('#tea-pause').textContent = over ? '再加 5 分钟' : toggle;
      $('#tea-title').textContent = over ? '茶歇结束，请第一位上台' : '请休息，稍后路演';
      return;
    }
    $('#pitch-timer-row').classList.toggle('warn',t.seconds <= 30);
    $('#pitch-timer-digits').textContent = formatMMSS(t.seconds);
    $('#pitch-timer-row .ring-fg').setAttribute('stroke-dashoffset', String(RING_CIRC * (1 - t.seconds / t.max)));
    const done = Flow.finished(r);
    const advance = nextMode[t.mode];
    const btn = $('#btn-pitch-start');
    btn.hidden = done || (over && !advance);
    btn.textContent = over && advance ? '开始' + Flow.modes[advance][0] : toggle;
    $('#btn-pitch-next').classList.toggle('btn-primary',over && !advance);
    for (const [key,mode] of [['3m','pitch'],['1m','review'],['vote','vote']]) {
      $('#btn-pitch-'+key).setAttribute('aria-pressed',t.mode===mode);
    }
    let cue = t.seconds > 150 ? '请介绍你在帮谁解决什么问题。' : t.seconds > 30 ? '请大家扫码试玩，找一找平安夜彩蛋。' : '最后 30 秒，展示交接文档。';
    if ((t.mode==='pitch' && over) || t.mode==='review') cue = reviewer;
    if ((t.mode==='review' && over) || t.mode==='vote') cue = '请大家投票，下一位准备上台。';
    if (!r.pitchOrder[r.pitchIndex+1] && (t.mode==='vote' || (t.mode==='review' && over))) cue = '最后一位，请大家确认投票。';
    if (t.mode === 'vote' && over) cue = '换场时间到，请老师确认下一步。';
    $('#pitch-timer-label').textContent = done ? '全员展示结束，确认投票后进入颁奖。' : cue;
  }

  function renderTea() {
    const { room:r, submissions } = SYNC.getSnapshot();
    if (r.activeTab !== 'break') return;
    const [first,second] = r.pitchOrder.map(id=>getStudent(id).name);
    $('#tea-line').textContent = '第一位　'+first+'　·　第二位　'+second;
    $('#tea-edit').textContent = (r.submitOpen ? '补交中' : '已锁卷') + ' · 交卷进度';
    const works = r.pitchOrder.map(id=>({id, name:getStudent(id).name, url:submissions[id]?.submitted && SYNC.getEffectiveWorkUrl(id)}));
    $('#tea-submitted').textContent = `作品链接　${works.filter(w=>w.url).length} / ${works.length}`;
    $('#tea-works').innerHTML = works.map((w,i)=>{
      const label = `<span>${String(i+1).padStart(2,'0')}</span> ${escapeHtml(w.name)}`;
      return w.url ? `<a href="${escapeHtml(w.url)}" target="_blank" rel="noopener">${label} ↗</a>`
        : `<span>${label}<small>${submissions[w.id]?.submitted ? '缺链接' : '未交'}</small></span>`;
    }).join('');
  }

  function toggleStageClock() {
    const r = SYNC.getSnapshot().room;
    const t = Flow.clock(r);
    if (!t.seconds && nextMode[t.mode]) {
      saveControl({pitchDone: Flow.clockPatch(r,nextMode[t.mode],true)});
    } else {
      saveControl({pitchDone: Flow.clockPatch(r,t.mode,!t.running,t.seconds || (t.mode==='break'?300:t.max))});
    }
  }

  function renderPitchQR(urlStr) {
    const canvas = $('#pitch-qr-canvas');
    const trimmed = (urlStr || '').trim();
    $('#btn-open-url').hidden = !trimmed;
    $('#add-pitch-url').hidden = Boolean(trimmed);
    canvas.hidden = true;
    if (!trimmed) {
      $('#pitch-qr-caption').textContent = '等待提交作品';
      return;
    }
    try {
      window.SimpleQR.renderToCanvas(canvas, trimmed, { fg: '#030303', bg: '#ffffff', quietZone: 4 });
      canvas.hidden = false;
      $('#pitch-qr-caption').textContent = '扫码试玩';
    } catch (err) {
      $('#pitch-qr-caption').textContent = '链接过长，请换短链接';
    }
  }

  function renderPitchStage() {
    const snap = SYNC.getSnapshot();
    const r = snap.room;
    const order = r.pitchOrder || D.students.map((s) => s.id);
    const pIdx = Math.min(order.length - 1, Math.max(0, r.pitchIndex || 0));

    const totalVotes = snap.votes.length;
    const voterCount = new Set(snap.votes.map((v) => v.voterId)).size;
    $('#pitch-live-votes').textContent = `${voterCount} 人投票 · ${totalVotes} 票`;

    $('#pitch-order-heading').textContent = r.activeTab === 'break' ? '出场顺序 · 点击姓名调至首位' : '出场顺序';
    $('#pitch-queue').innerHTML = order
      .map((sid, idx) => {
        const s = getStudent(sid);
        const cur = idx === pIdx;
        const done = Boolean(r.pitchDone && r.pitchDone[sid]);
        const hasUrl = Boolean(SYNC.getEffectiveWorkUrl(sid));
        return `
        <button class="queue-item ${cur ? 'current' : ''} ${done && !cur ? 'done' : ''}" data-q-idx="${idx}">
          <span><b style="font-family:var(--font-mono);margin-right:8px;">#${String(idx + 1).padStart(2, '0')}</b>${escapeHtml(s.name)}</span>
          <span style="font-family:var(--font-mono);font-size:12px;">${done ? '已演 ✓' : hasUrl ? '已就绪' : '待交'}</span>
        </button>`;
      })
      .join('');

    $$('[data-q-idx]').forEach((el) => {
      el.addEventListener('click', async () => {
        const r = SYNC.getSnapshot().room;
        if (r.activeTab === 'break') {
          const order = r.pitchOrder.filter(id=>id !== r.pitchOrder[Number(el.dataset.qIdx)]);
          order.unshift(r.pitchOrder[Number(el.dataset.qIdx)]);
          if (!await saveControl({pitchOrder:order, pitchIndex:0})) return;
        } else {
          const index = Number(el.dataset.qIdx);
          if (!confirm('切到这位同学，重新准备 3 分钟展示？')) return;
          const done = Flow.clockPatch(r,'pitch');
          delete done[r.pitchOrder[index]];
          if (!await saveControl({pitchIndex:index, pitchDone:done})) return;
        }
        renderPitchStage();
        $('#pitch-order').close();
      });
    });

    const sid = order[pIdx] || D.students[0].id;
    const stu = getStudent(sid);
    const assign = snap.draws[sid];
    const sub = snap.submissions[sid];

    const next = order[pIdx + 1];
    $('#pitch-meta-line').textContent = `第 ${pIdx + 1} / ${order.length} 位`;
    $('#up-next').textContent = next ? `下一位　${getStudent(next).name}` : '出场顺序';
    const complete = Flow.finished(r);
    $('#to-awards').hidden = !complete;
    $('#btn-pitch-next').hidden = complete;
    $('#pitch-timer-row').hidden = complete;
    $('#btn-pitch-next').innerHTML = (next ? '下一位 ' : '结束路演 ') + ART.icon('arrow');

    $('#pitch-speaker-name').textContent = stu.name;
    const card = assign && getCard(assign.problemOwnerId);
    const fmt = assign && getFormat(assign.formatId);
    reviewer = card
      ? `请${card.ownerName}用 1 分钟点评。` : '请导师用 1 分钟点评。';
    const title = sub?.workTitle || card?.problemTitle || stu.industry;
    $('#pitch-work-title').textContent = title;
    $('#pitch-info-heading').textContent = stu.name + '的作品';
    $('#pitch-task-title').textContent = sub?.workTitle || '作品介绍';
    $('#pitch-task-sub').textContent = [
      card && `${card.problemTitle} · ${fmt.tag}`,
      sub?.workNote, assign && `平安夜彩蛋 · ${assign.eveEgg}`
    ].filter(Boolean).join('\n') || stu.industry;
    $('#pitch-client-line').textContent = reviewer;

    const handoffBtn = $('#btn-view-handoff');
    handoffBtn.hidden = !(sub && sub.hasHandoff);

    const effUrl = SYNC.getEffectiveWorkUrl(sid);
    const urlInput = $('#pitch-url-input');
    if (document.activeElement !== urlInput) {
      urlInput.value = (sub && sub.workUrl) || effUrl || '';
    }
    renderPitchQR(effUrl);
    renderPitchTimer();
  }

  function initPitchEvents() {
    $('#btn-shuffle-pitch').addEventListener('click', async () => {
      const pitchOrder = shuffle(D.students.map((s) => s.id));
      const r = SYNC.getSnapshot().room;
      if (r.activeTab === 'pitch' && !confirm('确定重新排序并重置路演进度？')) return;
      await saveControl({ pitchOrder, pitchIndex: 0, pitchDone: r.activeTab === 'break' ? {_clock:r.pitchDone?._clock} : {} });
      playWhistle();
      renderPitchStage();
      showToast('已更新路演顺序');
    });

    $('#btn-view-handoff').addEventListener('click', async () => {
      const snap = SYNC.getSnapshot();
      const sid = snap.room.pitchOrder[snap.room.pitchIndex || 0];
      const stu = getStudent(sid);
      const detail = await SYNC.fetchWorkDetail(sid);
      openTextModal(`NO.${stu.id} ${stu.name} · HANDOFF.md`, detail.workTitle || '平安夜项目交接文档', detail.handoffMd || '暂无交接文档内容');
    });

    const saveCurrentUrl = async () => {
      const snap = SYNC.getSnapshot();
      const sid = snap.room.pitchOrder[snap.room.pitchIndex || 0];
      const val = $('#pitch-url-input').value.trim();
      await SYNC.submitWork(sid, { workUrl: val, submitted: Boolean(val || (snap.submissions[sid] && snap.submissions[sid].hasHtml)) }, { by: 'teacher' });
      renderPitchStage();
      renderSubmitWall();
      $('#pitch-info').close();
      showToast(val ? '作品链接已保存' : '已更新作品链接');
    };
    $('#btn-save-url').addEventListener('click', saveCurrentUrl);
    $('#pitch-url-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveCurrentUrl(); });

    $('#btn-open-url').addEventListener('click', () => {
      const snap = SYNC.getSnapshot();
      const sid = snap.room.pitchOrder[snap.room.pitchIndex || 0];
      const val = SYNC.getEffectiveWorkUrl(sid) || $('#pitch-url-input').value.trim();
      if (!val) { showToast('当前选手暂未提交作品链接'); return; }
      window.open(/^https?:\/\//i.test(val) ? val : 'https://' + val, '_blank', 'noopener');
    });

    $('#btn-pitch-start').addEventListener('click',toggleStageClock);
    $('#tea-pause').addEventListener('click',toggleStageClock);
    for (const [key,mode] of [['3m','pitch'],['1m','review'],['vote','vote']]) {
      $('#btn-pitch-'+key).onclick = () => {
        const r = SYNC.getSnapshot().room;
        if (Flow.finished(r)) return;
        if (Flow.clock(r).running && !confirm('结束当前计时，重新准备'+Flow.modes[mode][0]+'？')) return;
        saveControl({pitchDone:Flow.clockPatch(r,mode)});
      };
    }
    $('#btn-pitch-next').addEventListener('click', async () => {
      const r = SYNC.getSnapshot().room;
      const order = r.pitchOrder;
      const idx = r.pitchIndex || 0;
      const sid = order[idx];
      const t = Flow.clock(r);
      if ((t.mode !== 'vote' || t.seconds > 0) && !confirm('提前结束这位同学的展示、点评和换场？')) return;
      const pitchDone = {...Flow.clockPatch(r, 'pitch'), [sid]:true};
      if (order[idx + 1]) delete pitchDone[order[idx+1]];
      const nextIdx = idx < order.length - 1 ? idx + 1 : idx;
      if (idx >= order.length - 1) showToast('最后一位路演结束');
      await saveControl({ pitchDone, pitchIndex: nextIdx });
      renderPitchStage();
    });
  }

  // 颁奖与实时投票
  function makeDonutSvg(pct) {
    const c = 2 * Math.PI * 36;
    const offset = c * (1 - pct / 100);
    return `<svg class="donut-svg" viewBox="0 0 92 92">
      <circle cx="46" cy="46" r="36" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="10"/>
      <circle cx="46" cy="46" r="36" fill="none" stroke="#ffde00" stroke-width="10" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 46 46)"/>
      <text x="46" y="53" fill="#ffde00" font-size="22" font-weight="900" text-anchor="middle" font-family="monospace">${pct}</text>
    </svg>`;
  }

  function renderAwardsStatic() {
    const criteria = [
      ['创意与趣味', '大家愿意玩到最后吗？平安夜彩蛋有惊喜吗？'],
      ['生意与分享', '解决了客户的问题吗？玩过的人愿意分享吗？'],
      ['完成与交接', '手机能顺畅玩完吗？别人看交接文档能接着做吗？']
    ];
    $('#judge-dimensions').innerHTML = D.scoring.judgeDimensions.map((d, i) => {
      const [name, desc] = criteria[i] || [d.name, d.desc];
      return `<div class="card donut-card">
        ${makeDonutSvg(d.max)}
        <div><h4>${escapeHtml(name)}</h4><p>${escapeHtml(desc)}</p></div>
      </div>`;
    }).join('');
    $('#special-awards').innerHTML = D.awards.specials.map((sp, i) => `
      <div class="kt-sign">${ART.specials[i] || ART.icon('medal')}
        <h4>${escapeHtml(sp.title)}</h4>
        <p>${escapeHtml(sp.desc)}</p>
      </div>`).join('');
  }

  function renderAwardsSection() {
    const snap = SYNC.getSnapshot();
    const r = snap.room;
    const standings = SYNC.computeStandings();
    const order = [2, 1, 3];
    const artKeys = { 1: 'rank1', 2: 'rank2', 3: 'rank3' };

    $('#btn-toggle-vote-open').textContent = r.voteOpen !== false ? '锁票' : '重新开放投票';
    $('#awards-vote-summary').textContent = `${r.voteOpen === false ? '已锁票' : '已收到'} ${snap.votes.length} 票`;
    $('#vote-rule').textContent = `每人最多投 ${r.maxVotes} 位同学，不能投自己。票数最高的得 100 分，其他人按比例折算。`;
    const ranks = [3, 2, 1];
    const next = ranks.find((rank) => !r.revealedRanks?.[rank]);
    ranks.forEach((rank) => { $(`#btn-reveal-${rank}`).hidden = rank !== next; });
    $('#btn-hide-podium').hidden = !ranks.some((rank) => r.revealedRanks?.[rank]);
    $('#to-finale').hidden = Boolean(next);

    $('#podium-stage').innerHTML = order
      .map((rank) => {
        const award = D.awards.top3[rank - 1];
        const entry = standings[rank - 1];
        const isOpen = Boolean(r.revealedRanks && r.revealedRanks[rank]);
        const hasScore = entry && entry.total > 0;
        const winnerText = isOpen ? (hasScore ? entry.student.name : '暂无成绩') : '待揭晓';
        const scoreText = isOpen && hasScore ? `总分 ${entry.total}` : '';
        return `
        <div class="place rank-${rank} ${isOpen ? 'open' : ''}">
          ${ART.prizes[artKeys[rank]]}
          <div class="stand">
            <div class="rank-name">${escapeHtml(award.rank.split(' · ').pop())}</div>
            <h2>${escapeHtml(winnerText)}</h2>
            <div class="prize">${escapeHtml(award.prize.split('（')[0])}</div>
            <div class="score">${escapeHtml(scoreText)}</div>
          </div>
        </div>`;
      }).join('');

    // 若老师正在输入框内打字，避免实时投票推送打断光标焦点
    const activeEl = document.activeElement;
    if (activeEl && activeEl.closest && activeEl.closest('#score-table-body')) {
      return;
    }

    $('#score-table-body').innerHTML = standings
      .map((row, idx) => {
        const s = row.student;
        const sub = snap.submissions[s.id];
        const a = snap.draws[s.id];
        const summary = (sub && sub.workTitle)
          ? sub.workTitle
          : (a ? `${getCard(a.problemOwnerId).problemTitle} × ${getFormat(a.formatId).short}` : s.industry);
        return `
        <tr>
          <td style="font-family:var(--font-mono);color:var(--gold);font-weight:700;">#${idx + 1}</td>
          <td><strong>${s.id} · ${escapeHtml(s.name)}</strong></td>
          <td style="font-size:15px;color:var(--ink-2);">${escapeHtml(summary)}</td>
          <td><input type="number" min="0" max="100" step="0.5" class="score-input inp-judge" data-sid="${s.id}" value="${escapeHtml(row.judgeRaw)}" placeholder="0-100" /></td>
          <td style="font-family:var(--font-mono);color:var(--gold);font-weight:700;">${row.liveVotes} 票</td>
          <td><input type="number" min="0" step="1" class="score-input inp-votes" data-sid="${s.id}" value="${escapeHtml(row.manualRaw)}" placeholder="默认用实时票" /></td>
          <td style="font-family:var(--font-mono);">${row.audienceNorm.toFixed(1)}</td>
          <td style="font-family:var(--font-mono);font-size:19px;font-weight:700;color:var(--gold);">${row.total.toFixed(1)}</td>
        </tr>`;
      })
      .join('');

    $$('.inp-judge, .inp-votes').forEach((inp) => {
      inp.addEventListener('change', async () => {
        const curRoom = SYNC.getSnapshot().room;
        const sid = inp.dataset.sid;
        if (inp.classList.contains('inp-judge')) {
          const judgeScores = Object.assign({}, curRoom.judgeScores || {}, { [sid]: inp.value });
          await SYNC.updateRoom({ judgeScores });
        } else {
          const manualVotes = Object.assign({}, curRoom.manualVotes || {});
          if (inp.value === '') delete manualVotes[sid];
          else manualVotes[sid] = inp.value;
          await SYNC.updateRoom({ manualVotes });
        }
        renderAwardsSection();
      });
    });
  }

  function initAwardEvents() {
    $('#btn-toggle-vote-open').addEventListener('click', async () => {
      const cur = SYNC.getSnapshot().room.voteOpen !== false;
      if (!await saveControl({ voteOpen: !cur })) return;
      renderAwardsSection();
      showToast(!cur ? '投票通道已开启' : '已锁定投票！学员票数已封存');
    });

    [3, 2, 1].forEach((rank) => {
      $(`#btn-reveal-${rank}`).addEventListener('click', async () => {
        const curRoom = SYNC.getSnapshot().room;
        if (!SYNC.computeStandings().some((entry) => entry.total > 0)) {
          showToast('还没有成绩，请先录分或投票');
          return;
        }
        const revealedRanks = Object.assign({}, curRoom.revealedRanks || {}, { [rank]: true });
        const patch = { revealedRanks, voteOpen: false };
        if (rank === 1) patch.revealAllRanks = true;
        if (!await saveControl(patch)) return;
        playFanfare();
        launchConfetti(rank === 1 ? 80 : 45);
        renderAwardsSection();
        if (rank === 1) showToast('已向学员公布总排名');
      });
    });

    $('#btn-hide-podium').addEventListener('click', async () => {
      await SYNC.updateRoom({ revealedRanks: { 1: false, 2: false, 3: false }, revealAllRanks: false });
      renderAwardsSection();
      showToast('大屏和学员端都已隐藏排名');
    });

    $('#btn-demo-scores').addEventListener('click', async () => {
      const snap = SYNC.getSnapshot();
      if ((snap.votes.length || Object.keys(snap.room.judgeScores).length || Object.keys(snap.room.manualVotes).length) &&
          !confirm('演示分数会覆盖已有评分，确定继续？')) return;
      const judgeScores = {};
      const manualVotes = {};
      D.students.forEach((s) => {
        judgeScores[s.id] = String(Math.floor(76 + Math.random() * 22));
        if (SYNC.getLiveVoteCount(s.id) === 0) {
          manualVotes[s.id] = String(Math.floor(2 + Math.random() * 14));
        }
      });
      await SYNC.updateRoom({
        judgeScores,
        manualVotes,
        revealedRanks: { 1: false, 2: false, 3: false },
        revealAllRanks: false
      });
      renderAwardsSection();
      showToast('已填入演示导师分！现在可点击揭晓按钮测试双端开奖');
    });

    $('#btn-clear-scores').addEventListener('click', async () => {
      if (!confirm('确定清空全部导师分和现场选票？')) return;
      await SYNC.teacherClearScoresAndVotes();
      renderAwardsSection();
      showToast('已清空所有导师分与现场选票');
    });

    $('#btn-export-scores').addEventListener('click', () => {
      const snap = SYNC.getSnapshot();
      const standings = SYNC.computeStandings();
      const rows = [['排名', '学号', '姓名', '作品名称', '导师分(50%)', '学员实时票', '生效票数', '观众归一化分(50%)', '最终总分', '作品链接']];
      standings.forEach((r, idx) => {
        const sub = snap.submissions[r.student.id] || {};
        rows.push([
          idx + 1,
          r.student.id,
          r.student.name,
          sub.workTitle || '',
          r.judge,
          r.liveVotes,
          r.votes,
          r.audienceNorm,
          r.total,
          SYNC.getEffectiveWorkUrl(r.student.id)
        ]);
      });
      downloadCsv('九炼成钢Day09-黑客松最终成绩单.csv', rows);
      showToast('已导出最终成绩单 CSV');
    });
  }

  // ==================== 环节 06：21 天攀升阶梯与大合影 ====================
  function renderFinale() {
    const weeks = ['把网页发给第一批客户', '听取反馈，改好一个地方', '分享成果，算算省了多少时间'];
    $('#followup-grid').innerHTML = D.followup.map((w, i) => `
      <details><summary><span>第 ${i + 1} 周</span>${escapeHtml(weeks[i] || w.title)}${ART.icon('down')}</summary>
        <p>${escapeHtml(w.desc)}</p>
      </details>`).join('');

    $('#btn-open-photo-mode').addEventListener('click', () => {
      $('#photo-overlay').classList.add('open');
      playFanfare();
      launchConfetti(120);
    });
    $('#btn-close-photo-mode').addEventListener('click', () => $('#photo-overlay').classList.remove('open'));
  }

  // ==================== 实时变动监听（学员抽卡/交卷/投票秒级反馈） ====================
  let prevSubCount = D.students.filter((s) => SYNC.getSnapshot().submissions[s.id] && SYNC.getSnapshot().submissions[s.id].submitted).length;

  function renderAll() {
    displayStage(SYNC.getSnapshot().room.activeTab);
    Flow.render();
    renderTea();
    renderSyncStatusBadge();
    renderDrawSection();
    renderSubmitWall();
    renderBattleClock();
    renderPitchStage();
    renderAwardsSection();
    if ($('#modal-student-qr').open) renderStudentQrModal();
  }

  function initRealtimeSubscription() {
    SYNC.subscribe((snap) => {
      const newSubCount = D.students.filter((s) => snap.submissions[s.id] && snap.submissions[s.id].submitted).length;

      if (SYNC.isTeacherAuthed()) {
        if (newSubCount > prevSubCount) {
          playBeep(987, 0.12, 'sine', 0.11);
        }
      }
      prevSubCount = newSubCount;

      renderAll();
    });
  }

  // ==================== 启动入口 ====================
  function boot() {
    initTeacherGate();
    initStageControls();
    initPortalAndCloudModals();
    initSnow();
    renderOverview();
    initDrawEvents();
    initBattleEvents();
    renderBattleStatic();
    initPitchEvents();
    renderAwardsStatic();
    initAwardEvents();
    renderFinale();
    renderAll();
    initRealtimeSubscription();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
