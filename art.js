// Small controls share a 24px stroke grid. The larger objects share WebP sprite sheets.
(() => {
  const paths = {
    overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    draw: 'M12 2 2.8 7v10l9.2 5 9.2-5V7L12 2Zm-9 5 9 5 9-5m-9 5v10M7.5 4.6l9.1 5',
    battle: 'M9 2h6m-3 0v3m6 2 2-2m-8 4v4l3 2m5.3-1.6a8.3 8.3 0 1 1-16.6 0 8.3 8.3 0 1 1 16.6 0',
    pitch: 'M8.5 5.5a3.5 3.5 0 1 1 7 0V11a3.5 3.5 0 0 1-7 0zM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4m-3 0h6',
    awards:'M6 3h12v6a6 6 0 0 1-12 0zm0 2H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5m-5 3v4m-4 2h8',
    finale:'M14 15c5-3 7-7 7-13-6 0-10 2-13 7zm-6-6H5l-3 4 7 1m5 1v4l-4 3-1-8m5-6a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M6 17l-3 3m4 0-1 1',
    sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    mute:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
    motion:'M10 4c1.4 6.5 2.5 7.6 9 9-6.5 1.4-7.6 2.5-9 9-1.4-6.5-2.5-7.6-9-9 6.5-1.4 7.6-2.5 9-9Zm9-3v6m-3-3h6',
    expand:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
    shrink:'M8 4v5H3m18 0h-5V4m0 16v-5h5M3 15h5v5',
    arrow:'M3 12h18m-7-7 7 7-7 7', down:'m6 9 6 6 6-6',
    calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18m-13 5h.2m3.8 0h.2m3.8 0h.2',
    camera:'M2 9q0-2 2-2h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM8 13a4 4 0 1 1 8 0 4 4 0 1 1-8 0',
    qr:'M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h2v2h-2zm6 0v3m-6 3h6',
    chat:'M3 5q0-2 2-2h14q2 0 2 2v11q0 2-2 2H9l-6 4zm5 4h8m-8 4h5',
    plan:'M3 4h6v6H3zm12 10h6v6h-6zM9 7h7q2 0 2 2v1m-3 7H8q-2 0-2-2v-1',
    code:'m7 6-6 6 6 6M17 6l6 6-6 6M14 4l-4 16',
    file:'M5 3h10l5 5v13H5zM14 3v6h6M9 13h6m-6 4h4',
    copy:'M9 8h12v13H9zm6-4V2H3v13h2',
    shuffle:'M3 6h2c7 0 7 12 14 12h2m-3-3 3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 5-3h2m-3-3 3 3-3 3',
    download:'M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5',
    medal:'M12 2a7 7 0 1 0 .01 0ZM8 15l-2 7 6-3 6 3-2-7M12 6v6m-3-3h6',
    bolt:'m14 2-11 12h8l-1 8 11-13h-8z',
    gift:'M2 8h20v4H2zm2 4v9h16v-9m-8-4v13m0-13C2 8 5 0 9 3q2 1 3 5c10 0 7-8 3-5q-2 1-3 5',
    lock:'M6 11h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2Zm2 0V7a4 4 0 0 1 8 0v4m-4 4v3',
    unlock:'M6 11h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2Zm2 0V7a4 4 0 0 1 7.5-1.8M12 15v3',
    users:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 9v-1a6 6 0 0 1 12 0v1m1-16a4 4 0 0 1 0 7.75M21 20v-1a6 6 0 0 0-4-5.65',
    upload:'M12 16V4m-5 5 5-5 5 5M4 17v3h16v-3',
    check:'m4 12.5 5.2 5.2L20 6.8',
    heart:'M12 20.5 4.6 13.4a5 5 0 0 1 7.1-7l.3.3.3-.3a5 5 0 0 1 7.1 7Z',
    cloud:'M6.5 19h11a4.5 4.5 0 0 0 .9-8.9A6 6 0 0 0 6.7 8.5 4.5 4.5 0 0 0 6.5 19Z',
    link:'M10 14a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1L11.2 5.7M14 10a5 5 0 0 0-7.1 0L4.1 12.8a5 5 0 0 0 7.1 7.1l1.6-1.6',
    eye:'M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    logout:'M15 4h4q2 0 2 2v12q0 2-2 2h-4M10 17l5-5-5-5m5 5H3'
  };
  const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const object = (atlas, tile) =>
    `<span class="object-art art-${atlas} tile-${tile}" aria-hidden="true"></span>`;
  const box = object('tokens', 0);
  const game = object('tokens', 1);
  const gift = object('tokens', 2);
  window.HACKATHON_ART = {
    icon,
    prizes: { rank1: object('prizes', 0), rank2: object('prizes', 1), rank3: object('prizes', 2) },
    formats: { game, diagnose: object('tokens', 3), space: gift },
    specials: [game, object('tokens', 3), object('hardware', 1), gift, object('hardware', 3)],
    formula: { boxProblem: box, boxFun: game, boxEve: gift },
    bots: {
      '01': object('assistants', 0), '02': object('assistants', 1),
      '03': object('assistants', 2), '04': object('assistants', 3)
    }
  };
})();
