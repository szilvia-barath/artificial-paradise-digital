import * as THREE from 'three';
import MARKS from '../data/wall-marks-faces.json';

// Shader variation for the tiled room surfaces, on top of their textures:
//  - anti-tiling: a slow noise picks one of eight offsets of the texture and blends between
//    neighbours (Quilez' "texture repetition" technique), so the same bricks don't line up
//    every metre. Offsets can be kept to whole courses or tiles (material.userData.surface);
//  - a gentle brightness drift (+-3 %) and the paint's character (coats that differ from course
//    to course, a cream that varies slowly, pits and specks of 1-6 mm): invented in placement,
//    calibrated on the 2025 photographs;
//  - the marks seen in the photographs (stains, damp, chips, cracks, patches), baked from
//    scripts/wall-marks.json by scripts/make_wall_marks.mjs into one map that is read once by
//    world position and face. Until 28 November 2026 three overlays ran on every wall (damp
//    with a tide line, dirt below pipes, patchy whitewash) and 13 stains came from a uniform
//    array; the photographs do not show those overlays, and every mark is in the map now.
// Patched into the materials together with the plan AO (ao.js), which supplies vAoPos.

// props.js registers pipes here; the pipe-dirt overlay is gone (the real grime is in the map).
export const dirtAlong = () => {};

const MAX_FACES = 32;
export function loadWallMarks(uniforms, manager) {
  new THREE.TextureLoader(manager).load(`${import.meta.env.BASE_URL}tex/wall-marks.png`, (t) => {
    t.colorSpace = THREE.NoColorSpace;
    t.flipY = false;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    uniforms.wallMarks.value = t;
  });
}

export function surfaceUniforms() {
  const fa = [];
  const fb = [];
  const fr = [];
  for (let i = 0; i < MAX_FACES; i++) {
    const f = MARKS.faces[i];
    fa.push(f ? new THREE.Vector4(f.axis, f.look, f.plane, f.tol) : new THREE.Vector4(0, 0, 1e6, 0));
    fb.push(f ? new THREE.Vector4(f.along[0], f.along[1], f.sec[0], f.sec[1]) : new THREE.Vector4());
    fr.push(f ? new THREE.Vector4(...f.rect) : new THREE.Vector4());
  }
  // until the map has loaded: no marks (tint 1 = 102/255 x 2.5), no pits
  const blank = new THREE.DataTexture(new Uint8Array([102, 102, 102, 128]), 1, 1, THREE.RGBAFormat);
  blank.needsUpdate = true;
  return {
    wallMarks: { value: blank },
    faceA: { value: fa },
    faceB: { value: fb },
    faceRect: { value: fr },
    faceCount: { value: Math.min(MARKS.faces.length, MAX_FACES) },
  };
}

export const SURFACE_PARS = /* glsl */ `
uniform vec2 surfOffset;
uniform sampler2D wallMarks;
uniform vec4 faceA[${MAX_FACES}];
uniform vec4 faceB[${MAX_FACES}];
uniform vec4 faceRect[${MAX_FACES}];
uniform int faceCount;
float sHash3(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1, 0)), f.x), mix(sHash(i + vec2(0, 1)), sHash(i + vec2(1, 1)), f.x), f.y);
}
float sFbm(vec2 p) {
  return (0.5 * sNoise(p) + 0.25 * sNoise(p * 2.03 + 17.1) + 0.125 * sNoise(p * 4.07 + 3.7) + 0.0625 * sNoise(p * 8.11 + 9.2)) / 0.9375;
}
vec2 sOffset(float i) {
  vec2 o = fract(sin(vec2(3.1, 7.7) * i + vec2(0.3, 1.7)) * vec2(43758.5, 22578.1));
  return mix(o, floor(o / max(surfOffset, 1e-4)) * surfOffset, step(1e-5, surfOffset));
}
vec4 antiTile(sampler2D s, vec2 uv) {
  vec2 dx = dFdx(uv);
  vec2 dy = dFdy(uv);
  float l = sNoise(uv * 0.43) * 8.0;
  float i = floor(l);
  float f = fract(l);
  vec4 a = textureGrad(s, uv + sOffset(i), dx, dy);
  vec4 b = textureGrad(s, uv + sOffset(i + 1.0), dx, dy);
  vec3 d = a.rgb - b.rgb;
  return mix(a, b, smoothstep(0.2, 0.8, f - 0.1 * (d.x + d.y + d.z)));
}
`;

