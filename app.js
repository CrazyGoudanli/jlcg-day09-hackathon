// 九炼成钢 Day 09 · 平安夜黑客松 · 老师大屏展示与全局控场端
(function () {
  'use strict';

  // Older cached copies of the student page still link to this address.
  const from = document.referrer ? new URL(document.referrer) : null;
  const fromStudent = from && ['student.html', 'work.html'].some(page =>
    new URL(page, window.location.href).href === from.origin + from.pathname);
  if (fromStudent || new URLSearchParams(window.location.search).get('role') === 'student') {
    window.location.replace('student.html?v=judge18');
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
    if (!SYNC.isTeacherAuthed()) return;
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
      .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/^[\s\u0000-\u001f]*[=+\-@]/, "'$&").replace(/"/g, '""')}"`).join(','))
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

  // 老师口令门禁
  let stageReady = false;
  function renderTeacherGate() {
    const locked = !SYNC.isTeacherAuthed();
    $('#teacher-gate').classList.toggle('open', locked);
    for (const el of [$('.topbar'), $('.projection')]) {
      el.inert = locked;
      el.hidden = locked;
    }
    if (locked) {
      $$('dialog[open]').forEach(dialog => dialog.close());
      $('.tool-menu').open = false;
      $('#photo-overlay').classList.remove('open');
      closeTimeEditor();
      $('#teacher-gate-form').reset();
      $('#teacher-gate-error').textContent = '';
      $('#teacher-pass-input').focus({preventScroll:true});
    } else if (!stageReady) {
      initStage();
      stageReady = true;
    } else {
      renderAll();
    }
  }

  function initTeacherGate() {
    const form = $('#teacher-gate-form');
    const inp = $('#teacher-pass-input');
    const errEl = $('#teacher-gate-error');
    const enter = $('button[type="submit"]', form);
    $('[data-icon]', form).innerHTML = ART.icon('arrow');
    renderTeacherGate();
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (enter.disabled || SYNC.isTeacherAuthed()) return;
      enter.disabled = true;
      errEl.textContent = '';
      try {
        if (!await SYNC.verifyTeacherPass(inp.value)) {
          errEl.textContent = '老师口令不正确，请重试。';
          inp.select();
          return;
        }
        inp.value = '';
        renderTeacherGate();
        playBeep(880, 0.1, 'sine', 0.12);
      } catch (_) {
        errEl.textContent = '暂时无法验证老师身份，请检查网络后重试。';
      } finally {
        enter.disabled = false;
      }
    });

    const lock = () => {
      SYNC.logoutTeacher();
      renderTeacherGate();
    };
    $('#btn-lock-teacher').addEventListener('click', lock);
    window.addEventListener('pagehide', lock);
    window.addEventListener('pageshow', event => {
      if (event.persisted) lock();
    });
  }

  // ==================== 统一四 Tab 学员实战控场台（对齐 GEO） ====================
  let hudActiveTab = 'monitor';
  function formatClockNow() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  function renderSyncStatusBadge() {
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    const dot = $('#sync-status-dot');
    const txt = $('#sync-status-text');
    const pillDot = $('#hud-pill-dot');
    const pillCount = $('#hud-pill-count');
    const modeBadge = $('#hud-mode-badge');
    dot.classList.remove('online', 'err');
    if (pillDot) pillDot.classList.remove('online', 'err');
    let label = '本地双窗联动';
    if (creds.isConfigured) {
      if (snap.connected) {
        dot.classList.add('online');
        if (pillDot) pillDot.classList.add('online');
        txt.textContent = '云端联机';
        label = '🟢 云端实时联机';
      } else {
        dot.classList.add('err');
        if (pillDot) pillDot.classList.add('err');
        txt.textContent = '云端待连';
        label = '🟡 云端重连中';
      }
    } else {
      txt.textContent = '本地模式';
      label = '🟡 本地双窗联动';
    }
    if (modeBadge) {
      modeBadge.textContent = label;
      modeBadge.classList.toggle('local', !(creds.isConfigured && snap.connected));
    }
    const {entered:subCount, rows:entrants} = SYNC.scoreReport();
    if (pillCount) pillCount.textContent = `${subCount}/${entrants.length}`;
    const syncTime = $('#hud-sync-time');
    if (syncTime) syncTime.textContent = `上次同步 ${formatClockNow()}`;
    const summary = $('.tool-menu summary');
    summary.title = `控场工具 · ${txt.textContent}`;
    summary.setAttribute('aria-label', summary.title);
  }

  function renderHudControlLeft() {
    const snap = SYNC.getSnapshot();
    const r = snap.room;
    const {entered:subCount, ranked} = SYNC.scoreReport();
    const revealed = Flow.revealed(r);

    const setEl = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    setEl('#hud-stat-sub', String(subCount));
    setEl('#hud-stat-scored', String(ranked.length));

    const subOpen = r.submitOpen !== false;
    $('#hud-row-submit')?.classList.toggle('open', subOpen);
    $('#hud-row-reveal')?.classList.toggle('open', revealed);

    const revBtn = $('#hud-btn-toggle-reveal');
    if (revBtn) revBtn.textContent = revealed ? '🎉 已公布' : '🔒 未公布';
    const revMain = $('#hud-btn-reveal-main');
    if (revMain) {
      revMain.classList.toggle('active', revealed);
      revMain.textContent = revealed ? '🎉 已公布总榜（点击隐藏）' : '🏆 一键揭晓冠军并公布总榜';
    }
    $$('[data-hud-jump]').forEach((b) => {
      b.classList.toggle('open', b.dataset.hudJump === r.activeTab);
    });
  }

  function renderStudentQrModal() {
    const snap = SYNC.getSnapshot();
    const portalUrl = SYNC.getStudentPortalUrl() + '?v=judge18';
    $('#qr-modal-passcode').textContent = snap.room.studentPasscode || 'qieman1224';
    $('#student-portal-url-input').value = portalUrl;
    $('#btn-open-portal-tab').href = portalUrl;

    const {entered:subCount, ranked, activeJudges} = SYNC.scoreReport();
    $('#qr-modal-live-stats').textContent =
      `${subCount} 人已交卷　·　${ranked.length} 人已出分（${activeJudges.length} 位评委参与）`;

    const canvas = $('#student-portal-qr');
    try {
      window.SimpleQR.renderToCanvas(canvas, portalUrl, { fg: '#070708', bg: '#ffffff', quietZone: 3 });
    } catch (_) {}
  }

  function renderJudgePortalModal() {
    const judgeUrl = SYNC.getJudgePortalUrl() + '?v=judge18';
    const inp = $('#judge-portal-url-input');
    const openLink = $('#btn-open-judge-tab');
    if (inp) inp.value = judgeUrl;
    if (openLink) openLink.href = judgeUrl;

    const report = SYNC.scoreReport();
    const contestantTotal = D.students.filter((s) => s.id !== '00').length;
    const pillsBox = $('#grading-judge-pills');
    if (pillsBox) {
      const shown = report.judges.filter((j) => (D.judges || []).some((p) => p.id === j.id) || j.scoredCount > 0);
      pillsBox.innerHTML = shown.map((j) => {
        const active = j.contestantScoredCount > 0;
        return `<span class="judge-stat-chip ${active ? 'active' : ''}"><b>${escapeHtml(j.name)}</b><span>${active ? `已评 ${j.contestantScoredCount}/${contestantTotal}` : '待打分'}</span></span>`;
      }).join('');
    }

    const canvas = $('#judge-portal-qr');
    if (canvas) {
      try {
        window.SimpleQR.renderToCanvas(canvas, judgeUrl, { fg: '#070708', bg: '#ffffff', quietZone: 3 });
      } catch (_) {}
    }
  }

  function hydrateCloudSettingsPane() {
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    $('#set-student-pass').value = snap.room.studentPasscode || 'qieman1224';
    $('#chk-submit-open').checked = snap.room.submitOpen !== false;

    $('#set-room-id').value = creds.roomId || 'day09-2026';
    $('#set-sb-url').value = creds.supabaseUrl || '';
    $('#set-sb-key').value = creds.supabaseAnonKey || '';
    $('#cloud-diag-msg').textContent = creds.isConfigured
      ? (snap.connected ? '✓ 已连接 Supabase 云端实时数据库' : (snap.cloudError || '正在连接云端…'))
      : '当前为同机多标签页演示模式；填入 Supabase 参数并写入 config.js 后即可全班手机跨网联机。';
  }

  function switchHudTab(tab) {
    hudActiveTab = tab || 'monitor';
    $$('#hud-console [data-hud-tab]').forEach((b) => {
      if (!b.classList.contains('hud-tab')) return;
      const on = b.dataset.hudTab === hudActiveTab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $$('#hud-console [data-hud-pane]').forEach((p) => {
      p.classList.toggle('active', p.dataset.hudPane === hudActiveTab);
    });
    if (hudActiveTab === 'monitor') {
      renderHudControlLeft();
      renderSubmitWall();
    } else if (hudActiveTab === 'scores') {
      renderAwardsSection();
    } else if (hudActiveTab === 'qr') {
      renderStudentQrModal();
    } else if (hudActiveTab === 'settings') {
      hydrateCloudSettingsPane();
    }
  }

  function openHudConsole(tab) {
    if (!SYNC.isTeacherAuthed()) return;
    const dlg = $('#hud-console');
    if (!dlg.open) openSheet('hud-console');
    switchHudTab(tab || 'monitor');
  }

  function openStudentQrModal() {
    openHudConsole('qr');
  }

  function openCloudSettingsModal() {
    openHudConsole('settings');
  }

  function initPortalAndCloudModals() {
    $('#btn-student-qr').addEventListener('click', () => openHudConsole('monitor'));
    $('#btn-close-hud').addEventListener('click', () => $('#hud-console').close());
    $$('#hud-console [data-hud-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchHudTab(btn.dataset.hudTab));
    });
    const toggleRevealFromHud = () => {
      const revealed = Flow.revealed(SYNC.getSnapshot().room);
      if (revealed) $('#btn-hide-podium').click();
      else $('#btn-reveal-1').click();
    };
    $('#hud-btn-toggle-reveal').addEventListener('click', toggleRevealFromHud);
    $('#hud-btn-reveal-main').addEventListener('click', toggleRevealFromHud);
    $('#hud-btn-export-top').addEventListener('click', () => $('#btn-export-scores').click());
    $('#hud-btn-open-order').addEventListener('click', () => openSheet('pitch-order'));
    $('#hud-btn-open-judge-qr')?.addEventListener('click', () => openSheet('grading-help'));
    $('#btn-copy-judge-url')?.addEventListener('click', () => {
      const url = $('#judge-portal-url-input').value;
      copyText(
        `【九炼成钢 Day 09 平安夜黑客松 · 评委打分端】\n打分端链接：${url}\n（选择评委身份后输入老师控场口令即可独立打分）`,
        '评委打分端链接已复制！'
      );
    });
    $$('[data-hud-jump]').forEach((b) => {
      b.addEventListener('click', () => {
        $('#hud-console').close();
        publish(b.dataset.hudJump);
      });
    });
    $('#btn-hud-refresh').addEventListener('click', async () => {
      const btn = $('#btn-hud-refresh');
      btn.disabled = true;
      btn.textContent = '刷新中…';
      try {
        await SYNC.pullNow();
        renderAll();
        showToast('已同步最新课堂数据');
      } finally {
        btn.disabled = false;
        btn.textContent = '↻ 手动刷新';
      }
    });

    $('#btn-copy-portal-url').addEventListener('click', () => {
      const snap = SYNC.getSnapshot();
      const url = $('#student-portal-url-input').value;
      copyText(
        `【九炼成钢 Day 09 平安夜黑客松 · 学员端】\n入口链接：${url}\n课堂口令：${snap.room.studentPasscode || 'qieman1224'}`,
        '学员端链接与口令已复制，可直接发微信群！'
      );
    });

    $('#btn-cloud-settings').addEventListener('click', openCloudSettingsModal);
    $('#btn-settings-export-csv').addEventListener('click', () => $('#btn-export-scores').click());
    $('#btn-settings-reset-room').addEventListener('click', async () => {
      if (!confirm('确定清空当前黑客松全部学员作品和评委打分记录，并将大屏环节与倒计时重置回开场状态吗？此操作不可撤销。')) return;
      const btn = $('#btn-settings-reset-room');
      btn.disabled = true;
      try {
        await SYNC.teacherResetClassroom();
        localTab = null;
        renderAll();
        hydrateCloudSettingsPane();
        showToast('已清空学员数据并重置全部环节');
      } catch (err) {
        showToast(err.message || '重置失败，请重试');
      } finally {
        btn.disabled = false;
      }
    });

    $('#btn-save-room-settings').addEventListener('click', async () => {
      const studentPasscode = $('#set-student-pass').value.trim() || 'qieman1224';
      try {
        await SYNC.updateRoom({
          studentPasscode,
          submitOpen: $('#chk-submit-open').checked, voteOpen:false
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
      if (!SYNC.isTeacherAuthed()) { renderTeacherGate(); return; }
      await SYNC.pullNow();
      renderAll();
      const snap = SYNC.getSnapshot();
      $('#cloud-diag-msg').textContent = snap.connected
        ? '✓ 云端实时同步已连接！记得点左侧「生成 config.js 代码」更新到 GitHub 仓库，让同学手机扫码也能直连。'
        : (snap.cloudError || '连接未成功，请确认已在 Supabase 执行 supabase-init.sql');
    });

    $('#btn-disconnect-cloud').addEventListener('click', async () => {
      await SYNC.configureCloud({ roomId: $('#set-room-id').value.trim() || 'day09-2026', supabaseUrl: '', supabaseAnonKey: '' });
      if (!SYNC.isTeacherAuthed()) { renderTeacherGate(); return; }
      renderAll();
      $('#cloud-diag-msg').textContent = '已切回本地模式';
    });

    $('#btn-copy-config-js').addEventListener('click', () => {
      const roomId = $('#set-room-id').value.trim() || 'day09-2026';
      const supabaseUrl = $('#set-sb-url').value.trim();
      const supabaseAnonKey = $('#set-sb-key').value.trim();
      const code = 'window.HACKATHON_CONFIG = ' + JSON.stringify({
        roomId, supabaseUrl, supabaseAnonKey
      }, null, 2) + ';';
      copyText(code, '已复制 config.js 配置代码！粘贴覆盖 config.js 推上 GitHub 即可全员联机');
    });
  }

  // ==================== 顶部导航 & 快捷键 ====================
  let displayedTab = '';
  // A teacher can browse while the room clock keeps running. Only explicit
  // classroom actions publish; polling must never undo the last page click.
  let localTab = null;
  let publishing = false;
  let saving = false;
  async function saveControl(patch) {
    if (!SYNC.isTeacherAuthed()) return false;
    if (saving) { showToast('上一项操作还在同步，请稍后再试'); return false; }
    saving = true;
    try {
      Flow.render(displayedTab, true);
      await SYNC.updateRoom(patch);
      return true;
    } catch {
      showToast('未确认保存，正在重新核对现场进度');
      SYNC.pullNow();
      return false;
    } finally {
      saving = false;
      Flow.render(displayedTab);
    }
  }

  function renderNavigation() {
    const live = SYNC.getSnapshot().room.activeTab;
    if (localTab === live && !publishing) localTab = null;
    const tab = localTab || live;
    $('.projection').classList.toggle('browsing',tab !== live);
    Flow.render(tab,saving);
    const photo = tab === 'finale';
    $('#photo-overlay').classList.toggle('open', photo);
    $('.topbar').inert = $('.projection').inert = photo;
    if (displayedTab === tab) return false;
    if (displayedTab === 'pitch') closeTimeEditor();
    displayedTab = tab;
    $$('.view-panel').forEach(el => el.classList.toggle('active', el.id === 'panel-' + tab));
    window.scrollTo({ top: 0, behavior: 'instant' });
    return true;
  }

  function browse(tab) {
    if (!Flow.tabs.some(([key]) => key === tab)) return;
    localTab = tab;
    $('.tool-menu').open = false;
    if (renderNavigation()) renderScene();
  }

  async function publish(tab, startClock = false) {
    const {room:r, connected} = SYNC.getSnapshot();
    if (saving || publishing) { showToast('上一项操作还在同步，请稍后再试'); return false; }
    if (tab === r.activeTab && !(tab === 'overview' && !r.submitOpen)) { browse(tab); return true; }
    if (!connected) { showToast('还没有连接课堂，可以先用顶部按钮翻页'); return false; }
    const patch = {activeTab:tab, voteOpen:false, submitOpen:tab === 'overview'};
    if (tab === 'overview') Object.assign(patch, {revealedRanks:{},revealAllRanks:false});
    if (r.activeTab === 'pitch') {
      const t = Flow.clock(r);
      patch.pitchDone = Flow.clockPatch(r, t.mode, false, t.seconds);
    }
    if (tab === 'pitch') {
      const t = Flow.clock(r);
      patch.pitchDone = Flow.clockPatch(r,t.mode,startClock,t.seconds || t.max);
    }
    // Switch the screen before the network round trip. A late reply may
    // update the live indicator, but must not steal focus or close a new sheet.
    $('#pitch-order').close();
    publishing = true;
    try {
      browse(tab);
      return await saveControl(patch);
    } finally {
      publishing = false;
      renderNavigation();
    }
  }

  // 用原生对话框把低频操作和说明留在主画面之外。
  function openSheet(id) {
    $('.tool-menu').open = false;
    if (!SYNC.isTeacherAuthed()) return;
    if (id === 'submissions') { openHudConsole('monitor'); return; }
    if (id === 'drawer-score-table') { openHudConsole('scores'); return; }
    const sheet = document.getElementById(id);
    if (!sheet) return;
    $('dialog[open]')?.close();
    if (id === 'grading-help') renderJudgePortalModal();
    sheet.showModal();
    sheet.scrollTop = 0;
  }

  function initStageControls() {
    Flow.init(browse);
    $('[data-peek]').onclick = () => browse('overview');
    $('#flow-return').onclick = () => browse(SYNC.getSnapshot().room.activeTab);
    $('#opening-action').onclick = () => publish(SYNC.getSnapshot().room.submitOpen ? 'pitch' : 'overview');
    $('#flow-activate').onclick = () => publish(displayedTab);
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
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!e.isComposing && !e.target.isContentEditable && !e.target.matches('input, textarea, select') && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        if ($('#hud-console').open) $('#hud-console').close();
        else openHudConsole('monitor');
        return;
      }
      if ($('dialog[open]')) return;
      if (e.key === 'Escape') {
        if (!$('#pitch-editor').hidden) { closeTimeEditor(true); return; }
        if (tools.open) tools.open = false;
        else if (displayedTab === 'finale') exitPhoto();
        else if (localTab) browse(SYNC.getSnapshot().room.activeTab);
        return;
      }
      if (e.isComposing || e.target.isContentEditable || e.target.matches('input, textarea, select') || $('#photo-overlay').classList.contains('open')) return;
      if (e.key === 'f' || e.key === 'F') { toggleFullscreen(); return; }
      if (e.key === 'q' || e.key === 'Q') { openStudentQrModal(); return; }
      const direction = {ArrowLeft:-1,ArrowRight:1}[e.key];
      if (!direction && !/^[1-4]$/.test(e.key)) return;
      e.preventDefault();
      const i = direction ? Flow.tabs.findIndex(([key]) => key === displayedTab) + direction : Number(e.key) - 1;
      if (!Flow.tabs[i]) return;
      const tab = Flow.tabs[i][0];
      browse(tab);
      if (tab !== 'finale') $('#h-minimap [data-tab="'+tab+'"]').focus({preventScroll:true});
    });
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen && document.exitFullscreen().catch(() => {});
    }
  }

  // Draw the reflected flecks once, in the same coordinates as the gift.
  function paintCoverLight() {
    const canvas = $('#cover-light');
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;
    const {width, height} = canvas;
    let seed = 2412;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 620; i++) {
      const a = random() * Math.PI * 2;
      const r = .18 + .31 * random() ** 1.5;
      const x = (.5 + r * Math.cos(a)) * width;
      const y = (.48 + r * .87 * Math.sin(a)) * height;
      if (y > height * .79 || (Math.abs(x/width - .5) < .19 && y > height * .28)) continue;
      const blurred = i % 8 === 0;
      const size = blurred ? 3 + 9 * random() : .5 + 2.2 * random() ** 3;
      const light = ctx.createRadialGradient(x,y,0,x,y,size * 3);
      light.addColorStop(0, '#fff7c8');
      light.addColorStop(blurred ? .14 : .3, '#ffc366');
      light.addColorStop(.45, '#ffab312b');
      light.addColorStop(1, '#ff9e1200');
      ctx.globalAlpha = Math.min(1, (1 - r * 1.8) * (.2 + random()) * (blurred ? .48 : 1.3));
      ctx.fillStyle = light;
      ctx.fillRect(x - size * 3,y - size * 3,size * 6,size * 6);
    }
  }

  // 比赛指南
  function initGuide() {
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
    const agenda = ['扫码入场，试玩示例并交卷','展示作品，现场点评','评委十维打分，揭晓前三名','全班合影'];
    $('#overview-timeline').innerHTML = Flow.tabs.map(([key,label],i) => `
      <button data-jump-tl="${key}"><time>0${i+1}　${label}</time><strong>${agenda[i]}</strong>${ART.icon('arrow')}</button>`).join('');
    $$('[data-jump-tl]').forEach(el => el.onclick = () => {
      $('#guide').close();
      browse(el.dataset.jumpTl);
    });
    $('#overview-prizes').innerHTML = prizeShowcase();
  }

  function prizeShowcase(winner) {
    const {name, quantity} = D.prize;
    const subtitle = winner
      ? `${winner.displayTotal} 分（${winner.judgeCount} 位评委均分）　·　${name} × ${quantity} 台`
      : '评委十维打分 · 10 项各 10 分';
    return `<div class="champion-show">
      <div class="prize-plinth" aria-hidden="true">${ART.prize}</div>
      <div class="champion-copy">
        <div class="champion-label">${ART.icon('medal')}${winner ? '本场冠军' : `冠军独得 · ${quantity} 台`}</div>
        <h2>${escapeHtml(winner ? winner.student.name : name)}</h2>
        <p>${escapeHtml(subtitle)}</p>
      </div>
    </div>`;
  }

  let activeModalPromptBody = '';
  let activeModalZip = null;

  function openTextModal(kicker, title, bodyText, zipAttachment = null) {
    activeModalPromptBody = bodyText;
    activeModalZip = zipAttachment || null;
    $('#mp-kicker').textContent = kicker;
    $('#mp-title').textContent = title;
    $('#mp-body').textContent = bodyText;
    const dlBtn = $('#btn-download-modal-zip');
    const copyBtn = $('#btn-copy-modal-prompt');
    if (dlBtn) dlBtn.hidden = !activeModalZip;
    if (copyBtn) {
      copyBtn.className = activeModalZip ? 'btn' : 'btn btn-primary';
      copyBtn.textContent = activeModalZip ? '复制摘要' : '复制文档';
    }
    openSheet('modal-prompt-view');
  }

  function initSubmissions() {
    $('#btn-close-prompt-modal').addEventListener('click', () => $('#modal-prompt-view').close());
    $('#btn-copy-modal-prompt').addEventListener('click', () => copyText(activeModalPromptBody, '内容已复制！'));
    const dlZipBtn = $('#btn-download-modal-zip');
    if (dlZipBtn) {
      dlZipBtn.addEventListener('click', () => {
        if (!activeModalZip) return;
        SYNC.downloadHandoffZip(activeModalZip);
        showToast(`正在下载 ${activeModalZip.name}`);
      });
    }

    setInterval(() => {
      if (SYNC.isTeacherAuthed() && (SYNC.getSnapshot().room.activeTab === 'pitch' || displayedTab === 'pitch')) renderPitchTimer();
    }, 500);
    $('#btn-toggle-submit-open').onclick = async () => {
      const open = !SYNC.getSnapshot().room.submitOpen;
      if (await saveControl({submitOpen:open})) showToast(open ? '已开放交卷' : '已锁卷');
    };
  }

  function renderSubmitWall() {
    const snap = SYNC.getSnapshot();
    const subs = snap.submissions || {};
    $('#btn-toggle-submit-open').textContent = snap.room.submitOpen !== false ? '🔓 已开放' : '🔒 已锁卷';
    renderHudControlLeft();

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
        if (!cur && !effUrl) { showToast('请先提交网页或作品链接'); return; }
        await SYNC.submitWork(sid, { submitted: !cur }, { by: 'teacher' });
        if (!cur) playBeep(880, 0.08, 'sine', 0.1);
        renderSubmitWall();
      });
    });
  }

  const RING_CIRC = 2 * Math.PI * 42;
  const reviewer = '请现场同学说一个亮点，提一条建议。';
  const timeLabel = seconds => seconds % 60 ? Flow.mmss(seconds) : (seconds / 60) + ' 分钟';
  const timeModes = $$('[data-clock-mode]');
  const shortcuts = $$('[data-seconds]');
  let editingClock = null;

  function closeTimeEditor(restoreFocus = false) {
    editingClock = null;
    $('#pitch-editor').hidden = true;
    $('#pitch-shortcuts').hidden = false;
    $('#pitch-clock').setAttribute('aria-expanded', 'false');
    if (restoreFocus) $('#pitch-clock').focus({preventScroll:true});
  }

  // A network refresh must not overwrite a draft, or apply it to the next speaker.
  function clockKey(room, t) {
    return [room.pitchOrder[room.pitchIndex], t.mode, t.end || t.seconds, t.max].join('/');
  }

  function openTimeEditor() {
    if (editingClock) return closeTimeEditor(true);
    const {room} = SYNC.getSnapshot();
    const t = Flow.clock(room);
    const [minutes, seconds] = Flow.mmss(t.seconds || Flow.duration(room, t.mode)).split(':');
    editingClock = clockKey(room, t);
    $('#timer-min').value = minutes;
    $('#timer-sec').value = seconds;
    $('#timer-remember').checked = !t.running && t.seconds === t.max;
    $('#pitch-shortcuts').hidden = true;
    $('#pitch-editor').hidden = false;
    $('#pitch-clock').setAttribute('aria-expanded', 'true');
    $('#timer-min').focus({preventScroll:true});
    $('#timer-min').select();
  }

  async function changeTime(options) {
    const {room, connected} = SYNC.getSnapshot();
    if (!connected) { showToast('课堂未连接，暂时无法调时'); return; }
    if (Flow.finished(room)) return;
    if (editingClock && editingClock !== clockKey(room, Flow.clock(room))) {
      closeTimeEditor();
      showToast('计时已变化，请重新设置');
      return;
    }
    const pitchDone = Flow.adjustClock(room, options);
    if (!pitchDone) { showToast('剩余时间请设为 00:01 到 99:59'); return; }
    if (!await saveControl({pitchDone})) return;
    if (options.remaining != null) {
      closeTimeEditor(displayedTab === 'pitch');
      const label = timeLabel(options.remaining);
      showToast(options.remember ? '已调整，后续同学沿用 ' + label : '本次剩余时间已设为 ' + label);
    }
  }

  function initTimeEditor() {
    $('#edit-time').onclick = $('#pitch-clock').onclick = openTimeEditor;
    $('#cancel-time').onclick = () => closeTimeEditor(true);
    for (const btn of shortcuts) {
      btn.onclick = () => changeTime({delta:Number(btn.dataset.seconds)});
    }
    $('#pitch-editor').onsubmit = e => {
      e.preventDefault();
      const remaining = Number($('#timer-min').value) * 60 + Number($('#timer-sec').value);
      changeTime({remaining, remember:$('#timer-remember').checked});
    };
  }

  let lastClockEnd = null, warnedEnd = null;
  const nextMode = { pitch: 'review', review:'change' };
  function renderPitchTimer() {
    const r = SYNC.getSnapshot().room;
    const live = Flow.clock(r);
    const active = SYNC.getSnapshot().connected && r.activeTab === 'pitch' && !Flow.finished(r);
    if (active && live.end && live.end !== lastClockEnd && SYNC.isTeacherAuthed()) {
      if (!live.seconds) {
        lastClockEnd = live.end;
        playWhistle();
        showToast(live.label + '结束，请老师确认下一步');
      } else if (live.seconds <= 30 && warnedEnd !== live.end) {
        warnedEnd = live.end;
        playBeep(880,.16);
      }
    }
    if (displayedTab !== 'pitch') return;
    const preview = displayedTab !== r.activeTab;
    const t = live;
    const over = !t.seconds;
    const toggle = t.running ? '暂停计时' : over ? '重新计时' : t.seconds < t.max ? '继续计时' : '开始计时';
    $('#pitch-timer-row').classList.toggle('warn',t.seconds <= 30);
    $('#pitch-timer-digits').textContent = Flow.mmss(t.seconds);
    if (editingClock && (Flow.finished(r) || editingClock !== clockKey(r, t))) closeTimeEditor();
    for (const btn of shortcuts) {
      const next = t.seconds + Number(btn.dataset.seconds);
      btn.disabled = next < 1 || next > Flow.limit;
    }
    $('#pitch-timer-row .ring-fg').setAttribute('stroke-dashoffset', String(RING_CIRC * (1 - t.seconds / t.max)));
    const done = Flow.finished(r);
    const advance = nextMode[t.mode];
    const btn = $('#btn-pitch-start');
    btn.hidden = done || (!preview && over && !advance);
    btn.textContent = preview ? '开始路演计时' : over && advance ? '开始' + Flow.modes[advance][0] : toggle;
    $('#btn-pitch-next').classList.toggle('btn-primary',over && !advance);
    for (const item of timeModes) {
      const mode = item.dataset.clockMode;
      const label = (mode === 'pitch' ? '路演' : Flow.modes[mode][0]) + ' ' + timeLabel(Flow.duration(r,mode));
      item.setAttribute('aria-pressed', t.mode === mode);
      if (item.textContent !== label) {
        item.textContent = label;
        item.title = '重置为' + label;
      }
    }
    let cue = t.seconds <= 30 ? '最后 30 秒，展示交接文档。' : t.max - t.seconds < 30 ? '请介绍你在帮谁解决什么问题。' : '请大家扫码试玩，找一找平安夜彩蛋。';
    if ((t.mode==='pitch' && over) || t.mode==='review') cue = reviewer;
    if ((t.mode==='review' && over) || t.mode==='change') cue = '下一位同学请准备上台。';
    if (!r.pitchOrder[r.pitchIndex+1] && (t.mode==='change' || (t.mode==='review' && over))) cue = '最后一位，准备查看最终评分。';
    if (t.mode === 'change' && over) cue = '换场时间到，请老师确认下一步。';
    $('#pitch-timer-label').textContent = done ? '全员展示结束，准备颁奖。' : cue;
  }

  function toggleStageClock() {
    const r = SYNC.getSnapshot().room;
    if (displayedTab !== r.activeTab) return publish(displayedTab,true);
    const t = Flow.clock(r);
    if (!t.seconds && nextMode[t.mode]) {
      saveControl({pitchDone: Flow.clockPatch(r,nextMode[t.mode],true)});
    } else {
      saveControl({pitchDone: Flow.clockPatch(r,t.mode,!t.running,t.seconds || t.max)});
    }
  }

  function renderPitchQR(urlStr) {
    const canvas = $('#pitch-qr-canvas');
    const trimmed = (urlStr || '').trim();
    if (canvas.dataset.source === trimmed) return;
    canvas.dataset.source = trimmed;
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

    const editable = displayedTab === r.activeTab;
    $('#btn-shuffle-pitch').parentElement.hidden = !editable;
    $('#pitch-queue').innerHTML = order
      .map((sid, idx) => {
        const s = getStudent(sid);
        const cur = idx === pIdx;
        const done = Boolean(r.pitchDone && r.pitchDone[sid]);
        const hasUrl = Boolean(SYNC.getEffectiveWorkUrl(sid));
        return `
        <button class="queue-item ${cur ? 'current' : ''} ${done && !cur ? 'done' : ''}" data-q-idx="${idx}" ${editable ? '' : 'disabled'}>
          <span><b style="font-family:var(--font-mono);margin-right:8px;">#${String(idx + 1).padStart(2, '0')}</b>${escapeHtml(s.name)}</span>
          <span style="font-family:var(--font-mono);font-size:12px;">${done ? '已演 ✓' : hasUrl ? '已就绪' : '待交'}</span>
        </button>`;
      })
      .join('');

    $$('[data-q-idx]').forEach((el) => {
      el.addEventListener('click', async () => {
        const r = SYNC.getSnapshot().room;
        const index = Number(el.dataset.qIdx);
        if (!confirm('切到这位同学，重新准备 ' + timeLabel(Flow.duration(r,'pitch')) + ' 展示？')) return;
        const done = Flow.clockPatch(r,'pitch');
        delete done[r.pitchOrder[index]];
        if (!await saveControl({pitchIndex:index, pitchDone:done})) return;
        renderPitchStage();
        $('#pitch-order').close();
      });
    });

    const sid = order[pIdx] || D.students[0].id;
    const stu = getStudent(sid);
    const sub = snap.submissions[sid];

    const next = order[pIdx + 1];
    $('#pitch-meta-line').textContent = `第 ${pIdx + 1} / ${order.length} 位`;
    $('#up-next').textContent = next ? `下一位　${getStudent(next).name}` : '出场顺序';
    const complete = Flow.finished(r);
    $('#to-awards').hidden = !complete;
    $('#btn-pitch-next').hidden = complete;
    $('#pitch-timer-row').hidden = $('#pitch-adjust').hidden = complete;
    $('#btn-pitch-next').innerHTML = (next ? '下一位 ' : '结束路演 ') + ART.icon('arrow');

    $('#pitch-speaker-name').textContent = stu.name;
    $('#pitch-work-title').textContent = sub?.workTitle || stu.industry;
    $('#pitch-info-heading').textContent = stu.name + '的作品';
    $('#pitch-task-title').textContent = sub?.workTitle || '作品介绍';
    $('#pitch-task-sub').textContent = sub?.workNote || stu.industry;
    $('#pitch-review-line').textContent = reviewer;

    const handoffBtn = $('#btn-view-handoff');
    handoffBtn.hidden = !(sub && sub.hasHandoff);

    const effUrl = SYNC.getEffectiveWorkUrl(sid);
    const urlInput = $('#pitch-url-input');
    if (document.activeElement !== urlInput) {
      urlInput.value = (sub && sub.workUrl) || effUrl || '';
    }
    if (displayedTab === 'pitch') renderPitchQR(effUrl);
    renderPitchTimer();
  }

  function initPitchEvents() {
    initTimeEditor();
    $('#btn-shuffle-pitch').addEventListener('click', async () => {
      const pitchOrder = shuffle(D.students.map((s) => s.id));
      const r = SYNC.getSnapshot().room;
      if (r.activeTab === 'pitch' && !confirm('确定重新排序并重置路演进度？')) return;
      if (!await saveControl({ pitchOrder, pitchIndex: 0, pitchDone: {_durations:r.pitchDone._durations} })) return;
      playWhistle();
      renderPitchStage();
      showToast('已更新路演顺序');
    });

    $('#btn-view-handoff').addEventListener('click', async () => {
      const snap = SYNC.getSnapshot();
      const sid = snap.room.pitchOrder[snap.room.pitchIndex || 0];
      const stu = getStudent(sid);
      const detail = await SYNC.fetchWorkDetail(sid);
      const parsed = SYNC.parseHandoff(detail.handoffMd || '');
      if (parsed.isZip) {
        const entries = SYNC.listZipEntries(parsed.base64);
        const lines = [`📦 交接压缩包：${parsed.name}（${SYNC.formatBytes(parsed.size)}）`];
        if (entries.length) {
          lines.push('', `压缩包内文件（${entries.length}${entries.length >= 80 ? '+' : ''} 个）：`);
          entries.forEach((entry) => lines.push(`• ${entry}`));
        }
        if (parsed.note) {
          lines.push('', '补充说明：', parsed.note);
        }
        openTextModal(
          `NO.${stu.id} ${stu.name} · 交接附件 (.zip)`,
          detail.workTitle || '平安夜项目交接附件',
          lines.join('\n'),
          parsed
        );
      } else {
        openTextModal(
          `NO.${stu.id} ${stu.name} · HANDOFF.md`,
          detail.workTitle || '平安夜项目交接文档',
          parsed.text || '暂无交接文档内容'
        );
      }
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
    for (const item of timeModes) {
      item.onclick = () => {
        const mode = item.dataset.clockMode;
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
      if ((t.mode !== 'change' || t.seconds > 0) && !confirm('提前结束这位同学的展示、点评和换场？')) return;
      const pitchDone = {...Flow.clockPatch(r, 'pitch'), [sid]:true};
      if (order[idx + 1]) delete pitchDone[order[idx+1]];
      const nextIdx = idx < order.length - 1 ? idx + 1 : idx;
      if (!await saveControl({ pitchDone, pitchIndex: nextIdx })) return;
      if (idx >= order.length - 1) showToast('最后一位路演结束');
      renderPitchStage();
    });
  }

  // 多评委实时打分、颁奖和合影
  let lastPodium = '';
  const dimensions = D.scoring.dimensions;
  const workName = row => row.sub?.workTitle || (row.submitted ? '未命名作品' : '');
  function renderAwardsSection() {
    const {room, connected} = SYNC.getSnapshot();
    const report = SYNC.scoreReport();
    const {ranked, entered, activeJudges, totalBallots, online, rows} = report;
    const status = $('#judge-status');
    status.dataset.online = String(online);
    status.textContent = !connected
      ? '课堂连接中断'
      : activeJudges.length
        ? `${activeJudges.length} 位评委已打分（共 ${totalBallots} 份）· 打分端`
        : '打开评委打分端 / 扫码';
    $('#score-progress').textContent = `已出分 ${ranked.length} 人（已交卷 ${entered} 人）` +
      (activeJudges.length ? ` · ${activeJudges.length} 位评委参与` : '');
    const podium = [0,1,2].map(i => {
      const row = ranked[i];
      const title = row ? workName(row) : '';
      const subText = row
        ? [title, `${row.judgeCount} 位评委均分`].filter(Boolean).join(' · ')
        : '';
      return `<button class="score-place" ${row ? `data-score-id="${row.student.id}"` : 'disabled'}>
        <span class="place-n">0${i+1}</span>
        <span class="place-work"><b>${row ? escapeHtml(row.student.name) : entered ? '等待评委打分' : '等待交卷与打分'}</b>
          ${subText ? `<small>${escapeHtml(subText)}</small>` : ''}</span>
        <strong>${row ? row.displayTotal : '—'}</strong><span aria-hidden="true">${row ? '›' : ''}</span>
      </button>`;
    }).join('');
    if (lastPodium !== podium) {
      $('#top-three').innerHTML = podium;
      lastPodium = podium;
    }
    const revealed = Flow.revealed(room);
    $('#btn-reveal-1').hidden = revealed;
    $('#btn-hide-podium').hidden = !revealed;
    if ($('#hud-console').open && hudActiveTab === 'scores') {
      $('#score-table-body').innerHTML = rows.map(row => {
        const judgeSummary = row.judgeBreakdown.length
          ? row.judgeBreakdown.map(b => `${b.judgeName}(${b.total})`).join(' · ')
          : '—';
        return `<tr>
          <td>${row.rank ?? '—'}</td>
          <td>${row.student.id} · ${escapeHtml(row.student.name)}</td>
          <td class="score-title">${escapeHtml(workName(row))}</td>
          <td>${row.judgeCount ? `<button class="score-more" data-score-id="${row.student.id}">${row.displayTotal} 分 ›</button>` : escapeHtml(row.status)}</td>
          <td class="score-title" title="${escapeHtml(judgeSummary)}">${escapeHtml(judgeSummary)}</td>
          ${dimensions.map((_,i) => `<td>${row.displayScores?.[i] ?? '—'}</td>`).join('')}
        </tr>`;
      }).join('');
    }
  }

  function showScore(sid) {
    const dialog = $('#score-detail');
    const row = SYNC.computeStandings().find(r => r.student.id === sid);
    if (!row) { dialog.close(); return; }
    dialog.dataset.sid = sid;
    $('#detail-name').textContent = `${row.student.name} · ${row.displayTotal} 分（${row.judgeCount} 位评委均分）`;
    const judgesEl = $('#detail-judges');
    if (judgesEl) {
      judgesEl.innerHTML = row.judgeBreakdown.map(b =>
        `<span class="judge-stat-chip active"><b>${escapeHtml(b.judgeName)}</b><span>${b.total} 分</span></span>`
      ).join('');
    }
    $('#detail-bars').innerHTML = dimensions.map(([name],i) => `<div><span>${name}</span>
      <meter min="0" max="10" value="${row.scores[i]}" aria-label="${name}"></meter><b>${row.displayScores[i]}</b></div>`).join('');
    $('#detail-feedback').textContent = row.feedback || '（评委暂未填写文字点评）';
    if (!dialog.open) dialog.showModal();
  }

  function exitPhoto() {
    const live = SYNC.getSnapshot().room.activeTab;
    browse(live === 'finale' ? 'awards' : live);
  }

  function initAwardEvents() {
    $('#judge-dimensions').innerHTML = dimensions.map(([name,desc], i) =>
      `<div><b>${String(i+1).padStart(2,'0')}　${name}</b><p>${desc}</p></div>`).join('');
    $('#score-table-head').innerHTML = '<tr><th>排名</th><th>学员</th><th>作品</th><th>均分 / 状态</th><th>各评委打分</th>' +
      dimensions.map(([name]) => `<th>${name}</th>`).join('') + '</tr>';
    for (const el of [$('#top-three'),$('#score-table-body')]) el.onclick = e => {
      const btn = e.target.closest('[data-score-id]');
      if (btn) showScore(btn.dataset.scoreId);
    };
    $('#btn-reveal-1').onclick = async () => {
      const {ranked, entered, unscoredEntered} = SYNC.scoreReport();
      if (!ranked.length) {
        showToast(entered ? '还没有评委提交打分，请先打开打分端评分' : '还没有已打分的参赛作品');
        openSheet('grading-help');
        return;
      }
      if (unscoredEntered > 0 && !confirm(`还有 ${unscoredEntered} 份已交作品尚未打分，确定直接按当前已评均分公布总排名吗？`)) {
        return;
      }
      const {room} = SYNC.getSnapshot();
      const patch = {activeTab:'awards', submitOpen:false, voteOpen:false, revealedRanks:{1:true}, revealAllRanks:true};
      if (room.activeTab === 'pitch') {
        const {mode,seconds} = Flow.clock(room);
        patch.pitchDone = Flow.clockPatch(room,mode,false,seconds);
      }
      if (!await saveControl(patch)) return;
      $('#hud-console').close();
      browse('awards');
      playFanfare();
      launchConfetti(80);
      showToast('已锁卷，学员端可查看最终均分排名');
    };
    $('#btn-hide-podium').onclick = async () => {
      if (await saveControl({revealedRanks:{}, revealAllRanks:false})) showToast('已收起学员端排名');
    };
    $('#btn-export-table').onclick = () => $('#btn-export-scores').click();
    $('#btn-export-scores').onclick = () => {
      const headers = ['排名','学号','姓名','作品名称','状态','评委人数','各评委打分',...dimensions.map(([name]) => name + '(均分)'),'最终均分','评委评语汇总','作品链接'];
      const rows = SYNC.scoreReport().rows.map(row => [
        row.rank ?? '',
        row.student.id,
        row.student.name,
        workName(row),
        row.status,
        row.judgeCount || 0,
        row.judgeBreakdown.map(b => `${b.judgeName}:${b.total}`).join(' / '),
        ...(row.displayScores || Array(dimensions.length).fill('')),
        row.displayTotal ?? '',
        row.feedback || '',
        SYNC.getEffectiveWorkUrl(row.student.id)
      ]);
      downloadCsv('九炼成钢Day09-评委打分明细.csv', [headers, ...rows]);
    };
    $('#btn-close-photo-mode').onclick = exitPhoto;
  }

  let prevSubCount = D.students.filter((s) => SYNC.getSnapshot().submissions[s.id] && SYNC.getSnapshot().submissions[s.id].submitted).length;

  function renderScene() {
    if (displayedTab === 'overview') {
      const open = SYNC.getSnapshot().room.submitOpen;
      $('#opening-action span').textContent = open ? '进入路演' : '开放交卷';
      $('#opening-action').title = open ? '锁定交卷并进入路演' : '回到开场并允许提交';
    }
    if (displayedTab === 'pitch') renderPitchStage();
    if (displayedTab === 'awards') renderAwardsSection();
  }

  function renderAll() {
    renderNavigation();
    renderSyncStatusBadge();
    renderScene();
    if ($('#score-detail').open) showScore($('#score-detail').dataset.sid);
    if ($('#grading-help')?.open) renderJudgePortalModal();
    if ($('#hud-console')?.open) {
      if (hudActiveTab === 'monitor') { renderHudControlLeft(); renderSubmitWall(); }
      else if (hudActiveTab === 'scores' && displayedTab !== 'awards') renderAwardsSection();
      else if (hudActiveTab === 'qr') renderStudentQrModal();
    }
  }

  function initRealtimeSubscription() {
    SYNC.subscribe((snap) => {
      if (!SYNC.isTeacherAuthed()) return;
      const newSubCount = D.students.filter((s) => snap.submissions[s.id] && snap.submissions[s.id].submitted).length;

      if (newSubCount > prevSubCount) playBeep(987, 0.12, 'sine', 0.11);
      prevSubCount = newSubCount;

      renderAll();
    });
  }

  // ==================== 启动入口 ====================
  function initStage() {
    initStageControls();
    initPortalAndCloudModals();
    paintCoverLight();
    initGuide();
    initSubmissions();
    initPitchEvents();
    initAwardEvents();
    renderAll();
    initRealtimeSubscription();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTeacherGate);
  else initTeacherGate();
})();
