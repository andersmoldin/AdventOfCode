// Advent of Code 2026, dag 1 – en kort ASCII-film.
//
// Hela bilden är en Three.js-scen som renderas genom AsciiEffect. Siffror (id:n,
// streck på griffeltavlan, räkneverket, kalenderns luckor) ritas inte i 3D utan
// som skarpa tecken i ett överlägg som delar teckenrutnät med ASCII-bilden.
//
// Filens delar, uppifrån och ned:
//   1. Hjälpfunktioner (matte, brus, nyckelbilder)
//   2. Geometri- och materialhjälp
//   3. Nissriggen (makeElf)
//   4. Rekvisita (stjärna, gran, snö, spindelväv ...)
//   5. Scenerna: flygfältet, hyllan, industriområdet, hallen
//   6. Scenen/ASCII-ytan och textöverlägget (Stage, Overlay)
//   7. Tidslinjen (SHOTS) – ändra `dur` för att tajma om en tagning
//   8. Uppspelning och kontroller (startFilm)
//
// Enda datakällan är docs/2026/01.data.json: [{ id, antal }, ...].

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

/** Dammkorn som sakta driver runt i hallen. */
function makeDust(scene, n, lo, hi) {
  const r = rng(11);
  const base = [];
  for (let i = 0; i < n; i++) base.push([lerp(lo[0], hi[0], r()), lerp(lo[1], hi[1], r()), lerp(lo[2], hi[2], r()), r() * 10]);
  const pos = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xc8b890, size: 0.07, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return {
    mat,
    update(T) {
      for (let i = 0; i < n; i++) {
        const b = base[i];
        pos[i * 3] = b[0] + Math.sin(T * 0.21 + b[3]) * 0.8;
        pos[i * 3 + 1] = b[1] + Math.sin(T * 0.13 + b[3] * 2) * 0.5;
        pos[i * 3 + 2] = b[2] + Math.cos(T * 0.17 + b[3]) * 0.8;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** Hörnspindelväv: ekrar och trådar av tunna stavar. Hörnet ligger i gruppens origo. */
function makeCobweb(parent, size, x, y, z, ry = 0, rz = 0) {
  const g = group(parent, x, y, z);
  g.rotation.set(0, ry, rz);
  const m = M(0xcfd6e2, { emissive: 0x30343c });
  const spokes = 6;
  const th = 0.035;
  for (let i = 0; i < spokes; i++) {
    const a = (-i / (spokes - 1)) * (PI / 2);
    const len = size * (0.85 + 0.15 * hash(i + size));
    put(g, box(len, th, th), m, (Math.cos(a) * len) / 2, (Math.sin(a) * len) / 2, 0, { r: [0, 0, a] });
  }
  for (let ring = 1; ring <= 4; ring++) {
    const rr = (size * ring) / 4.6;
    for (let i = 0; i < spokes - 1; i++) {
      const a0 = (-i / (spokes - 1)) * (PI / 2), a1 = (-(i + 1) / (spokes - 1)) * (PI / 2);
      const p0 = [Math.cos(a0) * rr, Math.sin(a0) * rr], p1 = [Math.cos(a1) * rr, Math.sin(a1) * rr];
      const sag = 0.9;
      const mx = ((p0[0] + p1[0]) / 2) * sag, my = ((p0[1] + p1[1]) / 2) * sag;
      for (const [q0, q1] of [[p0, [mx, my]], [[mx, my], p1]]) {
        const dx = q1[0] - q0[0], dy = q1[1] - q0[1];
        put(g, box(Math.hypot(dx, dy), th, th), m, (q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2, 0, { r: [0, 0, Math.atan2(dy, dx)] });
      }
    }
  }
  return g;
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

// 5a. Flygfältet -----------------------------------------------------------------

function makePlane(parent, x, z, ry, color) {
  const g = group(parent, x, 0, z);
  g.rotation.y = ry;
  const fus = cyl(0.3, 0.62, 5.2, 8);
  fus.rotateZ(PI / 2); // tjocka änden (nosen) mot +x
  color = glow(color, 0.5);
  put(g, fus, color, 0, 1.25, 0);
  put(g, sph(0.62, 8, 6), color, 2.6, 1.25, 0);
  put(g, cone(0.2, 0.5, 6), 0xe8e8f0, 3.3, 1.25, 0, { r: [0, 0, -PI / 2] });
  put(g, box(0.07, 2.1, 0.2), 0x30343c, 3.25, 1.25, 0, { r: [0.5, 0, 0] });
  put(g, box(1.3, 0.12, 7), 0xb8c0d0, 1.0, 1.05, 0);
  put(g, box(1.34, 0.14, 7.05), 0xf4f8ff, 1.0, 1.18, 0); // snö på vingen
  put(g, box(0.8, 0.1, 2.4), 0xb8c0d0, -2.3, 1.45, 0);
  put(g, box(0.9, 1.0, 0.1), color, -2.25, 1.95, 0);
  put(g, sph(0.5, 7, 5), 0xf4f8ff, 0.2, 1.72, 0, { s: [4.2, 0.35, 0.9] }); // snö på kroppen
  put(g, sph(0.34, 6, 5), 0x9fd8f0, 1.3, 1.75, 0, { s: [1.4, 0.8, 1] }); // isig huv
  for (const sz of [-1, 1]) {
    put(g, cyl(0.05, 0.05, 0.9, 5), 0x30343c, 1.2, 0.55, sz * 1.1);
    put(g, box(1.5, 0.08, 0.3), 0xd8d8e0, 1.3, 0.1, sz * 1.1);
    for (let i = 0; i < 6; i++) {
      const len = 0.25 + hash(i * 3 + sz + x) * 0.5;
      put(g, cone(0.06, len, 4), 0xbfe8ff, 1.5, 1.0 - len / 2, sz * (0.9 + i * 0.5), { r: [PI, 0, 0] });
    }
  }
  return g;
}

function makeWindsock(parent, x, z) {
  const g = group(parent, x, 0, z);
  put(g, cyl(0.07, 0.1, 5.4, 6), 0x8a93a8, 0, 2.7, 0);
  const segs = [];
  let p = group(g, 0, 5.3, 0);
  p.rotation.y = PI; // strumpan pekar i vindens riktning (−x)
  for (let i = 0; i < 5; i++) {
    const r0 = 0.5 - i * 0.07, r1 = 0.5 - (i + 1) * 0.07;
    const geo = cyl(r1, r0, 0.75, 8, true);
    geo.rotateZ(-PI / 2);
    geo.translate(0.375, 0, 0);
    const s = group(p, i ? 0.75 : 0.05, 0, 0);
    put(s, geo, new THREE.MeshLambertMaterial({ color: i % 2 ? 0xffffff : 0xff7a1a, side: THREE.DoubleSide, flatShading: true }));
    segs.push(s);
    p = s;
  }
  return {
    update(T, k) {
      segs.forEach((s, i) => {
        s.rotation.y = wob(T * 8 + i * 1.3, k + i) * (i ? 0.34 : 0.15);
        s.rotation.z = (i ? 0.02 : -0.1) + wob(T * 6.3 + i * 2.1, k + i + 9) * 0.26;
      });
    },
  };
}

function buildAirfield() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070f);
  scene.fog = new THREE.FogExp2(0x070b18, 0.024);
  scene.add(new THREE.HemisphereLight(0xa8b8e8, 0x2a3048, 3.0));
  const sun = new THREE.DirectionalLight(0xc8d4ff, 2.6);
  sun.position.set(4, 8, 9);
  scene.add(sun);
  put(scene, box(300, 0.2, 300), 0x2c3852, 0, -0.1, 0);
  put(scene, box(160, 0.05, 11), 0x0a0c14, 0, 0.02, 0);
  for (let i = -12; i <= 12; i++) {
    put(scene, box(2.2, 0.05, 0.35), 0xe8ecf8, i * 6, 0.05, 0);
    for (const sz of [-6.2, 6.2]) put(scene, sph(0.2, 6, 4), MB(WARM), i * 6 + 3, 0.25, sz);
  }
  for (const [x, z, sx] of [[-9, 4.2, 5], [9, -4.4, 6], [-20, -4, 4], [22, 4.5, 4]]) {
    put(scene, sph(1, 7, 5), 0xdfe8fa, x, 0, z, { s: [sx, 0.5, 1.6] }); // snödrivor på banan
  }
  makePlane(scene, -3, 0.5, 0.75, 0xd23a3a);
  makePlane(scene, -17, -1.2, -0.18, 0x2f8f4e);
  makePlane(scene, 12, 1.0, 0.1, 0xd23a3a);
  for (const [x, z] of [[-1.5, 3.4], [-0.6, 3.9], [-2.2, 4.1]]) {
    put(scene, sph(0.5, 6, 5), 0x8a5a2a, x, 0.4, z, { s: [1, 0.85, 1] }); // kvarglömda klappsäckar
    put(scene, sph(0.5, 6, 4), 0xf4f8ff, x, 0.78, z, { s: [0.9, 0.3, 0.9] });
  }
  const socks = [makeWindsock(scene, 3.2, 5.6), makeWindsock(scene, -24, -9)];
  // Hangar och torn i bakgrunden.
  const hg = group(scene, -8, 0, -24);
  const hull = cyl(8, 8, 22, 10, false);
  hull.rotateZ(PI / 2);
  put(hg, hull, 0x4a5670, 0, 0, 0, { s: [1, 0.8, 1] });
  put(hg, box(9, 4.6, 0.2), 0x161a26, 0, 2.3, 8.0);
  for (let i = -3; i <= 3; i++) if (i) put(hg, box(0.9, 0.7, 0.2), MB(WARM), i * 3, 5.2 - Math.abs(i) * 0.5, 7.4 - Math.abs(i) * 0.25);
  put(scene, cyl(1.2, 1.6, 10, 8), 0x55627c, 20, 5, -22);
  put(scene, cyl(2.4, 1.6, 2, 8), MB(0xffd890), 20, 11, -22);
  put(scene, cone(2.8, 1.4, 8), 0xdfe8fa, 20, 12.7, -22);
  const snow = makeSnow(scene, 1000, 0.17);
  return { scene, snow, socks };
}

// 5b. Reservdelshyllan -----------------------------------------------------------

function buildShelf() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.add(new THREE.AmbientLight(0x5a6688, 1.3));
  const lamp = new THREE.PointLight(0xffb860, 55, 0, 1.6);
  scene.add(lamp);
  const lantern = group(scene, 0, 4.6, 2.2);
  put(lantern, cyl(0.02, 0.02, 1.2, 4), 0x30343c, 0, -0.6, 0);
  put(lantern, sph(0.22, 8, 6), MB(0xffd890), 0, -1.3, 0);
  put(lantern, cone(0.3, 0.2, 6), 0x30343c, 0, -1.05, 0);
  put(scene, box(30, 0.2, 14), 0x241e18, 0, -0.1, 3);
  put(scene, box(30, 8, 0.3), 0x10131c, 0, 4, -0.9);
  const wood = 0x9a6b3a;
  for (let i = -2; i <= 2; i++) put(scene, box(0.16, 3.7, 0.9), 0x6a4a28, i * 2.4, 1.85, -0.2);
  const boardY = [0.3, 1.1, 1.9, 2.7, 3.5];
  for (const y of boardY) put(scene, box(9.9, 0.1, 0.95), wood, 0, y, -0.2);
  // Tomma platsers små etikettskyltar gör tomheten tydligare.
  for (const y of boardY.slice(0, 4)) for (let i = -8; i <= 8; i += 2) put(scene, box(0.34, 0.12, 0.03), 0xe8e0c8, i * 0.6, y + 0.0, 0.3);
  // De två sista reservdelarna: en propeller och ett kugghjul.
  const prop = group(scene);
  put(prop, cyl(0.12, 0.12, 0.14, 8), 0x8a93a8, 0, 0, 0, { r: [PI / 2, 0, 0] });
  put(prop, box(1.1, 0.14, 0.05), 0xd8b070, 0, 0, 0, { r: [0, 0, 0.3] });
  const gear = group(scene);
  put(gear, new THREE.TorusGeometry(0.22, 0.09, 6, 10), 0xd0a040);
  for (let i = 0; i < 8; i++) put(gear, box(0.1, 0.12, 0.12), 0xd0a040, Math.cos((i * PI) / 4) * 0.33, Math.sin((i * PI) / 4) * 0.33, 0, { r: [0, 0, (i * PI) / 4 + PI / 2] });
  const elves = [makeElf({ tunic: 0x3a78c8 }), makeElf({ tunic: 0x8a4ac0 })];
  elves.forEach((e) => scene.add(e.root));
  return { scene, lamp, lantern, prop, gear, elves };
}

// 5c. Industriområdet, den rostiga byggnaden och granen ---------------------------

const TREE_AT = [26, 2.75, -4];

function buildComplex() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070f);
  scene.fog = new THREE.FogExp2(0x070b18, 0.024);
  scene.add(new THREE.HemisphereLight(0xa8b8e8, 0x2a3048, 1.9));
  const moon = new THREE.DirectionalLight(0xc8d4ff, 1.5);
  moon.position.set(-5, 9, 7);
  scene.add(moon);
  put(scene, box(400, 0.2, 400), 0x2c3852, 0, -0.1, 0);
  // Upptrampad stig: rakt längs x, sedan runt hörnet mot den rostiga byggnaden.
  put(scene, box(36, 0.04, 2.2), 0x141a2a, -19, 0.02, 0);
  put(scene, box(2.2, 0.04, 15), 0x141a2a, 0, 0.02, -8.5);
  put(scene, cyl(3.6, 3.6, 0.04, 10), 0x141a2a, -1.4, 0.015, -1.4);

  const shedCols = [0x3a2a26, 0x26323e, 0x322c3a, 0x3a3424, 0x263a34];
  [[-36, 9, 7, 4, 6], [-26, 8.5, 6, 3.4, 5], [-17, 9.5, 8, 4.6, 6], [-7, 8.5, 6, 3.6, 5], [5, 9, 7, 4.2, 6], [14, 11, 6, 3.6, 6]].forEach(
    ([x, z, w, h, d], i) => makeShed(scene, x, z, w, h, d, shedCols[i % 5], 2));
  [[-36, -9, 7, 4, 6], [-33, -19, 8, 5, 7]].forEach(([x, z, w, h, d], i) => makeShed(scene, x, z, w, h, d, shedCols[(i + 2) % 5], 2));
  makeShed(scene, -10.5, -9, 8, 4.4, 7, 0x32262e, 2); // hörnskjulet hon rundar
  // Fabriksblock långt bak med tända fönsterrader.
  for (const [x, z, w, h] of [[-40, -38, 16, 14], [-18, -42, 14, 18], [8, -46, 18, 12], [34, -40, 14, 16], [-52, 30, 14, 12], [-20, 34, 18, 10]]) {
    put(scene, box(w, h, 10), 0x1c2232, x, h / 2, z);
    const face = z < 0 ? 5.05 : -5.05;
    for (let r = 0; r < Math.floor(h / 3.2); r++) for (let c = 0; c < Math.floor(w / 3); c++) {
      if (hash(x + r * 7 + c * 13) > 0.45) put(scene, box(1.1, 1.0, 0.1), MB(WARM), x - w / 2 + 1.8 + c * 3, 2.4 + r * 3.1, z + face);
    }
  }
  // Skorstenar med röda varningsljus och rökpuffar som slits bort av vinden.
  const smoke = [];
  for (const [x, z, h] of [[-42, -18, 15], [-21, -34, 19], [10, 19, 13], [-44, 16, 16]]) {
    put(scene, cyl(0.9, 1.3, h, 8), 0x6a5048, x, h / 2, z);
    put(scene, cyl(1.0, 1.0, 0.6, 8), 0xd8d8e0, x, h - 2, z);
    put(scene, sph(0.25, 5, 4), MB(0xff4030), x, h + 0.3, z + 1);
    for (let i = 0; i < 5; i++) smoke.push({ m: put(scene, sph(1, 6, 5), 0x9aa6c0, x, h, z), x, z, h, o: i / 5 });
  }
  // Rör på stöttor längs stigen.
  for (const y of [2.3, 3.0]) {
    const pipe = cyl(0.26, 0.26, 13, 7);
    pipe.rotateZ(PI / 2);
    put(scene, pipe, y > 2.5 ? 0xb06a3a : 0x7a8aa8, -33.5, y, -3.4);
  }
  for (let x = -39; x <= -28; x += 4) {
    put(scene, box(0.2, 3.2, 0.2), 0x4a5670, x, 1.6, -3.4);
    put(scene, cyl(0.34, 0.34, 0.3, 7), 0xd0a040, x + 2, 2.3, -3.4, { r: [0, 0, PI / 2] });
  }
  const riser = cyl(0.26, 0.26, 5, 7);
  put(scene, riser, 0x7a8aa8, -27, 2.5, -3.4);
  // Staket.
  for (let x = -40; x <= -9; x += 1.6) put(scene, box(0.12, 1.3, 0.12), 0x4a3a2a, x, 0.65, 3.6);
  put(scene, box(32, 0.1, 0.08), 0x4a3a2a, -24.5, 1.05, 3.6);
  put(scene, box(32, 0.1, 0.08), 0x4a3a2a, -24.5, 0.6, 3.6);
  for (let z = -5; z >= -15; z -= 1.6) put(scene, box(0.12, 1.3, 0.12), 0x4a3a2a, 3.2, 0.65, z);
  put(scene, box(0.08, 0.1, 10.5), 0x4a3a2a, 3.2, 1.0, -10);
  // Lyktstolpar: varma ljuspunkter längs stigen.
  const lamps = [];
  for (const [x, z, on] of [[-31, 2.4, 1], [-20, 2.4, 1], [-9, 2.4, 1], [2.6, -6, 0], [-40, 2.4, 0]]) {
    put(scene, cyl(0.07, 0.1, 3.6, 5), 0x30343c, x, 1.8, z);
    put(scene, sph(0.3, 7, 5), MB(0xffd890), x, 3.75, z);
    put(scene, cone(0.45, 0.25, 6), 0x30343c, x, 4.08, z);
    if (on) {
      const l = new THREE.PointLight(0xffb060, 70, 0, 1.7);
      l.position.set(x, 3.6, z - 0.4);
      scene.add(l);
      lamps.push(l);
    }
  }
  // Den rostiga byggnaden: korrugerad plåt, lappade fält, port på gaveln mot +z.
  const rust = group(scene, 0, 0, -23);
  put(rust, box(6.2, 8, 14), 0x8a4628, -4.9, 4, 0);
  put(rust, box(6.2, 8, 14), 0x8a4628, 4.9, 4, 0);
  put(rust, box(3.6, 3.6, 14), 0x8a4628, 0, 6.2, 0);
  put(rust, box(15.6, 8, 0.3), 0x6a3620, 0, 4, -6.9);
  put(rust, box(3.4, 4.4, 12), MB(0x000000), 0, 2.2, -0.8); // mörkret innanför
  for (let i = 0; i < 20; i++) {
    const x = -7.6 + i * 0.8;
    if (Math.abs(x) < 2) continue;
    put(rust, box(0.3, 8, 0.12), i % 3 ? 0xa85a30 : 0x70351c, x, 4, 7.05);
  }
  for (const [x, y, w, h, c] of [[-5.2, 5.6, 2.2, 1.6, 0x5a6a78], [5.4, 2.4, 1.8, 2.2, 0xb87038], [4.2, 6.3, 2.6, 1.2, 0x4a3024], [-4.4, 1.6, 1.6, 1.4, 0xc08040]]) {
    put(rust, box(w, h, 0.1), c, x, y, 7.12);
  }
  const roofG = new THREE.CylinderGeometry(9.9, 9.9, 15, 3);
  roofG.rotateX(-PI / 2);
  put(rust, roofG, 0xb8c6de, 0, 8 + 9.9 * 0.14, 0, { s: [1, 0.3, 1] });
  put(rust, box(3.9, 0.3, 0.4), 0x4a3024, 0, 4.55, 7.1);
  put(rust, box(0.3, 4.6, 0.4), 0x4a3024, -1.95, 2.3, 7.1);
  put(rust, box(0.3, 4.6, 0.4), 0x4a3024, 1.95, 2.3, 7.1);
  const door = group(rust, -1.8, 0, 7.0);
  put(door, box(3.6, 4.4, 0.16), 0xa0623a, 1.8, 2.2, 0);
  put(door, box(3.6, 0.3, 0.2), 0x5a3420, 1.8, 3.4, 0.02);
  put(door, box(3.6, 0.3, 0.2), 0x5a3420, 1.8, 1.0, 0.02);
  put(door, box(0.2, 0.5, 0.26), 0xd0a040, 3.2, 2.1, 0.05);
  // Kullen med granen.
  put(scene, sph(1, 14, 8), 0x3c4a6c, TREE_AT[0], -1.0, TREE_AT[2], { s: [13, 3.9, 11] });
  const tree = makeTree(scene);
  tree.g.position.set(TREE_AT[0], TREE_AT[1], TREE_AT[2]);
  for (const [dx, dz] of [[-7, 5], [7.5, 4], [-9.5, -2], [10, -3]]) {
    put(scene, cyl(0.06, 0.09, 2.6, 5), 0x30343c, TREE_AT[0] + dx, 1.9, TREE_AT[2] + dz);
    put(scene, sph(0.26, 6, 5), MB(0xffd890), TREE_AT[0] + dx, 3.3, TREE_AT[2] + dz);
  }
  const elf = makeElf({ scarf: 0xffd84a });
  scene.add(elf.root);
  const star = makeStar(scene);
  const snow = makeSnow(scene, 1000, 0.16);

  /** Stigens läge och riktning efter s meter. */
  function path(s) {
    const arc = 1.5 * PI;
    if (s < 33) return { pos: V(-36 + s, 0, 0), heading: PI / 2 };
    if (s < 33 + arc) {
      const f = (s - 33) / 3;
      return { pos: V(-3 + 3 * Math.sin(f), 0, -3 + 3 * Math.cos(f)), heading: PI / 2 + f };
    }
    const d = s - 33 - arc;
    return { pos: V(-0.9 * ease(d, 0, 6), 0, -3 - d), heading: PI };
  }
  return {
    scene, elf, star, snow, tree, door, lamps, path,
    reset() {
      scene.fog.density = 0.02;
      elf.reset();
      elf.root.visible = false;
      star.hide();
      door.rotation.y = 0;
      tree.set(0);
    },
    update(T, camera) {
      snow.update(T, camera);
      lamps.forEach((l, i) => { l.intensity = 70 * (0.85 + 0.15 * wob(T * 9, i)); });
      for (const p of smoke) {
        const a = fract(T * 0.22 + p.o);
        p.m.position.set(p.x - a * 14, p.h + 0.8 + a * 2.2, p.z + a * 2);
        p.m.scale.setScalar(0.7 + a * 2.2);
      }
    },
  };
}

// 5d. Hallen: tåget, behållarna, griffeltavlan, räknemaskinen, kalendern ----------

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

/** Stor gammal mekanisk räknemaskin. Lokalt: framsidan mot +z, veven på +x-sidan. */
function makeMachine(parent) {
  const g = group(parent, MACHINE_AT[0], MACHINE_AT[1], MACHINE_AT[2]);
  const iron = 0x5a6878, brass = 0xd0a040;
  for (const sx of [-2.2, 2.2]) for (const sz of [-0.9, 0.9]) put(g, box(0.4, 0.5, 0.4), 0x30343c, sx, 0.25, sz);
  put(g, box(5, 2.2, 2.4), iron, 0, 1.6, 0);
  put(g, box(5.1, 0.14, 2.5), brass, 0, 0.56, 0);
  put(g, box(5.1, 0.14, 2.5), brass, 0, 2.66, 0);
  put(g, box(5, 1.3, 1.5), 0x4a5666, 0, 3.35, -0.45);
  put(g, box(5.1, 0.12, 1.6), brass, 0, 4.02, -0.45);
  // Räkneverket: nio sifferhjul i rad.
  const drums = [];
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.46;
    const d = put(g, cyl(0.46, 0.46, 0.38, 10), 0xe8e0c8, x, 1.75, 0.92, { r: [0, 0, PI / 2] });
    drums.push(d);
  }
  put(g, box(4.5, 0.14, 0.3), brass, 0, 2.28, 1.22);
  put(g, box(4.5, 0.14, 0.3), brass, 0, 1.22, 1.22);
  // Tre inmatningsfönster.
  const windows = [-1.62, 0, 1.62].map((x) => {
    put(g, box(1.42, 0.84, 0.06), brass, x, 3.3, 0.31);
    return put(g, box(1.28, 0.7, 0.06), new THREE.MeshLambertMaterial({ color: 0x0c0f16, emissive: 0x000000 }), x, 3.3, 0.34);
  });
  // Tratt (in) och lur (ut).
  put(g, cyl(0.7, 0.22, 0.8, 8, true), new THREE.MeshLambertMaterial({ color: brass, side: THREE.DoubleSide, flatShading: true }), -1.7, 4.5, -0.5);
  const horn = group(g, 1.75, 4.05, -0.5);
  put(horn, cyl(0.6, 0.26, 1.0, 8, true), new THREE.MeshLambertMaterial({ color: brass, side: THREE.DoubleSide, flatShading: true }), 0, 0.5, 0);
  put(horn, cyl(0.3, 0.3, 0.2, 8), 0x30343c, 0, 0.05, 0);
  // Vev.
  const crank = group(g, 2.5, 1.05, 0.15);
  put(crank, cyl(0.1, 0.1, 0.6, 6), 0x30343c, 0.2, 0, 0, { r: [0, 0, PI / 2] });
  put(crank, cyl(0.46, 0.46, 0.1, 12), brass, 0.45, 0, 0, { r: [0, 0, PI / 2] });
  put(crank, box(0.08, 0.7, 0.1), 0x30343c, 0.52, 0, 0);
  const handle = put(crank, cyl(0.06, 0.06, 0.34, 6), 0xe8e0c8, 0.72, 0.32, 0, { r: [0, 0, PI / 2] });
  // Kugghjul på vänstersidan och lite pynt.
  const gears = [];
  for (const [y, z, r] of [[1.9, 0.3, 0.55], [1.2, -0.45, 0.4]]) {
    const gg = group(g, -2.6, y, z);
    put(gg, cyl(r, r, 0.14, 10), brass, 0, 0, 0, { r: [0, 0, PI / 2] });
    for (let i = 0; i < 8; i++) put(gg, box(0.14, 0.18, 0.18), brass, 0, Math.cos((i * PI) / 4) * (r + 0.05), Math.sin((i * PI) / 4) * (r + 0.05), { r: [(i * PI) / 4, 0, 0] });
    gears.push(gg);
  }
  put(g, sph(0.22, 8, 6), brass, 0.2, 4.3, -0.5);
  put(g, cyl(0.04, 0.04, 0.5, 5), 0x30343c, 0.2, 4.15, -0.5);
  return { g, drums, windows, crank, handle, gears, horn };
}

