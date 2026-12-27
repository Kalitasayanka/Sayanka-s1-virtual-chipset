import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function createChip(host) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return cssChip(host);
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  host.append(canvas);
  const scene = new T.Scene(),
    chip = new T.Group();
  const camera = new T.PerspectiveCamera(35, 1, 0.1, 30);
  camera.position.z = 7;
  scene.add(chip, new T.HemisphereLight(0xe1edff, 0x36508c, 1.35));
  function light(color, intensity, x, y, z) {
    const source = new T.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  }
  light(0xf9fbff, 2.2, -4, 5, 4);
  light(0x448fff, 4, 3, -2, 0);
  light(0xffffff, 1.8, 1, 2, -4);
  const metal = (color, shine = 54, specular = 0x939bad) =>
    new T.MeshPhongMaterial({ color, shininess: shine, specular });
  const silver = metal(0x97a1b4),
    black = metal(0x101520),
    copper = metal(0xd68b43),
    blue = new T.MeshBasicMaterial({ color: 0x236dff });
  function layer() {
    const group = new T.Group();
    chip.add(group);
    return group;
  }
  const top = layer(),
    core = layer(),
    pcb = layer(),
    contacts = layer();
  function slab(group, w, h, d, z, mat, r = 0.025) {
    const obj = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat);
    obj.position.z = z;
    group.add(obj);
    return obj;
  }
  slab(top, 2, 2, 0.105, 0.075, silver);
  slab(top, 1.983, 1.983, 0.023, 0.126, black);
  // Project the photographed top face onto the lid, matching the four corners.
  const texture = new T.Texture(document.querySelector(".board img"));
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  if (texture.image.complete) texture.needsUpdate = true;
  else
    texture.image.addEventListener("load", () => (texture.needsUpdate = true), {
      once: true,
    });
  const face = new T.PlaneGeometry(1.97, 1.97);
  const uv = face.attributes.uv;
  [
    [656, 208],
    [1096, 130],
    [738, 666],
    [1199, 591],
  ].forEach(([x, y], i) => uv.setXY(i, x / 1860, 1 - y / 846));
  const lid = new T.Mesh(
    face,
    new T.MeshPhongMaterial({
      map: texture,
      specular: 0x32333a,
      shininess: 16,
      emissiveMap: texture,
      emissive: 0x434343,
    }),
  );
  lid.position.z = 0.138;
  top.add(lid);
  slab(top, 1.91, 1.91, 0.018, 0.019, copper);
  slab(core, 1.88, 1.88, 0.04, -0.021, black);
  slab(core, 1.2, 1.2, 0.028, 0.005, silver);
  slab(core, 1.15, 1.15, 0.013, 0.022, blue);
  slab(pcb, 1.965, 1.965, 0.038, -0.076, metal(0x0d2531));
  slab(pcb, 1.94, 1.94, 0.011, -0.053, blue);
  slab(pcb, 1.91, 1.91, 0.011, -0.046, black);
  slab(contacts, 1.95, 1.95, 0.035, -0.117, black);
  slab(contacts, 1.91, 1.91, 0.008, -0.14, copper);
  slab(contacts, 1.89, 1.89, 0.01, -0.147, black);
  // All of the BGA contacts share one draw call. The same applies to each trace family.
  function batch(parent, shape, material, placements) {
    const mesh = new T.InstancedMesh(shape, material, placements.length);
    const dummy = new T.Object3D();
    placements.forEach(([x, y, z, angle = 0], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.z = angle;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    parent.add(mesh);
  }
  const pins = [],
    traces = [],
    parts = [],
    tiles = [],
    pads = [];
  for (let i = 0; i < 38; i++)
    for (let j = 0; j < 38; j++) {
      if (Math.abs(i - 18.5) < 6 && Math.abs(j - 18.5) < 6) continue;
      pins.push([(i - 18.5) * 0.048, (j - 18.5) * 0.048, -0.157]);
    }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const point = (x, y, z) => [
      x * Math.cos(a) - y * Math.sin(a),
      y * Math.cos(a) + x * Math.sin(a),
      z,
      a,
    ];
    for (let j = -22; j <= 22; j++) {
      traces.push(point(j * 0.039, 0.57, -0.038));
      if (j % 2 === 0) parts.push(point(j * 0.037, 0.795, 0.009));
      pads.push(point(j * 0.038, 0.815, -0.094));
    }
  }
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++) tiles.push([i * 0.123, j * 0.123, 0.032]);
  batch(contacts, new T.SphereGeometry(0.019, 8, 5), metal(0xf1b556, 20), pins);
  batch(pcb, new T.BoxGeometry(0.009, 0.69, 0.006), copper, traces);
  batch(contacts, new T.BoxGeometry(0.019, 0.129, 0.015), copper, pads);
  batch(core, new T.BoxGeometry(0.038, 0.122, 0.025), silver, parts);
  batch(
    core,
    new T.BoxGeometry(0.116, 0.116, 0.009),
    metal(0x1842af, 12),
    tiles,
  );
  let lastSize, previous;
  const same = (a, b) => Math.abs(a - b) < 0.0001;
  return {
    element: canvas,
    draw({ x, y, z, split, scale, size }) {
      const values = [x, y, z, split, scale, size, texture.version];
      if (previous && previous.every((n, i) => same(n, values[i]))) return;
      previous = values;
      if (lastSize !== size) {
        renderer.setSize(size, size);
        lastSize = size;
      }
      chip.rotation.set(x, y, z, "XYZ");
      chip.scale.setScalar(scale);
      top.position.z = split * 0.84;
      core.position.z = split * 0.215;
      pcb.position.z = -split * 0.32;
      contacts.position.z = -split * 0.84;
      renderer.render(scene, camera);
    },
  };
}

// CSS perspective view for browsers with hardware acceleration disabled.
function cssChip(host) {
  const element = document.createElement("div");
  element.className = "fallback";
  element.innerHTML = "<div><i></i><i></i><i></i><i><span></span></i></div>";
  host.append(element);
  const layers = Array.from(element.firstChild.children);
  return {
    element,
    draw({ x, y, z, split, scale, size }) {
      element.style.width = size + "px";
      element.firstChild.style.transform =
        "scale(" +
        scale +
        ") rotateX(" +
        x +
        "rad) rotateY(" +
        y +
        "rad) rotateZ(" +
        -z +
        "rad)";
      layers.forEach(
        (node, i) =>
          (node.style.transform =
            "translateZ(" + (i - 1.5) * size * (0.016 + 0.11 * split) + "px)"),
      );
    },
  };
}
