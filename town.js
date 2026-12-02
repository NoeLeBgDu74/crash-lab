// VILLE : réseau de rues en damier, quartiers (centre, pavillons, industrie, parc, campagne),
// feux tricolores, chantier à circulation alternée (feu de chantier à compte à rebours), mobilier urbain.
// Conduite à droite. Repère : +z = « nord ».
import * as THREE from 'three';

export const TOWN = { x0: -520, z0: -1560, S: 130, NX: 9, NZ: 8, road: 7, side: 3 };
const LANE = 1.75; // décalage du centre de voie par rapport à l'axe

let ctx;
const rnd = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const rr = (a, b) => a + rnd() * (b - a);

export function nodePos(i, j) { return new THREE.Vector3(TOWN.x0 + i * TOWN.S, 0, TOWN.z0 + j * TOWN.S); }
export const rightOf = d => new THREE.Vector3(-d.z, 0, d.x); // conduite à droite

// ---------- matériaux ----------
function mats() {
  const { canvasTex } = ctx;
  const M = {};
  M.asph = new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3b3d40'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { const v = 45 + Math.random() * 35; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } for (let i = 0; i < 12; i++) { g.strokeStyle = 'rgba(20,20,20,.35)'; g.lineWidth = 1; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); } }, 1) });
  M.asph.map.repeat.set(1, 1);
  M.line = new THREE.MeshStandardMaterial({ color: 0xe9e9e2, roughness: 0.7 });
  M.walk = new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#a9a59c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { const v = 140 + Math.random() * 50; g.fillStyle = `rgba(${v},${v - 4},${v - 10},.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.strokeStyle = 'rgba(80,78,72,.5)'; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } }, 1) });
  M.curb = new THREE.MeshStandardMaterial({ color: 0xc9c6bd, roughness: 0.8 });
  M.grass = new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#56703d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? 'rgba(70,95,45,.6)' : v < 0.85 ? 'rgba(100,120,60,.5)' : 'rgba(120,100,60,.4)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 3); } }, 1) });
  M.field = new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6b5a3c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(60,80,40,.55)'; g.fillRect(0, y, w, 3); } }, 1) });
  M.wall = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.95 }); // crépi crème
  M.wall2 = new THREE.MeshStandardMaterial({ color: 0xd9c7a8, roughness: 0.95 });
  M.wall3 = new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.95 });
  M.roof = new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#6a3b2a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 * 8; x < w; x += 16) { g.fillStyle = `rgba(${60 + Math.random() * 40},${30 + Math.random() * 20},${20 + Math.random() * 15},.7)`; g.fillRect(x, y, 15, 7); } }, 1) });
  M.roofGrey = new THREE.MeshStandardMaterial({ color: 0x4a4e55, roughness: 0.8 });
  M.win = new THREE.MeshStandardMaterial({ color: 0x1d2630, roughness: 0.15, metalness: 0.4 });
  M.shutter = new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.8 });
  M.door = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.8 });
  M.hedge = new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#2f4a22'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? 'rgba(60,95,40,.8)' : 'rgba(25,45,18,.8)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 0, 7); g.fill(); } }, 1) });
  M.bark = new THREE.MeshStandardMaterial({ color: 0x4a3c30, roughness: 1 });
  M.leafAut = new THREE.MeshStandardMaterial({ color: 0x8a5a2e, roughness: 1, flatShading: true });
  M.pine = new THREE.MeshStandardMaterial({ color: 0x2c4a2a, roughness: 1, flatShading: true });
  M.metal = new THREE.MeshStandardMaterial({ color: 0x6b7078, metalness: 0.7, roughness: 0.45 });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.6 });
  M.yellow = new THREE.MeshStandardMaterial({ color: 0xf2c21a, roughness: 0.6 });
  M.orange = new THREE.MeshStandardMaterial({ color: 0xf26a1b, roughness: 0.6 });
  M.white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.6 });
  M.red = new THREE.MeshStandardMaterial({ color: 0xc8201e, roughness: 0.6 });
  M.gravel = new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 1, flatShading: true });
  M.concrete = new THREE.MeshStandardMaterial({ color: 0xb7b3aa, roughness: 0.95 });
  M.apart = new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d8d2c4'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = Math.random() < 0.25 ? '#e9d79a' : '#2a323b'; g.fillRect(x * 64 + 14, y * 64 + 12, 36, 40); g.fillStyle = '#efece4'; g.fillRect(x * 64 + 12, y * 64 + 52, 40, 4); } }, 1) });
  M.shop = new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#3a3e44'; g.fillRect(0, 0, w, h); for (let x = 0; x < 4; x++) { g.fillStyle = '#8fb0c6'; g.fillRect(x * 64 + 6, 10, 52, 50); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x * 64 + 8, 12, 12, 46); } }, 1) });
  M.ware = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.3, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9aa1a6'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(60,65,70,.35)'; g.fillRect(x, 0, 2, h); } }, 1) });
  M.awn = [0xb0352e, 0x2d6a4f, 0x2b4c7e, 0xcf8f2e].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  M.chevron = new THREE.MeshStandardMaterial({ map: canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#d0141c'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(8 + i * 40, 6); g.lineTo(30 + i * 40, 32); g.lineTo(8 + i * 40, 58); g.lineTo(22 + i * 40, 58); g.lineTo(44 + i * 40, 32); g.lineTo(22 + i * 40, 6); g.fill(); } g.strokeStyle = '#d0141c'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); }, 1), roughness: 0.5 });
  M.stripe = new THREE.MeshStandardMaterial({ map: canvasTex(32, 128, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : '#d0141c'; g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16 - 10); g.lineTo(w, i * 16 + 6); g.lineTo(0, i * 16 + 16); g.fill(); } }, 1), roughness: 0.5 });
  M.barrier = new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#ef5a1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { g.fillRect(14 + i * 40, 10, 30, 44); g.fillStyle = '#888'; for (let k = 0; k < 6; k++) g.fillRect(17 + i * 40, 16 + k * 6, 24, 2); g.fillStyle = '#fff'; } }, 1), roughness: 0.6, side: THREE.DoubleSide });
  return M;
}