function makeBlackboard(parent) {
  const [bx, by, bz] = BOARD_AT;
  const g = group(parent, bx, by, bz);
  put(g, box(5.6, 4.2, 0.12), 0x14261d, 0, 0, 0);
  for (const [x, y, w, h] of [[0, 2.15, 5.9, 0.16], [0, -2.15, 5.9, 0.16], [2.87, 0, 0.16, 4.46], [-2.87, 0, 0.16, 4.46]]) put(g, box(w, h, 0.2), 0x9a6b3a, x, y, 0);
  put(g, box(5.6, 0.1, 0.3), 0x9a6b3a, 0, -2.22, -0.18);
  put(g, box(1.0, 0.95, 0.9), 0xb9813c, -2.25, -by + 0.475, -0.75);
  for (const x of [-2.4, 2.4]) put(g, box(0.16, 5.2, 0.16), 0x6a4a28, x, -0.4, 0.2, { r: [-0.12, 0, 0] });
  // Kritringen runt de tre översta raderna – ritas ut bit för bit med drawRange.
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * TAU * 1.04 + 0.4;
    const wobble = 1 + 0.05 * Math.sin(a * 3);
    pts.push(V(1.6 - Math.cos(a) * 1.12 * wobble, 1.0 + Math.sin(a) * 0.58 * wobble, -0.1));
  }
  const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.045, 5, false);
  const ring = put(g, tubeGeo, MB(0xffffff));
  const ringCount = tubeGeo.index.count;
  return {
    g, ring, pts,
    setRing(f) { ring.visible = f > 0.001; tubeGeo.setDrawRange(0, Math.floor((ringCount * clamp(f)) / 6) * 6); },
    /** Världspunkt för rad row i kolumn col (vänsterkant i bild = +x). */
    anchor(col, row) { return [bx + 2.45 - col * 2.6, by + 1.9 - 0.62 - row * 0.27, bz - 0.12]; },
    ringPoint(f) { const p = pts[Math.floor(clamp(f) * 48)]; return V(bx + p.x, by + p.y, bz - 0.15); },
  };
}

