/**
 * Dual-city waterfront skyline renderer:
 * Left = Brisbane (Story Bridge + CBD)
 * Right = Shanghai (Oriental Pearl Tower + Lujiazui skyline)
 * Supports offscreen caching + dynamic firework sky/silhouette illumination.
 */

function createPrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export class SkylineRenderer {
  constructor() {
    this.width = 0;
    this.height = 0;
    this.layout = null;
    this.bgCanvas = document.createElement('canvas');
    this.bgCtx = this.bgCanvas.getContext('2d');
    this.cityCanvas = document.createElement('canvas');
    this.cityCtx = this.cityCanvas.getContext('2d');
    this.stars = this.#generateStars(150);
    this.windows = this.#generateWindowSeeds();
  }

  #generateStars(count) {
    const rand = createPrng(20262027);
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        nx: rand(),
        ny: rand() * 0.92,
        radius: 0.55 + rand() * 1.25,
        baseAlpha: 0.25 + rand() * 0.65,
        speed: 0.8 + rand() * 2.2,
        phase: rand() * Math.PI * 2,
        warmth: rand(),
      });
    }
    return stars;
  }

  #generateWindowSeeds() {
    const rand = createPrng(7072027);
    const seeds = [];
    for (let i = 0; i < 320; i++) {
      seeds.push({
        u: rand(),
        v: rand(),
        lit: rand() > 0.42,
        warm: rand() > 0.22,
      });
    }
    return seeds;
  }

  resize(layout) {
    if (
      this.layout &&
      this.width === layout.width &&
      this.height === layout.height
    ) {
      return;
    }
    this.width = layout.width;
    this.height = layout.height;
    this.layout = layout;

    this.bgCanvas.width = layout.width;
    this.bgCanvas.height = layout.horizonY;
    this.cityCanvas.width = layout.width;
    this.cityCanvas.height = layout.horizonY;

    this.#prerenderSkyBackdrop();
    this.#prerenderCities();
  }

  #prerenderSkyBackdrop() {
    const ctx = this.bgCtx;
    const { width, horizonY } = this.layout;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#030614');
    skyGrad.addColorStop(0.55, '#07112a');
    skyGrad.addColorStop(0.86, '#0d1b3a');
    skyGrad.addColorStop(1, '#14274c');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, horizonY);

    // Subtle atmospheric horizon band
    const haze = ctx.createRadialGradient(
      width * 0.5,
      horizonY,
      width * 0.05,
      width * 0.5,
      horizonY,
      width * 0.65
    );
    haze.addColorStop(0, 'rgba(64, 108, 178, 0.14)');
    haze.addColorStop(1, 'rgba(8, 16, 38, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, horizonY);
  }

  #prerenderCities() {
    const ctx = this.cityCtx;
    const { width, horizonY, brisbaneBox, shanghaiBox } = this.layout;
    ctx.clearRect(0, 0, width, horizonY);

    this.#drawBrisbaneSkyline(ctx, horizonY, brisbaneBox);
    this.#drawShanghaiSkyline(ctx, horizonY, shanghaiBox, width);
  }

  #drawBuildingWindows(ctx, x, y, w, h, seedOffset, tintCool = false) {
    ctx.save();
    const cols = Math.max(2, Math.floor(w / 6));
    const rows = Math.max(3, Math.floor(h / 9));
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const s = this.windows[(seedOffset + r * 17 + c * 31) % this.windows.length];
        if (!s.lit) continue;
        ctx.fillStyle = s.warm || !tintCool
          ? 'rgba(255, 214, 145, 0.42)'
          : 'rgba(170, 216, 255, 0.34)';
        ctx.fillRect(x + c * (w / cols), y + r * (h / rows), 2, 2.5);
      }
    }
    ctx.restore();
  }

  #drawBrisbaneSkyline(ctx, horizonY, box) {
    const b = box;
    const baseH = b.maxHeight;

    // Subtle Brisbane CBD cluster behind left side of Story Bridge
    const buildings = [
      { rx: 0.02, rw: 0.12, rh: 0.72, fill: '#060b1a' },
      { rx: 0.11, rw: 0.14, rh: 0.94, fill: '#081024' },
      { rx: 0.22, rw: 0.11, rh: 0.65, fill: '#060b1a' },
      { rx: 0.30, rw: 0.13, rh: 0.82, fill: '#091229' },
      { rx: 0.40, rw: 0.10, rh: 0.50, fill: '#070d1e' },
    ];

    buildings.forEach((bld, idx) => {
      const bx = b.x + bld.rx * b.width;
      const bw = Math.max(12, bld.rw * b.width);
      const bh = Math.round(bld.rh * baseH);
      const by = horizonY - bh;
      ctx.fillStyle = bld.fill;
      ctx.fillRect(bx, by, bw, bh);
      // Tapered crown on taller tower
      if (idx === 1) {
        ctx.fillRect(bx + bw * 0.25, by - bh * 0.08, bw * 0.5, bh * 0.08);
        ctx.fillRect(bx + bw * 0.47, by - bh * 0.16, 2, bh * 0.08);
      }
      this.#drawBuildingWindows(ctx, bx, by, bw, bh, idx * 43);
    });

    // Iconic Brisbane Story Bridge cantilever silhouette
    const cx = b.bridgeCenterX;
    const span = b.bridgeSpan;
    const bh = b.bridgeHeight;
    const leftX = cx - span * 0.48;
    const rightX = cx + span * 0.48;
    const deckY = horizonY - Math.round(bh * 0.28);
    const leftTowerX = cx - span * 0.21;
    const rightTowerX = cx + span * 0.21;
    const towerTopY = horizonY - bh;
    const midDipY = horizonY - Math.round(bh * 0.52);

    ctx.save();
    ctx.strokeStyle = '#0b142a';
    ctx.fillStyle = '#070d1d';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Bridge piers
    const pierW = Math.max(4, span * 0.025);
    ctx.fillRect(leftTowerX - pierW / 2, deckY, pierW, horizonY - deckY);
    ctx.fillRect(rightTowerX - pierW / 2, deckY, pierW, horizonY - deckY);

    // Bridge road deck
    ctx.lineWidth = Math.max(2.5, bh * 0.042);
    ctx.beginPath();
    ctx.moveTo(leftX, deckY);
    ctx.lineTo(rightX, deckY);
    ctx.stroke();

    // Cantilever top chords (A-frame peaks dipping smoothly at center)
    ctx.lineWidth = Math.max(2, bh * 0.032);
    ctx.beginPath();
    ctx.moveTo(leftX, deckY);
    ctx.lineTo(leftTowerX, towerTopY);
    ctx.quadraticCurveTo(cx, midDipY + bh * 0.08, rightTowerX, towerTopY);
    ctx.lineTo(rightX, deckY);
    ctx.stroke();

    // Towers
    ctx.lineWidth = Math.max(2.5, bh * 0.04);
    ctx.beginPath();
    ctx.moveTo(leftTowerX, deckY);
    ctx.lineTo(leftTowerX, towerTopY);
    ctx.moveTo(rightTowerX, deckY);
    ctx.lineTo(rightTowerX, towerTopY);
    ctx.stroke();

    // Steel truss lattice struts
    ctx.lineWidth = Math.max(1, bh * 0.015);
    const trussSteps = 10;
    ctx.beginPath();
    for (let i = 0; i <= trussSteps; i++) {
      const t = i / trussSteps;
      const sx = leftX + (rightX - leftX) * t;
      // Approximate top chord Y along span
      let topY;
      if (sx < leftTowerX) {
        const lt = (sx - leftX) / (leftTowerX - leftX);
        topY = deckY + (towerTopY - deckY) * lt;
      } else if (sx > rightTowerX) {
        const rt = (rightX - sx) / (rightX - rightTowerX);
        topY = deckY + (towerTopY - deckY) * rt;
      } else {
        const ct = (sx - leftTowerX) / (rightTowerX - leftTowerX);
        topY = towerTopY + Math.sin(ct * Math.PI) * (midDipY - towerTopY);
      }
      ctx.moveTo(sx, deckY);
      ctx.lineTo(sx, topY);
      if (i < trussSteps) {
        const nx = leftX + (rightX - leftX) * ((i + 1) / trussSteps);
        ctx.moveTo(sx, topY);
        ctx.lineTo(nx, deckY);
      }
    }
    ctx.stroke();

    // Warm subtle architectural bridge deck lights
    for (let i = 1; i < 14; i++) {
      const lx = leftX + (rightX - leftX) * (i / 14);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 206, 128, 0.72)' : 'rgba(130, 198, 255, 0.52)';
      ctx.beginPath();
      ctx.arc(lx, deckY - 1.5, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  #drawShanghaiSkyline(ctx, horizonY, box, totalWidth) {
    const s = box;
    const baseH = s.maxHeight;

    // Surrounding Pudong towers + Lujiazui supertall trio
    const shBuildings = [
      { rx: 0.08, rw: 0.11, rh: 0.48, fill: '#060b1a' },
      { rx: 0.21, rw: 0.12, rh: 0.62, fill: '#081024' },
      { rx: 0.78, rw: 0.11, rh: 0.52, fill: '#070d1f' },
      { rx: 0.89, rw: 0.11, rh: 0.40, fill: '#060b1a' },
    ];
    shBuildings.forEach((bld, idx) => {
      const bx = s.x + bld.rx * s.width;
      const bw = Math.max(10, bld.rw * s.width);
      const bh = Math.round(bld.rh * baseH);
      const by = horizonY - bh;
      ctx.fillStyle = bld.fill;
      ctx.fillRect(bx, by, bw, bh);
      this.#drawBuildingWindows(ctx, bx, by, bw, bh, 120 + idx * 37, true);
    });

    // Jin Mao Tower (stepped silhouette)
    const jmX = s.x + s.width * 0.64;
    const jmW = Math.max(14, s.width * 0.11);
    const jmH = Math.round(baseH * 0.72);
    ctx.fillStyle = '#070d1d';
    ctx.fillRect(jmX, horizonY - jmH, jmW, jmH);
    ctx.fillRect(jmX + jmW * 0.2, horizonY - jmH * 1.07, jmW * 0.6, jmH * 0.07);
    ctx.fillRect(jmX + jmW * 0.46, horizonY - jmH * 1.15, 2, jmH * 0.08);
    this.#drawBuildingWindows(ctx, jmX, horizonY - jmH, jmW, jmH, 211, true);

    // SWFC (bottle opener silhouette with glowing cutout)
    const swX = s.x + s.width * 0.48;
    const swW = Math.max(15, s.width * 0.12);
    const swH = Math.round(baseH * 0.84);
    const swTop = horizonY - swH;
    ctx.fillStyle = '#070d1d';
    ctx.beginPath();
    ctx.moveTo(swX, horizonY);
    ctx.lineTo(swX + swW * 0.12, swTop);
    ctx.lineTo(swX + swW * 0.88, swTop);
    ctx.lineTo(swX + swW, horizonY);
    ctx.closePath();
    ctx.fill();
    // Characteristic trapezoid sky-cutout near top
    ctx.fillStyle = '#0b1834';
    ctx.fillRect(swX + swW * 0.28, swTop + swH * 0.055, swW * 0.44, swH * 0.075);

    // Shanghai Tower (tall twisting taper)
    const stX = Math.min(totalWidth - 20, s.x + s.width * 0.33);
    const stW = Math.max(16, s.width * 0.14);
    const stH = Math.round(baseH * 0.98);
    const stTop = horizonY - stH;
    ctx.fillStyle = '#080f22';
    ctx.beginPath();
    ctx.moveTo(stX, horizonY);
    ctx.quadraticCurveTo(stX + stW * 0.05, horizonY - stH * 0.6, stX + stW * 0.22, stTop + 10);
    ctx.lineTo(stX + stW * 0.78, stTop);
    ctx.quadraticCurveTo(stX + stW * 0.96, horizonY - stH * 0.5, stX + stW, horizonY);
    ctx.closePath();
    ctx.fill();
    this.#drawBuildingWindows(ctx, stX + stW * 0.22, stTop + 16, stW * 0.56, stH - 20, 260, true);

    // Iconic Oriental Pearl Tower (centered at s.pearlX)
    const px = s.pearlX;
    const ph = s.pearlHeight;
    const lowerSphereY = horizonY - ph * 0.32;
    const upperSphereY = horizonY - ph * 0.67;
    const capsuleY = horizonY - ph * 0.82;
    const spireTopY = horizonY - ph;
    const rLower = Math.max(7, ph * 0.072);
    const rUpper = Math.max(5.5, ph * 0.052);
    const rCap = Math.max(2.6, ph * 0.022);

    ctx.save();
    ctx.strokeStyle = '#0a1228';
    ctx.fillStyle = '#091125';
    ctx.lineCap = 'round';

    // Tripod angled base legs
    ctx.lineWidth = Math.max(2.5, ph * 0.018);
    ctx.beginPath();
    ctx.moveTo(px - rLower * 1.9, horizonY);
    ctx.lineTo(px - rLower * 0.45, lowerSphereY);
    ctx.moveTo(px + rLower * 1.9, horizonY);
    ctx.lineTo(px + rLower * 0.45, lowerSphereY);
    ctx.moveTo(px, horizonY);
    ctx.lineTo(px, lowerSphereY);
    ctx.stroke();

    // Vertical columns connecting lower & upper spheres
    ctx.lineWidth = Math.max(1.8, ph * 0.012);
    ctx.beginPath();
    ctx.moveTo(px - rUpper * 0.55, lowerSphereY);
    ctx.lineTo(px - rUpper * 0.48, upperSphereY);
    ctx.moveTo(px, lowerSphereY);
    ctx.lineTo(px, upperSphereY);
    ctx.moveTo(px + rUpper * 0.55, lowerSphereY);
    ctx.lineTo(px + rUpper * 0.48, upperSphereY);
    ctx.stroke();

    // Upper shaft & spire
    ctx.lineWidth = Math.max(2, ph * 0.014);
    ctx.beginPath();
    ctx.moveTo(px, upperSphereY);
    ctx.lineTo(px, capsuleY);
    ctx.stroke();

    ctx.lineWidth = Math.max(1.4, ph * 0.008);
    ctx.beginPath();
    ctx.moveTo(px, capsuleY);
    ctx.lineTo(px, spireTopY);
    ctx.stroke();

    // Spheres
    ctx.fillStyle = '#0c1630';
    ctx.beginPath();
    ctx.arc(px, lowerSphereY, rLower, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, upperSphereY, rUpper, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, capsuleY, rCap, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm-rose & pearl accent rings on spheres
    ctx.strokeStyle = 'rgba(244, 154, 194, 0.58)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(px, lowerSphereY, rLower * 0.92, -0.3, Math.PI + 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, upperSphereY, rUpper * 0.9, -0.3, Math.PI + 0.3);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draws sky, twinkling stars, explosion illumination, city silhouettes, and labels.
   */
  renderSkyAndCities(ctx, time, flashes, labelOpacity = 0.72) {
    if (!this.layout) return;
    const { width, horizonY, shanghaiBox, brisbaneBox, isCompact } = this.layout;

    // 1. Cached deep sky gradient
    ctx.drawImage(this.bgCanvas, 0, 0);

    // 2. Twinkling stars
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      const twinkle = 0.55 + 0.45 * Math.sin(time * st.speed + st.phase);
      const alpha = st.baseAlpha * twinkle;
      const sx = st.nx * width;
      const sy = st.ny * horizonY;
      ctx.fillStyle =
        st.warmth > 0.72
          ? `rgba(255, 236, 200, ${alpha.toFixed(3)})`
          : `rgba(218, 232, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, st.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Real-time atmospheric sky glow from active firework bursts
    if (flashes && flashes.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < flashes.length; i++) {
        const f = flashes[i];
        if (f.alpha <= 0.01) continue;
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
        grad.addColorStop(0, `hsla(${f.hue}, 90%, 72%, ${(f.alpha * 0.34).toFixed(3)})`);
        grad.addColorStop(0.45, `hsla(${f.hue}, 85%, 54%, ${(f.alpha * 0.14).toFixed(3)})`);
        grad.addColorStop(1, `hsla(${f.hue}, 80%, 40%, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Cached Brisbane & Shanghai skyline silhouettes
    ctx.drawImage(this.cityCanvas, 0, 0);

    // Pulsing aviation beacon atop Oriental Pearl Tower
    const beaconPulse = 0.45 + 0.55 * Math.sin(time * 2.6);
    const spireTopY = horizonY - shanghaiBox.pearlHeight;
    ctx.fillStyle = `rgba(255, 108, 128, ${(0.4 + 0.55 * beaconPulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(shanghaiBox.pearlX, spireTopY, isCompact ? 1.8 : 2.3, 0, Math.PI * 2);
    ctx.fill();

    // 5. Subtle shoreline coordinates (faded down during main show)
    if (labelOpacity > 0.02) {
      ctx.save();
      ctx.font = isCompact
        ? '600 9px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        : '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textBaseline = 'bottom';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(3, 6, 20, ${(labelOpacity * 0.9).toFixed(3)})`;
      ctx.fillStyle = `rgba(210, 224, 250, ${labelOpacity.toFixed(3)})`;
      ctx.strokeText('BRISBANE', brisbaneBox.bridgeCenterX, horizonY - 5);
      ctx.fillText('BRISBANE', brisbaneBox.bridgeCenterX, horizonY - 5);
      ctx.strokeText('SHANGHAI', shanghaiBox.pearlX, horizonY - 5);
      ctx.fillText('SHANGHAI', shanghaiBox.pearlX, horizonY - 5);
      ctx.restore();
    }
  }
}
