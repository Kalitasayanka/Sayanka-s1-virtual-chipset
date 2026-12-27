import Lenis from "lenis";
import "lenis/dist/lenis.css";

const $ = (s) => document.querySelector(s);
const all = (s) => Array.from(document.querySelectorAll(s));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const scroll = new Lenis({ smoothWheel: !reduced, lerp: 0.095 });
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
      scroll.scrollTo($(a.hash), { immediate: reduced, duration: 1.25 });
    }),
);
$(".scroll").onclick = () =>
  scroll.scrollTo($(".stage").clientHeight * 1.04, {
    immediate: reduced,
    duration: 1.2,
  });

const captions = [
  "Ray tracing follows city lights across wet asphalt, right down to the reflection in a puddle.",
  "Neural cores run image models on your desktop. Try another material or a new pose without uploading your work.",
  "Preview the way glass bends light as you change its shape, before you commit to a final render.",
];
function select(group, index) {
  group.forEach((btn, i) => btn.setAttribute("aria-pressed", i === index));
}
const slides = all(".strip button");
function slide(index) {
  select(slides, index);
  $(".caption").textContent = captions[index];
}
slides.forEach((b, i) => (b.onclick = () => slide(i)));
$("#load").oninput = (e) => {
  $(".heat").style.setProperty("--load", e.target.value / 100);
  $("output").textContent = e.target.value + "%";
};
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
  $(".device").style.filter = [
    "none",
    "hue-rotate(51deg)",
    "hue-rotate(-43deg)",
  ][index];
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
  if (chip) stage.append(chip.element);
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
const filmImages = ["board", "", "", "graphics"];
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
      ? "url(/" + filmImages[i] + ".png)"
      : "none";
    $(".filmPhoto").style.backgroundSize = i === 3 ? "contain" : "cover";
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
const links = all("nav a");
let height,
  width,
  size,
  small,
  boardWidth,
  storyEnd,
  galleryStart,
  galleryLength,
  offsets;
let scrollFrame = 0,
  slideFrame = -1,
  dirty = true,
  active = -1;
const hero = $(".hero"),
  photo = $(".photo"),
  board = $(".board");
const one = $(".first"),
  two = $(".second");
function measure() {
  width = document.documentElement.clientWidth;
  height = $(".stage").offsetHeight;
  small = width / height <= 1.2;
  size = Math.round(Math.min(width, height));
  boardWidth = board.offsetWidth;
  storyEnd = $("#intro").offsetHeight - height;
  galleryStart = $(".gallery").offsetTop;
  galleryLength = $(".gallery").offsetHeight - height;
  offsets = links.map((a) => $(a.hash).offsetTop);
  if (!small && document.body.classList.contains("open")) menu(false);
  dirty = true;
}
measure();
addEventListener("resize", measure);
document.fonts.ready.then(measure);
addEventListener("scroll", () => (dirty = true), { passive: true });
let px = 0,
  py = 0,
  ax = 0,
  ay = 0;
addEventListener("pointermove", (event) => {
  if (reduced || event.pointerType !== "mouse" || modal.open) return;
  px = event.clientX / width - 0.5;
  py = event.clientY / height - 0.5;
});
function update() {
  dirty = false;
  const y = scrollY;
  document.body.classList.toggle("scrolled", y > height * 0.24);
  let index = offsets.findLastIndex((top) => y + height * 0.32 >= top);
  if (index !== active) {
    active = index;
    links.forEach((a, i) =>
      i === index
        ? a.setAttribute("aria-current", "location")
        : a.removeAttribute("aria-current"),
    );
  }
  const nextSlide = Math.round(clamp((y - galleryStart) / galleryLength) * 2);
  if (slideFrame !== nextSlide) {
    slideFrame = nextSlide;
    slide(nextSlide);
  }
  const f = (scrollFrame = clamp(y / storyEnd));
  const reveal = ease(f, 0.01, 0.19),
    retreat = ease(f, 0.02, 0.29);
  hero.style.opacity = 1 - reveal;
  hero.inert = reveal > 0.85;
  hero.style.transform = reduced ? "" : "translateY(" + -6 * reveal + "%)";
  photo.style.opacity = 1 - retreat;
  stage.style.opacity = ease(f, 0, 0.105);
  const first = ease(f, 0.22, 0.36) * (1 - ease(f, 0.45, 0.58));
  const second = ease(f, 0.66, 0.81);
  one.style.opacity = first;
  two.style.opacity = second;
  two.inert = second < 0.6;
  two.style.pointerEvents = second > 0.6 ? "auto" : "none";
  if (!reduced) {
    one.style.transform = "translateY(" + (1 - first) * 28 + "px)";
    two.style.transform = "translateY(" + (1 - second) * 28 + "px)";
  }
}
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  scroll.raf(now);
  const redraw = dirty;
  if (dirty) update();
  const smoothing = reduced ? 1 : 1 - Math.exp(-dt * 9);
  if (modal.open) {
    if (film) playFilm(dt);
    else if (chip) {
      for (const key of Object.keys(pose))
        pose[key] = mix(pose[key], target[key], smoothing);
      chip.draw({ ...pose, size, scale: 1.15 - 0.25 * pose.split });
    }
    return;
  }
  if (scrollY > storyEnd + height) return;
  const f = scrollFrame;
  if (!redraw && Math.abs(px - ax) + Math.abs(py - ay) < 0.0003) return;
  ax = mix(ax, px, smoothing);
  ay = mix(ay, py, smoothing);
  if (f < 0.3 && !reduced)
    board.style.transform =
      "translate(" +
      -ax * 13 +
      "px," +
      -ay * 12 +
      "px) scale(" +
      (1 + ease(f, 0, 0.3) * 0.04) +
      ")";
  if (!chip || f === 0) return;
  const lift = ease(f, 0.1, 0.34);
  const split = ease(f, 0.47, 0.84);
  const resting = (0.53 * boardWidth) / size;
  const mainScale = small
    ? Math.min(1.18, (0.76 * height) / size)
    : Math.min(1.13, (0.67 * width) / size);
  const startY = small ? -0.065 : 0.014;
  stage.style.transform =
    "translateY(" + mix(startY, small ? -0.02 : 0, lift) * 100 + "%)";
  chip.draw({
    size,
    x: reduced
      ? -0.45 - 0.55 * split
      : lift * (-0.32 + ay * 0.32) - split * 0.72,
    y: reduced ? 0.2 : lift * (0.36 + ax * 0.38) * (1 - split) + split * 0.09,
    z: 0.175 + lift * 0.09 + split * 0.37,
    split,
    scale: mix(resting, mainScale, lift) * (1 - 0.18 * split),
  });
}
requestAnimationFrame(animate);
import("./chip.js").then(({ createChip }) => {
  chip = createChip(modal.open ? viewport : stage);
  $(".board img")
    .decode()
    .then(() => (dirty = true))
    .catch(() => {});
  dirty = true;
});