function makeCalendar(parent) {
  const [cx, cy, cz] = CAL_AT;
  const g = group(parent, cx, cy, cz);
  put(g, box(9.8, 4.9, 0.3), 0x5a3a22, 0, 0, 0);
  put(g, box(10.2, 0.3, 0.5), 0xd23a3a, 0, 2.55, 0);
  put(g, starShape(0.55, 0.23, 0.15), MB(0xffe680), 0, 3.25, 0);
  for (const x of [-4.4, 4.4]) put(g, box(0.4, 1.4, 0.4), 0x3a2414, x, -3.05, 0);
  const off = new THREE.Color(0x6a2a2a), on = new THREE.Color(0xc8862a);
  const doors = [];
  for (let i = 0; i < 12; i++) {
    const x = ((i % 6) - 2.5) * 1.55, y = i < 6 ? 1.12 : -1.12;
    put(g, box(1.3, 1.9, 0.1), MB(0xffe9a0), x, y, 0.13); // skenet bakom luckan
    const hinge = group(g, x - 0.65, y, 0.2);
    const mat = new THREE.MeshLambertMaterial({ color: off.clone(), emissive: 0x000000, flatShading: true });
    put(hinge, box(1.3, 1.9, 0.1), mat, 0.65, 0, 0);
    put(hinge, sph(0.07, 5, 4), GOLD, 1.15, 0, 0.08);
    doors.push({ hinge, mat, pos: [cx + x, cy + y, cz + 0.3] });
  }
  return {
    g, doors,
    set(i, lit, open = 0) {
      const d = doors[i];
      d.mat.color.lerpColors(off, on, lit);
      d.mat.emissive.setRGB(0.55 * lit, 0.3 * lit, 0.05 * lit);
      d.hinge.rotation.y = -open * 1.9;
    },
  };
}

