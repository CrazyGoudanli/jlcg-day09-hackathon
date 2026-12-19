// Both screens follow the teacher's published room. Browsing the plan is local.
(() => {
  'use strict';
  const D = window.HACKATHON_DATA;
  const sync = window.HackathonSync;
  const $ = s => document.querySelector(s);
  const stages = [
    ['overview','开场','14:00 – 14:05','示范三种玩法，邀请学员扫码入场。','选自己的名字登录，试一试三个例子。','协助未登录的同学进入学员端。'],
    ['draw','抽签','14:05 – 14:15','点击「全班开抽」，提醒大家确认最后一签。','看任务，找到出题人。每人最多重抽两次。','帮抽到同一位出题人的同学碰头。'],
    ['battle','定需求','14:15 – 14:35','提醒大家只留一个玩法。20 分钟后仍可调整需求。','找出题同学聊 5 分钟，确定一个核心玩法。','帮忙缩小范围，确认能在 100 分钟内完成。'],
    ['battle','做网页','14:35 – 15:35','剩 50 分钟时，提醒全班用手机试玩。','让 AI 做出可玩版本，先跑通再美化。','逐个检查能否打开、能否玩到结果页。'],
    ['battle','互测交卷','15:35 – 15:55','查看交卷进度，提醒未交同学。到点后确认锁卷。','请出题人试玩，修好问题，提交网页和交接文档。','核对未交名单，帮忙解决上传问题。'],
    ['break','茶歇检查','15:55 – 16:10','确认出场顺序，通知前两位同学准备。','休息 15 分钟，查看自己的出场顺序。','逐一打开作品链接，检查手机能否试玩。'],
    ['pitch','路演投票','16:10 – 17:20','每人 5 分钟，按顺序启动展示、点评、投票换场。','作者展示 3 分钟，出题人点评 1 分钟，全场投票换场 1 分钟。','提醒下一位候场，协助扫码和切换作品。'],
    ['awards','锁票颁奖','17:20 – 17:50','确认锁票和导师评分，从季军到冠军依次揭晓。','查看投票排名，按提示上台领奖。','准备奖品、证书，导出成绩单。'],
    ['finale','结业合影','17:50 – 18:00','启动 21 天陪跑，打开合影模式。','把作品发到群里，写下下一步计划。','组织合影，确认作品和交接文档已留存。']
  ];
  const tabs = [['overview','开场'],['draw','抽签'],['battle','创作'],['break','茶歇'],['pitch','路演'],['awards','颁奖'],['finale','结业']];
  const modes = {
    break: ['茶歇检查', 900], pitch: ['作品展示', 180], review: ['出题人点评', 60], vote: ['投票换场', 60]
  };
  const phase = sec => sec > 4800 ? 0 : sec > 1200 ? 1 : 2;
  const name = sid => D.students.find(s => s.id === sid)?.name || '导师';
  const current = r => r.activeTab === 'battle' ? 2 + phase(sync.getRemainingBattleSeconds())
    : Math.max(0, stages.findIndex(s => s[0] === r.activeTab));
  const mmss = sec => [Math.floor(sec / 60),sec % 60].map(n => String(n).padStart(2,'0')).join(':');
  // Store the shared deadline alongside the speaking order's completion flags.
  // Only changes of mode, pause or resume need a write. Older rooms have no clock.
  function clockPatch(room, mode, run = false, seconds = modes[mode][1]) {
    return { ...room.pitchDone, _clock: { mode, seconds, end: run ? Date.now() + seconds * 1000 : null } };
  }
  function clock(r) {
    const c = r.pitchDone?._clock;
    const isBreak = r.activeTab === 'break';
    const valid = c && Object.hasOwn(modes, c.mode) && (c.mode === 'break') === isBreak;
    const mode = valid ? c.mode : isBreak ? 'break' : 'pitch';
    const [label,max] = modes[mode];
    const end = valid && c.end;
    const seconds = end ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : valid ? c.seconds : max;
    return { mode,label,max,seconds,end,running: !!end && seconds > 0 };
  }
  const speaker = r => r.pitchOrder[r.pitchIndex];
  const finished = r => r.pitchIndex === r.pitchOrder.length - 1 && !!r.pitchDone?.[speaker(r)];
  const instructions = {
    overview:'回到开场', draw:'进入抽签', battle:'进入创作', break:'锁卷并开始茶歇',
    pitch:'进入路演并开放投票', awards:'锁票并进入颁奖', finale:'进入结业'
  };
  const consequences = {
    overview:'保留已有数据，暂停计时。', draw:'开放重抽，暂停投票。已有签保留到老师重新开抽。',
    battle:'暂停重抽，开放交卷。老师点「开始倒计时」后开始计时。',
    break:'锁定交卷，开始 15 分钟茶歇。老师仍可在交卷进度里临时补开。',
    pitch:'锁定交卷，开放投票。老师按出场顺序计时。', awards:'停止投票，老师核对成绩后再开奖。',
    finale:'保留现有作品、投票和排名。'
  };
  function describe(snap, id) {
    const r = snap.room, i = current(r), sec = sync.getRemainingBattleSeconds(), t = clock(r);
    const stage = stages[i];
    let now = stage[1], next = stages[i+1]?.[1] || '18:00 收官';
    let tip = stage[id ? 4 : 3], time = '待开始';
    if (i === 0) tip = id ? '先试玩三种示例，等老师开抽' : '请大家扫码入场，打开比赛指南试玩';
    if (i === 1) {
      time = snap.draws[id] ? '已落签' : '待抽签';
      const hand = snap.draws[id];
      tip = id ? (hand ? `为${name(hand.problemOwnerId)}做网页，先确认题目` : '等老师开抽，留意自己的签')
        : Object.keys(snap.draws).length ? '提醒大家确认最后一签，再点「开始创作」' : '确认全员已入场，点「全班开抽」';
    }
    if (i >= 2 && i <= 4) {
      const sub = snap.submissions[id]?.submitted;
      time = '总 '+mmss(sec);
      if (!sec) {
        now = '创作时间到';
        tip = !id ? '核对交卷名单，确认后锁卷' : !r.submitOpen ? '已锁卷，等老师宣布茶歇' : sub ? '已交卷，等待老师锁卷' : '请立即交卷，老师即将锁卷';
      } else {
        const left = sec - [4800,1200,0][i-2];
        now += r.battleRunning ? ' · 还剩 ' + mmss(left) : sec === 6000 ? ' · 待开始' : ' · 已暂停';
        if (!id) tip = [
          '请大家只定一个玩法，之后仍可微调',
          sec > 3000 ? '提醒大家先做出能玩的版本' : '请大家拿出手机，试玩第一版',
          '核对交卷名单，提醒未交同学'
        ][i-2];
        else if (i === 2 && snap.draws[id]) tip = `和${name(snap.draws[id].problemOwnerId)}商量一个玩法，稍后仍能微调`;
        else if (i === 4) tip = !r.submitOpen ? '已锁卷，等待老师安排' : sub ? '已提交，锁卷前可更新' : '找出题人试玩，提交网页和交接文档';
      }
      if (!sec || i === 4) next = '锁卷茶歇';
      if (!r.submitOpen) tip = id ? '已锁卷，如需补交请联系老师' : '已锁卷，可在交卷进度中开放补交';
    }
    if (i === 5) {
      time = mmss(t.seconds);
      tip = id ? `你第 ${r.pitchOrder.indexOf(id)+1} 位上台，${r.submitOpen?'可补交作品':'请准备 3 分钟展示'}`
        : t.seconds ? '请助教查链接，确认出场顺序' : '请第一位上台，确认后进入路演';
      if (!t.seconds) now = '茶歇结束';
      else if (!t.running) now += ' · 已暂停';
    }
    if (i === 6) {
      const sid = speaker(r), client = snap.draws[sid]?.problemOwnerId, up = r.pitchOrder[r.pitchIndex+1];
      time = mmss(t.seconds);
      now = t.label;
      next = t.mode === 'pitch' ? name(client)+'点评' : t.mode === 'review' ? '投票换场' : up ? name(up)+'上台' : '结束路演';
      if (!id) tip = t.mode === 'pitch' ? `请${name(sid)}演示，台下扫码试玩` : t.mode === 'review' ? `请${name(client)}说说这个作品是否有用` : `全场投票${up ? '，请'+name(up)+'准备' : '，准备锁票'}`;
      else if (id === sid) tip = t.mode === 'pitch' ? '轮到你了，带大家扫码玩' : t.mode === 'review' ? '听取出题人点评' : '感谢分享，请准备交接';
      else if (id === client && t.mode === 'review') tip = '请你用 1 分钟点评这个作品';
      else tip = (t.mode === 'pitch' ? '扫码试玩'+(client === id ? '，你来点评' : '') : t.mode === 'review' ? '听'+name(client)+'点评' : r.voteOpen ? '投给喜欢的作品' : '本轮已锁票') + (up === id ? '，下一位是你' : '');
      if (!t.seconds) {
        now += '结束';
        tip = id ? '等待老师切换，准备' + next : '请确认后切换到' + next;
      } else if (!t.running) now += t.seconds < t.max ? ' · 已暂停' : ' · 待开始';
      if (finished(r)) { time = '已结束'; now = '路演结束'; next = '锁票颁奖'; tip = id ? '核对自己的投票' : '确认投票完成后锁票'; }
    }
    if (i === 7) { time = '颁奖'; tip = id ? '到投票排名查看已公布的名次' : r.voteOpen ? '提醒大家投票，确认后锁票' : '核对导师评分，依次揭晓前三名'; }
    if (i === 8) { time = '结业'; tip = id ? '分享作品，全班合影' : '启动 21 天陪跑，打开合影模式'; }
    if (!snap.connected) { tip = '连接中，以下为上次同步的进度'; time = '离线'; }
    return { now, next, tip, time };
  }

  let teacher, onChange, dialog, selected;
  function init(changeStage) {
    onChange = changeStage;
    teacher = !!onChange;
    const root = $('#flow-strip');
    const nav = teacher ? $('#h-minimap') : $('#phone-progress');
    nav.innerHTML = tabs.map(([key,label]) =>
      `<button data-tab="${key}" type="button" class="rail-step" aria-haspopup="dialog"><i></i>${label}</button>`).join('');
    nav.addEventListener('click', e => {
      const btn = e.target.closest('[data-tab]');
      if (btn) preview(btn.dataset.tab);
    });
    root.innerHTML = `<strong></strong><span></span><b></b><small>看分工 ›</small>`;
    root.addEventListener('click', () => preview());
    dialog = document.createElement('dialog');
    dialog.className = 'flow-plan';
    dialog.setAttribute('aria-label','比赛进度与分工');
    dialog.innerHTML = `<header><div><strong>全程分工</strong><span class="live-name"></span></div><button aria-label="关闭分工" class="plan-x">×</button></header>
      <div class="plan-layout"><div class="plan-list">${stages.map((s,i)=>`<button data-plan="${i}"><time>${s[2].slice(0,5)}</time><b>${s[1]}</b><i></i></button>`).join('')}</div>
      <div class="plan-info"><small></small><h2></h2><dl></dl><p></p><div class="plan-foot"><button class="plan-demos">试玩示例</button><button class="plan-go btn btn-primary"></button></div></div></div>`;
    document.body.append(dialog);
    dialog.querySelector('.plan-x').onclick = () => dialog.close();
    dialog.querySelector('.plan-demos').onclick = () => window.StudioDemos.gallery();
    dialog.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => preview(+b.dataset.plan));
    dialog.querySelector('.plan-go').onclick = async () => {
      const target = stages[selected][0];
      if (!teacher || target === sync.getSnapshot().room.activeTab) {dialog.close();return;}
      await onChange(target);
    };
  }

  function preview(key) {
    const r = sync.getSnapshot().room;
    selected = typeof key === 'number' ? key : !key || key === r.activeTab ? current(r) : stages.findIndex(s => s[0] === key);
    if (selected < 0) return;
    const s = stages[selected];
    const p = dialog.querySelector('.plan-info');
    p.querySelector('small').textContent = '计划时间　' + s[2];
    p.querySelector('h2').textContent = s[1];
    p.querySelector('dl').innerHTML = ['老师', '学员', '助教'].map((label,j) => `<dt>${label}</dt><dd>${s[3+j]}</dd>`).join('');
    dialog.querySelectorAll('[data-plan]').forEach((b,i)=>b.setAttribute('aria-pressed',i === selected));
    if (!dialog.open) dialog.showModal();
    updatePlan(r);
  }

  function updatePlan(r) {
    const live = current(r), target = stages[selected][0], same = r.activeTab === target;
    dialog.dataset.live = String(live);
    dialog.querySelector('.live-name').textContent = '现场 · ' + stages[live][1];
    dialog.querySelectorAll('[data-plan]').forEach((b,i) => {
      b.classList.toggle('here',i === live);
      b.querySelector('i').textContent = i < live ? '✓' : i === live ? '当前' : '';
    });
    const note = target === 'battle' ? '20 + 60 + 20 分钟共用一只钟，可调整需求，老师锁卷前可更新。' :
      target === 'pitch' ? '14 人 × 5 分钟，共 70 分钟。老师确认后再换人。' : '';
    dialog.querySelector('.plan-info p').textContent = [note,teacher && !same ? consequences[target] : ''].filter(Boolean).join(' ');
    dialog.querySelector('.plan-go').textContent = teacher && !same ? instructions[target] : '回到现场';
  }

  function render(id) {
    const snap = sync.getSnapshot(), r = snap.room;
    const n = tabs.findIndex(t => t[0] === r.activeTab);
    const root = $('#flow-strip');
    if (root.dataset.stage !== r.activeTab) {
      root.dataset.stage = r.activeTab;
      document.querySelectorAll('.rail-step').forEach((b,i)=>{
        b.classList.toggle('past',i < n);
        b.classList.toggle('here',i === n);
        b.querySelector('i').textContent = i < n ? '✓' : '';
        if (i === n) b.setAttribute('aria-current','step');
        else b.removeAttribute('aria-current');
      });
    }
    const state = describe(snap,id);
    const messages = [state.now, (teacher ? '老师 · ' : '') + state.tip, (current(r) === 8 ? '' : '下步　') + state.next];
    messages.forEach((text,i) => {
      if (root.children[i].textContent !== text) root.children[i].textContent = text;
    });
    if (dialog.open && dialog.dataset.live !== String(current(r))) updatePlan(r);
    return state.time;
  }
  window.EventFlow = { init, render, preview, tabs, phase, clock, clockPatch, finished, modes, instructions };
})();