// ---------- géométrie utilitaire ----------
function box(sx, sy, sz, x, y, z, mat, ry = 0, collide = true, cast = true) {
  const g = new THREE.BoxGeometry(sx, sy, sz); if (ry) g.rotateY(ry); g.translate(x, y, z);
  ctx.addStatic(g, mat, cast);
  if (collide) {
    const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(new THREE.Quaternion().setFromAxisAngle(ctx.UP, ry)));
    ctx.world.createCollider(ctx.R.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setFriction(0.8), b);
  }
}
function flat(sx, sz, x, z, mat, y = 0.012, ry = 0, uv = null) {
  const g = new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2); if (ry) g.rotateY(ry);
  if (uv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * uv[0], a.getY(i) * uv[1]); }
  g.translate(x, y, z); ctx.addStatic(g, mat, false);
}
function scaledBox(sx, sy, sz, x, y, z, mat, ry, us, vs) { // boîte avec UV répétées (façades)
  const g = new THREE.BoxGeometry(sx, sy, sz), a = g.attributes.uv;
  // faces : +x,-x (largeur = sz), +y,-y, +z,-z (largeur = sx)
  for (let f = 0; f < 6; f++) { const wdt = f < 2 ? sz : f < 4 ? sx : sx, hgt = f < 2 || f > 3 ? sy : sz; for (let k = 0; k < 4; k++) { const i = f * 4 + k; a.setXY(i, a.getX(i) * wdt / us, a.getY(i) * hgt / vs); } }
  if (ry) g.rotateY(ry); g.translate(x, y, z); ctx.addStatic(g, mat, true);
  const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(new THREE.Quaternion().setFromAxisAngle(ctx.UP, ry || 0)));
  ctx.world.createCollider(ctx.R.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2), b);
}
function gable(w, l, h, x, y, z, ry, mat) { // toit à deux pans (prisme)
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.4, 0); sh.lineTo(w / 2 + 0.4, 0); sh.lineTo(0, h); sh.lineTo(-w / 2 - 0.4, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: l + 0.8, bevelEnabled: false }); g.translate(0, 0, -(l + 0.8) / 2);
  const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * 0.25, a.getY(i) * 0.25);
  g.rotateY(ry); g.translate(x, y, z); ctx.addStatic(g, mat, true);
}

