import * as T from "three";

// Deterministic 2D hash and smooth value noise for procedural surface detail.
function hash2(ix, iy, seed = 0) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function noise2D(x, y, period = 256, seed = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = fade(x - xi);
  const yf = fade(y - yi);

  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);

  const u = a + (b - a) * xf;
  const v = c + (d - c) * xf;
  return u + (v - u) * yf;
}

export function fbm(x, y, octaves = 4, period = 256, seed = 0) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2D(x * freq, y * freq, period * freq, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function makeDataTexture(data, size, { repeat = 1, clamp = false } = {}) {
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat, T.UnsignedByteType);
  tex.colorSpace = T.NoColorSpace;
  tex.wrapS = tex.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = true;
  tex.channel = 0;
  tex.needsUpdate = true;
  return tex;
}

function buildMapBundle(
  size,
  heightFn,
  { roughnessFn, aoFn, normalStrength = 2.0, repeat = 1, clampAO = true },
) {
  const heights = new Float32Array(size * size);
  const roughData = new Uint8Array(size * size * 4);
  const aoData = new Uint8Array(size * size * 4);
  const normData = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      heights[y * size + x] = heightFn(u, v);
    }
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const idx = y * size + x;
      const h = heights[idx];
      const dx = (heights[y * size + xm] - heights[y * size + xp]) * normalStrength;
      const dy = (heights[ym * size + x] - heights[yp * size + x]) * normalStrength;
      const invLen = 1 / Math.hypot(dx, dy, 1);

      const off = idx * 4;
      normData[off] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      normData[off + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      normData[off + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      normData[off + 3] = 255;

      const r = Math.max(0, Math.min(255, Math.round(roughnessFn(u, v, h) * 255)));
      roughData[off] = roughData[off + 1] = roughData[off + 2] = r;
      roughData[off + 3] = 255;

      const ao = Math.max(0, Math.min(255, Math.round(aoFn(u, v, h) * 255)));
      aoData[off] = aoData[off + 1] = aoData[off + 2] = ao;
      aoData[off + 3] = 255;
    }
  }

  return {
    normalMap: makeDataTexture(normData, size, { repeat }),
    roughnessMap: makeDataTexture(roughData, size, { repeat }),
    aoMap: makeDataTexture(aoData, size, { repeat: 1, clamp: clampAO }),
  };
}

function edgeCavityAO(u, v, depth = 0.28) {
  const dx = Math.abs(u - 0.5) * 2;
  const dy = Math.abs(v - 0.5) * 2;
  const rim = Math.max(dx, dy);
  const corner = Math.min(1, Math.hypot(dx, dy) * 0.72);
  return 1 - depth * Math.pow(Math.max(rim, corner), 2.4);
}

/**
 * Build procedural normal, roughness, and ambient-occlusion map bundles for
 * the S1 chipset's brushed metal lid, FR4 PCB weave, silicon die, and copper.
 */
