import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { createChipMaps, createStudioHDRI } from "./chipMaps.js";

/**
 * Inject wrapped-diffuse and backlit subsurface scattering into a physical
 * material so PCB fiberglass and die resin glow subtly under key and rim light.
 */
function applySubsurface(
  material,
  { color, strength = 0.42, wrap = 0.55, power = 2.6, keyDir, rimDir },
) {
  material.userData.sssStrength = { value: strength };
  material.userData.sssColor = { value: new T.Color(color) };
  material.userData.sssKeyDir = { value: keyDir };
  material.userData.sssRimDir = { value: rimDir };
  material.customProgramCacheKey = () => `sss-${color}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSSSStrength = material.userData.sssStrength;
    shader.uniforms.uSSSColor = material.userData.sssColor;
    shader.uniforms.uSSSKeyDir = material.userData.sssKeyDir;
    shader.uniforms.uSSSRimDir = material.userData.sssRimDir;

    shader.fragmentShader =
      `uniform float uSSSStrength;\nuniform vec3 uSSSColor;\nuniform vec3 uSSSKeyDir;\nuniform vec3 uSSSRimDir;\n` +
      shader.fragmentShader.replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
        {
          vec3 N = normalize(geometryNormal);
          vec3 V = normalize(geometryViewDir);
          vec3 L1 = normalize(uSSSKeyDir);
          vec3 L2 = normalize(uSSSRimDir);
          float wrap1 = max(0.0, (dot(N, L1) + ${wrap.toFixed(2)}) / ${(1 + wrap).toFixed(2)});
          float wrap2 = max(0.0, (dot(N, L2) + ${wrap.toFixed(2)}) / ${(1 + wrap).toFixed(2)});
          float back1 = pow(clamp(dot(V, -L1 + N * 0.35), 0.0, 1.0), ${power.toFixed(1)});
          float back2 = pow(clamp(dot(V, -L2 + N * 0.35), 0.0, 1.0), ${power.toFixed(1)});
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);
          float scatter = (wrap1 * 0.35 + wrap2 * 0.25 + back1 * 0.85 + back2 * 0.7) * (0.45 + 0.55 * fresnel);
          reflectedLight.directDiffuse += uSSSColor * scatter * uSSSStrength;
        }`,
      );
  };
}

