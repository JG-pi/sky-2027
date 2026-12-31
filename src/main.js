import {
  clamp,
  computeViewportLayout,
  getShoreOriginX,
  resolveLaunchOrigins,
  sanitizeWishText,
} from './engine/LaunchLogic.js';
import { SkylineRenderer } from './engine/SkylineRenderer.js';
import { FireworkEngine } from './engine/FireworkEngine.js';
import {
  buildShowEvents,
  COUNTDOWN_SECONDS,
  SHOW_DURATION_SECONDS,
  getActForTime,
} from './engine/Choreography.js';
import { AudioEngine } from './audio/AudioEngine.js';

const canvas = document.getElementById('sky-canvas');
const ctx = canvas.getContext('2d');

const introOverlay = document.getElementById('overlay-intro');
const countdownOverlay = document.getElementById('overlay-countdown');
const countdownNumEl = document.getElementById('countdown-number');
const closingOverlay = document.getElementById('overlay-closing');
const freeplayDock = document.getElementById('freeplay-dock');
const wishPopover = document.getElementById('wish-popover');
const wishInput = document.getElementById('wish-input');

const btnStart = document.getElementById('btn-start');
const btnMusic = document.getElementById('btn-music');
const btnSfx = document.getElementById('btn-sfx');
const btnSkip = document.getElementById('btn-skip');
const btnEnterFreeplay = document.getElementById('btn-enter-freeplay');
const btnReplayClosing = document.getElementById('btn-replay-closing');
const btnFinale = document.getElementById('btn-finale');
const btnWishOpen = document.getElementById('btn-wish-open');
const btnWishClose = document.getElementById('btn-wish-close');
const btnWishText = document.getElementById('btn-wish-text');
const btnWishLantern = document.getElementById('btn-wish-lantern');
const btnReplayDock = document.getElementById('btn-replay-dock');
const shellChips = Array.from(document.querySelectorAll('.shell-chip'));

const audio = new AudioEngine();
const skyline = new SkylineRenderer();
const fireworks = new FireworkEngine({
  onLaunch: (pan, scale) => audio.playLaunch(pan, scale),
  onBurst: (pan, scale, crackle) => audio.playBurst(pan, scale, crackle),
  onTextReveal: (pan) => audio.playTextReveal(pan),
});

let layout = null;
let appState = 'intro'; // 'intro' | 'countdown' | 'show' | 'closing' | 'freeplay'
let showTime = -COUNTDOWN_SECONDS;
let showEvents = buildShowEvents();
let nextEventIdx = 0;
let selectedShellType = 'random';
let globalTime = 0;
let lastTimestamp = 0;
let holdTimer = null;
let lastPointerNorm = { x: 0.5, y: 0.35 };

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  layout = computeViewportLayout(w, h);
  skyline.resize(layout);
  fireworks.resize(layout);
}

function syncUI() {
  introOverlay.classList.toggle('hidden', appState !== 'intro');
  countdownOverlay.classList.toggle('hidden', appState !== 'countdown');
  closingOverlay.classList.toggle('hidden', appState !== 'closing');
  freeplayDock.classList.toggle('hidden', appState !== 'freeplay');
  btnSkip.classList.toggle(
    'hidden',
    appState !== 'countdown' && appState !== 'show'
  );
  if (appState !== 'freeplay') {
    wishPopover.classList.add('hidden');
  }
  audio.setStage(appState);
}

function setState(nextState) {
  appState = nextState;
  syncUI();
}

function beginShow() {
  audio.unlock();
  fireworks.clear();
  showEvents = buildShowEvents();
  showTime = -COUNTDOWN_SECONDS;
  nextEventIdx = 0;
  setState('countdown');
  updateCountdownDisplay(COUNTDOWN_SECONDS);
}

function updateCountdownDisplay(val) {
  const label = String(val);
  if (countdownNumEl.textContent !== label) {
    countdownNumEl.textContent = label;
    countdownNumEl.classList.remove('pulse');
    void countdownNumEl.offsetWidth;
    countdownNumEl.classList.add('pulse');
  }
}

function triggerShowEvent(ev) {
  if (!layout) return;
  const { width, horizonY } = layout;

  if (ev.kind === 'countdownTick') {
    updateCountdownDisplay(ev.value);
    audio.playCountdownTick(ev.value);
    return;
  }

  if (ev.kind === 'shell') {
    const originX = getShoreOriginX(ev.shore, width);
    fireworks.launchShell({
      originX,
      targetX: ev.targetNx * width,
      targetY: ev.targetNy * horizonY,
      shellType: ev.shellType,
      palette: ev.palette,
      scale: ev.scale,
    });
    return;
  }

  if (ev.kind === 'skyText') {
    fireworks.launchTextBurst({
      text: ev.text,
      centerX: ev.targetNx * width,
      centerY: ev.targetNy * horizonY,
      palette: ev.palette,
      maxParticles: ev.maxParticles,
      dualCarrier: true,
    });
    return;
  }

  if (ev.kind === 'lantern') {
    fireworks.launchLantern(ev.text || '', ev.normX ?? 0.5);
  }
}

