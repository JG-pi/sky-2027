/**
 * Pure launch, layout, and wish sanitization logic for Sky 2027.
 * Kept dependency-free so Node tests can verify behavior directly.
 */

export const SHELL_TYPES = [
  'willow',
  'chrysanthemum',
  'peony',
  'ring',
  'crossette',
  'starburst',
];

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Returns the canonical shoreline launch X coordinate for a given city.
 * @param {'brisbane'|'shanghai'} shore
 * @param {number} width
 */
export function getShoreOriginX(shore, width) {
  return shore === 'brisbane' ? width * 0.16 : width * 0.84;
}

/**
 * Resolves click/tap normalized X position into shoreline launch origin(s).
 * - Left band (< 0.35): Brisbane shore
 * - Right band (> 0.65): Shanghai shore
 * - Center band [0.35, 0.65]: synchronized dual-shore launch
 * @param {number} normX
 * @param {number} width
 * @param {number} horizonY
 */
export function resolveLaunchOrigins(normX, width, horizonY) {
  const nx = clamp(Number.isFinite(normX) ? normX : 0.5, 0, 1);

  if (nx < 0.35) {
    return {
      mode: 'brisbane',
      origins: [
        {
          shore: 'brisbane',
          x: getShoreOriginX('brisbane', width),
          y: horizonY,
          pan: -0.68,
        },
      ],
    };
  }

  if (nx > 0.65) {
    return {
      mode: 'shanghai',
      origins: [
        {
          shore: 'shanghai',
          x: getShoreOriginX('shanghai', width),
          y: horizonY,
          pan: 0.68,
        },
      ],
    };
  }

  return {
    mode: 'dual',
    origins: [
      {
        shore: 'brisbane',
        x: getShoreOriginX('brisbane', width),
        y: horizonY,
        pan: -0.68,
      },
      {
        shore: 'shanghai',
        x: getShoreOriginX('shanghai', width),
        y: horizonY,
        pan: 0.68,
      },
    ],
  };
}

/**
 * Sanitizes custom user wish text for sky particle bursts or wishing lanterns.
 * Trims, removes control characters, collapses whitespace, and caps length.
 */
export function sanitizeWishText(raw, maxLen = 24) {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned.slice(0, maxLen).trim();
}

/**
 * Computes responsive viewport layout metrics for both widescreen desktop
 * and narrow mobile viewports (e.g. 390x844).
 */
export function computeViewportLayout(width, height) {
  const w = Math.max(1, Number(width) || 1);
  const h = Math.max(1, Number(height) || 1);
  const isCompact = w < 640;
  const horizonY = Math.round(h * 0.76);
  const waterHeight = Math.max(1, h - horizonY);

  const brisbaneBox = isCompact
    ? {
        x: 0,
        width: Math.round(w * 0.45),
        maxHeight: Math.round(Math.min(horizonY * 0.22, 130)),
        bridgeCenterX: Math.round(w * 0.21),
        bridgeSpan: Math.round(w * 0.36),
        bridgeHeight: Math.round(Math.min(horizonY * 0.145, 92)),
      }
    : {
        x: 0,
        width: Math.round(w * 0.40),
        maxHeight: Math.round(Math.min(horizonY * 0.30, 195)),
        bridgeCenterX: Math.round(w * 0.195),
        bridgeSpan: Math.round(Math.min(w * 0.25, 360)),
        bridgeHeight: Math.round(Math.min(horizonY * 0.20, 135)),
      };

  const shanghaiBox = isCompact
    ? {
        x: Math.round(w * 0.55),
        width: Math.round(w * 0.45),
        maxHeight: Math.round(Math.min(horizonY * 0.32, 200)),
        pearlX: Math.round(w * 0.78),
        pearlHeight: Math.round(Math.min(horizonY * 0.30, 185)),
      }
    : {
        x: Math.round(w * 0.60),
        width: Math.round(w * 0.40),
        maxHeight: Math.round(Math.min(horizonY * 0.44, 285)),
        pearlX: Math.round(w * 0.805),
        pearlHeight: Math.round(Math.min(horizonY * 0.40, 265)),
      };

  const skySafeRect = {
    minX: Math.round(w * 0.08),
    maxX: Math.round(w * 0.92),
    minY: Math.round(h * 0.10),
    maxY: Math.round(horizonY * 0.72),
  };

  return {
    width: w,
    height: h,
    isCompact,
    horizonY,
    waterHeight,
    brisbaneBox,
    shanghaiBox,
    skySafeRect,
  };
}
