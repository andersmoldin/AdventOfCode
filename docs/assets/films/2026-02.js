// Advent of Code 2026, dag 2 – en kort ASCII-film.
//
// Hela bilden är en Three.js-scen som renderas genom AsciiEffect, med samma motor,
// nissar, tåg och gran som dag 1. Pusslets indata är manuset: roboten på gården
// följer programmet längs färgade waypoint-stolpar, först som det är (del 1) och
// sedan omordnat längst först (del 2). Stjärnorna hamnar i granen på torget.
//
// Enda datakällan är docs/2026/02.data.json: [{ farg, antal }, ...], alltså bara hur
// många instruktioner av varje färg programmet har – aldrig ordningen.
//
// Filens delar: 1–4 hjälpfunktioner, nissriggen och rekvisita (som dag 1),
// 5 scenerna (åkern, torget), 6 ASCII-ytan, 7 tidslinjen, 8 uppspelningen.

import * as THREE from 'three';
import { AsciiEffect } from 'three/addons/effects/AsciiEffect.js';

// ───────────────────────────── 1. Hjälpfunktioner ─────────────────────────────

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
/** Hur långt x har kommit mellan a och b, 0..1. */
const sat = (x, a, b) => clamp((x - a) / (b - a));
/** Som sat men mjukt in och ut. */
const ease = (x, a, b) => smooth(sat(x, a, b));
const fract = (x) => x - Math.floor(x);
const hash = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
/** Mjukt, deterministiskt "brus" i -1..1 – används för vind, skak och fladder. */
const wob = (t, seed = 0) =>
  Math.sin(t * 1.0 + seed * 1.7) * 0.5 + Math.sin(t * 2.3 + seed * 3.1) * 0.3 + Math.sin(t * 4.7 + seed * 5.3) * 0.2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Nyckelbilder: keys = [[u, värde], ...] där värde är ett tal eller en lista av tal. */
function kf(u, keys) {
  if (u <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (u >= last[0]) return last[1];
  let i = 1;
  while (keys[i][0] < u) i++;
  const [u0, a] = keys[i - 1];
  const [u1, b] = keys[i];
  const f = smooth((u - u0) / (u1 - u0));
  return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], f)) : lerp(a, b, f);
}
const mix3 = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const arr = (v) => [v.x, v.y, v.z];

// ─────────────────────── 2. Geometri- och materialhjälp ───────────────────────

const matCache = new Map();
/** Belyst, plattskuggat material (delas mellan nät med samma färg). */
function M(color, opt = null) {
  const key = color + (opt ? JSON.stringify(opt) : '');
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, ...opt }));
  return matCache.get(key);
}
/** Obelyst material – lyktor, stjärnor och annat som ska lysa av sig självt. */
function MB(color, opt = null) {
  const key = 'b' + color + (opt ? JSON.stringify(opt) : '');
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshBasicMaterial({ color, ...opt }));
  return matCache.get(key);
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, seg = 8, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
const sph = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);