// Replaces three's map_fragment; AO_KIND (0 floor, 1 wall, 2 ceiling) comes from ao.js.
export const SURFACE_FRAG = /* glsl */ `
#if defined(USE_MAP) && defined(SURF_UNWRAPPED)
  diffuseColor *= texture2D(map, vMapUv); // a model's own unwrapped texture: no anti-tiling
#elif defined(USE_MAP)
  diffuseColor *= antiTile(map, vMapUv);
#endif
{
  vec3 wp = vAoPos;
  #if AO_KIND == 1
    vec2 sp = vec2(wp.x + wp.z, wp.y); // walls are axis-aligned: run along them, and up
  #else
    vec2 sp = wp.xz;
  #endif
  // soft drift in tone over a few metres
  diffuseColor.rgb *= 0.97 + 0.06 * sFbm(sp * 0.33 + 4.0);
  #if AO_KIND == 1
    // the paint's character (DSC_0011-0033: thick brushed coats, uneven from course to course,
    // a cream that varies slowly): invented in its placement, calibrated on the photographs
    float c1 = sNoise(vec2(sp.x * 5.0, floor(wp.y / 0.077) * 1.7));
    float c2 = sFbm(sp * vec2(14.0, 30.0) + 5.0);
    diffuseColor.rgb *= 0.95 + 0.07 * c1 + 0.05 * c2;
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.985, 0.94), 0.5 * sFbm(sp * 0.8 + 2.0));
  #endif
  #if AO_KIND != 0
    // the baked marks (scripts/make_wall_marks.mjs): find the face this point lies on by its
    // plane and the way it looks, read the map once
    vec3 gn = normalize(cross(dFdx(wp), dFdy(wp)));
    vec3 mk = vec3(1.0);
    float dens = 0.0;
    for (int i = 0; i < ${MAX_FACES}; i++) {
      if (i >= faceCount) break;
      vec4 fa = faceA[i];
      int ai = int(fa.x + 0.5);
      if (abs(wp[ai] - fa.z) > fa.w || gn[ai] * fa.y < 0.5) continue;
      vec4 fb = faceB[i];
      int bi = ai == 0 ? 2 : 0;
      int ci = ai == 1 ? 2 : 1;
      float al = wp[bi];
      float se = wp[ci];
      if (al < fb.x || al > fb.y || se < fb.z || se > fb.w) continue;
      vec2 q = vec2((al - fb.x) / (fb.y - fb.x), ai == 1 ? (se - fb.z) / (fb.w - fb.z) : (fb.w - se) / (fb.w - fb.z));
      vec4 fr = faceRect[i];
      vec4 t = textureLod(wallMarks, mix(fr.xy, fr.zw, q), 0.0);
      mk = t.rgb * 2.5;
      dens = max(0.0, (t.a - 0.502) * 2.0);
      break;
    }
    diffuseColor.rgb *= mk;
    // pits and specks in the paint (1-6 mm): a few per square metre on whitewashed brick only
    // (the materials that wash), more where the map says; flat plaster and ceilings get none
    // of the base rate
    #ifdef SURF_WASH
      float pitBase = 0.003;
    #else
      float pitBase = 0.0;
    #endif
    vec2 pc = sp / 0.025;
    vec2 cell = floor(pc);
    if (sHash3(cell) < pitBase + 0.02 * dens) {
      vec2 o = vec2(sHash3(cell + 3.3), sHash3(cell + 5.9)) * 0.6 + 0.2;
      float rad = 0.003 + 0.004 * sHash3(cell + 9.7);
      float dd = length((fract(pc) - o) * 0.025);
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.3, 0.26, 0.22), 0.9 * (1.0 - smoothstep(rad * 0.6, rad, dd)));
    }
  #endif
}
`;

// Bump map lookups go through the same anti-tiling, so relief and colour stay together.
export const antiTileBump = (src) => src.replace(/texture2D\(\s*bumpMap,/g, 'antiTile(bumpMap,');
