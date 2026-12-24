// 九炼成钢 Day 09 · 平安夜黑客松 · 专门的老师/评委打分端逻辑引擎
(function () {
  'use strict';

  const D = window.HACKATHON_DATA;
  const ART = window.HACKATHON_ART;
  const SYNC = window.HackathonSync;
  const Flow = window.EventFlow;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const dimensions = D.scoring.dimensions;
  const presetJudges = D.judges || [];

  let pickedJudgeId = presetJudges[0] ? presetJudges[0].id : '__custom__';
  let activeTab = 'score'; // 'score' | 'board'
  let rosterFilter = 'pitch'; // 'pitch' | 'unscored' | 'id'
  let currentStudentId = '01';
  let draftScores = Array(dimensions.length).fill(null);
  let draftComment = '';
  let isDirty = false;
  let isSaving = false;
  let lastFollowedSpeaker = null;
  let activeHandoffZip = null;

  let toastTimer = null;
  function showToast(msg) {
    const el = $('#toast');
    if (!el) return;
    const holder = $('dialog[open]') || document.body;
    if (el.parentNode !== holder) holder.append(el);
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
      gain.gain.setValueAtTime(gainVal || 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (_) {}
  }

  function getStudent(sid) {
    return D.students.find((s) => s.id === sid) || D.students[0];
  }

  function getContestantCount() {
    return D.students.filter((s) => s.id !== '00').length;
  }

  function getPitchOrderedStudents() {
    const snap = SYNC.getSnapshot();
    const order = Array.isArray(snap.room.pitchOrder) && snap.room.pitchOrder.length
      ? snap.room.pitchOrder
      : D.students.map((s) => s.id);
    // Keep contestants 01..16 in pitch order, and keep 00 demo student at the end for practice testing
    const contestants = order.filter((id) => id !== '00' && D.students.some((s) => s.id === id));
    const missing = D.students.map((s) => s.id).filter((id) => id !== '00' && !contestants.includes(id));
    const hasDemo = D.students.some((s) => s.id === '00');
    return contestants.concat(missing, hasDemo ? ['00'] : []);
  }

  function getMySavedSheet(studentId) {
    const me = SYNC.getJudgeSession();
    if (!me) return null;
    const report = SYNC.scoreReport();
    const judgeObj = report.judges.find((j) => j.id === me.judgeId);
    if (!judgeObj || !judgeObj.sheets) return null;
    return judgeObj.sheets[studentId] || null;
  }

  function getStudentRow(studentId) {
    const report = SYNC.scoreReport();
    if (studentId === '00') return report.demoRow;
    return report.rows.find((r) => r.student.id === studentId) || null;
  }

  // ==================== 视图 1：评委登录页 ====================
  function renderAuthView() {
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    const report = SYNC.scoreReport();
    const contestantTotal = getContestantCount();

    const pill = $('#judge-auth-sync-pill');
    pill.classList.toggle('online', creds.isConfigured && snap.connected);
    pill.classList.toggle('err', creds.isConfigured && !snap.connected);
    $('#judge-auth-sync-text').textContent = creds.isConfigured
      ? (snap.connected ? '云端课堂实时联机' : (snap.cloudError || '正在连接云端课堂…'))
      : '本地多标签页演示模式';

    const customJudges = report.judges.filter((j) => !presetJudges.some((p) => p.id === j.id) && j.scoredCount > 0);
    const cards = presetJudges.map((p) => {
      const stat = report.judges.find((j) => j.id === p.id);
      const count = stat ? stat.contestantScoredCount : 0;
      return { id: p.id, name: p.name, role: p.role, count };
    }).concat(
      customJudges.map((c) => ({ id: c.id, name: c.name, role: c.role, count: c.contestantScoredCount })),
      [{ id: '__custom__', name: '+ 其他评委', role: '自定义署名', count: -1 }]
    );

    $('#judge-pick-grid').innerHTML = cards.map((c) => {
      const sel = pickedJudgeId === c.id;
      const hasScore = c.count > 0;
      const statLabel = c.count < 0
        ? '特邀 / 新增评委'
        : (hasScore ? `已评 ${c.count} / ${contestantTotal} 人` : '待开始打分');
      return `
        <button type="button" role="radio" aria-checked="${sel}" class="jdg-pick-btn ${sel ? 'selected' : ''} ${hasScore ? 'active-judge' : ''}" data-jpick="${escapeHtml(c.id)}" data-jname="${escapeHtml(c.name)}" data-jrole="${escapeHtml(c.role)}">
          <div class="jp-top"><span>${escapeHtml(c.role)}</span><span>${hasScore ? '已参与 ✓' : ''}</span></div>
          <div class="jp-name">${escapeHtml(c.name)}</div>
          <div class="jp-stat">${escapeHtml(statLabel)}</div>
        </button>`;
    }).join('');

    $('#judge-custom-box').hidden = pickedJudgeId !== '__custom__';

    $$('[data-jpick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pickedJudgeId = btn.dataset.jpick;
        renderAuthView();
        if (pickedJudgeId === '__custom__') {
          $('#judge-custom-name').focus();
        }
      });
    });
  }

  // ==================== 草稿与选人控制 ====================
  function loadStudentIntoForm(studentId) {
    currentStudentId = studentId;
    const saved = getMySavedSheet(studentId);
    if (saved && Array.isArray(saved.scores) && saved.scores.length === dimensions.length) {
      draftScores = saved.scores.slice();
      draftComment = saved.comment || '';
    } else {
      draftScores = Array(dimensions.length).fill(null);
      draftComment = '';
    }
    isDirty = false;
    $('#inp-judge-comment').value = draftComment;
    $$('.jdg-dim-row').forEach((row) => row.classList.remove('missing-highlight'));
    renderWorkspace();
  }

  function selectStudent(studentId, opts) {
    const force = Boolean(opts && opts.force);
    if (studentId === currentStudentId && !force) return true;
    if (isDirty && !force) {
      const curStu = getStudent(currentStudentId);
      if (!confirm(`您对「${curStu.name}」的打分修改尚未保存，确定放弃修改并切换学员吗？`)) {
        return false;
      }
    }
    loadStudentIntoForm(studentId);
    if ($('#judge-roster-sheet').open) $('#judge-roster-sheet').close();
    return true;
  }

  function getFilteredRosterIds() {
    const baseIds = rosterFilter === 'id'
      ? D.students.filter((s) => s.id !== '00').map((s) => s.id).concat(['00'])
      : getPitchOrderedStudents();
    if (rosterFilter !== 'unscored') return baseIds;
    const unscored = baseIds.filter((sid) => sid !== '00' && !getMySavedSheet(sid));
    return unscored.length ? unscored : baseIds;
  }

  function stepStudent(delta) {
    const ordered = getPitchOrderedStudents().filter((id) => id !== '00');
    const idx = ordered.indexOf(currentStudentId);
    const nextIdx = idx < 0 ? 0 : (idx + delta + ordered.length) % ordered.length;
    selectStudent(ordered[nextIdx]);
  }

  // ==================== 顶栏、路演跟随条与名单渲染 ====================
  function renderClock() {
    const snap = SYNC.getSnapshot();
    const creds = SYNC.getCredentials();
    const r = snap.room;
    const dot = $('#judge-sync-dot');
    dot.classList.remove('online', 'err');
    if (creds.isConfigured) dot.classList.add(snap.connected ? 'online' : 'err');

    const timed = r.activeTab === 'pitch' && !Flow.finished(r);
    const seconds = timed ? Flow.clock(r).seconds : null;
    const statusText = !snap.connected
      ? '重连中'
      : (seconds !== null ? `路演 ${Flow.mmss(seconds)}` : (creds.isConfigured ? '云端联机' : '本地联机'));
    const txtEl = $('#judge-clock-text');
    if (txtEl.textContent !== statusText) txtEl.textContent = statusText;
    $('#judge-clock-chip').classList.toggle('urgent', Boolean(snap.connected && timed && seconds <= 30 && seconds > 0));
  }

  function getCurrentSpeakerId() {
    const r = SYNC.getSnapshot().room;
    if (r.activeTab !== 'pitch' || Flow.finished(r)) return null;
    const order = Array.isArray(r.pitchOrder) && r.pitchOrder.length ? r.pitchOrder : D.students.map((s) => s.id);
    return order[Math.min(order.length - 1, Math.max(0, r.pitchIndex || 0))] || null;
  }

  function maybeAutoFollowSpeaker() {
    const speakerId = getCurrentSpeakerId();
    if (!speakerId || speakerId === lastFollowedSpeaker) return;
    lastFollowedSpeaker = speakerId;
    const autoFollow = $('#chk-auto-follow') && $('#chk-auto-follow').checked;
    if (!autoFollow || speakerId === currentStudentId) return;
    if (!isDirty) {
      loadStudentIntoForm(speakerId);
      const stu = getStudent(speakerId);
      showToast(`已跟随大屏切到台上选手：NO.${stu.id} ${stu.name}`);
    } else {
      const stu = getStudent(speakerId);
      showToast(`台上已切到 ${stu.name}，请先保存当前草稿后再切换`);
    }
  }

  function renderHeaderAndLiveBar() {
    const me = SYNC.getJudgeSession();
    if (!me) return;
    const snap = SYNC.getSnapshot();
    const report = SYNC.scoreReport();
    const contestantTotal = getContestantCount();
    const myJudgeStat = report.judges.find((j) => j.id === me.judgeId);
    const myCount = myJudgeStat ? myJudgeStat.contestantScoredCount : 0;

    $('#judge-me-name').textContent = `${me.judgeName} · ${me.judgeRole}`;
    $('#judge-me-sub').textContent = `我已评 ${myCount} / ${contestantTotal} 位参赛学员`;
    $('#badge-my-progress').textContent = `${myCount}/${contestantTotal}`;
    $('#badge-all-progress').textContent = `${report.ranked.length}/${contestantTotal} 出分`;

    renderClock();

    const speakerId = getCurrentSpeakerId();
    const liveBar = $('#judge-live-bar');
    if (speakerId) {
      const speaker = getStudent(speakerId);
      const sub = snap.submissions[speakerId];
      const orderIdx = (snap.room.pitchOrder || []).indexOf(speakerId);
      liveBar.hidden = false;
      $('#jlb-tag').textContent = `🎤 正在台上路演 · ${orderIdx >= 0 ? '#' + String(orderIdx + 1).padStart(2, '0') + ' · ' : ''}NO.${speaker.id}`;
      $('#jlb-title').textContent = `${speaker.name}${sub && sub.workTitle ? ' · 《' + sub.workTitle + '》' : ''}`;
      const onSpeaker = currentStudentId === speakerId;
      $('#btn-jump-speaker').hidden = onSpeaker;
      $('#pill-on-speaker').hidden = !onSpeaker;
    } else {
      liveBar.hidden = true;
    }
  }

  function buildRosterHtml() {
    const snap = SYNC.getSnapshot();
    const pitchIds = getPitchOrderedStudents();
    const speakerId = getCurrentSpeakerId();
    const listIds = getFilteredRosterIds();

    return listIds.map((sid) => {
      const stu = getStudent(sid);
      const sub = snap.submissions[sid];
      const row = getStudentRow(sid);
      const mySheet = getMySavedSheet(sid);
      const myTotal = mySheet ? mySheet.scores.reduce((a, b) => a + b, 0) : null;
      const pIdx = pitchIds.indexOf(sid);
      const orderTag = sid === '00' ? '演示' : `#${String(pIdx + 1).padStart(2, '0')}`;
      const isPitching = sid === speakerId;
      const isActive = sid === currentStudentId;
      const subHint = sub && sub.workTitle
        ? sub.workTitle
        : (sub && sub.submitted ? '已交作品' : (sid === '00' ? '课堂操作演示（不计排名）' : stu.industry));
      const avgText = row && row.judgeCount > 0
        ? `均 ${row.displayTotal} (${row.judgeCount}评)`
        : (sub && sub.submitted ? '已交卷' : '待交卷');

      return `
        <button type="button" class="jdg-stu-item ${isActive ? 'active' : ''} ${isPitching ? 'pitching' : ''}" data-select-sid="${sid}">
          <div style="min-width:0;">
            <div class="jsi-name">${isPitching ? '🎤 ' : ''}${orderTag} · ${escapeHtml(stu.name)}</div>
            <div class="jsi-sub">${escapeHtml(subHint)}</div>
          </div>
          <div class="jsi-right">
            <div class="jsi-mine ${myTotal !== null ? 'done' : ''}">${myTotal !== null ? `我 ${myTotal}分 ✓` : '待我评'}</div>
            <div class="jsi-avg">${escapeHtml(avgText)}</div>
          </div>
        </button>`;
    }).join('');
  }

  function renderRosters() {
    const html = buildRosterHtml();
    $('#judge-roster-list').innerHTML = html;
    $('#judge-roster-sheet-list').innerHTML = html;
    $$('[data-select-sid]').forEach((btn) => {
      btn.addEventListener('click', () => selectStudent(btn.dataset.selectSid));
    });
    $$('[data-jfilter]').forEach((b) => {
      b.classList.toggle('active', b.dataset.jfilter === rosterFilter);
    });
  }

  // ==================== 右侧当前学员卡片与十维按键矩阵 ====================
  function initDimensionRowsOnce() {
    $('#judge-dim-list').innerHTML = dimensions.map(([name, desc], idx) => `
      <div class="jdg-dim-row" data-dim-row="${idx}">
        <div class="jdr-top">
          <div class="jdr-title">
            <span class="jdr-idx">${String(idx + 1).padStart(2, '0')}</span>
            <span class="jdr-name">${escapeHtml(name)}</span>
            <span class="jdr-desc">${escapeHtml(desc)}</span>
          </div>
          <span class="jdr-val" id="dim-val-${idx}">待选</span>
        </div>
        <div class="jdr-keys" role="radiogroup" aria-label="${escapeHtml(name)}（0 到 10 分）">
          ${Array.from({ length: 11 }, (_, score) => `
            <button type="button" role="radio" aria-checked="false" class="jdg-key" data-dim="${idx}" data-score="${score}">${score}</button>
          `).join('')}
        </div>
      </div>
    `).join('');

    $('#judge-dim-list').addEventListener('click', (e) => {
      const key = e.target.closest('.jdg-key');
      if (!key) return;
      const dim = Number(key.dataset.dim);
      const score = Number(key.dataset.score);
      draftScores[dim] = score;
      isDirty = true;
      const rowEl = $(`[data-dim-row="${dim}"]`);
      if (rowEl) rowEl.classList.remove('missing-highlight');
      playBeep(560 + score * 32, 0.05, 'sine', 0.05);
      renderDimensionValuesAndDock();
    });
  }

  function renderDimensionValuesAndDock() {
    let selectedCount = 0;
    let sum = 0;
    for (let i = 0; i < dimensions.length; i++) {
      const val = draftScores[i];
      const has = Number.isInteger(val) && val >= 0 && val <= 10;
      if (has) {
        selectedCount++;
        sum += val;
      }
      const valEl = $(`#dim-val-${i}`);
      if (valEl) {
        valEl.textContent = has ? `${val} 分` : '待选';
        valEl.classList.toggle('set', has);
      }
      const rowEl = $(`[data-dim-row="${i}"]`);
      if (rowEl) rowEl.classList.toggle('scored', has);
      $$(`.jdg-key[data-dim="${i}"]`).forEach((btn) => {
        const on = has && Number(btn.dataset.score) === val;
        btn.classList.toggle('selected', on);
        btn.setAttribute('aria-checked', String(on));
      });
    }

    const saved = getMySavedSheet(currentStudentId);
    $('#dock-total-num').textContent = String(sum);
    $('#dock-dim-count').textContent = selectedCount === dimensions.length
      ? '已选满 10 / 10 项'
      : `已选 ${selectedCount} / 10 项（还差 ${dimensions.length - selectedCount} 项）`;

    const stateEl = $('#dock-save-state');
    if (isSaving) {
      stateEl.className = 'jdt-state dirty';
      stateEl.textContent = '正在同步…';
    } else if (isDirty) {
      stateEl.className = 'jdt-state dirty';
      stateEl.textContent = '待保存修改 ●';
    } else if (saved) {
      stateEl.className = 'jdt-state saved';
      stateEl.textContent = '已同步云端 ✓';
    } else {
      stateEl.className = 'jdt-state';
      stateEl.textContent = '尚未提交';
    }

    $('#btn-revoke-score').hidden = !saved;
    $('#btn-save-score').disabled = isSaving;
    $('#btn-save-next').disabled = isSaving;
    $('#btn-save-score').textContent = isSaving
      ? '同步中…'
      : (saved && !isDirty ? '已保存 ✓（可更新）' : (saved ? '更新评分' : '保存评分'));
  }

  function renderStudentCard() {
    const snap = SYNC.getSnapshot();
    const me = SYNC.getJudgeSession();
    const stu = getStudent(currentStudentId);
    const sub = snap.submissions[currentStudentId];
    const row = getStudentRow(currentStudentId);
    const mySheet = getMySavedSheet(currentStudentId);
    const pitchIds = getPitchOrderedStudents();
    const pIdx = pitchIds.indexOf(currentStudentId);
    const contestantTotal = getContestantCount();
    const report = SYNC.scoreReport();
    const myStat = me ? report.judges.find((j) => j.id === me.judgeId) : null;
    const myCount = myStat ? myStat.contestantScoredCount : 0;

    $('#mobile-cur-label').textContent = `NO.${stu.id} · ${stu.name}`;
    $('#mobile-cur-progress').textContent = `点击切换学员（我已评 ${myCount}/${contestantTotal}）▾`;

    $('#jsc-order-pill').textContent = currentStudentId === '00'
      ? 'NO.00 演示位'
      : `出场 #${String(pIdx + 1).padStart(2, '0')}`;
    const isSubmitted = Boolean(sub && sub.submitted);
    const subPill = $('#jsc-sub-pill');
    subPill.textContent = isSubmitted ? '已交作品 ✓' : '暂未线上交卷';
    subPill.className = `jdg-pill ${isSubmitted ? 'ok' : ''}`;
    $('#jsc-demo-pill').hidden = currentStudentId !== '00';

    $('#jsc-name').textContent = `NO.${stu.id} · ${stu.name}`;
    $('#jsc-industry').textContent = stu.industry || '';

    if (row && row.judgeCount > 0) {
      $('#jsc-avg-score').textContent = `${row.displayTotal} 分`;
      $('#jsc-avg-meta').textContent = `${row.judgeCount} 位评委均分`;
    } else {
      $('#jsc-avg-score').textContent = '—';
      $('#jsc-avg-meta').textContent = '等待首位评委打分';
    }

    $('#jsc-work-title').textContent = (sub && sub.workTitle)
      ? sub.workTitle
      : (isSubmitted ? '已提交参赛作品' : '暂未提交线上链接（可按现场路演直接打分）');
    $('#jsc-work-note').textContent = (sub && sub.workNote) ? `作品说明：${sub.workNote}` : '';

    const effUrl = SYNC.getEffectiveWorkUrl(currentStudentId);
    const playBtn = $('#btn-play-work');
    if (effUrl) {
      playBtn.hidden = false;
      playBtn.href = effUrl;
    } else {
      playBtn.hidden = true;
    }
    $('#btn-judge-handoff').hidden = !(sub && sub.hasHandoff);

    const breakdown = (row && row.judgeBreakdown) || [];
    $('#jsc-peer-strip').innerHTML = breakdown.map((b) => {
      const isMe = me && b.judgeId === me.judgeId;
      return `<span class="peer-chip ${isMe ? 'me' : ''}">${escapeHtml(b.judgeName)}${isMe ? '（我）' : ''}<b>${b.total} 分</b></span>`;
    }).join('');

    const updatedAfterScore = Boolean(
      mySheet &&
      mySheet.updatedAt &&
      sub &&
      sub.updatedAt &&
      Date.parse(sub.updatedAt) > Date.parse(mySheet.updatedAt) + 1000
    );
    $('#jsc-update-notice').hidden = !updatedAfterScore;
  }

  // ==================== Tab 2：实时总榜与评委团进度 ====================
  function renderLeaderboardTab() {
    const snap = SYNC.getSnapshot();
    const me = SYNC.getJudgeSession();
    const report = SYNC.scoreReport();
    const contestantTotal = getContestantCount();
    const revealed = Flow.revealed(snap.room);

    const revPill = $('#board-reveal-pill');
    revPill.textContent = revealed ? '🎉 大屏已向学员公布排名' : '🔒 大屏尚未向学员揭晓';
    revPill.className = `jdg-pill ${revealed ? 'ok' : 'gold'}`;

    const shownJudges = report.judges.filter(
      (j) => presetJudges.some((p) => p.id === j.id) || j.scoredCount > 0 || (me && j.id === me.judgeId)
    );
    $('#judge-team-grid').innerHTML = shownJudges.map((j) => {
      const isMe = me && j.id === me.judgeId;
      const pct = Math.min(100, Math.round((j.contestantScoredCount / Math.max(1, contestantTotal)) * 100));
      return `
        <div class="jdg-member-card ${isMe ? 'me' : ''}">
          <div class="jmc-top">
            <span class="jmc-name">${escapeHtml(j.name)}${isMe ? '（我）' : ''}</span>
            <span class="jmc-role">${escapeHtml(j.role)}</span>
          </div>
          <div class="jmc-bar"><i style="width:${pct}%"></i></div>
          <div class="jmc-foot">
            <span>已评 ${j.contestantScoredCount} / ${contestantTotal} 人</span>
            <span>${pct}%</span>
          </div>
        </div>`;
    }).join('');

    $('#judge-board-list').innerHTML = report.rows.map((row) => {
      const s = row.student;
      const sub = row.sub;
      const myEntry = me ? row.judgeBreakdown.find((b) => b.judgeId === me.judgeId) : null;
      const effUrl = SYNC.getEffectiveWorkUrl(s.id);
      const title = (sub && sub.workTitle) || (row.submitted ? '未命名作品' : s.industry);
      return `
        <div class="jdg-board-row ${row.rank === 1 ? 'top-1' : ''}">
          <div class="jbr-rank ${row.rank ? '' : 'muted'}">${row.rank ? '#' + row.rank : '—'}</div>
          <div class="jbr-main">
            <div class="jbr-who">
              <span>NO.${s.id} · ${escapeHtml(s.name)}</span>
              ${myEntry ? `<span class="jdg-pill ok">我评 ${myEntry.total} 分</span>` : `<span class="jdg-pill">我未评</span>`}
            </div>
            <div class="jbr-work">
              ${escapeHtml(title)}
              ${effUrl ? ` · <a href="${escapeHtml(effUrl)}" target="_blank" rel="noopener" style="color:var(--gold);">试玩 ↗</a>` : ''}
            </div>
            ${row.judgeBreakdown.length ? `
              <div class="jbr-judges">
                ${row.judgeBreakdown.map((b) => `<span class="peer-chip ${me && b.judgeId === me.judgeId ? 'me' : ''}">${escapeHtml(b.judgeName)}<b>${b.total}</b></span>`).join('')}
              </div>` : ''}
          </div>
          <div class="jbr-score">
            <strong>${row.judgeCount ? row.displayTotal : '—'}</strong>
            <small>${row.judgeCount ? `${row.judgeCount} 位评委均分` : escapeHtml(row.status)}</small>
          </div>
          <div class="jbr-act">
            <button type="button" class="btn btn-sm" data-jump-score="${s.id}">${myEntry ? '修改评分' : '去打分'}</button>
          </div>
        </div>`;
    }).join('');

    $$('[data-jump-score]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (selectStudent(btn.dataset.jumpScore)) {
          switchJudgeTab('score');
        }
      });
    });
  }

  function switchJudgeTab(tab) {
    activeTab = tab;
    $$('.jdg-tab').forEach((b) => {
      const on = b.dataset.jtab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $$('.jdg-panel').forEach((p) => p.classList.toggle('active', p.id === `jpanel-${tab}`));
    if (tab === 'board') renderLeaderboardTab();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderWorkspace() {
    if (!SYNC.getJudgeSession()) return;
    renderHeaderAndLiveBar();
    renderRosters();
    renderStudentCard();
    renderDimensionValuesAndDock();
    if (activeTab === 'board') renderLeaderboardTab();
  }

  // ==================== 保存与撤回动作 ====================
  async function handleSaveScore(advanceNext) {
    if (isSaving) return;
    const missingIdx = draftScores.findIndex((v) => !Number.isInteger(v) || v < 0 || v > 10);
    if (missingIdx >= 0) {
      const rowEl = $(`[data-dim-row="${missingIdx}"]`);
      if (rowEl) {
        rowEl.classList.add('missing-highlight');
        rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      showToast(`请先为第 ${String(missingIdx + 1).padStart(2, '0')} 项「${dimensions[missingIdx][0]}」打分`);
      return;
    }

    isSaving = true;
    renderDimensionValuesAndDock();
    const sid = currentStudentId;
    const stu = getStudent(sid);
    try {
      await SYNC.saveJudgeScore(sid, {
        scores: draftScores.slice(),
        comment: $('#inp-judge-comment').value.trim()
      });
      isDirty = false;
      playBeep(880, 0.09, 'sine', 0.1);
      setTimeout(() => playBeep(1174, 0.14, 'sine', 0.1), 90);
      const sum = draftScores.reduce((a, b) => a + b, 0);

      if (advanceNext) {
        const ordered = getPitchOrderedStudents().filter((id) => id !== '00');
        const idx = ordered.indexOf(sid);
        const nextSid = ordered[(idx + 1) % ordered.length];
        isSaving = false;
        loadStudentIntoForm(nextSid);
        showToast(`已保存 ${stu.name}（${sum} 分），已切到 ${getStudent(nextSid).name}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      showToast(`✓ 已同步 ${stu.name} 的评分（${sum} 分）`);
    } catch (err) {
      showToast(err.message || '保存失败，请检查网络后重试');
    } finally {
      isSaving = false;
      renderWorkspace();
    }
  }

  async function handleRevokeScore() {
    if (isSaving) return;
    const stu = getStudent(currentStudentId);
    if (!getMySavedSheet(currentStudentId)) return;
    if (!confirm(`确定撤回您对「${stu.name}」的评分记录吗？`)) return;
    isSaving = true;
    renderDimensionValuesAndDock();
    try {
      await SYNC.clearJudgeScore(currentStudentId);
      draftScores = Array(dimensions.length).fill(null);
      draftComment = '';
      $('#inp-judge-comment').value = '';
      isDirty = false;
      showToast(`已撤回对 ${stu.name} 的评分`);
    } catch (err) {
      showToast(err.message || '撤回失败，请检查网络后重试');
    } finally {
      isSaving = false;
      renderWorkspace();
    }
  }

  // ==================== 界面切换与事件绑定 ====================
  function enterJudgeWorkspace() {
    $('#judge-auth-view').hidden = true;
    $('#judge-app-view').hidden = false;
    const speakerId = getCurrentSpeakerId();
    const initialSid = speakerId || getPitchOrderedStudents()[0] || '01';
    lastFollowedSpeaker = speakerId;
    loadStudentIntoForm(initialSid);
  }

  function showJudgeAuth() {
    $('#judge-app-view').hidden = true;
    $('#judge-auth-view').hidden = false;
    isDirty = false;
    renderAuthView();
  }

  async function boot() {
    $$('[data-jicon]').forEach((el) => { el.innerHTML = ART.icon(el.dataset.jicon); });
    initDimensionRowsOnce();

    $('#judge-login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('#btn-judge-login');
      const errEl = $('#judge-login-error');
      if (btn.disabled) return;
      errEl.textContent = '';

      let judgeId = pickedJudgeId;
      let judgeName = '';
      let judgeRole = '';
      if (pickedJudgeId === '__custom__') {
        judgeName = $('#judge-custom-name').value.trim();
        if (!judgeName) {
          errEl.textContent = '请先填写自定义评委署名';
          $('#judge-custom-name').focus();
          return;
        }
        judgeId = '';
        judgeRole = '特邀评委';
      } else {
        const pickedBtn = $(`[data-jpick="${CSS.escape(pickedJudgeId)}"]`);
        judgeName = (pickedBtn && pickedBtn.dataset.jname) || '';
        judgeRole = (pickedBtn && pickedBtn.dataset.jrole) || '评委';
      }

      btn.disabled = true;
      btn.textContent = '验证中…';
      try {
        const sess = await SYNC.loginJudge({
          judgeId,
          judgeName,
          judgeRole,
          passcode: $('#judge-pass-input').value
        });
        if (!sess) {
          errEl.textContent = '老师控场口令不正确，请重试';
          $('#judge-pass-input').select();
          return;
        }
        $('#judge-pass-input').value = '';
        playBeep(880, 0.09, 'sine', 0.1);
        enterJudgeWorkspace();
      } catch (err) {
        errEl.textContent = err.message || '暂时无法验证口令，请检查网络';
      } finally {
        btn.disabled = false;
        btn.textContent = '进入打分台';
      }
    });

    $('#btn-judge-logout').addEventListener('click', () => {
      if (isDirty && !confirm('当前有未保存的打分草稿，确定退出并切换评委吗？')) return;
      SYNC.logoutJudge();
      showJudgeAuth();
    });

    $$('.jdg-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchJudgeTab(btn.dataset.jtab));
    });

    $$('[data-jfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        rosterFilter = btn.dataset.jfilter;
        renderRosters();
      });
    });

    $('#btn-jump-speaker').addEventListener('click', () => {
      const speakerId = getCurrentSpeakerId();
      if (speakerId) selectStudent(speakerId);
    });

    $('#btn-prev-stu').addEventListener('click', () => stepStudent(-1));
    $('#btn-next-stu').addEventListener('click', () => stepStudent(1));
    $('#btn-open-roster-sheet').addEventListener('click', () => {
      renderRosters();
      $('#judge-roster-sheet').showModal();
    });
    $('#btn-close-roster-sheet').addEventListener('click', () => $('#judge-roster-sheet').close());
    $('#judge-roster-sheet').addEventListener('click', (e) => {
      if (e.target === $('#judge-roster-sheet')) $('#judge-roster-sheet').close();
    });

    $$('.jdg-preset-btn[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.preset);
        draftScores = Array(dimensions.length).fill(val);
        isDirty = true;
        $$('.jdg-dim-row').forEach((r) => r.classList.remove('missing-highlight'));
        renderDimensionValuesAndDock();
        showToast(`已填入基准分（每项 ${val} 分，总计 ${val * 10} 分），请按实际表现微调`);
      });
    });

    $('#btn-clear-draft').addEventListener('click', () => {
      draftScores = Array(dimensions.length).fill(null);
      isDirty = true;
      renderDimensionValuesAndDock();
    });

    $('#inp-judge-comment').addEventListener('input', (e) => {
      draftComment = e.target.value;
      isDirty = true;
      renderDimensionValuesAndDock();
    });

    $('#btn-save-score').addEventListener('click', () => handleSaveScore(false));
    $('#btn-save-next').addEventListener('click', () => handleSaveScore(true));
    $('#btn-revoke-score').addEventListener('click', handleRevokeScore);

    $('#btn-judge-handoff').addEventListener('click', async () => {
      const stu = getStudent(currentStudentId);
      const detail = await SYNC.fetchWorkDetail(currentStudentId);
      const parsed = SYNC.parseHandoff(detail.handoffMd || '');
      activeHandoffZip = parsed.isZip ? parsed : null;
      $('#jhd-kicker').textContent = `NO.${stu.id} ${stu.name} · 交接资料`;
      $('#jhd-title').textContent = detail.workTitle || '项目交接文档';
      $('#btn-dl-handoff-zip').hidden = !activeHandoffZip;
      if (parsed.isZip) {
        const entries = SYNC.listZipEntries(parsed.base64);
        const lines = [`📦 交接压缩包：${parsed.name}（${SYNC.formatBytes(parsed.size)}）`];
        if (entries.length) {
          lines.push('', `包含文件（${entries.length} 个）：`);
          entries.forEach((f) => lines.push(`• ${f}`));
        }
        if (parsed.note) lines.push('', '补充说明：', parsed.note);
        $('#jhd-body').textContent = lines.join('\n');
      } else {
        $('#jhd-body').textContent = parsed.text || '暂无交接文档内容';
      }
      $('#judge-handoff-dialog').showModal();
    });
    $('#btn-close-handoff').addEventListener('click', () => $('#judge-handoff-dialog').close());
    $('#judge-handoff-dialog').addEventListener('click', (e) => {
      if (e.target === $('#judge-handoff-dialog')) $('#judge-handoff-dialog').close();
    });
    $('#btn-dl-handoff-zip').addEventListener('click', () => {
      if (activeHandoffZip) SYNC.downloadHandoffZip(activeHandoffZip);
    });

    setInterval(() => {
      if (SYNC.getJudgeSession()) renderClock();
    }, 1000);

    SYNC.subscribe(() => {
      if (SYNC.getJudgeSession()) {
        maybeAutoFollowSpeaker();
        renderWorkspace();
      } else {
        renderAuthView();
      }
    });

    renderAuthView();
    const restored = await SYNC.restoreJudgeSession();
    if (restored) {
      enterJudgeWorkspace();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