// ---------- arbres ----------
// mobilier où les piétons s'assoient / attendent : { x, z, yaw (face à la rue), kind }
export const SEATS = [];
function bench(x, z, yaw, M) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const wood = M.door;
  const add = (sx, sy, sz, lx, y, lz) => { const [px, pz] = P(lx, lz); ctx.addStatic(new THREE.BoxGeometry(sx, sy, sz).rotateY(yaw).translate(px, y, pz), wood, true); };
  add(1.7, 0.06, 0.42, 0, 0.6, 0); add(1.7, 0.4, 0.05, 0, 0.86, -0.22);
  for (const lx of [-0.75, 0.75]) { const [px, pz] = P(lx, 0); ctx.addStatic(new THREE.BoxGeometry(0.06, 0.45, 0.4).rotateY(yaw).translate(px, 0.37, pz), M.metal, false); }
  for (const lx of [-0.6, 0.6]) { const [px, pz] = P(lx, -0.05); addObst(px, pz, 0.45); }
  for (const lx of [-0.45, 0.45]) { const [px, pz] = P(lx, 0.12); SEATS.push({ x: px, z: pz, yaw, kind: 'bench', busy: null }); }
}
function busStop(x, z, yaw, M) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const glass = M.glassStop || (M.glassStop = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
  { const [px, pz] = P(0, -0.7); ctx.addStatic(new THREE.BoxGeometry(3.2, 2.1, 0.04).rotateY(yaw).translate(px, 1.25, pz), glass, false); }
  { const [px, pz] = P(0, 0); ctx.addStatic(new THREE.BoxGeometry(3.4, 0.08, 1.6).rotateY(yaw).translate(px, 2.35, pz), M.metal, true); }
  for (const lx of [-1.6, 1.6]) { const [px, pz] = P(lx, -0.7); ctx.addStatic(new THREE.BoxGeometry(0.06, 2.3, 0.06).rotateY(yaw).translate(px, 1.25, pz), M.metal, true); addObst(px, pz, 0.2); }
  { const [px, pz] = P(0, -0.5); ctx.addStatic(new THREE.BoxGeometry(2.4, 0.06, 0.35).rotateY(yaw).translate(px, 0.6, pz), M.metal, false); }
  { const [px, pz] = P(2.1, 0.4); ctx.addStatic(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6).translate(px, 1.44, pz), M.metal, false); addObst(px, pz, 0.15);
    ctx.addStatic(new THREE.BoxGeometry(0.5, 0.5, 0.04).rotateY(yaw).translate(px, 2.6, pz), M.busSign || (M.busSign = new THREE.MeshStandardMaterial({ map: ctx.canvasTex(64, 64, (g) => { g.fillStyle = '#1f6fd1'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText('BUS', 32, 40); }, 1) })), false); }
  for (const lx of [-0.8, 0, 0.8]) { const [px, pz] = P(lx, -0.38); SEATS.push({ x: px, z: pz, yaw, kind: 'bus', busy: null }); }
  for (const lx of [-1.0, 1.2]) { const [px, pz] = P(lx, 0.3); SEATS.push({ x: px, z: pz, yaw, kind: 'busStand', busy: null }); }
}
// obstacles ponctuels (troncs, poteaux, lampadaires) rangés par cases de 8 m, pour les piétons
const OBST = new Map();
function addObst(x, z, r) { const k = Math.floor(x / 8) + ',' + Math.floor(z / 8); if (!OBST.has(k)) OBST.set(k, []); OBST.get(k).push({ x, z, r }); }
export function obstaclesNear(x, z) { const out = [], cx = Math.floor(x / 8), cz = Math.floor(z / 8); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = OBST.get((cx + i) + ',' + (cz + j)); if (a) out.push(...a); } return out; }
function bareTree(x, z, s = 1, leaves = 0) {
  addObst(x, z, 0.3 * s); // feuillu d'hiver : tronc + branches récursives (comme sur la photo)
  const parts = [];
  const branch = (p, dir, len, r, depth) => {
    const end = p.clone().addScaledVector(dir, len);
    const g = new THREE.CylinderGeometry(r * 0.7, r, len, depth > 1 ? 5 : 3, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(ctx.UP, dir)); const c = p.clone().add(end).multiplyScalar(0.5); g.translate(c.x, c.y, c.z);
    parts.push(g);
    if (depth <= 0) { if (leaves && rnd() < 0.6) { const l = new THREE.IcosahedronGeometry(0.9 * s, 0).translate(end.x, end.y, end.z); ctx.addStatic(l, ctx.TM.leafAut, true); } return; }
    const n = depth > 2 ? 3 : depth > 1 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const nd = dir.clone().add(new THREE.Vector3(rr(-0.9, 0.9), rr(0.15, 0.7), rr(-0.9, 0.9))).normalize();
      branch(end, nd, len * rr(0.6, 0.8), r * 0.6, depth - 1);
    }
  };
  branch(new THREE.Vector3(x, 0, z), new THREE.Vector3(rr(-0.05, 0.05), 1, rr(-0.05, 0.05)).normalize(), 3.4 * s, 0.28 * s, 3);
  for (const g of parts) ctx.addStatic(g, ctx.TM.bark, true);
  const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(x, 1.6 * s, z));
  ctx.world.createCollider(ctx.R.ColliderDesc.cylinder(1.6 * s, 0.25 * s), b);
}
function pineTree(x, z, s = 1) {
  addObst(x, z, 0.3 * s);
  ctx.addStatic(new THREE.CylinderGeometry(0.15 * s, 0.22 * s, 2 * s, 6).translate(x, s, z), ctx.TM.bark, true);
  for (let k = 0; k < 3; k++) ctx.addStatic(new THREE.ConeGeometry((2.2 - k * 0.55) * s, 2.6 * s, 7).translate(x, (2.2 + k * 1.5) * s, z), ctx.TM.pine, true);
  const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(x, s, z)); ctx.world.createCollider(ctx.R.ColliderDesc.cylinder(s, 0.22 * s), b);
}

