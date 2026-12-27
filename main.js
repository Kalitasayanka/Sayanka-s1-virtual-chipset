import Lenis from "lenis";
import "lenis/dist/lenis.css";

const $ = (s) => document.querySelector(s);
const all = (s) => Array.from(document.querySelectorAll(s));
// The page uses scroll input to turn the physical model. Automatic effects
// follow the OS preference. Visitors can also turn off scroll motion here.
const avoidAutoplay = matchMedia("(prefers-reduced-motion: reduce)").matches;
let reduced = false;
try {
  reduced = localStorage.getItem("sayanka-motion") === "reduced";
} catch {}
const scroll = new Lenis({
  smoothWheel: !reduced,
  smoothKeyboard: !reduced,
  respectReducedMotion: false,
  lerp: 0.082,
  wheelMultiplier: 0.92,
});
const motionButton = $("#motion");
function syncMotion() {
  document.body.classList.toggle("quiet", reduced);
  motionButton.textContent = reduced ? "Enable motion" : "Reduce motion";
  scroll.options.smoothWheel = !reduced;
  scroll.options.smoothKeyboard = !reduced;
}
motionButton.onclick = () => {
  reduced = !reduced;
  syncMotion();
  try {
    localStorage.setItem("sayanka-motion", reduced ? "reduced" : "smooth");
  } catch {}
  dirty = true;
};
syncMotion();
const modal = $("#modal"),
  stage = $("#scene"),
  viewport = $(".viewport");
const clamp = (n) => Math.min(1, Math.max(0, n));
function ease(t, from, to) {
  let n = clamp((t - from) / (to - from));
  return n * n * (3 - 2 * n);
}
const mix = (a, b, t) => a + (b - a) * t;
function menu(show) {
  document.body.classList.toggle("open", show);
  $(".menu").textContent = show ? "Close" : "Menu";
  $(".menu").setAttribute("aria-expanded", show);
  show ? scroll.stop() : scroll.start();
}
$(".menu").onclick = () => menu(!document.body.classList.contains("open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("open"))
    menu(false);
  if (modal.open && !film && e.key.startsWith("Arrow")) {
    e.preventDefault();
    if (e.key === "ArrowRight") target.y += 0.22;
    if (e.key === "ArrowLeft") target.y -= 0.22;
    if (e.key === "ArrowUp") target.x -= 0.22;
    if (e.key === "ArrowDown") target.x += 0.22;
  }
});
all('a[href^="#"]').forEach(
  (a) =>
    (a.onclick = (e) => {
      e.preventDefault();
      menu(false);
      history.pushState(null, "", a.hash);
      scroll.scrollTo($(a.hash), {
        immediate: reduced,
        duration: 1.4,
        easing: smooth,
      });
    }),
);
$(".scroll").onclick = () => jump(1.3);

const artwork = [
  "Architecture",
  "Gaming",
  "Local AI",
  "3D rendering",
  "Reference design",
];
const captions = [
  "One shared memory pool for graphics and AI.",
  "Ray tracing follows city lights across wet asphalt.",
  "Neural cores run image models right on your desktop.",
  "Preview how glass bends light as you shape it.",
  "From the drawing board to the workbench.",
];
const galleryStart = 6.25,
  step = 0.51;
function select(group, index) {
  group.forEach((b, i) => b.setAttribute("aria-pressed", i === index));
}
const rail = $(".rail"),
  reel = $(".reel");
const slides = artwork.map((label, i) => {
  const b = document.createElement("button");
  b.setAttribute("aria-label", label);
  b.dataset.art = i;
  const art = document.createElement("div");
  art.dataset.art = i;
  reel.append(art);
  rail.append(b);
  b.onclick = () => jump(galleryStart + i * step);
  return b;
});
$("#load").oninput = (e) => {
  $(".infrared").style.setProperty("--power", e.target.value / 100);
  $("output").textContent = e.target.value + "%";
};
let model = 0,
  changeTime = -2000;