/** Lägg ett nät under parent. o.r = rotation [x,y,z], o.s = skala (tal eller [x,y,z]). */
function put(parent, geo, material, x = 0, y = 0, z = 0, o = null) {
  const m = new THREE.Mesh(geo, typeof material === 'number' ? M(material) : material);
  m.position.set(x, y, z);
  if (o && o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
  if (o && o.s !== undefined) Array.isArray(o.s) ? m.scale.set(o.s[0], o.s[1], o.s[2]) : m.scale.setScalar(o.s);
  parent.add(m);
  return m;
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (parent) parent.add(g);
  return g;
}

const WARM = 0xffc060;
const GOLD = 0xffd84a;

// ─────────────────────────────── 3. Nissriggen ───────────────────────────────
//
// En rund dockfigur byggd av klot, cylindrar och koner. Står med fötterna i origo
// och tittar längs +z. Leder: höfter (hipL/R), axlar (shL/R), armbågar (elL/R).
//   rig.reset()                 nollställ alla leder
//   rig.walk(fas, amp)          gångcykel
//   rig.reach(sida, mål, vikt)  tvåbens-IK: sträck handen mot en punkt i världen
//   rig.hat / rig.tip           luvan och dess fladdrande topp

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const ARM1 = 0.22;
const ARM2 = 0.23;

/** Nissarnas material lyser lite av sig självt så att figuren sticker ut mot mörkret. */
function glow(color, k = 0.4) {
  const c = new THREE.Color(color);
  return M(color, { emissive: new THREE.Color(c.r * k, c.g * k, c.b * k).getHex() });
}

function makeElf({ tunic: tunicHex = 0x2fa24f, hatColor: hatHex = 0xff2a2a, scarf = 0xf4f4f4, s = 1 } = {}) {
  const tunic = glow(tunicHex), hatColor = glow(hatHex, 0.7);
  const root = new THREE.Group();
  const body = group(root);
  root.scale.setScalar(s);
  const skin = glow(0xf2c9a2, 0.3);
  const J = {};
  for (const [n, sx] of [['L', 1], ['R', -1]]) {
    const hip = group(body, sx * 0.11, 0.42, 0);
    put(hip, cyl(0.078, 0.066, 0.36, 6), glow(0xe8e8f0, 0.25), 0, -0.18, 0);
    put(hip, box(0.15, 0.12, 0.28), glow(0x9a5a2a, 0.3), 0, -0.37, 0.05);
    const sh = group(body, sx * 0.27, 0.84, 0);
    put(sh, cyl(0.062, 0.056, ARM1, 6), tunic, 0, -ARM1 / 2, 0);
    const el = group(sh, 0, -ARM1, 0);
    put(el, cyl(0.056, 0.05, 0.2, 6), tunic, 0, -0.1, 0);
    const hand = put(el, sph(0.075, 6, 5), skin, 0, -ARM2, 0);
    J['hip' + n] = hip; J['sh' + n] = sh; J['el' + n] = el; J['hand' + n] = hand;
  }
  put(body, sph(0.27, 10, 8), tunic, 0, 0.66, 0, { s: [1, 1.12, 0.9] });
  put(body, cyl(0.258, 0.262, 0.07, 10), 0x1a1a1a, 0, 0.56, 0);
  put(body, box(0.09, 0.09, 0.03), GOLD, 0, 0.56, 0.245);
  put(body, cyl(0.15, 0.21, 0.09, 8), scarf, 0, 0.91, 0);
  const head = group(body, 0, 1.06, 0);
  put(head, sph(0.2, 10, 8), skin);
  put(head, sph(0.045, 5, 4), 0xe58f76, 0, -0.02, 0.2);
  put(head, sph(0.028, 4, 3), 0x1a1a1a, 0.075, 0.04, 0.178);
  put(head, sph(0.028, 4, 3), 0x1a1a1a, -0.075, 0.04, 0.178);
  put(head, cone(0.05, 0.16, 4), skin, 0.21, 0.02, 0, { r: [0, 0, -1.2] });
  put(head, cone(0.05, 0.16, 4), skin, -0.21, 0.02, 0, { r: [0, 0, 1.2] });
  // Luvan: vit kant, röd strut i två delar så att toppen kan fladdra, vit tofs.
  const hat = group(head, 0, 0.12, 0);
  put(hat, cyl(0.215, 0.235, 0.1, 10), glow(0xffffff, 0.5), 0, 0, 0);
  put(hat, cyl(0.125, 0.21, 0.34, 8), hatColor, 0, 0.21, 0);
  const tip = group(hat, 0, 0.37, 0);
  put(tip, cone(0.128, 0.4, 8), hatColor, 0, 0.2, 0);
  put(tip, sph(0.085, 6, 5), glow(0xffffff, 0.5), 0, 0.42, 0);

  const rig = {
    root, body, head, hat, tip, J,
    reset() {
      for (const k in J) if (!k.startsWith('hand')) J[k].rotation.set(0, 0, 0);
      body.position.set(0, 0, 0); body.rotation.set(0, 0, 0);
      head.rotation.set(0, 0, 0);
      hat.position.set(0, 0.12, 0); hat.rotation.set(0, 0, 0);
      tip.rotation.set(-0.35, 0, 0);
      root.rotation.set(0, 0, 0);
      root.visible = true;
      return rig;
    },
    /** Gångcykel: ben och armar pendlar i motfas, kroppen guppar. */
    walk(phase, amp = 1) {
      const sw = Math.sin(phase);
      J.hipL.rotation.x = sw * 0.75 * amp;
      J.hipR.rotation.x = -sw * 0.75 * amp;
      J.shL.rotation.x = -sw * 0.6 * amp;
      J.shR.rotation.x = sw * 0.6 * amp;
      J.elL.rotation.x = -0.25 * amp;
      J.elR.rotation.x = -0.25 * amp;
      body.position.y = Math.abs(Math.cos(phase)) * 0.045 * amp;
      body.rotation.z = sw * 0.04 * amp;
    },
    /** Sträck handen mot en världspunkt. weight blandar mellan nuvarande pose och IK. */
    reach(side, target, weight = 1) {
      if (weight <= 0) return;
      const sh = J['sh' + side];
      const el = J['el' + side];
      root.updateWorldMatrix(true, true);
      const p = body.worldToLocal(_v1.copy(target)).sub(sh.position);
      const d = clamp(p.length(), 0.1, ARM1 + ARM2 - 0.002);
      const th = Math.acos(clamp((d * d - ARM1 * ARM1 - ARM2 * ARM2) / (2 * ARM1 * ARM2), -1, 1));
      _v2.set(0, -ARM1 - ARM2 * Math.cos(th), ARM2 * Math.sin(th)).normalize();
      _q1.copy(sh.quaternion);
      _q2.setFromUnitVectors(_v2, p.normalize());
      sh.quaternion.slerpQuaternions(_q1, _q2, weight);
      el.rotation.x = lerp(el.rotation.x, -th, weight);
    },
    /** Bär något framför magen: flytta föremålet dit och håll det med båda händer. */
    carry(obj, y = 0.72, z = 0.36) {
      root.updateWorldMatrix(true, true);
      obj.position.copy(root.localToWorld(_v1.set(0, y * 1, z)));
      obj.rotation.y = root.rotation.y;
      const p = obj.position;
      const c = Math.cos(root.rotation.y), sn = Math.sin(root.rotation.y);
      rig.reach('L', V(p.x + c * 0.14, p.y, p.z - sn * 0.14));
      rig.reach('R', V(p.x - c * 0.14, p.y, p.z + sn * 0.14));
    },
    place(x, y, z, heading) {
      root.position.set(x, y, z);
      root.rotation.y = heading;
      return rig;
    },
  };
  return rig.reset();
}

// ──────────────────────────────── 4. Rekvisita ────────────────────────────────

function starShape(outer = 0.5, inner = 0.21, depth = 0.2) {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = PI / 2 + (i * PI) / 5;
    i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Guldstjärnan: kärnan snurrar kring sin lodräta axel, strålarna vänds mot kameran. */
function makeStar(scene) {
  const g = group(scene);
  const core = put(g, starShape(), MB(0xffe680));
  put(core, starShape(0.5, 0.21, 0.12), MB(0xffd040), 0, 0, 0, { r: [0, PI / 2, 0] }); // korsad platta: syns även från kanten
  const rays = group(g);
  for (let i = 0; i < 8; i++) {
    const len = i % 2 ? 0.7 : 1.25;
    const geo = cone(0.15, len, 4);
    geo.translate(0, 0.62 + len / 2, 0);
    put(rays, geo, MB(0xfff3b0), 0, 0, -0.05, { r: [0, 0, (i * PI) / 4] });
  }
  const light = new THREE.PointLight(0xffd070, 0, 0, 1.6);
  g.add(light);
  g.visible = false;
  return {
    g,
    /** pos: [x,y,z]; spin: vinkel kring y; rayAmt: strålarnas längd 0..1; size: skala. */
    set(pos, spin, camera, rayAmt = 1, size = 1, T = 0) {
      g.visible = true;
      g.position.set(pos[0], pos[1], pos[2]);
      g.scale.setScalar(size);
      core.rotation.y = spin;
      rays.quaternion.copy(camera.quaternion);
      rays.rotateZ(T * 0.9);
      rays.scale.setScalar(Math.max(0.001, rayAmt * (1 + 0.12 * Math.sin(T * 9))));
      rays.visible = rayAmt > 0.02;
      light.intensity = 60 * size * (0.4 + rayAmt);
    },
    hide() { g.visible = false; light.intensity = 0; },
  };
}

/** Granen med 24 platser: 23 kulplatser nedifrån och upp, plats 24 är toppstjärnan. */
function makeTree(parent) {
  const g = group(parent);
  put(g, cyl(0.35, 0.45, 1.2, 7), 0x5a3a22, 0, 0.6, 0);
  const tiers = [7, 6, 5, 3, 2];
  const slots = [];
  tiers.forEach((n, i) => {
    const r = 2.9 - i * 0.52, h = 2.1, y0 = 1.0 + i * 1.3;
    put(g, cone(r, h, 9), glow(i % 2 ? 0x2f9f52 : 0x268a44, 0.35), 0, y0 + h / 2, 0);
    for (let j = 0; j < n; j++) {
      const a = lerp(-1.15, 1.15, (j + 0.5) / n);
      const yy = y0 + h * 0.3, rr = r * 0.7 * 1.04;
      slots.push([Math.sin(a) * rr, yy, Math.cos(a) * rr]);
    }
  });
  slots.push([0, 1.0 + 4 * 1.3 + 2.1 + 0.3, 0]);
  const faint = new THREE.Color(0x0c2a1a), lit = new THREE.Color(0xffe070);
  const balls = slots.map((p, i) => {
    const m = new THREE.MeshBasicMaterial({ color: faint });
    return i < 23 ? put(g, sph(0.27, 6, 5), m, p[0], p[1], p[2]) : put(g, starShape(0.5, 0.21, 0.12), m, p[0], p[1], p[2]);
  });
  const aura = new THREE.PointLight(0xffd070, 0, 0, 1.6);
  aura.position.set(-1.5, 2.2, 3.2);
  g.add(aura);
  return {
    g, slots,
    /** Tänd de n första platserna. flash 0..1 ger en extra glimt på den senast tända. */
    set(n, flash = 0) {
      balls.forEach((b, i) => {
        b.material.color.copy(i < n ? lit : faint);
        b.scale.setScalar(i < n ? 1.25 + (i === n - 1 ? flash * 1.2 : 0) : 1);
      });
      aura.intensity = n ? 14 + flash * 60 : 0;
    },
    slotWorld(i) { return g.localToWorld(V(slots[i][0], slots[i][1], slots[i][2])); },
  };
}

/** Snöstorm: flingor som sveper förbi i en låda runt kameran, helt styrda av tiden. */
function makeSnow(scene, n = 900, size = 0.16) {
  const B = [34, 18, 34];
  const base = new Float32Array(n * 4);
  const r = rng(7);
  for (let i = 0; i < n * 4; i++) base[i] = r();
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size, sizeAttenuation: true, fog: false }));
  pts.frustumCulled = false;
  scene.add(pts);
  const mod = (x, m) => ((x % m) + m) % m;
  return {
    pts,
    update(T, cam, wind = [-11, -3, 2]) {
      const c = cam.position;
      for (let i = 0; i < n; i++) {
        const sp = 0.6 + base[i * 4 + 3] * 0.8;
        const gx = Math.sin(T * 1.7 + i) * 0.6;
        pos[i * 3] = mod(base[i * 4] * B[0] + wind[0] * T * sp + gx - c.x, B[0]) - B[0] / 2 + c.x;
        pos[i * 3 + 1] = mod(base[i * 4 + 1] * B[1] + wind[1] * T * sp - c.y, B[1]) - B[1] / 2 + c.y;
        pos[i * 3 + 2] = mod(base[i * 4 + 2] * B[2] + wind[2] * T * sp - c.z, B[2]) - B[2] / 2 + c.z;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}


/** Skjul med sadeltak (snötäckt) och varma fönster. */
function makeShed(parent, x, z, w, h, d, color, windows = 2, ry = 0) {
  const g = group(parent, x, 0, z);
  g.rotation.y = ry;
  put(g, box(w, h, d), color, 0, h / 2, 0);
  const r = (w / 1.732) * 1.12;
  const roof = new THREE.CylinderGeometry(r, r, d * 1.06, 3);
  roof.rotateX(-PI / 2);
  put(g, roof, 0x6c7c9c, 0, h + r * 0.22, 0, { s: [1, 0.45, 1] });
  for (let i = 0; i < windows; i++) {
    const wx = (i - (windows - 1) / 2) * (w / (windows + 0.4));
    put(g, box(0.7, 0.8, 0.08), MB(WARM), wx, h * 0.55, d / 2 + 0.02);
    put(g, box(0.7, 0.8, 0.08), MB(WARM), wx, h * 0.55, -d / 2 - 0.02);
  }
  return g;
}

// ───────────────────────────────── 5. Scenerna ─────────────────────────────────


const TRAIN = { x: -0.45, z: -4, s: 1.5 };
const tw = (x, y, z) => V(x * TRAIN.s + TRAIN.x, y * TRAIN.s, z * TRAIN.s + TRAIN.z);
const MACHINE_AT = [-29, 0, -7];
const BOARD_AT = [-27, 2.9, 15.5];
const CAL_AT = [27, 3.7, -9];

function makeTrain(parent) {
  const g = group(parent, TRAIN.x, 0, TRAIN.z);
  g.scale.setScalar(TRAIN.s);
  const wheel = (x, r) => {
    for (const sz of [-1, 1]) {
      put(g, cyl(r, r, 0.2, 12), 0xe8e8f0, x, r, sz * 0.98, { r: [PI / 2, 0, 0] });
      put(g, cyl(r * 0.72, r * 0.72, 0.22, 10), 0x8a1c1c, x, r, sz * 0.98, { r: [PI / 2, 0, 0] });
      put(g, cyl(r * 0.3, r * 0.3, 0.26, 8), GOLD, x, r, sz * 0.98, { r: [PI / 2, 0, 0] });
    }
  };
  // Loket (nosen mot +x).
  put(g, box(6.8, 0.35, 1.9), 0x5a6070, 6.9, 1.0, 0);
  const boiler = cyl(1, 1, 3.8, 12);
  boiler.rotateZ(PI / 2);
  put(g, boiler, 0xd23a3a, 7.5, 2.1, 0);
  for (const x of [6.0, 7.5, 9.0]) put(g, cyl(1.04, 1.04, 0.14, 12), GOLD, x, 2.1, 0, { r: [0, 0, PI / 2] });
  put(g, cyl(1.06, 1.06, 0.55, 12), 0x8a93a8, 9.65, 2.1, 0, { r: [0, 0, PI / 2] });
  put(g, sph(0.34, 8, 6), MB(0xfff0b0), 9.98, 2.95, 0);
  put(g, cyl(0.4, 0.3, 0.3, 8), GOLD, 9.8, 2.95, 0, { r: [0, 0, PI / 2] });
  put(g, cyl(0.42, 0.3, 1.1, 8), 0x8a93a8, 8.9, 3.55, 0);
  put(g, cyl(0.6, 0.42, 0.32, 8), GOLD, 8.9, 4.2, 0);
  put(g, sph(0.44, 8, 6), GOLD, 7.4, 3.1, 0);
  put(g, box(2.1, 2.7, 2.15), 0x2f8f4e, 4.6, 2.45, 0);
  put(g, box(2.6, 0.2, 2.5), 0xd23a3a, 4.6, 3.9, 0);
  put(g, box(1.0, 0.85, 2.2), MB(0xffd27a), 4.6, 3.0, 0);
  const cow = cone(1.0, 1.2, 4);
  cow.rotateZ(-PI / 2);
  put(g, cow, GOLD, 10.4, 0.75, 0, { s: [1, 0.7, 1.3] });
  wheel(6.2, 0.78); wheel(7.95, 0.78); wheel(9.35, 0.45); wheel(4.5, 0.45);
  put(g, box(2.6, 0.12, 0.08), 0xc8ccd8, 7.1, 0.78, 1.12);
  put(g, box(2.6, 0.12, 0.08), 0xc8ccd8, 7.1, 0.78, -1.12);
  // Vagnarna.
  const cols = [0x2a62c0, 0xd23a3a, 0x2f8f4e];
  [-8.2, -3.6, 1.0].forEach((x, i) => {
    const open = i === 1;
    const h = open ? 1.1 : 1.8;
    put(g, box(4.1, 0.25, 1.9), 0x22252e, x, 0.85, 0);
    put(g, box(4, h, 2.0), cols[i], x, 0.95 + h / 2, 0);
    put(g, box(4.06, 0.14, 2.06), GOLD, x, 1.08, 0);
    put(g, box(4.06, 0.14, 2.06), GOLD, x, 0.9 + h, 0);
    if (!open) {
      put(g, box(4.3, 0.18, 2.3), 0xf0ead8, x, 2.95, 0);
      put(g, box(1.2, 1.3, 2.06), 0x1c2232, x, 1.85, 0);
      put(g, box(0.5, 0.5, 2.1), MB(0xffd27a), x + 1.3, 2.2, 0);
      put(g, box(0.5, 0.5, 2.1), MB(0xffd27a), x - 1.3, 2.2, 0);
    } else {
      const r = rng(5);
      const gc = [0xe04a4a, 0x4ab0e0, 0xf0d040, 0x60c070, 0xd070d0, 0xf4f4f4];
      for (let k = 0; k < 14; k++) {
        const sz = 0.4 + r() * 0.35;
        put(g, box(sz, sz, sz), gc[k % 6], x - 1.6 + r() * 3.2, 2.0 + sz / 2 + (k % 3) * 0.3, -0.6 + r() * 1.2, { r: [0, r() * 2, 0] });
      }
    }
    wheel(x - 1.3, 0.45); wheel(x + 1.3, 0.45);
    put(g, box(0.7, 0.12, 0.2), 0x22252e, x + 2.3, 0.95, 0);
  });
  put(g, box(23, 0.1, 0.12), 0x8a93a8, 0.3, 0.05, 0.98);
  put(g, box(23, 0.1, 0.12), 0x8a93a8, 0.3, 0.05, -0.98);
  for (let x = -11; x <= 11.5; x += 0.9) put(g, box(0.3, 0.06, 2.5), 0x4a3a2a, x + 0.3, 0.02, 0);
  return g;
}



// ─────────────────────── 6. ASCII-ytan och textöverlägget ───────────────────────

// Mörkt → ljust. Två inledande blanksteg gör att riktigt mörka ytor blir tomma.
const CHARS = '  .,:;-~=+*ox#%@';
const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const FONT_PX = 10;

// 3×5-siffror för stora tal (räkneverket, kalendern). Varje bildpunkt blir 1–2 tecken bred.
const BIG = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111',
  x: '000101010101000', ' ': '000000000000000', '=': '000111000111000',
};

class Overlay {
  constructor(el) {
    this.el = el;
    this.pool = [];
    this.n = 0;
  }
  resize(cols, rows, cw, lh, k) {
    Object.assign(this, { cols, rows, cw, lh, k });
    this.pw = cols >= 140 ? 2 : 1;
    this.occ = new Uint8Array(cols * rows);
    this.el.style.font = `bold ${FONT_PX}px/${lh}px ${FONT}`;
  }
  begin(camera) { this.n = 0; this.camera = camera; this.occ.fill(0); }
  end() {
    for (let i = this.n; i < this.pool.length; i++) {
      const s = this.pool[i];
      if (s._on) { s.style.display = 'none'; s._on = false; }
    }
  }
  _span(x, y, text, color, bg, k) {
    let s = this.pool[this.n];
    if (!s) { s = document.createElement('span'); this.el.appendChild(s); this.pool.push(s); s._on = false; }
    this.n++;
    const css = `left:${x.toFixed(2)}px;top:${y}px;color:${color};background:${bg};font-size:${FONT_PX * k}px;line-height:${this.lh * k}px`;
    if (s._css !== css) { s.style.cssText = css; s._css = css; s._on = true; } else if (!s._on) { s.style.display = ''; s._on = true; }
    if (s._text !== text) { s.textContent = text; s._text = text; }
  }
  /** Världspunkt → { col, row, dist } i teckenrutnätet, eller null om den ligger bakom kameran. */
  project(p) {
    const c = this.camera;
    _v1.set(p[0], p[1], p[2]).applyMatrix4(c.matrixWorldInverse);
    if (_v1.z > -0.2) return null;
    const dist = -_v1.z;
    _v1.applyMatrix4(c.projectionMatrix);
    return { col: (_v1.x * 0.5 + 0.5) * this.cols, row: (-_v1.y * 0.5 + 0.5) * this.rows, dist };
  }
  /**
   * Skriv text i rutnätet. o.k = teckenskala (1 eller 2), o.align 'left'|'center',
   * o.avoid = hoppa över om platsen redan är upptagen, o.bg = bakgrundsfärg.
   */
  put(col, row, text, color, o = {}) {
    const k = o.k || this.k;
    const w = text.length * k;
    col = Math.round(o.align === 'center' ? col - w / 2 : col);
    row = Math.round(row - k / 2);
    if (o.clamp) { col = clamp(col, 0, this.cols - w); row = clamp(row, 0, this.rows - k); }
    if (row < 0 || row + k > this.rows || col < 0 || col + w > this.cols) return false;
    if (o.avoid) {
      for (let r = row; r < row + k; r++) for (let c = col - 1; c < col + w + 1; c++) if (this.occ[r * this.cols + c]) return false;
    }
    for (let r = row; r < row + k; r++) this.occ.fill(1, r * this.cols + col, r * this.cols + col + w);
    this._span(col * this.cw, row * this.lh, text, color, o.bg || '#0f0f23', k);
    return true;
  }
  /** Text vid en världspunkt. */
  put3(p, text, color, o = {}) {
    const q = this.project(p);
    if (!q) return false;
    return this.put(q.col + (o.dx || 0), q.row + (o.dy || 0), text, color, o);
  }
  /** Stora siffror (5 rader höga), centrerade kring (col, row). */
  big(col, row, text, color, o = {}) {
    const pw = this.pw;
    const w = text.length * 4 * pw - pw;
    const c0 = Math.round(col - w / 2), r0 = Math.round(row - 2.5);
    if (r0 < 0 || r0 + 5 > this.rows || c0 < 0 || c0 + w > this.cols) return false;
    for (let r = 0; r < 5; r++) {
      let line = '';
      for (let i = 0; i < text.length; i++) {
        const g = BIG[text[i]] || BIG[' '];
        const ch = text[i] === 'x' ? '×' : text[i];
        for (let x = 0; x < 3; x++) line += (g[r * 3 + x] === '1' ? ch : ' ').repeat(pw);
        if (i < text.length - 1) line += ' '.repeat(pw);
      }
      this._span(c0 * this.cw, (r0 + r) * this.lh, line, color, o.bg || '#0f0f23', 1);
    }
    return true;
  }
  big3(p, text, color, o = {}) {
    const q = this.project(p);
    return q ? this.big(q.col, q.row + (o.dy || 0), text, color, o) : false;
  }
}

/** ASCII-ytan: renderare + AsciiEffect + överlägg, skalad så att den ryms i sin behållare. */
class Stage {
  constructor(stageEl, wrapEl) {
    this.el = stageEl;
    this.wrap = wrapEl;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    // Lyfter mellantonerna: i ASCII blir mörka färger annars både glesa och svårlästa.
    this.renderer.toneMapping = THREE.ReinhardToneMapping;
    this.renderer.toneMappingExposure = 2.6;
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 400);
    this.overlay = new Overlay(stageEl.querySelector('#overlay'));
    this.cols = 0;
    this.layout();
  }
  layout() {
    const availW = this.wrap.clientWidth || 800, availH = this.wrap.clientHeight || 450;
    const small = availW < 700;
    const cols = small ? 112 : 168;
    if (cols !== this.cols) this.build(cols, small ? 2 : 1);
    const scale = Math.min(availW / this.natW, availH / this.natH);
    this.el.style.transform = `translate(${Math.max(0, (availW - this.natW * scale) / 2).toFixed(1)}px,${Math.max(0, (availH - this.natH * scale) / 2).toFixed(1)}px) scale(${scale.toFixed(4)})`;
  }
  build(cols, k) {
    // Mät teckenbredden i den typsnittsfamilj som faktiskt används.
    const probe = document.createElement('span');
    probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font:${FONT_PX}px/${FONT_PX}px ${FONT}`;
    probe.textContent = 'M'.repeat(100);
    document.body.appendChild(probe);
    const cw = probe.getBoundingClientRect().width / 100;
    probe.remove();
    const lh = FONT_PX;
    const rows = Math.round((cols * cw * 9) / 16 / lh);
    const W = Math.ceil(cols * cw);
    const res = (cols + 0.25) / W; // AsciiEffect: kolumner = floor(W·res), rader = floor(H·res)/2
    const H = Math.ceil((2 * rows) / res);
    if (this.effect) this.effect.domElement.remove();
    this.renderer.setPixelRatio((3 * cols) / W);
    this.effect = new AsciiEffect(this.renderer, CHARS, { invert: true, color: true, resolution: res });
    this.effect.setSize(W, H);
    const table = this.effect.domElement.firstChild;
    Object.assign(table.style, { fontFamily: FONT, fontSize: FONT_PX + 'px', lineHeight: lh + 'px', letterSpacing: '0px', fontWeight: 'bold' });
    this.el.insertBefore(this.effect.domElement, this.el.firstChild);
    Object.assign(this, { cols, rows, cw, lh, natW: cols * cw, natH: rows * lh });
    this.el.style.width = this.natW + 'px';
    this.el.style.height = this.natH + 'px';
    this.camera.aspect = this.natW / this.natH;
    this.camera.updateProjectionMatrix();
    this.overlay.resize(cols, rows, cw, lh, k);
  }
}


// ───────────────────────────── 5. Scenerna ─────────────────────────────

const COLORS = 'roygbv';
const HEX = { r: 0xe8403a, o: 0xf08a24, y: 0xf2d440, g: 0x46c060, b: 0x3a7ae8, v: 0xa050e0 };
const CSS = { r: '#e8403a', o: '#f08a24', y: '#f2d440', g: '#46c060', b: '#3a7ae8', v: '#a050e0' };
/** Del 1:s regel: mål − nu, där d ≤ 0 blir d + 6. */
const dist = (now, target) => ((COLORS.indexOf(target) - COLORS.indexOf(now) + 5) % 6) + 1;
/** Kumulativa avstånd: pos[k] = var roboten står efter k instruktioner. */
function positions(program) {
  const pos = [0];
  let now = 'r';
  for (const c of program) { pos.push(pos[pos.length - 1] + dist(now, c)); now = c; }
  return pos;
}

const SP = 1.0;      // meter mellan två waypoints
const LANE = 0.95;   // robotens spår bredvid stolparna
const STATION = [-16, 0, -9];

// 5a. Åkern: stolparna, roboten, tåget och åskmolnen -------------------------------

function makeRobot(parent) {
  const g = group(parent);
  const body = group(g);
  put(body, box(0.9, 0.55, 0.7), glow(0x8a9ab8, 0.3), 0, 0.55, 0);
  put(body, box(0.95, 0.1, 0.75), glow(GOLD, 0.4), 0, 0.85, 0);
  put(body, box(0.5, 0.35, 0.5), glow(0x6a7a98, 0.3), 0, 1.05, 0);
  put(body, box(0.3, 0.05, 0.12), MB(0x101018), 0, 1.24, 0.05); // inmatningsspringan
  put(body, cyl(0.03, 0.03, 0.5, 5), 0x30343c, 0.15, 1.45, -0.1);
  const lamp = put(body, sph(0.11, 7, 5), new THREE.MeshBasicMaterial({ color: 0xe8403a }), 0.15, 1.72, -0.1);
  put(body, sph(0.08, 6, 5), MB(0xbfe8ff), 0.46, 0.62, 0.18);
  put(body, sph(0.08, 6, 5), MB(0xbfe8ff), 0.46, 0.62, -0.18);
  // Vattenkannan fram.
  const spout = cyl(0.04, 0.06, 0.5, 6);
  spout.rotateZ(-1.0);
  put(body, spout, 0x5a8ab8, 0.6, 0.75, 0);
  const wheels = [];
  for (const x of [-0.3, 0.3]) for (const z of [-0.4, 0.4]) {
    wheels.push(put(g, cyl(0.2, 0.2, 0.12, 10), 0x22252e, x, 0.2, z, { r: [PI / 2, 0, 0] }));
  }
  const light = new THREE.PointLight(0xe8403a, 6, 0, 1.6);
  light.position.set(0.15, 1.9, -0.1);
  body.add(light);
  return {
    g, body, lamp,
    slot() { return g.localToWorld(V(0, 1.3, 0.05)); },
    set(x, hop, color, roll) {
      g.position.set(x, hop, LANE);
      body.rotation.z = -Math.min(0.25, hop * 0.3);
      wheels.forEach((w) => { w.rotation.y = roll; });
      lamp.material.color.setHex(HEX[color]);
      light.color.setHex(HEX[color]);
    },
  };
}

function buildFarm(program) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07090f);
  scene.fog = new THREE.FogExp2(0x0a0d18, 0.028);
  const hemi = new THREE.HemisphereLight(0xa8b8e8, 0x2a3048, 1.7);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xc8d4ff, 1.3);
  moon.position.set(-5, 9, 7);
  scene.add(moon);
  const bolt = new THREE.DirectionalLight(0xe0e8ff, 0);
  bolt.position.set(4, 20, 3);
  scene.add(bolt);

  // Marken, plogfårorna och den vattnade remsan längs robotens spår.
  put(scene, box(20000, 0.2, 200), 0x262c3c, 9000, -0.1, 0);
  for (const z of [-3, -4.4, -5.8, 3.2, 4.6, 6.0, 7.4]) put(scene, box(20000, 0.18, 0.55), 0x3a3428, 9000, 0.02, z);
  put(scene, box(20000, 0.03, 1.3), 0x1c2030, 9000, 0.01, LANE);
  const wet = put(scene, box(1, 0.05, 1.3), glow(0x2f8a44, 0.35), 0, 0.03, LANE);

  // Stolparna: ett fönster av instanser som följer kameran längs den oändliga raden.
  const NP = 170;
  const poles = new THREE.InstancedMesh(cyl(0.06, 0.08, 1.6, 5), M(0x6a6058), NP);
  const heads = new THREE.InstancedMesh(sph(0.24, 7, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), NP);
  [poles, heads].forEach((m) => { m.frustumCulled = false; scene.add(m); });
  const mtx = new THREE.Matrix4(), col = new THREE.Color();
  let first = null;
  function posts(x) {
    const f = Math.max(0, Math.floor(x / SP) - 50);
    if (f === first) return;
    first = f;
    for (let k = 0; k < NP; k++) {
      const i = f + k;
      mtx.makeTranslation(i * SP, 0.8, 0);
      poles.setMatrixAt(k, mtx);
      mtx.makeTranslation(i * SP, 1.7, 0);
      heads.setMatrixAt(k, mtx);
      heads.setColorAt(k, col.setHex(HEX[COLORS[i % 6]]));
    }
    poles.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    heads.instanceColor.needsUpdate = true;
  }

  // Gården: lada, boningshus, stationen med tåget.
  makeShed(scene, -12, -16, 10, 6, 8, 0x7a2a22, 2);
  makeShed(scene, -26, -13, 7, 4, 6, 0x3a3424, 2);
  makeShed(scene, -4, -20, 6, 3.6, 5, 0x26323e, 2);
  const train = makeTrain(scene);
  train.position.set(STATION[0], 0, STATION[2]);
  put(scene, box(26, 0.5, 2.2), 0x4a4a52, STATION[0] - 1, 0.25, STATION[2] + 2.6); // perrongen
  // Mullrande lådor med åska på perrongen: gula blixtar målade på sidan.
  const crates = [];
  for (let i = 0; i < 5; i++) {
    const c = group(scene, STATION[0] - 8 + i * 1.4, 0.5, STATION[2] + 2.6);
    put(c, box(1, 1, 1), 0x5a4a6a, 0, 0.5, 0);
    put(c, box(0.18, 0.6, 1.04), MB(0xfff060), 0, 0.5, 0, { r: [0, 0, 0.5] });
    crates.push(c);
  }
  // Åskmoln som hänger ovanför kameran och blixtrar.
  const clouds = group(scene);
  const r = rng(3);
  for (let i = 0; i < 26; i++) put(clouds, sph(1, 7, 5), 0x4a5068, (r() - 0.5) * 40, 12 + r() * 2.5, -14 + (r() - 0.5) * 10, { s: 2 + r() * 2.5 });
  const flashBolt = put(clouds, box(0.25, 9, 0.25), MB(0xf8f8ff), 6, 7, -14, { r: [0, 0, 0.25] });

  const robot = makeRobot(scene);
  const elves = [makeElf({ scarf: 0xffd84a }), makeElf({ tunic: 0x2a62c0, hatColor: 0xff2a2a })];
  elves.forEach((e) => scene.add(e.root));
  const star = makeStar(scene);
  const snow = makeSnow(scene, 700, 0.14);

  // Remsan med programmet: små färgade kuber (ett urval ur programmets början).
  const TAPE = 30;
  const cubes = program.slice(0, TAPE).map((c) => put(scene, box(0.26, 0.26, 0.26), glow(HEX[c], 0.6)));
  const reel = group(scene);
  put(reel, cyl(0.32, 0.32, 0.2, 12), 0xd0c8b0, 0, 0, 0, { r: [PI / 2, 0, 0] });
  put(reel, cyl(0.1, 0.1, 0.24, 8), 0x5a3420, 0, 0, 0, { r: [PI / 2, 0, 0] });
  const table = group(scene, 0, 0, 3.2);
  put(table, box(4.6, 0.12, 1.1), 0x7a5a3a, 0, 0.8, 0);
  for (const x of [-1.9, 1.9]) for (const z of [-0.4, 0.4]) put(table, box(0.1, 0.8, 0.1), 0x5a3a22, x, 0.4, z);

  return {
    scene, robot, elves, star, snow, train, crates, cubes, reel, table, posts,
    wet(x) { wet.scale.x = Math.max(0.001, x); wet.position.x = x / 2; },
    reset() {
      elves.forEach((e) => { e.reset(); e.root.visible = false; });
      star.hide();
      cubes.forEach((c) => { c.visible = false; c.rotation.set(0, 0, 0); });
      reel.visible = false;
      table.visible = false;
      train.position.x = STATION[0];
      first = null;
      if (this.flag) this.flag.visible = false;
    },
    update(T, camera) {
      snow.update(T, camera, [-6, -3, 1]);
      clouds.position.x = camera.position.x;
      // Blixten: korta, oregelbundna urladdningar.
      const k = Math.floor(T * 2.3);
      const on = hash(k) > 0.78 && fract(T * 2.3) < 0.35;
      const f = on ? 1 - fract(T * 2.3) / 0.35 : 0;
      bolt.intensity = 6 * f;
      hemi.intensity = 1.7 + 1.8 * f;
      flashBolt.visible = on;
      flashBolt.position.x = (hash(k + 9) - 0.5) * 30;
      crates.forEach((c, i) => { c.position.y = 0.5 + Math.abs(wob(T * 30, i)) * 0.05 * (0.4 + f); });
      posts(camera.position.x);
    },
  };
}

// 5b. Torget i komplexet, med granen ---------------------------------------------

function buildSquare() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070f);
  scene.fog = new THREE.FogExp2(0x070b18, 0.026);
  scene.add(new THREE.HemisphereLight(0xa8b8e8, 0x2a3048, 1.9));
  const moon = new THREE.DirectionalLight(0xc8d4ff, 1.5);
  moon.position.set(-5, 9, 7);
  scene.add(moon);
  put(scene, box(400, 0.2, 400), 0x2c3852, 0, -0.1, 0);
  put(scene, cyl(11, 11, 0.12, 24), 0x3a4058, 0, 0.06, 0);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    put(scene, box(1.6, 0.04, 0.3), 0x4a5270, Math.cos(a) * 10.4, 0.13, Math.sin(a) * 10.4, { r: [0, -a, 0] });
  }
  put(scene, cyl(3.4, 3.6, 0.5, 16), 0x5a5a66, 0, 0.25, 0); // stenkanten runt granen
  const tree = makeTree(scene);
  tree.g.position.set(0, 0.5, 0);
  const shedCols = [0x3a2a26, 0x26323e, 0x322c3a, 0x3a3424, 0x263a34];
  [[-16, -8, 0.6], [-15, 9, -0.6], [15, -9, -0.5], [16, 8, 0.5], [0, -18, 0], [-8, -16, 0.3], [9, -16, -0.3]].forEach(
    ([x, z, ry], i) => makeShed(scene, x, z, 7, 4 + (i % 3) * 0.6, 6, shedCols[i % 5], 2, ry));
  const lamps = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const x = Math.cos(a) * 9, z = Math.sin(a) * 9;
    put(scene, cyl(0.07, 0.1, 3.6, 5), 0x30343c, x, 1.8, z);
    put(scene, sph(0.3, 7, 5), MB(0xffd890), x, 3.75, z);
    put(scene, cone(0.45, 0.25, 6), 0x30343c, x, 4.08, z);
    const l = new THREE.PointLight(0xffb060, 50, 0, 1.7);
    l.position.set(x, 3.5, z);
    scene.add(l);
    lamps.push(l);
  }
  const star = makeStar(scene);
  const snow = makeSnow(scene, 900, 0.16);
  return {
    scene, tree, star, snow,
    reset() { star.hide(); tree.set(2); },
    update(T, camera) {
      snow.update(T, camera);
      lamps.forEach((l, i) => { l.intensity = 50 * (0.85 + 0.15 * wob(T * 9, i)); });
    },
  };
}

// ──────────────────────────────── 7. Tidslinjen ────────────────────────────────
//
// Varje tagning: { id, title, dur, set, fn(u, t, F) }, u = 0..1 genom tagningen.
// Allt är rena funktioner av tiden, så det går att hoppa var som helst i filmen.

/**
 * Tidsplan för en åktur: de första `slow` hoppen tar `per` sekunder var, sedan
 * accelererar roboten jämnt så att sista hoppet landar efter `run` sekunder.
 * Returnerar k (bråktal: antal hopp som gjorts) vid tiden t.
 */
function schedule(n, run, slow = 10, per = 0.5) {
  const t0 = slow * per, v0 = 1 / per, rest = run - t0;
  const a = Math.max(0, (n - slow - v0 * rest) / (rest * rest));
  return (t) => {
    if (t <= t0) return Math.min(n, t / per);
    const s = Math.min(t, run) - t0;
    return Math.min(n, slow + v0 * s + a * s * s);
  };
}

function makeShots(sets, info) {
  const { farm, sq } = sets;
  const { program, sorted, pos1, pos2 } = info;
  const n = program.length;
  const TAPE = farm.cubes.length;
  const tape1 = program.slice(0, TAPE);
  // Samma urval sorterat längst-först; varje kub får sin nya plats.
  const order = tape1.map((c, i) => i).sort((a, b) => 'rvbgyo'.indexOf(tape1[a]) - 'rvbgyo'.indexOf(tape1[b]) || a - b);
  const slotOf = new Array(TAPE);
  order.forEach((i, j) => { slotOf[i] = j; });
  const RUN1 = 13, RUN2 = 8;
  const k1 = schedule(n, RUN1), k2 = schedule(n, RUN2, 6, 0.55);

  /** Robotens läge efter k (bråktal) hopp längs pos. */
  function ride(pos, prog, k) {
    const i = Math.min(Math.floor(k), n - 1);
    const f = k >= n ? 1 : k - i;
    const a = pos[i] * SP, b = pos[i + 1] * SP;
    const x = lerp(a, b, smooth(f));
    const fast = clamp((k - 12) / 40);
    const hop = Math.sin(f * PI) * 0.18 * Math.sqrt(b - a) * (1 - fast);
    const color = k >= n ? prog[n - 1] : prog[i];
    return { x, hop, color };
  }
  const follow = (F, x, fov = 46) => F.cam([x - 7.5, 4.2, 9.5], [x + 3, 0.8, 0], fov);

  /** Kuberna i en rad längs bordet; slot 0..TAPE-1. */
  const tableAt = (slot) => [farm.table.position.x - 1.9 + (slot + 0.5) * (3.8 / TAPE), 0.98, farm.table.position.z];

  function feed(F, u, cubesFrom) {
    // Kuberna hoppar i tur och ordning från startplatsen in i robotens springa.
    const slot = farm.robot.slot();
    let current = null;
    farm.cubes.forEach((c, i) => {
      const a = sat(u, i / (TAPE + 6), (i + 6) / (TAPE + 6));
      c.visible = a < 1;
      const p = mix3(cubesFrom(i), arr(slot), smooth(a));
      p[1] += Math.sin(a * PI) * 0.9;
      c.position.set(p[0], p[1], p[2]);
      c.rotation.set(a * 4, a * 3, 0);
      if (a > 0 && a < 1 && !current) current = p;
    });
    return current;
  }

  function starRise(F, u, x) {
    const sp = [x + 0.15, 2.2 + u * u * 12, LANE];
    farm.star.set(sp, F.T * 7, F.camera, ease(u, 0, 0.3), 0.6 + 1.6 * ease(u, 0, 0.5), F.T);
    F.cam([x - 6, 3 + u * 5, 9], [x, sp[1] - 1, LANE], 46);
    F.fade = 1 - ease(u, 0.8, 1);
  }

  function treeLabels(F, lit) {
    for (let i = 0; i < 24; i++) {
      const p = arr(sq.tree.slotWorld(i));
      if (i < lit) F.ov.put3(p, '*', '#fff6b0', { k: 2, align: 'center', bg: '#7a5a08' });
      else F.ov.put3(p, i === 23 ? '*' : 'o', '#4d7a66', { k: 2, align: 'center', bg: 'transparent' });
    }
  }
  function starLand(F, u, slot) {
    const target = arr(sq.tree.slotWorld(slot - 1));
    const f = ease(u, 0, 0.6);
    const sp = mix3([-30, 26, -30], target, f);
    sp[1] += Math.sin(f * PI) * 6;
    const landed = u >= 0.6;
    sq.tree.set(landed ? slot : slot - 1, landed ? 1 - sat(u, 0.6, 0.85) : 0);
    if (!landed) sq.star.set(sp, F.T * 7, F.camera, 1, lerp(2, 0.5, ease(u, 0.3, 0.6)), F.T);
    const a = (u - 0.5) * 0.5;
    F.cam([Math.sin(a) * 17, 6.5, Math.cos(a) * 17], [0, 4.4, 0], 44);
    F.fade = Math.min(ease(u, 0, 0.12), 1 - ease(u, 0.9, 1));
    treeLabels(F, landed ? slot : slot - 1);
  }

  const elfFeed = (F, u, hands) => {
    const [a, b] = farm.elves;
    a.root.visible = b.root.visible = true;
    a.place(-1.1, 0, LANE + 0.9, PI * 0.75);
    b.place(0.9, 0, LANE + 0.9, -PI * 0.75);
    if (hands) { a.reach('R', V(hands[0], hands[1], hands[2])); a.reach('L', V(hands[0], hands[1], hands[2] + 0.1)); }
    b.J.shL.rotation.z = 0.4 + 0.3 * Math.sin(F.T * 6);
    b.head.rotation.y = 0.4;
  };

  const shots = [
    {
      id: 'ankomst', title: 'Tåget kommer till gården', dur: 5.5, set: farm,
      fn(u, t, F) {
        farm.train.position.x = STATION[0] - 40 * Math.pow(1 - ease(u, 0, 0.75), 2);
        farm.robot.set(0, 0, 'r', 0);
        farm.wet(0);
        F.cam(kf(u, [[0, [-34, 6, 12]], [1, [-24, 4, 6]]]), kf(u, [[0, [-24, 2, -9]], [1, [-14, 2, -9]]]), 46);
        F.shake(0.02);
        F.fade = ease(u, 0, 0.12);
      },
    },
    {
      id: 'akern', title: 'Waypoints på åkern', dur: 4.5, set: farm,
      fn(u, t, F) {
        farm.robot.set(0, 0, 'r', 0);
        farm.wet(0);
        F.cam(kf(u, [[0, [18, 6, 10]], [1, [-5, 3.2, 6.5]]]), kf(u, [[0, [6, 0.5, 0]], [1, [1, 0.9, 0]]]), 46);
      },
    },
    {
      id: 'inmatning', title: 'Nissarna matar in programmet', dur: 7, set: farm,
      fn(u, t, F) {
        farm.robot.set(0, 0, 'r', 0);
        farm.wet(0);
        const reelAt = [-0.9, 1.0, LANE + 0.55];
        farm.reel.visible = true;
        farm.reel.position.set(reelAt[0], reelAt[1], reelAt[2]);
        farm.reel.rotation.z = -u * 14;
        feed(F, ease(u, 0.08, 0.92), () => reelAt);
        elfFeed(F, u, reelAt);
        farm.robot.lamp.material.color.setHex(Math.sin(F.T * 14) > 0 ? 0xffffff : HEX.r);
        F.cam(kf(u, [[0, [-4.2, 3.4, 8.2]], [1, [-3.0, 3.0, 6.6]]]), [0, 1.0, LANE + 0.4], 44);
      },
    },
    {
      id: 'del1', title: 'Del 1: programmet som det är', dur: 14.5, set: farm,
      fn(u, t, F) {
        const k = k1(t - 0.6);
        const r = ride(pos1, program, k);
        farm.robot.set(r.x, r.hop, r.color, r.x * 2);
        farm.wet(r.x);
        farm.elves.forEach((e, i) => { e.root.visible = true; e.place(-1 + i * 1.8, 0, LANE + 1.6, PI); e.J.shL.rotation.z = 2.4 + 0.3 * Math.sin(F.T * 8 + i); });
        follow(F, Math.max(r.x, 0));
      },
    },
    {
      id: 'stjarna1', title: 'Stjärna ett', dur: 2.8, set: farm,
      fn(u, t, F) {
        const x = pos1[n] * SP;
        farm.robot.set(x, 0, program[n - 1], 0);
        farm.wet(x);
        starRise(F, u, x);
      },
    },
    {
      id: 'torget1', title: 'Till granen på torget', dur: 4, set: sq,
      fn(u, t, F) { starLand(F, u, 3); },
    },
    {
      id: 'sortering', title: 'Längst först: r v b g y o', dur: 8, set: farm,
      fn(u, t, F) {
        farm.robot.set(0, 0, 'r', 0);
        farm.wet(0);
        farm.table.visible = true;
        // Först står kuberna i programmets ordning, sedan flyttas de en i taget till sin sorterade plats.
        let held = null;
        farm.cubes.forEach((c, i) => {
          const a = ease(u, 0.08 + (slotOf[i] / TAPE) * 0.5, 0.14 + (slotOf[i] / TAPE) * 0.5);
          const p = mix3(tableAt(i), tableAt(slotOf[i]), a);
          p[1] += Math.sin(a * PI) * 0.5;
          p[2] += Math.sin(a * PI) * 0.3;
          if (u > 0.7) {
            // Sedan matas de in i roboten, i sorterad ordning.
            const fa = sat(u, 0.72 + (slotOf[i] / TAPE) * 0.22, 0.76 + (slotOf[i] / TAPE) * 0.22);
            const q = mix3(p, arr(farm.robot.slot()), smooth(fa));
            q[1] += Math.sin(fa * PI) * 1.2;
            c.visible = fa < 1;
            c.position.set(q[0], q[1], q[2]);
          } else {
            c.visible = true;
            c.position.set(p[0], p[1], p[2]);
          }
          if (a > 0 && a < 1) held = p;
        });
        const [e1, e2] = farm.elves;
        e1.root.visible = e2.root.visible = true;
        const tz = farm.table.position.z + 0.85;
        const ex = held ? held[0] : -0.5;
        e1.place(ex, 0, tz, PI);
        if (held) { e1.reach('R', V(held[0], held[1], held[2])); e1.reach('L', V(held[0] + 0.1, held[1], held[2])); }
        e2.place(2.6, 0, tz - 0.2, -PI * 0.7);
        e2.head.rotation.y = 0.3;
        F.cam(kf(u, [[0, [0, 4.6, 11.5]], [0.7, [0.3, 4.2, 10.5]], [1, [-1.8, 3.6, 9.0]]]), kf(u, [[0, [0, 0.8, 2.8]], [0.7, [0, 0.8, 2.8]], [1, [0, 0.9, 1.8]]]), 44);
        F.fade = ease(u, 0, 0.08);
        if (u > 0.62 && u < 0.72) {
          // De sex högarnas ordning skrivs under bordet.
          let col = 0;
          for (const c of 'rvbgyo') {
            const cnt = tape1.filter((x) => x === c).length;
            if (!cnt) continue;
            const mid = tableAt(col + (cnt - 1) / 2);
            F.ov.put3([mid[0], 0.55, mid[2] + 0.6], c, CSS[c], { k: 2, align: 'center', avoid: true });
            col += cnt;
          }
        }
      },
    },
    {
      id: 'del2', title: 'Del 2: längst först', dur: 10.5, set: farm,
      fn(u, t, F) {
        const k = k2(t - 0.4);
        const r = ride(pos2, sorted, k);
        farm.robot.set(r.x, r.hop, r.color, r.x * 2);
        farm.wet(r.x);
        // En flagga där del 1 tog slut.
        const end1 = pos1[n] * SP;
        const flag = farm.flag || (farm.flag = (() => {
          const g = group(farm.scene);
          put(g, cyl(0.05, 0.05, 3, 5), 0xd8d8e0, 0, 1.5, 0);
          put(g, box(0.9, 0.55, 0.04), MB(GOLD), 0.47, 2.7, 0);
          return g;
        })());
        flag.visible = true;
        flag.position.set(end1, 0, LANE + 0.9);
        flag.children[1].rotation.y = wob(F.T * 4, 1) * 0.3;
        if (Math.abs(r.x - end1) < 40) F.ov.put3([end1, 3.3, LANE + 0.9], 'DEL 1', '#ffe066', { align: 'center' });
        follow(F, Math.max(r.x, 0));
      },
    },
    {
      id: 'stjarna2', title: 'Stjärna två', dur: 2.8, set: farm,
      fn(u, t, F) {
        const x = pos2[n] * SP;
        farm.robot.set(x, 0, sorted[n - 1], 0);
        farm.wet(x);
        if (farm.flag) farm.flag.visible = false;
        starRise(F, u, x);
      },
    },
    {
      id: 'torget2', title: 'Fyra stjärnor i granen', dur: 5, set: sq,
      fn(u, t, F) { starLand(F, Math.min(1, u * 1.4), 4); F.fade = Math.min(1, ease(u, 0, 0.1)) * (1 - ease(u, 0.9, 1)); },
    },
  ];
  let at = 0;
  for (const s of shots) { s.start = at; at += s.dur; s.end = at; }
  return shots;
}

// ────────────────────── 8. Uppspelning och kontroller ──────────────────────

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export async function startFilm({ dataUrl = '02.data.json' } = {}) {
  const $ = (id) => document.getElementById(id);
  const res = await fetch(dataUrl);
  if (!res.ok) throw new Error(`Kunde inte hämta ${dataUrl}: ${res.status}`);
  const counts = (await res.json()).map((d) => ({ farg: String(d.farg), antal: Number(d.antal) }));

  // Ordningen är inte publicerad: bokstäverna blandas med ett fast frö, så del 1 visar rätt
  // sorts resa men inte den riktiga. Del 2 beror bara på antalen och blir exakt.
  const program = counts.flatMap((d) => Array(d.antal).fill(d.farg));
  const r = rng(2026_02);
  for (let i = program.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [program[i], program[j]] = [program[j], program[i]]; }
  const sorted = [...program].sort((a, b) => 'rvbgyo'.indexOf(a) - 'rvbgyo'.indexOf(b));
  const info = { program, sorted, pos1: positions(program), pos2: positions(sorted) };

  const stage = new Stage($('stage'), $('wrap'));
  const { camera, renderer } = stage;
  const sets = { farm: buildFarm(program), sq: buildSquare() };
  const shots = makeShots(sets, info);
  const duration = shots[shots.length - 1].end;
  for (const s of Object.values(sets)) renderer.compile(s.scene, camera);

  const _look = new THREE.Vector3();
  const F = {
    T: 0, fade: 1, camera, ov: stage.overlay,
    cam(p, l, fov = 40) {
      camera.position.set(p[0], p[1], p[2]);
      if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.lookAt(_look.set(l[0], l[1], l[2]));
      camera.updateMatrixWorld(true);
    },
    /** Kameraskak (storm, larm). Anropas efter cam(). */
    shake(a) {
      camera.position.x += wob(F.T * 23, 1) * a;
      camera.position.y += wob(F.T * 19, 2) * a * 0.6;
      camera.rotation.z += wob(F.T * 17, 3) * a * 0.12;
      camera.updateMatrixWorld(true);
    },
  };

  let time = 0, playing = true, dirty = true, lastShot = null;
  const ui = { play: $('play'), restart: $('restart'), seek: $('seek'), time: $('time'), shot: $('shot') };
  let seeking = false;

  function renderAt(tm) {
    const shot = shots.find((s) => tm < s.end) || shots[shots.length - 1];
    const t = Math.min(tm, duration - 1e-4) - shot.start;
    F.T = tm; F.fade = 1;
    if (shot.set.reset) shot.set.reset();
    F.ov.begin(camera);
    shot.fn(clamp(t / shot.dur), t, F);
    if (shot.set.update) shot.set.update(tm, camera);
    F.ov.end();
    stage.el.style.opacity = F.fade.toFixed(3);
    stage.effect.render(shot.set.scene, camera);
    if (shot !== lastShot) { lastShot = shot; ui.shot.textContent = shot.title; }
    if (!seeking) ui.seek.value = String(Math.round((tm / duration) * 1000));
    ui.time.textContent = `${fmt(tm)} / ${fmt(duration)}`;
  }
  function setPlaying(p) {
    if (p && time >= duration) time = 0;
    playing = p;
    ui.play.textContent = p ? 'Pausa' : 'Spela';
    dirty = true;
  }
  const seek = (s) => { time = clamp(s, 0, duration); dirty = true; renderAt(time); dirty = false; };

  ui.play.addEventListener('click', () => setPlaying(!playing));
  ui.restart.addEventListener('click', () => { time = 0; setPlaying(true); });
  ui.seek.addEventListener('input', () => { seeking = true; seek((ui.seek.value / 1000) * duration); });
  ui.seek.addEventListener('change', () => { seeking = false; });
  $('wrap').addEventListener('click', () => setPlaying(!playing));
  window.addEventListener('keydown', (ev) => {
    if (ev.target === ui.seek || ev.target.tagName === 'BUTTON') return;
    if (ev.key === ' ') { ev.preventDefault(); setPlaying(!playing); }
    if (ev.key === 'ArrowRight') seek(time + 5);
    if (ev.key === 'ArrowLeft') seek(time - 5);
  });
  new ResizeObserver(() => { stage.layout(); dirty = true; }).observe($('wrap'));

  const stats = { frames: 0, ms: 0 };
  let last = performance.now(), lastRender = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (playing) {
      time += dt;
      if (time >= duration) { time = duration; setPlaying(false); }
    }
    // ASCII-bilden byggs om som DOM varje bildruta, så ~24 (liten skärm ~16) rutor/s räcker.
    const minGap = stage.cols < 140 ? 60 : 40;
    if ((playing && now - lastRender >= minGap) || dirty) {
      const t0 = performance.now();
      renderAt(time);
      stats.frames++; stats.ms += performance.now() - t0;
      lastRender = now; dirty = false;
    }
  }
  $('status').remove();
  renderAt(0);
  requestAnimationFrame(frame);

  const api = {
    shots, duration, info, stats, sets, stage,
    get time() { return time; },
    get playing() { return playing; },
    seek, play: () => setPlaying(true), pause: () => setPlaying(false),
    restart: () => { time = 0; setPlaying(true); },
  };
  window.film = api;
  return api;
}
