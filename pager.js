import { firstStop, interval, duration } from "./gallery.js";

/**
 * Create a single-scroll section controller active from the "One chip, many
 * worlds." gallery onward, leaving earlier sections on continuous scroll.
 */
export function createPager({
  getStops,
  galleryStart,
  galleryCount,
  deck,
  movePage,
  getY,
  getTargetY = getY,
  height,
}) {
  const galleryEnd = galleryStart + galleryCount - 1;
  const isGallery = (index) => index >= galleryStart && index <= galleryEnd;

  let moving = false;
  let activeIndex = 0;
  let serial = 0;
  let pending = 0;
  let timeout = 0;

  function nearestIndex(y, stops) {
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < stops.length; i++) {
      const dist = Math.abs(stops[i] - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  function targetForStep(dir, y, stops) {
    if (!stops.length || !dir) return -1;
    const h = height() || 1;
    const threshold = Math.max(32, 0.2 * h);
    const nearest = nearestIndex(y, stops);

    if (Math.abs(stops[nearest] - y) <= threshold) {
      const next = Math.min(stops.length - 1, Math.max(0, nearest + dir));
      return Math.abs(stops[next] - y) < 2 ? -1 : next;
    }

    if (dir > 0) {
      const ahead = stops.findIndex((stop) => stop > y + 2);
      const next = ahead === -1 ? stops.length - 1 : ahead;
      return Math.abs(stops[next] - y) < 2 ? -1 : next;
    }

    let behind = 0;
    for (let i = stops.length - 1; i >= 0; i--) {
      if (stops[i] < y - 2) {
        behind = i;
        break;
      }
    }
    return Math.abs(stops[behind] - y) < 2 ? -1 : behind;
  }

  function inGallery(y = getY()) {
    if (moving && isGallery(activeIndex)) return true;
    if (deck.busy) return true;
    const h = height() || 1;
    const t = y / h;
    const end = firstStop + (galleryCount - 1) * interval;
    return t >= firstStop - 0.21 && t <= end + 0.19;
  }

  function inZone(y = getY()) {
    if (moving || deck.busy) return true;
    const h = height() || 1;
    return y / h >= firstStop - 0.21;
  }

  function action(dir, delta) {
    if (moving || deck.busy) return "step";
    const h = height() || 1;
    const y = getY();
    const t = y / h;
    if (t >= firstStop - 0.21) return "step";
    // Intercept fast approaches into the gallery so a flick lands on slide 0.
    const aim = (getTargetY() + delta) / h;
    if (dir > 0 && aim >= firstStop - 0.17) return "first";
    return "";
  }

  function canStep(dir) {
    if (moving) return true;
    return targetForStep(dir, getY(), getStops()) !== -1;
  }

  function complete() {
    moving = false;
  }

  function go(targetIndex, now = performance.now()) {
    const stops = getStops();
    if (!stops.length) return;
    const clamped = Math.min(stops.length - 1, Math.max(0, targetIndex));
    if (!moving && Math.abs(stops[clamped] - getY()) < 2) return;

    const fromIndex = moving ? activeIndex : nearestIndex(getY(), stops);
    const galleryMove = isGallery(fromIndex) && isGallery(clamped);
    const id = ++serial;

    pending = 0;
    moving = true;
    activeIndex = clamped;

    if (galleryMove) {
      timeout = now + duration + 300;
      deck.go(clamped - galleryStart, now);
      return;
    }

    const h = height() || 1;
    const dist = Math.abs(stops[clamped] - getY());
    const ms = Math.round(
      Math.min(1650, Math.max(1200, 950 + (dist / h) * 380)),
    );
    timeout = now + ms + 300;

    deck.cancel();
    movePage(stops[clamped], ms, () => {
      if (id === serial) complete();
    });
  }

  function step(dir, now = performance.now()) {
    if (!dir) return;
    if (moving) {
      pending = dir;
      return;
    }
    const next = targetForStep(dir, getY(), getStops());
    if (next !== -1) go(next, now);
  }

  function tick(now = performance.now()) {
    if (moving && now >= timeout) moving = false;
    if (!moving && pending) {
      const dir = pending;
      pending = 0;
      step(dir, now);
    }
  }

  function cancel() {
    serial++;
    pending = 0;
    moving = false;
    deck.cancel();
  }

  return {
    go,
    step,
    tick,
    cancel,
    complete,
    action,
    canStep,
    inGallery,
    inZone,
    get busy() {
      return moving || deck.busy;
    },
    get activeIndex() {
      return activeIndex;
    },
  };
}

/**
 * Bind wheel, keyboard, and touch listeners to advance one section per
 * deliberate gesture from the gallery onward.
 */
export function bindPager(pager, { galleryStart, height, blocked }) {
  const capture = { capture: true, passive: false };
  const consume = (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  let lastAction = -Infinity;
  let wheelTime = -Infinity;
  let wheelDirection = 0;
  let caught = false;
  let finger = null;

  function run(kind, dir, now) {
    if (kind === "first") pager.go(galleryStart, now);
    else pager.step(dir, now);
  }

  window.addEventListener(
    "wheel",
    (e) => {
      if (blocked() || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      const inGal = pager.inGallery();
      if (!inGal && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height() : 1;
      const delta =
        (inGal && Math.abs(e.deltaX) > Math.abs(e.deltaY)
          ? e.deltaX
          : e.deltaY) * unit;
      if (!delta) return;

      const dir = Math.sign(delta);
      const now = performance.now();
      const fresh =
        now - wheelTime > 165 ||
        (now - lastAction > 870 && Math.abs(delta) > 14) ||
        (dir !== wheelDirection && Math.abs(delta) > 8);
      if (fresh) caught = false;
      wheelTime = now;
      wheelDirection = dir;

      const kind = pager.action(dir, delta);
      if (!kind && !caught) return;
      if (kind === "step" && !pager.busy && !caught && !pager.canStep(dir))
        return;
      consume(e);
      if (caught || Math.abs(delta) < 1) return;
      caught = true;
      lastAction = now;
      run(kind, dir, now);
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
        pager.cancel();
        return;
      }

      const inGal = pager.inGallery();
      const key = e.key;
      const dir =
        key === " "
          ? e.shiftKey
            ? -1
            : 1
          : {
              ArrowDown: 1,
              PageDown: 1,
              ArrowUp: -1,
              PageUp: -1,
              ...(inGal ? { ArrowRight: 1, ArrowLeft: -1 } : {}),
            }[key];
      if (!dir) return;

      const stepPx =
        dir * (key.startsWith("Page") || key === " " ? height() * 0.88 : 40);
      const kind = pager.action(dir, stepPx);
      if (!kind) return;
      if (kind === "step" && !pager.busy && !pager.canStep(dir)) return;

      consume(e);
      if (!e.repeat) run(kind, dir, performance.now());
    },
    capture,
  );

  window.addEventListener(
    "touchstart",
    (e) => {
      finger = null;
      if (blocked() || e.touches.length !== 1) return;
      const point = e.touches[0];
      finger = { x: point.clientX, y: point.clientY, used: false };
    },
    { passive: true, capture: true },
  );

  window.addEventListener(
    "touchmove",
    (e) => {
      if (!finger || blocked() || e.touches.length !== 1) return;
      const dx = finger.x - e.touches[0].clientX;
      const dy = finger.y - e.touches[0].clientY;
      const inGal = pager.inGallery();
      if (!inGal && Math.abs(dx) > Math.abs(dy) * 1.2 && Math.abs(dy) < 12)
        return;

      const delta = inGal && Math.abs(dx) > Math.abs(dy) ? dx : dy;
      const dir = Math.sign(delta);
      const kind = pager.action(dir, delta * 2.5);
      if (!kind) return;
      if (
        kind === "step" &&
        !pager.busy &&
        !finger.used &&
        dir &&
        !pager.canStep(dir)
      )
        return;
      if (Math.abs(delta) > 6 || finger.used || pager.busy) consume(e);
      if (finger.used || Math.abs(delta) < 23) return;
      finger.used = true;
      run(kind, dir, performance.now());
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
