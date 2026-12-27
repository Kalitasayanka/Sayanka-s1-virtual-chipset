import { test } from "node:test";
import assert from "node:assert/strict";
import { createDeck, firstStop, interval, duration } from "./gallery.js";
import { createPager, bindPager } from "./pager.js";

function setup(reduced = false) {
  const height = 1000;
  const stops = [
    4.84 * height,
    ...[0, 1, 2, 3, 4].map((i) => (firstStop + i * interval) * height),
    9.35 * height,
    10.35 * height,
    12.2 * height,
    13.2 * height,
    14.2 * height,
    15.1 * height,
  ];
  let y = 0;
  let targetY = 0;
  const moves = [];
  const selected = [];
  let pager;

  const movePageY = (target, ms, done) => {
    moves.push({
      target,
      ms,
      done() {
        y = target;
        targetY = target;
        done();
      },
    });
  };

  const deck = createDeck({
    count: 5,
    reduced: () => reduced,
    movePage: (units, ms, onComplete) =>
      movePageY(units * height, ms, () => {
        onComplete();
        pager.complete();
      }),
    select(i) {
      selected.push(i);
    },
  });

  pager = createPager({
    getStops: () => stops,
    galleryStart: 1,
    galleryCount: 5,
    deck,
    movePage: movePageY,
    getY: () => y,
    getTargetY: () => targetY,
    height: () => height,
  });

  return {
    pager,
    deck,
    stops,
    moves,
    selected,
    setY(next) {
      y = next;
      targetY = next;
    },
    getY() {
      return y;
    },
  };
}

test("before the gallery uses free scroll until approaching slide 0", () => {
  const { pager, stops, moves, setY } = setup();
  const events = {};
  globalThis.window = {
    addEventListener(name, fn) {
      events[name] = fn;
    },
  };
  bindPager(pager, {
    galleryStart: 1,
    height: () => 1000,
    blocked: () => false,
  });

  let prevented = false;
  const makeEvent = () => ({
    preventDefault() {
      prevented = true;
    },
    stopImmediatePropagation() {},
    target: {},
  });

  // Hero / earlier sections do not get intercepted
  setY(1300);
  events.wheel({ ...makeEvent(), deltaY: 120, deltaX: 0, deltaMode: 0 });
  assert.equal(prevented, false);
  assert.equal(moves.length, 0);

  // Approaching gallery from Layer by layer snaps cleanly onto Slide 0
  setY(5950);
  events.wheel({ ...makeEvent(), deltaY: 160, deltaX: 0, deltaMode: 0 });
  assert.equal(prevented, true);
  assert.equal(moves.length, 1);
  assert.equal(moves[0].target, stops[1]);
  assert.equal(moves[0].ms, duration);

  delete globalThis.window;
});

test("single scroll advances through gallery and all subsequent sections with gradual durations", () => {
  const { pager, deck, stops, moves, getY, setY } = setup();
  setY(stops[1]); // Slide 0
  deck.sync(firstStop, 0);

  for (let i = 1; i < stops.length - 1; i++) {
    pager.step(1, i * 2000);
    assert.equal(moves.length, i);
    assert.equal(moves[i - 1].target, stops[i + 1]);
    if (i < 5) {
      assert.equal(moves[i - 1].ms, duration);
    } else {
      assert.ok(moves[i - 1].ms >= 1200 && moves[i - 1].ms <= 1650);
    }
    moves[i - 1].done();
    deck.tick(i * 2000 + duration);
    assert.equal(getY(), stops[i + 1]);
    assert.equal(pager.busy, false);
  }

  // At the very bottom, stepping down is a no-op
  pager.step(1, 30000);
  assert.equal(moves.length, stops.length - 2);

  // Stepping up from Slide 0 exits back to 4.84
  setY(stops[1]);
  deck.sync(firstStop, 31000);
  pager.step(-1, 32000);
  assert.equal(moves.at(-1).target, stops[0]);
  moves.at(-1).done();
  assert.equal(pager.inZone(), false);
});

test("a wheel burst and a touch swipe each switch at most one section from gallery onward", () => {
  const { pager, deck, stops, moves, setY } = setup();
  const events = {};
  globalThis.window = {
    addEventListener(name, fn) {
      events[name] = fn;
    },
  };
  bindPager(pager, {
    galleryStart: 1,
    height: () => 1000,
    blocked: () => false,
  });

  const event = {
    preventDefault() {},
    stopImmediatePropagation() {},
    target: {},
  };

  // Start at last gallery slide (stop 5)
  setY(stops[5]);
  deck.sync(firstStop + 4 * interval, 0);

  // Single trackpad/wheel burst -> only advances to Reference card (stop 6)
  for (const deltaY of [6, 80, 220, 150, 90, 25, 4]) {
    events.wheel({ ...event, deltaY, deltaX: 0, deltaMode: 0 });
  }
  assert.equal(moves.length, 1);
  assert.equal(moves[0].target, stops[6]);
  moves[0].done();
  pager.tick(performance.now() + 2000);

  // Touch swipe at Reference card -> advances to Thermal control (stop 7)
  const touch = (y) => ({
    ...event,
    touches: [{ clientX: 20, clientY: y }],
  });
  events.touchstart(touch(400));
  for (const ty of [390, 360, 200, 100]) {
    events.touchmove(touch(ty));
  }
  events.touchend();
  assert.equal(moves.length, 2);
  assert.equal(moves[1].target, stops[7]);
  moves[1].done();

  // From #features (9.25 * height, near stop 6 = 9.35), stepping down goes to stop 7 (10.35)
  setY(9250);
  events.keydown({ ...event, key: "ArrowDown", repeat: false });
  assert.equal(moves.length, 3);
  assert.equal(moves[2].target, stops[7]);

  delete globalThis.window;
});

test("reversing mid-transition queues a single reversal after arrival", () => {
  const { pager, stops, moves, setY } = setup();
  setY(stops[6]);
  pager.step(1, 0);
  pager.step(-1, 200);
  pager.step(-1, 240);
  assert.equal(moves.length, 1);
  assert.equal(moves[0].target, stops[7]);
  moves[0].done();
  pager.tick(2000);
  assert.equal(moves.length, 2);
  assert.equal(moves[1].target, stops[6]);
});
