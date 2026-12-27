import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createDeck,
  bindGallery,
  firstStop,
  interval,
  duration,
} from "./gallery.js";

function setup(reduced = false) {
  const moves = [],
    selected = [];
  const deck = createDeck({
    count: 5,
    reduced: () => reduced,
    movePage(target, ms, done) {
      moves.push({ target, ms, done });
    },
    select(i) {
      selected.push(i);
    },
  });
  return { deck, moves, selected };
}

test("a single event centers the next image without further scroll updates", () => {
  const { deck, moves } = setup();
  deck.sync(firstStop, 0);
  deck.step(1, 10);
  assert.equal(moves[0].target, firstStop + interval);
  deck.tick(10 + duration / 2);
  assert.equal(deck.position, 0.5);
  moves[0].done();
  deck.tick(10 + duration);
  assert.equal(deck.position, 1);
  assert.equal(deck.busy, false);
});

test("a reversal during a move finishes both transitions in order", () => {
  const { deck, moves, selected } = setup();
  deck.sync(firstStop, 0);
  deck.step(1, 0);
  deck.tick(120);
  deck.step(-1, 200);
  deck.step(-1, 230);
  deck.tick(duration);
  assert.equal(deck.position, 1);
  moves[0].done();
  assert.equal(deck.busy, true);
  moves[1].done();
  deck.tick(duration * 2);
  assert.equal(deck.position, 0);
  assert.deepEqual(selected, [0, 1, 0]);
});
test("entry after a navigation reset selects a caption and accepts a second gesture", () => {
  const { deck, moves, selected } = setup();
  deck.cancel();
  deck.sync(5.9, 0);
  deck.go(0, 0);
  deck.step(1, 350);
  moves[0].done();
  deck.tick(duration);
  deck.tick(duration * 2);
  assert.deepEqual(selected, [0, 1]);
  assert.equal(deck.position, 1);
});
test("both outer edges release scrolling and reduced motion skips interpolation", () => {
  const { deck, moves } = setup(true);
  deck.sync(firstStop, 0);
  deck.step(-1, 0);
  assert.ok(moves[0].target < firstStop);
  moves[0].done();
  deck.go(4, 0);
  assert.equal(deck.position, 4);
  moves[1].done();
  deck.step(1, 0);
  assert.ok(moves[2].target > deck.end);
});
test("wheel burst, then a swipe, each advance just one slide", () => {
  const { deck, moves } = setup();
  const events = {};
  globalThis.window = {
    addEventListener(name, fn) {
      events[name] = fn;
    },
  };
  globalThis.scrollY = firstStop * 1000;
  bindGallery(deck, {
    scroll: { targetScroll: scrollY },
    height: () => 1000,
    blocked: () => false,
  });
  deck.sync(firstStop, 0);
  const event = { preventDefault() {}, stopImmediatePropagation() {} };
  for (const deltaY of [5, 70, 240, 140, 91, 33, 7, 1])
    events.wheel({ ...event, deltaY, deltaX: 0 });
  moves[0].done();
  deck.tick(performance.now() + duration);
  assert.equal(deck.position, 1);
  assert.equal(moves.length, 1);
  globalThis.scrollY = moves[0].target * 1000;
  const touch = (y) => ({ ...event, touches: [{ clientX: 20, clientY: y }] });
  events.touchstart(touch(280));
  for (const y of [270, 250, 100, 50]) events.touchmove(touch(y));
  events.touchend();
  moves[1].done();
  deck.tick(performance.now() + duration);
  assert.equal(moves.length, 2);
  assert.equal(deck.position, 2);
  delete globalThis.window;
  delete globalThis.scrollY;
});