// ---------- bâtiments ----------
function house(x, z, ry, M) { // pavillon : crépi crème, tuiles brunes, volets blancs
  const w = rr(8, 11), l = rr(7, 9), h = rr(5, 6.5), wm = [M.wall, M.wall2, M.wall][Math.floor(rnd() * 3)];
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  box(w, h, l, x, h / 2, z, wm, ry);
  gable(w, l, rr(2.4, 3.4), x, h, z, ry + Math.PI / 2 * 0 , M.roof);
  // fenêtres + volets sur la façade (côté +z local) et l'arrière
  for (const side of [1, -1]) for (let k = -1; k <= 1; k++) for (const fy of [1.6, 4.1]) {
    if (fy > h - 0.8) continue;
    if (side === 1 && k === 0 && fy < 3) { const [dx, dz] = P(0, side * (l / 2 + 0.03)); ctx.addStatic(new THREE.BoxGeometry(1.1, 2.1, 0.08).rotateY(ry).translate(dx, 1.05, dz), M.door, false); continue; }
    const [wx, wz] = P(k * w * 0.3, side * (l / 2 + 0.03));
    ctx.addStatic(new THREE.BoxGeometry(1.0, 1.25, 0.08).rotateY(ry).translate(wx, fy, wz), M.win, false);
    for (const sh of [-1, 1]) { const [sx, sz] = P(k * w * 0.3 + sh * 0.78, side * (l / 2 + 0.06)); ctx.addStatic(new THREE.BoxGeometry(0.5, 1.3, 0.06).rotateY(ry).translate(sx, fy, sz), M.shutter, false); }
  }
  const [cx, cz] = P(w * 0.25, -l * 0.15); ctx.addStatic(new THREE.BoxGeometry(0.6, 1.6, 0.6).translate(cx, h + 2.2, cz), M.wall, true); // cheminée
}
function apartment(x, z, w, l, floors, ry, M) {
  const h = floors * 3;
  scaledBox(w, h - 4, l, x, 4 + (h - 4) / 2, z, M.apart, ry, 4, 3);
  scaledBox(w, 4, l, x, 2, z, M.shop, ry, 4, 4); // rez-de-chaussée commerçant
  box(w + 0.3, 0.4, l + 0.3, x, h + 0.2, z, M.roofGrey, ry, false);
  // stores bannes
  const c = Math.cos(ry), s = Math.sin(ry);
  const aw = M.awn[Math.floor(rnd() * M.awn.length)];
  for (const side of [1, -1]) { const g = new THREE.BoxGeometry(w * 0.9, 0.12, 1.6).rotateX(side * 0.25).rotateY(ry); g.translate(x + side * (l / 2 + 0.8) * s, 3.6, z + side * (l / 2 + 0.8) * c); ctx.addStatic(g, aw, true); }
}
function warehouse(x, z, w, l, ry, M) {
  scaledBox(w, 8, l, x, 4, z, M.ware, ry, 6, 8);
  box(w + 0.6, 0.5, l + 0.6, x, 8.25, z, M.roofGrey, ry, false);
}

// ---------- feux tricolores ----------
const LIGHTS = []; // { node, dir, idx(lampes) }
let lampMesh, lampCount = 0;
const LC = { R: new THREE.Color(0xff2a1a), Y: new THREE.Color(0xffb21a), G: new THREE.Color(0x2aff6a), off: new THREE.Color(0x1a1a1a) };
function addLampInstances(n) { const i = lampCount; lampCount += n; return i; }
function signalHead(pos, facing, M, tall = 3.2) { // poteau + tête 3 feux tournée vers « facing » (direction d'arrivée inversée)
  addObst(pos.x, pos.z, 0.15);
  ctx.addStatic(new THREE.CylinderGeometry(0.07, 0.09, tall, 8).translate(pos.x, tall / 2, pos.z), M.metal, true);
  const yaw = Math.atan2(-facing.x, -facing.z);
  ctx.addStatic(new THREE.BoxGeometry(0.34, 0.95, 0.24).rotateY(yaw).translate(pos.x, tall + 0.1, pos.z), M.dark, true);
  const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(pos.x, tall / 2, pos.z)); ctx.world.createCollider(ctx.R.ColliderDesc.cylinder(tall / 2, 0.09), b);
  const i0 = addLampInstances(3), f = facing.clone().multiplyScalar(-0.13);
  const pts = [0.3, 0, -0.3].map(dy => new THREE.Vector3(pos.x + f.x, tall + 0.1 + dy, pos.z + f.z));
  return { i0, pts };
}

// ---------- état des feux ----------
const CYCLE = 34; // 12 s vert NS, 3 orange, 2 rouge intégral, 12 vert EO, 3 orange, 2 rouge
export function lightState(node, axisNS, t) {
  if (!node.lights) return 'G';
  const ph = (t + node.offset) % CYCLE;
  if (axisNS) return ph < 12 ? 'G' : ph < 15 ? 'Y' : 'R';
  return ph < 17 ? 'R' : ph < 29 ? 'G' : ph < 32 ? 'Y' : 'R';
}

// ---------- chantier à circulation alternée ----------
export const WORKS = { phase: 0 };
const ALT = 54; // 16 s sens A, 11 s dégagement, 16 s sens B, 11 s dégagement
export function worksState(dirA, t) { const ph = t % ALT; return dirA ? (ph < 16 ? 'G' : ph < 18 ? 'Y' : 'R') : (ph >= 27 && ph < 43 ? 'G' : ph >= 43 && ph < 45 ? 'Y' : 'R'); }
function worksCountdown(dirA, t) { const ph = t % ALT; const st = dirA ? (ph < 18 ? 'v' : 'r') : (ph >= 27 && ph < 45 ? 'v' : 'r'); let rem; if (dirA) rem = ph < 18 ? 18 - ph : ALT - ph; else rem = ph < 27 ? 27 - ph : ph < 45 ? 45 - ph : ALT - ph + 27; return { st, rem: Math.ceil(rem) }; }

