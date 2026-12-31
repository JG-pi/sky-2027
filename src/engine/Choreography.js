/**
 * Data-driven choreography script for the 10s countdown + 120s 2026->2027 show.
 * Pure JS data generator so unit tests can verify timeline integrity directly.
 */

export const COUNTDOWN_SECONDS = 10;
export const SHOW_DURATION_SECONDS = 120;

export function getActForTime(t) {
  if (t < 0) return 'countdown';
  if (t < 32) return 'act1';
  if (t < 72) return 'act2';
  return 'act3';
}

/**
 * Generates sorted timeline events spanning [-10, 120] seconds.
 * Coordinates use normalized viewport fractions:
 *   nx in [0.12, 0.88]
 *   ny in [0.16, 0.52] (fraction of horizonY)
 */
export function buildShowEvents() {
  const events = [];
  let seq = 0;

  const push = (event) => {
    events.push({ id: `ev-${++seq}`, ...event });
  };

  // --- Countdown (-10s -> 0s): gentle teaser trails ---
  for (let sec = -10; sec <= -1; sec++) {
    push({
      time: sec,
      kind: 'countdownTick',
      value: Math.abs(sec),
    });
  }

  const teaserTimes = [-9.2, -7.0, -4.8, -2.8];
  teaserTimes.forEach((time, idx) => {
    const shore = idx % 2 === 0 ? 'brisbane' : 'shanghai';
    push({
      time,
      kind: 'shell',
      shore,
      targetNx: shore === 'brisbane' ? 0.25 + idx * 0.04 : 0.75 - idx * 0.04,
      targetNy: 0.34,
      shellType: 'willow',
      palette: 'gold',
      scale: 0.75,
    });
  });

  // --- Act I: Farewell 2026 (0s -> 32s) ---
  // Warm champagne gold & amber willows, leisurely paced
  const act1Beats = [
    { t: 0.2, shore: 'brisbane', nx: 0.24, ny: 0.30, type: 'willow', pal: 'gold', sc: 1.05 },
    { t: 0.2, shore: 'shanghai', nx: 0.76, ny: 0.30, type: 'willow', pal: 'gold', sc: 1.05 },
    { t: 3.6, shore: 'brisbane', nx: 0.30, ny: 0.25, type: 'peony', pal: 'amber', sc: 0.95 },
    { t: 6.4, shore: 'shanghai', nx: 0.68, ny: 0.28, type: 'willow', pal: 'gold', sc: 1.0 },
    { t: 9.8, shore: 'brisbane', nx: 0.22, ny: 0.34, type: 'willow', pal: 'platinum', sc: 0.95 },
    { t: 12.6, shore: 'shanghai', nx: 0.78, ny: 0.24, type: 'peony', pal: 'gold', sc: 1.0 },
    { t: 15.8, shore: 'brisbane', nx: 0.38, ny: 0.26, type: 'ring', pal: 'amber', sc: 0.95 },
    { t: 17.6, shore: 'shanghai', nx: 0.62, ny: 0.26, type: 'ring', pal: 'gold', sc: 0.95 },
    { t: 21.0, shore: 'brisbane', nx: 0.26, ny: 0.24, type: 'chrysanthemum', pal: 'gold', sc: 1.05 },
    { t: 22.8, shore: 'shanghai', nx: 0.72, ny: 0.24, type: 'chrysanthemum', pal: 'amber', sc: 1.05 },
    { t: 26.2, shore: 'brisbane', nx: 0.34, ny: 0.29, type: 'willow', pal: 'gold', sc: 1.1 },
    { t: 26.2, shore: 'shanghai', nx: 0.66, ny: 0.29, type: 'willow', pal: 'gold', sc: 1.1 },
    { t: 29.4, shore: 'brisbane', nx: 0.44, ny: 0.22, type: 'peony', pal: 'platinum', sc: 1.0 },
    { t: 29.6, shore: 'shanghai', nx: 0.56, ny: 0.22, type: 'peony', pal: 'platinum', sc: 1.0 },
  ];
  act1Beats.forEach((b) =>
    push({
      time: b.t,
      kind: 'shell',
      shore: b.shore,
      targetNx: b.nx,
      targetNy: b.ny,
      shellType: b.type,
      palette: b.pal,
      scale: b.sc,
    })
  );

  // --- Act II: Across the Water (32s -> 72s) ---
  // Vibrant cross-water dialogue meeting overhead
  const act2Pairs = [
    { t: 32.8, lnx: 0.28, rnx: 0.72, lny: 0.28, rny: 0.28, lt: 'peony', rt: 'peony', lp: 'sapphire', rp: 'rose', offset: 0.8 },
    { t: 36.2, lnx: 0.36, rnx: 0.64, lny: 0.23, rny: 0.23, lt: 'ring', rt: 'ring', lp: 'emerald', rp: 'violet', offset: 0.6 },
    { t: 39.8, lnx: 0.44, rnx: 0.56, lny: 0.24, rny: 0.24, lt: 'crossette', rt: 'crossette', lp: 'gold', rp: 'sapphire', offset: 0 },
    { t: 43.4, lnx: 0.20, rnx: 0.80, lny: 0.31, rny: 0.29, lt: 'starburst', rt: 'starburst', lp: 'rose', rp: 'amber', offset: 0.9 },
    { t: 47.0, lnx: 0.35, rnx: 0.65, lny: 0.20, rny: 0.20, lt: 'chrysanthemum', rt: 'chrysanthemum', lp: 'emerald', rp: 'sapphire', offset: 0 },
    { t: 50.8, lnx: 0.26, rnx: 0.74, lny: 0.27, rny: 0.30, lt: 'ring', rt: 'peony', lp: 'violet', rp: 'rose', offset: 0.7 },
    { t: 54.4, lnx: 0.42, rnx: 0.58, lny: 0.25, rny: 0.25, lt: 'crossette', rt: 'crossette', lp: 'coral', rp: 'gold', offset: 0 },
    { t: 58.0, lnx: 0.22, rnx: 0.78, lny: 0.22, rny: 0.24, lt: 'willow', rt: 'willow', lp: 'sapphire', rp: 'emerald', offset: 0.5 },
    { t: 61.6, lnx: 0.38, rnx: 0.62, lny: 0.32, rny: 0.22, lt: 'starburst', rt: 'chrysanthemum', lp: 'rose', rp: 'platinum', offset: 0.4 },
    { t: 65.0, lnx: 0.46, rnx: 0.54, lny: 0.21, rny: 0.21, lt: 'ring', rt: 'ring', lp: 'gold', rp: 'rose', offset: 0 },
    { t: 68.4, lnx: 0.30, rnx: 0.70, lny: 0.26, rny: 0.26, lt: 'crossette', rt: 'crossette', lp: 'sapphire', rp: 'amber', offset: 0 },
  ];
  act2Pairs.forEach((p) => {
    push({
      time: p.t,
      kind: 'shell',
      shore: 'brisbane',
      targetNx: p.lnx,
      targetNy: p.lny,
      shellType: p.lt,
      palette: p.lp,
      scale: 1.05,
    });
    push({
      time: p.t + p.offset,
      kind: 'shell',
      shore: 'shanghai',
      targetNx: p.rnx,
      targetNy: p.rny,
      shellType: p.rt,
      palette: p.rp,
      scale: 1.05,
    });
  });

  // --- Act III: Hello 2027 (72s -> 120s) ---
  // Crescendo build -> 2027 -> HAPPY NEW YEAR SHIRLEY -> Grand Finale
  const act3Build = [
    { t: 72.2, shore: 'brisbane', nx: 0.22, ny: 0.26, type: 'chrysanthemum', pal: 'gold', sc: 1.1 },
    { t: 72.2, shore: 'shanghai', nx: 0.78, ny: 0.26, type: 'chrysanthemum', pal: 'gold', sc: 1.1 },
    { t: 74.6, shore: 'brisbane', nx: 0.34, ny: 0.22, type: 'starburst', pal: 'platinum', sc: 1.05 },
    { t: 74.9, shore: 'shanghai', nx: 0.66, ny: 0.22, type: 'starburst', pal: 'platinum', sc: 1.05 },
    { t: 77.4, shore: 'brisbane', nx: 0.45, ny: 0.28, type: 'crossette', pal: 'rose', sc: 1.15 },
    { t: 77.4, shore: 'shanghai', nx: 0.55, ny: 0.28, type: 'crossette', pal: 'sapphire', sc: 1.15 },
    { t: 79.8, shore: 'brisbane', nx: 0.20, ny: 0.30, type: 'willow', pal: 'gold', sc: 1.1 },
    { t: 79.8, shore: 'shanghai', nx: 0.80, ny: 0.30, type: 'willow', pal: 'gold', sc: 1.1 },
  ];
  act3Build.forEach((b) =>
    push({
      time: b.t,
      kind: 'shell',
      shore: b.shore,
      targetNx: b.nx,
      targetNy: b.ny,
      shellType: b.type,
      palette: b.pal,
      scale: b.sc,
    })
  );

  // Carrier launches at 82.6s -> bursts into "2027" near 83.5s
  push({
    time: 82.6,
    kind: 'skyText',
    text: '2027',
    targetNx: 0.5,
    targetNy: 0.32,
    palette: 'gold',
    maxParticles: 360,
  });

  // Flanking golden frames while "2027" glows
  push({
    time: 85.2,
    kind: 'shell',
    shore: 'brisbane',
    targetNx: 0.17,
    targetNy: 0.35,
    shellType: 'willow',
    palette: 'amber',
    scale: 0.95,
  });
  push({
    time: 85.2,
    kind: 'shell',
    shore: 'shanghai',
    targetNx: 0.83,
    targetNy: 0.35,
    shellType: 'willow',
    palette: 'amber',
    scale: 0.95,
  });

  // Carrier launches at 90.6s -> bursts into "HAPPY NEW YEAR SHIRLEY" near 91.5s
  push({
    time: 90.6,
    kind: 'skyText',
    text: 'HAPPY NEW YEAR SHIRLEY',
    targetNx: 0.5,
    targetNy: 0.34,
    palette: 'platinum',
    maxParticles: 500,
  });

  // Supporting gentle side bursts after greeting blooms
  push({
    time: 94.8,
    kind: 'shell',
    shore: 'brisbane',
    targetNx: 0.16,
    targetNy: 0.44,
    shellType: 'peony',
    palette: 'rose',
    scale: 0.85,
  });
  push({
    time: 94.8,
    kind: 'shell',
    shore: 'shanghai',
    targetNx: 0.84,
    targetNy: 0.44,
    shellType: 'peony',
    palette: 'sapphire',
    scale: 0.85,
  });

  // Grand Finale synchronized barrage (100s -> 116.5s)
  const finaleVolleys = [
    { t: 99.6, type: 'chrysanthemum', palL: 'gold', palR: 'platinum', sc: 1.1 },
    { t: 101.4, type: 'crossette', palL: 'sapphire', palR: 'rose', sc: 1.1 },
    { t: 103.2, type: 'ring', palL: 'gold', palR: 'amber', sc: 1.15 },
    { t: 105.0, type: 'starburst', palL: 'platinum', palR: 'gold', sc: 1.2 },
    { t: 106.8, type: 'chrysanthemum', palL: 'rose', palR: 'sapphire', sc: 1.15 },
    { t: 108.5, type: 'willow', palL: 'gold', palR: 'amber', sc: 1.2 },
    { t: 110.2, type: 'crossette', palL: 'emerald', palR: 'violet', sc: 1.2 },
    { t: 111.8, type: 'starburst', palL: 'gold', palR: 'platinum', sc: 1.25 },
  ];
  finaleVolleys.forEach((v, idx) => {
    const spread = 0.08 + (idx % 3) * 0.07;
    push({
      time: v.t,
      kind: 'shell',
      shore: 'brisbane',
      targetNx: 0.18 + spread,
      targetNy: 0.20 + (idx % 2) * 0.09,
      shellType: v.type,
      palette: v.palL,
      scale: v.sc,
    });
    push({
      time: v.t,
      kind: 'shell',
      shore: 'shanghai',
      targetNx: 0.82 - spread,
      targetNy: 0.20 + (idx % 2) * 0.09,
      shellType: v.type,
      palette: v.palR,
      scale: v.sc,
    });
  });

  // Final crown salvo right before settling into Closing Card at 120s
  const crown = [
    { t: 113.8, shore: 'brisbane', nx: 0.26, ny: 0.22, type: 'chrysanthemum', pal: 'gold', sc: 1.3 },
    { t: 113.8, shore: 'shanghai', nx: 0.74, ny: 0.22, type: 'chrysanthemum', pal: 'gold', sc: 1.3 },
    { t: 114.6, shore: 'brisbane', nx: 0.44, ny: 0.18, type: 'starburst', pal: 'platinum', sc: 1.3 },
    { t: 114.6, shore: 'shanghai', nx: 0.56, ny: 0.18, type: 'starburst', pal: 'platinum', sc: 1.3 },
    { t: 115.6, shore: 'brisbane', nx: 0.34, ny: 0.24, type: 'willow', pal: 'gold', sc: 1.35 },
    { t: 115.6, shore: 'shanghai', nx: 0.66, ny: 0.24, type: 'willow', pal: 'amber', sc: 1.35 },
  ];
  crown.forEach((b) =>
    push({
      time: b.t,
      kind: 'shell',
      shore: b.shore,
      targetNx: b.nx,
      targetNy: b.ny,
      shellType: b.type,
      palette: b.pal,
      scale: b.sc,
    })
  );

  // Release two quiet celebratory lanterns at the end of the crown
  push({ time: 116.2, kind: 'lantern', normX: 0.32, text: '' });
  push({ time: 116.6, kind: 'lantern', normX: 0.68, text: '' });

  events.sort((a, b) => a.time - b.time);
  return events;
}