export function createChip(host, onTexture) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!context) return cssChip(host);

  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  host.append(canvas);

  const scene = new T.Scene();
  const chip = new T.Group();
  const camera = new T.PerspectiveCamera(35, 1, 0.1, 30);
  camera.position.z = 7;

  // Procedural HDRI studio environment + procedural PBR map bundles.
  const hdri = createStudioHDRI(renderer);
  const maps = createChipMaps();
  scene.environment = hdri.envMap;
  scene.environmentIntensity = 1.15;

  scene.add(chip, new T.HemisphereLight(0xfff5e5, 0x705642, 0.65));

  const keyDir = new T.Vector3(5, 4.5, 4).normalize();
  const rimDir = new T.Vector3(1, 2, -4).normalize();

  const keyLight = new T.DirectionalLight(0xffeedc, 2.35);
  keyLight.position.set(5, 4.5, 4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -2.6;
  keyLight.shadow.camera.right = 2.6;
  keyLight.shadow.camera.top = 2.6;
  keyLight.shadow.camera.bottom = -2.6;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.018;
  keyLight.shadow.radius = 3.5;
  scene.add(keyLight);

  function fillLight(color, intensity, x, y, z) {
    const source = new T.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    scene.add(source);
    return source;
  }
  fillLight(0xffbb78, 1.9, -3.5, -1, 0.5);
  fillLight(0xffe6b7, 1.85, 1, 2, -4);

  // The same rotating light used on the hand also reflects off the lid.
  const rim = new T.DirectionalLight(0xfa3790, 0);
  scene.add(rim);

  const metal = (color, bundle = maps.metal, opts = {}) =>
    new T.MeshPhysicalMaterial({
      color,
      metalness: opts.metalness ?? 0.88,
      roughness: opts.roughness ?? 1,
      roughnessMap: bundle.roughnessMap,
      normalMap: bundle.normalMap,
      normalScale: new T.Vector2(opts.normal ?? 0.34, opts.normal ?? 0.34),
      aoMap: bundle.aoMap,
      aoMapIntensity: opts.ao ?? 1.0,
      anisotropy: opts.anisotropy ?? 0.45,
      clearcoat: opts.clearcoat ?? 0.15,
      clearcoatRoughness: 0.22,
    });

  const silver = metal(0xb7b5b2, maps.metal, {
    metalness: 0.9,
    normal: 0.36,
    anisotropy: 0.65,
  });
  const black = new T.MeshStandardMaterial({
    color: 0x101520,
    metalness: 0.18,
    roughness: 0.92,
    roughnessMap: maps.mold.roughnessMap,
    normalMap: maps.mold.normalMap,
    normalScale: new T.Vector2(0.28, 0.28),
    aoMap: maps.mold.aoMap,
    aoMapIntensity: 1.05,
  });
  const copper = metal(0xd68b43, maps.copper, {
    metalness: 0.92,
    normal: 0.32,
    anisotropy: 0.5,
  });
  const blue = new T.MeshPhysicalMaterial({
    color: 0xca8742,
    metalness: 0.72,
    roughness: 0.45,
    roughnessMap: maps.silicon.roughnessMap,
    normalMap: maps.silicon.normalMap,
    normalScale: new T.Vector2(0.26, 0.26),
    aoMap: maps.silicon.aoMap,
    aoMapIntensity: 0.95,
    iridescence: 0.55,
    iridescenceIOR: 1.65,
    clearcoat: 0.65,
    clearcoatRoughness: 0.12,
  });
  const green = new T.MeshPhysicalMaterial({
    color: 0x154033,
    metalness: 0.12,
    roughness: 0.86,
    roughnessMap: maps.pcb.roughnessMap,
    normalMap: maps.pcb.normalMap,
    normalScale: new T.Vector2(0.42, 0.42),
    aoMap: maps.pcb.aoMap,
    aoMapIntensity: 1.1,
    clearcoat: 0.38,
    clearcoatRoughness: 0.2,
    sheen: 0.3,
    sheenColor: new T.Color(0x3ad48a),
    sheenRoughness: 0.45,
  });
  applySubsurface(green, {
    color: 0x26c477,
    strength: 0.46,
    wrap: 0.6,
    power: 2.4,
    keyDir,
    rimDir,
  });

  const pcbGreen = green.clone();
  pcbGreen.color.setHex(0x143a30);
  applySubsurface(pcbGreen, {
    color: 0x24b46e,
    strength: 0.42,
    wrap: 0.6,
    power: 2.4,
    keyDir,
    rimDir,
  });

  const aoMaterials = [silver, black, copper, blue, green, pcbGreen];

  function layer() {
    const group = new T.Group();
    chip.add(group);
    return group;
  }
  const top = layer();
  const core = layer();
  const pcb = layer();
  const contacts = layer();

  function enableShadows(obj) {
    obj.castShadow = true;
    obj.receiveShadow = true;
    return obj;
  }

  function slab(group, w, h, d, z, mat, r = 0.025) {
    const geo = new RoundedBoxGeometry(w, h, d, 2, r);
    if (geo.attributes.uv && !geo.attributes.uv1) {
      geo.setAttribute("uv1", geo.attributes.uv);
    }
    const obj = enableShadows(new T.Mesh(geo, mat));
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
  face.setAttribute("uv1", face.attributes.uv);
  const uv = face.attributes.uv;
  [
    [656, 208],
    [1096, 130],
    [738, 666],
    [1199, 591],
  ].forEach(([x, y], i) => uv.setXY(i, x / 1860, 1 - y / 846));

  const lidMat = new T.MeshPhysicalMaterial({
    map: texture,
    roughness: 0.78,
    roughnessMap: maps.metal.roughnessMap,
    normalMap: maps.metal.normalMap,
    normalScale: new T.Vector2(0.22, 0.22),
    aoMap: maps.metal.aoMap,
    aoMapIntensity: 0.75,
    metalness: 0.24,
    clearcoat: 0.32,
    clearcoatRoughness: 0.26,
    emissiveMap: texture,
    emissive: new T.Color(0x2a2927),
  });
  aoMaterials.push(lidMat);

  const lid = enableShadows(new T.Mesh(face, lidMat));
  lid.position.z = 0.138;
  top.add(lid);
  slab(top, 1.91, 1.91, 0.018, 0.019, copper);
  top.scale.set(0.826, 0.826, 1);

  slab(core, 2, 2, 0.046, -0.021, green);
  slab(core, 1.73, 1.73, 0.009, 0.006, black);
  slab(core, 1.696, 1.696, 0.01, 0.012, copper);
  slab(core, 1.68, 1.68, 0.01, 0.015, black);
  slab(core, 1.2, 1.2, 0.009, 0.024, copper);
  slab(core, 1.2, 1.2, 0.028, 0.005, silver);
  slab(core, 1.15, 1.15, 0.013, 0.022, blue);

  slab(pcb, 1.965, 1.965, 0.038, -0.076, pcbGreen);
  slab(pcb, 1.94, 1.94, 0.011, -0.053, blue);
  slab(pcb, 1.91, 1.91, 0.011, -0.046, black);

  slab(contacts, 1.95, 1.95, 0.035, -0.117, black);
  slab(contacts, 1.91, 1.91, 0.008, -0.14, copper);
  slab(contacts, 1.89, 1.89, 0.01, -0.147, black);

  // All of the BGA contacts share one draw call. The same applies to each trace family.
  function batch(parent, shape, material, placements) {
    if (shape.attributes.uv && !shape.attributes.uv1) {
      shape.setAttribute("uv1", shape.attributes.uv);
    }
    const mesh = enableShadows(
      new T.InstancedMesh(shape, material, placements.length),
    );
    const dummy = new T.Object3D();
    placements.forEach(([x, y, z, angle = 0], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.z = angle;
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    parent.add(mesh);
  }

  const leads = [];
  const resistors = [];
  const solder = [];
  const pins = [];
  const traces = [];
  const parts = [];
  const tiles = [];
  const pads = [];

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

  const dieMat = new T.MeshPhysicalMaterial({
    color: 0x314e6b,
    metalness: 0.55,
    roughness: 0.25,
    roughnessMap: maps.silicon.roughnessMap,
    normalMap: maps.silicon.normalMap,
    normalScale: new T.Vector2(0.3, 0.3),
    iridescence: 0.75,
    iridescenceIOR: 1.8,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const goldMat = metal(0xf1b556, maps.copper, {
    metalness: 0.96,
    roughness: 0.3,
    normal: 0.22,
  });
  const resMat = metal(0x42341e, maps.mold, {
    metalness: 0.2,
    roughness: 0.75,
  });
  const leadMat = metal(0x849b70, maps.metal, {
    metalness: 0.75,
    roughness: 0.45,
  });

  batch(core, new T.BoxGeometry(0.012, 0.07, 0.005), leadMat, leads);
  batch(core, new T.BoxGeometry(0.028, 0.033, 0.024), resMat, resistors);
  batch(core, new T.BoxGeometry(0.029, 0.066, 0.018), silver, solder);

  const corner = new T.Shape();
  corner.moveTo(0, 0);
  corner.lineTo(0.1, 0);
  corner.lineTo(0, 0.1);
  const flag = enableShadows(new T.Mesh(new T.ShapeGeometry(corner), copper));
  flag.position.set(-0.98, -0.98, 0.025);
  core.add(flag);

  batch(contacts, new T.SphereGeometry(0.019, 8, 5), goldMat, pins);
  batch(pcb, new T.BoxGeometry(0.009, 0.69, 0.006), copper, traces);
  batch(contacts, new T.BoxGeometry(0.019, 0.129, 0.015), copper, pads);
  batch(core, new T.BoxGeometry(0.038, 0.122, 0.025), silver, parts);
  batch(core, new T.BoxGeometry(0.116, 0.116, 0.009), dieMat, tiles);

  // Planar reflection + soft-shadow ground plane (fades smoothly to transparent).
  const floorGroup = new T.Group();
  floorGroup.position.set(0, -1.26, 0);
  scene.add(floorGroup);

  const reflectorShader = {
    name: "SoftPlanarReflector",
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uOpacity: { value: 0.24 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec2 vPlaneUv;
      void main() {
        vPlaneUv = uv;
        vUv = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uOpacity;
      varying vec4 vUv;
      varying vec2 vPlaneUv;
      void main() {
        vec4 base = texture2DProj(tDiffuse, vUv);
        float dist = length(vPlaneUv - 0.5);
        float fade = smoothstep(0.49, 0.08, dist);
        float alpha = base.a * fade * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(base.rgb * color, alpha);
      }`,
  };

  const reflector = new Reflector(new T.PlaneGeometry(5.4, 5.4), {
    clipBias: 0.003,
    textureWidth: 256,
    textureHeight: 256,
    color: 0xd9cbb8,
    multisample: 2,
    shader: reflectorShader,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.material.transparent = true;
  reflector.material.depthWrite = false;
  reflector.renderOrder = 1;
  floorGroup.add(reflector);

  const shadowMat = new T.ShadowMaterial({
    color: 0x090402,
    opacity: 0.3,
    transparent: true,
    depthWrite: false,
  });
  const shadowPlane = new T.Mesh(new T.PlaneGeometry(5.4, 5.4), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.004;
  shadowPlane.receiveShadow = true;
  shadowPlane.renderOrder = 2;
  floorGroup.add(shadowPlane);

  const origBeforeRender = reflector.onBeforeRender;
  reflector.onBeforeRender = function (r, s, c, g, m, grp) {
    shadowPlane.visible = false;
    origBeforeRender.call(this, r, s, c, g, m, grp);
    shadowPlane.visible = true;
  };

  // Offscreen multisampled HDR target + directional velocity motion blur pass.
  const rt = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: 4,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
  });

  const postMat = new T.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: rt.texture },
      uVelocity: { value: new T.Vector2(0, 0) },
      uRadial: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uVelocity;
      uniform float uRadial;
      varying vec2 vUv;
      void main() {
        vec2 dir = uVelocity + (vUv - 0.5) * uRadial;
        float speed = length(dir);
        if (speed < 0.00025) {
          gl_FragColor = texture2D(tDiffuse, vUv);
        } else {
          vec4 acc = vec4(0.0);
          float w0 = 0.12;
          float w1 = 0.22;
          float w2 = 0.32;
          vec4 s0 = texture2D(tDiffuse, clamp(vUv - dir, 0.001, 0.999));
          vec4 s1 = texture2D(tDiffuse, clamp(vUv - dir * 0.5, 0.001, 0.999));
          vec4 s2 = texture2D(tDiffuse, vUv);
          vec4 s3 = texture2D(tDiffuse, clamp(vUv + dir * 0.5, 0.001, 0.999));
          vec4 s4 = texture2D(tDiffuse, clamp(vUv + dir, 0.001, 0.999));
          acc += vec4(s0.rgb * s0.a, s0.a) * w0;
          acc += vec4(s1.rgb * s1.a, s1.a) * w1;
          acc += vec4(s2.rgb * s2.a, s2.a) * w2;
          acc += vec4(s3.rgb * s3.a, s3.a) * w1;
          acc += vec4(s4.rgb * s4.a, s4.a) * w0;
          float a = clamp(acc.a, 0.0, 1.0);
          vec3 rgb = a > 0.0001 ? acc.rgb / a : vec3(0.0);
          gl_FragColor = vec4(rgb, a);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const postQuad = new FullScreenQuad(postMat);

  let lastSize = 0;
  let previous = null;
  let wasMoving = false;
  let prevX = 0;
  let prevY = 0;
  let prevZ = 0;
  let prevSplit = 0;
  let hasPrevPose = false;
  let finish = -1;

  const finishes = [0xffffff, 0xc3d7ff, 0xffd196];
  const same = (a, b) => Math.abs(a - b) < 0.0001;
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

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
      if (!wasMoving && previous && previous.every((n, i) => same(n, values[i])))
        return;
      previous = values;

      if (lastSize !== size) {
        renderer.setSize(size, size);
        const pr = renderer.getPixelRatio();
        const pxSize = Math.max(1, Math.round(size * pr));
        const refSize = Math.max(128, Math.round(pxSize * 0.5));
        rt.setSize(pxSize, pxSize);
        reflector.getRenderTarget().setSize(refSize, refSize);
        lastSize = size;
      }

      if (model !== finish) {
        finish = model;
        lidMat.color.setHex(finishes[model]);
        silver.color.setHex([0xbbbab6, 0x849ab9, 0xe3b783][model]);
      }

      // Compute gentle screen-space velocity for subtle motion blur.
      let vx = 0;
      let vy = 0;
      let vSplit = 0;
      if (hasPrevPose) {
        const dx = x - prevX;
        const dy = y - prevY;
        const dz = z - prevZ;
        const ds = split - prevSplit;
        vx = clamp(dy * 0.12 - dz * 0.04, -0.011, 0.011);
        vy = clamp(-dx * 0.12, -0.011, 0.011);
        vSplit = clamp(ds * 0.14, -0.01, 0.01);
      }
      prevX = x;
      prevY = y;
      prevZ = z;
      prevSplit = split;
      hasPrevPose = true;

      const speed = Math.hypot(vx, vy) + Math.abs(vSplit);
      wasMoving = speed > 0.0003;
      postMat.uniforms.uVelocity.value.set(vx, vy);
      postMat.uniforms.uRadial.value = vSplit;

      rim.intensity = 2.6 * light;
      if (light) {
        rim.color.setHSL((0.88 + Math.sin(phase) * 0.205) % 1, 0.97, 0.58);
        rim.position.set(3 * Math.cos(phase), 3 * Math.sin(phase), 3);
      }

      // Dynamic cavity ambient occlusion relaxes as layers separate.
      const aoBlend = 1.1 - clamp(split * 1.35, 0, 1) * 0.72;
      for (const mat of aoMaterials) {
        mat.aoMapIntensity = aoBlend;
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

      // Planar reflection & soft floor shadow fade in when lifted/tilted/exploded.
      const tiltAmount = Math.abs(x) + Math.abs(y) + split * 2.2;
      const floorStrength = clamp((tiltAmount - 0.14) / 0.45, 0, 1);
      floorGroup.visible = floorStrength > 0.01;
      if (floorGroup.visible) {
        floorGroup.position.y = -1.26 * Math.max(0.72, scale);
        reflector.material.uniforms.uOpacity.value = 0.24 * floorStrength;
        shadowMat.opacity = 0.3 * floorStrength;
      }

      // Render 3D scene (with planar reflection & soft shadows) to HDR target.
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, camera);

      // Composite to screen with subtle directional motion blur & ACES tone mapping.
      renderer.setRenderTarget(null);
      postQuad.render(renderer);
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
