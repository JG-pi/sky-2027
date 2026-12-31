/**
 * High-framerate 2D Canvas firework & lantern simulation engine with
 * pre-rendered glow sprites and real-time rippling waterfront reflection.
 */

import { getShoreOriginX } from './LaunchLogic.js';
import { rasterizeSkyText } from './TextRasterizer.js';

export const PALETTES = {
  gold: { hue: 42, sat: 94, light: 66 },
  amber: { hue: 28, sat: 95, light: 62 },
  platinum: { hue: 46, sat: 45, light: 86 },
  sapphire: { hue: 206, sat: 92, light: 66 },
  emerald: { hue: 164, sat: 84, light: 60 },
  rose: { hue: 342, sat: 88, light: 68 },
  violet: { hue: 274, sat: 85, light: 70 },
  coral: { hue: 12, sat: 92, light: 66 },
};

const PALETTE_KEYS = Object.keys(PALETTES);

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function createGlowSprite(hue, sat, light, size = 48) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const half = size / 2;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, `hsla(${hue}, ${Math.min(100, sat + 5)}%, 95%, 1)`);
  g.addColorStop(0.22, `hsla(${hue}, ${sat}%, ${light}%, 0.85)`);
  g.addColorStop(0.55, `hsla(${hue}, ${sat}%, ${Math.max(30, light - 14)}%, 0.25)`);
  g.addColorStop(1, `hsla(${hue}, ${sat}%, 30%, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export class FireworkEngine {
  constructor(audioCallbacks = {}) {
    this.rockets = [];
    this.particles = [];
    this.lanterns = [];
    this.flashes = [];
    this.sprites = new Map();
    this.audio = audioCallbacks;

    // Offscreen scene buffer above horizon for fast, accurate water reflection
    this.sceneBuffer = document.createElement('canvas');
    this.sceneCtx = this.sceneBuffer.getContext('2d');

    this.#initSprites();
  }

  #initSprites() {
    for (const [name, p] of Object.entries(PALETTES)) {
      this.sprites.set(name, createGlowSprite(p.hue, p.sat, p.light, 48));
    }
  }

  #pickPalette(name) {
    if (name && PALETTES[name]) {
      return { key: name, ...PALETTES[name] };
    }
    const key = PALETTE_KEYS[Math.floor(Math.random() * PALETTE_KEYS.length)];
    return { key, ...PALETTES[key] };
  }

  resize(layout) {
    this.layout = layout;
    if (
      this.sceneBuffer.width !== layout.width ||
      this.sceneBuffer.height !== layout.horizonY
    ) {
      this.sceneBuffer.width = layout.width;
      this.sceneBuffer.height = layout.horizonY;
    }
  }

  clear() {
    this.rockets = [];
    this.particles = [];
    this.lanterns = [];
    this.flashes = [];
  }

  /**
   * Launches a shell from (originX, horizonY) toward (targetX, targetY).
   */
  launchShell({
    originX,
    targetX,
    targetY,
    shellType = 'peony',
    palette = 'gold',
    scale = 1,
    silentLaunch = false,
  }) {
    if (!this.layout) return;
    const { horizonY, width } = this.layout;
    const pal = this.#pickPalette(palette);

    const startY = horizonY - 2;
    const dx = targetX - originX;
    const dy = targetY - startY; // negative
    const flightTime = randRange(0.76, 1.02);
    const gravity = 280;

    // Solve projectile kinematics so rocket peaks smoothly right at (targetX, targetY)
    const vx = dx / flightTime;
    const vy = (dy - 0.5 * gravity * flightTime * flightTime) / flightTime;

    this.rockets.push({
      x: originX,
      y: startY,
      prevX: originX,
      prevY: startY,
      vx,
      vy,
      gravity,
      age: 0,
      flightTime,
      targetX,
      targetY,
      shellType,
      palette: pal,
      scale,
      kind: 'shell',
    });

    if (!silentLaunch && this.audio.onLaunch) {
      const pan = Math.max(-0.9, Math.min(0.9, (originX / width) * 2 - 1));
      this.audio.onLaunch(pan, scale);
    }
  }

  /**
   * Launches carrier rockets to burst into sparkling sky typography.
   */
  launchTextBurst({
    text,
    centerX,
    centerY,
    palette = 'gold',
    maxParticles = 440,
    dualCarrier = true,
  }) {
    if (!this.layout) return;
    const { width, horizonY } = this.layout;
    const points = rasterizeSkyText(text, width, horizonY, {
      centerX,
      centerY,
      maxParticles,
    });
    if (points.length === 0) return;

    const pal = this.#pickPalette(palette);
    const origins = dualCarrier
      ? [getShoreOriginX('brisbane', width), getShoreOriginX('shanghai', width)]
      : [centerX];

    origins.forEach((ox, idx) => {
      const flightTime = 0.88;
      const gravity = 270;
      const startY = horizonY - 2;
      const vx = (centerX - ox) / flightTime;
      const vy = (centerY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

      this.rockets.push({
        x: ox,
        y: startY,
        prevX: ox,
        prevY: startY,
        vx,
        vy,
        gravity,
        age: 0,
        flightTime,
        targetX: centerX,
        targetY: centerY,
        palette: pal,
        kind: 'text',
        points: idx === 0 ? points : null, // Only primary carrier spawns the text points
      });

      if (this.audio.onLaunch) {
        const pan = Math.max(-0.9, Math.min(0.9, (ox / width) * 2 - 1));
        this.audio.onLaunch(pan, 1.15);
      }
    });
  }

  /**
   * Releases a glowing warm wishing lantern rising gently from the waterfront.
   */
  launchLantern(wishText = '', normX = 0.5) {
    if (!this.layout) return;
    const { width, horizonY, isCompact } = this.layout;
    const x = Math.max(width * 0.14, Math.min(width * 0.86, width * normX));
    this.lanterns.push({
      x,
      y: horizonY - 8,
      baseX: x,
      vy: -randRange(32, 44),
      swayAmp: randRange(10, 22),
      swayFreq: randRange(0.7, 1.15),
      phase: randRange(0, Math.PI * 2),
      size: isCompact ? randRange(13, 16) : randRange(16, 21),
      age: 0,
      maxAge: 18,
      text: wishText,
    });
  }

  #burstShell(rocket) {
    const { x, y, shellType, palette, scale } = rocket;
    const { width, isCompact } = this.layout;
    const baseScale = (isCompact ? 0.72 : 1) * scale;
    const pan = Math.max(-0.9, Math.min(0.9, (x / width) * 2 - 1));

    this.flashes.push({
      x,
      y,
      hue: palette.hue,
      radius: (isCompact ? 190 : 300) * scale,
      alpha: 0.95,
      decay: 2.2,
    });

    const resolvedType =
      shellType === 'random'
        ? ['willow', 'chrysanthemum', 'peony', 'ring', 'crossette', 'starburst'][
            Math.floor(Math.random() * 6)
          ]
        : shellType;

    let hasCrackle = false;

    if (resolvedType === 'willow') {
      const count = Math.round(92 * scale);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + randRange(-0.04, 0.04);
        const speed = randRange(80, 200) * baseScale;
        this.#spawnParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 112,
          drag: 0.978,
          life: randRange(2.3, 3.3),
          size: randRange(2.0, 3.2),
          paletteKey: i % 5 === 0 ? 'amber' : palette.key,
          trailLen: 8,
          strobe: false,
        });
      }
    } else if (resolvedType === 'chrysanthemum') {
      hasCrackle = true;
      const count = Math.round(108 * scale);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + randRange(-0.03, 0.03);
        const speed = randRange(170, 265) * baseScale;
        this.#spawnParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 90,
          drag: 0.968,
          life: randRange(1.5, 2.25),
          size: randRange(2.2, 3.4),
          paletteKey: i % 4 === 0 ? 'platinum' : palette.key,
          trailLen: 6,
          strobe: i % 6 === 0,
        });
      }
    } else if (resolvedType === 'ring') {
      const count = Math.round(78 * scale);
      const tilt = randRange(-0.52, 0.52);
      const squish = randRange(0.45, 0.75);
      const ringSpeed = 205 * baseScale;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count;
        const rx = Math.cos(a) * ringSpeed;
        const ry = Math.sin(a) * ringSpeed * squish;
        const vx = rx * Math.cos(tilt) - ry * Math.sin(tilt);
        const vy = rx * Math.sin(tilt) + ry * Math.cos(tilt);
        this.#spawnParticle({
          x,
          y,
          vx,
          vy,
          gravity: 72,
          drag: 0.965,
          life: randRange(1.4, 2.0),
          size: randRange(2.4, 3.4),
          paletteKey: palette.key,
          trailLen: 4,
        });
      }
      // Bright inner core
      for (let i = 0; i < 24; i++) {
        const a = randRange(0, Math.PI * 2);
        const sp = randRange(35, 95) * baseScale;
        this.#spawnParticle({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          gravity: 65,
          drag: 0.96,
          life: randRange(0.85, 1.3),
          size: randRange(2.0, 2.8),
          paletteKey: 'platinum',
          trailLen: 3,
        });
      }
    } else if (resolvedType === 'crossette') {
      hasCrackle = true;
      const count = Math.round(22 * scale);
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + randRange(-0.08, 0.08);
        const sp = randRange(165, 225) * baseScale;
        this.#spawnParticle({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          gravity: 78,
          drag: 0.972,
          life: randRange(0.55, 0.72),
          size: 3.6,
          paletteKey: palette.key,
          trailLen: 5,
          splitOnEnd: true,
        });
      }
    } else if (resolvedType === 'starburst') {
      hasCrackle = true;
      const points = 5;
      const count = Math.round(95 * scale);
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count;
        const starFactor = 0.58 + 0.42 * Math.cos(a * points);
        const sp = (115 + 145 * starFactor) * baseScale;
        this.#spawnParticle({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          gravity: 74,
          drag: 0.967,
          life: randRange(1.4, 2.1),
          size: randRange(2.2, 3.3),
          paletteKey: i % 3 === 0 ? 'platinum' : palette.key,
          trailLen: 4,
          strobe: true,
        });
      }
    } else {
      // Peony default
      const count = Math.round(88 * scale);
      for (let i = 0; i < count; i++) {
        const a = randRange(0, Math.PI * 2);
        const sp = randRange(70, 235) * baseScale;
        this.#spawnParticle({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          gravity: 85,
          drag: 0.966,
          life: randRange(1.3, 1.95),
          size: randRange(2.1, 3.2),
          paletteKey: i % 7 === 0 ? 'platinum' : palette.key,
          trailLen: 3,
        });
      }
    }

    if (this.audio.onBurst) {
      this.audio.onBurst(pan, scale, hasCrackle);
    }
  }

  #burstText(rocket) {
    const { x, y, palette, points } = rocket;
    const { width, isCompact } = this.layout;
    const pan = Math.max(-0.9, Math.min(0.9, (x / width) * 2 - 1));

    this.flashes.push({
      x,
      y,
      hue: palette.hue,
      radius: isCompact ? 220 : 360,
      alpha: 1.0,
      decay: 1.8,
    });

    if (!points) {
      if (this.audio.onBurst) this.audio.onBurst(pan, 1.15, false);
      return;
    }

    const isDensePhrase = points.length > 320;
    const sparkSize = isDensePhrase
      ? (isCompact ? 1.35 : 1.75)
      : (isCompact ? 1.8 : 2.35);

    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      const angle = Math.atan2(pt.y - y, pt.x - x);
      this.particles.push({
        kind: 'textSpark',
        x,
        y,
        prevX: x,
        prevY: y,
        originX: x,
        originY: y,
        targetX: pt.x,
        targetY: pt.y,
        vx: Math.cos(angle) * 24,
        vy: Math.sin(angle) * 24,
        age: 0,
        life: randRange(3.6, 4.4),
        size: sparkSize,
        paletteKey: i % 4 === 0 ? 'platinum' : palette.key,
        phase: randRange(0, Math.PI * 2),
      });
    }

    if (this.audio.onTextReveal) {
      this.audio.onTextReveal(pan);
    } else if (this.audio.onBurst) {
      this.audio.onBurst(pan, 1.25, true);
    }
  }

  #spawnParticle(cfg) {
    this.particles.push({
      kind: 'spark',
      x: cfg.x,
      y: cfg.y,
      prevX: cfg.x,
      prevY: cfg.y,
      vx: cfg.vx,
      vy: cfg.vy,
      gravity: cfg.gravity ?? 85,
      drag: cfg.drag ?? 0.968,
      age: 0,
      life: cfg.life ?? 1.6,
      size: cfg.size ?? 2.4,
      paletteKey: cfg.paletteKey || 'gold',
      trailLen: cfg.trailLen ?? 4,
      history: [{ x: cfg.x, y: cfg.y }],
      strobe: Boolean(cfg.strobe),
      splitOnEnd: Boolean(cfg.splitOnEnd),
      phase: randRange(0, Math.PI * 2),
    });
  }

  update(dt) {
    if (!this.layout) return;
    const stepDragPower = dt * 60;

    // 1. Update ascending rockets
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.prevX = r.x;
      r.prevY = r.y;
      r.age += dt;
      r.vy += r.gravity * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;

      if (Math.random() < 0.72) {
        this.#spawnParticle({
          x: r.x + randRange(-1.5, 1.5),
          y: r.y + randRange(-1.5, 1.5),
          vx: -r.vx * 0.08 + randRange(-14, 14),
          vy: -r.vy * 0.06 + randRange(8, 28),
          gravity: 55,
          drag: 0.93,
          life: randRange(0.18, 0.34),
          size: 1.7,
          paletteKey: 'amber',
          trailLen: 2,
        });
      }

      if (r.age >= r.flightTime) {
        if (r.kind === 'text') {
          this.#burstText(r);
        } else {
          this.#burstShell(r);
        }
        this.rockets.splice(i, 1);
      }
    }

    // 2. Update explosion & text particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        if (p.splitOnEnd) {
          for (let k = 0; k < 4; k++) {
            const sa = (Math.PI / 2) * k + randRange(-0.2, 0.2);
            const sp = randRange(75, 115);
            this.#spawnParticle({
              x: p.x,
              y: p.y,
              vx: p.vx * 0.25 + Math.cos(sa) * sp,
              vy: p.vy * 0.25 + Math.sin(sa) * sp,
              gravity: 95,
              drag: 0.96,
              life: randRange(0.75, 1.15),
              size: 2.1,
              paletteKey: k % 2 === 0 ? 'platinum' : p.paletteKey,
              trailLen: 4,
              strobe: true,
            });
          }
        }
        this.particles.splice(i, 1);
        continue;
      }

      p.prevX = p.x;
      p.prevY = p.y;

      if (p.kind === 'textSpark') {
        const settleEnd = 0.42;
        if (p.age < settleEnd) {
          const t = 1 - Math.pow(1 - p.age / settleEnd, 3);
          p.x = p.originX + (p.targetX - p.originX) * t;
          p.y = p.originY + (p.targetY - p.originY) * t;
        } else {
          const driftTime = p.age - settleEnd;
          p.x = p.targetX + Math.sin(driftTime * 1.4 + p.phase) * 1.2;
          p.y = p.targetY + driftTime * driftTime * 4.2;
        }
      } else {
        const damp = Math.pow(p.drag, stepDragPower);
        p.vx *= damp;
        p.vy = p.vy * damp + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        p.history.push({ x: p.x, y: p.y });
        if (p.history.length > p.trailLen) {
          p.history.shift();
        }
      }
    }

    // 3. Update wishing lanterns
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.age += dt;
      l.y += l.vy * dt;
      l.x = l.baseX + Math.sin(l.age * l.swayFreq + l.phase) * l.swayAmp;
      if (l.age >= l.maxAge || l.y < -40) {
        this.lanterns.splice(i, 1);
      }
    }

    // 4. Update sky illumination flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.alpha -= f.decay * dt;
      if (f.alpha <= 0) {
        this.flashes.splice(i, 1);
      }
    }
  }

  #drawSkyParticlesAndLanterns(ctx, time) {
    // Draw lanterns behind burst glare
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const fadeIn = Math.min(1, l.age / 0.8);
      const fadeOut = Math.max(0, Math.min(1, (l.maxAge - l.age) / 2.2));
      const alpha = fadeIn * fadeOut;
      if (alpha <= 0.01) continue;

      const flicker = 0.88 + 0.12 * Math.sin(time * 9 + l.phase);
      const w = l.size;
      const h = l.size * 1.38;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(l.x, l.y);
      ctx.rotate(Math.cos(l.age * l.swayFreq + l.phase) * 0.06);

      // Soft warm halo
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, h * 1.6);
      halo.addColorStop(0, `rgba(255, 198, 108, ${(0.36 * flicker).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, h * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Paper lantern silhouette
      const bodyGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      bodyGrad.addColorStop(0, '#c85a1c');
      bodyGrad.addColorStop(0.55, '#f28c28');
      bodyGrad.addColorStop(1, '#ffe39f');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.34, h * 0.48);
      ctx.quadraticCurveTo(-w * 0.62, -h * 0.12, -w * 0.42, -h * 0.44);
      ctx.quadraticCurveTo(0, -h * 0.56, w * 0.42, -h * 0.44);
      ctx.quadraticCurveTo(w * 0.62, -h * 0.12, w * 0.34, h * 0.48);
      ctx.closePath();
      ctx.fill();

      // Inner candle ember
      ctx.fillStyle = `rgba(255, 250, 224, ${(0.95 * flicker).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, h * 0.33, w * 0.16, 0, Math.PI * 2);
      ctx.fill();

      // Optional short wish caption underneath
      if (l.text) {
        ctx.font = '500 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(255, 238, 206, 0.85)';
        ctx.fillText(l.text, 0, h * 0.62);
      }
      ctx.restore();
    }

    // Draw ascending rockets and additive firework particles
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < this.rockets.length; i++) {
      const r = this.rockets[i];
      ctx.strokeStyle = 'rgba(255, 224, 158, 0.85)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(r.prevX, r.prevY);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();

      const sprite = this.sprites.get('amber');
      if (sprite) {
        ctx.drawImage(sprite, r.x - 10, r.y - 10, 20, 20);
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const progress = p.age / p.life;
      let alpha = Math.max(0, 1 - Math.pow(progress, 1.45));
      if (p.strobe && progress > 0.38) {
        alpha *= 0.35 + 0.65 * Math.abs(Math.sin(p.age * 28 + p.phase));
      }
      if (p.kind === 'textSpark') {
        const tw = 0.72 + 0.28 * Math.sin(p.age * 16 + p.phase);
        alpha *= tw;
      }
      if (alpha <= 0.015) continue;

      const pal = PALETTES[p.paletteKey] || PALETTES.gold;

      if (p.kind === 'spark' && p.history.length >= 2) {
        ctx.strokeStyle = `hsla(${pal.hue}, ${pal.sat}%, ${pal.light}%, ${(alpha * 0.58).toFixed(3)})`;
        ctx.lineWidth = Math.max(1, p.size * 0.65);
        ctx.beginPath();
        ctx.moveTo(p.history[0].x, p.history[0].y);
        for (let k = 1; k < p.history.length; k++) {
          ctx.lineTo(p.history[k].x, p.history[k].y);
        }
        ctx.stroke();
      }

      const sprite = this.sprites.get(p.paletteKey) || this.sprites.get('gold');
      const glowScale = p.kind === 'textSpark' ? 3.2 : 5.2;
      const glowDiameter = p.size * glowScale;
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        sprite,
        p.x - glowDiameter * 0.5,
        p.y - glowDiameter * 0.5,
        glowDiameter,
        glowDiameter
      );
      if (p.kind === 'textSpark') {
        ctx.fillStyle = `rgba(255, 252, 240, ${(alpha * 0.85).toFixed(3)})`;
        ctx.fillRect(p.x - 0.75, p.y - 0.75, 1.5, 1.5);
      }
    }

    ctx.restore();
  }

  /**
   * Renders sky + cities + fireworks onto an offscreen sky buffer, blits to main
   * canvas, then renders animated sinusoidal water reflections below horizonY.
   */
  render(mainCtx, skylineRenderer, time, labelOpacity) {
    if (!this.layout) return;
    const { width, height, horizonY, waterHeight } = this.layout;
    const sctx = this.sceneCtx;

    // 1. Compose complete sky scene into offscreen buffer
    skylineRenderer.renderSkyAndCities(sctx, time, this.flashes, labelOpacity);
    this.#drawSkyParticlesAndLanterns(sctx, time);

    // 2. Blit sky directly above horizonY
    mainCtx.clearRect(0, 0, width, height);
    mainCtx.drawImage(this.sceneBuffer, 0, 0);

    // 3. Render real-time rippled water reflection below horizonY
    const stripH = 3;
    mainCtx.save();
    for (let dy = 0; dy < waterHeight; dy += stripH) {
      const sy = Math.max(0, horizonY - 1 - Math.round(dy * 1.15));
      if (sy <= 0) break;
      const sh = Math.min(stripH, sy);
      const wave =
        Math.sin(dy * 0.16 - time * 2.5) * (1.2 + dy * 0.045) +
        Math.cos(dy * 0.07 + time * 1.4) * 0.8;

      mainCtx.globalAlpha = Math.max(0.18, 0.72 - (dy / waterHeight) * 0.42);
      mainCtx.drawImage(
        this.sceneBuffer,
        0,
        sy,
        width,
        sh,
        wave,
        horizonY + dy,
        width,
        stripH + 0.5
      );
    }
    mainCtx.restore();

    // 4. Deep midnight water surface gradient & subtle shoreline highlight
    const waterTint = mainCtx.createLinearGradient(0, horizonY, 0, height);
    waterTint.addColorStop(0, 'rgba(6, 14, 34, 0.42)');
    waterTint.addColorStop(0.5, 'rgba(4, 10, 26, 0.62)');
    waterTint.addColorStop(1, 'rgba(2, 6, 16, 0.84)');
    mainCtx.fillStyle = waterTint;
    mainCtx.fillRect(0, horizonY, width, waterHeight);

    mainCtx.fillStyle = 'rgba(135, 175, 235, 0.16)';
    mainCtx.fillRect(0, horizonY, width, 1);
  }
}
