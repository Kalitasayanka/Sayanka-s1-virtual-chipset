// Time-based sequences finish independently of the wheel that exposed a scene.
const easeOut = "cubic-bezier(.19,.8,.22,1)";
const clip = ["inset(0% 0% 100% 0%)", "inset(-12% -6% -14% -6%)"];
const effects = new WeakMap();
const quiet = () => document.body.classList.contains("quiet");

function tween(node, frames, ms = 740, delay = 0, easing = easeOut) {
  if (!node || quiet()) return;
  effects.get(node)?.cancel();
  const anim = node.animate(frames, {
    duration: ms,
    delay,
    easing,
    fill: "backwards",
  });
  effects.set(node, anim);
}
function rise(node, delay = 0) {
  tween(
    node,
    { opacity: [0, 1], translate: ["0 15px", "0 0"], clipPath: clip },
    720,
    delay,
  );
}
// Preserve spaces, explicit line breaks, superscripts, and the accessible name.
function tokens(node, letters = false) {
  if (!node) return [];
  if (!node.querySelector(".piece")) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const text = [];
    while (walker.nextNode()) text.push(walker.currentNode);
    for (const child of text) {
      const fragment = document.createDocumentFragment();
      const parts = letters ? [...child.data] : child.data.split(/(\s+)/);
      for (const part of parts) {
        if (!part.trim()) {
          fragment.append(part);
          continue;
        }
        const span = document.createElement("span");
        span.className = "piece";
        span.textContent = part;
        fragment.append(span);
      }
      child.replaceWith(fragment);
    }
  }
  return [...node.querySelectorAll(".piece")];
}
export function words(node, delay = 0, title = false, skip = null) {
  if (quiet()) return;
  const list = tokens(node).filter((word) => !skip?.contains(word));
  if (!list.length) return;
  const gap = Math.min(title ? 75 : 28, 375 / list.length);
  list.forEach((word, i) => {
    tween(
      word,
      {
        opacity: [0, 1],
        clipPath: clip,
        translate: [title ? "0 .55em" : "0 .36em", "0 0"],
        rotate: [title ? "2deg" : "0deg", "0deg"],
      },
      title ? 670 : 540,
      delay + gap * i,
    );
  });
}
function mark(node, delay = 0) {
  const glyphs = tokens(node, true);
  glyphs.forEach((glyph, i) => {
    tween(
      glyph,
      [
        {
          opacity: 0,
          clipPath: "inset(100% 0 0 0)",
          translate: "0 .38em",
          rotate: "4deg",
        },
        {
          opacity: 1,
          clipPath: "inset(-12% -6% -12% -6%)",
          translate: "0 -.02em",
          rotate: "0deg",
          offset: 0.77,
        },
        {
          opacity: 1,
          clipPath: "inset(-12% -6% -12% -6%)",
          translate: "0 0",
          rotate: "0deg",
        },
      ],
      810,
      delay + 55 * i,
    );
  });
}
function line(node, delay = 0) {
  tween(
    node,
    { clipPath: ["inset(-8% 100% -8% -10%)", "inset(-8% -10% -8% -10%)"] },
    740,
    delay,
  );
}
function trace(node, delay = 0) {
  for (const part of node.querySelectorAll("path, circle, rect, polyline")) {
    part.setAttribute("pathLength", "1");
    tween(
      part,
      { strokeDasharray: ["1 1", "1 1"], strokeDashoffset: [1, 0] },
      850,
      delay,
    );
  }
}
export function intro() {
  if (quiet()) return;
  const el = (s) => document.querySelector(s);
  mark(el("h1"), 70);
  line(el(".headline p"), 230);
  tween(el("aside"), { opacity: [0, 1], clipPath: clip }, 740, 205);
  words(el("aside p"), 330, true);
  line(el("aside div"), 510);
  words(el(".lead"), 365);
  rise(el(".hero .scroll"), 660);
}
export function panelBuild(el) {
  words(el.querySelector("h3"));
  words(el.querySelector("p"), 95);
  words(el.querySelector("h2"), 185, true);
  tween(el.querySelector(".symbol"), { opacity: [0, 1], scale: [0.5, 1] }, 600);
  trace(el, 125);
}
export function createSequences() {
  const fired = new Set();
  const el = (s) => document.querySelector(s);
  let flightNode = null;
  let flightAnim = null;
  let flightDir = 0;

  function clearFlight() {
    flightAnim?.cancel();
    flightAnim = null;
    flightNode?.remove();
    flightNode = null;
    flightDir = 0;
    document.body.classList.remove("brand-flying");
    const target = el(".footer-brand");
    if (target) target.style.visibility = "";
  }

  function flyNavBrand(target) {
    const home = el(".home span");
    if (!home || !target || quiet()) return;
    const fromRect =
      flightNode && flightDir === -1
        ? flightNode.getBoundingClientRect()
        : home.getBoundingClientRect();
    const toRect = target.getBoundingClientRect();
    if (!fromRect.width || !toRect.width) return;

    clearFlight();
    flightDir = 1;
    document.body.classList.add("at-end", "brand-flying");
    target.style.visibility = "hidden";

    const toStyle = getComputedStyle(target);
    const ghost = document.createElement("span");
    ghost.className = "brand-flight";
    ghost.textContent = target.textContent;
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.left = toRect.left + "px";
    ghost.style.top = toRect.top + "px";
    ghost.style.fontSize = toStyle.fontSize;
    ghost.style.lineHeight = toStyle.lineHeight;
    ghost.style.letterSpacing = toStyle.letterSpacing;
    ghost.style.fontWeight = toStyle.fontWeight;
    document.body.append(ghost);
    flightNode = ghost;

    const scale = fromRect.width / toRect.width;
    const dx = fromRect.left - toRect.left;
    const dy =
      fromRect.top + fromRect.height * 0.5 - (toRect.top + toRect.height * 0.5);

    flightAnim = ghost.animate(
      [
        {
          transform: `translate3d(${dx}px,${dy}px,0) scale(${scale})`,
          fontWeight: "820",
        },
        {
          transform: "translate3d(0,0,0) scale(1)",
          fontWeight: toStyle.fontWeight,
        },
      ],
      {
        duration: 820,
        easing: "cubic-bezier(.22,.72,.2,1)",
        fill: "forwards",
      },
    );
    flightAnim.onfinish = () => {
      target.style.visibility = "";
      document.body.classList.remove("brand-flying");
      ghost.remove();
      if (flightNode === ghost) {
        flightNode = null;
        flightAnim = null;
        flightDir = 0;
      }
    };
  }

  function flyNavBack() {
    const home = el(".home span");
    const target = el(".footer-brand");
    document.body.classList.remove("at-end");
    if (!home || !target || quiet()) {
      clearFlight();
      return;
    }

    const fromRect =
      flightNode && flightDir === 1
        ? flightNode.getBoundingClientRect()
        : target.getBoundingClientRect();
    const toRect = home.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (
      !fromRect.width ||
      !toRect.width ||
      fromRect.bottom < 0 ||
      fromRect.top > vh
    ) {
      clearFlight();
      return;
    }

    clearFlight();
    flightDir = -1;
    document.body.classList.add("brand-flying");
    target.style.visibility = "hidden";

    const toStyle = getComputedStyle(home);
    const ghost = document.createElement("span");
    ghost.className = "brand-flight";
    ghost.textContent = target.textContent;
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.left = toRect.left + "px";
    ghost.style.top = toRect.top + "px";
    ghost.style.height = toRect.height + "px";
    ghost.style.display = "flex";
    ghost.style.alignItems = "center";
    ghost.style.fontSize = toStyle.fontSize;
    ghost.style.letterSpacing = toStyle.letterSpacing;
    ghost.style.fontWeight = toStyle.fontWeight;
    document.body.append(ghost);
    flightNode = ghost;

    const scale = fromRect.width / toRect.width;
    const dx = fromRect.left - toRect.left;
    const dy =
      fromRect.top + fromRect.height * 0.5 - (toRect.top + toRect.height * 0.5);

    flightAnim = ghost.animate(
      [
        {
          transform: `translate3d(${dx}px,${dy}px,0) scale(${scale})`,
          fontWeight: "620",
        },
        {
          transform: "translate3d(0,0,0) scale(1)",
          fontWeight: toStyle.fontWeight,
        },
      ],
      {
        duration: 740,
        easing: "cubic-bezier(.22,.72,.2,1)",
        fill: "forwards",
      },
    );
    flightAnim.onfinish = () => {
      document.body.classList.remove("brand-flying");
      target.style.visibility = "";
      ghost.remove();
      if (flightNode === ghost) {
        flightNode = null;
        flightAnim = null;
        flightDir = 0;
      }
    };
  }

  function scene(name, inside, away, build, targetNode, onReset) {
    if (away) {
      fired.delete(name);
      targetNode?.classList.remove("shown");
      onReset?.();
    }
    if (!inside || fired.has(name)) return;
    fired.add(name);
    targetNode?.classList.add("shown");
    if (!quiet()) build();
  }

  const sections = [
    ...document.querySelectorAll(".macro,.facts article,.picker,#compare,footer"),
  ];

  function inScreen(section) {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const rect = section.getBoundingClientRect();
    const visible = Math.max(
      0,
      Math.min(vh, rect.bottom) - Math.max(0, rect.top),
    );
    return (
      visible >= Math.min(rect.height * 0.55, vh * 0.45) &&
      rect.top < vh * 0.65 &&
      rect.bottom > vh * 0.35
    );
  }

  function revealSection(section) {
    section.classList.add("shown");
    if (quiet()) return;
    if (section.matches("footer")) {
      const brand = section.querySelector(".footer-brand");
      words(section.querySelector("h2"), 240, true, brand);
      flyNavBrand(brand);
    } else {
      words(section.querySelector("h2"), 0, true);
    }
    if (section.matches(".picker")) {
      words(section.querySelector("h3"), 80, true);
    }
    section.querySelectorAll("p").forEach((p, i) => words(p, 100 + i * 55));
    section
      .querySelectorAll(".switch,.line,.links,.cells,.orbit")
      .forEach((n, i) => rise(n, 180 + i * 75));
    if (section.matches("article"))
      tween(section, { opacity: [0.15, 1], clipPath: clip }, 710);
    if (section.matches("footer")) mark(section.querySelector(".endmark"), 165);
    if (section.matches("#compare")) {
      rise(section.querySelector("caption"));
      section.querySelectorAll("tr").forEach((row, i) => line(row, 90 + i * 62));
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const section = entry.target;
        if (!entry.isIntersecting) {
          fired.delete(section);
          section.classList.remove("shown");
          if (section.matches("footer")) {
            if (flightDir !== -1) clearFlight();
            document.body.classList.remove("at-end");
          }
        }
      }
    },
    { threshold: 0 },
  );
  sections.forEach((node) => observer.observe(node));

  function update(t, settled = false, atFooter = true) {
    if (!atFooter && document.body.classList.contains("at-end")) {
      flyNavBack();
    }
    scene("inside", t > 0.61 && t <= 2.24, t < 0.22 || t > 2.65, () => {
      words(el(".first h2"), 0, true);
      words(el(".first p"), 80);
    });
    scene("hand", t > 2.4 && t < 3.86, t < 1.95 || t > 4.05, () => {
      tween(el(".hand"), { translate: ["-50% 85%", "-50% 0%"] }, 770);
      words(el(".hand-title h2"), 0, true);
      line(el(".hand-title p"), 225);
      rise(el(".hint"), 310);
      words(el(".joke"), 320);
    });
    scene("separate", t > 3.97 && t <= 5.36, t < 3.6 || t > 5.68, () => {
      words(el(".second h2"), 0, true);
      words(el(".second p"), 110);
      line(el(".second .line"), 340);
      const guide = el(".register");
      tween(guide, { clipPath: ["inset(48% 48%)", "inset(-5% -5%)"] }, 810);
      tween(
        guide.firstElementChild,
        { scale: [0.15, 1], rotate: ["-95deg", "0deg"] },
        1090,
        80,
      );
      trace(guide, 180);
    });
    scene(
      "gallery",
      settled && t >= 6.04 && t < 8.44,
      t < 5.32 || t > 8.87,
      () => {
        words(el(".galleryTitle h2"), 0, true);
        words(el(".galleryTitle p"), 90, true);
        rise(el(".caption"), 230);
        tween(el(".frame"), { clipPath: clip }, 920);
        el(".rail")
          .querySelectorAll("button")
          .forEach((b, i) => rise(b, 95 + i * 48));
      },
      el(".gallery"),
    );
    scene(
      "board",
      settled && t > 8.95 && t < 9.85,
      t < 8.64 || t > 10.13,
      () => panelBuild(el(".intro-panel")),
      el(".intro-panel"),
    );
    scene(
      "heat",
      settled && t >= 9.85 && t < 12,
      t < 9.67 || t > 12.2,
      () => panelBuild(el(".heat-panel")),
      el(".heat-panel"),
    );

    if (settled) {
      for (const section of sections) {
        if (!fired.has(section) && inScreen(section)) {
          fired.add(section);
          revealSection(section);
        }
      }
    }
  }
  return update;
}
