/**
 * Offscreen text rasterizer that converts sky captions into crisp particle
 * coordinates with automatic multi-line wrapping for narrow viewports.
 */

/**
 * Splits a multi-word phrase into balanced lines when exceeding maxLineChars.
 * @param {string} text
 * @param {number} maxLineChars
 * @returns {string[]}
 */
export function splitBalancedLines(text, maxLineChars = 16) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  if (raw.includes('\n')) {
    return raw
      .split(/\n+/)
      .map((l) => l.trim().replace(/\s+/g, ' '))
      .filter(Boolean);
  }

  const normalized = raw.replace(/\s+/g, ' ');
  if (normalized.length <= maxLineChars || !normalized.includes(' ')) {
    return [normalized];
  }

  const words = normalized.split(' ');

  // Prefer natural left-to-right greedy split into 2 lines when line 1 fits
  // maxLineChars and line 2 is at least 5 chars and also fits maxLineChars.
  let line1 = '';
  let splitIdx = 0;
  for (let i = 0; i < words.length; i++) {
    const candidate = line1 ? `${line1} ${words[i]}` : words[i];
    if (candidate.length <= maxLineChars) {
      line1 = candidate;
      splitIdx = i + 1;
    } else {
      break;
    }
  }
  if (splitIdx > 0 && splitIdx < words.length) {
    const line2 = words.slice(splitIdx).join(' ');
    if (line2.length <= maxLineChars && line2.length >= 5) {
      return [line1, line2];
    }
  }

  let bestSplit = -1;
  let bestDiff = Infinity;

  for (let i = 1; i < words.length; i++) {
    const left = words.slice(0, i).join(' ');
    const right = words.slice(i).join(' ');
    const maxLen = Math.max(left.length, right.length);
    const diff = Math.abs(left.length - right.length) + (maxLen > maxLineChars ? 10 : 0);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestSplit = i;
    }
  }

  if (bestSplit <= 0) return [normalized];
  return [
    words.slice(0, bestSplit).join(' '),
    words.slice(bestSplit).join(' '),
  ];
}

/**
 * Rasterizes text onto a temporary 2D canvas and samples spark target coords.
 * Browser-only function (uses document.createElement('canvas')).
 */
export function rasterizeSkyText(text, width, horizonY, options = {}) {
  const {
    maxParticles = 460,
    centerX = width * 0.5,
    centerY = horizonY * 0.38,
    baseFontSize = null,
  } = options;

  const isCompact = width < 640;
  const maxLineChars = isCompact ? 14 : 26;
  const lines = splitBalancedLines(text, maxLineChars);
  if (lines.length === 0) return [];

  const maxLineLen = Math.max(...lines.map((l) => l.length));
  const maxTextWidth = width * (isCompact ? 0.88 : 0.82);
  const maxTextHeight = horizonY * 0.44;

  let fontSize =
    baseFontSize ||
    Math.round(
      Math.min(
        isCompact ? 54 : 96,
        (maxTextWidth / Math.max(1, maxLineLen * 0.62)),
        (maxTextHeight / Math.max(1, lines.length * 1.28))
      )
    );
  fontSize = Math.max(24, fontSize);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const fontFamily =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

  const applyFont = (sz) => {
    ctx.font = `700 ${sz}px ${fontFamily}`;
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = `${Math.max(2, Math.round(sz * 0.06))}px`;
    }
  };

  // Shrink font if actual rendered line width exceeds safe horizontal width
  while (fontSize > 20) {
    applyFont(fontSize);
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
    if (widest <= maxTextWidth) break;
    fontSize -= 2;
  }

  const lineHeight = Math.round(fontSize * 1.32);
  const padX = 20;
  const padY = 16;
  applyFont(fontSize);
  const widestLine = Math.max(...lines.map((line) => ctx.measureText(line).width));

  canvas.width = Math.max(32, Math.ceil(widestLine + padX * 2));
  canvas.height = Math.max(32, Math.ceil(lines.length * lineHeight + padY * 2));

  applyFont(fontSize);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';

  lines.forEach((line, idx) => {
    const ly = padY + (idx + 0.5) * lineHeight;
    ctx.fillText(line, canvas.width / 2, ly);
  });

  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const rawPoints = [];
  const initialStep = isCompact ? 2 : 3;

  for (let y = 0; y < canvas.height; y += initialStep) {
    for (let x = 0; x < canvas.width; x += initialStep) {
      const alpha = imgData[(y * canvas.width + x) * 4 + 3];
      if (alpha > 155) {
        rawPoints.push({
          x: centerX + (x - canvas.width / 2),
          y: centerY + (y - canvas.height / 2),
        });
      }
    }
  }

  if (rawPoints.length <= maxParticles) {
    return rawPoints;
  }

  // Deterministic stride downsample so letter shapes remain crisp and even
  const sampled = [];
  const stride = rawPoints.length / maxParticles;
  for (let i = 0; i < maxParticles; i++) {
    sampled.push(rawPoints[Math.floor(i * stride)]);
  }
  return sampled;
}