function stepShow(dt) {
  if (appState !== 'countdown' && appState !== 'show') return;

  showTime += dt;

  if (appState === 'countdown' && showTime >= 0) {
    setState('show');
  }

  while (nextEventIdx < showEvents.length && showEvents[nextEventIdx].time <= showTime) {
    triggerShowEvent(showEvents[nextEventIdx]);
    nextEventIdx++;
  }

  if (appState === 'show' && showTime >= SHOW_DURATION_SECONDS) {
    setState('closing');
  }
}

function launchAtPointer(clientX, clientY) {
  if (!layout || appState !== 'freeplay') return;
  const rect = canvas.getBoundingClientRect();
  const normX = clamp((clientX - rect.left) / Math.max(1, rect.width), 0.06, 0.94);
  const normY = clamp((clientY - rect.top) / Math.max(1, layout.horizonY), 0.14, 0.72);
  lastPointerNorm = { x: normX, y: normY };

  const { mode, origins } = resolveLaunchOrigins(normX, layout.width, layout.horizonY);
  const targetY = normY * layout.horizonY;

  origins.forEach((origin, idx) => {
    const jitterX = mode === 'dual' ? (idx === 0 ? -36 : 36) : 0;
    const targetX = clamp(
      normX * layout.width + jitterX,
      layout.skySafeRect.minX,
      layout.skySafeRect.maxX
    );
    fireworks.launchShell({
      originX: origin.x,
      targetX,
      targetY: clamp(targetY + (idx === 1 ? -14 : 0), layout.skySafeRect.minY, layout.skySafeRect.maxY),
      shellType: selectedShellType,
      palette: null, // rich palette rotation in free-play
      scale: mode === 'dual' ? 1.05 : 1.0,
    });
  });
}

function triggerFreeplayFinale() {
  if (!layout) return;
  const { width, horizonY } = layout;
  const shots = [
    { delay: 0, shore: 'brisbane', nx: 0.24, ny: 0.26, type: 'chrysanthemum', pal: 'gold' },
    { delay: 0, shore: 'shanghai', nx: 0.76, ny: 0.26, type: 'chrysanthemum', pal: 'gold' },
    { delay: 240, shore: 'brisbane', nx: 0.42, ny: 0.20, type: 'starburst', pal: 'platinum' },
    { delay: 240, shore: 'shanghai', nx: 0.58, ny: 0.20, type: 'starburst', pal: 'platinum' },
    { delay: 520, shore: 'brisbane', nx: 0.30, ny: 0.29, type: 'crossette', pal: 'sapphire' },
    { delay: 520, shore: 'shanghai', nx: 0.70, ny: 0.29, type: 'crossette', pal: 'rose' },
    { delay: 820, shore: 'brisbane', nx: 0.36, ny: 0.23, type: 'willow', pal: 'gold' },
    { delay: 820, shore: 'shanghai', nx: 0.64, ny: 0.23, type: 'willow', pal: 'amber' },
  ];

  shots.forEach((s) => {
    window.setTimeout(() => {
      if (!layout) return;
      fireworks.launchShell({
        originX: getShoreOriginX(s.shore, width),
        targetX: s.nx * width,
        targetY: s.ny * horizonY,
        shellType: s.type,
        palette: s.pal,
        scale: 1.15,
      });
    }, s.delay);
  });
}

function handleWishLaunch(mode) {
  if (!layout) return;
  const text = sanitizeWishText(wishInput.value, 24);
  if (!text) {
    wishInput.focus();
    return;
  }

  if (mode === 'text') {
    fireworks.launchTextBurst({
      text,
      centerX: layout.width * 0.5,
      centerY: layout.horizonY * 0.34,
      palette: 'gold',
      maxParticles: 460,
      dualCarrier: true,
    });
  } else {
    const normX = 0.28 + Math.random() * 0.44;
    fireworks.launchLantern(text, normX);
  }

  wishInput.value = '';
  wishPopover.classList.add('hidden');
}

function jumpToStage(stage) {
  if (!layout) resizeCanvas();
  showEvents = buildShowEvents();
  fireworks.clear();

  const advanceEventsUpTo = (t) => {
    showTime = t;
    nextEventIdx = showEvents.findIndex((e) => e.time > t);
    if (nextEventIdx === -1) nextEventIdx = showEvents.length;
  };

  if (stage === 'intro') {
    showTime = -COUNTDOWN_SECONDS;
    nextEventIdx = 0;
    setState('intro');
    return;
  }
  if (stage === 'countdown') {
    advanceEventsUpTo(-5.2);
    setState('countdown');
    updateCountdownDisplay(6);
    fireworks.launchShell({
      originX: getShoreOriginX('brisbane', layout.width),
      targetX: layout.width * 0.28,
      targetY: layout.horizonY * 0.32,
      shellType: 'willow',
      palette: 'gold',
      scale: 0.9,
      silentLaunch: true,
    });
    return;
  }
  if (stage === 'act2') {
    advanceEventsUpTo(39.7);
    setState('show');
    return;
  }
  if (stage === 'text2027') {
    advanceEventsUpTo(82.55);
    setState('show');
    return;
  }
  if (stage === 'textShirley') {
    advanceEventsUpTo(90.55);
    setState('show');
    return;
  }
  if (stage === 'finale') {
    advanceEventsUpTo(113.75);
    setState('show');
    return;
  }
  if (stage === 'closing') {
    advanceEventsUpTo(SHOW_DURATION_SECONDS);
    setState('closing');
    return;
  }
  if (stage === 'freeplay') {
    advanceEventsUpTo(SHOW_DURATION_SECONDS);
    setState('freeplay');
  }
}

