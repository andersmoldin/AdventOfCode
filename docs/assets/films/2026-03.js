// Advent of Code 2026, dag 3 – en kort ASCII-film i dimma.
//
// Samma motor som dag 1–2 (Three.js genom AsciiEffect), men i gryningsljus: ljus bakgrund,
// blek dimma som äter upp träden på avstånd, och mörka tecken för det som står nära.
// Manuset följer pusslet: tåget stannar i en dimmig skog, nissarna undrar om den är planterad,
// kameran stiger tills trädtopparna blir pusslets egna # och ., och sedan räknas kvadraterna –
// först längs rutnätet (del 1), sedan vridna (del 2), där varje sida är den förra vriden ett
// kvarts varv: (a, b) → (b, −a). Till sist lättar dimman och planteringen syns.
//
// Kartan i filmen är påhittad och slumpad med ett fast frö (en igenvuxen plantering); filmen
// räknar sina egna kvadrater. Kaptenens indata används aldrig – bara de två svaren visas på slutet.
//
// Filens delar: 1–4 hjälpfunktioner, nissriggen och rekvisita (som dag 1–2),
// 5 skogen och kartan, 6 ASCII-ytan, 7 tidslinjen, 8 uppspelningen.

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
    this._span(col * this.cw, row * this.lh, text, color, o.bg || BG_CSS, k);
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
      this._span(c0 * this.cw, (r0 + r) * this.lh, line, color, o.bg || BG_CSS, 1);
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
    this.renderer.toneMappingExposure = 1.15;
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
    // Ljus film: invert av, så ljust (dimma, himmel) blir glesa tecken och mörkt (träd) täta.
    this.effect = new AsciiEffect(this.renderer, CHARS, { invert: false, color: true, resolution: res });
    this.effect.domElement.style.background = 'transparent';
    this.effect.setSize(W, H);
    const table = this.effect.domElement.firstChild;
    Object.assign(table.style, { background: 'transparent', fontFamily: FONT, fontSize: FONT_PX + 'px', lineHeight: lh + 'px', letterSpacing: '0px', fontWeight: 'bold' });
    this.el.insertBefore(this.effect.domElement, this.el.firstChild);
    Object.assign(this, { cols, rows, cw, lh, natW: cols * cw, natH: rows * lh });
    this.el.style.width = this.natW + 'px';
    this.el.style.height = this.natH + 'px';
    this.camera.aspect = this.natW / this.natH;
    this.camera.updateProjectionMatrix();
    this.overlay.resize(cols, rows, cw, lh, k);
  }
}



// ───────────────────────────── 5. Skogen och kartan ─────────────────────────────

const BG = 0xdfe6e3;
const BG_CSS = '#dfe6e3';
const ANSWERS = { del1: '349', del2: '1862' };
const S = 2.4; // meter mellan två rutor i kartan

/**
 * En påhittad karta: en planterad skog som vuxit igen. Ett rakt gitter (var tredje ruta),
 * ett vridet gitter med stegen (1, 2) och (2, −1), några luckor där träd fallit, och vildträd.
 */
function makeMap(W = 22, H = 15, seed = 2026_03) {
  const r = rng(seed);
  const g = Array.from({ length: H }, () => Array(W).fill(false));
  for (let y = 1; y < H; y += 3) for (let x = 1; x < 12; x += 3) if (r() < 0.8) g[y][x] = true;
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const y = 7 + i + 2 * j, x = 16 + 2 * i - j;
    if (y >= 0 && y < H && x >= 13 && x < W && r() < 0.92) g[y][x] = true;
  }
  for (let k = 0; k < W * H * 0.07; k++) g[Math.floor(r() * H)][Math.floor(r() * W)] = true;
  return g.map((row) => row.map((c) => (c ? '#' : '.')).join(''));
}

/**
 * Kaptenens två algoritmer, som händelser att spela upp: varje kontroll av en kvadrat blir
 * { A, B, C, D, hit, a, b }. Del 1: sidan (0, k) från övre vänstra hörnet. Del 2: sidan (a, b)
 * med a ≥ 1 och b ≥ 0 (så räknas varje kvadrat en gång); bara kontroller där B är ett träd tas med.
 */