function buildWorks(M) {
  // segment nord-sud : colonne i = 5, entre les nœuds j = 2 et j = 3 ; la voie montante (+z, côté x+… droite = -x) est fermée
  const i = 5, j = 2, a = nodePos(i, j), b = nodePos(i, j + 1);
  const x = a.x, zs = a.z + 45, ze = a.z + 85; // zone de 40 m
  WORKS.i = i; WORKS.j = j; WORKS.x = x; WORKS.zs = zs; WORKS.ze = ze;
  // la voie montante est à x - 1.75 (droite d'un véhicule allant vers +z = -x) : on la ferme
  const lx = x - LANE;
  WORKS.closedX = lx; WORKS.openX = x + LANE;
  // tranchée + gravier + engins côté voie fermée et accotement
  flat(3.2, ze - zs - 4, lx - 0.2, (zs + ze) / 2, M.gravel, 0.02);
  const pile = new THREE.ConeGeometry(2.2, 1.6, 9).translate(x - 8, 0.8, zs + 12); ctx.addStatic(pile, M.gravel, true);
  { const bb = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(x - 8, 0.6, zs + 12)); ctx.world.createCollider(ctx.R.ColliderDesc.cone(0.8, 2.2), bb); }
  // bennes jaunes
  for (const [bx, bz] of [[x - 7.5, zs + 22], [x - 8, zs + 30]]) { box(2.4, 1.5, 4.2, bx, 0.75, bz, M.yellow); box(2.5, 0.15, 4.3, bx, 1.55, bz, M.yellow, 0, false); }
  // pelleteuse (chenilles, tourelle, cabine, flèche, bras, godet)
  excavator(x - 9, zs + 38, 0.6, M);
  // cage grillagée (IBC)
  box(1.2, 1.15, 1.0, lx + 0.4, 0.58, ze - 3, M.metal);
  // feux de chantier mobiles + barrières
  ctx.worksLights = [];
  for (const [dirA, z0, fz] of [[true, zs - 2, -1], [false, ze + 2, 1]]) {
    const px = dirA ? x - 3.9 : x + 3.9;
    // socle jaune
    ctx.addStatic(new THREE.BoxGeometry(0.8, 0.35, 0.8).translate(px, 0.18, z0), M.yellow, true);
    const facing = new THREE.Vector3(0, 0, -fz); // les véhicules arrivent de ce côté
    const sh = signalHead(new THREE.Vector3(px, 0, z0), new THREE.Vector3(0, 0, -fz), M, 2.4);
    // afficheur du compte à rebours (comme sur la photo)
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 32; const tex = new THREE.CanvasTexture(cv);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), new THREE.MeshBasicMaterial({ map: tex }));
    disp.position.set(px, 1.82, z0 + fz * 0.14); disp.rotation.y = fz < 0 ? Math.PI : 0; ctx.scene.add(disp);
    ctx.worksLights.push({ dirA, sh, cv, tex, last: '' });
    WORKS[dirA ? 'stopA' : 'stopB'] = z0 + fz * 2.5;
  }
  // barrières de chantier orange (légères, renversables) + balises rayées + panneaux à chevrons
  for (let z = zs; z <= ze; z += 2.4) dynBarrier(x - 0.05, z, Math.PI / 2, M);
  for (const z of [zs - 1.2, ze + 1.2]) dynBarrier(lx, z, 0, M);
  for (let k = 0; k < 4; k++) dynBeacon(lx - 1.4 + k * 0.9, zs - 4 - k * 4, M);
  dynChevron(lx - 0.3, zs - 1, M); dynChevron(x - 6.5, zs + 6, M, Math.PI / 2);
  // panneau « travaux » triangulaire
  const tri = new THREE.Mesh(new THREE.CircleGeometry(0.6, 3), new THREE.MeshStandardMaterial({ map: ctx.canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 6); g.lineTo(122, 116); g.lineTo(6, 116); g.fill(); g.strokeStyle = '#d0141c'; g.lineWidth = 12; g.stroke(); g.fillStyle = '#111'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText('⚒', 64, 100); }, 1), transparent: true }));
  tri.position.set(x - 5.5, 2.1, zs - 60); tri.rotation.set(0, Math.PI, Math.PI / 2 + Math.PI / 6); ctx.scene.add(tri);
  ctx.addStatic(new THREE.CylinderGeometry(0.04, 0.04, 2, 6).translate(x - 5.5, 1, zs - 60.02), M.metal, false);
}
function excavator(x, z, ry, M) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; ctx.scene.add(g);
  const add = (geo, m, px, py, pz, rx = 0, rz = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(px, py, pz); me.rotation.set(rx, 0, rz); me.castShadow = true; g.add(me); return me; };
  for (const sx of [-1.1, 1.1]) add(new THREE.BoxGeometry(0.6, 0.75, 3.6), M.dark, sx, 0.38, 0);
  add(new THREE.BoxGeometry(2.4, 0.9, 2.6), M.yellow, 0, 1.25, -0.2);
  add(new THREE.BoxGeometry(1.0, 1.4, 1.1), M.yellow, -0.6, 2.4, 0.4);
  add(new THREE.BoxGeometry(0.9, 1.0, 0.9), M.win, -0.6, 2.45, 0.42);
  const boom = add(new THREE.BoxGeometry(0.35, 0.45, 3.6), M.yellow, 0.5, 2.6, 2.0, -0.55);
  const arm = add(new THREE.BoxGeometry(0.28, 0.35, 2.6), M.yellow, 0.5, 2.7, 4.2, 0.9);
  add(new THREE.BoxGeometry(0.9, 0.6, 0.7), M.metal, 0.5, 1.4, 4.9);
  const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(x, 1.2, z).setRotation(new THREE.Quaternion().setFromAxisAngle(ctx.UP, ry)));
  ctx.world.createCollider(ctx.R.ColliderDesc.cuboid(1.4, 1.2, 1.9), b);
}
function dynThing(geoMeshes, half, mass, x, y, z, ry) {
  const q = new THREE.Quaternion().setFromAxisAngle(ctx.UP, ry);
  const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setRotation(q).setCanSleep(true));
  ctx.world.createCollider(ctx.R.ColliderDesc.cuboid(...half).setMass(mass).setFriction(0.7), b); b.sleep();
  const g = new THREE.Group(); for (const m of geoMeshes) { m.castShadow = true; g.add(m); } ctx.scene.add(g); ctx.dyn.push({ body: b, mesh: g });
}
function dynBarrier(x, z, ry, M) { // barrière de chantier orange sur pieds
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.9), M.barrier); panel.position.y = 0.25;
  const feet = [-0.95, 0.95].map(px => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.05), M.red); f.position.set(px, 0, 0); return f; });
  const base = [-0.95, 0.95].map(px => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.7), M.red); f.position.set(px, -0.52, 0); return f; });
  dynThing([panel, ...feet, ...base], [1.0, 0.55, 0.3], 14, x, 0.56, z, ry);
}
function dynBeacon(x, z, M) { // balise rayée rouge/blanc sur socle
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.0, 0.06), M.stripe); p.position.y = 0.2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.4), M.dark); base.position.y = -0.36;
  dynThing([p, base], [0.2, 0.42, 0.2], 6, x, 0.42, z, 0);
}
function dynChevron(x, z, M, ry = 0) { // panneau à chevrons rouge/blanc (K5c)
  const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.05), M.chevron); p.position.y = 0.4;
  const legs = [-0.6, 0.6].map(px => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.05), M.red); f.position.set(px, -0.15, 0); return f; });
  dynThing([p, ...legs], [0.7, 0.7, 0.25], 12, x, 0.7, z, ry);
}

