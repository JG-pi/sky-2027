import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShowEvents,
  COUNTDOWN_SECONDS,
  SHOW_DURATION_SECONDS,
  getActForTime,
} from '../src/engine/Choreography.js';

test('choreography timing constants and acts', () => {
  assert.equal(COUNTDOWN_SECONDS, 10);
  assert.equal(SHOW_DURATION_SECONDS, 120);
  assert.equal(getActForTime(-5), 'countdown');
  assert.equal(getActForTime(0), 'act1');
  assert.equal(getActForTime(31.9), 'act1');
  assert.equal(getActForTime(32), 'act2');
  assert.equal(getActForTime(71.9), 'act2');
  assert.equal(getActForTime(72), 'act3');
});

test('show events are strictly monotonic and bounded inside [-10, 120]', () => {
  const events = buildShowEvents();
  assert.ok(events.length > 50, 'expected substantial choreographed events');

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    assert.ok(ev.time >= -COUNTDOWN_SECONDS, `event ${ev.id} before countdown`);
    assert.ok(ev.time <= SHOW_DURATION_SECONDS, `event ${ev.id} after show end`);
    if (i > 0) {
      assert.ok(ev.time >= events[i - 1].time, `non-monotonic time at ${ev.id}`);
    }
  }
});

test('countdown covers 10 down to 1 cleanly', () => {
  const ticks = buildShowEvents()
    .filter((e) => e.kind === 'countdownTick')
    .map((e) => e.value);
  assert.deepEqual(ticks, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
});

test('act III schedules 2027 and HAPPY NEW YEAR SHIRLEY sky text safely', () => {
  const textEvents = buildShowEvents().filter((e) => e.kind === 'skyText');
  const captions = textEvents.map((e) => e.text);
  assert.deepEqual(captions, ['2027', 'HAPPY NEW YEAR SHIRLEY']);

  textEvents.forEach((ev) => {
    assert.ok(ev.targetNx >= 0.3 && ev.targetNx <= 0.7);
    assert.ok(ev.targetNy >= 0.2 && ev.targetNy <= 0.55);
    assert.ok(ev.time >= 72 && ev.time < 100);
  });
});

test('both Brisbane and Shanghai shores launch balanced shells across the show', () => {
  const shells = buildShowEvents().filter((e) => e.kind === 'shell');
  const brisbaneCount = shells.filter((e) => e.shore === 'brisbane').length;
  const shanghaiCount = shells.filter((e) => e.shore === 'shanghai').length;

  assert.ok(brisbaneCount >= 18, `expected >= 18 Brisbane shells, got ${brisbaneCount}`);
  assert.ok(shanghaiCount >= 18, `expected >= 18 Shanghai shells, got ${shanghaiCount}`);
  assert.ok(Math.abs(brisbaneCount - shanghaiCount) <= 2);

  shells.forEach((s) => {
    assert.ok(s.targetNx >= 0.1 && s.targetNx <= 0.9, `nx out of bounds: ${s.targetNx}`);
    assert.ok(s.targetNy >= 0.15 && s.targetNy <= 0.55, `ny out of bounds: ${s.targetNy}`);
  });
});
