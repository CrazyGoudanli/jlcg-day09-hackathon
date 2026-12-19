// 九炼成钢 Day 09 · 平安夜老板盲盒奇袭黑客松 · 学员互动端引擎
(function () {
  'use strict';

  const D = window.HACKATHON_DATA;
  const ART = window.HACKATHON_ART;
  const SYNC = window.HackathonSync;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let pickedLoginId = D.students[0].id;
  let myId = null;
  let activeTab = 'draw';
  let deliverMode = 'url'; // 'url' | 'html'
  let uploadedHtmlContent = null;
  let formHydratedForId = null;
  const seen = new Map();
  let handReel = null;
  let syncedOnce = SYNC.getSnapshot().connected;
  let activeModalText = '';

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

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast(okMsg || '已复制到剪贴板'),
        () => fallbackCopy(text, okMsg)
      );
    } else fallbackCopy(text, okMsg);
  }

  function fallbackCopy(text, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); showToast(okMsg || '已复制到剪贴板'); }
    catch (_) { showToast('复制失败，请长按手动复制'); }
    document.body.removeChild(ta);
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

  function openModal(kicker, title, body) {
    activeModalText = body;
    $('#stm-kicker').textContent = kicker;
    $('#stm-title').textContent = title;
    $('#stm-body').textContent = body;
    $('#stu-text-modal').classList.add('open');
  }

  // ==================== 视图切换与登录页 ====================
  function renderLoginView() {
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    $('#login-sync-hint').textContent = creds.isConfigured
      ? (snap.connected ? '🟢 已连接云端课堂' : (snap.cloudError || '正在连接云端课堂…'))
      : '🟡 本地课堂演示模式';

    $('#stu-login-grid').innerHTML = D.students
      .map((s) => {
        const drawn = Boolean(snap.draws[s.id]);
        const sub = Boolean(snap.submissions[s.id] && snap.submissions[s.id].submitted);
        const sel = pickedLoginId === s.id;
        const st = sub ? '已交卷 ✓' : drawn ? '已抽卡' : '待入场';
        return `
        <button type="button" class="stu-pick-btn ${sel ? 'selected' : ''} ${drawn || sub ? 'has-progress' : ''}" data-pick-sid="${s.id}">
          <div class="sp-top"><span>NO.${s.id}</span><span>${st}</span></div>
          <div class="sp-name">${escapeHtml(s.name)}</div>
          <div class="sp-ind">${escapeHtml(s.industry)}</div>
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
    const pick = SYNC.getSnapshot().draws[myId];
    seen.set(myId, pick ? `${pick.firstAt}/${pick.redraws}` : '');
    $('#stu-auth-view').style.display = 'none';
    $('#stu-app-view').hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    hydrateSubmissionForm(studentId);
    renderWorkspace();
  }

  function showAuthScreen() {
    handReel?.cancel();
    handReel = null;
    myId = null;
    formHydratedForId = null;
    $('#stu-app-view').hidden = true;
    $('#stu-auth-view').style.display = 'flex';
    renderLoginView();
  }

  function switchStudentTab(tabId) {
    activeTab = tabId;
    $$('.stu-tab').forEach((b) => b.classList.toggle('active', b.dataset.stab === tabId));
    $$('.stu-panel').forEach((p) => p.classList.toggle('active', p.id === `spanel-${tabId}`));
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // ==================== 顶栏、正在路演横幅 & 平安夜收礼横幅 ====================
  function renderHeaderAndBanners() {
    if (!myId) return;
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    const me = getStudent(myId);

    $('#stu-me-name').textContent = `NO.${me.id} · ${me.name}`;
    $('#stu-me-sub').textContent = me.industry;

    const dot = $('#stu-sync-dot');
    dot.classList.remove('online', 'err');
    if (creds.isConfigured) dot.classList.add(snap.connected ? 'online' : 'err');

    const sec = SYNC.getRemainingBattleSeconds();
    $('#stu-clock-text').textContent = window.EventFlow.render(myId);
    $('#stu-clock-chip').classList.toggle('urgent', snap.room.activeTab === 'battle' && sec <= 20 * 60 && sec > 0);

    // 三个标签完成绿点
    $('#dot-draw').classList.toggle('done', Boolean(snap.draws[myId]));
    $('#dot-submit').classList.toggle('done', Boolean(snap.submissions[myId] && snap.submissions[myId].submitted));
    const myVoteCount = snap.votes.filter((v) => v.voterId === myId).length;
    $('#dot-vote').classList.toggle('done', myVoteCount > 0);

    // 1. 路演快捷条（老师切到 04 快闪路演时自动浮现）
    const stageBar = $('#stu-live-stage');
    if (snap.room.activeTab === 'pitch' && !window.EventFlow.finished(snap.room)) {
      const order = snap.room.pitchOrder || D.students.map((s) => s.id);
      const speakerId = order[snap.room.pitchIndex || 0] || D.students[0].id;
      const speaker = getStudent(speakerId);
      const sub = snap.submissions[speakerId];
      const effUrl = SYNC.getEffectiveWorkUrl(speakerId);
      const isMe = speakerId === myId;
      const voted = snap.votes.some((v) => v.voterId === myId && v.targetId === speakerId);
      stageBar.hidden = false;
      stageBar.innerHTML = `
        <div class="sls-info">
          <div class="sls-tag">🎤 正在台上路演 · NO.${speaker.id}</div>
          <div class="sls-title">${escapeHtml(speaker.name)}${sub && sub.workTitle ? ' · ' + escapeHtml(sub.workTitle) : ''}</div>
        </div>
        <div class="btn-group">
          ${effUrl ? `<a class="btn btn-sm" href="${escapeHtml(effUrl)}" target="_blank" rel="noopener">立即试玩 ↗</a>` : '<span class="stu-status-pill">暂未传链接</span>'}
          ${!isMe && snap.room.voteOpen !== false
            ? `<button type="button" class="btn btn-sm ${voted ? 'btn-primary' : ''}" id="btn-banner-vote">${voted ? '✓ 已投心动票' : '♥ 投 TA 一票'}</button>`
            : (isMe ? '<span class="stu-status-pill gold">本人正在登台</span>' : '')}
        </div>`;
      const bVote = $('#btn-banner-vote');
      if (bVote) {
        bVote.addEventListener('click', () => handleVoteClick(speakerId));
      }
    } else {
      stageBar.hidden = true;
    }

    // Several classmates may choose the same client after an individual redraw.
    const giftBar = $('#stu-gift-banner');
    const gifts = D.students.filter(s => {
      const hand = snap.draws[s.id];
      const sub = snap.submissions[s.id];
      // An older submission belongs to its original recipient, never the new one.
      return hand?.problemOwnerId === myId && sub?.submitted &&
        !(Date.parse(sub.updatedAt) < Date.parse(hand.updatedAt));
    });
    giftBar.hidden = !gifts.length;
    giftBar.innerHTML = gifts.map(maker => {
      const sub = snap.submissions[maker.id];
      const url = SYNC.getEffectiveWorkUrl(maker.id);
      return `<div class="my-gift">
        <div class="sls-info">
          <div class="sls-tag">${escapeHtml(maker.name)} 送你的平安夜礼物</div>
          <div class="sls-title">${escapeHtml(sub.workTitle || '专属互动作品')}</div>
        </div>
        <div class="btn-group">
          ${url ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(url)}" target="_blank" rel="noopener">打开礼物 ↗</a>` : ''}
          ${sub.hasHandoff ? `<button class="btn btn-sm" data-gift="${maker.id}">查看交接本</button>` : ''}
        </div></div>`;
    }).join('');
    $$('[data-gift]', giftBar).forEach(btn => btn.addEventListener('click', async () => {
      const maker = getStudent(btn.dataset.gift);
      const detail = await SYNC.fetchWorkDetail(maker.id);
      openModal(`来自 ${maker.name} 的平安夜礼物`, `${detail.workTitle || '项目'} · HANDOFF.md`, detail.handoffMd || '暂无内容');
    }));
  }

  // ==================== TAB 1：抽卡选题 & 个性化提示词 ====================
  function buildPersonalizedPrompt(p, myAssign) {
    if (!myAssign) return p.body;
    const card = getCard(myAssign.problemOwnerId);
    const fmt = getFormat(myAssign.formatId);
    const clientDesc = `同学【${card.ownerName}】（${card.industry}）`;

    if (p.step === '01') {
      return `我现在参加 100 分钟平安夜黑客松，我抽到的双盲盒任务如下：
- 服务甲方：${clientDesc}
- 生意问题：${card.problemTitle}（痛点详情：${card.problemBrief}）
- 商业转化钩子：${card.clientHook}
- 好玩形态：【${fmt.tag}】——${fmt.desc}（高分秘诀：${fmt.winTip}）
- 必含彩蛋：12·24 平安夜限定彩蛋（${myAssign.eveEgg}）

先别写代码！请你扮演产品经理：
1. 帮我想 2 个 30 秒就能玩上头、让人忍不住发朋友圈的爆款创意；
2. 我选定后，立刻收口成一份极简《V1.0 需求单》：只留 1 个核心互动玩法 + 1 个转化钩子 + 1 个平安夜彩蛋，砍掉一切复杂功能。`;
    }
    return p.body;
  }

  // Reuse the stage reel both for a live deal and for the student's own redraw.
  // Only the explicit redraw button is allowed to request a new assignment.
  async function rollHand(previous, received) {
    const id = myId;
    const past = received ? received.history : [...previous.history, previous];
    const again = past.length > 0;
    $('#stu-prompts-wrap').hidden = true;
    $('#stu-draw-stage').innerHTML = `<div class="stu-blindbox-hero my-roll">
      <h2 role="status">${again ? '正在重抽…' : '全班抽签中…'}</h2>
      <div class="my-roll-window"></div>
    </div>`;
    const reel = window.DrawReel.spin($('.my-roll-window'), id, { past });
    reel.expected = received ? `${received.firstAt}/${received.redraws}` : `${previous.firstAt}/${previous.redraws + 1}`;
    handReel = reel;
    try {
      const pick = received || await SYNC.redraw(id, previous);
      if (handReel !== reel) return;
      await reel.stop(pick, again ? 1400 : 520);
      if (handReel !== reel) return;
      $('.my-roll h2').textContent = '你的跨界任务';
      if (!received) playSuccessChord();
      await new Promise(resolve => setTimeout(resolve, 800));
    } catch (err) {
      if (handReel === reel) showToast(err.message || '暂时无法重抽，请检查课堂连接。');
    } finally {
      if (handReel === reel) {
        reel.cancel();
        handReel = null;
        renderDrawTab();
      }
    }
  }

  function redrawHand(pick) {
    if (handReel || !myId) return;
    const left = SYNC.maxRedraws - pick.redraws;
    if (!confirm(`换掉当前的同学、玩法和彩蛋？原签不能恢复，重抽后还剩 ${left - 1} 次机会。`)) return;
    rollHand(pick);
  }

  function renderDrawTab() {
    if (!myId || handReel) return;
    const snap = SYNC.getSnapshot();
    const myAssign = snap.draws[myId];
    const stage = $('#stu-draw-stage');
    $('#stu-prompts-wrap').hidden = !myAssign;
    if (!myAssign) {
      stage.innerHTML = `<div class="stu-blindbox-hero my-wait" role="status">
        ${ART.formula.boxProblem}
        <h2>等待老师全班开抽</h2>
        <p>你会抽到另一位同学的难题和一种玩法。<br>结果会自动出现在这里，无需刷新。</p>
        <strong>落签后，你有 2 次重抽机会</strong>
      </div>`;
      return;
    }
    const card = getCard(myAssign.problemOwnerId);
    const fmt = getFormat(myAssign.formatId);
    const ownerLine = `${card.ownerName} · ${card.industry}`;
    const remaining = SYNC.maxRedraws - myAssign.redraws;
    const ready = Object.keys(snap.draws).length === D.students.length;
    const reason = !remaining ? '重抽次数已用完' : !snap.connected ? '正在连接课堂…'
      : !ready ? '等待全班落签' : !snap.room.drawOpen ? '老师已暂停重抽' : '';
    stage.innerHTML = `
        <div class="stu-blindbox-hero my-hand">
          <div class="my-deal-top">
            <div>
              <div class="kicker">跨界任务 · 第 ${myAssign.redraws + 1} 签</div>
              <h2>为 ${escapeHtml(card.ownerName)} 做网页</h2>
            </div>
            <div class="my-redraw">
              <button type="button" id="btn-stu-redraw" class="btn btn-sm" ${reason ? 'disabled' : ''}>
                ${reason || '重新抽签'}
              </button>
              <span class="my-chances">${window.DrawReel.lights(remaining)}剩余 ${remaining} 次</span>
            </div>
          </div>
          <div class="stu-box-pair">
            <div class="stu-box-card">
              <div class="stu-box-head">
                ${ART.formula.boxProblem}
                <div>
                  <div class="kicker">01 · 问题盲盒</div>
                  <div class="sbc-owner">${escapeHtml(ownerLine)}</div>
                </div>
              </div>
              <div class="sbc-title">${escapeHtml(card.problemTitle)}</div>
              <div class="sbc-desc">${escapeHtml(card.problemBrief)}</div>
              <div class="sbc-hook"><strong>商业钩子：</strong>${escapeHtml(card.clientHook)}</div>
            </div>

            <div class="stu-box-card">
              <div class="stu-box-head">
                ${ART.formats[fmt.id]}
                <div>
                  <div class="kicker">02 · 玩法盲盒（${escapeHtml(fmt.code)}）</div>
                  <div class="sbc-owner">${escapeHtml(fmt.short)}</div>
                </div>
              </div>
              <div class="sbc-title">${escapeHtml(fmt.tag)}</div>
              <div class="sbc-desc">${escapeHtml(fmt.desc)}</div>
              <div class="sbc-hook"><strong>夺冠秘诀：</strong>${escapeHtml(fmt.winTip)}</div>
            </div>
          </div>

          <div class="eve-egg-strip">
            <strong>🎄 12·24 平安夜必藏彩蛋：</strong>${escapeHtml(myAssign.eveEgg)}
          </div>
          <div class="btn-group my-hand-actions">
            <button type="button" class="btn btn-sm" id="btn-copy-my-card">${ART.icon('copy')}复制题目卡</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-go-submit-tab">去交作业 →</button>
          </div>
        </div>`;
    $('#btn-stu-redraw').addEventListener('click', () => redrawHand(myAssign));
    $('#btn-copy-my-card').addEventListener('click', () => {
      const txt = `【我的平安夜黑客松盲盒命题】\n甲方：${ownerLine}\n问题卡：${card.problemTitle}\n详情：${card.problemBrief}\n转化钩子：${card.clientHook}\n玩法形态：${fmt.tag}（${fmt.winTip}）\n平安夜彩蛋：${myAssign.eveEgg}`;
      copyText(txt, '盲盒题目卡已复制！');
    });
    $('#btn-go-submit-tab').addEventListener('click', () => switchStudentTab('submit'));

    // 渲染 4 张已注入专属题目的 Bot 提示词卡片
    $('#stu-bot-list').innerHTML = D.prompts
      .map((p) => `
        <div class="stu-bot-item">
          <div class="sbi-top">${ART.bots[p.step]}<span>BOT ${escapeHtml(p.step)} · ${escapeHtml(p.bot)}</span></div>
          <h4>${escapeHtml(p.title)}</h4>
          <div class="btn-group">
            <button type="button" class="btn btn-primary btn-sm" data-scopy-bot="${p.step}">一键复制专属指令</button>
            <button type="button" class="btn btn-sm" data-sview-bot="${p.step}">查看全文</button>
          </div>
        </div>`)
      .join('');

    $$('[data-scopy-bot]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = D.prompts.find((x) => x.step === b.dataset.scopyBot);
        if (!p) return;
        const personalized = buildPersonalizedPrompt(p, myAssign);
        playBeep(740, 0.07);
        copyText(personalized, `已复制带盲盒题目的「${p.bot}」指令！`);
      });
    });

    $$('[data-sview-bot]').forEach((b) => {
      b.addEventListener('click', () => {
        const p = D.prompts.find((x) => x.step === b.dataset.sviewBot);
        if (!p) return;
        openModal(`BOT ${p.step} · ${p.bot}`, p.title, buildPersonalizedPrompt(p, myAssign));
      });
    });
  }

  // ==================== TAB 2：作业提交（链接 + 免部署单页 HTML + HANDOFF.md） ====================
  function setDeliverMode(mode) {
    deliverMode = mode;
    $$('.stu-mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.utype === mode));
    $('#box-deliver-url').hidden = mode !== 'url';
    $('#box-deliver-html').hidden = mode !== 'html';
  }

  async function hydrateSubmissionForm(studentId) {
    if (formHydratedForId === studentId) return;
    formHydratedForId = studentId;
    uploadedHtmlContent = null;
    const detail = await SYNC.fetchWorkDetail(studentId);
    const sub = SYNC.getSnapshot().submissions[studentId] || {};

    $('#inp-work-title').value = detail.workTitle || sub.workTitle || '';
    $('#inp-work-url').value = detail.workUrl || sub.workUrl || '';
    $('#inp-work-note').value = detail.workNote || sub.workNote || '';
    $('#inp-handoff-md').value = detail.handoffMd || '';
    $('#inp-work-html-raw').value = detail.workHtml || '';

    if (detail.workHtml) {
      uploadedHtmlContent = detail.workHtml;
      $('#html-dropzone').classList.add('loaded');
      $('#html-file-label').textContent = `✓ 已托管单页 HTML 作品（${(detail.workHtml.length / 1024).toFixed(1)} KB），可重选覆盖`;
      if (!detail.workUrl) setDeliverMode('html');
    } else {
      $('#html-dropzone').classList.remove('loaded');
      $('#html-file-label').textContent = '点击选择或拖入 AI 生成的 .html 单文件';
      setDeliverMode('url');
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
      badge.textContent = open ? '✓ 已交卷（锁卷前可更新）' : '✓ 已交卷（已锁卷）';
    } else {
      badge.className = 'stu-status-pill';
      badge.textContent = open ? '待提交作品' : '已锁卷停止提交';
    }

    submitBtn.disabled = !open;
    submitBtn.textContent = open
      ? (sub && sub.submitted ? '更新作品 · 同步老师大屏' : '保存提交 · 点亮老师大屏')
      : '老师已锁卷停止修改';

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
      btn.addEventListener('click', () => setDeliverMode(btn.dataset.utype));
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
        showToast('HTML 文件已载入，点击下方「保存提交」即可生成公网试玩链接！');
      };
      reader.readAsText(file, 'utf-8');
    };

    $('#inp-html-file').addEventListener('change', (e) => loadHtmlFile(e.target.files && e.target.files[0]));

    const dz = $('#html-dropzone');
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        loadHtmlFile(e.dataTransfer.files[0]);
      }
    });

    $('#inp-handoff-file').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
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
      const handoffMd = $('#inp-handoff-md').value.trim();

      if (!workTitle) {
        showToast('请填写作品名称');
        return;
      }
      if (deliverMode === 'url' && !urlVal && !rawHtml) {
        showToast('请粘贴作品链接，或切换到「上传单页 HTML」');
        return;
      }
      if (deliverMode === 'html' && !rawHtml && !urlVal) {
        showToast('请选择或粘贴你的单页 HTML 文件');
        return;
      }

      const payload = {
        workTitle,
        workUrl: deliverMode === 'url' ? urlVal : '',
        workHtml: deliverMode === 'html' ? rawHtml : rawHtml || undefined,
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
        renderVoteAndRankTab();
        showToast('交卷成功！老师大屏打卡墙与路演二维码已同步点亮！');
      } catch (err) {
        showToast(err.message || '提交失败，请重试');
        renderSubmitStatusOnly();
      }
    });
  }

  // ==================== TAB 3：投票与最终排行榜 ====================
  async function handleVoteClick(targetId) {
    if (!myId) return;
    try {
      const res = await SYNC.toggleVote(myId, targetId);
      playBeep(res.action === 'added' ? 880 : 520, 0.08, 'sine', 0.1);
      renderVoteAndRankTab();
      renderHeaderAndBanners();
    } catch (err) {
      showToast(err.message || '操作失败');
    }
  }

  let celebratedChampion = false;

  function renderVoteAndRankTab() {
    if (!myId) return;
    const snap = SYNC.getSnapshot();
    const r = snap.room;
    const maxV = Number(r.maxVotes) || 3;
    const myVotes = snap.votes.filter((v) => v.voterId === myId).map((v) => v.targetId);
    const beforePitch = ['overview','draw','battle','break'].includes(r.activeTab);
    const voteOpen = r.voteOpen !== false && !beforePitch;

    // 1. 开奖领奖台与排行榜
    const rev = r.revealedRanks || {};
    const anyRevealed = Boolean(rev[1] || rev[2] || rev[3] || r.revealAllRanks);
    const standings = SYNC.computeStandings();
    const lbBox = $('#stu-leaderboard-box');

    if (rev[1] && !celebratedChampion) {
      celebratedChampion = true;
      launchConfetti(90);
    } else if (!rev[1]) {
      celebratedChampion = false;
    }

    if (!anyRevealed) {
      const subCount = D.students.filter((s) => snap.submissions[s.id] && snap.submissions[s.id].submitted).length;
      const voterCount = new Set(snap.votes.map((v) => v.voterId)).size;
      lbBox.innerHTML = `
        <div class="stu-suspense-card">
          <div>
            <div class="kicker">RANKING LOCKED · 悬念保护中</div>
            <div style="font:700 19px var(--font-title);margin-top:4px;">最终总排名将在老师大屏开奖时同步揭晓</div>
            <div style="font-size:13px;color:var(--ink-2);margin-top:4px;">计分规则：导师专业评分 50% ＋ 现场心动投票归一化 50%</div>
          </div>
          <div class="stu-status-pill gold">已交卷 ${subCount}/14 · 已投票 ${voterCount} 人</div>
        </div>`;
    } else {
      const artKeys = { 1: 'rank1', 2: 'rank2', 3: 'rank3' };
      const podiumHtml = [1, 2, 3]
        .map((rk) => {
          const award = D.awards.top3[rk - 1];
          const entry = standings[rk - 1];
          const open = Boolean(rev[rk] || r.revealAllRanks);
          return `
          <div class="spm-item ${open && rk === 1 ? 'rank-1' : ''}">
            <div class="spm-rank">${escapeHtml(award.rank)}</div>
            ${ART.prizes[artKeys[rk]]}
            <div class="spm-name">${open && entry ? `${entry.student.id} · ${escapeHtml(entry.student.name)}` : '悬念待揭晓'}</div>
            <div class="spm-prize">${escapeHtml(award.prize)}</div>
            ${open && entry ? `<div style="font:700 14px var(--font-mono);margin-top:4px;">总分 ${entry.total}</div>` : ''}
          </div>`;
        })
        .join('');

      const fullBoardHtml = (rev[1] || r.revealAllRanks)
        ? `
          <div class="stu-sec-head" style="margin-top:16px;">
            <h2>全班最终总排名</h2>
            <span>导师 50% + 现场心动票 50%</span>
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
                    ${escapeHtml((sub && sub.workTitle) || row.student.industry)}
                    ${url ? ` · <a href="${escapeHtml(url)}" target="_blank" rel="noopener" style="color:var(--gold);">试玩 ↗</a>` : ''}
                  </div>
                </div>
                <div class="srr-score">${row.total.toFixed(1)}<small>${row.votes} 票 · 导师 ${row.judge}</small></div>
              </div>`;
            }).join('')}
          </div>`
        : '';

      lbBox.innerHTML = `<div class="stu-podium-mini">${podiumHtml}</div>${fullBoardHtml}`;
    }

    // 2. 心动投票状态栏
    $('#stu-vote-quota').textContent = `我的心动票：已投 ${myVotes.length} / ${maxV} 票`;
    $('#stu-vote-status').textContent = voteOpen
      ? (myVotes.length >= maxV ? '你已投满全部心动票（锁票前点击已投按钮可取消重选）' : `还可再投 ${maxV - myVotes.length} 票 · 本人作品不可自投`)
      : beforePitch ? '老师进入路演后开放投票。' : '投票已锁定封存，感谢参与评审！';
    const openPill = $('#stu-vote-open-pill');
    openPill.className = `stu-status-pill ${voteOpen ? 'ok' : ''}`;
    openPill.textContent = voteOpen ? '投票通道开启' : beforePitch ? '等待路演' : '已锁票';

    // 3. 14 位同学作品试玩与投票卡（按路演登台顺序排列）
    const order = r.pitchOrder && r.pitchOrder.length === D.students.length
      ? r.pitchOrder
      : D.students.map((s) => s.id);
    const curPitchId = r.activeTab === 'pitch' && !window.EventFlow.finished(r) ? order[r.pitchIndex || 0] : null;

    $('#stu-works-grid').innerHTML = order
      .map((sid, idx) => {
        const s = getStudent(sid);
        const sub = snap.submissions[sid];
        const assign = snap.draws[sid];
        const effUrl = SYNC.getEffectiveWorkUrl(sid);
        const isMe = sid === myId;
        const isVoted = myVotes.includes(sid);
        const isPitching = sid === curPitchId;
        const fmt = assign ? getFormat(assign.formatId) : null;
        const card = assign ? getCard(assign.problemOwnerId) : null;

        const titleText = (sub && sub.workTitle)
          ? sub.workTitle
          : (card ? card.problemTitle : s.industry);
        const metaText = (sub && sub.workNote)
          ? sub.workNote
          : (fmt ? `${fmt.tag} · ${card ? '甲方：' + card.ownerName : s.industry}` : s.industry);

        return `
        <article class="work-vote-card ${isPitching ? 'pitching' : ''} ${isVoted ? 'voted' : ''}">
          <div class="wvc-head">
            <div class="wvc-who"><span style="font:700 13px var(--font-mono);color:var(--gold);margin-right:6px;">#${String(idx + 1).padStart(2, '0')}</span>${escapeHtml(s.name)}</div>
            <span class="wvc-tag ${isPitching ? 'live' : ''}">${isPitching ? '🎤 正在路演' : (fmt ? escapeHtml(fmt.short) : 'NO.' + s.id)}</span>
          </div>
          <div class="wvc-title">${escapeHtml(titleText)}</div>
          <div class="wvc-meta">${escapeHtml(metaText)}</div>
          <div class="wvc-actions">
            ${effUrl
              ? `<a class="btn btn-sm" href="${escapeHtml(effUrl)}" target="_blank" rel="noopener">试玩作品 ↗</a>`
              : `<button type="button" class="btn btn-sm" disabled style="opacity:.45;">待交卷</button>`}
            ${isMe
              ? `<button type="button" class="btn btn-sm" disabled style="opacity:.5;">本人作品</button>`
              : `<button type="button" class="btn btn-sm btn-vote ${isVoted ? 'voted' : ''}" data-vote-sid="${s.id}" ${voteOpen ? '' : 'disabled'}>
                  ${isVoted ? '✓ 已投心动票' : '♥ 投 TA 一票'}
                </button>`}
          </div>
        </article>`;
      })
      .join('');

    $$('[data-vote-sid]').forEach((btn) => {
      btn.addEventListener('click', () => handleVoteClick(btn.dataset.voteSid));
    });
  }

  function renderWorkspace() {
    if (!myId) return;
    renderHeaderAndBanners();
    renderDrawTab();
    renderSubmitStatusOnly();
    renderVoteAndRankTab();
  }

  // ==================== 启动绑定 ====================
  function boot() {
    window.EventFlow.init();
    $('#stu-demos').onclick = () => window.StudioDemos.gallery();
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

    $('#btn-close-stm').addEventListener('click', () => $('#stu-text-modal').classList.remove('open'));
    $('#btn-copy-stm').addEventListener('click', () => copyText(activeModalText, '已复制到剪贴板！'));

    initSubmitFormEvents();

    const saved = SYNC.getStudentSession();
    if (saved && saved.studentId) {
      pickedLoginId = saved.studentId;
      enterWorkspace(saved.studentId);
    } else {
      showAuthScreen();
    }

    setInterval(() => {
      if (myId) renderHeaderAndBanners();
    }, 1000);

    SYNC.subscribe(snap => {
      const live = syncedOnce;
      if (snap.connected) syncedOnce = true;
      if (!myId) { renderLoginView(); return; }
      const pick = snap.draws[myId];
      const key = pick ? `${pick.firstAt}/${pick.redraws}` : '';
      const old = seen.get(myId);
      seen.set(myId, key);
      if (handReel && old !== key && key !== handReel.expected) {
        handReel.cancel();
        handReel = null;
      }
      if (key && old !== key && live && !handReel) {
        if (activeTab === 'draw') rollHand(null, pick);
        else showToast('新签已送达，点「我的签」查看');
      }
      renderWorkspace();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
