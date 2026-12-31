import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveLaunchOrigins,
  sanitizeWishText,
  computeViewportLayout,
} from '../src/engine/LaunchLogic.js';
import { splitBalancedLines } from '../src/engine/TextRasterizer.js';

test('resolveLaunchOrigins maps left, center, and right regions accurately', () => {
  const width = 1000;
  const horizonY = 760;

  const left = resolveLaunchOrigins(0.2, width, horizonY);
  assert.equal(left.mode, 'brisbane');
  assert.equal(left.origins.length, 1);
  assert.equal(left.origins[0].shore, 'brisbane');
  assert.ok(left.origins[0].pan < 0);

  const right = resolveLaunchOrigins(0.85, width, horizonY);
  assert.equal(right.mode, 'shanghai');
  assert.equal(right.origins.length, 1);
  assert.equal(right.origins[0].shore, 'shanghai');
  assert.ok(right.origins[0].pan > 0);

  const center = resolveLaunchOrigins(0.5, width, horizonY);
  assert.equal(center.mode, 'dual');
  assert.equal(center.origins.length, 2);
  assert.equal(center.origins[0].shore, 'brisbane');
  assert.equal(center.origins[1].shore, 'shanghai');
});

test('sanitizeWishText cleans whitespace, control chars, and enforces 24 char max', () => {
  assert.equal(sanitizeWishText('   '), '');
  assert.equal(sanitizeWishText(null), '');
  assert.equal(sanitizeWishText('  hello \n\t 2027  '), 'hello 2027');
  assert.equal(
    sanitizeWishText('ABCDEFGHIJKLMNOPQRSTUVWXYZ12345'),
    'ABCDEFGHIJKLMNOPQRSTUVWX'
  );
  assert.equal(sanitizeWishText('HELLO 2027!').length, 11);
});

test('computeViewportLayout frames both cities cleanly without overlap on desktop and mobile', () => {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const layout = computeViewportLayout(w, h);
    assert.equal(layout.horizonY + layout.waterHeight, h);
    assert.ok(
      layout.brisbaneBox.x + layout.brisbaneBox.width <= layout.shanghaiBox.x,
      `city boxes overlap at ${w}x${h}`
    );
    assert.ok(layout.brisbaneBox.bridgeCenterX < layout.brisbaneBox.x + layout.brisbaneBox.width);
    assert.ok(layout.shanghaiBox.pearlX > layout.shanghaiBox.x);
    assert.ok(layout.shanghaiBox.pearlX < w);
  }
});

test('splitBalancedLines wraps greeting cleanly for mobile screens', () => {
  assert.deepEqual(splitBalancedLines('2027', 14), ['2027']);
  assert.deepEqual(
    splitBalancedLines('HAPPY NEW YEAR SHIRLEY', 14),
    ['HAPPY NEW YEAR', 'SHIRLEY']
  );
  assert.deepEqual(
    splitBalancedLines('HAPPY NEW YEAR SHIRLEY', 26),
    ['HAPPY NEW YEAR SHIRLEY']
  );
});