const products = all(".picker button");
const specs = [
  ["Memory", "16 GB", "32 GB", "64 GB"],
  ["Graphics cores", "4,096", "8,192", "16,384"],
  ["Neural cores", "128", "256", "512"],
  ["Bandwidth", "512 GB/s", "896 GB/s", "1.5 TB/s"],
  ["Board power", "160 W", "250 W", "400 W"],
  ["Best for", "Gaming", "3D design", "AI research"],
];
const descriptions = [
  "For fast games and small models. Keep a voice assistant running while you chase a new lap record.",
  "For artists working with detailed scenes. Keep high-resolution textures in memory as you move the camera.",
  "For larger AI models. Fit more of the model and its context on a single card.",
];
function product(index) {
  select(products, index);
  $(".details h3").textContent = "Sayanka " + products[index].textContent;
  $(".details p").textContent = descriptions[index];
  $(".details ul").innerHTML = specs
    .slice(0, 3)
    .map(
      (row) => "<li>" + row[index + 1] + " " + row[0].toLowerCase() + "</li>",
    )
    .join("");
  if (model !== index) {
    model = index;
    changeTime = performance.now();
    if (!reduced)
      for (const item of [$(".details>div"), $(".details ul")])
        item.animate(
          [
            { opacity: 0.35, transform: "translateY(12px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 580, easing: "cubic-bezier(.2,.7,.25,1)" },
        );
    dirty = true;
  }
}
products.forEach((b, i) => (b.onclick = () => product(i)));
product(0);
$("tbody").innerHTML = specs
  .map(
    ([name, ...data]) =>
      '<tr><th scope="row">' +
      name +
      "</th>" +
      data.map((value) => "<td>" + value + "</td>").join("") +
      "</tr>",
  )
  .join("");
$("#copy").onclick = async () => {
  const url = location.origin + location.pathname;
  try {
    await navigator.clipboard.writeText(url);
    $("#copy").textContent = "URL copied";
    setTimeout(() => ($("#copy").textContent = "Copy URL"), 2400);
  } catch {
    prompt("Copy this link", url);
  }
};

let chip,
  film = false,
  paused = false,
  elapsed = 0,
  last = 0,
  drag = null;
const target = { x: -0.42, y: 0.33, z: 0.18, split: 0 };
const pose = { ...target };
function separate(active) {
  target.split = Number(active);
  target.x = active ? -1.01 : -0.42;
  target.y = active ? 0.05 : 0.33;
  target.z = active ? 0.56 : 0.18;
  $("#explode").setAttribute("aria-pressed", active);
  $("#explode").textContent = active ? "Reassemble" : "Separate layers";
}
function openViewer(play) {
  film = play;
  elapsed = 0;
  paused = false;
  separate(false);
  Object.assign(pose, target);
  modal.classList.toggle("playing", film);
  modal.showModal();
  scroll.stop();
  if (chip) viewport.append(chip.element);
  $("#pause").textContent = "Pause";
  $(".close").focus();
}
all("[data-view]").forEach(
  (button) => (button.onclick = () => openViewer(false)),
);
$(".play").onclick = () => openViewer(true);
$(".close").onclick = () => modal.close();
modal.onclose = () => {
  if (chip) moveChip(scrollY > productOffset - height ? device : stage);
  viewport.style.opacity = "";
  scroll.start();
  drag = null;
  dirty = true;
};
$("#explode").onclick = () => separate(!target.split);
$("#reset").onclick = () => separate(false);
viewport.onpointerdown = (e) => {
  viewport.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, target.x, target.y];
};
viewport.onpointerup = viewport.onpointercancel = () => (drag = null);
viewport.onpointermove = (e) => {
  if (!drag) return;
  target.y = drag[3] + (e.clientX - drag[0]) * 0.009;
  target.x = drag[2] + (e.clientY - drag[1]) * 0.009;
};
$("#pause").onclick = () => {
  if (elapsed >= 16) elapsed = 0;
  paused = !paused;
  $("#pause").textContent = paused ? "Play" : "Pause";
};
$("#seek").oninput = (e) => (elapsed = +e.target.value);
const filmTitles = [
  "Meet S1",
  "Inside the die",
  "Built for graphics",
  "Sayanka",
];
const filmImages = ["board", "", "", "bench"];
let cut = -1;
function playFilm(dt) {
  if (!paused) elapsed = Math.min(16, elapsed + dt);
  if (elapsed === 16) {
    paused = true;
    $("#pause").textContent = "Replay";
  }
  $("#seek").value = elapsed;
  const i = Math.min(3, Math.floor(elapsed / 4));
  const t = (elapsed - i * 4) / 4;
  if (cut !== i) {
    cut = i;
    $(".film h2").textContent = filmTitles[i];
    $(".filmPhoto").style.backgroundImage = filmImages[i]
      ? "url(/" + filmImages[i] + ".webp)"
      : "none";
    $(".filmPhoto").style.backgroundSize = "cover";
  }
  const fade = ease(t, 0, 0.13) * (i === 3 ? 1 : 1 - ease(t, 0.85, 1));
  $(".filmPhoto").style.opacity = 0.8 * fade;
  $(".filmPhoto").style.transform =
    "scale(" + (reduced ? 1 : i === 0 ? 1 + t * 0.48 : 1.2 - 0.3 * t) + ")";
  $(".film h2").style.opacity = fade;
  viewport.style.opacity = i === 1 || i === 2 ? fade : 0;
  if (chip && i === 1)
    chip.draw({
      size,
      x: -1.12,
      y: 0.08,
      z: t * 1.2,
      split: ease(t, 0, 0.7),
      scale: 0.96,
    });
  if (chip && i === 2)
    chip.draw({
      size,
      x: mix(-1.12, -0.12, t),
      y: mix(0.08, 0.24, t),
      z: 1.2 - t,
      split: 1 - ease(t, 0, 0.65),
      scale: 1 + 0.22 * t,
    });
}

const smooth = (n) =>
  n < 0.5 ? 4 * n * n * n : 1 - Math.pow(-2 * n + 2, 3) / 2;
const jump = (t) =>
  scroll.scrollTo(height * t, {
    immediate: reduced,
    duration: 1.05,
    easing: smooth,
  });
const links = all("nav a");
const hero = $(".hero"),
  photo = $(".photo"),
  board = $(".photo img"),
  contact = $(".contact");
const one = $(".first"),
  two = $(".second"),
  hand = $(".hand-scene"),
  headline = $(".hand-title"),
  guide = $(".register");
const gallery = $(".gallery"),
  bench = $(".bench"),
  windowBox = $(".window"),
  frame = $(".frame"),
  infrared = $(".infrared"),
  panel = $(".panel");
const heatPanel = $(".heat-panel"),
  firstPanel = $(".intro-panel"),
  gauge = $(".gauge"),
  readout = $(".readout");
const device = $(".device"),
  facts = $(".facts"),
  tab = $(".side"),
  macro = $(".macro"),
  lens = $(".lens");
let width,
  height,
  small,
  size,
  offsets,
  productOffset,
  metricsOffset,
  maxScroll,
  tabHeight,
  base,
  win,
  tile,
  deviceSize;
let lastMove = -1000,
  restPosition = 0,
  requestedSlide = 0,
  stable = true;
let px = 0,
  py = 0,
  ax = 0,
  ay = 0,
  glow = 0,
  touch = false,
  active = -1,
  slideFrame = -1,
  dirty = true,
  t = 0;
const opacity = (el, n) => {
  const v = n.toFixed(4);
  if (el.style.opacity !== v) el.style.opacity = v;
};
const interactive = (el, on) => {
  if (el.inert === on) el.inert = !on;
  el.style.pointerEvents = on ? "auto" : "none";
};
const moveChip = (to) => {
  if (chip.element.parentNode !== to) to.append(chip.element);
};
function measure() {
  width = document.documentElement.clientWidth;
  height = $(".stage").offsetHeight;
  small = matchMedia("(max-aspect-ratio: 6/5),(max-width:720px)").matches;
  size = Math.round(Math.min(width, height));
  base = small
    ? Math.min(width * 0.52, height * 0.313)
    : Math.min(width * 0.196, height * 0.406);
  contact.style.width = contact.style.height = base + "px";
  win = small
    ? Math.min(width * 0.664, height * 0.39)
    : Math.min(0.304 * width, 0.626 * height);
  tile = small ? width * 0.193 : Math.min(0.103 * width, 0.21 * height);
  gallery.style.setProperty("--window", win + "px");
  gallery.style.setProperty("--tile", tile + "px");
  offsets = links.map((a) => $(a.hash).getBoundingClientRect().top + scrollY);
  productOffset = $("#product").offsetTop;
  metricsOffset = facts.offsetTop;
  tabHeight = tab.offsetHeight;
  maxScroll = document.documentElement.scrollHeight - innerHeight;
  deviceSize = Math.round(
    Math.min(width * 0.87, height * (small ? 0.565 : 0.735)),
  );
  if (!small && document.body.classList.contains("open")) menu(false);
  dirty = true;
}
measure();
addEventListener("resize", measure);
document.fonts.ready.then(measure);
addEventListener("scroll", () => (dirty = true), { passive: true });
addEventListener("pointermove", (e) => {
  if (reduced || modal.open || e.pointerType !== "mouse") return;
  px = e.clientX / width - 0.5;
  py = e.clientY / height - 0.5;
});
const touchArea = $(".touch");
touchArea.onpointerenter = (e) => {
  if (e.pointerType === "mouse") hand.classList.add("lit");
};
touchArea.onpointerleave = () => hand.classList.toggle("lit", touch);
touchArea.onclick = () => {
  touch = !touch;
  hand.classList.toggle("lit", touch);
  touchArea.setAttribute("aria-pressed", touch);
};
function moveLens(e) {
  const rect = macro.getBoundingClientRect();
  lens.style.setProperty(
    "--x",
    clamp((e.clientX - rect.left) / rect.width) * 100 + "%",
  );
  lens.style.setProperty(
    "--y",
    clamp((e.clientY - rect.top) / rect.height) * 100 + "%",
  );
}
macro.addEventListener("pointermove", moveLens);
macro.addEventListener("pointerdown", moveLens);
$(".next").onclick = () =>
  jump(
    Math.min(
      9.38,
      galleryStart + step * (slideFrame + 1) + (slideFrame === 4 ? 0.65 : 0),
    ),
  );
function fadeSection(el, n, exit = 0) {
  opacity(el, n);
  if (!reduced)
    el.style.transform =
      "translate3d(0," + (1 - n - 2 * exit) * 0.06 * height + "px,0)";
}
function drawGallery() {
  const start = ease(t, 5.46, 6.12),
    zoom = ease(t, 8.44, 9.16);
  opacity(gallery, start * (1 - zoom));
  interactive(gallery, t > 6 && t < 8.55);
  if (t < 5.46 || t > 9.16) return;
  const slide = clamp((t - galleryStart) / (4 * step)) * 4;
  const i = Math.round(slide);
  if (i !== slideFrame) {
    slideFrame = i;
    select(slides, i);
    $(".caption").textContent = captions[i];
    if (!reduced)
      $(".caption").animate([{ opacity: 0.05 }, { opacity: 1 }], {
        duration: 480,
      });
  }
  if (requestedSlide !== slide) {
    restPosition = clamp((restPosition + (slide - requestedSlide)) / 4) * 4;
    requestedSlide = slide;
    if (
      Math.abs(requestedSlide - restPosition) > 0.53 ||
      slide === 0 ||
      slide === 4
    )
      restPosition = slide;
    lastMove = performance.now();
    stable = false;
  }
  paintStrip(stable ? i : restPosition);
  const frameScale = reduced ? 1 : mix(0.43, 1, start);
  windowBox.style.transform = frame.style.transform =
    "scale(" + frameScale + ")";
  opacity(rail, ease(t, 5.93, 6.29) * (1 - ease(t, 8.15, 8.53)));
  opacity(frame, 1 - ease(t, 8.28, 8.52));
  opacity($(".galleryTitle"), 1 - ease(t, 8.16, 8.56));
}
function paintStrip(slide) {
  // Spread thumbnails on either side of the magnified center frame.
  const gutter = (win - tile) * 0.5;
  slides.forEach((button, i) => {
    const distance = i - slide;
    const shift = Math.max(-1, Math.min(1, distance)) * gutter;
    button.style.transform = "translateX(" + shift + "px)";
    button.tabIndex = Math.abs(distance) < 0.5 ? -1 : 0;
  });
  rail.style.transform =
    "translate3d(" +
    (-(tile + 0.0083 * width) * slide - tile * 0.5) +
    "px,-50%,0)";
  reel.style.transform = "translate3d(" + -win * (slide + 0.5) + "px,-50%,0)";
}
function drawBench() {
  const zoom = ease(t, 8.37, 9.14),
    heat = ease(t, 9.69, 10.25);
  opacity(bench, ease(t, 8.32, 8.56));
  interactive(bench, t > 9);
  if (t < 8.32) return;
  const x = (width - win) * 0.5 * (1 - zoom),
    y = (height - win * 1.26) * 0.5 * (1 - zoom);
  bench.style.clipPath = zoom === 1 ? "none" : "inset(" + y + "px " + x + "px)";
  opacity(infrared, heat);
  const show = ease(t, 8.91, 9.32);
  opacity(panel, show);
  if (!reduced)
    panel.style.transform = small
      ? "translateY(" + (1 - show) * 50 + "%)"
      : "translateX(" + (show - 1) * 45 + "%)";
  const thermal = t >= 10.035;
  if (thermal !== panel.classList.contains("thermal")) {
    panel.classList.toggle("thermal", thermal);
    const incoming = thermal ? heatPanel : firstPanel;
    if (!reduced)
      incoming.animate(
        [
          { opacity: 0, translate: "0 17px" },
          { opacity: 1, translate: "0 0" },
        ],
        { duration: 430, easing: "cubic-bezier(.18,.66,.33,1)" },
      );
  }
  for (const el of [readout, gauge]) opacity(el, heat);
  gauge.inert = heat < 0.65;
  opacity($(".pips i"), 1 - 0.65 * heat);
  opacity($(".pips i+i"), 0.35 + 0.65 * heat);
}
function update() {
  dirty = false;
  const y = scrollY;
  t = Math.max(0, y / height);
  // Keep hidden scenes out of the compositor, especially the thermal filter.
  for (const [el, visible] of [
    [photo, t < 0.94],
    [gallery, t > 5.44 && t < 9.2],
    [bench, t > 8.28],
    [hand, t > 2.3 && t < 4.1],
    [infrared, t > 9.77],
    [contact, t < 0.54],
    [hero, t < 0.53],
    [stage, t < 6],
  ]) {
    const visibility = visible ? "visible" : "hidden";
    if (el.style.visibility !== visibility) el.style.visibility = visibility;
  }
  document.body.classList.toggle("scrolled", t > 0.32);
  document.body.classList.toggle(
    "light",
    y + height * 0.048 >= metricsOffset && y + height * 0.048 < productOffset,
  );
  tab.style.setProperty(
    "--progress",
    clamp(y / maxScroll) * (height - tabHeight) + "px",
  );
  const index =
    y >= maxScroll - 2
      ? 3
      : offsets.findLastIndex((top) => top <= y + height * 0.29);
  if (active !== index) {
    active = index;
    links.forEach((l, i) =>
      i === active
        ? l.setAttribute("aria-current", "location")
        : l.removeAttribute("aria-current"),
    );
  }
  if (t > 12.25) return;
  const out = ease(t, 0.015, 0.49),
    peel = ease(t, 0.19, 0.92);
  hero.inert = out > 0.84;
  opacity(hero, 1 - out);
  opacity(photo, 1 - peel);
  opacity(contact, 1 - ease(t, 0.02, 0.48));
  if (reduced) {
    for (const el of [
      $(".headline"),
      $("aside"),
      photo,
      $(".hand"),
      headline,
      one,
      two,
      panel,
    ])
      el.style.transform = "";
    $(".lead").style.marginTop = "";
  } else {
    $(".headline").style.transform = "translate3d(0," + -18 * out + "%,0)";
    $("aside").style.transform = "translate3d(0," + out * 22 + "%,0)";
    $(".lead").style.marginTop = out * 3 + "vh";
    photo.style.transform = "scale(" + (1 + 0.085 * peel) + ")";
  }
  opacity($(".ambience"), ease(t, 0.92, 2.78));
  const a = ease(t, 0.56, 0.89),
    b = ease(t, 2.05, 2.48),
    c = ease(t, 2.24, 2.68),
    d = ease(t, 3.56, 3.99),
    e = ease(t, 3.93, 4.35),
    f = ease(t, 5.03, 5.61);
  fadeSection(one, a * (1 - b), b);
  fadeSection(two, e * (1 - f), f);
  interactive(two, e * (1 - f) > 0.6);
  opacity(hand, c * (1 - d));
  touchArea.style.pointerEvents = t > 2.66 && t < 3.85 ? "auto" : "none";
  touchArea.inert = !(t > 2.66 && t < 3.85);
  if (!reduced) {
    $(".hand").style.transform = "translateY(" + (1 - c + d) * 88 + "%)";
    headline.style.transform = "translateY(" + (1 - c - d) * 26 + "%)";
  }
  opacity(guide, e * (1 - f) * 0.73);
  opacity(stage, 1 - ease(t, 5.5, 5.91));
  drawGallery();
  drawBench();
}
function drawStory() {
  moveChip(stage);
  const lift = ease(t, 0.04, 1.28);
  const turn = ease(t, 1.16, 2.59);
  const rest = ease(t, 1.98, 2.65);
  const expand = ease(t, 3.67, 4.49);
  const leave = ease(t, 5.05, 5.99);
  const split = expand * (1 - leave);
  const move = reduced ? 0 : 1;
  const raised = small
    ? Math.min(width * 0.53, height * 0.32)
    : Math.min(width * 0.274, height * 0.53);
  const palm = Math.min(height * 0.268, width * 0.38);
  const exploded = small
    ? Math.min(width * 0.52, height * 0.292)
    : Math.min(width * 0.256, height * 0.392);
  const pixels = mix(
    mix(mix(mix(base, raised, lift), palm, rest), exploded, expand),
    base * 0.46,
    leave,
  );
  const tilt = lift * (1 - rest);
  const track = rest * (1 - expand);
  const offsetY =
    (small ? (-0.042 - 0.023 * lift) * height * (1 - rest + expand) : 0) +
    (0.109 * height - palm * 0.5) * track;
  const x =
    move *
      (-0.38 * tilt -
        0.85 * Math.sin(turn * Math.PI) -
        0.14 * track +
        ay * 0.35 * tilt) -
    1.02 * split;
  const y =
    move *
      (turn * Math.PI * 2 +
        0.44 * tilt +
        ax * 0.41 * tilt +
        glow * track * Math.PI * 2) +
    split * 0.07;
  const z =
    mix(0.082, 0.19, tilt) - track * 0.079 + split * 0.48 + move * leave * 0.78;
  const shiftX = -ax * 10 * (1 - lift) * move,
    shiftY = -ay * 10 * (1 - lift) * move;
  stage.style.transform =
    "translate3d(" + shiftX + "px," + (offsetY + shiftY) + "px,0)";
  if (t < 1) {
    board.style.transform = "translate3d(" + shiftX + "px," + shiftY + "px,0)";
    contact.style.translate =
      "calc(-50% + " + shiftX + "px) calc(-50% + " + (offsetY + shiftY) + "px)";
  }
  chip.draw({ x, y, z, split, scale: (pixels / size) * 2.18, size });
}
function render(now) {
  requestAnimationFrame(render);
  const dt = Math.min(0.08, (now - last) * 0.001);
  last = now;
  scroll.raf(now);
  const redraw = dirty || Math.abs(scrollY - height * t) > 0.15;
  if (redraw) update();
  if (!stable && t >= 6 && t < 8.45 && now - lastMove <= 155) {
    restPosition = mix(
      restPosition,
      requestedSlide,
      reduced ? 1 : 1 - Math.exp(-dt * 12),
    );
    paintStrip(restPosition);
  } else if (!redraw && !stable && t >= 6 && t < 8.45 && now - lastMove > 155) {
    restPosition = mix(
      restPosition,
      slideFrame,
      reduced ? 1 : 1 - Math.exp(-dt * 9.75),
    );
    stable = Math.abs(restPosition - slideFrame) < 0.0004;
    paintStrip(stable ? slideFrame : restPosition);
  }
  const smoothStep = reduced ? 1 : 1 - Math.exp(-dt * 8.3);
  if (modal.open) {
    if (film) playFilm(dt);
    else if (chip) {
      for (const key in pose)
        pose[key] = mix(pose[key], target[key], smoothStep);
      chip.draw({
        ...pose,
        size,
        scale: (1.13 - 0.27 * pose.split) * (width < height * 0.8 ? 1.21 : 1),
      });
    }
    return;
  }
  if (!chip) return;
  const lit = Number(hand.classList.contains("lit"));
  const still =
    Math.abs(px - ax) + Math.abs(py - ay) + Math.abs(glow - lit) < 0.0003;
  ax = mix(ax, px, smoothStep);
  ay = mix(ay, py, smoothStep);
  glow = mix(glow, lit, 1 - Math.exp(-dt * 5));
  if (t <= 6 && (redraw || !still)) drawStory();
  if (
    scrollY > productOffset - height &&
    scrollY < productOffset + 1.15 * height
  ) {
    if (!redraw && still && now - changeTime > 1160) return;
    moveChip(device);
    const transition = reduced ? 1 : ease(now - changeTime, 0, 1.12e3);
    const spin = transition * Math.PI * 2;
    const arrival = reduced
      ? 1
      : ease(scrollY, productOffset - height * 0.85, productOffset);
    chip.draw({
      size: deviceSize,
      x: -0.54 + ay * 0.21,
      y: 0.28 + ax * 0.37 + spin + (1 - arrival) * 1.4,
      z: 0.32,
      split: 0.33 * Math.sin(transition * Math.PI),
      scale: 1.01 + 0.05 * model,
      model,
    });
  }
}
requestAnimationFrame(render);
let shown = false;
const start = performance.now();
// Decode the later backgrounds after the opening photo has priority.
board
  .decode()
  .then(() => {
    const work = new Image();
    work.src = "/work.webp";
    return work.decode();
  })
  .catch(() => {});
function ready() {
  if (shown) return;
  shown = true;
  setTimeout(
    () => {
      document.body.classList.remove("loading");
      if (!reduced && !avoidAutoplay && scrollY < 20) {
        [
          $("h1"),
          $(".headline p"),
          $("aside"),
          $(".lead"),
          $(".play"),
          $(".scroll"),
        ].forEach((el, i) => {
          el.animate(
            [
              { opacity: 0, translate: "0 20px" },
              { opacity: 1, translate: "0 0" },
            ],
            {
              duration: 810,
              delay: i * 63,
              fill: "backwards",
              easing: "cubic-bezier(.19,.8,.25,1)",
            },
          );
        });
      }
    },
    reduced || avoidAutoplay
      ? 0
      : Math.max(0, 730 - (performance.now() - start)),
  );
}
Promise.all([
  import("./chip.js").then(
    ({ createChip }) =>
      new Promise((resolve) => {
        chip = createChip(modal.open ? viewport : stage, () => {
          dirty = true;
          resolve();
        });
        dirty = true;
        if (!chip.element.matches("canvas")) resolve();
      }),
  ),
  document.fonts.ready,
  board.decode(),
])
  .then(ready)
  .catch(ready);
setTimeout(ready, 2400);
