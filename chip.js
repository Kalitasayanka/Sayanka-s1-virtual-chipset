import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function createChip(host, onTexture) {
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
  scene.add(chip, new T.HemisphereLight(0xfff5e5, 0x927054, 1.05));
  function light(color, intensity, x, y, z) {
    const source = new T.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
  }
  light(0xffeedc, 2.7, 5, 3, 4);
  light(0xffbb78, 3, -3, -1, 0);
  light(0xffe6b7, 2.6, 1, 2, -4);
  // The same rotating light used on the hand also reflects off the lid.
  const rim = new T.DirectionalLight(0xfa3790, 0);
  scene.add(rim);
  const metal = (color, shine = 54, specular = 0x939bad) =>
    new T.MeshPhongMaterial({ color, shininess: shine, specular });
  const silver = metal(0xb7b5b2),
    black = metal(0x101520),
    copper = metal(0xd68b43),
    blue = new T.MeshBasicMaterial({ color: 0xca8742 });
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
  const texture = new T.TextureLoader().load(
    "/board.webp",
    onTexture,
    undefined,
    onTexture,
  );
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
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
      specular: 0x46484c,
      shininess: 16,
      emissiveMap: texture,
      emissive: 0x666563,
    }),
  );
  lid.position.z = 0.138;
  top.add(lid);
  slab(top, 1.91, 1.91, 0.018, 0.019, copper);
  top.scale.set(0.826, 0.826, 1);
  const green = metal(0x14372e, 64, 0x48524b);
  slab(core, 2, 2, 0.046, -0.021, green);
  slab(core, 1.73, 1.73, 0.009, 0.006, black);
  slab(core, 1.696, 1.696, 0.01, 0.012, copper);
  slab(core, 1.68, 1.68, 0.01, 0.015, black);
  slab(core, 1.2, 1.2, 0.009, 0.024, copper);

  slab(core, 1.2, 1.2, 0.028, 0.005, silver);
  slab(core, 1.15, 1.15, 0.013, 0.022, blue);
  slab(pcb, 1.965, 1.965, 0.038, -0.076, metal(0x143a30));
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
  const leads = [],
    resistors = [],
    solder = [],
    pins = [],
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
    for (let j = -23; j <= 23; j++) {
      leads.push(point(j * 0.039, 0.943, 0.006));
      if (Math.abs(j) % 7 < 2 || Math.abs(j) > 20) continue;
      resistors.push(point(j * 0.043, 0.908, 0.023));
      solder.push(point(j * 0.043, 0.908, 0.016));
    }
    for (let j = -22; j <= 22; j++) {
      traces.push(point(j * 0.039, 0.57, -0.038));
      if (j % 2 === 0) parts.push(point(j * 0.032, 0.73, 0.023));
      pads.push(point(j * 0.038, 0.815, -0.094));
    }
  }
  for (let i = -4; i <= 4; i++)
    for (let j = -4; j <= 4; j++) tiles.push([i * 0.123, j * 0.123, 0.032]);
  batch(
    core,
    new T.BoxGeometry(0.012, 0.07, 0.005),
    metal(0x849b70, 15),
    leads,
  );
  batch(
    core,
    new T.BoxGeometry(0.028, 0.033, 0.024),
    metal(0x42341e),
    resistors,
  );
  batch(core, new T.BoxGeometry(0.029, 0.066, 0.018), silver, solder);
  const corner = new T.Shape();
  corner.moveTo(0, 0);
  corner.lineTo(0.1, 0);
  corner.lineTo(0, 0.1);
  const flag = new T.Mesh(new T.ShapeGeometry(corner), copper);
  flag.position.set(-0.98, -0.98, 0.025);
  core.add(flag);
  batch(contacts, new T.SphereGeometry(0.019, 8, 5), metal(0xf1b556, 20), pins);
  batch(pcb, new T.BoxGeometry(0.009, 0.69, 0.006), copper, traces);
  batch(contacts, new T.BoxGeometry(0.019, 0.129, 0.015), copper, pads);
  batch(core, new T.BoxGeometry(0.038, 0.122, 0.025), silver, parts);
  batch(
    core,
    new T.BoxGeometry(0.116, 0.116, 0.009),
    metal(0x314e6b, 12),
    tiles,
  );
  // Switch off the hidden parts for the face-on opening scene.
  let lastSize, previous;
  let finish = -1;
  const finishes = [0xffffff, 0xb4cefe, 0xffcb8a];
  const same = (a, b) => Math.abs(a - b) < 0.0001;
  return {
    element: canvas,
    draw({
      x,
      y,
      z,
      split,
      scale,
      size,
      model = 0,
      light = 0,
      phase = 0,
      landing = 0,
    }) {
      const values = [
        x,
        y,
        z,
        split,
        scale,
        size,
        model,
        light,
        phase,
        landing,
        texture.version,
      ];
      if (previous && previous.every((n, i) => same(n, values[i]))) return;
      previous = values;
      if (lastSize !== size) {
        renderer.setSize(size, size);
        lastSize = size;
      }
      if (model !== finish) {
        finish = model;
        lid.material.color.setHex(finishes[model]);
        silver.color.setHex([0xbbbab6, 0x849ab9, 0xe3b783][model]);
      }
      rim.intensity = 2.6 * light;
      if (light) {
        rim.color.setHSL((0.88 + Math.sin(phase) * 0.205) % 1, 0.97, 0.58);
        rim.position.set(3 * Math.cos(phase), 3 * Math.sin(phase), 3);
      }
      const closed = split < 0.003 && Math.cos(x) * Math.cos(y) > 0.25;
      contacts.visible = !closed;
      pcb.visible = !closed;
      chip.rotation.set(x, y, z, "XYZ");
      chip.scale.setScalar(scale);
      top.position.z = split * (0.84 + 0.25 * landing);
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