// ---------- construction ----------
export function buildTown(c) {
  ctx = c; const M = mats(); ctx.TM = M;
  const { x0, z0, S, NX, NZ, road, side } = TOWN, hr = road / 2;
  const nodes = [];
  for (let i = 0; i < NX; i++) { nodes[i] = []; for (let j = 0; j < NZ; j++) nodes[i][j] = { i, j, pos: nodePos(i, j), offset: rnd() * CYCLE, lights: false }; }
  const xs = [...Array(NX)].map((_, i) => x0 + i * S), zs = [...Array(NZ)].map((_, j) => z0 + j * S);
  const xMin = xs[0], xMax = xs[NX - 1], zMin = zs[0], zMax = zs[NZ - 1];
  // chaussées (une bande par rue) + bordures
  for (const x of xs) flat(road, zMax - zMin + road, x, (zMin + zMax) / 2, M.asph, 0.012, 0, [1, (zMax - zMin) / 8]);
  for (const z of zs) flat(xMax - xMin + road, road, (xMin + xMax) / 2, z, M.asph, 0.013, 0, [(xMax - xMin) / 8, 1]);
  // marquages : axe discontinu, lignes de feu, passages piétons
  for (const x of xs) for (let j = 0; j < NZ - 1; j++) for (let z = zs[j] + 10; z < zs[j + 1] - 10; z += 6) flat(0.13, 3, x, z, M.line, 0.02);
  for (const z of zs) for (let i = 0; i < NX - 1; i++) for (let x = xs[i] + 10; x < xs[i + 1] - 10; x += 6) flat(3, 0.13, x, z, M.line, 0.021);
  // passages piétons (bandes blanches) aux quatre branches de chaque carrefour intérieur
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const n = nodePos(i, j), W = hr + 1.5;
    for (const sz of [1, -1]) if (j + sz >= 0 && j + sz < NZ) for (let k = -3; k <= 3; k++) flat(0.45, 2.0, n.x + k * 0.95, n.z + sz * W, M.line, 0.022);
    for (const sx of [1, -1]) if (i + sx >= 0 && i + sx < NX) for (let k = -3; k <= 3; k++) flat(2.0, 0.45, n.x + sx * W, n.z + k * 0.95, M.line, 0.023);
  }
  // pâtés de maisons
  const cx = (NX - 1) / 2, cz = (NZ - 1) / 2;
  for (let i = 0; i < NX - 1; i++) for (let j = 0; j < NZ - 1; j++) {
    const bx0 = xs[i] + hr, bx1 = xs[i + 1] - hr, bz0 = zs[j] + hr, bz1 = zs[j + 1] - hr, bw = bx1 - bx0, bl = bz1 - bz0, mx = (bx0 + bx1) / 2, mz = (bz0 + bz1) / 2;
    // trottoir surélevé (14 cm, collision 9 cm pour pouvoir monter dessus)
    { const g = new THREE.BoxGeometry(bw, 0.14, bl); const a = g.attributes.uv; for (let k = 0; k < a.count; k++) a.setXY(k, a.getX(k) * bw / 3, a.getY(k) * bl / 3); ctx.addStatic(g.translate(mx, 0.07, mz), M.walk, false); }
    const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(mx, 0.059, mz)); ctx.world.createCollider(ctx.R.ColliderDesc.roundCuboid(bw / 2 - 0.06, 0.001, bl / 2 - 0.06, 0.06).setFriction(0.9), b);
    const iw = bw - side * 2, il = bl - side * 2;
    const di = Math.abs(i + 0.5 - cx - 0.5), dj = Math.abs(j + 0.5 - cz - 0.5);
    let kind = 'house';
    if (di <= 1.2 && dj <= 1.2) kind = 'center';
    else if (i === NX - 2 && j <= 1) kind = 'industry';
    else if (i === 1 && j === NZ - 3) kind = 'park';
    else if (i === 0 || j === NZ - 2) kind = 'country';
    if (i === 4 && j === 2) kind = 'site'; // parcelle du chantier
    if (kind === 'center') {
      flat(iw, il, mx, mz, M.walk, 0.142, 0, [iw / 3, il / 3]);
      const n = 2; for (let a = 0; a < n; a++) for (let c2 = 0; c2 < n; c2++) {
        const w = iw / n - 6, l = il / n - 6; if (w < 8 || l < 8) continue;
        apartment(bx0 + side + (a + 0.5) * iw / n, bz0 + side + (c2 + 0.5) * il / n, w, l, 3 + Math.floor(rnd() * 5), 0, M);
      }
      for (let k = 0; k < 8; k++) bareTree(bx0 + 1.5, bz0 + 8 + k * (bl - 16) / 7, 0.8);
    } else if (kind === 'industry') {
      flat(iw, il, mx, mz, M.asph, 0.142, 0, [iw / 8, il / 8]);
      warehouse(mx - iw * 0.2, mz, iw * 0.45, il * 0.7, 0, M); warehouse(mx + iw * 0.28, mz - il * 0.2, iw * 0.3, il * 0.35, 0, M);
      for (let k = 0; k < 6; k++) box(2.4, 2.6, 6, mx + iw * 0.3, 1.3 + (k % 2) * 2.6, mz + il * 0.15 + Math.floor(k / 2) * 2.6, [M.red, M.metal, M.awn[2]][k % 3], Math.PI / 2);
    } else if (kind === 'park') {
      flat(iw, il, mx, mz, M.grass, 0.142, 0, [iw / 8, il / 8]);
      for (let k = 0; k < 40; k++) (rnd() < 0.6 ? bareTree : pineTree)(bx0 + side + rnd() * iw, bz0 + side + rnd() * il, rr(0.8, 1.3), 1);
      flat(3, il, mx, mz, M.walk, 0.15); flat(iw, 3, mx, mz, M.walk, 0.151);
    } else if (kind === 'site') {
      flat(iw, il, mx, mz, M.grass, 0.142, 0, [iw / 8, il / 8]);
      for (let k = 0; k < 6; k++) bareTree(bx0 + side + 3 + rnd() * 8, bz0 + side + rnd() * il, rr(0.9, 1.4));
    } else if (kind === 'country') {
      flat(iw, il, mx, mz, rnd() < 0.5 ? M.field : M.grass, 0.142, 0, [iw / 10, il / 10]);
      for (let k = 0; k < 14; k++) bareTree(bx0 + side + rnd() * iw, bz0 + side + rnd() * il, rr(0.9, 1.5), rnd() < 0.3 ? 1 : 0);
      house(mx, mz, Math.PI / 2 * Math.floor(rnd() * 4), M);
    } else { // pavillons comme sur la photo : jardins, haies, arbres nus
      flat(iw, il, mx, mz, M.grass, 0.142, 0, [iw / 8, il / 8]);
      const lotsX = Math.max(2, Math.floor(iw / 24)), lotsZ = 2;
      for (let a = 0; a < lotsX; a++) for (let c2 = 0; c2 < lotsZ; c2++) {
        const lx = bx0 + side + (a + 0.5) * iw / lotsX, lz = bz0 + side + (c2 + 0.5) * il / lotsZ;
        const facing = c2 === 0 ? Math.PI : 0;
        house(lx, lz + (c2 === 0 ? -4 : 4), facing, M);
        // haie en bord de rue (avec entrée)
        const hz = c2 === 0 ? bz0 + side + 0.6 : bz1 - side - 0.6, hw = iw / lotsX - 5;
        box(hw, 1.5, 0.9, lx - 2.5, 0.75, hz, M.hedge, 0, true);
        if (rnd() < 0.7) bareTree(lx + rr(-6, 6), lz + (c2 === 0 ? 6 : -6), rr(0.8, 1.3), rnd() < 0.25 ? 1 : 0);
      }
    }
    // mobilier : bancs (centre, parc, un peu partout) et abribus (un pâté sur trois)
    { const sides = [[bx0 + 0.15, mz, -Math.PI / 2, bl], [bx1 - 0.15, mz, Math.PI / 2, bl], [mx, bz0 + 0.15, Math.PI, bw], [mx, bz1 - 0.15, 0, bw]];
      // yaw = direction vers la rue (le banc tourne le dos au pâté)
      for (const [sx2, sz2, yaw, len] of sides) {
        const off = (rnd() - 0.5) * (len - 30), along = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const inward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).negate(); // vers l'intérieur du pâté
        const px = sx2 + along.x * off + inward.x * (side - 0.75), pz = sz2 + along.z * off + inward.z * (side - 0.75);
        const r0 = rnd();
        if ((kind === 'center' || kind === 'park') ? r0 < 0.8 : r0 < 0.25) bench(px, pz, yaw, M);
        else if (r0 > 0.86 && kind !== 'country') busStop(px, pz, yaw, M);
      } }
    // lampadaires le long des trottoirs
    for (let z = bz0 + 6; z < bz1 - 6; z += 28) for (const xx of [bx0 + 0.6, bx1 - 0.6]) streetLamp(xx, z, xx < mx ? -1 : 1, M);
  }
  // feux aux carrefours (pas aux bords), chantier
  for (let i = 1; i < NX - 1; i++) for (let j = 1; j < NZ - 1; j++) {
    if ((i + j) % 2 && !(i === 4 || j === 3)) continue; // quelques carrefours sans feux (priorité à droite… les IA marquent un arrêt)
    const n = nodes[i][j]; n.lights = true; n.heads = [];
    for (const d of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const dir = new THREE.Vector3(d[0], 0, d[1]); // sens de circulation des arrivants
      const p = n.pos.clone().addScaledVector(dir, -(hr + 3.6)).addScaledVector(rightOf(dir), hr + 2.1); // sur le trottoir, en retrait du virage
      const sh = signalHead(p, dir, M); n.heads.push({ n, axisNS: d[0] === 0, sh });
    }
  }
  buildWorks(M);
  // instance des lampes de feux
  lampMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial(), lampCount);
  const m4 = new THREE.Matrix4(); let k = 0;
  const allHeads = [];
  for (const col of nodes) for (const n of col) if (n.heads) for (const h of n.heads) allHeads.push(h);
  for (const wl of ctx.worksLights) allHeads.push({ works: wl, sh: wl.sh });
  for (const h of allHeads) h.sh.pts.forEach((p, q) => { m4.makeTranslation(p.x, p.y, p.z); lampMesh.setMatrixAt(h.sh.i0 + q, m4); lampMesh.setColorAt(h.sh.i0 + q, LC.off); });
  ctx.scene.add(lampMesh);
  // campagne autour : champs
  flat(xMax - xMin + 400, 120, 0, zMin - 70, M.field, 0.005, 0, [60, 10]);
  for (let k = 0; k < 80; k++) bareTree(rr(xMin - 150, xMax + 150), rr(zMin - 140, zMin - 20), rr(0.9, 1.6), rnd() < 0.3 ? 1 : 0);
  return { nodes, heads: allHeads, M };
}