/** Alla behållare som fyra instansierade nät. Lägena är rena funktioner av (fly, sort, rise). */
function makeContainers(scene, data) {
  const P = data.length;
  const N = data.reduce((s, d) => s + d.antal, 0);
  const order = data.map((_, i) => i).sort((a, b) => data[b].antal - data[a].antal || a - b);
  const rank = new Int32Array(P);
  order.forEach((p, r) => { rank[p] = r; });
  const top = order.slice(0, 3);
  const bottom = data.map((_, i) => i).sort((a, b) => data[a].antal - data[b].antal || a - b).slice(0, 3);
  const isTop = new Uint8Array(P);
  top.forEach((p) => { isTop[p] = 1; });
  const DEPTH = 10;
  const COLS = Math.ceil(P / DEPTH);
  const pitch = 44.1 / Math.max(1, COLS - 1);
  const slotA = (p) => [-22.05 + (p % COLS) * pitch, 3.5 + Math.floor(p / COLS)];
  const slotB = (p) => {
    const r = rank[p];
    const bi = bottom.indexOf(p);
    if (bi >= 0) return [25.6, 5.3 + bi * 1.35]; // de tre tunnaste står för sig i en vrå
    return [-22.05 + Math.floor(r / DEPTH) * pitch, 3.5 + (r % DEPTH)];
  };
  const pile = new Int32Array(N), level = new Int32Array(N), shape = new Uint8Array(N), slot = new Int32Array(N);
  const chaos = new Float32Array(N * 6), del = new Float32Array(N);
  const r = rng(2026);
  const counts = [0, 0, 0, 0];
  let k = 0;
  data.forEach((d, p) => {
    for (let l = 0; l < d.antal; l++, k++) {
      pile[k] = p; level[k] = l;
      shape[k] = Math.floor(r() * 4);
      slot[k] = counts[shape[k]]++;
      const stacked = r();
      chaos[k * 6] = -24 + r() * 48;
      chaos[k * 6 + 1] = 0.27 + (stacked > 0.8 ? 0.5 : 0) + (stacked > 0.95 ? 0.5 : 0);
      chaos[k * 6 + 2] = 2.6 + r() * 11;
      chaos[k * 6 + 3] = r() * TAU;
      chaos[k * 6 + 4] = r() > 0.8 ? (r() - 0.5) * 1.6 : 0;
      chaos[k * 6 + 5] = r();
      del[k] = 0.76 * (0.55 * r() + 0.45 * ((p % COLS) / COLS));
    }
  });
  // Fyra former: låda (trä), tank, kartong, tunna.
  const geos = [box(0.5, 0.5, 0.5), cyl(0.23, 0.23, 0.5, 8), box(0.56, 0.4, 0.42), cyl(0.28, 0.19, 0.5, 7)];
  const base = [[0xc08a42, 0xa87434], [0x86b8dc, 0x6a9cc4], [0xdc5454, 0x52b468], [0xecca48, 0xd8b23a]];
  const col = new THREE.Color();
  const meshes = geos.map((g, s) => {
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), counts[s]);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });
  for (let i = 0; i < N; i++) meshes[shape[i]].setColorAt(slot[i], col.setHex(base[shape[i]][chaos[i * 6 + 5] > 0.5 ? 0 : 1]));
  const pos = new Float32Array(N * 3);
  const landed = new Int32Array(P);
  const dummy = new THREE.Object3D();
  let lastKey = '';
  const api = {
    N, P, data, order, rank, top, bottom, pos, landed, pile, level, slotB,
    /**
     * fly  0..1  från kaos till högar i dataordning
     * sort 0..1  högarna flyttar till sorterad ordning
     * rise 0..1  de tre högsta högarna lyfts upp
     */
    set(fly = 0, sort = 0, rise = 0, visible = true) {
      meshes.forEach((m) => { m.visible = visible; });
      const key = fly.toFixed(4) + sort.toFixed(4) + rise.toFixed(4);
      if (!visible || key === lastKey) return;
      lastKey = key;
      landed.fill(0);
      for (let i = 0; i < N; i++) {
        const p = pile[i];
        const a = smooth(sat(fly, del[i], del[i] + 0.22));
        const A = slotA(p);
        let sx = A[0], sz = A[1], hop = 0;
        if (sort > 0) {
          const B = slotB(p);
          const d0 = hash(p) * 0.5;
          const g = smooth(sat(sort, d0, d0 + 0.5));
          sx = lerp(A[0], B[0], g); sz = lerp(A[1], B[1], g);
          hop = Math.sin(PI * g) * (1.2 + hash(p + 9) * 2.5);
        }
        const sy = 0.27 + level[i] * 0.52 + hop + (isTop[p] ? rise * 3.2 : 0);
        const c = i * 6;
        const x = lerp(chaos[c], sx, a), z = lerp(chaos[c + 2], sz, a);
        const y = lerp(chaos[c + 1], sy, a) + Math.sin(PI * a) * (2 + chaos[c + 5] * 4.5);
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
        if (a >= 1) landed[p]++;
        dummy.position.set(x, y, z);
        dummy.rotation.set(chaos[c + 4] * (1 - a), chaos[c + 3] * (1 - a) + a * (1 - a) * 5, 0);
        dummy.updateMatrix();
        meshes[shape[i]].setMatrixAt(slot[i], dummy.matrix);
      }
      meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    },
    /** Toppen av hög p i sorterat läge (för etiketter). */
    pileTop(p, extra = 0) { const B = slotB(p); return [B[0], 0.3 + data[p].antal * 0.52 + extra, B[1]]; },
  };
  return api;
}

