// 九炼成钢 Day 09 · 平安夜黑客松 · 学员互动端引擎
(function () {
  'use strict';

  const D = window.HACKATHON_DATA;
  const ART = window.HACKATHON_ART;
  const SYNC = window.HackathonSync;
  const Flow = window.EventFlow;

  // Older roster entries used an activity label in place of a missing industry.
  const industry = student => student.industry === '自由选题' ? '' : student.industry;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let pickedLoginId = D.students[0].id;
  let myId = null;
  let deliverMode = 'url'; // 'url' | 'html'
  let uploadedHtmlContent = null;
  let uploadedHandoffZip = null;
  let formRequest = 0;

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  let audioCtx = null;
  function playBeep(freq, duration, type, gainVal) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal || 0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (_) {}
  }

  function playSuccessChord() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => playBeep(f, 0.28, 'triangle', 0.12), idx * 95);
    });
  }

  // 轻量礼花
  const confettiParticles = [];
  let confettiRunning = false;
  function launchConfetti(n) {
    const canvas = $('#confetti-canvas');
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const count = n || 70;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const speed = 6 + Math.random() * 10;
      confettiParticles.push({
        x: window.innerWidth * (0.2 + Math.random() * 0.6),
        y: window.innerHeight * 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        size: 5 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.24,
        color: i % 3 === 0 ? '#fafafa' : '#ffde00',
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
      p.x += p.vx; p.y += p.vy; p.vy += 0.26; p.rot += p.vr; p.life -= 0.013;
      if (p.life <= 0 || p.y > canvas.height + 30) { confettiParticles.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
      ctx.restore();
    }
    if (confettiParticles.length) requestAnimationFrame(tickConfetti);
    else { ctx.clearRect(0, 0, canvas.width, canvas.height); confettiRunning = false; }
  }

  function getStudent(id) {
    return D.students.find((s) => s.id === id) || D.students[0];
  }

  // ==================== 视图切换与登录页 ====================
  function renderLoginView() {
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    const syncPill = $('#login-sync-pill');
    if (syncPill) {
      syncPill.classList.toggle('online', creds.isConfigured && snap.connected);
      syncPill.classList.toggle('local', !creds.isConfigured);
      syncPill.classList.toggle('err', creds.isConfigured && !snap.connected);
    }
    $('#login-sync-hint').textContent = creds.isConfigured
      ? (snap.connected ? '云端课堂已连接' : (snap.cloudError || '正在连接云端课堂…'))
      : '本地课堂演示模式';

    $('#stu-login-grid').innerHTML = D.students
      .map((s) => {
        const sub = Boolean(snap.submissions[s.id] && snap.submissions[s.id].submitted);
        const sel = pickedLoginId === s.id;
        const st = sub ? '已交卷 ✓' : '';
        return `
        <button type="button" class="stu-pick-btn ${sel ? 'selected' : ''} ${sub ? 'has-progress' : ''}" data-pick-sid="${s.id}">
          <div class="sp-top"><span>NO.${s.id}</span><span>${st}</span></div>
          <div class="sp-name">${escapeHtml(s.name)}</div>
          <div class="sp-ind">${escapeHtml(industry(s))}</div>
        </button>`;
      })
      .join('');

    $$('[data-pick-sid]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pickedLoginId = btn.dataset.pickSid;
        renderLoginView();
        if (window.matchMedia('(max-width:720px)').matches) {
          $('#stu-login-form').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    });
  }

  function enterWorkspace(studentId) {
    myId = studentId;
    $('#stu-auth-view').style.display = 'none';
    $('#stu-app-view').hidden = false;
    switchStudentTab('submit');
    hydrateSubmissionForm(studentId);
    renderWorkspace();
  }

  function showAuthScreen() {
    myId = null;
    formRequest++;
    $('#stu-app-view').hidden = true;
    $('#stu-auth-view').style.display = 'flex';
    renderLoginView();
  }

  function switchStudentTab(tabId) {
    $$('.stu-tab').forEach((b) => {
      const selected = b.dataset.stab === tabId;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    $$('.stu-panel').forEach((p) => p.classList.toggle('active', p.id === `spanel-${tabId}`));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // The compact timer is independent of the teacher's navigation and plan.
  function renderClock() {
    const { room, connected } = SYNC.getSnapshot();
    const timed = room.activeTab === 'pitch' && !Flow.finished(room);
    const seconds = timed ? Flow.clock(room).seconds : null;
    const status = SYNC.getCredentials().isConfigured ? '已连接' : '本地模式';
    const label = !connected ? '离线' : seconds === null ? status : Flow.mmss(seconds);
    const clock = $('#stu-clock-text');
    if (clock.textContent !== label) clock.textContent = label;
    $('#stu-clock-chip').classList.toggle('urgent', connected && timed && seconds <= 30 && seconds > 0);
  }

  function renderHeaderAndBanners() {
    if (!myId) return;
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    const me = getStudent(myId);

    $('#stu-me-name').textContent = `NO.${me.id} · ${me.name}`;
    $('#stu-me-sub').textContent = industry(me);

    const dot = $('#stu-sync-dot');
    dot.classList.remove('online', 'err');
    if (creds.isConfigured) dot.classList.add(snap.connected ? 'online' : 'err');

    renderClock();

    // 交卷状态与排名
    const isSubmitted = Boolean(snap.submissions[myId] && snap.submissions[myId].submitted);
    $('#dot-submit').classList.toggle('done', isSubmitted);
    const badgeSub = $('#badge-submit');
    if (badgeSub) {
      badgeSub.textContent = isSubmitted ? '已交 ✓' : (snap.room.submitOpen === false ? '已锁卷' : '待提交');
      badgeSub.classList.toggle('done', isSubmitted);
    }
    const revealed = Flow.revealed(snap.room);
    $('#dot-rank').classList.toggle('done', revealed);
    $('#badge-rank').textContent = revealed ? '已揭晓' : '待揭晓';
    $('#badge-rank').classList.toggle('done', revealed);

    // 1. 路演快捷条（进入快闪路演时自动浮现）
    const stageBar = $('#stu-live-stage');
    if (snap.room.activeTab === 'pitch' && !Flow.finished(snap.room)) {
      const order = snap.room.pitchOrder || D.students.map((s) => s.id);
      const speakerId = order[snap.room.pitchIndex || 0] || D.students[0].id;
      const speaker = getStudent(speakerId);
      const sub = snap.submissions[speakerId];
      const effUrl = SYNC.getEffectiveWorkUrl(speakerId);
      const isMe = speakerId === myId;
      stageBar.hidden = false;
      stageBar.innerHTML = `
        <div class="sls-info">
          <div class="sls-tag">🎤 正在台上路演 · NO.${speaker.id}</div>
          <div class="sls-title">${escapeHtml(speaker.name)}${sub && sub.workTitle ? ' · ' + escapeHtml(sub.workTitle) : ''}</div>
        </div>
        <div class="btn-group">
          ${effUrl ? `<a class="btn btn-sm" href="${escapeHtml(effUrl)}" target="_blank" rel="noopener">立即试玩 ↗</a>` : '<span class="stu-status-pill">暂未传链接</span>'}
          ${isMe ? '<span class="stu-status-pill gold">本人正在登台</span>' : ''}
        </div>`;
    } else {
      stageBar.hidden = true;
    }
  }

  // ==================== 作业提交（链接 + 免部署单页 HTML + HANDOFF.md） ====================
  function setDeliverMode(mode) {
    deliverMode = mode;
    $$('.stu-mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.utype === mode));
    $('#box-deliver-url').hidden = mode !== 'url';
    $('#box-deliver-html').hidden = mode !== 'html';
  }

  function renderHandoffZipBar() {
    const bar = $('#handoff-zip-bar');
    if (!bar) return;
    if (!uploadedHandoffZip) {
      bar.hidden = true;
      bar.innerHTML = '';
      return;
    }
    bar.hidden = false;
    bar.innerHTML = `
      <div class="handoff-zip-meta">
        <strong title="${escapeHtml(uploadedHandoffZip.name)}">📦 ${escapeHtml(uploadedHandoffZip.name)}</strong>
        <span>${escapeHtml(SYNC.formatBytes(uploadedHandoffZip.size))}</span>
      </div>
      <div class="handoff-zip-acts">
        <button type="button" class="btn btn-sm" id="btn-dl-handoff-zip">下载</button>
        <button type="button" class="btn btn-sm" id="btn-rm-handoff-zip">移除</button>
      </div>`;
    $('#btn-dl-handoff-zip').onclick = () => SYNC.downloadHandoffZip(uploadedHandoffZip);
    $('#btn-rm-handoff-zip').onclick = () => {
      uploadedHandoffZip = null;
      renderHandoffZipBar();
      showToast('已移除 ZIP 附件，点击「更新作品」后生效');
    };
  }

  async function hydrateSubmissionForm(studentId) {
    const request = ++formRequest;
    const form = $('#stu-submit-form');
    form.reset();
    setDeliverMode('url');
    uploadedHtmlContent = null;
    uploadedHandoffZip = null;
    renderHandoffZipBar();
    $('#html-dropzone').classList.remove('loaded');
    $('#html-file-label').textContent = '选择或拖入单个 .html 文件';
    $('.paste-html-details').open = false;
    const detail = await SYNC.fetchWorkDetail(studentId);
    // A slow response must not replace another student's work or a new draft.
    if (request !== formRequest || studentId !== myId) return;
    const sub = SYNC.getSnapshot().submissions[studentId] || {};

    $('#inp-work-title').value = detail.workTitle || sub.workTitle || '';
    $('#inp-work-url').value = detail.workUrl || sub.workUrl || '';
    $('#inp-work-note').value = detail.workNote || sub.workNote || '';
    const parsedHandoff = SYNC.parseHandoff(detail.handoffMd || '');
    if (parsedHandoff.isZip) {
      uploadedHandoffZip = {
        name: parsedHandoff.name,
        size: parsedHandoff.size,
        base64: parsedHandoff.base64
      };
      $('#inp-handoff-md').value = parsedHandoff.note || '';
      renderHandoffZipBar();
    } else {
      uploadedHandoffZip = null;
      $('#inp-handoff-md').value = parsedHandoff.text || '';
      renderHandoffZipBar();
    }
    $('#inp-work-html-raw').value = detail.workHtml || '';

    if (detail.workHtml) {
      uploadedHtmlContent = detail.workHtml;
      $('#html-dropzone').classList.add('loaded');
      $('#html-file-label').textContent = `✓ 已托管单页 HTML 作品（${(detail.workHtml.length / 1024).toFixed(1)} KB），可重选覆盖`;
      if (!detail.workUrl) setDeliverMode('html');
    }
    renderSubmitStatusOnly();
  }

  function renderSubmitStatusOnly() {
    if (!myId) return;
    const snap = SYNC.getSnapshot();
    const sub = snap.submissions[myId];
    const open = snap.room.submitOpen !== false;
    const badge = $('#stu-submit-badge');
    const submitBtn = $('#btn-do-submit');
    const previewLink = $('#btn-preview-my-work');

    if (sub && sub.submitted) {
      badge.className = 'stu-status-pill ok';
      badge.textContent = open ? '已交卷 · 可更新' : '已交卷 · 已锁卷';
    } else {
      badge.className = 'stu-status-pill';
      badge.textContent = open ? '待提交' : '已锁卷';
    }

    submitBtn.disabled = !open;
    submitBtn.textContent = open
      ? (sub && sub.submitted ? '更新作品' : '提交作品')
      : '已锁卷，无法修改';

    const effUrl = SYNC.getEffectiveWorkUrl(myId);
    if (effUrl) {
      previewLink.hidden = false;
      previewLink.href = effUrl;
    } else {
      previewLink.hidden = true;
    }
  }

  function initSubmitFormEvents() {
    $$('.stu-mode-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        formRequest++;
        setDeliverMode(btn.dataset.utype);
      });
    });

    const loadHtmlFile = (file) => {
      if (!file) return;
      if (file.size > 900 * 1024) {
        showToast('HTML 文件超过 900KB，请压缩内嵌大图后再试');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        uploadedHtmlContent = String(reader.result || '');
        $('#inp-work-html-raw').value = uploadedHtmlContent;
        $('#html-dropzone').classList.add('loaded');
        $('#html-file-label').textContent = `✓ 已载入 ${file.name}（${(file.size / 1024).toFixed(1)} KB）`;
        if (!$('#inp-work-title').value.trim()) {
          $('#inp-work-title').value = file.name.replace(/\.html?$/i, '');
        }
        showToast('HTML 文件已载入，提交后即可生成试玩链接。');
      };
      reader.readAsText(file, 'utf-8');
    };

    $('#inp-html-file').addEventListener('change', (e) => loadHtmlFile(e.target.files && e.target.files[0]));

    const dz = $('#html-dropzone');
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      formRequest++;
      dz.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        loadHtmlFile(e.dataTransfer.files[0]);
      }
    });

    $('#inp-handoff-file').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const isZip = /\.zip$/i.test(f.name) || ['application/zip', 'application/x-zip-compressed'].includes(f.type);
      if (isZip) {
        try {
          uploadedHandoffZip = await SYNC.readHandoffZipFile(f);
          renderHandoffZipBar();
          showToast(`已附加交接压缩包 ${uploadedHandoffZip.name}（${SYNC.formatBytes(uploadedHandoffZip.size)}）`);
        } catch (err) {
          showToast(err.message || 'ZIP 文件读取失败');
        }
        return;
      }
      if (!/\.(md|markdown|txt)$/i.test(f.name)) {
        showToast('请上传 .md、.txt 或 .zip 格式的交接文件');
        return;
      }
      if (f.size > 512 * 1024) {
        showToast('文本文档请控制在 512 KB 以内，多文件请打包为 .zip 上传');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        $('#inp-handoff-md').value = String(reader.result || '');
        showToast(`已载入交接文档 ${f.name}`);
      };
      reader.readAsText(f, 'utf-8');
    });

    $('#stu-submit-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!myId) return;
      const workTitle = $('#inp-work-title').value.trim();
      const urlVal = $('#inp-work-url').value.trim();
      const rawHtml = $('#inp-work-html-raw').value.trim() || uploadedHtmlContent || '';
      const workNote = $('#inp-work-note').value.trim();
      const handoffMd = SYNC.packHandoff({
        text: $('#inp-handoff-md').value.trim(),
        zip: uploadedHandoffZip
      });

      if (!workTitle) {
        showToast('请填写作品名称');
        return;
      }
      if (deliverMode === 'url' && !urlVal) {
        showToast('请粘贴作品链接，或切换到「上传 HTML 文件」');
        return;
      }
      if (deliverMode === 'html' && !rawHtml) {
        showToast('请选择或粘贴你的单页 HTML 文件');
        return;
      }

      const payload = {
        workTitle,
        workUrl: deliverMode === 'url' ? urlVal : '',
        workHtml: deliverMode === 'html' ? rawHtml : '',
        workNote,
        handoffMd,
        submitted: true
      };

      try {
        $('#btn-do-submit').disabled = true;
        $('#btn-do-submit').textContent = '正在同步到大屏…';
        await SYNC.submitWork(myId, payload, { by: 'student' });
        playSuccessChord();
        renderSubmitStatusOnly();
        renderHeaderAndBanners();
        renderResults();
        showToast('交卷成功，作品已同步到老师大屏。');
      } catch (err) {
        showToast(err.message || '提交失败，请重试');
        renderSubmitStatusOnly();
      }
    });
  }

  let celebratedChampion = false;
  function renderResults() {
    if (!myId) return;
    const snap = SYNC.getSnapshot();
    const r = snap.room;
    const revealed = Flow.revealed(r);
    const standings = SYNC.computeStandings();
    const lbBox = $('#stu-leaderboard-box');

    if (revealed && standings.length && !celebratedChampion) {
      celebratedChampion = true;
      launchConfetti(90);
    } else if (!revealed) {
      celebratedChampion = false;
    }

    if (!revealed) {
      const {entered, ranked} = SYNC.scoreReport();
      lbBox.innerHTML = `
        <div class="stu-suspense-card">
          <div>
            <div class="kicker">总排名待揭晓</div>
            <div style="font:700 19px var(--font-title);margin-top:4px;">冠军独得 ${escapeHtml(D.prize.name)} × ${escapeHtml(D.prize.quantity)} 台</div>
            <div style="font-size:13px;color:var(--ink-2);margin-top:4px;">评委十维均分 · 10 项各 10 分</div>
          </div>
          <div class="stu-status-pill gold">已交卷 ${entered} 人 · 已评 ${ranked.length} 人</div>
        </div>`;
    } else {
      const winner = standings[0];
      const winnerHtml = winner ? `<div class="student-champion">
        ${ART.prize}
        <div><div class="kicker">本场冠军 · ${escapeHtml(winner.displayTotal)} 分</div>
          <h2>${escapeHtml(winner.student.name)}</h2>
          <p>${escapeHtml(D.prize.name)} × ${escapeHtml(D.prize.quantity)} 台</p>
        </div>
      </div>` : '';
      const fullBoardHtml = `
          <div class="stu-sec-head" style="margin-top:16px;">
            <h2>全班总排名</h2>
            <span>评委十维均分 · 满分 100 分</span>
          </div>
          <div class="stu-rank-list">
            ${standings.map((row, idx) => {
              const sub = snap.submissions[row.student.id];
              const url = SYNC.getEffectiveWorkUrl(row.student.id);
              return `
              <div class="stu-rank-row ${row.student.id === myId ? 'me' : ''}">
                <div class="srr-no">#${idx + 1}</div>
                <div style="min-width:0;">
                  <div style="font:700 17px var(--font-title);">${row.student.id} · ${escapeHtml(row.student.name)} ${row.student.id === myId ? '<span style="color:var(--gold);font-size:12px;">(我)</span>' : ''}</div>
                  <div style="font-size:13px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${escapeHtml((sub && sub.workTitle) || industry(row.student))}
                    ${url ? ` · <a href="${escapeHtml(url)}" target="_blank" rel="noopener" style="color:var(--gold);">试玩 ↗</a>` : ''}
                  </div>
                </div>
                <div class="srr-score">${escapeHtml(row.displayTotal)}<small>${row.judgeCount} 位评委均分</small></div>
              </div>`;
            }).join('')}
          </div>`;
      lbBox.innerHTML = winnerHtml + fullBoardHtml;
    }

    const order = r.pitchOrder && r.pitchOrder.length === D.students.length
      ? r.pitchOrder
      : D.students.map((s) => s.id);
    const curPitchId = r.activeTab === 'pitch' && !Flow.finished(r) ? order[r.pitchIndex || 0] : null;

    $('#stu-works-grid').innerHTML = order
      .map((sid, idx) => {
        const s = getStudent(sid);
        const sub = snap.submissions[sid];
        const effUrl = SYNC.getEffectiveWorkUrl(sid);
        const isMe = sid === myId;
        const isPitching = sid === curPitchId;
        const titleText = sub?.workTitle || '等待提交作品';
        const metaText = sub?.workNote || industry(s);

        return `
        <article class="work-entry-card ${isPitching ? 'pitching' : ''}">
          <div class="wvc-head">
            <div class="wvc-who"><span style="font:700 13px var(--font-mono);color:var(--gold);margin-right:6px;">#${String(idx + 1).padStart(2, '0')}</span>${escapeHtml(s.name)}</div>
            <span class="wvc-tag ${isPitching ? 'live' : ''}">${isPitching ? '🎤 正在路演' : 'NO.' + s.id}</span>
          </div>
          <div class="wvc-title">${escapeHtml(titleText)}</div>
          <div class="wvc-meta">${escapeHtml(metaText)}</div>
          <div class="wvc-actions">
            ${effUrl
              ? `<a class="btn btn-sm" href="${escapeHtml(effUrl)}" target="_blank" rel="noopener">试玩作品 ↗</a>`
              : `<button type="button" class="btn btn-sm" disabled style="opacity:.45;">待交卷</button>`}
            ${isMe ? '<span class="stu-status-pill">本人作品</span>' : ''}
          </div>
        </article>`;
      })
      .join('');

  }

  function renderWorkspace() {
    if (!myId) return;
    renderHeaderAndBanners();
    renderSubmitStatusOnly();
    renderResults();
  }

  // ==================== 启动绑定 ====================
  function boot() {
    $$('[data-sicon]').forEach((el) => { el.innerHTML = ART.icon(el.dataset.sicon); });

    $$('.stu-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchStudentTab(tab.dataset.stab));
    });

    $('#stu-login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      $('#stu-login-error').textContent = '';
      try {
        const sess = SYNC.loginStudent(pickedLoginId, $('#stu-pass-input').value);
        $('#stu-pass-input').value = '';
        playBeep(880, 0.09, 'sine', 0.11);
        enterWorkspace(sess.studentId);
      } catch (err) {
        $('#stu-login-error').textContent = err.message || '登录失败';
      }
    });

    $('#btn-stu-logout').addEventListener('click', () => {
      SYNC.logoutStudent();
      showAuthScreen();
    });

    $('#stu-submit-form').addEventListener('input', () => { formRequest++; });
    initSubmitFormEvents();

    const saved = SYNC.getStudentSession();
    if (saved && saved.studentId) {
      pickedLoginId = saved.studentId;
      enterWorkspace(saved.studentId);
    } else {
      showAuthScreen();
    }

    setInterval(() => {
      if (myId) renderClock();
    }, 1000);

    SYNC.subscribe(() => myId ? renderWorkspace() : renderLoginView());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
