import { test } from "node:test";
import assert from "node:assert/strict";
import { createDeck, firstStop, interval, duration } from "./gallery.js";
import { createPager, bindPager } from "./pager.js";

function setup(reduced = false) {
  const height = 1000;
  const stops = [
    0,
    1.3 * height,
    3.15 * height,
    4.84 * height,
    ...[0, 1, 2, 3, 4].map((i) => (firstStop + i * interval) * height),
    9.35 * height,
    10.35 * height,
    12.2 * height,
    13.2 * height,
    14.2 * height,
    15.2 * height,
    16.1 * height,
  ];
  let y = 0;
  const moves = [];
  const selected = [];
  let pager;

  const movePageY = (target, ms, done) => {
    moves.push({
      target,
      ms,
      done() {
        y = target;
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
    galleryStart: 4,
    galleryCount: 5,
    deck,
    movePage: movePageY,
    getY: () => y,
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
    },
    getY() {
      return y;
    },
  };
}

test("each single scroll advances one section across the story and page", () => {
  const { pager, deck, stops, moves, getY } = setup();

  for (let i = 0; i < stops.length - 1; i++) {
    pager.step(1, i * 1500);
    assert.equal(moves.length, i + 1);
    assert.equal(moves[i].target, stops[i + 1]);
    moves[i].done();
    deck.tick(i * 1500 + duration);
    assert.equal(getY(), stops[i + 1]);
    assert.equal(pager.busy, false);
  }

  // At the very bottom, stepping down is a no-op.
  pager.step(1, 30000);
  assert.equal(moves.length, stops.length - 1);

  // Stepping up returns one section back.
  pager.step(-1, 31000);
  assert.equal(moves.at(-1).target, stops[stops.length - 2]);
});

test("gallery transitions delegate slide wipes to the deck and exit cleanly", () => {
  const { pager, deck, stops, moves, selected, setY } = setup();
  setY(stops[3]); // 4.84 * height (Layer by layer)
  deck.sync(4.84, 0);

  // Enter gallery slide 0
  pager.step(1, 100);
  assert.equal(moves[0].target, stops[4]);
  moves[0].done();
  deck.sync(firstStop, 200);

  // Slide 0 -> Slide 1 delegates to deck
  pager.step(1, 300);
  assert.equal(moves[1].target, stops[5]);
  assert.equal(moves[1].ms, duration);
  deck.tick(300 + duration / 2);
  assert.equal(deck.position, 0.5);
  moves[1].done();
  deck.tick(300 + duration);
  assert.equal(deck.position, 1);
  assert.deepEqual(selected, [0, 1]);

  // Jump to last slide and step out to Reference card
  setY(stops[8]);
  deck.sync(firstStop + 4 * interval, 1200);
  pager.step(1, 1300);
  assert.equal(moves[2].target, stops[9]);
  assert.equal(moves[2].ms, 930);
});

test("a wheel burst and a touch swipe each switch at most one section", () => {
  const { pager, stops, moves, setY } = setup();
  const events = {};
  globalThis.window = {
    addEventListener(name, fn) {
      events[name] = fn;
    },
  };
  bindPager(pager, { height: () => 1000, blocked: () => false });

  const event = {
    preventDefault() {},
    stopImmediatePropagation() {},
    target: {},
  };

  // Single trackpad/wheel burst at Hero -> only advances to Inside the S1 (stop 1)
  for (const deltaY of [6, 80, 220, 150, 90, 25, 4]) {
    events.wheel({ ...event, deltaY, deltaX: 0, deltaMode: 0 });
  }
  assert.equal(moves.length, 1);
  assert.equal(moves[0].target, stops[1]);
  moves[0].done();
  pager.tick(performance.now() + 1000);

  // Touch swipe at stop 1 -> advances to Powered by AI (stop 2)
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
  assert.equal(moves[1].target, stops[2]);
  moves[1].done();

  // From #features (9.25 * height, near stop 9 = 9.35), stepping down goes to stop 10 (10.35)
  setY(9250);
  events.keydown({ ...event, key: "ArrowDown", repeat: false });
  assert.equal(moves.length, 3);
  assert.equal(moves[2].target, stops[10]);

  delete globalThis.window;
});

test("reversing mid-transition queues a single reversal after arrival", () => {
  const { pager, stops, moves } = setup();
  pager.step(1, 0);
  pager.step(-1, 200);
  pager.step(-1, 240);
  assert.equal(moves.length, 1);
  assert.equal(moves[0].target, stops[1]);
  moves[0].done();
  pager.tick(1000);
  assert.equal(moves.length, 2);
  assert.equal(moves[1].target, stops[0]);
});