export function createChipMaps() {
  const metal = buildMapBundle(
    256,
    (u, v) => {
      const brush = fbm(u * 6, v * 96, 3, 64, 11);
      const grain = fbm(u * 40, v * 40, 2, 64, 29);
      return brush * 0.72 + grain * 0.28;
    },
    {
      normalStrength: 1.65,
      roughnessFn: (_u, _v, h) => 0.24 + h * 0.22,
      aoFn: (u, v, h) => edgeCavityAO(u, v, 0.24) * (0.9 + h * 0.1),
    },
  );

  const pcb = buildMapBundle(
    256,
    (u, v) => {
      const weave =
        0.5 +
        0.25 * Math.sin(u * Math.PI * 44) * Math.cos(v * Math.PI * 44) +
        0.25 * Math.cos(u * Math.PI * 22 + v * Math.PI * 22);
      const micro = fbm(u * 28, v * 28, 3, 64, 47);
      return weave * 0.6 + micro * 0.4;
    },
    {
      normalStrength: 2.2,
      roughnessFn: (_u, _v, h) => 0.34 + h * 0.28,
      aoFn: (u, v, h) => {
        // Darken under the center die footprint and outer bezel shadow.
        const dist = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
        const innerCrevice = dist < 0.64 ? 0.76 + (0.64 - dist) * 0.25 : 1;
        return edgeCavityAO(u, v, 0.3) * innerCrevice * (0.92 + h * 0.08);
      },
    },
  );

  const silicon = buildMapBundle(
    256,
    (u, v) => {
      const cell =
        (Math.abs(Math.sin(u * Math.PI * 16)) > 0.96 ||
        Math.abs(Math.sin(v * Math.PI * 16)) > 0.96
          ? 0.2
          : 0.75) * 0.5;
      const noise = fbm(u * 44, v * 44, 3, 64, 73);
      return cell + noise * 0.5;
    },
    {
      normalStrength: 1.4,
      roughnessFn: (_u, _v, h) => 0.1 + h * 0.16,
      aoFn: (u, v, h) => edgeCavityAO(u, v, 0.22) * (0.92 + h * 0.08),
    },
  );

  const copper = buildMapBundle(
    256,
    (u, v) => {
      const streaks = fbm(u * 56, v * 12, 3, 64, 97);
      const grain = fbm(u * 32, v * 32, 2, 64, 113);
      return streaks * 0.65 + grain * 0.35;
    },
    {
      normalStrength: 1.75,
      roughnessFn: (_u, _v, h) => 0.2 + h * 0.2,
      aoFn: (u, v, h) => edgeCavityAO(u, v, 0.28) * (0.9 + h * 0.1),
    },
  );

  const mold = buildMapBundle(
    128,
    (u, v) => fbm(u * 48, v * 48, 4, 64, 139),
    {
      normalStrength: 2.1,
      roughnessFn: (_u, _v, h) => 0.56 + h * 0.26,
      aoFn: (u, v, h) => edgeCavityAO(u, v, 0.34) * (0.88 + h * 0.12),
    },
  );

  const bundles = [metal, pcb, silicon, copper, mold];
  return {
    metal,
    pcb,
    silicon,
    copper,
    mold,
    dispose() {
      for (const b of bundles) {
        b.normalMap.dispose();
        b.roughnessMap.dispose();
        b.aoMap.dispose();
      }
    },
  };
}

/**
 * Generate an equirectangular HDR studio environment map via PMREMGenerator for
 * physically based reflections on brushed metal, copper, and silicon layers.
 */
export function createStudioHDRI(renderer) {
  const width = 512;
  const height = 256;
  const data = new Float32Array(width * height * 4);

  const softbox = (u, v, cu, cv, rw, rh, power) => {
    const du = Math.min(Math.abs(u - cu), 1 - Math.abs(u - cu)) / rw;
    const dv = Math.abs(v - cv) / rh;
    const d = Math.max(du, dv);
    if (d >= 1) return 0;
    const edge = 1 - Math.pow(d, 3);
    return edge * edge * power;
  };

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    const phi = v * Math.PI;
    const up = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const u = x / width;
      const noise = fbm(u * 12, v * 6, 2, 32, 7) * 0.06;

      // Ambient studio dome gradient
      const horizon = Math.exp(-Math.pow(up * 2.4, 2));
      let r = 0.09 + 0.18 * horizon + noise;
      let g = 0.075 + 0.14 * horizon + noise * 0.85;
      let b = 0.07 + 0.13 * horizon + noise * 0.75;

      // Overhead warm softbox key light
      const key = softbox(u, v, 0.28, 0.24, 0.16, 0.13, 6.8);
      r += key * 1.05;
      g += key * 0.92;
      b += key * 0.76;

      // Opposing cool studio fill panel
      const fill = softbox(u, v, 0.76, 0.34, 0.14, 0.16, 3.2);
      r += fill * 0.68;
      g += fill * 0.84;
      b += fill * 1.15;

      // Warm copper/amber rim strip near horizon
      const rim = softbox(u, v, 0.52, 0.58, 0.22, 0.08, 3.6);
      r += rim * 1.15;
      g += rim * 0.56;
      b += rim * 0.32;

      // Crisp overhead specular strip for lid bevel highlights
      const strip = softbox(u, v, 0.12, 0.14, 0.11, 0.045, 5.4);
      r += strip * 1.0;
      g += strip * 0.96;
      b += strip * 0.9;

      const idx = (y * width + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 1;
    }
  }

  const equirect = new T.DataTexture(data, width, height, T.RGBAFormat, T.FloatType);
  equirect.mapping = T.EquirectangularReflectionMapping;
  equirect.colorSpace = T.LinearSRGBColorSpace;
  equirect.magFilter = T.LinearFilter;
  equirect.minFilter = T.LinearFilter;
  equirect.needsUpdate = true;

  const pmrem = new T.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTarget = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();

  return {
    envMap: envTarget.texture,
    dispose() {
      envTarget.dispose();
    },
  };
}
