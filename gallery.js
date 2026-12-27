// The scroll position marks a slide, never the fractional progress of a wipe.
// A clock finishes each move even if the wheel or finger stops immediately.
export const firstStop = 6.25;
export const interval = 0.51;
export const duration = 710;
const smooth = (n) =>
  n < 0.5 ? 4 * n * n * n : 1 - Math.pow(-2 * n + 2, 3) / 2;

export function createDeck({ count, movePage, select, reduced }) {
  const last = count - 1,
    end = firstStop + last * interval;
  const inRange = (t) => t >= firstStop - 0.21 && t <= end + 0.19;
  const nearest = (t) =>
    Math.min(last, Math.max(0, Math.round((t - firstStop) / interval)));
  let index = -1,
    position = 0,
    from = 0,
    started = 0;
  let leaving = false,
    timeout = 0;
  let running = false,
    movingPage = false,
    serial = 0,
    pending = 0;
  function choose(next, now, animate) {
    if (next === index) return;
    from = position;
    started = now;
    running = animate && index !== -1 && !reduced();
    if (!running) position = next;
    index = next;
    select(next, running);
  }
  function go(to, now = performance.now()) {
    leaving = to < 0 || to > last;
    const destination =
      to < 0 ? 4.84 : to > last ? 9.35 : firstStop + interval * to;
    pending = 0;
    movingPage = true;
    timeout = now + (leaving ? 1180 : 960);
    const id = ++serial;
    if (!leaving) choose(to, now, true);
    movePage(destination, leaving ? 930 : duration, () => {
      if (id === serial) movingPage = false;
    });
  }
  function cancel() {
    serial++;
    pending = 0;
    movingPage = running = false;
    position = Math.max(0, index);
  }
  function sync(t, now) {
    if (movingPage) return;
    if (!inRange(t)) {
      const edge = t < firstStop ? 0 : last;
      choose(edge, now, false);
      position = edge;
      running = false;
    } else if (!running) choose(nearest(t), now, true);
  }
  function tick(now) {
    if (movingPage && now >= timeout) movingPage = false;
    if (!running) {
      if (!movingPage && pending) go(index + pending, now);
      return false;
    }
    const n = reduced()
      ? 1
      : Math.max(0, Math.min(1, (now - started) / duration));
    position = from + (index - from) * smooth(n);
    if (n === 1) {
      running = false;
      position = index;
      if (pending) go(index + pending, now);
    }
    return true;
  }
  function step(direction, now) {
    if (running || (movingPage && !leaving)) {
      // Keep a single subsequent deliberate action, never a tail of wheel ticks.
      pending = direction;
      return;
    }
    if (!movingPage) go(index + direction, now);
  }
  return {
    sync,
    go,
    step,
    tick,
    cancel,
    inRange,
    nearest,
    end,
    get index() {
      return index;
    },
    get position() {
      return position;
    },
    get busy() {
      return movingPage || running;
    },
  };
}

export function bindGallery(deck, { scroll, height, blocked }) {
  const capture = { capture: true, passive: false };
  const consume = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  let lastAction = -Infinity,
    wheelTime = -Infinity,
    wheelDirection = 0,
    caught = false,
    finger = null;
  function action(dir, delta) {
    const t = scrollY / height();
    if (deck.busy || deck.inRange(t)) return "step";
    // Intercept the approach as well so a fast flick lands on the first image.
    const aim = scroll.targetScroll / height() + delta / height();
    if (dir > 0 && t < firstStop && aim >= firstStop - 0.17) return "first";
    if (dir < 0 && t > deck.end && aim <= deck.end + 0.13) return "last";
    return "";
  }
  function run(kind, dir) {
    if (kind === "step") deck.step(dir, performance.now());
    else deck.go(kind === "first" ? 0 : deck.nearest(deck.end));
  }
  window.addEventListener(
    "wheel",
    (e) => {
      if (blocked() || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height() : 1;
      const delta =
        (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit;
      if (!delta) return;
      const dir = Math.sign(delta),
        now = performance.now();
      const fresh =
        now - wheelTime > 165 ||
        (now - lastAction > 870 && Math.abs(delta) > 14) ||
        (dir !== wheelDirection && Math.abs(delta) > 8);
      if (fresh) caught = false;
      wheelTime = now;
      wheelDirection = dir;
      const kind = action(dir, delta);
      if (!kind && !caught) return;
      consume(e);
      if (caught || Math.abs(delta) < 1) return;
      caught = true;
      lastAction = now;
      run(kind, dir);
    },
    capture,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        blocked() ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.target.closest?.("input,textarea,select,[contenteditable]")
      )
        return;
      if (e.key === " " && e.target.closest?.("button")) return;
      if (e.key === "Home" || e.key === "End") {
        deck.cancel();
        return;
      }
      const key = e.key;
      const dir =
        key === " "
          ? e.shiftKey
            ? -1
            : 1
          : {
              ArrowDown: 1,
              ArrowRight: 1,
              PageDown: 1,
              ArrowUp: -1,
              ArrowLeft: -1,
              PageUp: -1,
            }[key];
      if (!dir) return;
      const kind = action(
        dir,
        dir * (key.startsWith("Page") || key === " " ? height() * 0.88 : 40),
      );
      if (!kind) return;
      consume(e);
      if (!e.repeat) run(kind, dir);
    },
    capture,
  );
  window.addEventListener(
    "touchstart",
    (e) => {
      finger = null;
      if (
        blocked() ||
        e.touches.length !== 1 ||
        !(deck.busy || deck.inRange(scrollY / height()))
      )
        return;
      const point = e.touches[0];
      finger = { x: point.clientX, y: point.clientY, used: false };
    },
    { passive: true, capture: true },
  );
  window.addEventListener(
    "touchmove",
    (e) => {
      if (!finger || blocked() || e.touches.length !== 1) return;
      const dx = finger.x - e.touches[0].clientX,
        dy = finger.y - e.touches[0].clientY;
      consume(e);
      const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      if (finger.used || Math.abs(delta) < 23) return;
      finger.used = true;
      deck.step(Math.sign(delta), performance.now());
    },
    capture,
  );
  function endTouch() {
    finger = null;
  }
  window.addEventListener("touchend", endTouch, {
    capture: true,
    passive: true,
  });
  window.addEventListener("touchcancel", endTouch, {
    capture: true,
    passive: true,
  });
}
