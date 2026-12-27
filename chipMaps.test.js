import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { noise2D, fbm, createChipMaps } from "./chipMaps.js";

test("procedural noise and fbm stay bounded in [0, 1] and vary across coordinates", () => {
  const samples = [];
  for (let i = 0; i < 16; i++) {
    const n = noise2D(i * 1.37, i * 2.19);
    const f = fbm(i * 0.73, i * 1.11, 4);
    assert.ok(n >= 0 && n <= 1);
    assert.ok(f >= 0 && f <= 1);
    samples.push(f);
  }
  const min = Math.min(...samples);
  const max = Math.max(...samples);
  assert.ok(max - min > 0.05);
});

test("createChipMaps produces valid normal, roughness, and AO maps with NoColorSpace", () => {
  const maps = createChipMaps();
  for (const key of ["metal", "pcb", "silicon", "copper", "mold"]) {
    const bundle = maps[key];
    assert.ok(bundle.normalMap instanceof T.DataTexture);
    assert.ok(bundle.roughnessMap instanceof T.DataTexture);
    assert.ok(bundle.aoMap instanceof T.DataTexture);
    assert.equal(bundle.normalMap.colorSpace, T.NoColorSpace);
    assert.equal(bundle.roughnessMap.colorSpace, T.NoColorSpace);
    assert.equal(bundle.aoMap.colorSpace, T.NoColorSpace);
    assert.equal(bundle.aoMap.channel, 0);

    // Ensure normal map has varied non-flat vectors and roughness/AO vary.
    const nd = bundle.normalMap.image.data;
    const rd = bundle.roughnessMap.image.data;
    let rMin = 255;
    let rMax = 0;
    let nTilt = 0;
    for (let i = 0; i < nd.length; i += 4) {
      nTilt += Math.abs(nd[i] - 128) + Math.abs(nd[i + 1] - 128);
      if (rd[i] < rMin) rMin = rd[i];
      if (rd[i] > rMax) rMax = rd[i];
    }
    assert.ok(nTilt > 0, `${key} normal map should not be flat`);
    assert.ok(rMax > rMin, `${key} roughness map should vary`);
  }
  maps.dispose();
});
