// The draw service chooses the result. Both screens roll to its confirmed hand.
(() => {
  'use strict';
  const { students, formats } = window.HACKATHON_DATA;
  const labels = { game: '小游戏', diagnose: '趣味测试', space: '拆礼物' };

  function card(pick, rolling = false) {
    const row = document.createElement('span');
    row.className = rolling ? 'reel-item' : 'seat-result';
    row.innerHTML = window.HACKATHON_ART.formats[pick.formatId];
    const name = document.createElement('b');
    name.textContent = '给 ' + students.find(s => s.id === pick.problemOwnerId).name;
    const format = document.createElement('span');
    format.textContent = labels[pick.formatId];
    row.append(name, format);
    return row;
  }

  // Each lamp is a redraw the student can still use. Only saved hands
  // determine the count, including after a reconnect or a new round.
  function lights(remaining) {
    const n = Math.max(0, Math.min(window.HackathonSync.maxRedraws, remaining));
    const label = `剩余 ${n} 次重抽机会`;
    const lamps = Array.from({ length: window.HackathonSync.maxRedraws },
      (_, i) => `<i${i < n ? ' class="lit"' : ''}></i>`).join('');
    return `<span class="redraw-lights" role="img" aria-label="${label}" title="${label}">${lamps}</span>`;
  }

  // Two little sprays of gold stay inside the window that just landed.
  function sparkle(viewport) {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if (!w || !h || document.hidden) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'reel-sparks';
    canvas.setAttribute('aria-hidden', 'true');
    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    viewport.append(canvas);
    const unit = Math.min(w, h);
    const sparks = Array.from({ length: 34 }, (_, i) => ({
      side: i % 2 ? 1 : -1,
      spread: .06 + Math.random() * .38,
      lift: .22 + Math.random() * .72,
      size: Math.max(1, unit / 100) * (.6 + Math.random() * 1.25),
      life: 540 + Math.random() * 350,
      star: i % 5 === 0
    }));
    const start = performance.now();
    function paint(now) {
      if (!canvas.isConnected) return;
      const elapsed = Math.max(0, now - start);
      if (elapsed > 900) { canvas.remove(); return; }
      ctx.clearRect(0, 0, w, h);
      ctx.shadowColor = '#ffae22';
      ctx.shadowBlur = 5 * scale;
      for (const p of sparks) {
        const t = elapsed / p.life;
        if (t >= 1) continue;
        const x = w * (.5 + p.side * (.42 - p.spread * (1 - (1 - t) ** 3)));
        const y = h * (.55 - 1.65 * p.lift * t + 1.15 * t * t);
        const r = p.size * (1 - t * .52);
        ctx.globalAlpha = 1 - t * t;
        ctx.fillStyle = p.star ? '#fff9cb' : '#ffcd4d';
        ctx.beginPath();
        if (p.star) {
          for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            const length = i % 2 ? r * .72 : r * 3;
            ctx.lineTo(x + length * Math.cos(a), y + length * Math.sin(a));
          }
        } else ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(paint);
    }
    requestAnimationFrame(paint);
  }

  function spin(viewport, sid, { past = [], quiet = false } = {}) {
    const index = students.findIndex(s => s.id === sid);
    const reduced = quiet || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const names = students.filter(s => s.id !== sid && !past.some(d => d.problemOwnerId === s.id));
    // On a personal redraw the same history gives both screens the same
    // candidate sequence and pace. The first spin varies with every round.
    let seed = past.reduce((n, d) => n * 31 + students.findIndex(s => s.id === d.problemOwnerId), index + 1);
    function random() {
      if (!past.length) return Math.random();
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    }
    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }

    // A single continuous belt. The extra first row joins the two ends
    // seamlessly, even if a slow network keeps us spinning for several laps.
    const strip = document.createElement('span');
    strip.className = 'reel-strip';
    strip.setAttribute('aria-hidden', 'true');
    const count = names.length;
    names.forEach((s, i) => strip.append(card({
      problemOwnerId: s.id, formatId: formats[(i + index) % formats.length].id
    }, true)));
    strip.append(strip.firstElementChild.cloneNode(true));
    viewport.replaceChildren(strip);

    const speed = (reduced ? 1.85 + random() * .9 : 3.1 + random() * 2.2) / 1000;
    const ramp = 310 + random() * 390;
    const brakeTime = 1250 + random() * 530;
    const start = performance.now();
    let frame, timeout, resolveStop, result, brakeAt, brake, from, target;
    let queued = false;

    function cruise(t) {
      const u = Math.min(1, t / ramp);
      // Integral of a smoothstep velocity, then constant speed in rows/ms.
      return speed * (ramp * u ** 3 * (1 - .5 * u) + Math.max(0, t - ramp));
    }

    function cancel() {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      resolveStop?.();
    }

    function finish() {
      cancel();
      viewport.replaceChildren(card(result));
      if (!reduced) sparkle(viewport);
    }

    function tick(now) {
      const elapsed = Math.max(0, now - start);
      let distance = cruise(elapsed);
      if (result && elapsed >= brakeAt) {
        const t = (elapsed - brakeAt) / brake;
        if (t >= 1) { finish(); return; }
        // Only replace an offscreen row, after any extra laps have finished.
        if (!queued) {
          const slot = target % count;
          strip.children[slot].replaceWith(card(result, true));
          if (slot === 0) strip.lastElementChild.replaceWith(card(result, true));
          queued = true;
        }
        distance = from + (target - from) * (2 * t - 2 * t ** 3 + t ** 4);
      }
      strip.style.transform = `translate3d(0,${-100 * (distance % count)}%,0)`;
      frame = requestAnimationFrame(tick);
    }

    tick(start);
    return {
      cancel,
      stop(pick, minimumMs, stagger = 0) {
        result = pick;
        brakeAt = Math.max(minimumMs, performance.now() - start) + stagger;
        from = cruise(brakeAt);
        target = Math.max(Math.floor(from) + 2, Math.round(from + speed * brakeTime / 2));
        if (names[(target - 1) % count].id === pick.problemOwnerId) target++;
        // Match the incoming velocity and come to rest exactly on a full row.
        brake = 2 * (target - from) / speed;
        return new Promise(resolve => {
          resolveStop = resolve;
          // Browsers suspend animation frames in background tabs.
          timeout = setTimeout(finish, start + brakeAt + brake + 200 - performance.now());
        });
      }
    };
  }

  window.DrawReel = { spin, card, lights };
})();