function streetLamp(x, z, s, M) {
  addObst(x, z, 0.15);
  ctx.addStatic(new THREE.CylinderGeometry(0.06, 0.09, 6, 6).translate(x, 3, z), M.metal, true);
  ctx.addStatic(new THREE.BoxGeometry(1.2, 0.06, 0.08).translate(x - s * 0.55, 5.95, z), M.metal, false);
  ctx.addStatic(new THREE.BoxGeometry(0.45, 0.1, 0.22).translate(x - s * 1.1, 5.9, z), M.white, false);
  const b = ctx.world.createRigidBody(ctx.R.RigidBodyDesc.fixed().setTranslation(x, 3, z)); ctx.world.createCollider(ctx.R.ColliderDesc.cylinder(3, 0.09), b);
}

// ---------- mise à jour des feux (couleurs des lampes, compte à rebours) ----------
export function updateTown(town, t) {
  for (const h of town.heads) {
    let st;
    if (h.works) {
      st = worksState(h.works.dirA, t);
      const cd = worksCountdown(h.works.dirA, t), key = cd.st + cd.rem;
      if (key !== h.works.last) { h.works.last = key; const g = h.works.cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 64, 32); g.fillStyle = cd.st === 'v' ? '#4dff7a' : '#ff5a2a'; g.font = 'bold 28px monospace'; g.textAlign = 'center'; g.fillText(String(cd.rem).padStart(2, '0'), 32, 27); h.works.tex.needsUpdate = true; }
    } else st = lightState(h.n, h.axisNS, t);
    const cols = [st === 'R' ? LC.R : LC.off, st === 'Y' ? LC.Y : LC.off, st === 'G' ? LC.G : LC.off];
    if (h.lastSt !== st) { h.lastSt = st; cols.forEach((c, q) => lampMesh.setColorAt(h.sh.i0 + q, c)); lampMesh.instanceColor.needsUpdate = true; }
  }
}