// --- Event Wiring ---
btnStart.addEventListener('click', beginShow);
btnReplayClosing.addEventListener('click', beginShow);
btnReplayDock.addEventListener('click', beginShow);
btnEnterFreeplay.addEventListener('click', () => setState('freeplay'));
btnSkip.addEventListener('click', () => setState('freeplay'));

btnMusic.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.musicEnabled;
  audio.setMusicEnabled(next);
  btnMusic.setAttribute('aria-pressed', String(next));
  btnMusic.textContent = `Music: ${next ? 'On' : 'Off'}`;
});

btnSfx.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.sfxEnabled;
  audio.setSfxEnabled(next);
  btnSfx.setAttribute('aria-pressed', String(next));
  btnSfx.textContent = `SFX: ${next ? 'On' : 'Off'}`;
});

shellChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    shellChips.forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    selectedShellType = chip.dataset.shell || 'random';
  });
});

btnFinale.addEventListener('click', () => {
  audio.unlock();
  triggerFreeplayFinale();
});

btnWishOpen.addEventListener('click', () => {
  audio.unlock();
  wishPopover.classList.toggle('hidden');
  if (!wishPopover.classList.contains('hidden')) {
    wishInput.focus();
  }
});

btnWishClose.addEventListener('click', () => {
  wishPopover.classList.add('hidden');
});

btnWishText.addEventListener('click', () => handleWishLaunch('text'));
btnWishLantern.addEventListener('click', () => handleWishLaunch('lantern'));

wishInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    handleWishLaunch('text');
  } else if (e.key === 'Escape') {
    wishPopover.classList.add('hidden');
  }
});

// Canvas pointer launch + hold-to-volley in Free-Play
canvas.addEventListener('pointerdown', (e) => {
  if (appState !== 'freeplay') return;
  audio.unlock();
  if (!wishPopover.classList.contains('hidden')) {
    wishPopover.classList.add('hidden');
  }
  launchAtPointer(e.clientX, e.clientY);

  if (holdTimer) window.clearInterval(holdTimer);
  holdTimer = window.setInterval(() => {
    if (appState !== 'freeplay') return;
    const x = lastPointerNorm.x * window.innerWidth;
    const y = lastPointerNorm.y * (layout ? layout.horizonY : window.innerHeight * 0.76);
    launchAtPointer(x, y);
  }, 360);
});

canvas.addEventListener('pointermove', (e) => {
  if (!holdTimer || !layout) return;
  const rect = canvas.getBoundingClientRect();
  lastPointerNorm = {
    x: clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0.06, 0.94),
    y: clamp((e.clientY - rect.top) / Math.max(1, layout.horizonY), 0.14, 0.72),
  };
});

const stopHold = () => {
  if (holdTimer) {
    window.clearInterval(holdTimer);
    holdTimer = null;
  }
};
window.addEventListener('pointerup', stopHold);
window.addEventListener('pointercancel', stopHold);

window.addEventListener('keydown', (e) => {
  if (document.activeElement === wishInput) return;
  if (e.code === 'Space' && appState === 'freeplay') {
    e.preventDefault();
    audio.unlock();
    triggerFreeplayFinale();
  } else if ((e.key === 'r' || e.key === 'R') && (appState === 'freeplay' || appState === 'closing')) {
    beginShow();
  }
});

window.addEventListener('resize', resizeCanvas);

// Expose deterministic inspection hook for QA
window.__sky2027 = {
  jumpTo: jumpToStage,
  getState: () => ({
    state: appState,
    showTime: Number(showTime.toFixed(2)),
    act: getActForTime(showTime),
    shellType: selectedShellType,
    musicEnabled: audio.musicEnabled,
    sfxEnabled: audio.sfxEnabled,
    activeRockets: fireworks.rockets.length,
    activeParticles: fireworks.particles.length,
    activeLanterns: fireworks.lanterns.length,
  }),
};

function frame(ts) {
  if (!lastTimestamp) lastTimestamp = ts;
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTimestamp) / 1000));
  lastTimestamp = ts;
  globalTime += dt;

  stepShow(dt);
  fireworks.update(dt);

  const labelOpacity =
    appState === 'show' || appState === 'countdown' ? 0.28 : 0.72;
  fireworks.render(ctx, skyline, globalTime, labelOpacity);

  window.requestAnimationFrame(frame);
}

resizeCanvas();
syncUI();
window.requestAnimationFrame(frame);