function buildHall(data) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.011);
  const amb = new THREE.AmbientLight(0x6878a8, 1.5);
  const key = new THREE.DirectionalLight(0xffe8c8, 1.3);
  key.position.set(4, 10, 12);
  scene.add(amb, key);
  const lanterns = [];
  for (const [x, y, z] of [[-22, 7.5, 2], [-11, 7.5, 2], [0, 7.5, 2], [11, 7.5, 2], [22, 7.5, 2], [-27, 6.5, 0], [27, 7, 0], [-26, 6.5, 11]]) {
    put(scene, cyl(0.03, 0.03, 6, 4), 0x30343c, x, y + 3.3, z);
    put(scene, sph(0.34, 8, 6), MB(0xffd890), x, y, z);
    put(scene, cone(0.5, 0.3, 6), 0x30343c, x, y + 0.4, z);
    const l = new THREE.PointLight(0xffb860, 0, 0, 1.5);
    l.position.set(x, y - 0.3, z);
    scene.add(l);
    lanterns.push({ l, bulb: scene.children[scene.children.length - 3] });
  }
  put(scene, box(80, 0.2, 40), 0x100d0a, 0, -0.1, 3);
  put(scene, box(80, 14, 0.4), 0x141824, 0, 7, -12);
  put(scene, box(0.4, 14, 40), 0x141824, -36, 7, 3);
  put(scene, box(0.4, 14, 40), 0x141824, 36, 7, 3);
  for (let x = -30; x <= 30; x += 10) {
    put(scene, box(0.5, 14, 0.5), 0x241c16, x, 7, -11.6);
    put(scene, box(0.4, 0.5, 30), 0x241c16, x, 12.5, 3);
  }
  const train = makeTrain(scene);
  const machine = makeMachine(scene);
  const board = makeBlackboard(scene);
  const calendar = makeCalendar(scene);
  const cont = makeContainers(scene, data);
  const dust = makeDust(scene, 260, [-30, 0.5, -6], [30, 8, 16]);
  // Spindelväv: i förgrunden vid dörren och allt tätare längst in bland de tunna högarna.
  makeCobweb(scene, 3.2, -8.6, 4.6, 12.2, 0.2, 0);
  makeCobweb(scene, 2.4, 0.8, 4.3, 12.6, PI - 0.3, 0);
  for (const [s, x, y, z, ry] of [[3, 14, 5, 1.2, 0.3], [2.6, 19, 4.6, 3.4, PI - 0.5], [3.4, 23, 5.2, 0.6, 0.1], [2.8, 27.5, 4.4, 3.6, PI + 0.4],
    [2.2, 24.2, 3.2, 4.6, 0.5], [2.6, 27.4, 3.6, 8.9, PI - 0.2], [2, 24.3, 2.8, 9.3, 0.3]]) makeCobweb(scene, s, x, y, z, ry, 0);
  for (const x of [24, 27.6]) put(scene, box(0.3, 6, 0.3), 0x4a3a2a, x, 3, 9.6);
  put(scene, box(4, 0.3, 0.3), 0x4a3a2a, 25.8, 4.6, 9.6);
  // Klappstapel som bärarna hämtar från.
  const gc = [0xe04a4a, 0x4ab0e0, 0xf0d040, 0x60c070];
  for (let i = 0; i < 9; i++) put(scene, box(0.6, 0.5, 0.6), gc[i % 4], 3 + (i % 3) * 0.7, 0.25 + Math.floor(i / 3) * 0.5, 0.6 + (i % 2) * 0.2, { r: [0, i, 0] });
  // Stege mot ångpannan.
  const lad = group(scene, tw(7.5, 0, 0).x, 0, -1.2);
  lad.rotation.x = -0.36;
  for (const sx of [-0.3, 0.3]) put(lad, box(0.07, 3.6, 0.07), 0x9a6b3a, sx, 1.8, 0);
  for (let i = 1; i < 9; i++) put(lad, box(0.6, 0.06, 0.06), 0x9a6b3a, 0, i * 0.4, 0);

  const tunics = [0x3a78c8, 0x8a4ac0, 0xd08a2a, 0x2fa2a2, 0xc84a8a, 0x6aa82a];
  const workers = tunics.map((t) => makeElf({ tunic: t }));
  const runners = [0xd08a2a, 0x3a78c8, 0xc84a8a].map((t) => makeElf({ tunic: t }));
  const elf = makeElf({ scarf: 0xffd84a });
  [...workers, ...runners, elf].forEach((e) => scene.add(e.root));
  const gifts = [0, 1].map((i) => put(scene, box(0.42, 0.36, 0.42), gc[i]));
  const broom = group(scene);
  put(broom, cyl(0.025, 0.025, 1.3, 4), 0x9a6b3a, 0, 0, 0);
  put(broom, box(0.34, 0.2, 0.1), 0xe0c060, 0, -0.72, 0);
  const rag = put(scene, box(0.16, 0.16, 0.06), 0xf4f4f4);
  // Ficklampa: strålkastare plus en synlig ljuskägla.
  const flash = new THREE.SpotLight(0xfff0c0, 0, 30, 0.4, 0.6, 1.2);
  scene.add(flash, flash.target);
  const beamGeo = new THREE.ConeGeometry(1, 1, 12, 1, true);
  beamGeo.translate(0, -0.5, 0);
  beamGeo.rotateX(-PI / 2); // spetsen i origo, öppningen mot +z
  const beam = put(scene, beamGeo, new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  const torch = put(scene, cyl(0.05, 0.035, 0.22, 6), 0xd0d0d8);
  const star = makeStar(scene);
  // Tre "kort" som matas in i räknemaskinen.
  const cards = [0, 1, 2].map(() => put(scene, box(0.7, 0.45, 0.06), MB(0xfff0c8)));
  // Guldpelare som lyfter fram de tre högsta högarna.
  const pillars = [0, 1, 2].map(() => put(scene, box(1.1, 1, 1.1), new THREE.MeshBasicMaterial({ color: 0xffc830, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })));
  const BASE = { amb: 1.5, key: 1.3, lantern: 95 };

  const hall = {
    scene, train, machine, board, calendar, cont, workers, runners, elf, star, cards, flash, beam, torch, dust,
    /** Lys upp de tre högsta högarna (amount 0..1). Läser högarnas aktuella läge. */
    spotlightTop(amount) {
      cont.top.forEach((p, j) => {
        const k0 = cont.pile.indexOf(p);
        const top = cont.pos[k0 * 3 + 1] + data[p].antal * 0.52;
        pillars[j].visible = amount > 0.01;
        pillars[j].position.set(cont.pos[k0 * 3], top / 2, cont.pos[k0 * 3 + 2]);
        pillars[j].scale.set(1, top + 0.6, 1);
        pillars[j].material.opacity = 0.55 * amount;
      });
    },
    /** Ljusnivå: exposure skalar allt; lantern(i) ger varje lyktas nivå 0..1. */
    light(exposure = 1, lantern = () => 1) {
      amb.intensity = BASE.amb * exposure;
      key.intensity = BASE.key * exposure;
      lanterns.forEach((o, i) => { o.l.intensity = BASE.lantern * exposure * lantern(i); });
      dust.mat.color.setScalar(0.25 + 0.6 * Math.min(1, exposure));
    },
    reset() {
      hall.light(1);
      [...workers, ...runners, elf].forEach((e) => { e.reset(); e.root.visible = false; });
      cont.set(0, 0, 0, true);
      star.hide();
      pillars.forEach((m) => { m.visible = false; });
      cards.forEach((c) => { c.visible = false; });
      flash.intensity = 0; beam.visible = false; torch.visible = false;
      board.setRing(0);
      for (let i = 0; i < 12; i++) calendar.set(i, 0, 0);
      machine.g.position.set(MACHINE_AT[0], MACHINE_AT[1], MACHINE_AT[2]);
      machine.windows.forEach((w) => w.material.emissive.setHex(0));
      gifts.forEach((g) => { g.visible = false; });
      broom.visible = false; rag.visible = false;
    },
    /** Nissarna som putsar och lastar tåget. */
    work(T) {
      broom.visible = true; rag.visible = true;
      workers.forEach((e) => { e.root.visible = true; });
      // 0: putsar ett lokhjul.
      const wc = tw(6.2, 0.78, 1.1);
      const e0 = workers[0].place(wc.x - 0.25, 0, wc.z + 0.42, PI);
      e0.body.rotation.x = 0.12;
      e0.reach('R', V(wc.x + Math.cos(T * 5) * 0.34, wc.y + Math.sin(T * 5) * 0.3, wc.z + 0.02));
      rag.position.set(wc.x + Math.cos(T * 5) * 0.34, wc.y + Math.sin(T * 5) * 0.3, wc.z + 0.05);
      // 1: sopar på taket till första vagnen.
      const e1 = workers[1].place(tw(-8.2, 0, 0).x + Math.sin(T * 0.7) * 1.6, 3.04 * TRAIN.s, TRAIN.z, PI / 2 + Math.sin(T * 0.7) * 0.6);
      e1.walk(T * 4, 0.35);
      e1.J.shL.rotation.z = 0.5 + Math.sin(T * 4) * 0.4; e1.J.shR.rotation.z = -0.5 - Math.sin(T * 4 + 1) * 0.4;
      // 2, 3: bär klappar mellan stapeln och den öppna vagnen.
      const from = V(3.6, 0, 1.9), to = tw(-3.6, 0, 1.0).add(V(0, 0, 0.75));
      [2, 3].forEach((wi, j) => {
        const e = workers[wi];
        const c = fract(T * 0.11 + j * 0.5);
        const out = c < 0.5;
        const f = out ? c * 2 : (1 - c) * 2;
        const p = from.clone().lerp(to, smooth(f));
        p.z += Math.sin(f * PI) * (j ? 1.4 : 0.5);
        const dir = out ? 1 : -1;
        e.place(p.x, 0, p.z, Math.atan2((to.x - from.x) * dir, (to.z - from.z) * dir + Math.cos(f * PI) * (j ? 1.4 : 0.5) * dir));
        e.walk(T * 9 + j, 0.9);
        gifts[j].visible = out;
        if (out) e.carry(gifts[j]);
      });
      // 4: på stegen, putsar ångpannan.
      const bx = tw(7.5, 0, 0).x;
      const e4 = workers[4].place(bx, 1.75, -1.72, PI);
      e4.body.rotation.x = 0.2;
      e4.reach('L', V(bx - 0.3 + Math.cos(T * 4.2) * 0.3, 2.85 + Math.sin(T * 4.2) * 0.22, -2.3));
      e4.reach('R', V(bx + 0.28, 2.3, -2.05));
      // 5: sopar golvet vid sista vagnen.
      const sx = -9 + Math.sin(T * 0.5) * 2.5;
      const e5 = workers[5].place(sx, 0, -0.9, Math.cos(T * 0.5) > 0 ? PI / 2 : -PI / 2);
      e5.walk(T * 5, 0.5);
      const hd = e5.root.rotation.y;
      broom.position.set(sx + Math.sin(hd) * (0.45 + Math.sin(T * 5) * 0.12), 0.82, -0.9 + Math.cos(hd) * 0.45);
      broom.rotation.set(0, hd, 0);
      broom.rotateX(0.35 + Math.sin(T * 5) * 0.15);
      e5.reach('L', V(broom.position.x, 1.0, broom.position.z));
      e5.reach('R', V(broom.position.x, 0.72, broom.position.z));
    },
    update(T) { dust.update(T); },
  };
  return hall;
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

// ──────────────────────────────── 7. Tidslinjen ────────────────────────────────
//
// Varje tagning: { id, title, dur, set, fn(u, t, F) } där u = 0..1 genom tagningen
// och t = lokala sekunder. start/end räknas ut från dur i ordning. Allt är rena
// funktioner av tiden, så det går att hoppa var som helst i filmen.
//   F.T        global filmtid (driver snö, vind, arbetande nissar)
//   F.cam()    ställ kameran
//   F.ov       textöverlägget
//   F.fade     0 = svart, 1 = full bild

const tally = (n) => {
  let s = '';
  for (let i = 1; i <= n; i++) s += i % 5 === 0 ? '/ ' : '|';
  return s;
};

function makeShots(sets, info) {
  const { air, shelf, cx, hall } = sets;
  const { cont, board, machine, calendar } = hall;
  const data = cont.data;
  const CHALK = '#f2f2e6', GOLDC = '#ffe066', BOARD_BG = '#14261d';

  // Griffeltavlans urval: de tre vinnarna plus de första raderna i datat, i dataordning.
  const BR = 11;
  const rowsSel = [...new Set([...cont.top, ...data.map((_, i) => i).slice(0, BR * 2)])].slice(0, BR * 2).sort((a, b) => a - b);
  const sortedSel = [...rowsSel].sort((a, b) => data[b].antal - data[a].antal || a - b);
  const slotOf = (i) => board.anchor(Math.floor(i / BR), i % BR);

  /** Rita tavlans rader. sortF 0..1 blandar från dataordning till sorterad ordning. */
  function drawBoard(F, counts, sortF, gold = 0) {
    const ov = F.ov;
    for (let c = 0; c < 2; c++) {
      const h = board.anchor(c, -1.25);
      ov.put3(h, 'ID  ANTAL', '#9fb8a8', { k: 2, bg: BOARD_BG });
    }
    rowsSel.forEach((p, i) => {
      const j = sortedSel.indexOf(p);
      const d0 = (i / rowsSel.length) * 0.45;
      const f = ease(sortF, d0, d0 + 0.55);
      const a = slotOf(i), b = slotOf(j);
      const pos = mix3(a, b, f);
      pos[2] -= Math.sin(f * PI) * 0.6; // raden lyfter lite från tavlan när den flyttas
      const n = counts ? counts[p] : data[p].antal;
      const isGold = gold > 0 && j < 3;
      ov.put3(pos, data[p].id + ' ' + tally(n).padEnd(9), isGold ? GOLDC : CHALK, { k: 2, bg: BOARD_BG });
    });
    const more = data.length - rowsSel.length;
    if (more > 0) ov.put3(board.anchor(1, BR + 0.1), `… ${more} till`, '#9fb8a8', { k: 2, bg: BOARD_BG });
  }
  const boardCam = (F, push = 0) => F.cam([BOARD_AT[0] + 0.3, 2.9, 9.2 + push], [BOARD_AT[0], 2.9, BOARD_AT[2]], 40);
  function boardElf(target, T) {
    const e = hall.elf;
    e.root.visible = true;
    e.place(BOARD_AT[0] - 2.25, 0, BOARD_AT[2] - 0.75, 0.35);
    e.root.position.y = 0.95; // står på en låda
    e.reach('L', target);
    e.head.rotation.y = 0.3;
  }
  const wideCam = (F, u, a = [0, 20, 31], b = [0, 17, 28], la = [0, 0.5, 5.5], fov = 50) => F.cam(mix3(a, b, smooth(u)), la, fov);

  /** Etiketter på de tre utvalda högarna. */
  function labelPiles(F, piles, color, extra = 0, k = 2) {
    // Högarna står tätt i bild: stapla etiketterna ovanför varandra i stället för att låta dem krocka.
    const q = piles.map((p) => { const top = cont.pileTop(p, extra); return F.ov.project([top[0], top[1] + 0.5, top[2]]); });
    if (q.some((v) => !v)) return;
    const col = q.reduce((a, v) => a + v.col, 0) / q.length;
    const row = Math.min(...q.map((v) => v.row)) - 1;
    piles.forEach((p, j) => {
      F.ov.put(col, row - (piles.length - 1 - j) * (k + 1), `${data[p].id} ×${data[p].antal}`, color, { k, align: 'center', clamp: true });
    });
  }

  /** Räknemaskinen. ids/produkt för den här körningen; prev = vad räkneverket visade innan. */
  function machineShot(F, u, ids, product, prev, quiet) {
    const T = F.T;
    hall.light(quiet ? 0.32 : 0.9, (i) => (i === 5 ? 1.5 : quiet ? 0 : 0.6));
    cont.set(1, 1, 0);
    if (!quiet) hall.work(T);
    const [mx, my, mz] = MACHINE_AT;
    const turning = u > 0.26 && u < 0.8;
    const shake = turning ? (quiet ? 0.012 : 0.03) : 0;
    machine.g.position.set(mx + wob(T * 40, 1) * shake, my + Math.abs(wob(T * 33, 2)) * shake, mz);
    const ang = TAU * (quiet ? 4 : 6) * ease(u, 0.26, 0.8);
    machine.crank.rotation.x = ang;
    machine.gears.forEach((g, i) => { g.rotation.x = (i ? -1.4 : 1) * ang; });
    // Nissen vid veven.
    const e = hall.elf;
    e.root.visible = true;
    e.place(mx + 3.75, 0, mz + 0.15, -PI / 2);
    e.body.rotation.x = 0.18 + Math.sin(ang) * 0.06;
    const hp = machine.handle.getWorldPosition(V());
    e.reach('L', V(hp.x + 0.1, hp.y, hp.z + 0.05));
    e.reach('R', V(hp.x + 0.1, hp.y, hp.z - 0.05));
    e.tip.rotation.x = -0.35 + Math.sin(ang) * 0.2;
    // Kamera: rakt framifrån, tiltar upp mot luren på slutet.
    const tilt = ease(u, 0.84, 1);
    F.cam([mx + 0.9 + (quiet ? 0 : wob(T * 30, 5) * shake), 2.9 + tilt * 1.2, mz + 8.6 - ease(u, 0, 0.3) * 0.8], [mx + 0.45, 2.55 + tilt * 3.2, mz], 40);
    // De tre id-korten matas in i tratten.
    const hop = [mx - 1.7, 4.9, mz - 0.5];
    ids.forEach((id, j) => {
      const a = sat(u, 0.02 + j * 0.075, 0.13 + j * 0.075);
      const c = hall.cards[j];
      const from = [mx - 6.5, 1.6 + j * 0.5, mz + 3.5];
      const p = mix3(from, hop, smooth(a));
      p[1] += Math.sin(a * PI) * 2.2;
      c.visible = a > 0 && a < 1;
      c.position.set(p[0], p[1], p[2]);
      c.rotation.set(0, 0, a * TAU);
      if (c.visible) F.ov.put3(p, id, GOLDC, { align: 'center', bg: '#3a2a08' });
      const fed = a >= 1;
      const glow = fed ? 0.25 + 0.5 * (1 - sat(u, 0.13 + j * 0.075, 0.25 + j * 0.075)) : 0;
      machine.windows[j].material.emissive.setRGB(glow, glow * 0.7, glow * 0.2);
      const wp = machine.windows[j].getWorldPosition(V());
      F.ov.big3([wp.x, wp.y, wp.z + 0.1], fed ? id : '   ', fed ? GOLDC : '#3a4050', { bg: '#0c0f16' });
      if (j < 2) F.ov.put3([wp.x + 0.81, wp.y, wp.z + 0.1], '×', '#d0a040', { align: 'center', k: 1, bg: '#4a5666' });
    });
    // Räkneverket rullar fram produkten, hjul för hjul från höger.
    const W = 9;
    const fin = product.toString().padStart(W, '0').slice(-W);
    const old = prev.toString().padStart(W, '0').slice(-W);
    let shown = '';
    for (let i = 0; i < W; i++) {
      const settle = 0.42 + (W - 1 - i) * 0.042;
      let ch;
      if (u < 0.28) ch = old[i];
      else if (u >= settle) ch = fin[i];
      else ch = String((+fin[i] + Math.ceil((settle - u) * 60)) % 10);
      shown += ch;
      machine.drums[i].rotation.x = u < 0.28 || u >= settle ? 0 : (settle - u) * 40;
    }
    const done = u >= 0.42 + (W - 1) * 0.042;
    const pulse = done ? 0.5 + 0.5 * Math.sin(F.T * 10) * (1 - sat(u, 0.8, 0.9)) : 0;
    F.ov.big3([mx, 1.75, mz + 1.4], shown, done ? (pulse > 0.6 ? '#ffffff' : GOLDC) : '#e8e0c8', { bg: '#1c1a14' });
    // Stjärnan skjuts ut ur luren.
    if (u > 0.86) {
      const a = sat(u, 0.86, 1);
      hall.star.set([mx + 1.75, 5.0 + a * a * 5.5, mz - 0.5], F.T * 7, F.camera, a, 0.6 + 1.6 * a, F.T);
    }
  }

  /** Stjärnan stiger mot taket inne i hallen. */
  function starRise(F, u, quiet) {
    hall.light(quiet ? 0.32 : 0.9, (i) => (i === 5 ? 1.5 : quiet ? 0 : 0.6));
    cont.set(1, 1, 0);
    if (!quiet) hall.work(F.T);
    const [mx, , mz] = MACHINE_AT;
    const e = hall.elf;
    e.root.visible = true;
    e.place(mx + 3.75, 0, mz + 0.15, -PI / 2 + 0.9 * ease(u, 0, 0.3));
    e.head.rotation.x = -0.6 * ease(u, 0, 0.3);
    e.J.shL.rotation.z = 2.6 * ease(u, 0.1, 0.4); // vinkar av stjärnan
    e.J.shL.rotation.x = Math.sin(F.T * 9) * 0.3;
    const y = 10.5 + u * 9;
    const sp = [mx + 1.75 + Math.sin(u * 4) * 0.8, y, mz - 0.5];
    hall.star.set(sp, F.T * 7, F.camera, 1, 2.2, F.T);
    F.cam([mx + 0.9, 4.1 + u * 3.5, mz + 7.8 + u * 2], [sp[0] * 0.8 + (mx + 0.45) * 0.2, y - 1.5, mz], 44);
    F.fade = 1 - ease(u, 0.8, 1);
  }

  /** Stjärnans båge från den rostiga byggnaden till granen; landar på plats n (1-baserad). */
  function starFlight(F, u, n) {
    cx.elf.root.visible = false;
    const target = arr(cx.tree.slotWorld(n - 1));
    const from = [0, 10.5, -23];
    const f = ease(u, 0, 0.92);
    const sp = mix3(from, target, f);
    sp[1] += Math.sin(f * PI) * 9;
    const landed = u >= 0.92;
    cx.tree.set(landed ? n : n - 1, landed ? 1 - sat(u, 0.92, 1) : 0);
    if (!landed) cx.star.set(sp, F.T * 7, F.camera, 1 - 0.6 * ease(u, 0.7, 0.92), lerp(1.8, 0.5, ease(u, 0.6, 0.92)), F.T);
    const w = ease(u, 0.3, 0.85);
    const chase = add3(sp, [-5 + u * 3, 1.5, 9]);
    const fin = [TREE_AT[0] + 1.2, 7.0, TREE_AT[2] + 13.5];
    const look = mix3(sp, [TREE_AT[0], TREE_AT[1] + 4.4, TREE_AT[2]], w);
    F.cam(mix3(chase, fin, w), look, 42);
    F.fade = ease(u, 0, 0.1);
    treeLabels(F, landed ? n : n - 1);
  }
  /** Tecken ovanpå granens platser: svaga ringar för tomma, guldstjärnor för tända. */
  function treeLabels(F, n) {
    for (let i = 0; i < 24; i++) {
      const p = arr(cx.tree.slotWorld(i));
      if (i < n) F.ov.put3(p, '*', '#fff6b0', { k: 2, align: 'center', bg: '#7a5a08' });
      else F.ov.put3(p, i === 23 ? '*' : 'o', '#4d7a66', { k: 2, align: 'center', bg: 'transparent' });
    }
  }
  function treeHold(F, u, n, a, b) {
    cx.elf.root.visible = false;
    cx.tree.set(n, 0.25 + 0.25 * Math.sin(F.T * 3));
    F.cam(mix3(a, b, smooth(u)), [TREE_AT[0], TREE_AT[1] + 4.4, TREE_AT[2]], 42);
    treeLabels(F, n);
  }

  const shots = [
    // ── Inledning ──────────────────────────────────────────────────────────────
    {
      id: 'flygfalt', title: 'Flygfältet', dur: 7, set: air,
      fn(u, t, F) {
        air.socks.forEach((s, i) => s.update(F.T, i * 5));
        const p = kf(u, [[0, [13, 6, 19]], [1, [6, 3.6, 11.5]]]);
        F.cam(p, kf(u, [[0, [0, 2.2, 0]], [1, [-1.2, 2.6, 0.5]]]), 44);
        F.shake(0.05);
        air.snow.update(F.T, F.camera, [-13, -3, 3]);
        F.fade = ease(u, 0, 0.12);
      },
    },
    {
      id: 'hylla', title: 'Reservdelshyllan', dur: 5.5, set: shelf,
      fn(u, t, F) {
        const sway = Math.sin(F.T * 1.8) * 0.12;
        shelf.lantern.rotation.z = sway;
        shelf.lamp.position.set(Math.sin(sway) * 1.3, 3.3, 2.2);
        shelf.lamp.intensity = 55 * (0.9 + 0.1 * wob(F.T * 8, 1));
        const items = [
          { e: shelf.elves[0], obj: shelf.prop, home: [-1.3, 1.36, -0.05], dir: -1, t0: 0.0 },
          { e: shelf.elves[1], obj: shelf.gear, home: [1.7, 1.52, -0.05], dir: 1, t0: 0.22 },
        ];
        for (const it of items) {
          const e = it.e.reset();
          const grab = ease(u, it.t0, it.t0 + 0.12);
          const turn = ease(u, it.t0 + 0.14, it.t0 + 0.24);
          const go = sat(u, it.t0 + 0.2, it.t0 + 0.62);
          const x = it.home[0] + it.dir * go * 9;
          e.place(x, 0, 0.62, PI - it.dir * turn * (PI / 2));
          it.obj.rotation.set(0, 0, 0);
          if (turn <= 0) {
            it.obj.position.set(it.home[0], it.home[1], it.home[2]);
            e.reach('L', V(it.home[0] + 0.12, it.home[1], it.home[2] + 0.1), grab);
            e.reach('R', V(it.home[0] - 0.12, it.home[1], it.home[2] + 0.1), grab);
          } else {
            e.walk(go * 9 * 6, go > 0 ? 0.9 : 0);
            e.carry(it.obj, lerp(1.0, 0.78, turn), 0.36);
          }
        }
        F.cam(kf(u, [[0, [0.3, 1.5, 4.4]], [0.5, [0.2, 1.6, 4.8]], [1, [0, 2.0, 8.4]]]), kf(u, [[0, [0.2, 1.25, 0]], [0.5, [0.2, 1.3, 0]], [1, [0, 1.9, 0]]]), 40);
        F.fade = Math.min(ease(u, 0, 0.08), 1 - ease(u, 0.93, 1));
      },
    },
    {
      id: 'storm', title: 'Genom stormen', dur: 11, set: cx,
      fn(u, t, F) {
        const s = lerp(0, 30, u);
        const pp = cx.path(s);
        const e = cx.elf;
        e.root.visible = true;
        e.root.position.copy(pp.pos);
        e.root.rotation.y = pp.heading;
        e.walk(s * 5.4, 1);
        e.body.rotation.x = 0.22;
        e.tip.rotation.x = -0.75 + wob(F.T * 11, 3) * 0.4;
        // Vindbyn: luvan lyfter och hon fångar den.
        const lift = ease(u, 0.55, 0.6) * (1 - ease(u, 0.66, 0.72));
        e.hat.position.y += 0.26 * lift;
        e.hat.position.z -= 0.34 * lift;
        e.hat.rotation.x = -1.0 * lift + wob(F.T * 14, 1) * 0.12 * lift;
        e.head.rotation.x = 0.25 * ease(u, 0.62, 0.72);
        const grab = ease(u, 0.6, 0.66);
        if (grab > 0) e.reach('L', e.hat.localToWorld(V(0.15, 0.03, 0.08)), grab);
        const ep = arr(pp.pos);
        const w = ease(u, 0.2, 0.42);
        const off = kf(u, [[0.42, [4.6, 1.5, 3.8]], [0.56, [2.5, 1.25, 2.3]], [0.76, [2.3, 1.3, 2.2]], [0.96, [-2.8, 1.9, 1.0]]]);
        const lk = kf(u, [[0.76, [0, 1.05, 0]], [0.96, [4, 1.2, 0]]]);
        const wide = [-46 + u * 14, 21 - u * 6, 27];
        F.cam(mix3(wide, add3(ep, off), w), mix3([-20, 0, -6], add3(ep, lk), w), 40);
        cx.scene.fog.density = lerp(0.012, 0.05, w);
        F.shake(0.03 + 0.1 * lift);
        F.fade = ease(u, 0, 0.06);
      },
    },
    {
      id: 'port', title: 'Den rostiga porten', dur: 6, set: cx,
      fn(u, t, F) {
        const s = lerp(30, 49.4, ease(u, 0, 0.52) * 0.5 + sat(u, 0, 0.52) * 0.5);
        const pp = cx.path(s);
        const e = cx.elf;
        e.root.visible = true;
        e.root.position.copy(pp.pos);
        e.root.rotation.y = pp.heading;
        const moving = 1 - ease(u, 0.47, 0.52);
        e.walk(s * 5.4, moving);
        e.body.rotation.x = 0.22 * moving;
        e.tip.rotation.x = -0.75 + wob(F.T * 11, 3) * 0.4;
        e.head.rotation.x = 0.25 * moving - 0.3 * (1 - moving);
        e.reach('L', e.hat.localToWorld(V(0.15, 0.03, 0.08)));
        const open = kf(sat(u, 0.5, 0.82), [[0, 0], [0.16, 0.2], [0.3, 0.22], [0.52, 0.62], [0.62, 0.64], [1, 1]]);
        cx.door.rotation.y = open * 1.45;
        const push = ease(u, 0.48, 0.56) * (1 - ease(u, 0.62, 0.74));
        e.reach('R', V(pp.pos.x + 0.35, 1.05, pp.pos.z - 0.55), push);
        const h = pp.heading;
        const fwd = [Math.sin(h), 0, Math.cos(h)], right = [Math.cos(h), 0, -Math.sin(h)];
        const ep = arr(pp.pos);
        const behind = [ep[0] - fwd[0] * 2.8 - right[0] * 1.0, 1.9, ep[2] - fwd[2] * 2.8 - right[2] * 1.0];
        const ahead = [ep[0] + fwd[0] * 4, 1.2, ep[2] + fwd[2] * 4];
        const inF = ease(u, 0.72, 1);
        F.cam(mix3(behind, [0.5, 1.7, -17.6], inF), mix3(ahead, [0, 1.6, -26], inF), 40);
        cx.scene.fog.density = lerp(0.05, 0.03, ease(u, 0, 0.3));
        F.shake(0.03 * (1 - inF));
        F.fade = 1 - ease(u, 0.86, 0.99);
      },
    },
    {
      id: 'morker', title: 'Mörkret klarnar', dur: 3, set: hall,
      fn(u, t, F) {
        hall.light(lerp(0.015, 0.4, ease(u, 0.1, 1)), () => 0.5);
        hall.work(F.T);
        F.cam(mix3([13.5, 2.2, 5.5], [13, 2.4, 4.6], smooth(u)), [11.5, 2.9, -4], 46);
        cont.set(0, 0, 0, false);
        F.fade = ease(u, 0, 0.3);
      },
    },
    {
      id: 'taget', title: 'Jultåget', dur: 5, set: hall,
      fn(u, t, F) {
        // Lyktorna tänds en efter en längs tåget medan kameran lyfter och backar.
        hall.light(lerp(0.4, 1, ease(u, 0, 0.5)), (i) => 0.5 + 0.7 * ease(u, 0.05 + (i % 5) * 0.08, 0.2 + (i % 5) * 0.08));
        hall.work(F.T);
        F.cam(kf(u, [[0, [13, 2.4, 4.6]], [0.75, [9.5, 4.2, 13.5]], [1, [9, 4.4, 14.5]]]), kf(u, [[0, [11.5, 2.9, -4]], [0.75, [4.5, 2.9, -4]]]), kf(u, [[0, 46], [0.75, 50]]));
        cont.set(0, 0, 0, false);
      },
    },
    {
      id: 'kalender', title: 'Tolv luckor', dur: 4.5, set: hall,
      fn(u, t, F) {
        hall.light(0.55, (i) => (i === 6 ? 1 : 0.4));
        hall.work(F.T);
        const e = hall.elf;
        e.root.visible = true;
        e.place(CAL_AT[0] - 3.2, 0, CAL_AT[2] + 3.6, PI + 0.35);
        e.head.rotation.x = -0.5;
        const point = ease(u, 0.74, 0.86);
        e.J.shR.rotation.x = -2.2 * point; e.J.shR.rotation.z = -0.3 * point;
        F.cam(mix3([CAL_AT[0] - 0.6, 3.3, 1.2], [CAL_AT[0], 3.5, -0.4], smooth(u)), [CAL_AT[0], 3.75, CAL_AT[2]], 40);
        for (let i = 0; i < 12; i++) {
          const lit = ease(u, 0.08 + i * 0.05, 0.14 + i * 0.05);
          const open = i === 0 ? ease(u, 0.78, 0.95) : 0;
          calendar.set(i, lit, open);
          const d = calendar.doors[i];
          const on = lit > 0.5;
          if (open < 0.3) F.ov.big3(d.pos, String(i + 1), on ? GOLDC : '#6a6f86', { bg: on ? '#6a3c0a' : '#3a1616' });
          else F.ov.big3(d.pos, '1', '#7a4a00', { bg: '#ffe9a0' });
        }
      },
    },
    // ── Del 1: högljutt kaos ───────────────────────────────────────────────────
    {
      id: 'kaos', title: 'Kaoset vid tåget', dur: 7, set: hall,
      fn(u, t, F) {
        hall.light(1);
        hall.work(F.T);
        cont.set(0, 0, 0);
        hall.runners.forEach((e, i) => {
          e.root.visible = true;
          const a = F.T * (1.3 + i * 0.2) + i * 2.1;
          const cxx = -12 + i * 11 + u * 6, cz = 7 + i * 1.6;
          e.place(cxx + Math.cos(a) * 4, 0, cz + Math.sin(a * 1.3) * 2.6, Math.atan2(-Math.sin(a) * 4, Math.cos(a * 1.3) * 3.4));
          e.walk(F.T * 14 + i, 1);
          e.J.shL.rotation.set(-2.7 + wob(F.T * 9, i) * 0.4, 0, 0.4);
          e.J.shR.rotation.set(-2.7 + wob(F.T * 9, i + 4) * 0.4, 0, -0.4);
        });
        const x = lerp(-19, 15, u);
        const p = [x, 1.9 + Math.sin(u * 7) * 0.35, 13.2 - u * 3.4 + Math.sin(u * 9) * 0.8];
        F.cam(p, [x + 6.5, 0.4, p[2] - 7.5], 46);
        F.shake(0.07);
        // Id-etiketter på de behållare som är närmast kameran.
        const near = [];
        const cp = F.camera.position;
        for (let i = 0; i < cont.N; i++) {
          const dx = cont.pos[i * 3] - cp.x, dz = cont.pos[i * 3 + 2] - cp.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < 150 && cont.pos[i * 3 + 1] < 2) near.push([d2, i]);
        }
        near.sort((a, b) => a[0] - b[0]);
        let shown = 0;
        for (const [d2, i] of near) {
          if (shown >= 34) break;
          const q = F.ov.project([cont.pos[i * 3], cont.pos[i * 3 + 1] + 0.42, cont.pos[i * 3 + 2]]);
          if (!q) continue;
          const nearK = d2 < 30 ? 2 : F.ov.k;
          const col = d2 < 30 ? '#ffffff' : d2 < 80 ? '#d8dce8' : '#9aa2b8';
          if (F.ov.put(q.col, q.row, data[cont.pile[i]].id, col, { k: nearK, align: 'center', avoid: true, bg: '#161a2c' })) shown++;
        }
      },
    },
    {
      id: 'hogar', title: 'Allt sorteras i högar', dur: 4, set: hall,
      fn(u, t, F) {
        hall.light(1);
        hall.work(F.T);
        cont.set(u * 0.66, 0, 0);
        wideCam(F, u);
        F.shake(0.04);
      },
    },
    {
      id: 'streck', title: 'Streck på tavlan', dur: 3, set: hall,
      fn(u, t, F) {
        hall.light(1, (i) => (i === 7 ? 1.4 : 1));
        cont.set(0.66 + u * 0.34, 0, 0);
        boardCam(F, -u * 0.4);
        const row = Math.floor(F.T * 7) % rowsSel.length;
        const a = slotOf(row);
        boardElf(V(a[0] - 1.3 - (Math.floor(F.T * 7) % 3) * 0.2, a[1] + Math.sin(F.T * 30) * 0.06, a[2] - 0.05), F.T);
        drawBoard(F, cont.landed, 0);
      },
    },
    {
      id: 'tre-hogsta', title: 'De tre högsta', dur: 3, set: hall,
      fn(u, t, F) {
        hall.light(1);
        hall.work(F.T);
        const rise = ease(u, 0.08, 0.6);
        cont.set(1, 0, rise);
        hall.spotlightTop(rise);
        wideCam(F, u, [0, 17, 28], [0, 7.5, 37], [0, 3.2, 6], lerp(50, 56, smooth(u)));
        if (u > 0.3) {
          cont.top.forEach((p) => {
            const k0 = cont.pile.indexOf(p);
            const top = [cont.pos[k0 * 3], cont.pos[k0 * 3 + 1] + data[p].antal * 0.52 + 0.5, cont.pos[k0 * 3 + 2]];
            F.ov.put3(top, `${data[p].id} ×${data[p].antal}`, GOLDC, { k: 2, align: 'center', clamp: true });
          });
        }
      },
    },
    {
      id: 'tavlan-sorteras', title: 'Tavlan sorteras', dur: 3, set: hall,
      fn(u, t, F) {
        hall.light(1, (i) => (i === 7 ? 1.4 : 1));
        cont.set(1, 0, 1);
        boardCam(F, -0.4);
        const e = hall.elf;
        boardElf(V(BOARD_AT[0] - 1.4, 3.2 + Math.sin(u * 14) * 0.8, BOARD_AT[2] - 0.1), F.T);
        e.head.rotation.x = -0.2;
        drawBoard(F, null, ease(u, 0.1, 0.9));
      },
    },
    {
      id: 'hogarna-flyttas', title: 'Högarna flyttas', dur: 2.5, set: hall,
      fn(u, t, F) {
        hall.light(1);
        hall.work(F.T);
        cont.set(1, ease(u, 0.02, 0.92), 1 - ease(u, 0.5, 0.95));
        hall.spotlightTop(1);
        wideCam(F, u, [0, 7.5, 37], [-4, 9, 36], [-2, 2.4, 6], 56);
        if (u > 0.9) labelPiles(F, cont.top, GOLDC, 0, 2);
        F.shake(0.03);
      },
    },
    {
      id: 'ringen', title: 'De tre översta ringas in', dur: 2.5, set: hall,
      fn(u, t, F) {
        hall.light(1, (i) => (i === 7 ? 1.4 : 1));
        cont.set(1, 1, 0);
        boardCam(F, -0.4 - u * 0.3);
        const f = ease(u, 0.1, 0.72);
        board.setRing(f);
        boardElf(board.ringPoint(f), F.T);
        drawBoard(F, null, 1, f >= 1 ? 1 : 0);
      },
    },
    {
      id: 'maskinen', title: 'Räknemaskinen', dur: 8, set: hall,
      fn(u, t, F) { machineShot(F, u, info.topIds, info.product1, 0n, false); },
    },
    {
      id: 'stjarnan-stiger', title: 'Stjärnan stiger', dur: 2.5, set: hall,
      fn(u, t, F) { starRise(F, u, false); },
    },
    {
      id: 'till-granen', title: 'Till granen', dur: 4.5, set: cx,
      fn(u, t, F) { starFlight(F, u, 1); },
    },
    {
      id: 'forsta-kulan', title: 'Första stjärnan på plats', dur: 2.5, set: cx,
      fn(u, t, F) {
        treeHold(F, u, 1, [TREE_AT[0] + 1.2, 7.0, TREE_AT[2] + 13.5], [TREE_AT[0] + 0.4, 6.9, TREE_AT[2] + 12.5]);
        F.fade = 1 - ease(u, 0.85, 1);
      },
    },
    // ── Del 2: stilla ──────────────────────────────────────────────────────────
    {
      id: 'ficklampan', title: 'Längst in med ficklampa', dur: 14, set: hall,
      fn(u, t, F) {
        hall.light(0.16, () => 0);
        cont.set(1, 1, 0);
        const e = hall.elf;
        e.root.visible = true;
        // Gången längs tåget, sedan in i vrån med de tunnaste högarna.
        const d = kf(u, [[0, 0], [0.74, 43], [0.84, 47.2]]);
        const along = Math.min(d, 43), into = Math.max(0, d - 43);
        const turn = ease(d, 41.5, 44.5);
        const pos = [-20 + along + 0.9 * turn, 0, 1.2 + into * 0.72 + turn * 0.5];
        const heading = PI / 2 - turn * 1.15;
        const moving = 1 - ease(u, 0.82, 0.86);
        e.place(pos[0], 0, pos[2], heading);
        e.walk(d * 5.2, 0.8 * moving);
        e.body.rotation.x = 0.06;
        // Ficklampan i höger hand; strålen sveper lite och landar till sist på de tre högarna.
        const fwd = [Math.sin(heading), 0, Math.cos(heading)];
        const sweep = wob(F.T * 1.1, 2) * 1.6 * moving;
        const nook = cont.pileTop(cont.bottom[1]);
        const found = ease(u, 0.8, 0.9);
        const aim = mix3([pos[0] + fwd[0] * 6 + 1.5, 0.5, pos[2] + fwd[2] * 6 + 3.2 + sweep], [nook[0], 0.5 + Math.sin(F.T * 1.3) * 0.15, nook[2] + Math.sin(F.T * 0.9) * 0.9], found);
        const hand = V(pos[0] + fwd[0] * 0.42 - fwd[2] * -0.2, 0.98, pos[2] + fwd[2] * 0.42 - fwd[0] * 0.2);
        e.reach('R', hand);
        hall.torch.visible = true;
        hall.torch.position.copy(hand);
        hall.torch.lookAt(aim[0], aim[1], aim[2]);
        hall.torch.rotateX(PI / 2);
        hall.flash.position.copy(hand);
        hall.flash.target.position.set(aim[0], aim[1], aim[2]);
        hall.flash.target.updateMatrixWorld();
        hall.flash.intensity = 60;
        hall.beam.visible = true;
        hall.beam.position.copy(hand);
        hall.beam.lookAt(aim[0], aim[1], aim[2]);
        const len = Math.hypot(aim[0] - hand.x, aim[1] - hand.y, aim[2] - hand.z);
        hall.beam.scale.set(len * 0.34, len * 0.34, len);
        e.head.rotation.y = -0.4 * found + wob(F.T * 0.8, 4) * 0.3 * moving;
        const follow = add3(pos, [-4.6, 2.5, 1.5]);
        const endCam = [20.6, 2.7, 3.0];
        const w = ease(u, 0.72, 0.86);
        F.cam(mix3(follow, endCam, w), mix3(add3(pos, [3.2, 0.8, 1.6]), [25.3, 0.9, 6.6], w), lerp(44, 40, w));
        F.fade = Math.min(ease(u, 0, 0.06), 1 - ease(u, 0.96, 1));
        if (u > 0.88) labelPiles(F, cont.bottom, '#fff2c0', 0.1, 2);
      },
    },
    {
      id: 'maskinen-igen', title: 'Räknemaskinen igen', dur: 7.5, set: hall,
      fn(u, t, F) { machineShot(F, u, info.bottomIds, info.product2, info.product1, true); F.fade = ease(u, 0, 0.06); },
    },
    {
      id: 'stjarna-tva', title: 'Stjärna två', dur: 2, set: hall,
      fn(u, t, F) { starRise(F, u, true); },
    },
    {
      id: 'till-granen-igen', title: 'Till granen igen', dur: 4.5, set: cx,
      fn(u, t, F) { starFlight(F, u, 2); },
    },
    {
      id: 'granen', title: 'Två stjärnor i stormen', dur: 6.5, set: cx,
      fn(u, t, F) { treeHold(F, u, 2, [TREE_AT[0] + 1.2, 7.0, TREE_AT[2] + 13.5], [TREE_AT[0] - 1.2, 7.4, TREE_AT[2] + 17.5]); },
    },
  ];
  let at = 0;
  for (const s of shots) { s.start = at; at += s.dur; s.end = at; }
  return shots;
}

// ────────────────────── 8. Uppspelning och kontroller ──────────────────────

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export async function startFilm({ dataUrl = '01.data.json' } = {}) {
  const $ = (id) => document.getElementById(id);
  const res = await fetch(dataUrl);
  if (!res.ok) throw new Error(`Kunde inte hämta ${dataUrl}: ${res.status}`);
  const data = (await res.json()).map((d) => ({ id: String(d.id), antal: Number(d.antal) }));

  const stage = new Stage($('stage'), $('wrap'));
  const { camera, renderer } = stage;
  const sets = { air: buildAirfield(), shelf: buildShelf(), cx: buildComplex(), hall: buildHall(data) };
  const cont = sets.hall.cont;
  const prod = (piles) => piles.reduce((a, p) => a * BigInt(data[p].id), 1n);
  const info = {
    topIds: cont.top.map((p) => data[p].id), bottomIds: cont.bottom.map((p) => data[p].id),
    product1: prod(cont.top), product2: prod(cont.bottom),
  };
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