function events(map) {
  const H = map.length, W = map[0].length;
  const tree = (y, x) => y >= 0 && y < H && x >= 0 && x < W && map[y][x] === '#';
  const e1 = [], e2 = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!tree(y, x)) continue;
    for (let k = 1; x + k < W && y + k < H; k++) {
      e1.push({ A: [y, x], B: [y, x + k], C: [y + k, x + k], D: [y + k, x], a: 0, b: k,
        hit: tree(y, x + k) && tree(y + k, x + k) && tree(y + k, x) });
    }
    for (let a = 1; a < H; a++) for (let b = 0; b < W; b++) {
      if (!tree(y + a, x + b)) continue;
      const C = [y + a + b, x + b - a], D = [y + b, x - a];
      e2.push({ A: [y, x], B: [y + a, x + b], C, D, a, b, hit: tree(C[0], C[1]) && tree(D[0], D[1]) });
    }
  }
  // Ett par träffar först, så att de långsamma stegen i början visar hela kvadrater.
  const lead = (e, ok, n) => { for (let i = 0; i < n; i++) { const j = e.findIndex((v, k) => k >= i && v.hit && ok(v)); if (j > i) e.splice(i, 0, ...e.splice(j, 1)); } };
  lead(e1, (v) => v.b <= 6, 2);
  lead(e2, (v) => v.b > 0 && v.a + v.b <= 8, 3);
  const prefix = (e) => { const p = [0]; for (const v of e) p.push(p[p.length - 1] + (v.hit ? 1 : 0)); return p; };
  return { e1, e2, p1: prefix(e1), p2: prefix(e2) };
}

/** Ett rep runt fyra hörn: fyra tunna balkar mellan stolparna. */
function makeRope(parent, y = 6.2) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x8a6a3a });
  const segs = [0, 1, 2, 3].map(() => put(parent, box(1, 0.45, 0.45), mat));
  const knots = [0, 1, 2, 3].map(() => put(parent, sph(0.6, 7, 5), mat));
  return {
    set(pts, hex, shown = 4) {
      mat.color.setHex(hex);
      for (let i = 0; i < 4; i++) {
        const p = pts[i], q = pts[(i + 1) % 4];
        const on = i < shown;
        segs[i].visible = on;
        knots[i].visible = i <= shown && i < 4;
        knots[i].position.set(p[0], y, p[2]);
        if (!on) continue;
        const dx = q[0] - p[0], dz = q[2] - p[2];
        segs[i].scale.x = Math.hypot(dx, dz);
        segs[i].position.set((p[0] + q[0]) / 2, y, (p[2] + q[2]) / 2);
        segs[i].rotation.set(0, -Math.atan2(dz, dx), 0);
      }
    },
    hide() { segs.forEach((s) => { s.visible = false; }); knots.forEach((k) => { k.visible = false; }); },
  };
}

