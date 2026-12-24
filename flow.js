// Both screens follow the teacher's published room. Browsing the plan is local.
(() => {
  'use strict';
  const sync = window.HackathonSync;
  const $ = s => document.querySelector(s);
  const tabs = [['overview','开场'],['pitch','路演'],['awards','颁奖'],['finale','合影']];
  const modes = {pitch:['作品展示',300],review:['现场点评',60],change:['换场',60]};
  const mmss = sec => [Math.floor(sec / 60),sec % 60].map(n => String(n).padStart(2,'0')).join(':');
  // The shared preset belongs to the room. A one-off adjustment only changes
  // this speaker's clock, including the denominator used by the progress ring.
  const limit = 99 * 60 + 59;
  function duration(room, mode) {
    const sec = room.pitchDone?._durations?.[mode];
    return Number.isInteger(sec) && sec > 0 && sec <= limit ? sec : modes[mode][1];
  }
  function clock(room) {
    const c = room.pitchDone?._clock;
    const valid = c && Object.hasOwn(modes, c.mode);
    const mode = valid ? c.mode : 'pitch';
    const preset = duration(room,mode);
    const end = valid && c.end;
    // A ready, untouched clock from stage15 should use the new five-minute preset.
    // Keep the original deadline / remaining time of an actual talk in progress.
    const legacy = valid && mode === 'pitch' && c.max == null;
    const ready = legacy && !end && c.seconds === 180;
    const seconds = end ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : valid && !ready ? c.seconds : preset;
    const max = Math.max(seconds, legacy && !ready ? 180 : valid && c.max > 0 ? c.max : preset);
    return {mode, label:modes[mode][0], max, seconds, end, running:!!end && seconds > 0};
  }
  function clockPatch(room, mode, run = false, remaining) {
    const max = remaining == null ? duration(room,mode) : clock(room).max;
    const seconds = remaining ?? max;
    return {...room.pitchDone, _clock:{mode, max, seconds, end:run ? Date.now() + seconds * 1000 : null}};
  }
  function adjustClock(room, {remaining, delta, remember = false}) {
    const t = clock(room);
    const seconds = delta == null ? remaining : t.seconds + delta;
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > limit) return null;
    const max = t.max - t.seconds + seconds;
    // Preserve the original deadline's fractional seconds when adding time live.
    const end = !t.running ? null : delta == null ? Date.now() + seconds*1000 : t.end + delta*1000;
    const done = {...room.pitchDone, _clock:{mode:t.mode, max, seconds, end}};
    if (remember) done._durations = {...done._durations, [t.mode]:seconds};
    return done;
  }
  const revealed = r => Boolean(r.revealAllRanks && sync.computeStandings().length > 0);
  const speaker = r => r.pitchOrder[r.pitchIndex];
  const finished = r => r.pitchIndex === r.pitchOrder.length - 1 && !!r.pitchDone?.[speaker(r)];
  const instructions = {
    overview:'回到开场并开放交卷', pitch:'锁卷并开始路演', awards:'锁卷并进入颁奖', finale:'进入合影'
  };
  function init(navigate) {
    const nav = $('#h-minimap');
    nav.innerHTML = tabs.map(([key,label],i) =>
      `<button data-tab="${key}" type="button" class="rail-step" aria-controls="panel-${key}" aria-keyshortcuts="${i+1}" title="显示${label}（${i+1}）"><i aria-hidden="true"></i>${label}</button>`
    ).join('');
    nav.addEventListener('click', e => {
      const btn = e.target.closest('[data-tab]');
      if (btn) navigate(btn.dataset.tab);
    });
  }
  function render(view, saving = false) {
    const {room, connected} = sync.getSnapshot();
    const live = room.activeTab;
    const shown = view || live;
    const nav = $('#h-minimap');
    const activate = $('#flow-activate');
    if (nav.dataset.stage !== live || nav.dataset.view !== shown) {
      nav.dataset.stage = live;
      nav.dataset.view = shown;
      $('#flow-return').hidden = activate.hidden = shown === live;
      activate.title = instructions[shown];
      const n = tabs.findIndex(([key]) => key === live);
      nav.querySelectorAll('.rail-step').forEach((b,i) => {
        const active = b.dataset.tab === shown;
        b.classList.toggle('past',i < n);
        b.classList.toggle('here',active);
        b.classList.toggle('on-air',i === n);
        b.querySelector('i').textContent = i < n ? '✓' : '';
        if (active) b.setAttribute('aria-current','page');
        else b.removeAttribute('aria-current');
      });
    }
    if (!activate.hidden) {
      activate.disabled = saving || !connected;
      activate.querySelector('span').textContent = saving ? '正在同步…' : !connected ? '等待连接' : instructions[shown];
    }
  }
  window.EventFlow = { init, render, tabs, mmss, clock, clockPatch, duration, adjustClock, limit, finished, revealed, modes, instructions };
})();