function buildForest(map) {
  const H = map.length, W = map[0].length;
  const at = (row, col) => [(col - (W - 1) / 2) * S, 0, (row - (H - 1) / 2) * S];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(BG, 0.05);
  scene.add(new THREE.HemisphereLight(0xf4f2ea, 0x6a7a62, 2.2));
  const sun = new THREE.DirectionalLight(0xffe2b0, 1.6);
  sun.position.set(-20, 14, -30);
  scene.add(sun);

  put(scene, box(600, 0.2, 600), 0xd4dccf, 0, -0.1, 0);
  // Mossiga fläckar på marken, så att den inte blir helt slät i ASCII.
  const r = rng(77);
  for (let i = 0; i < 140; i++) put(scene, cyl(1, 1, 0.05, 7), 0xbac6b2, (r() - 0.5) * 120, 0.02, (r() - 0.5) * 100, { s: 0.6 + r() * 1.8 });

  // Kartans träd, och en ring av skog runt omkring som försvinner i dimman.
  const spots = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map[y][x] === '#') spots.push([...at(y, x), 1]);
  for (let i = 0; i < 420; i++) {
    const p = [(r() - 0.5) * 150, 0, (r() - 0.5) * 130];
    if (Math.abs(p[0]) < W * S / 2 + 3 && Math.abs(p[2]) < H * S / 2 + 3) continue;
    if (p[2] > H * S / 2 && p[2] < H * S / 2 + 12) continue; // rälsen och perrongen
    spots.push([...p, 0.8 + r() * 0.6]);
  }
  const trunks = new THREE.InstancedMesh(cyl(0.16, 0.24, 1.6, 6), M(0x5a4030), spots.length);
  const crowns = new THREE.InstancedMesh(cone(1.05, 3.6, 7), M(0xffffff), spots.length);
  const tops = new THREE.InstancedMesh(cone(0.75, 2.4, 7), M(0xffffff), spots.length);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), col = new THREE.Color();
  spots.forEach(([x, , z, s], i) => {
    const ry = hash(i) * TAU;
    q.setFromAxisAngle(V(0, 1, 0), ry);
    mtx.compose(V(x, 0.8 * s, z), q, sc.set(s, s, s)); trunks.setMatrixAt(i, mtx);
    mtx.compose(V(x, 3.1 * s, z), q, sc.set(s, s, s)); crowns.setMatrixAt(i, mtx);
    mtx.compose(V(x, 4.6 * s, z), q, sc.set(s, s, s)); tops.setMatrixAt(i, mtx);
    col.setHex(0x2d5a36).offsetHSL((hash(i + 3) - 0.5) * 0.04, 0, (hash(i + 5) - 0.5) * 0.08);
    crowns.setColorAt(i, col); tops.setColorAt(i, col.offsetHSL(0, 0, 0.04));
  });
  [trunks, crowns, tops].forEach((m) => scene.add(m));

  // Rälsen söder om skogen, och tåget.
  const railZ = H * S / 2 + 7;
  put(scene, box(400, 0.12, 0.2), 0x5a5a60, 0, 0.1, railZ - 0.8);
  put(scene, box(400, 0.12, 0.2), 0x5a5a60, 0, 0.1, railZ + 0.8);
  put(scene, box(30, 0.5, 2.4), 0x9a948a, -2, 0.25, railZ - 3); // perrongen
  const train = makeTrain(scene);
  train.position.set(-6, 0, railZ + 4);

  // Nissarna med burkar för petrichor.
  const elves = [makeElf({ scarf: 0xffd84a }), makeElf({ tunic: 0x2a62c0 }), makeElf({ tunic: 0xa04a2a, hatColor: 0x2fa24f })];
  elves.forEach((e) => scene.add(e.root));
  const jarMat = new THREE.MeshStandardMaterial({ color: 0x9fd0ff, emissive: 0x2a6a9a, emissiveIntensity: 0.2, transparent: true, opacity: 0.8 });
  const jars = elves.map(() => put(scene, cyl(0.16, 0.16, 0.34, 8), jarMat));

  const rope = makeRope(scene);
  const star = makeStar(scene);

  return {
    scene, map, W, H, at, train, elves, jars, jarMat, rope, star, railZ,
    fog(d) { scene.fog.density = d; },
    reset() {
      elves.forEach((e) => { e.reset(); e.root.visible = false; });
      jars.forEach((j) => { j.visible = false; });
      jarMat.emissiveIntensity = 0.2;
      rope.hide();
      star.hide();
      scene.fog.density = 0.05;
    },
    update() {},
  };
}

// ──────────────────────────────── 7. Tidslinjen ────────────────────────────────
//
// Varje tagning: { id, title, dur, set, fn(u, t, F) }, u = 0..1 genom tagningen.
// Allt är rena funktioner av tiden, så det går att hoppa var som helst i filmen.

/** Som dag 2: de första `slow` stegen tar `per` sekunder var, sedan accelererar det. */
function schedule(n, run, slow = 10, per = 0.5) {
  const t0 = slow * per, v0 = 1 / per, rest = run - t0;
  const a = Math.max(0, (n - slow - v0 * rest) / (rest * rest));
  return (t) => {
    if (t <= t0) return Math.min(n, Math.max(0, t / per));
    const s = Math.min(t, run) - t0;
    return Math.min(n, slow + v0 * s + a * s * s);
  };
}

function makeShots(sets, info) {
  const { forest: fo } = sets;
  const { e1, e2, p1, p2 } = info;
  const { W, H, at, map } = fo;
  const RUN1 = 15, RUN2 = 17;
  const k1 = schedule(e1.length, RUN1, 9, 0.7), k2 = schedule(e2.length, RUN2, 7, 1.1);
  const top = (F, tilt = 0) => F.cam([0, 66, 12 + tilt], [0, 0, 1.5], 40);

  /** Kartan som tecken ovanpå trädtopparna; rader tänds uppifrån och ned medan `reveal` går 0 → 1. */
  function chars(F, reveal = 1, mark = null) {
    const rows = Math.floor(reveal * (H + 1));
    for (let y = 0; y < Math.min(H, rows); y++) for (let x = 0; x < W; x++) {
      const c = map[y][x];
      const p = at(y, x);
      p[1] = 5.5;
      const m = mark && mark(y, x);
      if (m) F.ov.put3(p, m.ch || c, m.fg, { k: 2, align: 'center', bg: m.bg });
      else F.ov.put3(p, c, c === '#' ? '#1f4a2a' : '#8a968e', { k: 2, align: 'center', bg: c === '#' ? BG_CSS : 'transparent', avoid: c === '.' });
    }
  }
  /** Repet som en tjock linje av färgade rutor i teckenrutnätet, sida för sida. */
  function ropeLine(F, pts, bg, shown) {
    for (let s = 0; s < shown; s++) {
      const a = F.ov.project([pts[s][0], 5.5, pts[s][2]]), b = F.ov.project([pts[(s + 1) % 4][0], 5.5, pts[(s + 1) % 4][2]]);
      if (!a || !b) continue;
      const n = Math.ceil(Math.max(Math.abs(b.col - a.col), Math.abs(b.row - a.row) * 2));
      for (let i = 0; i <= n; i++) {
        const f = i / n;
        F.ov.put(lerp(a.col, b.col, f), lerp(a.row, b.row, f) + 0.5, ' ', '#000', { k: 1, bg });
      }
    }
  }
  const corners = (e) => [e.A, e.B, e.C, e.D];
  const world = (e) => corners(e).map(([y, x]) => at(y, x));
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];

  function counter(F, label, n, total) {
    F.ov.put(2, 1, label, '#2a3a30', { k: 1, bg: BG_CSS });
    F.ov.big(F.ov.cols - 16, 4, String(n), '#7a5a08', { bg: BG_CSS });
    if (total !== undefined) F.ov.put(F.ov.cols - 2, 8, `av ${total}`, '#5a6a60', { k: 1, bg: BG_CSS, align: 'right' });
  }

  function countShot(F, t, events, prefix, k, label, part2) {
    const kk = k(t - 0.8);
    const i = Math.min(events.length - 1, Math.floor(kk));
    const e = events[i];
    const n = prefix[Math.min(events.length, Math.floor(kk) + (kk >= events.length ? 0 : 0))];
    const slow = kk < (part2 ? 7 : 9);
    const f = slow ? fract(kk) : 1;
    // Långsamt i början: repet läggs sida för sida. Sedan räcker en bildruta per kontroll.
    const shown = slow ? Math.min(4, Math.floor(f * 5.5)) : 4;
    const hitNow = e.hit && shown === 4;
    const ropeHex = hitNow ? 0xd8a000 : (shown === 4 && !e.hit ? 0xb04030 : 0x8a6a3a);
    fo.rope.set(world(e), ropeHex, shown);
    fo.fog(0.006);
    top(F);
    // Repet först, så att hörnens bokstäver och trädens # hamnar ovanpå.
    const ropeCss = hitNow ? '#d8a000' : (shown === 4 && !e.hit ? '#c05040' : '#8a6a3a');
    ropeLine(F, world(e), ropeCss, Math.min(shown, 4));
    chars(F, 1, (y, x) => {
      const cs = corners(e);
      const j = cs.findIndex((c) => same(c, [y, x]));
      if (j < 0 || j > shown) return null;
      const tree = map[y][x] === '#';
      return { ch: 'ABCD'[j], fg: '#ffffff', bg: tree ? (hitNow ? '#b08000' : '#2d6a3a') : '#b04030' };
    });
    counter(F, label, n + (hitNow && kk < events.length ? 1 : 0), undefined);
    if (slow) {
      // Stegen som text vid varje sida: del 1 (0, k), del 2 (a, b) → (b, −a) → (−a, −b) → (−b, a).
      const { a, b } = e;
      const steps = [[a, b], [b, -a], [-a, -b], [-b, a]];
      const pts = world(e);
      for (let s = 0; s < Math.min(shown, 4); s++) {
        const p = pts[s], q = pts[(s + 1) % 4];
        const fmtN = (v) => (v > 0 ? '+' + v : v < 0 ? '−' + -v : '0');
        F.ov.put3([(p[0] + q[0]) / 2, 5.5, (p[2] + q[2]) / 2], `(${fmtN(steps[s][0])},${fmtN(steps[s][1])})`, '#3a2a10',
          { align: 'center', bg: '#f4e8c0', avoid: true });
      }
      if (part2 && shown >= 2) F.ov.put(2, 3, '(a, b) → (b, −a): varje sida är den förra vriden ett kvarts varv', '#5a4010', { bg: BG_CSS });
      if (!part2) F.ov.put(2, 3, 'från övre vänstra hörnet A: höger k, ner k', '#5a4010', { bg: BG_CSS });
    }
  }

  const shots = [
    {
      id: 'ankomst', title: 'Tåget stannar i en dimmig skog', dur: 6, set: fo,
      fn(u, t, F) {
        fo.train.position.x = -6 - 60 * Math.pow(1 - ease(u, 0, 0.7), 2);
        fo.fog(0.07);
        F.cam(kf(u, [[0, [26, 3.2, fo.railZ - 10]], [1, [14, 2.6, fo.railZ - 8]]]), kf(u, [[0, [-10, 2, fo.railZ + 2]], [1, [-6, 2, fo.railZ + 2]]]), 46);
        F.shake(0.02 * (1 - ease(u, 0.5, 0.8)));
        F.fade = ease(u, 0, 0.15);
      },
    },
    {
      id: 'skogen', title: 'Naturlig eller planterad?', dur: 7, set: fo,
      fn(u, t, F) {
        fo.fog(0.08);
        const z0 = fo.railZ - 3;
        fo.elves.forEach((e, i) => {
          e.root.visible = true;
          const walk = ease(u, 0.1 + i * 0.06, 0.8 + i * 0.05);
          const x = -6 + i * 2.2 + Math.sin(i * 3) * 0.6, z = z0 - walk * 9 - i * 0.7;
          e.place(x, 0, z, PI);
          e.walk(F.T * 7 + i, walk > 0 && walk < 1 ? 1 : 0);
          fo.jars[i].visible = true;
          e.carry(fo.jars[i]);
        });
        if (u > 0.55) fo.elves[1].head.rotation.y = Math.sin(F.T * 2) * 0.7;
        F.cam(kf(u, [[0, [-4, 2.2, z0 + 6]], [1, [-3, 2.0, z0 - 2]]]), kf(u, [[0, [-4, 1.8, z0 - 6]], [1, [-3, 2.4, z0 - 16]]]), 50);
        if (u > 0.5) F.ov.put(Math.round(F.ov.cols / 2), 3, 'naturlig skog – eller planterad?', '#2a3a30', { align: 'center', bg: BG_CSS });
      },
    },
    {
      id: 'kartan', title: 'Trädtopparna blir en karta', dur: 7.5, set: fo,
      fn(u, t, F) {
        fo.fog(lerp(0.06, 0.006, ease(u, 0.1, 0.6)));
        const lift = ease(u, 0, 0.65);
        F.cam(mix3([-3, 2.4, fo.railZ - 8], [0, 66, 12], lift), mix3([-3, 2.4, fo.railZ - 20], [0, 0, 1.5], lift), 40 + 10 * (1 - lift));
        if (u > 0.6) chars(F, sat(u, 0.6, 0.95));
        if (u > 0.9) F.ov.put(2, 1, '# = träd   . = mark', '#2a3a30', { bg: BG_CSS });
      },
    },
    {
      id: 'del1', title: 'Del 1: kvadrater längs rutnätet', dur: RUN1 + 2.5, set: fo,
      fn(u, t, F) { countShot(F, t, e1, p1, k1, 'Del 1: längs rutnätet', false); },
    },
    {
      id: 'del2', title: 'Del 2: vridna kvadrater', dur: RUN2 + 2.5, set: fo,
      fn(u, t, F) { countShot(F, t, e2, p2, k2, 'Del 2: i alla vinklar', true); },
    },
    {
      id: 'dimman', title: 'Dimman lättar: raka rader', dur: 6, set: fo,
      fn(u, t, F) {
        fo.fog(lerp(0.07, 0.008, ease(u, 0, 0.7)));
        // Längs en gitterrad: stammarna ställer upp sig i en korridor när dimman försvinner.
        const row = at(7, 0)[2];
        F.cam(kf(u, [[0, [-W * S / 2 - 6, 1.8, row + 0.4]], [1, [-W * S / 2 - 1, 2.4, row + 0.2]]]), [W * S / 2, 2.4, row], 46);
        fo.elves.forEach((e, i) => {
          e.root.visible = true;
          e.place(-W * S / 2 + 1.5 + i * 0.9, 0, row + 1.8 + i * 0.5, -PI / 2 + 0.3);
          fo.jars[i].visible = true;
          e.carry(fo.jars[i]);
        });
        fo.jarMat.emissiveIntensity = 0.2 + 1.0 * ease(u, 0.4, 0.9);
        if (u > 0.45) F.ov.put(Math.round(F.ov.cols / 2), 3, 'raka rader: var tredje ruta', '#2a3a30', { align: 'center', bg: BG_CSS });
      },
    },
    {
      id: 'vridet', title: 'Och ett vridet gitter', dur: 8, set: fo,
      fn(u, t, F) {
        fo.fog(0.008);
        // Det vridna gittret har stegen (1, 2) och (2, −1): ovanifrån, med linjerna ritade mellan träden.
        F.cam(kf(u, [[0, [8, 44, 12]], [1, [10, 34, 9]]]), kf(u, [[0, [8, 0, 1]], [1, [10, 0, 0.5]]]), 40);
        {
          const inside = ([y, x]) => y >= 0 && y < H && x >= 13 && x < W;
          const show = ease(u, 0.05, 0.45);
          for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
            const P = [7 + i + 2 * j, 16 + 2 * i - j];
            if (!inside(P)) continue;
            for (const Q of [[P[0] + 1, P[1] + 2], [P[0] + 2, P[1] - 1]]) {
              if (!inside(Q)) continue;
              const pa = at(P[0], P[1]), pb = at(lerp(P[0], Q[0], show), lerp(P[1], Q[1], show));
              ropeLine(F, [pa, pb, pb, pa], '#e8c860', 1);
            }
          }
          const onLattice = (y, x) => x >= 13 && (y - 7 + 2 * (x - 16)) % 5 === 0 && (2 * (y - 7) - (x - 16)) % 5 === 0;
          chars(F, 1, (y, x) => (onLattice(y, x) && map[y][x] === '#' ? { fg: '#ffffff', bg: '#b08000' } : null));
          F.ov.put(2, 1, 'ett vridet gitter: stegen (1, 2) och (2, −1)', '#5a4010', { bg: BG_CSS });
          if (u > 0.55) F.ov.put(2, 3, 'snett genom skogen: också planterat – därför vridna kvadrater i del 2', '#2a3a30', { bg: BG_CSS });
        }
        fo.jarMat.emissiveIntensity = 1.2 + 0.6 * ease(u, 0.5, 1);
      },
    },
    {
      id: 'stjarnor', title: 'Två stjärnor', dur: 7, set: fo,
      fn(u, t, F) {
        fo.fog(0.01);
        const sp = [0, 4 + ease(u, 0, 0.5) * 10, 0];
        fo.star.set(sp, F.T * 3, F.camera, ease(u, 0, 0.3), 1.2 + 1.5 * ease(u, 0, 0.5), F.T);
        F.cam([0, 6, 34], [0, 11, 0], 46);
        const mid = Math.round(F.ov.cols / 2);
        if (u > 0.25) {
          F.ov.put(mid - 24, 4, 'del 1 på kaptenens karta', '#2a3a30', { align: 'center', bg: BG_CSS });
          F.ov.big(mid - 24, 9, ANSWERS.del1, '#7a5a08', { bg: BG_CSS });
        }
        if (u > 0.45) {
          F.ov.put(mid + 24, 4, 'del 2 på kaptenens karta', '#2a3a30', { align: 'center', bg: BG_CSS });
          F.ov.big(mid + 24, 9, ANSWERS.del2, '#7a5a08', { bg: BG_CSS });
        }
        F.fade = 1 - ease(u, 0.88, 1);
      },
    },
  ];
  let at0 = 0;
  for (const s of shots) { s.start = at0; at0 += s.dur; s.end = at0; }
  return shots;
}

// ────────────────────── 8. Uppspelning och kontroller ──────────────────────

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export async function startFilm() {
  const $ = (id) => document.getElementById(id);
  const map = makeMap();
  const info = { map, ...events(map) };

  const stage = new Stage($('stage'), $('wrap'));
  const { camera, renderer } = stage;
  const sets = { forest: buildForest(map) };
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

  ui.play.addEventListener('click', (ev) => { ev.stopPropagation(); setPlaying(!playing); });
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
