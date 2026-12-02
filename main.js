// CRASH LAB — sandbox de crash réaliste (v0.1 : conduite + carrosserie déformable)
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V = Date.now();
const { loadCarModel } = await import('./realcar.js?v=' + V);
const TOWNM = await import('./town.js'); // même instance que traffic.js et peds.js (sinon deux copies du module)
const TRAF = await import('./traffic.js?v=' + V);
const NETM = await import('./net.js?v=' + V);
const PEDS = await import('./peds.js?v=' + V);

await RAPIER.init();
const R = RAPIER;
const H = 1 / 60, G = 9.81;
const world = new R.World({ x: 0, y: -G, z: 0 });

// ---------- rendu ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xbcc6cf, 110, 620); // brume de ville par temps gris
renderer.toneMappingExposure = 0.9;
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 680);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
const hemi = new THREE.HemisphereLight(0xdfeaff, 0x5a5040, 1.1); scene.add(hemi);
const weather = { rain: 0, target: Math.random() < 0.25 ? 1 : 0 }; // météo : 0 = sec, 1 = pluie
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 });
scene.add(sun, sun.target);
const pm = new THREE.PMREMGenerator(renderer);
// ciel atmosphérique (diffusion Rayleigh/Mie) : sert aussi de reflets pour la peinture et le verre
const SUN_DIR = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(58), THREE.MathUtils.degToRad(215));
const sky = new Sky(); sky.scale.setScalar(1000); sky.frustumCulled = false; scene.add(sky);
scene.background = new THREE.Color(0xbcc6cf);
Object.assign(sky.material.uniforms, {});
sky.material.uniforms.turbidity.value = 3.5; sky.material.uniforms.rayleigh.value = 1.4;
sky.material.uniforms.mieCoefficient.value = 0.004; sky.material.uniforms.mieDirectionalG.value = 0.82;
sky.material.uniforms.sunPosition.value.copy(SUN_DIR);
{
  const es = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(100); s2.material = sky.material; es.add(s2);
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(90, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a3a3a })); gnd.position.y = -2; es.add(gnd);
  scene.environment = pm.fromScene(es, 0.02).texture;
}

function canvasTex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- décor ----------
const dyn = []; // objets dynamiques simples {body, mesh}
const MAT = {
  ground: new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#4a4c50'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = 60 + Math.random() * 40; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(20,20,22,${Math.random() * 0.05})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 70, 10 + Math.random() * 40, Math.random() * 3, 0, 7); g.fill(); } g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); }, 100), roughness: 0.92 }),
  concrete: new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9b5ab'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = 150 + Math.random() * 60; g.fillStyle = `rgba(${v},${v - 3},${v - 10},0.5)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(70,65,60,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, 0, 2 + Math.random() * 6, h); } g.fillStyle = 'rgba(60,60,60,.35)'; g.fillRect(0, h - 3, w, 3); }, 4) }),
  ramp: new THREE.MeshStandardMaterial({ color: 0xd8a23a, roughness: 0.7 }),
  brick: new THREE.MeshStandardMaterial({ color: 0xa4513a, roughness: 0.9 }),
  barrel: new THREE.MeshStandardMaterial({ color: 0xd8412f, roughness: 0.5, metalness: 0.3 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x5a3f2a, roughness: 1 }),
  leaves: new THREE.MeshStandardMaterial({ color: 0x3f6b2c, roughness: 1, flatShading: true }),
};
// décor fixe fusionné : un seul objet (et un seul appel de dessin) par matériau
const STATIC = new Map();
const CELL = 160; // le décor est fusionné par zone de 160 m : ce qui est hors champ (ou hors zone d'ombre) n'est pas dessiné
function addStatic(geo, mat, cast = true) {
  geo.computeBoundingBox(); const bb = geo.boundingBox, cx = Math.floor((bb.min.x + bb.max.x) / 2 / CELL), cz = Math.floor((bb.min.z + bb.max.z) / 2 / CELL);
  const big = bb.max.x - bb.min.x > CELL * 1.5 || bb.max.z - bb.min.z > CELL * 1.5; // routes très longues : un seul bloc
  const key = mat.uuid + (cast ? 'c' : 'n') + (big ? 'big' : cx + ',' + cz);
  if (!STATIC.has(key)) STATIC.set(key, { mat, cast, geos: [] });
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  STATIC.get(key).geos.push(g);
}
function flushStatic() {
  for (const { mat, cast, geos } of STATIC.values()) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat); m.castShadow = cast; m.receiveShadow = true; scene.add(m);
  }
  STATIC.clear();
}
function fixedBox(sx, sy, sz, x, y, z, mat, rotX = 0, rotY = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, 0, 'YXZ'));
  const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z).setRotation(q));
  world.createCollider(R.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setFriction(0.8), b);
  addStatic(new THREE.BoxGeometry(sx, sy, sz).applyQuaternion(q).translate(x, y, z), mat);
}
function dynBox(sx, sy, sz, x, y, z, mass, mat) {
  const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setCanSleep(true));
  world.createCollider(R.ColliderDesc.cuboid(sx / 2, sy / 2, sz / 2).setMass(mass).setFriction(0.7), b);
  b.sleep();
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.castShadow = m.receiveShadow = true; scene.add(m);
  dyn.push({ body: b, mesh: m });
}
function dynBarrel(x, z) {
  const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, 0.45, z));
  world.createCollider(R.ColliderDesc.cylinder(0.45, 0.3).setMass(25).setFriction(0.6), b);
  b.sleep();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 16), MAT.barrel); m.castShadow = true; scene.add(m);
  dyn.push({ body: b, mesh: m });
}
{
  const gb = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -0.5, -600));
  world.createCollider(R.ColliderDesc.cuboid(900, 0.5, 1250).setFriction(1.0), gb);
  const gm = new THREE.Mesh(new THREE.PlaneGeometry(1800, 2500), MAT.ground); gm.rotation.x = -Math.PI / 2; gm.position.z = -600; gm.receiveShadow = true; scene.add(gm); MAT.ground.map.repeat.set(150, 208);
  // mur de crash test
  fixedBox(30, 3, 2, 0, 1.5, 220, MAT.concrete);
  // tremplins
  fixedBox(6, 1, 12, 25, 0.9, 60, MAT.ramp, -0.22);
  fixedBox(8, 1, 18, -30, 1.6, 90, MAT.ramp, -0.3);
  // piliers
  for (let i = 0; i < 4; i++) fixedBox(1.2, 6, 1.2, 45 + i * 8, 3, 120, MAT.concrete);
  // mur de briques
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) dynBox(1.0, 0.5, 0.5, -12 + c * 1.02 + (r % 2) * 0.5, 0.25 + r * 0.5, 150, 35, MAT.brick);
  // barils
  for (let i = 0; i < 12; i++) dynBarrel(14 + (i % 4) * 0.8, 120 + Math.floor(i / 4) * 0.8);
  // arène de démolition (x 300, z 120) : enceinte de béton, pneus, bosses
  { const AX = 300, AZ = 120, AR = 46, N = 28;
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, x = AX + Math.sin(a) * AR, z = AZ + Math.cos(a) * AR; fixedBox(10.6, 1.6, 1.2, x, 0.8, z, MAT.concrete, 0, a); }
    fixedBox(7, 0.8, 9, AX, 0.25, AZ, MAT.ramp, 0.1); fixedBox(7, 0.8, 9, AX, 0.25, AZ + 8.5, MAT.ramp, -0.1);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; dynBarrel(AX + Math.sin(a) * 20, AZ + Math.cos(a) * 20); }
  }
  buildMap();
  window.__town = TOWNM.buildTown({ world, R, scene, addStatic, canvasTex, dyn, UP: new THREE.Vector3(0, 1, 0) });
  flushStatic();
}

// ---------- map sandbox ----------
function buildMap() {
  const asph = new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.95 });
  const line = new THREE.MeshBasicMaterial({ color: 0xe8e8e0 });
  const rail = new THREE.MeshStandardMaterial({ color: 0xb9c0c6, metalness: 0.8, roughness: 0.35 });
  const rock = new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#7a6f62'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 80 + Math.random() * 70, x = Math.random() * w, y = Math.random() * h; g.fillStyle = `rgba(${v + 10},${v},${v - 12},0.55)`; g.beginPath(); g.ellipse(x, y, 4 + Math.random() * 26, 2 + Math.random() * 9, Math.random() * 0.4, 0, 7); g.fill(); } for (let i = 0; i < 60; i++) { g.strokeStyle = 'rgba(40,34,28,.45)'; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 60; y += Math.random() * 30; g.lineTo(x, y); } g.stroke(); } }, 6) });
  const grass = new THREE.MeshStandardMaterial({ color: 0x4f6b35, roughness: 1 });
  const flat = (sx, sz, x, z, m, y = 0.012) => addStatic(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(x, y, z), m, false);

  // PISTE DE CRASH TEST (x = 0) : couloir balisé jusqu'au mur, marquage jaune/noir sur le mur
  flat(8, 230, 0, 105, asph);
  for (let z = -8; z < 218; z += 6) { flat(0.15, 3, -3.6, z, line, 0.02); flat(0.15, 3, 3.6, z, line, 0.02); }
  const stripe = canvasTex(256, 64, (g, w, h) => { for (let i = -2; i < 12; i++) { g.fillStyle = i % 2 ? '#111' : '#f2c21b'; g.beginPath(); g.moveTo(i * 32, h); g.lineTo(i * 32 + 32, h); g.lineTo(i * 32 + 64, 0); g.lineTo(i * 32 + 32, 0); g.fill(); } }, 1);
  stripe.repeat.set(8, 1);
  const st = new THREE.Mesh(new THREE.PlaneGeometry(30, 0.6), new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.8 })); st.position.set(0, 2.6, 218.98); st.rotation.y = Math.PI; scene.add(st);

  // AUTOROUTE (x = -60) : 2×2 voies, glissières métalliques, terre-plein béton
  flat(22, 900, -60, 100, asph);
  for (let z = -340; z < 550; z += 12) { flat(0.15, 5, -60 - 5.5, z, line, 0.02); flat(0.15, 5, -60 + 5.5, z, line, 0.02); }
  for (const x of [-71.2, -48.8]) { fixedBox(0.22, 0.34, 900, x, 0.62, 100, rail); for (let z = -345; z < 550; z += 4) fixedBox(0.12, 0.6, 0.12, x + Math.sign(x + 60) * 0.12, 0.3, z, rail); }
  fixedBox(0.6, 0.95, 900, -60, 0.475, 100, MAT.concrete); // séparateur central type GBA (95 cm)

  // FALAISE (x = -150) : plateau à 18 m, rampe d'accès, chute nette côté ville
  fixedBox(60, 18, 70, -160, 9, 150, rock);
  flat(60, 70, -160, 150, grass, 18.02);
  const L = 90, ang = Math.atan(18 / L); // rampe le long de x
  fixedBox(12, 1, Math.hypot(L, 18), -140, 18 / 2 - 0.5, 150 - 35 - L / 2 + 0.6, asph, -ang, 0); // rampe : monte vers le plateau (z croissant)
  // pente bosselée pour les tonneaux (au pied de la falaise)
  for (let i = 0; i < 6; i++) fixedBox(4, 0.6, 4, -125 + (i % 3) * 6, 0.2, 196 + Math.floor(i / 3) * 6, rock, 0.3, i);

  // AVENUE DES POTEAUX (x = 60) : lampadaires et arbres = obstacles étroits
  flat(10, 400, 60, 100, asph);
  for (let z = -80; z < 300; z += 22) { lampPost(54.5, z); lampPost(65.5, z + 11); }
  for (let i = 0; i < 18; i++) tree(80 + (i % 3) * 7 + Math.random() * 3, -40 + Math.floor(i / 3) * 30 + Math.random() * 8);

  // PISTE DE RETOURNEMENT (essai sur chariot) : grande aire dégagée
  flat(30, 140, 130, 50, asph);
  for (let z = -10; z < 120; z += 10) flat(30, 0.15, 130, z, line, 0.02);

  // AIRE DE TONNEAUX : la voiture glisse de travers et sa caisse accroche une haute bordure → basculement
  flat(40, 70, -30, 262, asph);
  fixedBox(30, 0.3, 0.6, -30, 0.15, 262.3, MAT.concrete); // bordure haute de 30 cm
  for (let x = -44; x <= -16; x += 4) flat(0.3, 30, x, 247, line, 0.02);

  // RAMPE À TONNEAUX : sous les seules roues gauches → la voiture part en vrille (tire-bouchon)
  fixedBox(1.3, 0.5, 6.5, 35.85, 1.45, 60, MAT.ramp, -0.52, 0);
  flat(8, 120, 35, 30, asph);

  // POTEAU D'ESSAI (type Euro NCAP, Ø 254 mm, indéformable)
  { const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(41, 3, 200.1)); world.createCollider(R.ColliderDesc.cylinder(3, 0.127), b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.127, 0.127, 6, 20), new THREE.MeshStandardMaterial({ color: 0xd9d9d9, metalness: 0.8, roughness: 0.3 })); m.position.set(41, 3, 200.1); m.castShadow = true; scene.add(m);
    flat(16, 8, 37, 200.2, asph); }

  // MURETS BÉTON + PILE DE PNEUS
  for (let i = 0; i < 6; i++) fixedBox(0.6, 0.85, 4, 20 + i * 0.7, 0.425, 185 + i * 4.2, MAT.concrete, 0, 0.2);
  for (let i = 0; i < 24; i++) tire(-20 + (i % 4) * 0.72, 190 + Math.floor(i / 8) * 0.72, 0.2 + Math.floor((i % 8) / 4) * 0.36);
}
function lampPost(x, z) { // dynamique : se tord et tombe si on le percute fort
  const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, 3.5, z).setCanSleep(true));
  world.createCollider(R.ColliderDesc.cylinder(3.5, 0.11).setMass(180).setFriction(0.5), b);
  b.sleep();
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 7, 10), new THREE.MeshStandardMaterial({ color: 0x5b6168, metalness: 0.7, roughness: 0.4 }));
  m.castShadow = true; g.add(m);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), m.material); arm.position.set(0, 3.4, 0.6); g.add(arm);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.5), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 0.6 })); lamp.position.set(0, 3.33, 1.2); g.add(lamp);
  scene.add(g); dyn.push({ body: b, mesh: g });
}
function tree(x, z) { // arbre : tronc fixe (aussi dur qu'un poteau béton)
  const b = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, 2, z));
  world.createCollider(R.ColliderDesc.cylinder(2, 0.22), b);
  addStatic(new THREE.CylinderGeometry(0.18, 0.26, 4, 8).translate(x, 2, z), MAT.trunk);
  addStatic(new THREE.IcosahedronGeometry(2.2, 1).scale(1, 1.2, 1).translate(x, 5.2, z), MAT.leaves);
}
function tire(x, z, y) {
  const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z));
  world.createCollider(R.ColliderDesc.cylinder(0.12, 0.34).setMass(9).setFriction(0.9).setRestitution(0.3), b);
  b.sleep();
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.1, 8, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }));
  m.castShadow = true; scene.add(m); dyn.push({ body: b, mesh: m });
}

// ---------- son ----------
let ac = null;
addEventListener('keydown', () => { if (!ac) ac = new AudioContext(); }, { once: true });
function crashSound(mag) {
  if (!ac) return;
  const t = ac.currentTime, len = 0.25 + Math.min(mag, 20) * 0.04;
  const buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 300 + Math.random() * 900; f.Q.value = 0.8;
  const g = ac.createGain(); g.gain.value = Math.min(1, mag / 14);
  src.connect(f).connect(g).connect(ac.destination); src.start(t);
  for (let k = 0; k < 3; k++) { // résonances métalliques
    const o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.value = 150 + Math.random() * 600;
    og.gain.setValueAtTime(Math.min(0.25, mag / 50), t); og.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(og).connect(ac.destination); o.start(t); o.stop(t + len);
  }
}

function noiseBurst(len, type, freq, q, gain, decay = 3) {
  if (!ac) return;
  const buf = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, decay);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); g.gain.value = gain; src.connect(f).connect(g).connect(ac.destination); src.start();
}
// sons continus du joueur : moteur (2 harmoniques + filtre), pneus, frottement de tôle, vent
const SND = {};
function initLoops() {
  if (!ac || SND.ok) return; SND.ok = true;
  const noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const loop = (type, f, q) => { const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; src.connect(fl).connect(g).connect(ac.destination); src.start(); return { g, fl }; };
  SND.tire = loop('bandpass', 1400, 6); SND.scrape = loop('bandpass', 2600, 1.2); SND.wind = loop('lowpass', 500, 0.5);
  const eg = ac.createGain(); eg.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 2;
  SND.o1 = ac.createOscillator(); SND.o1.type = 'sawtooth'; SND.o2 = ac.createOscillator(); SND.o2.type = 'square';
  const g2 = ac.createGain(); g2.gain.value = 0.35;
  SND.o1.connect(lp); SND.o2.connect(g2).connect(lp); lp.connect(eg).connect(ac.destination);
  SND.o1.start(); SND.o2.start(); SND.eng = eg; SND.lp = lp; SND.gear = 1;
}
function updateRainSound() {
  if (!ac) return;
  if (!SND.rain) { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const src = ac.createBufferSource(); src.buffer = b; src.loop = true; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 900; const g = ac.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(ac.destination); src.start(); SND.rain = g; }
  SND.rain.gain.setTargetAtTime(weather.rain * 0.12, ac.currentTime, 0.3);
}
function updateLoops(car, dt) {
  if (!ac) return; initLoops();
  const t = ac.currentTime, aspd = Math.abs(car.speed), vmax = car.s.vmax / 3.6, eng = car.engine ?? 1;
  // boîte auto 6 rapports : régime entre 1000 et 6800 tr/min
  const band = vmax / 6, gear = Math.min(6, Math.floor(aspd / band) + 1), frac = Math.min(1, (aspd - (gear - 1) * band) / band);
  let rpm = eng < 0.12 ? 0 : 950 + (gear === 1 ? frac * 5000 : 2600 + frac * 4000) * (0.4 + 0.6 * car.thr) + car.thr * 600;
  if (timeScale < 1) rpm *= 0.6;
  const f = rpm / 60 * 2; // 4 cylindres : 2 explosions par tour
  SND.o1.frequency.setTargetAtTime(Math.max(20, f), t, 0.05); SND.o2.frequency.setTargetAtTime(Math.max(10, f / 2), t, 0.05);
  SND.lp.frequency.setTargetAtTime(400 + car.thr * 1800 + rpm * 0.15, t, 0.05);
  SND.eng.gain.setTargetAtTime(rpm ? (0.05 + car.thr * 0.09) * (eng < 0.45 ? 0.6 + Math.random() * 0.4 : 1) : 0, t, 0.05); // moteur abîmé : ratés
  SND.tire.g.gain.setTargetAtTime(Math.min(0.35, (car.slip || 0) * 0.35) * Math.min(1, aspd / 6), t, 0.05);
  SND.scrape.g.gain.setTargetAtTime(Math.min(0.5, car.scrape || 0), t, 0.03); car.scrape = (car.scrape || 0) * 0.85;
  SND.wind.g.gain.setTargetAtTime(Math.min(0.25, aspd * aspd / 6000), t, 0.2);
}

function hornSound(pos, long) {
  if (!ac) return;
  const d = pos.distanceTo(camera.position); if (d > 120) return;
  const t = ac.currentTime, len = long ? 1.1 : 0.32, vol = 0.22 * Math.max(0.08, 1 - d / 120);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + len - 0.05); g.gain.linearRampToValueAtTime(0, t + len);
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200;
  for (const hz of [415, 523]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = hz * (0.98 + Math.random() * 0.04); o.connect(f); o.start(t); o.stop(t + len); }
  f.connect(g).connect(ac.destination);
}
const bubbles = [];
function sayBubble(car, text) {
  let b = bubbles.find(x => x.t <= 0);
  if (!b) { const el = document.createElement('div'); el.className = 'bub'; document.body.appendChild(el); b = { el }; bubbles.push(b); }
  b.car = car; b.t = 4.5; b.el.textContent = text; b.el.style.display = 'block';
}
function updateBubbles(dt) {
  for (const b of bubbles) {
    if (b.t <= 0) continue; b.t -= dt;
    const p = _v.copy(b.car.mesh.position); p.y += 2.3; const dist = p.distanceTo(camera.position);
    p.project(camera);
    if (b.t <= 0 || p.z > 1 || dist > 70 || !b.car.mesh.parent) { b.el.style.display = 'none'; if (b.t <= 0) continue; continue; }
    b.el.style.display = 'block'; b.el.style.left = ((p.x + 1) / 2 * innerWidth) + 'px'; b.el.style.top = ((1 - p.y) / 2 * innerHeight) + 'px';
    b.el.style.opacity = Math.min(1, b.t * 2) * (dist > 45 ? 0.6 : 1);
  }
}

function glassSound() { noiseBurst(0.5, 'highpass', 3500, 0.7, 0.5, 5); setTimeout(() => noiseBurst(0.35, 'bandpass', 6000, 4, 0.25, 4), 60); }
function airbagSound() { noiseBurst(0.18, 'lowpass', 900, 0.5, 1.0, 2); noiseBurst(0.6, 'bandpass', 2500, 0.8, 0.25, 2); }

// ---------- voiture ----------
// modèles : k = échelle (largeur, hauteur, longueur) de la caisse de base 4,4 × 1,8 m
const TYPES = {
  // vraies voitures (modèles 3D « Low poly model » de Daniel Zhabotinsky, Sketchfab, CC-BY 4.0)
  ace: { name: 'Ace 2011 (citadine)', file: 'models/ace11.glb', len: 3.98, mass: 1120, power: 85000, fmax: 8.5, vmax: 185, steer: 0.6, grip: 2.35 },
  milano: { name: 'Milano 1995 (compacte)', file: 'models/milano95.glb', len: 4.18, mass: 1380, power: 140000, fmax: 9, vmax: 215, steer: 0.55, grip: 2.4 },
  sigil: { name: 'Sigil 2007 (break)', file: 'models/sigil07.glb', len: 4.85, mass: 1590, power: 200000, fmax: 9, vmax: 235, steer: 0.53, grip: 2.45 },
  asti: { name: 'Asti Stradale 1989 (sportive)', file: 'models/asti89.glb', len: 4.3, mass: 1290, power: 280000, fmax: 11, vmax: 270, steer: 0.52, grip: 2.8 },
  fairheaven: { name: 'Fairheaven 1980 (grande berline)', file: 'models/fairheaven80.glb', len: 5.4, mass: 1850, power: 130000, fmax: 8, vmax: 185, steer: 0.5, grip: 2.2 },
  canyon: { name: 'Canyon 1975 (taxi)', file: 'models/canyon75taxi.glb', len: 5.2, mass: 1700, power: 120000, fmax: 8, vmax: 175, steer: 0.5, grip: 2.2 },
  lightbody: { name: 'Lightbody 1990 (pick-up)', file: 'models/lightbody90.glb', len: 5.5, mass: 2350, power: 170000, fmax: 8, vmax: 170, steer: 0.48, grip: 2.2 },
  // voitures procédurales (prototypes en blocs)
  citadine: { name: 'Citadine', k: [0.93, 0.97, 0.84], mass: 1050, wheelR: 0.31, power: 75000, fmax: 8.5, vmax: 175, steer: 0.6, grip: 2.3, clear: 0.3 },
  berline: { name: 'Berline', k: [1, 1, 1], mass: 1400, wheelR: 0.34, power: 160000, fmax: 9, vmax: 220, steer: 0.55, grip: 2.4, clear: 0.32 },
  suv: { name: 'SUV', k: [1.08, 1.2, 1.08], mass: 2150, wheelR: 0.4, power: 220000, fmax: 9, vmax: 210, steer: 0.52, grip: 2.25, clear: 0.46 },
  sportive: { name: 'Sportive', k: [1.06, 0.86, 1.02], mass: 1450, wheelR: 0.35, power: 420000, fmax: 11.5, vmax: 300, steer: 0.5, grip: 2.9, clear: 0.24 },
};
const TYPE_KEYS = Object.keys(TYPES);
const REAL_KEYS = TYPE_KEYS.filter(k => TYPES[k].file);
const MODELS = {};
async function ensureModel(t, show = false) {
  const T = TYPES[t]; if (!T.file || MODELS[t]) return;
  const el = show && document.getElementById('load2'); if (el) { el.textContent = 'Chargement : ' + T.name + '…'; el.style.display = 'block'; }
  MODELS[t] = await loadCarModel(T.file, T.len);
  if (el) el.style.display = 'none';
}
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3();
const cars = [];
const bodyCar = new Map(); // poignée Rapier → voiture

// ---------- étincelles ----------
const SPK = 600, spkPos = new Float32Array(SPK * 3), spkVel = new Float32Array(SPK * 3), spkLife = new Float32Array(SPK);
const spkGeo = new THREE.BufferGeometry(); spkGeo.setAttribute('position', new THREE.BufferAttribute(spkPos, 3));
const spkPts = new THREE.Points(spkGeo, new THREE.PointsMaterial({ color: 0xffb040, size: 0.09, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
spkPts.frustumCulled = false; scene.add(spkPts);
let spkI = 0;
function sparks(c, sx, sy, sz, sl) {
  const n = Math.min(6, 1 + sl / 6 | 0);
  for (let k = 0; k < n; k++) {
    const i = spkI++ % SPK, j = i * 3;
    spkPos[j] = c.x; spkPos[j + 1] = c.y + 0.02; spkPos[j + 2] = c.z;
    const r = 0.5 + Math.random() * 0.6;
    spkVel[j] = sx * r + (Math.random() - 0.5) * 3; spkVel[j + 1] = Math.random() * 3; spkVel[j + 2] = sz * r + (Math.random() - 0.5) * 3;
    spkLife[i] = 0.25 + Math.random() * 0.4;
  }
}
function updateSparks(dt) {
  for (let i = 0; i < SPK; i++) {
    const j = i * 3;
    if (spkLife[i] <= 0) { spkPos[j + 1] = -50; continue; }
    spkLife[i] -= dt; spkVel[j + 1] -= G * dt;
    spkPos[j] += spkVel[j] * dt; spkPos[j + 1] += spkVel[j + 1] * dt; spkPos[j + 2] += spkVel[j + 2] * dt;
    if (spkPos[j + 1] < 0.01) { spkPos[j + 1] = 0.01; spkVel[j + 1] *= -0.3; spkVel[j] *= 0.6; spkVel[j + 2] *= 0.6; }
  }
  spkGeo.attributes.position.needsUpdate = true;
}

// ---------- éclats de verre (restent au sol) ----------
const SHN = 1500, shMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.008, 0.02), new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0.2 }), SHN);
shMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); shMesh.frustumCulled = false; scene.add(shMesh); shMesh.count = 0;
const shP = new Float32Array(SHN * 3), shV = new Float32Array(SHN * 3), shRot = new Float32Array(SHN * 3), shAct = new Uint8Array(SHN);
let shI = 0; const _m4 = new THREE.Matrix4(), _e = new THREE.Euler(), _qq = new THREE.Quaternion(), _s1 = new THREE.Vector3(1, 1, 1), _col = new THREE.Color();
for (let i = 0; i < SHN; i++) { _m4.makeTranslation(0, -100, 0); shMesh.setMatrixAt(i, _m4); shMesh.setColorAt(i, _col.set(0xffffff)); }
function shard(p, vW, color) {
  const i = shI++ % SHN, j = i * 3; shMesh.count = Math.min(SHN, shI);
  shP[j] = p.x + (Math.random() - 0.5) * 0.1; shP[j + 1] = p.y; shP[j + 2] = p.z + (Math.random() - 0.5) * 0.1;
  shV[j] = vW.x * 0.7 + (Math.random() - 0.5) * 4; shV[j + 1] = Math.max(0, vW.y) + Math.random() * 3; shV[j + 2] = vW.z * 0.7 + (Math.random() - 0.5) * 4;
  shRot[j] = Math.random() * 6; shRot[j + 1] = Math.random() * 6; shRot[j + 2] = Math.random() * 6; shAct[i] = 1;
  shMesh.setColorAt(i, _col.set(color)); shMesh.instanceColor.needsUpdate = true;
}
function updateShards(dt) {
  for (let i = 0; i < SHN; i++) {
    if (!shAct[i]) continue;
    const j = i * 3;
    shV[j + 1] -= G * dt; shP[j] += shV[j] * dt; shP[j + 1] += shV[j + 1] * dt; shP[j + 2] += shV[j + 2] * dt;
    shRot[j] += shV[j] * dt * 3; shRot[j + 1] += shV[j + 2] * dt * 3;
    if (shP[j + 1] < 0.005) { shP[j + 1] = 0.005; shV[j + 1] *= -0.25; shV[j] *= 0.5; shV[j + 2] *= 0.5; if (Math.abs(shV[j + 1]) < 0.3 && Math.hypot(shV[j], shV[j + 2]) < 0.2) { shAct[i] = 2; shRot[j] = 0; shRot[j + 2] = 0; } }
    _qq.setFromEuler(_e.set(shRot[j], shRot[j + 1], shRot[j + 2]));
    _m4.compose(_v.set(shP[j], shP[j + 1], shP[j + 2]), _qq, _s1); shMesh.setMatrixAt(i, _m4);
    if (shAct[i] === 2) shAct[i] = 0; // posé : on fige
  }
  shMesh.instanceMatrix.needsUpdate = true;
}

// ---------- traces de pneus (gomme déposée au sol) ----------
const SKN = 4000, skMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), SKN);
skMesh.frustumCulled = false; skMesh.renderOrder = 1; scene.add(skMesh);
for (let i = 0; i < SKN; i++) { _m4.makeTranslation(0, -100, 0); skMesh.setMatrixAt(i, _m4); }
let skI = 0; skMesh.count = 0;
function skid(w, p, k) { // segment entre le dernier point et le nouveau
  if (!w.lastSkid || w.lastSkid.distanceToSquared(p) > 4) { w.lastSkid = p.clone(); return; }
  const a = w.lastSkid, dx = p.x - a.x, dz = p.z - a.z, len = Math.hypot(dx, dz);
  if (len < 0.25) return;
  _qq.setFromAxisAngle(UP, Math.atan2(dx, dz));
  _m4.compose(_v.set((a.x + p.x) / 2, Math.max(a.y, p.y) + 0.015, (a.z + p.z) / 2), _qq, _r.set(0.2 * (0.6 + k * 0.4), 1, len + 0.05));
  skMesh.setMatrixAt(skI++ % SKN, _m4); skMesh.instanceMatrix.needsUpdate = true; skMesh.count = Math.min(SKN, skI);
  a.copy(p);
}

// ---------- débris physiques ----------
function addDebris(body, mesh) {
  dyn.push({ body, mesh, debris: true });
  const deb = dyn.filter(o => o.debris);
  if (deb.length > 70) { const o = deb[0]; world.removeRigidBody(o.body); scene.remove(o.mesh); dyn.splice(dyn.indexOf(o), 1); }
}

// ---------- fumée ----------
const smokeTex = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const smokes = [];
function puff(p, color, size, vy, life = 2.5, opacity = 0.5) {
  let s = smokes.find(x => x.life <= 0);
  if (!s) { if (smokes.length > 300) return; s = { spr: new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, depthWrite: false, transparent: true })) }; scene.add(s.spr); smokes.push(s); }
  s.spr.material.color.set(color); s.spr.material.blending = color === 0xff8a20 ? THREE.AdditiveBlending : THREE.NormalBlending;
  s.spr.position.copy(p); s.vy = vy; s.vx = (Math.random() - 0.5) * 0.5; s.vz = (Math.random() - 0.5) * 0.5; s.size = size; s.life = s.max = life; s.op = opacity; s.spr.visible = true;
}
function updateSmoke(dt) {
  for (const s of smokes) {
    if (s.life <= 0) continue;
    s.life -= dt; const t = 1 - s.life / s.max;
    s.spr.position.x += s.vx * dt + 0.6 * dt; s.spr.position.y += s.vy * dt; s.spr.position.z += s.vz * dt;
    s.spr.scale.setScalar(s.size * (1 + t * 3)); s.spr.material.opacity = s.op * (1 - t);
    if (s.life <= 0) s.spr.visible = false;
  }
}

// ---------- rayures : peinture arrachée procédurale (shader) ----------
const NSCR = 48;
function makeScratchUniforms() {
  return { uScr: { value: Array.from({ length: NSCR }, () => new THREE.Vector4()) }, uDir: { value: Array.from({ length: NSCR }, () => new THREE.Vector4()) }, uN: { value: 0 } };
}
function scratchable(mat, U, metal = [0.66, 0.67, 0.69]) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aRest;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = aRest;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest; uniform vec4 uScr[${NSCR}]; uniform vec4 uDir[${NSCR}]; uniform int uN;
float h11(float x){ return fract(sin(x*12.9898)*43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float gScr = 0.0, gPrim = 0.0;
for (int i = 0; i < ${NSCR}; i++) {
  if (i >= uN) break;
  vec3 r = vRest - uScr[i].xyz; float d = length(r), rad = uScr[i].w;
  if (d > rad) continue;
  vec3 dir = uDir[i].xyz; float al = dot(r, dir); vec3 pp = r - al * dir;
  float pl = dot(pp, normalize(cross(dir, vec3(0.31, 0.77, 0.55)))) ;
  float fi = float(i) * 7.13;
  float fall = 1.0 - smoothstep(rad * 0.3, rad, d);
  float k = uDir[i].w * fall;
  // plus la rayure est forte, plus il y a de stries (vernis → sous-couche → métal)
  float lane = floor(pl * 220.0 + fi);
  float on = step(1.0 - 0.45 * k, h11(lane)) * step(abs(al), rad * (0.25 + 0.75 * h11(lane + 3.1)));
  float lane2 = floor(pl * 60.0 + fi);
  float wide = step(0.93 - 0.2 * k, h11(lane2 + 9.0)) * step(abs(al), rad * 0.6 * h11(lane2 + 1.7));
  gScr = max(gScr, on * smoothstep(0.15, 0.6, k) + wide * smoothstep(0.45, 0.9, k));
  gPrim = max(gPrim, step(0.7, h11(floor(pl * 90.0 + fi + 5.0))) * step(abs(al), rad * 0.8) * smoothstep(0.1, 0.5, k) * 0.45);
}
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.55 + vec3(0.16), gPrim);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${metal.join(',')}), gScr);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, max(gPrim, gScr));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.9, gScr);');
    if (sh.fragmentShader.includes('#include <lights_physical_fragment>'))
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - max(gScr, gPrim);\n#endif');
  };
  return mat;
}

function shapeVerts(geo, fn) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); fn(v); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); return geo;
}

class Car {
  constructor(x, z, yaw, color, player = false, type = 'berline') {
    const T = TYPES[type]; let k;
    this.type = type; this.real = !!T.file;
    if (this.real) { // dimensions, garde au sol et roues lues sur le vrai modèle
      const M = this.model = MODELS[type], wf = M.wheels.fl || M.wheels.fr;
      const clear = Math.max(0.18, (wf ? wf.r : 0.32) * 0.62);
      const track = Math.max(...Object.values(M.wheels).map(w => Math.abs(w.pos.x) + w.width / 2)) * 2 + 0.08; // largeur de caisse sans les rétroviseurs
      k = [Math.min(M.dims.x, track) / 1.8, (M.dims.y - clear) / 1.15, M.dims.z / 4.4];
      this.clear = clear; this.wheelR = wf ? wf.r : 0.32;
    } else k = T.k;
    this.k = k;
    const s = this.s = { ...T, L: 4.4, W: 1.8, wheelR: this.real ? this.wheelR : T.wheelR }, bodyY = this.bodyY = 0.43 * k[1] + (this.real ? this.clear : T.clear);
    this.player = player;
    const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
    this.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, bodyY + 0.1, z).setRotation(q)
      .setAngularDamping(0.08).setCcdEnabled(true).setCanSleep(false));
    this.colLow = world.createCollider(R.ColliderDesc.cuboid(s.W / 2 * k[0], 0.28 * k[1], s.L / 2 * k[2]).setTranslation(0, -0.05 * k[1], 0).setMass(s.mass * 0.85).setFriction(0.45).setRestitution(0), this.body);
    this.colCab = world.createCollider(R.ColliderDesc.cuboid(s.W * 0.4 * k[0], 0.22 * k[1], 0.85 * k[2]).setTranslation(0, 0.47 * k[1], -0.2 * k[2]).setMass(s.mass * 0.15).setFriction(0.45).setRestitution(0), this.body);
    this.colLow.setCollisionGroups(CAR_GROUP); this.colCab.setCollisionGroups(CAR_GROUP);
    bodyCar.set(this.body.handle, this);
    const vc = this.vc = world.createVehicleController(this.body);
    vc.indexUpAxis = 1; vc.setIndexForwardAxis = 2;
    const rest = 0.3;
    const BASEW = [[0.78, 1.35], [-0.78, 1.35], [0.78, -1.35], [-0.78, -1.35]];
    const MW = this.real ? this.model.wheels : null;
    const wpos = MW ? ['fl', 'fr', 'rl', 'rr'].map((c, i) => MW[c] ? [MW[c].pos.x, MW[c].pos.z] : [BASEW[i][0] * k[0], BASEW[i][1] * k[2]]) : null;
    this.wheelDefs = (wpos || BASEW).map(([wx, wz], i) => {
      if (!wpos) { wx *= k[0]; wz *= k[2]; }
      const conY = s.wheelR + rest - bodyY;
      vc.addWheel({ x: wx, y: conY, z: wz }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, rest, s.wheelR);
      vc.setWheelSuspensionStiffness(i, 32); vc.setWheelSuspensionCompression(i, 2.4); vc.setWheelSuspensionRelaxation(i, 3.0);
      vc.setWheelMaxSuspensionTravel(i, 0.25); vc.setWheelMaxSuspensionForce(i, s.mass * 40);
      vc.setWheelFrictionSlip(i, s.grip); vc.setWheelSideFrictionStiffness(i, 1.0);
      return { x: wx, z: wz, conY, front: wz > 0, rot: 0 };
    });
    // volumes des pneus : ils accrochent bordures et trottoirs (les roues du contrôleur sont des rayons invisibles)
    this.tireCols = this.wheelDefs.map(w => {
      const r = s.wheelR, hy = r * 0.55;
      return world.createCollider(R.ColliderDesc.cuboid(0.11, hy, r * 0.85).setTranslation(w.x * 0.98, -bodyY + 0.16 + hy, w.z).setMass(0).setFriction(0.7).setRestitution(0.05).setCollisionGroups(CAR_GROUP), this.body);
    });
    this.steer = 0; this.thr = 0; this.brk = 0; this.speed = 0; this.reverse = false; this.damage = 0;
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: !player };
    this.lastV = new THREE.Vector3();
    this.curPos = new THREE.Vector3(x, bodyY, z); this.prevPos = this.curPos.clone();
    this.curQuat = q.clone(); this.prevQuat = q.clone();
    this.paintColor = color;
    this.buildMesh(color);
    cars.push(this);
  }

  // vraie voiture : pièces du modèle (déjà sur-maillées), matériaux propres à cette voiture
  buildReal(color) {
    const M = this.model, by = this.bodyY;
    this.mesh = new THREE.Group(); scene.add(this.mesh);
    this.scrU = makeScratchUniforms(); this.scrNext = 0;
    const mats = new Map();
    const matFor = src => {
      if (mats.has(src)) return mats.get(src);
      let m; const n = src.name || '';
      if (/body/i.test(n)) { m = new THREE.MeshPhysicalMaterial({ color, map: src.map || null, normalMap: src.normalMap || null, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }); scratchable(m, this.scrU); }
      else if (/transp?e?rent/i.test(n)) { m = src.clone(); m.transparent = true; m.opacity = 0.32; m.depthWrite = false; m.side = THREE.DoubleSide; m.color = new THREE.Color(0x9fb0bf); }
      else if (/bottom/i.test(n)) { m = src.clone(); scratchable(m, this.scrU, [0.42, 0.42, 0.43]); }
      else m = src.clone();
      mats.set(src, m); return m;
    };
    this.parts = []; this.byName = {};
    const OPT = { capot: { mass: 16, hp: 9 }, coffre: { mass: 12, hp: 9 }, 'pare-chocsAv': { mass: 9, hp: 6 }, 'pare-chocsAr': { mass: 9, hp: 6 }, porteG: { mass: 22, hp: 11 }, porteD: { mass: 22, hp: 11 }, porteArG: { mass: 20, hp: 11 }, porteArD: { mass: 20, hp: 11 } };
    const GL = new Set(['pare-brise', 'vitreG', 'vitreD', 'lunette', 'vitres', 'phares', 'feux']);
    let swMesh = null;
    for (const p of M.parts) {
      const geo = p.geo.clone(); geo.translate(0, -by, 0);
      if (p.key === 'volant') { swMesh = new THREE.Mesh(geo, matFor(p.mat)); continue; }
      const rest = Float32Array.from(geo.attributes.position.array);
      geo.setAttribute('aRest', new THREE.BufferAttribute(rest.slice(), 3));
      const opt = { ...(OPT[p.key] || {}), glass: GL.has(p.key) };
      let mat = matFor(p.mat); if (opt.glass) mat = mat.clone();
      const m = new THREE.Mesh(geo, mat); m.castShadow = ['caisse', 'capot', 'coffre', 'pare-chocsAv', 'pare-chocsAr'].includes(p.key) || p.key.startsWith('porte'); m.receiveShadow = !opt.glass; this.mesh.add(m);
      geo.computeBoundingBox(); const center = geo.boundingBox.getCenter(new THREE.Vector3());
      let name = p.key, n = 2; while (this.byName[name]) name = p.key + n++;
      const part = { name, key: p.key, mesh: m, rest, center, mass: opt.mass || 0, hp: opt.hp || 0, hp0: opt.hp || 0, glass: opt.glass, attached: true, cracked: false, c0: mat.color.getHex(), o0: mat.opacity };
      this.parts.push(part); this.byName[name] = part;
    }
    // roues du modèle
    this.wheels = this.wheelDefs.map((w, i) => {
      const g = new THREE.Group(), src = M.wheels[['fl', 'fr', 'rl', 'rr'][i]];
      if (src) for (const x of src.geos) { const wm = new THREE.Mesh(x.g, x.mat); wm.castShadow = true; g.add(wm); }
      this.mesh.add(g); return g;
    });
    // volant du modèle, tourné autour de son centre
    this.steerPos = M.steer.clone(); this.steerPos.y -= by;
    const piv = new THREE.Group(); piv.position.copy(this.steerPos); piv.rotation.x = -0.35; this.mesh.add(piv);
    this.steeringWheel = new THREE.Group(); piv.add(this.steeringWheel);
    if (swMesh) { swMesh.geometry.translate(-this.steerPos.x, -this.steerPos.y, -this.steerPos.z); swMesh.rotation.x = 0.35; this.steeringWheel.add(swMesh); }
    this.buildRealInterior();
  }

  buildRealInterior() {
    const g = new THREE.Group(); this.mesh.add(g); this.interior = g;
    const sw = this.steerPos, hw = this.model.dims.x / 2;
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.85, side: THREE.DoubleSide });
    const bagGeo = r => shapeVerts(new THREE.SphereGeometry(r, 28, 20), v => { const n = Math.sin(v.x * 40) * Math.sin(v.y * 37) * Math.sin(v.z * 43); v.multiplyScalar(1 + n * 0.035); });
    const mk = (geo, pos, scl) => { const m = new THREE.Mesh(geo, bagMat); m.position.copy(pos); m.userData.base = pos.clone(); m.userData.scl = scl; m.scale.setScalar(0.001); m.visible = false; m.userData.t = -1; g.add(m); return m; };
    this.bags = {
      driver: mk(bagGeo(0.3), new THREE.Vector3(sw.x, sw.y + 0.02, sw.z - 0.14), new THREE.Vector3(1, 0.9, 0.5)),
      pass: mk(bagGeo(0.36), new THREE.Vector3(-sw.x, sw.y + 0.08, sw.z + 0.06), new THREE.Vector3(1, 0.85, 0.75)),
      curtainG: mk(new THREE.BoxGeometry(0.06, 0.38, 1.6, 1, 6, 16), new THREE.Vector3(hw - 0.16, sw.y + 0.3, sw.z - 0.55), new THREE.Vector3(1, 1, 1)),
      curtainD: mk(new THREE.BoxGeometry(0.06, 0.38, 1.6, 1, 6, 16), new THREE.Vector3(-hw + 0.16, sw.y + 0.3, sw.z - 0.55), new THREE.Vector3(1, 1, 1)),
    };
    const dg = new THREE.Group(); this.mesh.add(dg); this.buildDriver(dg);
    this.driver.pelvis.position.set(sw.x, sw.y - 0.4, sw.z - 0.52);
  }


  buildMesh(color) {
    if (this.real) return this.buildReal(color);
    const s = this.s, L = s.L, W = s.W;
    this.mesh = new THREE.Group(); scene.add(this.mesh);
    const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.5, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0x1a2430, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7 });
    this.scrU = makeScratchUniforms(); this.scrNext = 0;
    scratchable(paint, this.scrU); scratchable(dark, this.scrU, [0.42, 0.42, 0.43]);
    const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d8, emissiveIntensity: 1.2 });
    const tail = new THREE.MeshStandardMaterial({ color: 0x600000, emissive: 0xff1a10, emissiveIntensity: 0.8 });
    // caisse basse : capot qui plonge, coins arrondis
    const lower = shapeVerts(new THREE.BoxGeometry(W, 0.66, L, 18, 9, 48).translate(0, -0.1, 0), v => {
      const zn = v.z / (L / 2); v.x *= 1 - 0.09 * zn ** 8;
      const t = (v.y + 0.43) / 0.66; // 0 bas → 1 haut
      if (v.z > 0.9) v.y -= (v.z - 0.9) * 0.16 * t;
      if (v.z < -1.6) v.y -= (-1.6 - v.z) * 0.12 * t;
      if (t < 0.15) v.x *= 0.96;
    });
    const topY = z => 0.23 - (z > 0.9 ? (z - 0.9) * 0.16 : 0) - (z < -1.6 ? (-1.6 - z) * 0.12 : 0); // dessus de caisse
    const halfX = z => (W / 2) * (1 - 0.09 * (z / (L / 2)) ** 8);
    // panneau qui épouse le dessus de caisse (capot, coffre)
    const topPanel = (z0, z1, inset) => shapeVerts(new THREE.BoxGeometry(1, 0.025, 1, 14, 1, 16), v => {
      const z = z0 + (v.z + 0.5) * (z1 - z0); v.x = v.x * 2 * (halfX(z) - inset); v.y = topY(z) + 0.016 + v.y; v.z = z;
    });
    const beam = (a, b, t) => { // montant entre deux points
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
      const g = new THREE.BoxGeometry(t, len, t * 1.6, 1, 8, 1);
      const q = new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize());
      g.applyQuaternion(q); const c = A.add(B).multiplyScalar(0.5); g.translate(c.x, c.y, c.z); return g;
    };
    const quad = (p00, p10, p01, p11, nu = 8, nv = 6) => { // vitre (grille déformable)
      const g = new THREE.PlaneGeometry(1, 1, nu, nv), P = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
      const a = new THREE.Vector3(...p00), b = new THREE.Vector3(...p10), c = new THREE.Vector3(...p01), d = new THREE.Vector3(...p11);
      for (let i = 0; i < P.count; i++) {
        const u = uv.getX(i), w = uv.getY(i);
        v.copy(a).multiplyScalar((1 - u) * (1 - w)).addScaledVector(b, u * (1 - w)).addScaledVector(c, (1 - u) * w).addScaledVector(d, u * w);
        P.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals(); return g;
    };
    this.parts = []; this.byName = {};
    const K = this.k;
    const add = (name, geo, mat, opt = {}) => {
      geo.scale(K[0], K[1], K[2]); geo.computeVertexNormals();
      const rest = Float32Array.from(geo.attributes.position.array);
      geo.setAttribute('aRest', new THREE.BufferAttribute(rest.slice(), 3));
      if (opt.glass) mat = mat.clone();
      const m = new THREE.Mesh(geo, mat); m.castShadow = !opt.noShadow; m.receiveShadow = true; this.mesh.add(m);
      geo.computeBoundingBox(); const center = geo.boundingBox.getCenter(new THREE.Vector3());
      const part = { name, mesh: m, rest, center, mass: opt.mass || 0, hp: opt.hp || 0, hp0: opt.hp || 0, glass: !!opt.glass, attached: true, cracked: false, c0: mat.color.getHex(), o0: mat.opacity };
      this.parts.push(part); this.byName[name] = part; return part;
    };
    add('caisse', lower, paint);
    // structure d'habitacle : toit + montants A/B/C
    add('toit', new THREE.BoxGeometry(W * 0.74, 0.05, 1.05, 14, 1, 14).translate(0, 0.7, -0.195), paint);
    for (const sx of [1, -1]) {
      add('montantA' + sx, beam([sx * 0.72, 0.23, 0.8], [sx * 0.63, 0.7, 0.31], 0.07), paint);
      add('montantB' + sx, beam([sx * 0.78, 0.23, -0.2], [sx * 0.66, 0.7, -0.2], 0.08), paint);
      add('montantC' + sx, beam([sx * 0.76, 0.23, -1.0], [sx * 0.64, 0.7, -0.7], 0.1), paint);
    }
    // vitres
    const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0x223040, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
    add('pare-brise', quad([-0.66, 0.24, 0.8], [0.66, 0.24, 0.8], [-0.6, 0.69, 0.32], [0.6, 0.69, 0.32], 10, 8), glassMat(), { glass: true, noShadow: true });
    add('lunette', quad([0.68, 0.24, -1.0], [-0.68, 0.24, -1.0], [0.6, 0.69, -0.7], [-0.6, 0.69, -0.7], 10, 6), glassMat(), { glass: true, noShadow: true });
    for (const sx of [1, -1]) {
      add('vitreAv' + sx, quad([sx * 0.77, 0.25, 0.76], [sx * 0.78, 0.25, -0.17], [sx * 0.66, 0.67, 0.28], [sx * 0.67, 0.67, -0.17], 8, 5), glassMat(), { glass: true, noShadow: true });
      add('vitreAr' + sx, quad([sx * 0.78, 0.25, -0.23], [sx * 0.76, 0.25, -0.96], [sx * 0.67, 0.67, -0.23], [sx * 0.65, 0.67, -0.68], 8, 5), glassMat(), { glass: true, noShadow: true });
    }
    // panneaux détachables
    add('capot', topPanel(0.95, L / 2 - 0.1, 0.06), paint, { mass: 16, hp: 9 });
    add('coffre', topPanel(-L / 2 + 0.12, -1.08, 0.08), paint, { mass: 12, hp: 9 });
    for (const sx of [1, -1]) {
      add('porte' + (sx > 0 ? 'G' : 'D'), shapeVerts(new THREE.BoxGeometry(0.035, 0.52, 0.86, 1, 8, 14), v => { v.x += sx * (W / 2 + 0.004); v.y -= 0.12; v.z += 0.3; }), paint, { mass: 22, hp: 11 });
      add('porteAr' + (sx > 0 ? 'G' : 'D'), shapeVerts(new THREE.BoxGeometry(0.035, 0.52, 0.78, 1, 8, 12), v => { v.x += sx * (W / 2 + 0.004); v.y -= 0.12; v.z -= 0.6; }), paint, { mass: 20, hp: 11 });
    }
    add('pare-chocsAv', new THREE.BoxGeometry(W * 0.98, 0.2, 0.18, 16, 2, 2).translate(0, -0.33, L / 2 - 0.01), dark, { mass: 9, hp: 6 });
    add('pare-chocsAr', new THREE.BoxGeometry(W * 0.98, 0.2, 0.18, 16, 2, 2).translate(0, -0.33, -L / 2 + 0.01), dark, { mass: 9, hp: 6 });
    add('calandre', new THREE.BoxGeometry(W * 0.62, 0.2, 0.05, 8, 2, 1).translate(0, -0.1, L / 2 + 0.005), dark);
    for (const sx of [1, -1]) {
      add('phare' + sx, new THREE.BoxGeometry(0.34, 0.12, 0.06, 3, 1, 1).translate(sx * 0.6, 0.02, L / 2 - 0.03), head, { glass: true });
      add('feu' + sx, new THREE.BoxGeometry(0.3, 0.12, 0.06, 3, 1, 1).translate(sx * 0.66, 0.08, -L / 2 + 0.03), tail, { glass: true });
    }
    // compartiment moteur (visible si le capot s'arrache)
    const eng = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.8), new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.6, roughness: 0.5 }));
    eng.position.set(0, -0.02 * K[1], 1.45 * K[2]); eng.scale.set(K[0], K[1], K[2]); this.mesh.add(eng);
    this.buildInterior();
    // roues
    const tire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
    const rim = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.25 });
    this.wheels = this.wheelDefs.map(w => {
      const g = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(s.wheelR, s.wheelR, 0.24, 24).rotateZ(Math.PI / 2), tire);
      const r = new THREE.Mesh(new THREE.CylinderGeometry(s.wheelR * 0.62, s.wheelR * 0.62, 0.25, 10).rotateZ(Math.PI / 2), rim);
      t.castShadow = true; g.add(t, r); this.mesh.add(g); return g;
    });
  }

  buildInterior() {
    const g = new THREE.Group(); this.mesh.add(g); this.interior = g; g.scale.set(...this.k);
    const fab = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.95 });
    const plast = new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.6 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x34363a, roughness: 0.9, side: THREE.BackSide });
    const head = new THREE.MeshStandardMaterial({ color: 0x8a8780, roughness: 1, side: THREE.DoubleSide });
    const box = (sx, sy, sz, x, y, z, m, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); b.rotation.x = rx; g.add(b); return b; };
    // baquet intérieur (garnitures de portes + plancher), caché dans la caisse vu de dehors
    box(1.62, 0.6, 1.95, 0, -0.06, -0.12, trim);
    const hl = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0), head); hl.rotation.x = Math.PI / 2; hl.position.set(0, 0.67, -0.2); g.add(hl); // ciel de toit
    box(1.5, 0.22, 0.34, 0, 0.12, 0.66, plast, -0.2); // tableau de bord
    box(0.46, 0.07, 0.12, 0.36, 0.25, 0.6, plast); // bloc compteurs
    box(0.22, 0.3, 0.5, 0, -0.18, 0.25, plast); // console centrale
    for (const sx of [0.36, -0.36]) { // sièges avant
      box(0.5, 0.12, 0.5, sx, -0.2, -0.16, fab);
      box(0.5, 0.62, 0.11, sx, 0.12, -0.44, fab, -0.2);
      box(0.26, 0.15, 0.09, sx, 0.52, -0.52, fab, -0.2); // appui-tête
    }
    box(1.3, 0.12, 0.45, 0, -0.2, -0.95, fab); box(1.3, 0.55, 0.1, 0, 0.08, -1.13, fab, -0.2); // banquette
    // volant (conducteur à gauche, x > 0)
    const wheel = new THREE.Group(); wheel.position.set(0.36, 0.2, 0.28); wheel.rotation.x = -0.5; g.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.018, 8, 28), plast));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 16).rotateX(Math.PI / 2), plast); wheel.add(hub);
    for (const a of [0, 2.1, 4.2]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.015), plast); s.rotation.z = a; s.position.set(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0); wheel.add(s); }
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.35), plast); col.position.set(0.36, 0.13, 0.44); col.rotation.x = 1.05; g.add(col);
    this.steeringWheel = wheel;
    // airbags (repliés) : tissu blanc, gonflage en ~30 ms puis dégonflage
    const bagMat = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.85, side: THREE.DoubleSide });
    const bagGeo = r => shapeVerts(new THREE.SphereGeometry(r, 28, 20), v => { const n = Math.sin(v.x * 40) * Math.sin(v.y * 37) * Math.sin(v.z * 43); v.multiplyScalar(1 + n * 0.035); });
    const mk = (geo, pos, scl) => { const m = new THREE.Mesh(geo, bagMat); m.position.copy(pos); m.userData.base = pos.clone(); m.userData.scl = scl; m.scale.setScalar(0.001); m.visible = false; g.add(m); return m; };
    this.bags = {
      driver: mk(bagGeo(0.3), new THREE.Vector3(0.36, 0.28, 0.1), new THREE.Vector3(1, 0.9, 0.5)),
      pass: mk(bagGeo(0.36), new THREE.Vector3(-0.36, 0.32, 0.34), new THREE.Vector3(1, 0.85, 0.75)),
      curtainG: mk(new THREE.BoxGeometry(0.06, 0.38, 1.6, 1, 6, 16), new THREE.Vector3(0.7, 0.46, -0.35), new THREE.Vector3(1, 1, 1)),
      curtainD: mk(new THREE.BoxGeometry(0.06, 0.38, 1.6, 1, 6, 16), new THREE.Vector3(-0.7, 0.46, -0.35), new THREE.Vector3(1, 1, 1)),
    };
    for (const b of Object.values(this.bags)) { b.userData.t = -1; }
    const dg = new THREE.Group(); this.mesh.add(dg); this.buildDriver(dg);
  }

  // conducteur articulé : bassin → torse → cou → tête, épaules → bras → avant-bras, jambes
  buildDriver(g) {
    const skin = new THREE.MeshStandardMaterial({ color: 0xc99a7a, roughness: 0.7 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0x2b3f63, roughness: 0.9 });
    const jean = new THREE.MeshStandardMaterial({ color: 0x23293a, roughness: 0.95 });
    const shoe = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.9 });
    const belt = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
    const cap = (r, len, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), m); // dans l'habitacle : pas d'ombre portée
    const grp = (parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); return o; };
    const D = {};
    D.pelvis = grp(g, 0.36 * this.k[0], -0.1 * this.k[1], -0.22 * this.k[2]);
    const hips = cap(0.13, 0.16, jean); hips.rotation.z = Math.PI / 2; D.pelvis.add(hips);
    for (const sx of [1, -1]) { // jambes : cuisses vers l'avant, tibias vers les pédales
      const th = grp(D.pelvis, sx * 0.1, 0, 0); th.rotation.x = Math.PI / 2 - 0.12;
      const t = cap(0.075, 0.32, jean); t.position.y = 0.2; th.add(t);
      const kn = grp(th, 0, 0.42, 0); kn.rotation.x = 1.25;
      const sh = cap(0.06, 0.32, jean); sh.position.y = 0.2; kn.add(sh);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.24), shoe); f.position.set(0, 0.42, 0.06); kn.add(f);
    }
    D.torso = grp(D.pelvis, 0, 0.06, 0); D.torso.userData.rest = -0.22;
    const chest = cap(0.16, 0.26, shirt); chest.scale.set(1.15, 1, 0.75); chest.position.y = 0.24; D.torso.add(chest);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.02), belt); sb.position.set(-0.01, 0.26, 0.13); sb.rotation.z = -0.55; D.torso.add(sb); // ceinture
    D.neck = grp(D.torso, 0, 0.47, 0.0); D.neck.userData.rest = 0.12;
    const nk = cap(0.05, 0.06, skin); nk.position.y = 0.04; D.neck.add(nk);
    D.head = grp(D.neck, 0, 0.16, 0.02);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), skin); hd.scale.set(0.9, 1.1, 1); D.head.add(hd);
    const hr = new THREE.Mesh(new THREE.SphereGeometry(0.105, 20, 12, 0, Math.PI * 2, 0, 1.4), hair); hr.scale.set(0.92, 1.1, 1.02); hr.position.set(0, 0.012, -0.01); hr.rotation.x = -0.35; D.head.add(hr);
    for (const sx of [0.035, -0.035]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), belt); e.position.set(sx, 0.02, 0.092); D.head.add(e); }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.04, 6), skin); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.005, 0.105); D.head.add(nose);
    D.headMeshes = [hd, hr, nk, nose];
    D.arms = [];
    for (const sx of [1, -1]) { // bras : mains sur le volant
      const shd = grp(D.torso, sx * 0.21, 0.4, 0); shd.userData.rest = new THREE.Euler(-1.0, 0, -sx * 0.1);
      const ua = cap(0.05, 0.22, shirt); ua.position.y = -0.15; shd.add(ua);
      const el = grp(shd, 0, -0.3, 0); el.userData.rest = -0.45;
      const fa = cap(0.042, 0.2, skin); fa.position.y = -0.13; el.add(fa);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skin); hand.position.y = -0.27; el.add(hand);
      D.arms.push({ shd, el, sx });
    }
    D.st = { tp: 0, tr: 0, tpv: 0, trv: 0, hp: 0, hr: 0, hy: 0, hpv: 0, hrv: 0, hyv: 0, flail: 0, ko: 0 };
    this.driver = D;
  }

  // réponse du corps : torse retenu par la ceinture, tête qui fouette sur le cou, airbag qui amortit
  updateDriver(a, dt) {
    const D = this.driver, s = D.st, bag = this.bags.driver.userData.t >= 0 && this.bags.driver.userData.t < 1.4;
    const ko = s.ko > 0 ? 0.3 : 1; // inconscient : muscles relâchés
    // le buste garde sa vitesse quand la voiture freine net : ω = Δv / bras de levier (~0,5 m)
    // muscles ≈ ressort raide (1 g de freinage = ~0,1 rad), ceinture = butée à ~0,45 rad
    const tpv0 = s.tpv, trv0 = s.trv;
    // ceinture élastique : mou jusqu'à 0,25 rad puis sangle qui s'étire (raide) jusqu'à ~0,55
    const belted = !this.player || belt;
    const beltF = belted && s.tp > 0.25 ? -(s.tp - 0.25) * 1600 - Math.max(0, s.tpv) * 25 : 0;
    const kS = belted ? 200 : 30, cS = belted ? 17 : 4; // sans ceinture, les bras ne retiennent presque rien
    s.tpv += (-a.z / 0.65 - s.tp * kS * ko - s.tpv * cS + beltF) * dt;
    s.trv += (a.x / 0.65 - s.tr * 200 * ko - s.trv * 17 - (Math.abs(s.tr) > 0.3 ? (s.tr - Math.sign(s.tr) * 0.3) * 900 : 0)) * dt;
    s.tpv = THREE.MathUtils.clamp(s.tpv, -30, 30); s.trv = THREE.MathUtils.clamp(s.trv, -30, 30);
    s.tp += s.tpv * dt; s.tr += s.trv * dt;
    const tpMax = belted ? 0.65 : 1.0; // sans ceinture : le buste va jusqu'au volant
    if (s.tp > tpMax * 0.9) s.peak = Math.max(s.peak || 0, s.tpv);
    if (s.tp > tpMax) {
      if (!belted && s.tpv > 6 && !this.ejected) {
        const ws = this.parts.find(p => p.key === 'pare-brise' || p.name === 'pare-brise');
        if (ws && ws.attached && s.tpv > 9) this.shatter(ws, this.preV); // la tête traverse le pare-brise
        if ((!ws || !ws.attached) && s.tpv > 11) spawnRagdoll(this, this.preV);
        else if (ws && ws.attached && !ws.cracked) this.crack(ws, ws.center);
      }
      s.tp = tpMax; s.tpv = Math.min(0, s.tpv) - (belted ? 0 : 2);
    }
    if (s.tp < -0.12) { s.tp = -0.12; s.tpv = Math.abs(s.tpv) * 0.3; } // dossier
    if (Math.abs(s.tr) > 0.6) { s.tr = Math.sign(s.tr) * 0.6; s.trv = 0; }
    const tAcc = (s.tpv - tpv0) / dt, rAcc = (s.trv - trv0) / dt; // le buste freiné par la ceinture fouette la tête
    // tête : cou plus souple → coup du lapin, puis rebond vers l'appui-tête
    const gravKo = s.ko > 0 ? 6 : 0; // tête qui tombe
    s.hpv += (-a.z / 0.25 * 0.3 - tAcc * 0.9 - s.hp * 120 * ko - s.hpv * 9 + gravKo) * dt;
    s.hrv += (a.x / 0.25 * 0.3 - rAcc * 0.9 - s.hr * 120 * ko - s.hrv * 9) * dt;
    s.hyv += (-a.x * 0.02 - s.hy * 60 - s.hyv * 8) * dt;
    s.hpv = THREE.MathUtils.clamp(s.hpv, -60, 60); s.hrv = THREE.MathUtils.clamp(s.hrv, -60, 60);
    s.hp += s.hpv * dt; s.hr += s.hrv * dt; s.hy += s.hyv * dt;
    const hpMax = bag ? 0.3 : 1.0; // l'airbag arrête la tête ; sans lui, le menton touche la poitrine
    if (s.hp > hpMax) { s.hp = hpMax; s.hpv = -Math.abs(s.hpv) * (bag ? 0.25 : 0.4); }
    if (s.hp < -0.55) { s.hp = -0.55; s.hpv = Math.abs(s.hpv) * 0.3; } // appui-tête
    if (Math.abs(s.hr) > 0.75) { s.hr = Math.sign(s.hr) * 0.75; s.hrv *= -0.3; }
    s.hy = THREE.MathUtils.clamp(s.hy, -0.5, 0.5);
    const jolt = Math.hypot(a.x, a.z) / 250; // bras projetés par le choc
    if (jolt > 0.35) s.flail = Math.min(1, s.flail + jolt * 0.2);
    s.flail = Math.max(0, s.flail - dt * (s.ko > 0 ? 0.05 : 1.2));
    if (Math.hypot(a.x, a.y, a.z) > 420) { if (s.ko <= 0 && this.player) koMsg(); s.ko = 8; } // > ~43 g : perte de connaissance
    if (s.ko > 0) s.ko -= dt;
    if (this.gesture > 0) this.gesture -= dt;
    D.torso.rotation.set(D.torso.userData.rest + s.tp, 0, -s.tr);
    let look = s.hy;
    if (this.ai && this.ai.lookAt) { const to = _v.copy(this.ai.lookAt).sub(this.curPos).applyQuaternion(_q.copy(this.curQuat).invert()); look = THREE.MathUtils.clamp(Math.atan2(to.x, to.z), -1.4, 1.4); }
    else if (this.ai && (this.ai.anger > 0.45 || this.ai.mode === 'stopped') && player) { // tourne la tête vers le fautif
      const to = _v.copy(player.curPos).sub(this.curPos).applyQuaternion(_q.copy(this.curQuat).invert()); look = THREE.MathUtils.clamp(Math.atan2(to.x, to.z), -1.3, 1.3);
    }
    D.neck.rotation.set(D.neck.userData.rest + s.hp + (s.ko > 0 ? 0.5 : 0), look, -s.hr);
    for (const A of D.arms) {
      const r = A.shd.userData.rest, f = s.flail;
      if (this.ai && this.ai.phoneT > 0 && A === D.arms[0]) { A.shd.rotation.set(-2.3, 0, 0.55); A.el.rotation.x = -2.3; continue; } // au téléphone, main à l'oreille
      if (this.gesture > 0 && A === D.arms[0]) { A.shd.rotation.set(-2.7 + Math.sin(simStep * 0.35) * 0.25, 0, 0.35); A.el.rotation.x = -0.5; continue; }
      A.shd.rotation.set(r.x - f * 0.9 + (s.ko > 0 ? 0.9 : 0), 0, r.z + A.sx * f * 0.6 - s.tr * 0.5);
      A.el.rotation.x = A.el.userData.rest + f * 0.8 + (s.ko > 0 ? 0.6 : 0);
    }
  }

  // déclenche un airbag (le calculateur décide en ~15 ms)
  fireBag(name) {
    const b = this.bags[name]; if (b.userData.t >= 0) return;
    netEvent(this, { t: 'bag', b: name });
    b.userData.t = 0; b.visible = true;
    if (this.player) { airbagSound(); this.dust = 3; }
  }

  updateBags(dt) {
    for (const b of Object.values(this.bags)) {
      const u = b.userData; if (u.t < 0) continue;
      u.t += dt;
      // 0→30 ms : gonflage explosif ; 30→150 ms : plein ; puis vidange par les évents (reste pendu, mou)
      const inflate = Math.min(1, u.t / 0.03), defl = u.t < 0.15 ? 1 : Math.max(0.35, 1 - (u.t - 0.15) * 0.9);
      const k = inflate * defl;
      b.scale.set(u.scl.x * Math.max(0.001, k), u.scl.y * Math.max(0.001, k * (u.t > 0.15 ? 0.85 + 0.15 * defl : 1)), u.scl.z * Math.max(0.001, k));
      b.position.copy(u.base); if (u.t > 0.15) b.position.y -= (1 - defl) * 0.12;
    }
  }

  // enfonce la carrosserie : p = point d'impact (repère voiture), d = direction de poussée (unitaire), amt = profondeur (m)
  deform(p, d, amt, rLat) {
    netEvent(this, { t: 'def', p: [r3(p.x), r3(p.y), r3(p.z)], d: [r3(d.x), r3(d.y), r3(d.z)], a: r3(amt), r: r3(rLat) });
    const depthK = amt * 1.6 + 0.35, inner = rLat * 0.45;
    for (const part of this.parts) {
      if (!part.attached) continue;
      const pos = part.mesh.geometry.attributes.position, a = pos.array, rest = part.rest;
      let changed = false, maxD = part.maxDisp || 0;
      for (let i = 0; i < a.length; i += 3) {
        const rx = a[i] - p.x, ry = a[i + 1] - p.y, rz = a[i + 2] - p.z;
        const along = rx * d.x + ry * d.y + rz * d.z;
        const lx = rx - along * d.x, ly = ry - along * d.y, lz = rz - along * d.z;
        const lat = Math.sqrt(lx * lx + ly * ly + lz * lz);
        if (lat > rLat) continue;
        let wl = lat < inner ? 1 : 1 - (lat - inner) / (rLat - inner); wl = wl * wl * (3 - 2 * wl);
        const m = amt * wl * Math.exp(-Math.max(0, along + 0.05) / depthK);
        if (m < 0.002) continue;
        // plis de tôle : bruit déterministe selon la position de repos
        const ox = rest[i], oy = rest[i + 1], oz = rest[i + 2];
        const h = Math.sin(ox * 4.1 + oy * 2.7 + oz * 3.9) * Math.sin(ox * 2.3 - oz * 3.7 + oy * 1.9);
        let nx = a[i] + d.x * m + h * m * 0.07, ny = a[i + 1] + d.y * m + h * m * 0.12, nz = a[i + 2] + d.z * m + h * m * 0.07;
        const dx = nx - ox, dy = ny - oy, dz = nz - oz, dl = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dl > 1.2) { const k = 1.2 / dl; nx = ox + dx * k; ny = oy + dy * k; nz = oz + dz * k; }
        a[i] = nx; a[i + 1] = ny; a[i + 2] = nz; changed = true;
        const dd = Math.min(dl, 1.2); if (dd > maxD) maxD = dd;
      }
      part.maxDisp = maxD;
      if (changed) { pos.needsUpdate = true; part.mesh.geometry.computeVertexNormals(); part.mesh.geometry.computeBoundingSphere();
        (this.defLog || (this.defLog = [])).push({ step: simStep, pi: this.parts.indexOf(part), arr: Float32Array.from(a) }); }
    }
  }

  // après un choc : vitres et pièces réagissent selon l'énergie reçue et la torsion de leur cadre
  breakParts(hit, dvn, d, vW) {
    for (const part of this.parts) {
      if (!part.attached) continue;
      const dist = part.center.distanceTo(hit);
      const near = Math.max(0, 1 - dist / 1.3); // énergie qui arrive jusqu'à la pièce
      if (part.glass) {
        // le verre ne plie pas : il casse si on le tord (cadre déformé) ou s'il reçoit un choc direct
        const stress = (part.maxDisp || 0) * 14 + dvn * near * 0.22;
        if (stress > 1.6) this.shatter(part, vW);
        else if (stress > 0.7 && !part.cracked) this.crack(part, hit);
      } else if (part.hp) {
        part.hp -= dvn * near * 0.9 + (part.maxDisp || 0) * 6;
        if (part.hp <= 0) this.detach(part, vW, d);
      }
    }
    // roues : impact violent près d'une roue = triangle cassé ou roue arrachée
    this.wheelDefs.forEach((w, i) => {
      if (w.off) return;
      const dist = Math.hypot(hit.x - w.x, hit.z - w.z, (hit.y + 0.4) * 0.5);
      if (dist > 0.9) return;
      const e = dvn * (1 - dist / 0.9);
      if (e > 9) this.loseWheel(i, vW);
      else if (e > 4) { w.bend = (w.bend || 0) + (Math.random() - 0.5) * e * 0.02; } // parallélisme faussé
    });
  }

  crack(part, hit) {
    part.cracked = true; netEvent(this, { t: 'brk', k: 'c', part: part.name });
    const t = canvasTex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(235,242,255,0.9)'; g.lineWidth = 1;
      const cx = w * (0.25 + Math.random() * 0.5), cy = h * (0.25 + Math.random() * 0.5);
      for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(cx, cy); let x = cx, y = cy; const a = Math.random() * 6.3; for (let k = 0; k < 7; k++) { x += Math.cos(a + (Math.random() - 0.5) * 0.6) * 22; y += Math.sin(a + (Math.random() - 0.5) * 0.6) * 22; g.lineTo(x, y); } g.stroke(); }
      for (let r = 10; r < 120; r += 14 + Math.random() * 10) { g.beginPath(); for (let a = 0; a < 6.4; a += 0.35) { const rr = r * (0.85 + Math.random() * 0.3); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke(); }
    });
    const m = part.mesh.material; m.map = t; m.color.set(0xb8c4d0); m.opacity = 0.7; m.needsUpdate = true;
    part.crackStep = simStep; part.crackMap = t;
  }

  shatter(part, vW) {
    part.attached = false; part.mesh.visible = false; part.breakStep = simStep;
    netEvent(this, { t: 'brk', k: 's', part: part.name, v: [r2(vW.x), r2(vW.y), r2(vW.z)] });
    const pos = part.mesh.geometry.attributes.position, wp = new THREE.Vector3();
    this.mesh.updateMatrixWorld();
    for (let i = 0; i < pos.count; i += 2) { // éclats de verre sécurit (petits cubes)
      wp.fromBufferAttribute(pos, i).applyMatrix4(this.mesh.matrixWorld);
      for (let k = 0; k < 3; k++) shard(wp, vW, part.name.startsWith('phare') ? 0xfff6e0 : part.name.startsWith('feu') ? 0xff3020 : 0xcfe4ee);
    }
    if (this.player || this.curPos.distanceTo(player.curPos) < 30) glassSound();
  }

  detach(part, vW, d) {
    part.attached = false; part.mesh.visible = false; part.breakStep = simStep;
    netEvent(this, { t: 'brk', k: 'd', part: part.name, v: [r2(vW.x), r2(vW.y), r2(vW.z)] });
    if (part.name === 'capot') this.hoodOff = true;
    // copie la pièce déformée en débris physique
    this.mesh.updateMatrixWorld();
    const geo = part.mesh.geometry.clone(); geo.computeBoundingBox();
    const c = geo.boundingBox.getCenter(new THREE.Vector3()), sz = geo.boundingBox.getSize(new THREE.Vector3());
    geo.translate(-c.x, -c.y, -c.z);
    const wc = c.clone().applyMatrix4(this.mesh.matrixWorld);
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(wc.x, wc.y, wc.z).setRotation(this.curQuat).setCcdEnabled(true));
    world.createCollider(R.ColliderDesc.cuboid(Math.max(0.02, sz.x / 2), Math.max(0.02, sz.y / 2), Math.max(0.02, sz.z / 2)).setMass(part.mass).setFriction(0.6), body);
    const push = d.clone().applyQuaternion(this.curQuat).multiplyScalar(-2);
    body.setLinvel({ x: vW.x * 0.8 + push.x + (Math.random() - 0.5) * 3, y: vW.y + 1 + Math.random() * 2, z: vW.z * 0.8 + push.z + (Math.random() - 0.5) * 3 }, true);
    body.setAngvel({ x: (Math.random() - 0.5) * 8, y: (Math.random() - 0.5) * 8, z: (Math.random() - 0.5) * 8 }, true);
    const m = new THREE.Mesh(geo, part.mesh.material); m.castShadow = true; scene.add(m);
    addDebris(body, m);
  }

  loseWheel(i, vW) {
    const w = this.wheelDefs[i]; w.off = true; w.offStep = simStep; this.tireCols[i].setEnabled(false);
    netEvent(this, { t: 'brk', k: 'w', i, v: [r2(vW.x), r2(vW.y), r2(vW.z)] });
    this.vc.setWheelRadius(i, 0.02); this.vc.setWheelSuspensionRestLength(i, 0.02); this.vc.setWheelFrictionSlip(i, 0.3);
    const m = this.wheels[i]; this.mesh.updateMatrixWorld();
    const wp = new THREE.Vector3(); m.getWorldPosition(wp); m.visible = false;
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(wp.x, wp.y, wp.z).setRotation(this.curQuat).setCcdEnabled(true));
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    world.createCollider(R.ColliderDesc.cylinder(0.12, this.s.wheelR).setRotation(q).setMass(18).setFriction(0.9), body);
    body.setLinvel({ x: vW.x + (Math.random() - 0.5) * 4, y: vW.y + 2, z: vW.z + (Math.random() - 0.5) * 4 }, true);
    const clone = m.clone(); clone.visible = true; clone.position.set(0, 0, 0); clone.rotation.set(0, 0, 0);
    scene.add(clone); addDebris(body, clone);
  }

  // la cellule raccourcit réellement : la boîte de collision rétrécit et la voiture avance d'autant contre l'obstacle
  shrinkCollider(zone, hit, d, amt, tall = true) {
    const k = this.k, s = this.s, c = this.cc || (this.cc = { f: 0, r: 0, l: 0, rt: 0, top: 0 });
    let applied = 0;
    if (zone === 'front') { const n = Math.min(0.85 * k[2], c.f + amt); applied = n - c.f; c.f = n; }
    else if (zone === 'rear') { const n = Math.min(0.7 * k[2], c.r + amt); applied = n - c.r; c.r = n; }
    else if (zone === 'side') { const key = hit.x > 0 ? 'l' : 'rt'; const n = Math.min(0.32 * k[0], c[key] + amt * 0.8); applied = n - c[key]; c[key] = n; }
    else { const n = Math.min(0.28 * k[1], c.top + amt); applied = n - c.top; c.top = n; }
    if (applied <= 0) return;
    const hx = s.W / 2 * k[0] - (c.l + c.rt) / 2, hz = s.L / 2 * k[2] - (c.f + c.r) / 2;
    this.colLow.setHalfExtents({ x: hx, y: 0.28 * k[1], z: hz });
    this.colLow.setTranslationWrtParent({ x: (c.rt - c.l) / 2, y: -0.05 * k[1], z: (c.r - c.f) / 2 });
    this.colCab.setHalfExtents({ x: Math.max(0.3, s.W * 0.4 * k[0] - (c.l + c.rt) / 2), y: Math.max(0.08, 0.22 * k[1] - c.top / 2), z: 0.85 * k[2] });
    this.colCab.setTranslationWrtParent({ x: (c.rt - c.l) / 2, y: 0.47 * k[1] - c.top / 2, z: -0.2 * k[2] });
    // l'obstacle est du côté -d : on rapproche la voiture de ce qui vient d'être écrasé (hors toit)
    if ((zone === 'front' || zone === 'rear') && tall) { // seulement contre un obstacle haut (mur, voiture) : jamais par-dessus une glissière ou une bordure
      const mv = _v.copy(d).multiplyScalar(-applied).applyQuaternion(this.curQuat); mv.y = 0;
      const t = this.body.translation(); this.body.setTranslation({ x: t.x + mv.x, y: t.y, z: t.z + mv.z }, true);
      this.curPos.add(mv);
    }
  }

  clearOr() { return this.real ? this.clear : TYPES[this.type].clear; }

  dispose() {
    bodyCar.delete(this.body.handle); if (this.ai) this.ai.dead = true;
    world.removeVehicleController(this.vc); world.removeRigidBody(this.body); scene.remove(this.mesh);
    cars.splice(cars.indexOf(this), 1);
  }

  repair() {
    netEvent(this, { t: 'rep' });
    for (const part of this.parts) {
      const pos = part.mesh.geometry.attributes.position; pos.array.set(part.rest); pos.needsUpdate = true; part.mesh.geometry.computeVertexNormals();
      part.attached = true; part.mesh.visible = true; part.maxDisp = 0; part.hp = part.hp0; part.breakStep = part.crackStep = null;
      if (part.cracked) { const m = part.mesh.material; m.map = null; m.color.setHex(part.c0); m.opacity = part.o0; m.needsUpdate = true; part.cracked = false; }
    }
    this.hoodOff = false; this.engine = 1; this.fire = 0;
    this.defLog = []; this.defBase = null;
    if (this.player) { REC.frames.length = 0; lastCrash.step = -1; }
    if (this.ejected) removeRagdoll(this);
    if (this.cc) { this.cc = null; const k = this.k, s = this.s;
      this.colLow.setHalfExtents({ x: s.W / 2 * k[0], y: 0.28 * k[1], z: s.L / 2 * k[2] }); this.colLow.setTranslationWrtParent({ x: 0, y: -0.05 * k[1], z: 0 });
      this.colCab.setHalfExtents({ x: s.W * 0.4 * k[0], y: 0.22 * k[1], z: 0.85 * k[2] }); this.colCab.setTranslationWrtParent({ x: 0, y: 0.47 * k[1], z: -0.2 * k[2] }); }
    this.wheelDefs.forEach((w, i) => {
      w.off = false; w.offStep = null; w.bend = 0; this.wheels[i].visible = true; this.tireCols[i].setEnabled(true);
      this.vc.setWheelRadius(i, this.s.wheelR); this.vc.setWheelSuspensionRestLength(i, 0.3); this.vc.setWheelFrictionSlip(i, this.s.grip);
    });
    for (const b of Object.values(this.bags)) { b.userData.t = -1; b.visible = false; b.scale.setScalar(0.001); }
    this.damage = 0; this.scrU.uN.value = 0; this.scrNext = 0; this.crush = null;
  }

  // rayure : p (repère voiture), dir = sens du frottement, rad (m), k = intensité 0..1
  addScratch(p, dir, rad, k) {
    const S = this.scrU.uScr.value, D = this.scrU.uDir.value, n = this.scrU.uN.value;
    for (let i = 0; i < n; i++) { // prolonge une rayure voisine dans le même sens
      const s = S[i], dd = D[i];
      if (Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) < s.w * 0.5 && Math.abs(dd.x * dir.x + dd.y * dir.y + dd.z * dir.z) > 0.85) {
        s.set((s.x * 7 + p.x) / 8, (s.y * 7 + p.y) / 8, (s.z * 7 + p.z) / 8, Math.min(1.1, s.w + 0.01)); dd.w = Math.min(1, dd.w + k * 0.25); return;
      }
    }
    const i = n < NSCR ? n : (this.scrNext++ % NSCR);
    S[i].set(p.x, p.y, p.z, rad); D[i].set(dir.x, dir.y, dir.z, k);
    if (n < NSCR) this.scrU.uN.value = n + 1;
  }

  place(x, z, yaw) {
    const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw), b = this.body;
    b.setTranslation({ x, y: this.bodyY + 0.3, z }, true); b.setRotation(q, true);
    b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.lastV.set(0, 0, 0); this.curPos.set(x, this.bodyY + 0.3, z); this.prevPos.copy(this.curPos); this.curQuat.copy(q); this.prevQuat.copy(q);
  }

  // voiture d'un autre joueur (ou PNJ de l'hôte) : on la ramène en douceur vers l'état reçu, elle reste physique (collisions)
  stepRemote(dt) {
    const N = this.netS; if (!N) return;
    const s = N.s, age = Math.min(0.25, (performance.now() - N.t) / 1000), b = this.body;
    const tx = s[0] + s[7] * age, ty = s[1] + s[8] * age, tz = s[2] + s[9] * age;
    const p = b.translation(), ex = tx - p.x, ey = ty - p.y, ez = tz - p.z;
    const tq = new THREE.Quaternion(s[3], s[4], s[5], s[6]).normalize();
    if (ex * ex + ey * ey + ez * ez > 64) { b.setTranslation({ x: tx, y: ty, z: tz }, true); b.setRotation(tq, true); this.curPos.set(tx, ty, tz); this.prevPos.copy(this.curPos); this.curQuat.copy(tq); this.prevQuat.copy(tq); }
    // rappel doux et plafonné : un choc local la pousse vraiment, puis elle rejoint l'état de son propriétaire
    const cl = (x) => THREE.MathUtils.clamp(x, -3, 3), cv = b.linvel(), k = this.netHitT > 0 ? 0.05 : 0.3;
    this.netHitT = (this.netHitT || 0) - dt;
    b.setLinvel({ x: cv.x + (s[7] + cl(ex * 3) - cv.x) * k, y: cv.y + (s[8] + cl(ey * 3) - cv.y) * k, z: cv.z + (s[9] + cl(ez * 3) - cv.z) * k }, true);
    const r = b.rotation(), e = tq.clone().multiply(new THREE.Quaternion(r.x, r.y, r.z, r.w).invert());
    if (e.w < 0) { e.x = -e.x; e.y = -e.y; e.z = -e.z; e.w = -e.w; }
    const ang = 2 * Math.acos(Math.min(1, e.w)), sn = Math.sqrt(Math.max(1e-9, 1 - e.w * e.w));
    const cw = b.angvel();
    b.setAngvel({ x: cw.x + (s[10] + e.x / sn * ang * 4 - cw.x) * k, y: cw.y + (s[11] + e.y / sn * ang * 4 - cw.y) * k, z: cw.z + (s[12] + e.z / sn * ang * 4 - cw.z) * k }, true);
    this.steer = s[13]; this.speed = s[14];
    for (let i = 0; i < 4; i++) { this.vc.setWheelEngineForce(i, 0); this.vc.setWheelBrake(i, 0); this.vc.setWheelSteering(i, this.wheelDefs[i].front ? this.steer : 0); }
    this.vc.updateVehicle(dt);
  }

  step(dt) {
    if (this.remote) return this.stepRemote(dt);
    const s = this.s, b = this.body, vc = this.vc, inp = this.input;
    const v = b.linvel(), r = b.rotation();
    _q.set(r.x, r.y, r.z, r.w);
    _f.set(0, 0, 1).applyQuaternion(_q); _r.set(-1, 0, 0).applyQuaternion(_q);
    const speed = v.x * _f.x + v.y * _f.y + v.z * _f.z, aspd = Math.abs(speed);
    this.speed = speed;
    const eng = this.engine ?? 1;
    const mass = b.mass(), health = eng < 0.12 ? 0 : 0.25 + 0.75 * eng; // moteur calé si bloc touché
    // fumée : vapeur de radiateur, puis fumée noire, puis feu
    if (eng < 0.75 && Math.random() < (1 - eng) * 0.22) {
      const ep = _v.set((Math.random() - 0.5) * 0.6, 0.3 * this.k[1], 1.5 * this.k[2]).applyQuaternion(_q).add(this.curPos);
      if (eng > 0.45) puff(ep, 0xe8ecef, 0.4, 1.2, 2, 0.35);
      else if (eng > 0.12) puff(ep, 0x3a3a3a, 0.45, 1.6, 2.5, 0.4);
      else { puff(ep, 0x222222, 0.6, 2.2, 3.5, 0.45); if (Math.random() < 0.6) puff(ep, 0xff8a20, 0.35, 1.5, 0.5, 0.9); }
    }
    let thrIn = inp.throttle, brkIn = inp.brake;
    if (!this.ai && !this.reverse && brkIn > 0.1 && thrIn < 0.05 && speed < 0.6) this.reverse = true;
    else if (this.reverse && thrIn > 0.1 && speed > -0.6) this.reverse = false;
    if (this.reverse) { thrIn = inp.brake; brkIn = inp.throttle; }
    this.thr += (thrIn - this.thr) * Math.min(1, dt * 6); this.brk = brkIn;
    let F = Math.min(mass * s.fmax, s.power * health / Math.max(aspd, 4)) * this.thr;
    const vmax = (this.reverse ? 30 : s.vmax * health) / 3.6;
    if (aspd > vmax) F *= Math.max(0, 1 - (aspd - vmax) * 0.6);
    if (this.reverse) F = -F * 0.5;
    const maxSteer = s.steer * (1 - 0.7 * Math.min(1, aspd / 40));
    const rate = (1.8 + 1.4 * (1 - Math.min(1, aspd / 30))) * dt;
    this.steer += THREE.MathUtils.clamp(inp.steer * maxSteer - this.steer, -rate, rate);
    const slide = this.cruise && this.cruiseDir && Math.abs(this.cruiseDir.x * _f.x + this.cruiseDir.z * _f.z) < 0.7; // lancée de travers
    const brakeF = brkIn * mass * 9, roll = this.thr < 0.02 && brkIn < 0.02 ? mass * (aspd < 1.2 ? 4 : 0.25) : 0;
    this.wheelDefs.forEach((w, i) => {
      vc.setWheelSteering(i, (w.front ? this.steer : 0) + (w.bend || 0)); // un triangle tordu fait tirer la voiture
      const hb = inp.handbrake && !w.front;
      vc.setWheelFrictionSlip(i, slide ? 0.05 : s.grip * (hb ? 0.6 : 1) * (1 - weather.rain * 0.3)); vc.setWheelSideFrictionStiffness(i, slide ? 0 : hb ? 0.35 : 1);
      vc.setWheelEngineForce(i, w.front ? 0 : F / 2); // propulsion
      vc.setWheelBrake(i, ((brakeF + roll) / 4 + (hb ? mass * 3 : 0)) * dt);
    });
    vc.updateVehicle(dt);
    if (this.cruise) { // chariot de crash test : vitesse constante jusqu'à l'impact
      if (inp.throttle || inp.brake) this.cruise = 0;
      else { const lv = b.linvel(), cd = this.cruiseDir || _f; b.setLinvel({ x: cd.x * this.cruise, y: lv.y, z: cd.z * this.cruise }, true); }
    }
    let contacts = 0; for (let i = 0; i < 4; i++) if (vc.wheelIsInContact(i)) contacts++;
    // glisse des pneus : dérapage latéral, blocage au freinage, patinage à l'accélération
    const lat = v.x * _r.x + v.y * _r.y + v.z * _r.z;
    this.slip = 0;
    this.wheelDefs.forEach((w, i) => {
      if (w.off || !vc.wheelIsInContact(i)) { w.lastSkid = null; return; }
      let k = Math.max(0, (Math.abs(lat) - 2.2) / 5);
      if (brkIn > 0.85 && aspd > 7) k = Math.max(k, 0.7);
      if (inp.handbrake && !w.front && aspd > 4) k = Math.max(k, 0.9);
      if (!w.front && this.thr > 0.9 && aspd < 9 && this.s.power > 150000) k = Math.max(k, 0.6);
      this.slip = Math.max(this.slip, Math.min(1, k));
      const cp = vc.wheelContactPoint(i);
      if (k > 0.15 && cp) skid(w, _v.set(cp.x, cp.y, cp.z), Math.min(1, k)); else w.lastSkid = null;
    });
    const vv = Math.hypot(v.x, v.y, v.z), drag = 0.36 * vv * vv * dt;
    if (vv > 0.5) b.applyImpulse({ x: -v.x / vv * drag, y: -v.y / vv * drag, z: -v.z / vv * drag }, true);
    if (contacts >= 3 && Math.abs(_r.y) < 0.2 && !this.cruise) { // barre antiroulis : seulement en conduite normale (au-delà de ~11°, la voiture peut basculer)
      const k = mass * 6 * dt, rollA = _r.y, pitchA = _f.y;
      b.applyTorqueImpulse({ x: _f.x * rollA * k, y: 0, z: _f.z * rollA * k }, true);
      b.applyTorqueImpulse({ x: -_r.x * pitchA * k * 0.4, y: 0, z: -_r.z * pitchA * k * 0.4 }, true);
    }
  }

  postStep() {
    const b = this.body, p = b.translation(), q = b.rotation(), v = b.linvel();
    this.prevPos.copy(this.curPos); this.prevQuat.copy(this.curQuat);
    this.curPos.set(p.x, p.y, p.z); this.curQuat.set(q.x, q.y, q.z, q.w);
    if (this.remote) { // ses dégâts viennent de son propriétaire ; un choc local la laisse « encaisser » un instant
      if (Math.hypot(v.x - this.lastV.x, v.y - this.lastV.y, v.z - this.lastV.z) > 1.5) this.netHitT = 0.6;
      this.lastV.set(v.x, v.y, v.z); return;
    }
    // changement de vitesse anormal = choc (on retire la gravité)
    const dvx = v.x - this.lastV.x, dvy = v.y - (this.lastV.y - G * H), dvz = v.z - this.lastV.z;
    const mag = Math.hypot(dvx, dvy, dvz);
    // vitesse d'il y a ~0,2 s : celle que garde un occupant non retenu pendant le choc
    const VH = this.vHist || (this.vHist = Array.from({ length: 12 }, () => new THREE.Vector3())); this.vhI = ((this.vhI || 0) + 1) % 12;
    VH[this.vhI].copy(this.lastV);
    (this.preV || (this.preV = new THREE.Vector3())).copy(VH[(this.vhI + 1) % 12]);
    this.lastV.set(v.x, v.y, v.z);
    const inv = this.curQuat.clone().invert();
    // occupant : accélération ressentie dans le repère voiture (sans la gravité)
    // impulsion de crash étalée (~80 ms) : la cellule s'écrase progressivement, l'occupant ne subit pas un choc instantané
    const res = this.pulse || (this.pulse = new THREE.Vector3());
    res.add(_v.set(dvx, dvy, dvz).applyQuaternion(inv));
    const rel = _r.copy(res).multiplyScalar(Math.min(1, H / 0.09)); res.sub(rel);
    this.updateDriver(rel.divideScalar(H).clampLength(0, 3000), H);
    // points de contact réels de la caisse (avec la vitesse de l'autre objet)
    const pts = [], oth = [], nIn = new THREE.Vector3();
    for (const col of [this.colLow, this.colCab]) {
      world.contactPairsWith(col, other => {
        const ob = other.parent();
        world.contactPair(col, other, (m, flipped) => {
          const k = m.numSolverContacts(); if (!k) return;
          const n = m.normal(), s = flipped ? 1 : -1; // normale orientée vers l'intérieur de la voiture
          nIn.x += n.x * s * k; nIn.y += n.y * s * k; nIn.z += n.z * s * k;
          for (let i = 0; i < k; i++) { const c = m.solverContactPoint(i); pts.push(new THREE.Vector3(c.x, c.y, c.z)); oth.push(ob); }
        });
      });
    }
    // frottement : la caisse glisse contre quelque chose → rayures + étincelles
    const av = b.angvel();
    pts.forEach((c, i) => {
      const rx = c.x - p.x, ry = c.y - p.y, rz = c.z - p.z;
      let sx = v.x + av.y * rz - av.z * ry, sy = v.y + av.z * rx - av.x * rz, sz = v.z + av.x * ry - av.y * rx;
      const ob = oth[i];
      if (ob && ob.isDynamic()) { if (ob.mass() < 80) return; const ov = ob.linvel(); sx -= ov.x; sy -= ov.y; sz -= ov.z; } // un débris léger ne raye pas
      const sl = Math.hypot(sx, sy, sz);
      if (sl < 2.5) return;
      const lp = _v.set(rx, ry, rz).applyQuaternion(inv).clone();
      const ld = new THREE.Vector3(sx, sy, sz).applyQuaternion(inv).normalize();
      if (sl > 4) sparks(c, sx, sy, sz, sl);
      this.scrape = Math.min(0.5, (this.scrape || 0) + sl * 0.01);
      if (lp.y < -0.25) return; // dessous de caisse : invisible, pas de rayure peinte
      // chaque pas de 1/60 s ne raye qu'un peu : il faut frotter longtemps pour mettre le métal à nu
      this.addScratch(lp, ld, 0.25 + Math.min(0.35, sl * 0.02), Math.min(0.5, 0.04 + sl * 0.012));
    });
    if (mag < 1.4) return;
    let hitter = null; for (const ob of oth) { const c = ob && bodyCar.get(ob.handle); if (c && c !== this) { hitter = c; break; } }
    this.ai?.onHit(mag, hitter);
    if (this === player && hitter?.remote) onPlayerHitRemote(hitter, mag);
    if (Math.hypot(dvx, dvz) > 2) this.cruise = 0; // un atterrissage ne coupe pas le lancement, un choc oui
    // Physique du choc : seule la composante NORMALE du changement de vitesse écrase la tôle
    // (frontal = tout écrase ; choc rasant = surtout des rayures). Écrasement ≈ v·√(m/k) (ressort linéaire, ~0,65 m à 56 km/h).
    const dvW = new THREE.Vector3(dvx, dvy, dvz);
    let d, dvn = mag;
    if (pts.length && nIn.lengthSq() > 1e-6) {
      nIn.normalize();
      dvn = Math.max(0, dvW.dot(nIn));
      d = nIn.clone().applyQuaternion(inv);
    } else d = dvW.clone().applyQuaternion(inv).normalize();
    const dvt = Math.sqrt(Math.max(0, mag * mag - dvn * dvn)); // part rasante
    // une paroi verticale (mur, glissière) ne fait pas décoller une voiture de 1,4 t : on borne la vitesse verticale gagnée
    if (pts.length && Math.abs(nIn.y) < 0.5 && v.y > 1.6) { b.setLinvel({ x: v.x, y: 1.6, z: v.z }, true); this.lastV.y = 1.6; }
    if (!pts.length && Math.abs(dvy) > Math.hypot(dvx, dvz) && mag < 4.5) return; // secousse de suspension (bordure, dos-d'âne) : pas un choc
    if (!pts.length) { // choc pris par les pneus seuls (bordure, trottoir) : roue et suspension, pas la caisse
      if (Math.abs(dvy) < Math.hypot(dvx, dvz) && v.y > 2.2) { b.setLinvel({ x: v.x, y: 2.2, z: v.z }, true); this.lastV.y = 2.2; } // le pneu n'escalade pas un muret
      const hw = _v.copy(dvW).applyQuaternion(inv).normalize().multiplyScalar(-1);
      this.breakParts(new THREE.Vector3(Math.sign(hw.x) * this.s.W / 2 * this.k[0], -this.bodyY + this.s.wheelR, Math.sign(hw.z) * this.s.L / 2.6 * this.k[2]), mag * 0.8, d, new THREE.Vector3(v.x, v.y, v.z));
      this.damage = Math.min(100, this.damage + mag * 0.4);
      onImpact(this, mag);
      return;
    }
    let hit, spread = 0;
    // obstacle haut ? (un point de contact au-dessus du bas de caisse + 45 cm)
    const tallHit = pts.some(c => c.y > this.curPos.y - this.bodyY + this.clearOr() + 0.45);
    if (pts.length) {
      hit = new THREE.Vector3(); pts.forEach(c => hit.add(c)); hit.divideScalar(pts.length);
      pts.forEach(c => spread = Math.max(spread, c.distanceTo(hit)));
      hit.sub(this.curPos).applyQuaternion(inv);
    } else { // repli : point de la caisse opposé à la poussée
      const hx = this.s.W / 2 * this.k[0], hy = 0.5 * this.k[1], hz = this.s.L / 2 * this.k[2];
      const t = Math.min(hx / Math.max(1e-4, Math.abs(d.x)), hy / Math.max(1e-4, Math.abs(d.y)), hz / Math.max(1e-4, Math.abs(d.z)));
      hit = d.clone().multiplyScalar(-t);
    }
    // rigidité selon la zone touchée : zones de déformation avant/arrière molles, cellule habitacle et toit rigides
    const zone = hit.y / this.k[1] > 0.35 ? 'roof' : hit.z / this.k[2] > 1.2 ? 'front' : hit.z / this.k[2] < -1.3 ? 'rear' : 'side';
    const SOFT = { front: 1.0, rear: 0.9, side: 1.25, roof: 0.6 }; // flanc : peu de structure entre la portière et l'occupant
    this.crush = this.crush || { front: 0, rear: 0, side: 0, roof: 0 };
    // plus la zone a déjà absorbé, plus elle devient dure (bloc moteur, longerons tassés)
    const prog = 1 / (1 + this.crush[zone] * 1.8);
    // objet étroit (poteau) = énergie concentrée → plus profond ; mur large = enfoncement réparti
    const conc = THREE.MathUtils.clamp(0.9 / (0.45 + spread), 0.75, 1.6);
    const elastic = 1.1; // en dessous de ~4 km/h, le pare-chocs encaisse sans marquer
    const amt = 0.042 * Math.max(0, dvn - elastic) * SOFT[zone] * prog * conc;
    const rLat = Math.max(0.4 + dvn * 0.035, spread * 0.75 + 0.35) / Math.sqrt(conc);
    if (amt > 0.003) this.deform(hit, d, amt, rLat);
    this.crush[zone] += amt;
    if (amt > 0.004) this.shrinkCollider(zone, hit, d, amt, tallHit);
    this.breakParts(hit, dvn, d, new THREE.Vector3(v.x, v.y, v.z));
    // moteur : l'écrasement de l'avant atteint radiateur puis bloc
    this.engine = Math.max(0, 1 - this.crush.front * 1.5);
    // calculateur d'airbag : impulsion cumulée sur ~60 ms (seuil ≈ 25 km/h contre un mur)
    const now = performance.now();
    this.pulseLog = (this.pulseLog || []).filter(e => now - e.t < 60 / timeScale);
    this.pulseLog.push({ t: now, dv: dvn, d: d.clone() });
    const sum = this.pulseLog.reduce((s, e) => s + e.dv, 0);
    if (d.z < -0.55 && sum > 6.5) { this.fireBag('driver'); this.fireBag('pass'); }
    if (Math.abs(d.x) > 0.6 && sum > 4.5) this.fireBag(hit.x > 0 ? 'curtainG' : 'curtainD');
    // rayures : longues si rasant, en étoile si frontal
    const tanW = dvW.clone().sub(nIn.clone().multiplyScalar(dvn));
    const tan = tanW.lengthSq() > 0.01 ? tanW.applyQuaternion(inv).normalize() : new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.8 ? _r.set(1, 0, 0) : UP).normalize();
    this.addScratch(hit, tan, Math.min(1.4, rLat * 0.7 + dvt * 0.05), Math.min(0.95, dvn * 0.035 + dvt * 0.05));
    this.damage = Math.min(100, this.damage + amt * 60 + dvt * 0.2);
    onImpact(this, mag);
  }

  render(alpha) {
    this.mesh.position.lerpVectors(this.prevPos, this.curPos, alpha);
    this.mesh.quaternion.slerpQuaternions(this.prevQuat, this.curQuat, alpha);
    this.wheelDefs.forEach((w, i) => {
      const m = this.wheels[i], len = this.vc.wheelSuspensionLength(i) ?? 0.3;
      m.position.set(w.x, w.conY - len, w.z);
      w.rot += (this.speed / this.s.wheelR) * H * timeScale * (this.input.handbrake && !w.front ? 0 : 1);
      m.rotation.set(w.rot, (w.front ? this.steer : 0) + (w.bend || 0), (w.bend || 0) * 2, 'YXZ');
    });
    this.steeringWheel.rotation.z = this.steer * 5;
  }
}

// ---------- ceinture + éjection (poupée de chiffon physique) ----------
let belt = true;
const RAG_GROUP_FREE = (0x0004 << 16) | 0xFFF9;   // ne touche ni les voitures ni lui-même (sort par le pare-brise)
const RAG_GROUP_ALL = (0x0004 << 16) | 0xFFFB;    // touche tout sauf lui-même
const CAR_GROUP = (0x0002 << 16) | 0xFFFF;
const ragdolls = [];
function spawnRagdoll(car, vel) {
  const D = car.driver; car.mesh.updateMatrixWorld(true);
  const wp = o => o.getWorldPosition(new THREE.Vector3()), q = car.curQuat.clone();
  const skin = new THREE.MeshStandardMaterial({ color: 0xc99a7a, roughness: 0.7 }), shirt = new THREE.MeshStandardMaterial({ color: 0x2b3f63, roughness: 0.9 }), jean = new THREE.MeshStandardMaterial({ color: 0x23293a, roughness: 0.95 });
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q), fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q), lf = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const pel = wp(D.pelvis), chest = pel.clone().addScaledVector(up, 0.32).addScaledVector(fw, 0.12), head = wp(D.head);
  const segs = [];
  const seg = (pos, r, half, mass, mat, axis) => {
    const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(axis ? new THREE.Quaternion().setFromUnitVectors(UP, axis) : q).setLinearDamping(0.05).setAngularDamping(0.6).setCcdEnabled(true));
    const c = world.createCollider((half > 0 ? R.ColliderDesc.capsule(half, r) : R.ColliderDesc.ball(r)).setMass(mass).setFriction(0.8).setRestitution(0.1).setCollisionGroups(RAG_GROUP_FREE), b);
    const m = new THREE.Mesh(half > 0 ? new THREE.CapsuleGeometry(r, half * 2, 6, 12) : new THREE.SphereGeometry(r, 16, 12), mat); m.castShadow = true; scene.add(m);
    b.setLinvel({ x: vel.x, y: vel.y + 1.5, z: vel.z }, true);
    const o = { body: b, col: c, mesh: m }; segs.push(o); dyn.push(o); return o;
  };
  const torso = seg(chest, 0.17, 0.16, 32, shirt, up);
  const hd = seg(head, 0.11, 0, 5, skin);
  const hips = seg(pel, 0.15, 0.06, 14, jean, lf);
  const limbs = [];
  for (const sx of [1, -1]) {
    limbs.push([seg(chest.clone().addScaledVector(lf, sx * 0.28).addScaledVector(up, 0.05), 0.05, 0.27, 4, shirt, up), 'arm', sx]);
    limbs.push([seg(pel.clone().addScaledVector(lf, sx * 0.1).addScaledVector(fw, 0.4), 0.075, 0.38, 13, jean, fw), 'leg', sx]);
  }
  const joint = (a, b, pa, pb) => world.createImpulseJoint(R.JointData.spherical(pa, pb), a.body, b.body, true);
  joint(torso, hd, { x: 0, y: 0.36, z: 0 }, { x: 0, y: -0.12, z: 0 });
  joint(torso, hips, { x: 0, y: -0.3, z: 0 }, { x: 0, y: 0, z: 0 });
  for (const [l, kind, sx] of limbs) {
    if (kind === 'arm') joint(torso, l, { x: sx * 0.24, y: 0.22, z: 0 }, { x: 0, y: 0.3, z: 0 });
    else joint(hips, l, { x: sx * 0.1, y: 0, z: 0 }, { x: 0, y: 0.42, z: 0 });
  }
  const rd = { segs, torso, t: 0, car }; ragdolls.push(rd);
  D.pelvis.visible = false; car.ejected = rd;
  if (car.player) { hud.shock.textContent = 'ÉJECTÉ ! (sans ceinture)'; hud.shock.style.opacity = 1; shockT = 4; }
  return rd;
}
function updateRagdolls(dt) {
  for (const r of ragdolls) { r.t += dt; if (r.t > 0.35 && !r.solid) { r.solid = true; r.segs.forEach(s => s.col.setCollisionGroups(RAG_GROUP_ALL)); } }
}
function removeRagdoll(car) {
  const r = car.ejected; if (!r) return;
  for (const s of r.segs) { world.removeRigidBody(s.body); scene.remove(s.mesh); dyn.splice(dyn.indexOf(s), 1); }
  ragdolls.splice(ragdolls.indexOf(r), 1); car.ejected = null; car.driver.pelvis.visible = true;
}

// ---------- replay : les 10 dernières secondes sont enregistrées en continu ----------
let simStep = 0;
const REC = { frames: [], max: 600 };
const RP = { on: false, i0: 0, i1: 0, t: 0, speed: 0.25, saved: null, cam: 0, yaw: 0, dist: 7, focus: null, paused: false };
let lastCrash = { step: -1, car: null };

function bagPose(b, t) {
  if (t < 0) { b.visible = false; return; }
  const u = b.userData; b.visible = true;
  const inflate = Math.min(1, t / 0.03), defl = t < 0.15 ? 1 : Math.max(0.35, 1 - (t - 0.15) * 0.9), k = inflate * defl;
  b.scale.set(u.scl.x * Math.max(0.001, k), u.scl.y * Math.max(0.001, k * (t > 0.15 ? 0.85 + 0.15 * defl : 1)), u.scl.z * Math.max(0.001, k));
  b.position.copy(u.base); if (t > 0.15) b.position.y -= (1 - defl) * 0.12;
}

function recordFrame() {
  const f = { step: simStep, cars: new Map(), dyn: new Map() };
  for (const c of cars) {
    const a = new Float32Array(36);
    a[0] = c.curPos.x; a[1] = c.curPos.y; a[2] = c.curPos.z; a[3] = c.curQuat.x; a[4] = c.curQuat.y; a[5] = c.curQuat.z; a[6] = c.curQuat.w;
    c.wheelDefs.forEach((w, i) => { a[7 + i * 3] = c.vc.wheelSuspensionLength(i) ?? 0.3; a[8 + i * 3] = w.rot; a[9 + i * 3] = (w.front ? c.steer : 0) + (w.bend || 0); });
    const D = c.driver;
    a[19] = D.torso.rotation.x; a[20] = D.torso.rotation.z; a[21] = D.neck.rotation.x; a[22] = D.neck.rotation.y; a[23] = D.neck.rotation.z;
    D.arms.forEach((A, k) => { a[24 + k * 3] = A.shd.rotation.x; a[25 + k * 3] = A.shd.rotation.z; a[26 + k * 3] = A.el.rotation.x; });
    a[30] = D.pelvis.visible ? 1 : 0;
    Object.values(c.bags).forEach((b, k) => a[31 + k] = b.userData.t);
    a[35] = c.steer;
    f.cars.set(c, a);
  }
  for (const o of dyn) {
    const t = o.body.translation(), q = o.body.rotation();
    f.dyn.set(o.mesh, new Float32Array([t.x, t.y, t.z, q.x, q.y, q.z, q.w]));
  }
  REC.frames.push(f);
  if (REC.frames.length > REC.max) REC.frames.shift();
  // les déformations plus anciennes que le tampon deviennent l'état de base de chaque pièce
  if (simStep % 60 === 0 && REC.frames.length) {
    const s0 = REC.frames[0].step;
    for (const c of cars) {
      if (!c.defLog) continue;
      while (c.defLog.length && c.defLog[0].step < s0) { const e = c.defLog.shift(); (c.defBase || (c.defBase = {}))[e.pi] = e.arr; }
    }
  }
}

function resetDeformForReplay(c) {
  c.rpApplied = 0;
  c.parts.forEach((p, pi) => {
    const base = c.defBase && c.defBase[pi], pos = p.mesh.geometry.attributes.position;
    pos.array.set(base || p.rest); pos.needsUpdate = true; p.mesh.geometry.computeVertexNormals();
  });
}

function applyFrame(i) {
  const f = REC.frames[i];
  for (const c of cars) {
    const a = f.cars.get(c);
    c.mesh.visible = !!a; if (!a) continue;
    c.mesh.position.set(a[0], a[1], a[2]); c.mesh.quaternion.set(a[3], a[4], a[5], a[6]);
    c.wheelDefs.forEach((w, k) => {
      const m = c.wheels[k]; m.position.set(w.x, w.conY - a[7 + k * 3], w.z); m.rotation.set(a[8 + k * 3], a[9 + k * 3], (w.bend || 0) * 2, 'YXZ');
      m.visible = !(w.offStep != null && f.step >= w.offStep);
    });
    const D = c.driver;
    D.torso.rotation.set(a[19], 0, a[20]); D.neck.rotation.set(a[21], a[22], a[23]);
    D.arms.forEach((A, k) => { A.shd.rotation.set(a[24 + k * 3], 0, a[25 + k * 3]); A.el.rotation.x = a[26 + k * 3]; });
    D.pelvis.visible = a[30] > 0.5;
    Object.values(c.bags).forEach((b, k) => bagPose(b, a[31 + k]));
    c.steeringWheel.rotation.z = a[35] * 5;
    // tôle : on rejoue les déformations dans l'ordre
    const log = c.defLog || [];
    while (c.rpApplied < log.length && log[c.rpApplied].step <= f.step) {
      const e = log[c.rpApplied++], p = c.parts[e.pi], pos = p.mesh.geometry.attributes.position;
      pos.array.set(e.arr); pos.needsUpdate = true; p.mesh.geometry.computeVertexNormals();
    }
    for (const p of c.parts) {
      p.mesh.visible = !(p.breakStep != null && f.step >= p.breakStep);
      if (p.crackMap) {
        const cr = p.crackStep != null && f.step >= p.crackStep, m = p.mesh.material;
        if (cr !== !!m.map) { m.map = cr ? p.crackMap : null; m.color.setHex(cr ? 0xb8c4d0 : p.c0); m.opacity = cr ? 0.7 : p.o0; m.needsUpdate = true; }
      }
    }
  }
  for (const o of dyn) {
    const a = f.dyn.get(o.mesh); o.mesh.visible = !!a;
    if (a) { o.mesh.position.set(a[0], a[1], a[2]); o.mesh.quaternion.set(a[3], a[4], a[5], a[6]); }
  }
}

function startReplay() {
  if (RP.on || REC.frames.length < 30) return;
  const F = REC.frames, last = F.length - 1;
  let i0 = 0, i1 = last;
  if (lastCrash.step >= F[0].step) {
    const ic = F.findIndex(f => f.step >= lastCrash.step);
    i0 = Math.max(0, ic - 90); i1 = Math.min(last, ic + 360);
  }
  RP.i0 = i0; RP.i1 = i1; RP.t = 0; RP.on = true; RP.paused = false;
  RP.focus = lastCrash.car && cars.includes(lastCrash.car) ? lastCrash.car : player;
  RP.yaw = Math.atan2(camera.position.x - RP.focus.mesh.position.x, camera.position.z - RP.focus.mesh.position.z);
  RP.saved = cars.map(c => ({ c, arrs: c.parts.map(p => Float32Array.from(p.mesh.geometry.attributes.position.array)) }));
  for (const c of cars) resetDeformForReplay(c);
  spkPts.visible = false; shMesh.visible = false;
  hud.rp.style.display = 'block'; updateReplayHud();
}

function stopReplay() {
  if (!RP.on) return;
  RP.on = false;
  for (const { c, arrs } of RP.saved) {
    if (!cars.includes(c)) continue;
    c.mesh.visible = true;
    c.parts.forEach((p, pi) => {
      const pos = p.mesh.geometry.attributes.position; pos.array.set(arrs[pi]); pos.needsUpdate = true; p.mesh.geometry.computeVertexNormals();
      p.mesh.visible = p.attached;
      if (p.crackMap) { const m = p.mesh.material; m.map = p.cracked ? p.crackMap : null; m.color.setHex(p.cracked ? 0xb8c4d0 : p.c0); m.opacity = p.cracked ? 0.7 : p.o0; m.needsUpdate = true; }
    });
    c.wheelDefs.forEach((w, k) => c.wheels[k].visible = !w.off);
    c.driver.pelvis.visible = !c.ejected;
    for (const b of Object.values(c.bags)) bagPose(b, b.userData.t);
    c.updateDriver(new THREE.Vector3(), 1e-6);
  }
  for (const o of dyn) o.mesh.visible = true;
  spkPts.visible = true; shMesh.visible = true;
  hud.rp.style.display = 'none';
}

function updateReplayHud() {
  const n = RP.i1 - RP.i0, i = Math.min(n, Math.floor(RP.t / H));
  hud.rpTxt.textContent = `▶ REPLAY ×${RP.speed}${RP.paused ? ' (pause)' : ''} — ${['orbite', 'caméra fixe', 'intérieur', 'au ras du sol'][RP.cam]}`;
  hud.rpBar.style.width = (i / Math.max(1, n) * 100).toFixed(1) + '%';
}

function replayFrame(dt) {
  if (!RP.paused) RP.t += dt * RP.speed;
  let idx = RP.i0 + Math.floor(RP.t / H);
  if (idx > RP.i1) { RP.t = 0; idx = RP.i0; for (const c of cars) resetDeformForReplay(c); }
  applyFrame(idx);
  // caméra de cinéma
  const F = RP.focus, fp = F.mesh.position, fq = F.mesh.quaternion;
  const rd = F.ejected && F.ejected.torso.mesh.visible && RP.cam === 0 && RP.t > 1.6 ? F.ejected.torso.mesh.position : fp;
  if (RP.cam === 0) {
    const a = RP.yaw + RP.t * 0.35, h = 1.6 + Math.sin(RP.t * 0.5) * 0.6;
    camera.position.set(rd.x + Math.sin(a) * RP.dist, rd.y + h, rd.z + Math.cos(a) * RP.dist); camera.lookAt(rd.x, rd.y + 0.4, rd.z);
  } else if (RP.cam === 1) {
    const f0 = REC.frames[RP.i0].cars.get(F) || REC.frames[RP.i0].cars.values().next().value;
    const cx = F.mesh.position;
    camera.position.set(cx.x + Math.sin(RP.yaw) * 14, 1.2, cx.z + Math.cos(RP.yaw) * 14);
    if (f0 && RP.t < 0.05) RP.fixed = camera.position.clone();
    if (RP.fixed) camera.position.copy(RP.fixed);
    camera.lookAt(cx.x, cx.y + 0.3, cx.z);
  } else if (RP.cam === 2) {
    const hd = F.driver.head; F.mesh.updateMatrixWorld(true);
    hd.getWorldPosition(camera.position); camera.position.add(_v.set(0, 0.03, 0.07).applyQuaternion(hd.getWorldQuaternion(_qq)));
    camera.quaternion.copy(_qq).multiply(_q.setFromEuler(_e.set(0.1, Math.PI, 0)));
    for (const m of F.driver.headMeshes) m.visible = false;
  } else {
    const back = _v.set(0, 0, 1).applyQuaternion(fq); back.y = 0; back.normalize();
    camera.position.set(fp.x + back.x * 6 + back.z * 3, 0.35, fp.z + back.z * 6 - back.x * 3); camera.lookAt(fp.x, fp.y, fp.z);
  }
  if (RP.cam !== 2) for (const m of F.driver.headMeshes) m.visible = true;
  if (camera.fov !== 65 && RP.cam !== 2) { camera.fov = 65; camera.near = 0.1; camera.updateProjectionMatrix(); }
  if (RP.cam === 2 && camera.fov !== 75) { camera.fov = 75; camera.near = 0.03; camera.updateProjectionMatrix(); }
  updateReplayHud();
}
addEventListener('keydown', e => {
  if (e.code === 'KeyP') { RP.on ? stopReplay() : startReplay(); return; }
  if (!RP.on) return;
  if (e.code === 'KeyT') { RP.speed = RP.speed === 1 ? 0.25 : RP.speed === 0.25 ? 0.1 : 1; e.stopImmediatePropagation(); }
  if (e.code === 'KeyC') { RP.cam = (RP.cam + 1) % 4; RP.fixed = null; e.stopImmediatePropagation(); }
  if (e.code === 'Space') { RP.paused = !RP.paused; e.stopImmediatePropagation(); }
  if (e.code === 'ArrowLeft') RP.t = Math.max(0, RP.t - 0.25);
  if (e.code === 'ArrowRight') RP.t += 0.25;
  e.stopImmediatePropagation();
}, true);
addEventListener('mousemove', e => { if (RP.on && drag) { RP.yaw -= e.movementX * 0.006; RP.fixed = null; } });
addEventListener('wheel', e => { if (RP.on) RP.dist = THREE.MathUtils.clamp(RP.dist * (e.deltaY > 0 ? 1.1 : 0.9), 3, 25); }, { passive: true });

// ---------- jeu ----------
const COLORS = [0xc0392b, 0x2e86de, 0xf1c40f, 0x27ae60, 0xecf0f1, 0x2c3e50, 0x8e44ad, 0xe67e22];
{ const ld = document.getElementById('load'); if (ld) ld.textContent = 'CRASH LAB… préparation des voitures'; }
for (const t of REAL_KEYS) await ensureModel(t); // tout est prêt avant de jouer : aucun à-coup quand un PNJ apparaît
let player = new Car(0, 0, 0, 0xb3261e, true, 'milano');
new Car(-4, 110, Math.PI / 2, 0x2e86de, false, 'fairheaven');
new Car(4, 110, -0.3, 0xecf0f1, false, 'ace');
new Car(0, 180, 0, 0x27ae60, false, 'asti');
const town = window.__town;
// ---------- collisions par zones : seuls les volumes fixes proches d'une voiture ou d'un objet en mouvement restent actifs ----------
const STREAM = { cells: new Map(), on: new Set(), t: 0, size: 40 };
world.colliders.forEach(c => {
  const b = c.parent(); if (!b || !b.isFixed()) return;
  if (c.shapeType() === R.ShapeType.Cuboid && c.halfExtents().x > 300) return; // le sol reste toujours actif
  const p = c.translation(), k = Math.floor(p.x / STREAM.size) + ',' + Math.floor(p.z / STREAM.size);
  if (!STREAM.cells.has(k)) STREAM.cells.set(k, []); STREAM.cells.get(k).push(c); c.setEnabled(false);
});
function streamColliders(dt) {
  STREAM.t -= dt; if (STREAM.t > 0) return; STREAM.t = 0.2;
  const want = new Set(), S = STREAM.size, add = (x, z, r) => { for (let i = Math.floor((x - r) / S); i <= Math.floor((x + r) / S); i++) for (let j = Math.floor((z - r) / S); j <= Math.floor((z + r) / S); j++) want.add(i + ',' + j); };
  for (const c of cars) add(c.curPos.x, c.curPos.z, 30 + Math.abs(c.speed) * 1.2); // marge selon la vitesse
  for (const o of dyn) if (!o.body.isSleeping()) { const t = o.body.translation(); add(t.x, t.z, 12); }
  for (const k of STREAM.on) if (!want.has(k)) { for (const c of STREAM.cells.get(k) || []) c.setEnabled(false); STREAM.on.delete(k); }
  for (const k of want) if (!STREAM.on.has(k)) { for (const c of STREAM.cells.get(k) || []) c.setEnabled(true); STREAM.on.add(k); }
}
// ---------- pluie : rideau de gouttes autour de la caméra, ciel bas, chaussée mouillée ----------
const RAINN = 3200, rainPos = new Float32Array(RAINN * 6);
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xa9b8c6, transparent: true, opacity: 0.45 })); rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);
for (let i = 0; i < RAINN; i++) { rainPos[i * 6] = (Math.random() - 0.5) * 50; rainPos[i * 6 + 1] = Math.random() * 25; rainPos[i * 6 + 2] = (Math.random() - 0.5) * 50; }
const DRY = { fog: new THREE.Color(0xbcc6cf), near: 110, far: 620, sun: 2.4, hemi: 1.1 }, WET = { fog: new THREE.Color(0x7d8790), near: 40, far: 330, sun: 0.5, hemi: 0.75 };
let wetMats = null;
function updateWeather(dt) {
  weather.rain += THREE.MathUtils.clamp(weather.target - weather.rain, -dt * 0.15, dt * 0.15); // la pluie arrive et s'arrête progressivement
  const w = weather.rain;
  scene.fog.color.copy(DRY.fog).lerp(WET.fog, w); scene.fog.near = DRY.near + (WET.near - DRY.near) * w; scene.fog.far = DRY.far + (WET.far - DRY.far) * w;
  scene.background.copy(scene.fog.color); sky.visible = w < 0.6; sun.intensity = DRY.sun + (WET.sun - DRY.sun) * w; hemi.intensity = DRY.hemi + (WET.hemi - DRY.hemi) * w;
  // chaussée mouillée : plus lisse et plus sombre (reflets)
  wetMats ||= [MAT.ground, town.M?.asph, town.M?.walk].filter(Boolean).map(m => ({ m, r: m.roughness, c: m.color.clone() }));
  for (const o of wetMats) { o.m.roughness = o.r - (o.r - 0.28) * w; o.m.metalness = 0.12 * w; o.m.color.copy(o.c).multiplyScalar(1 - 0.35 * w); }
  rainLines.visible = w > 0.05; rainLines.material.opacity = 0.45 * w;
  if (rainLines.visible) {
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, fall = 11 * dt, sx = 1.2 * dt;
    for (let i = 0; i < RAINN; i++) {
      const j = i * 6; let x = rainPos[j], y = rainPos[j + 1] - fall, z = rainPos[j + 2];
      if (y < cy - 6 || Math.abs(x + sx - cx) > 25 || Math.abs(z - cz) > 25) { x = cx + (Math.random() - 0.5) * 50; y = cy + 4 + Math.random() * 18; z = cz + (Math.random() - 0.5) * 50; }
      rainPos[j] = x + sx; rainPos[j + 1] = y; rainPos[j + 2] = z; rainPos[j + 3] = x + sx - 0.06; rainPos[j + 4] = y + 0.55; rainPos[j + 5] = z;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  updateRainSound();
}
const traffic = new TRAF.Traffic({ cars, Car, ensureModel, REAL_KEYS, COLORS, player: () => player, horn: hornSound, say: sayBubble, town });
const TOWN_SPAWN = (() => { const a = TOWNM.nodePos(4, 2); return { x: a.x - 1.75, z: a.z + 30, yaw: 0 }; })();
const peds = new PEDS.Peds({ scene, world, R, dyn, cars, town, player: () => player, sayFn: sayBubble, clock: () => traffic.t, thud: (pos, sp) => { if (ac) crashSound(Math.min(8, sp * 0.4)); } });
traffic.pedsNear = (pos, r) => peds.near(pos, r);
traffic.exitDriver = (car, brain) => peds.exitDriver(car, brain);
traffic.spawnCrew = (car, em, done) => peds.spawnCrew(car, em, done);
traffic.wet = () => weather.rain; peds.wet = () => weather.rain;
traffic.delivery = (car, br) => peds.spawnDelivery(car, br);
peds.onAccident = pos => (traffic.recent ||= []).push({ pos, t: traffic.t });
traffic.samaritan = (car, br, at) => peds.spawnSamaritan(car, br, at);
traffic.victims = () => peds.list.filter(p => p.alive && p.state === 'down' && p.severe);
traffic.hitRun = () => peds.hitRun && peds.hitRun.said;
// sirène deux tons « pin-pon » (435 / 580 Hz) pour chaque véhicule d'urgence proche
const sirenSnd = new Map();
function updateSirens() {
  if (!ac) return;
  const live = new Set();
  for (const b of traffic.sirens()) {
    live.add(b.car); let s = sirenSnd.get(b.car);
    if (!s) { const o = ac.createOscillator(); o.type = 'square'; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800; const g = ac.createGain(); g.gain.value = 0; o.connect(f).connect(g).connect(ac.destination); o.start(); s = { o, g }; sirenSnd.set(b.car, s); }
    const d = b.car.curPos.distanceTo(camera.position), tone = Math.floor(ac.currentTime / 0.55) % 2;
    s.o.frequency.setTargetAtTime(tone ? 580 : 435, ac.currentTime, 0.01);
    s.g.gain.setTargetAtTime(0.16 * Math.max(0, 1 - d / 220) ** 1.5, ac.currentTime, 0.05);
  }
  for (const [c, s] of sirenSnd) if (!live.has(c)) { s.g.gain.setTargetAtTime(0, ac.currentTime, 0.05); setTimeout(() => { try { s.o.stop(); } catch (_) {} }, 300); sirenSnd.delete(c); }
}
function goTown() { player.repair(); player.place(TOWN_SPAWN.x, TOWN_SPAWN.z, TOWN_SPAWN.yaw); }
function goLab() { player.repair(); player.place(0, 0, 0); traffic.clear(); }
// ---------- multijoueur ----------
const net = new NETM.Net();
const remotes = new Map();   // id joueur → { car, name, type, color, label }
const aiProxies = new Map(); // clé PNJ (chez les invités) → voiture
let myName = localStorage.getItem('cl.name') || ('Pilote' + (100 + Math.floor(Math.random() * 900)));
let netSendT = 0, netAiT = 0, netHiT = 0;
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
function encState(c) {
  const p = c.curPos, q = c.curQuat, v = c.body.linvel(), w = c.body.angvel();
  return [r2(p.x), r2(p.y), r2(p.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w), r2(v.x), r2(v.y), r2(v.z), r2(w.x), r2(w.y), r2(w.z), r2(c.steer), r2(c.speed)];
}
function setNetState(car, s, flags = 0) { car.netS = { s, t: performance.now() }; car.netFlags = flags; }
function netIdOf(car) { if (car === player) return 'P:' + net.id; if (car.ai) return 'A:' + car.aiKey; return null; }
function carOfNetId(id) {
  if (!id) return null;
  if (id.startsWith('P:')) return remotes.get(id.slice(2))?.car;
  if (id.startsWith('A:')) return aiProxies.get(+id.slice(2));
  return null;
}
function netEvent(car, m) { if (!net.active) return; const id = netIdOf(car); if (!id) return; if (id.startsWith('A:') && !net.host) return; m.id = id; net.broadcast(m); }
async function ensureRemote(id, type, color, name) {
  let r = remotes.get(id);
  if (r && r.type === type && r.car && cars.includes(r.car)) { r.name = name; r.label.textContent = name; return r; }
  if (r?.car && cars.includes(r.car)) r.car.dispose();
  if (!r) { const label = document.createElement('div'); label.className = 'plabel'; document.body.appendChild(label); r = { label }; remotes.set(id, r); }
  r.type = type; r.color = color; r.name = name; r.label.textContent = name; r.car = null;
  await ensureModel(type);
  const car = new Car(0, -2000, 0, color, false, type); car.remote = true; car.input.handbrake = false; car.netName = name;
  r.car = car; return r;
}
function removeRemote(id) { const r = remotes.get(id); if (!r) return; if (net.active) toast(`${r.name || 'Un joueur'} a quitté la partie`, 'warn'); if (r.car && cars.includes(r.car)) r.car.dispose(); r.label.remove(); remotes.delete(id); updateNetUI(); }
function sendHi() { net.broadcast({ t: 'hi', name: myName, type: player.type, color: player.paintColor }); }
net.on('join', () => { sendHi(); updateNetUI(); });
net.on('leave', id => removeRemote(id));
net.on('closed', () => { for (const id of [...remotes.keys()]) removeRemote(id); for (const c of aiProxies.values()) c.dispose(); aiProxies.clear(); traffic.disabled = false; netStatus('Déconnecté de la partie.'); updateNetUI(); });
net.on('error', e => netStatus(String(e)));
net.on('msg', async m => {
  const from = m.from;
  if (m.t === 'hi') { await ensureRemote(from, m.type, m.color, m.name); updateNetUI(); return; }
  if (m.t === 'left') { removeRemote(from); return; }
  if (m.t === 'st') { const r = remotes.get(from); if (r?.car) setNetState(r.car, m.s); else if (!r) net.broadcast({ t: 'who' }); return; }
  if (m.t === 'who') { sendHi(); return; }
  if (m.t === 'horn') { const c = carOfNetId(m.id); if (c) hornSound(c.curPos, m.long); return; }
  if (m.t === 'ai' && !net.host) { // PNJ calculés par l'hôte
    const seen = new Set();
    for (const e of m.l) {
      const [key, type, color, flags, ...s] = e; seen.add(key);
      let c = aiProxies.get(key);
      if (!c) { if (aiProxies.has('pending' + key)) continue; aiProxies.set('pending' + key, 1); await ensureModel(type); aiProxies.delete('pending' + key); c = new Car(s[0], s[2], 0, color, false, type); c.remote = true; c.aiKey = key; TRAF.addCarLights(c); aiProxies.set(key, c); }
      setNetState(c, s, flags);
    }
    for (const [k, c] of [...aiProxies]) if (typeof k === 'number' && !seen.has(k)) { c.dispose(); aiProxies.delete(k); }
    return;
  }
  const car = carOfNetId(m.id); if (!car) return;
  if (m.t === 'def') { car.deform(new THREE.Vector3(...m.p), new THREE.Vector3(...m.d), m.a, m.r); car.damage = Math.min(100, car.damage + m.a * 60); }
  else if (m.t === 'brk') {
    const part = car.byName[m.part], vW = new THREE.Vector3(...(m.v || [0, 0, 0]));
    if (m.k === 'c' && part && !part.cracked) car.crack(part, part.center);
    else if (m.k === 's' && part?.attached) car.shatter(part, vW);
    else if (m.k === 'd' && part?.attached) car.detach(part, vW, new THREE.Vector3(0, 0, 1));
    else if (m.k === 'w' && !car.wheelDefs[m.i].off) car.loseWheel(m.i, vW);
  }
  else if (m.t === 'rep') car.repair();
  else if (m.t === 'bag') car.fireBag(m.b);
});
function netUpdate(dt) {
  if (!net.active) return;
  netSendT -= dt; netAiT -= dt; netHiT -= dt;
  if (netSendT <= 0) { netSendT = 1 / 15; net.broadcast({ t: 'st', s: encState(player) }); }
  if (netHiT <= 0) { netHiT = 3; sendHi(); }
  if (net.host && netAiT <= 0) {
    netAiT = 1 / 8;
    net.broadcast({ t: 'ai', l: traffic.brains.filter(b => cars.includes(b.car)).map(b => [b.car.aiKey, b.car.type, b.car.paintColor, (b.brakeOn ? 1 : 0) | (b.hazard ? 2 : 0) | (b.blink > 0 ? 4 : 0) | (b.blink < 0 ? 8 : 0) | (b.flashT > 0 ? 16 : 0), ...encState(b.car)]) });
  }
  // étiquettes des autres joueurs
  for (const r of remotes.values()) {
    if (!r.car) continue; const p = _v.copy(r.car.mesh.position); p.y += 2.1; const d = p.distanceTo(camera.position); p.project(camera);
    const vis = p.z < 1 && d < 150; r.label.style.display = vis ? 'block' : 'none';
    if (vis) { r.label.style.left = ((p.x + 1) / 2 * innerWidth) + 'px'; r.label.style.top = ((1 - p.y) / 2 * innerHeight) + 'px'; }
  }
  // feux des PNJ répliqués
  const blinkOn = (performance.now() / 385 | 0) % 2 === 0;
  for (const c of aiProxies.values()) {
    if (typeof c !== 'object' || !c.lamps) continue; const f = c.netFlags || 0;
    for (const b of c.lamps.brake) { b.visible = true; b.material.opacity = f & 1 ? 1 : 0.35; }
    for (const s of c.lamps.blinkL) s.visible = (f & 6) && blinkOn; for (const s of c.lamps.blinkR) s.visible = (f & 10) && blinkOn;
    for (const h of c.lamps.head) h.visible = !!(f & 16);
  }
}
// ---------- salon (menu) ----------
function netStatus(t) { const el = document.getElementById('mNetSt'); if (el) el.textContent = t; }
function updateNetUI() {
  const el = document.getElementById('mNetPl'); if (!el) return;
  if (!net.active) { el.textContent = ''; return; }
  el.innerHTML = `<b>${net.host ? 'Hôte' : 'Invité'} — salon ${net.code}</b> · ${remotes.size + 1} joueur(s) : ` + [myName + ' (toi)', ...[...remotes.values()].map(r => r.name)].join(', ') + '<br>' + [...remotes.entries()].map(([id, r]) => `<button data-tp="${id}">📍 Aller vers ${(r.name || '?').replace(/</g, '&lt;')}</button>`).join(' ');
  const mm = document.getElementById('mModes'); if (mm) mm.style.display = net.host ? 'flex' : 'none';
}
async function hostNet() {
  netStatus('Création du salon…');
  try {
    const code = await net.hostGame(); traffic.disabled = false;
    const link = location.origin + location.pathname + '?room=' + code;
    netStatus(`Salon ${code} — envoie ce lien à tes amis : ${link}`);
    document.getElementById('mNetLink').value = link; document.getElementById('mNetLink').style.display = 'block';
    updateNetUI();
  } catch (e) { netStatus('Impossible de créer le salon : ' + e.message); }
}
async function joinNet(code) {
  if (!code) return netStatus('Entre le code du salon (4 lettres).');
  netStatus('Connexion au salon ' + code.toUpperCase() + '…');
  try {
    await net.joinGame(code);
    traffic.disabled = true; traffic.clear();
    const off = (Math.random() - 0.5) * 40; player.repair(); player.place(TOWN_SPAWN.x, TOWN_SPAWN.z + off, 0);
    sendHi(); netStatus('Connecté au salon ' + net.code + ' !'); updateNetUI();
  } catch (e) { netStatus('Échec : ' + e.message); }
}

// ================== MULTI : joueurs à l'écran, chat, téléportation, modes de jeu ==================
let myPing = 0, frozen = false;
const GAME = { mode: 'libre', phase: 'idle', t: 0, wolf: null, scores: {}, out: new Set(), round: 0, winner: null, endT: 0 };
const ARENA = { x: 300, z: 120, r: 30 };
const pal = c => '#' + (c ?? 0xffffff).toString(16).padStart(6, '0');
// --- alertes et fil de discussion ---
function toast(text, cls = '') {
  const box = document.getElementById('toasts'); if (!box) return;
  const el = document.createElement('div'); el.className = 'toast ' + cls; el.textContent = text; box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3800); setTimeout(() => el.remove(), 4400);
}
function chatLine(name, text, color) {
  const feed = document.getElementById('chatFeed'); if (!feed) return;
  const el = document.createElement('div'); el.className = 'chatLine'; el.innerHTML = `<b style="color:${pal(color)}">${name.replace(/</g, '&lt;')}</b> ${text.replace(/</g, '&lt;')}`;
  feed.appendChild(el); while (feed.children.length > 7) feed.firstChild.remove(); setTimeout(() => el.classList.add('old'), 12000);
}
net.on('join', id => { if (net.host) setTimeout(() => net.broadcast({ t: 'game', g: gameSnapshot() }), 600); });
net.on('leave', id => { GAME.out.delete(id); if (net.host && GAME.wolf === id) setTimeout(pickWolf, 100); });
// --- ping (aller-retour jusqu'à l'hôte) ---
setInterval(() => { if (net.active && !net.host) net.broadcast({ t: 'pi', ts: performance.now() }); }, 2000);
// --- messages ---
net.on('msg', m => {
  const from = m.from;
  if (m.t === 'pi' && net.host) { net.broadcast({ t: 'po', ts: m.ts, to: from }); return; }
  if (m.t === 'po') { if (m.to === net.id) myPing = Math.round(performance.now() - m.ts); return; }
  if (m.t === 'hi') { const r = remotes.get(from); if (r) { if (!r.seen) { r.seen = true; toast(`${m.name} a rejoint la partie !`, 'good'); } r.ping = m.ping ?? r.ping; r.dmg = m.dmg ?? r.dmg; } return; }
  if (m.t === 'dmg') { const r = remotes.get(from); if (r) r.dmg = m.d; return; }
  if (m.t === 'chat') { const r = remotes.get(from); chatLine(r?.name || '?', m.text, r?.color); if (r?.car) sayBubble(r.car, `${r.name} : ${m.text}`); return; }
  if (m.t === 'game') { applyGame(m.g); return; }
  if (m.t === 'out' && net.host) { GAME.out.add(from); hostCheckRound(); return; }
  if (m.t === 'tag' && net.host) { hostTag(from, m.target); return; }
});
// --- état diffusé : dégâts + ping dans le « bonjour » ---
sendHi = function () { net.broadcast({ t: 'hi', name: myName, type: player.type, color: player.paintColor, ping: net.host ? 0 : myPing, dmg: Math.round(player.damage) }); };
setInterval(() => { if (net.active) net.broadcast({ t: 'dmg', d: Math.round(player.damage) }); }, 1000);

// --- chat : Entrée pour écrire ---
const chatIn = document.getElementById('chatIn');
addEventListener('keydown', e => { if (e.target === chatIn) return; if (e.code === 'Enter' && net.active && !menuOpen) { e.preventDefault(); chatIn.style.display = 'block'; chatIn.focus(); } });
chatIn?.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.code === 'Enter') { const t = chatIn.value.trim().slice(0, 120); chatIn.value = ''; chatIn.style.display = 'none'; chatIn.blur(); if (t) { net.broadcast({ t: 'chat', text: t }); chatLine(myName, t, player.paintColor); sayBubble(player, `${myName} : ${t}`); } }
  if (e.code === 'Escape') { chatIn.value = ''; chatIn.style.display = 'none'; chatIn.blur(); }
});
// pendant la saisie, les touches ne pilotent pas la voiture
addEventListener('keydown', e => { if (e.target?.tagName === 'INPUT') e.stopImmediatePropagation(); }, true);
addEventListener('keyup', e => { if (e.target?.tagName === 'INPUT') e.stopImmediatePropagation(); }, true);

// --- téléportation près d'un ami ---
function teleportTo(id) {
  const r = remotes.get(id); if (!r?.car) return;
  const q = r.car.curQuat, f = new THREE.Vector3(0, 0, 1).applyQuaternion(q).setY(0).normalize(), p = r.car.curPos.clone().addScaledVector(f, -9);
  player.place(p.x, p.z, Math.atan2(f.x, f.z)); toast(`Téléporté près de ${r.name}`);
}

// --- écran des joueurs (en haut à droite) ---
function updatePlayersHud() {
  const el = document.getElementById('players'); if (!el) return;
  if (!net.active) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  const rows = [{ id: net.id, name: myName + ' (toi)', color: player.paintColor, ping: net.host ? 0 : myPing, dmg: Math.round(player.damage) }, ...[...remotes.entries()].map(([id, r]) => ({ id, name: r.name, color: r.color, ping: r.ping, dmg: r.dmg }))];
  const modeName = { libre: 'Libre', derby: 'Démolition', loup: 'Le loup' }[GAME.mode];
  let h = `<button id="pChat" title="Discuter">💬</button><div class="ph">${net.host ? 'Hôte' : 'Invité'} · ${net.code} · ${modeName}${GAME.mode !== 'libre' && GAME.phase === 'play' ? ' · ' + fmtTime() : ''}</div>`;
  for (const r of rows) {
    const wolf = GAME.mode === 'loup' && GAME.wolf === r.id, out = GAME.mode === 'derby' && GAME.out.has(r.id);
    h += `<div class="pr${out ? ' ko' : ''}"><i style="background:${pal(r.color)}"></i><span>${wolf ? '🐺 ' : ''}${(r.name || '?').replace(/</g, '&lt;')}</span><em>${GAME.mode !== 'libre' ? (GAME.scores[r.id] || 0) + ' pt' : (r.dmg ?? 0) + ' %'}</em><small>${r.ping ?? '…'} ms</small></div>`;
  }
  el.innerHTML = h;
}
function fmtTime() { const s = Math.max(0, Math.ceil((GAME.mode === 'loup' ? 180 : 999) - GAME.t)); return GAME.mode === 'loup' ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `manche ${GAME.round}`; }

// --- modes de jeu (l'hôte décide, tout le monde applique) ---
function gameSnapshot() { return { mode: GAME.mode, phase: GAME.phase, t: GAME.t, wolf: GAME.wolf, scores: GAME.scores, out: [...GAME.out], round: GAME.round, winner: GAME.winner }; }
function allIds() { return [net.id, ...remotes.keys()].sort(); }
function hostStart(mode) {
  if (!net.host) return;
  GAME.mode = mode; GAME.phase = mode === 'libre' ? 'idle' : 'countdown'; GAME.t = 0; GAME.out = new Set(); GAME.winner = null; GAME.round = (GAME.round || 0) + 1;
  if (mode !== GAME.lastMode) { GAME.scores = {}; GAME.round = 1; } GAME.lastMode = mode;
  if (mode === 'loup') GAME.wolf = allIds()[Math.floor(Math.random() * allIds().length)];
  const g = gameSnapshot(); net.broadcast({ t: 'game', g }); GAME.phase = 'idle'; applyGame(g);
}
function pickWolf() { const ids = allIds(); GAME.wolf = ids[Math.floor(Math.random() * ids.length)]; net.broadcast({ t: 'game', g: gameSnapshot() }); applyGame(gameSnapshot()); }
function applyGame(g, start) {
  const prev = GAME.phase, prevWolf = GAME.wolf;
  Object.assign(GAME, g); GAME.out = new Set(g.out || []);
  if (g.phase === 'countdown' && prev !== 'countdown') startCountdown(start !== false);
  if (GAME.mode === 'loup' && GAME.wolf !== prevWolf && GAME.phase === 'play') { const n = GAME.wolf === net.id ? 'TOI' : remotes.get(GAME.wolf)?.name; banner(`🐺 ${n} est le loup !`, GAME.wolf === net.id ? 'bad' : ''); hornSound(player.curPos, true); }
  if (g.phase === 'end' && prev !== 'end') { const n = g.winner === net.id ? 'TU GAGNES' : (remotes.get(g.winner)?.name || '?') + ' gagne'; banner(`🏆 ${n} la manche !`, 'good'); }
  if (g.mode === 'libre' && prev !== 'idle') { banner('Mode libre'); frozen = false; }
  updatePlayersHud();
}
function spawnForMode() { // placement de chacun selon le mode
  const ids = allIds(), k = Math.max(0, ids.indexOf(net.id)), n = ids.length;
  player.repair();
  if (GAME.mode === 'derby') { const a = (k / n) * Math.PI * 2; const x = ARENA.x + Math.sin(a) * ARENA.r, z = ARENA.z + Math.cos(a) * ARENA.r; player.place(x, z, a + Math.PI); }
  else { const n0 = TOWNM.nodePos(3 + (k % 3), 2 + Math.floor(k / 3) % 3); player.place(n0.x - 1.75, n0.z + 30, 0); }
}
function startCountdown() {
  spawnForMode(); frozen = true;
  let c = 3; banner('3'); const iv = setInterval(() => { c--; if (c > 0) banner(String(c)); else { clearInterval(iv); banner('GO !', 'good'); frozen = false; if (net.host) { GAME.phase = 'play'; GAME.t = 0; net.broadcast({ t: 'game', g: gameSnapshot() }); } } }, 1000);
}
function hostCheckRound() { // démolition : le dernier qui roule gagne
  if (!net.host || GAME.mode !== 'derby' || GAME.phase !== 'play') return;
  const alive = allIds().filter(id => !GAME.out.has(id));
  if (alive.length <= 1 && allIds().length > 1) { GAME.winner = alive[0] || null; if (GAME.winner) GAME.scores[GAME.winner] = (GAME.scores[GAME.winner] || 0) + 1; GAME.phase = 'end'; net.broadcast({ t: 'game', g: gameSnapshot() }); applyGame(gameSnapshot()); setTimeout(() => { if (GAME.mode === 'derby' && GAME.phase === 'end') hostStart('derby'); }, 6000); }
}
function hostTag(from, target) { // le loup a touché quelqu'un
  if (GAME.mode !== 'loup' || GAME.phase !== 'play' || GAME.wolf !== from || (GAME.tagT || 0) > GAME.t) return;
  GAME.wolf = target; GAME.tagT = GAME.t + 3; net.broadcast({ t: 'game', g: gameSnapshot() }); applyGame(gameSnapshot());
}
// collision avec un autre joueur : si je suis le loup, je l'attrape
function onPlayerHitRemote(car, mag) {
  if (GAME.mode !== 'loup' || GAME.phase !== 'play' || GAME.wolf !== net.id || mag < 1.2) return;
  const id = [...remotes.entries()].find(([, r]) => r.car === car)?.[0]; if (!id) return;
  if (net.host) hostTag(net.id, id); else net.broadcast({ t: 'tag', target: id });
}
let gameTick = 0, outSent = false;
function updateGame(dt) {
  if (!net.active) return;
  const now = performance.now(); dt = Math.min(1, (now - (updateGame.last || now)) / 1000); updateGame.last = now; // horloge réelle
  GAME.t += dt;
  // démolition : je suis éliminé si ma voiture ne peut plus rouler
  if (GAME.mode === 'derby' && GAME.phase === 'play' && !GAME.out.has(net.id) && !outSent) {
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(player.curQuat).y; player.flipT = up < 0.3 ? (player.flipT || 0) + dt : 0;
    if (player.damage >= 85 || (player.engine ?? 1) < 0.12 || player.flipT > 4 || player.wheelDefs.filter(w => w.off).length >= 2) {
      outSent = true; banner('💥 ÉLIMINÉ', 'bad'); if (net.host) { GAME.out.add(net.id); hostCheckRound(); } else net.broadcast({ t: 'out' });
    }
  }
  if (GAME.phase !== 'play') outSent = false;
  // le loup : 1 point par seconde pour tous ceux qui ne sont pas le loup ; manche de 3 minutes
  if (net.host && GAME.mode === 'loup' && GAME.phase === 'play') {
    gameTick += dt; if (gameTick >= 1) { gameTick -= 1; for (const id of allIds()) if (id !== GAME.wolf) GAME.scores[id] = (GAME.scores[id] || 0) + 1; net.broadcast({ t: 'game', g: gameSnapshot() }); }
    if (GAME.t > 180) { const best = Object.entries(GAME.scores).sort((a, b) => b[1] - a[1])[0]; GAME.winner = best?.[0]; GAME.phase = 'end'; net.broadcast({ t: 'game', g: gameSnapshot() }); applyGame(gameSnapshot()); setTimeout(() => { if (GAME.mode === 'loup' && GAME.phase === 'end') hostStart('loup'); }, 7000); }
  }
  // étiquettes : loup en rouge, éliminé en gris
  for (const [id, r] of remotes) { const wolf = GAME.mode === 'loup' && GAME.wolf === id, out = GAME.mode === 'derby' && GAME.out.has(id); r.label.textContent = (wolf ? '🐺 ' : '') + r.name + (out ? ' (KO)' : ''); r.label.style.background = wolf ? 'rgba(220,40,40,.9)' : out ? 'rgba(90,90,90,.85)' : ''; }
  if ((updateGame.hudT = (updateGame.hudT || 0) - dt) <= 0) { updateGame.hudT = 0.25; updatePlayersHud(); }
}
function banner(text, cls = '') { const b = document.getElementById('banner'); if (!b) return; b.textContent = text; b.className = 'show ' + cls; clearTimeout(banner.t); banner.t = setTimeout(() => b.className = '', 1600); }
// tableau des scores (Tab maintenu)
addEventListener('keydown', e => { if (e.code === 'Tab' && net.active) { e.preventDefault(); showScores(true); } });
addEventListener('keyup', e => { if (e.code === 'Tab') showScores(false); });
function showScores(on) {
  const el = document.getElementById('scores'); if (!el) return; el.style.display = on ? 'block' : 'none'; if (!on) return;
  const rows = allIds().map(id => ({ id, name: id === net.id ? myName + ' (toi)' : remotes.get(id)?.name || '?', s: GAME.scores[id] || 0 })).sort((a, b) => b.s - a.s);
  el.innerHTML = `<h3>Scores — ${{ libre: 'mode libre', derby: 'Démolition', loup: 'Le loup' }[GAME.mode]}</h3>` + rows.map((r, i) => `<div><span>${i + 1}. ${r.name.replace(/</g, '&lt;')}</span><b>${r.s}</b></div>`).join('');
}

// change de modèle (touches 1-4) : la nouvelle voiture prend la place de l'ancienne
async function switchType(t) {
  await ensureModel(t, true);
  const old = player, f = _f.set(0, 0, 1).applyQuaternion(old.curQuat);
  const color = old.paintColor;
  old.dispose();
  player = new Car(old.curPos.x, old.curPos.z, Math.atan2(f.x, f.z), color, true, t);
  hud.model.textContent = `Modèle : ${TYPES[t].name} — ${TYPES[t].mass} kg, ${Math.round(TYPES[t].power / 736)} ch`;
  if (menuOpen) refreshMenu();
  if (net.active) sendHi();
}

const hud = { spd: document.getElementById('spd'), dmgT: document.getElementById('dmgT'), dmgB: document.getElementById('dmgB'), gT: document.getElementById('gT'), shock: document.getElementById('shock'), slow: document.getElementById('slow'), cam: document.getElementById('cam'), test: document.getElementById('test'), model: document.getElementById('model'), rp: document.getElementById('rp'), rpTxt: document.getElementById('rpTxt'), rpBar: document.getElementById('rpBar'), rpHint: document.getElementById('rpHint') };
let shake = 0, shockT = 0;
function koMsg() { hud.shock.textContent = 'INCONSCIENT'; hud.shock.style.opacity = 1; shockT = 4; }
function onImpact(car, mag) {
  if (mag > 4 && typeof traffic !== 'undefined') { const r = (traffic.recent ||= []); if (!r.some(x => x.pos.distanceTo(car.curPos) < 12 && traffic.t - x.t < 20)) r.push({ pos: car.curPos.clone(), t: traffic.t, car }); }
  if (mag > 4 && typeof peds !== 'undefined') peds.onCrash(car.curPos, mag);
  if (mag > 3.5 && (car === player || car.curPos.distanceTo(player.curPos) < 40) && (lastCrash.step < 0 || simStep - lastCrash.step > 120)) {
    lastCrash = { step: simStep, car };
    hud.rpHint.style.opacity = 1; clearTimeout(hud.rpHintT); hud.rpHintT = setTimeout(() => hud.rpHint.style.opacity = 0, 6000);
  }
  const g = mag / (G * 0.07); // impulsion étalée sur ~70 ms (pulse de crash typique)
  const d = car.curPos.distanceTo(player.curPos);
  if (d < 60) crashSound(mag * Math.max(0.2, 1 - d / 60));
  if (car === player) {
    shake = Math.min(1.2, shake + mag * 0.05);
    hud.gT.textContent = `Dernier choc : ${g.toFixed(0)} g`;
    if (mag > 4) { hud.shock.textContent = `${g.toFixed(0)} g !`; hud.shock.style.opacity = 1; shockT = 1.5; }
  }
}

const keys = {};
let timeScale = 1, camMode = 0, testSpeed = 56;
// banc de crash test : la voiture est lancée à vitesse exacte et tenue jusqu'au choc (comme un chariot)
let testMode = 'frontal';
const TESTS = {
  frontal: { name: 'Frontal 100 % (mur)' },
  decale: { name: 'Frontal décalé 40 %' },
  poteau: { name: 'Poteau latéral' },
  lateral: { name: 'Choc latéral (voiture)' },
  chariot: { name: 'Tonneaux (essai sur chariot)' },
  tonneaux: { name: 'Tonneaux (glissade + bordure)' },
  tremplin: { name: 'Rampe de vrille' },
  falaise: { name: 'Chute de la falaise' },
};
async function crashTest(kmh, mode = testMode) {
  if (mode === 'chariot') return dollyTest(kmh);
  if (mode === 'lateral') await spawnTarget(-30, 200);
  player.repair();
  const v = kmh / 3.6, k = player.k;
  let x = 0, z = 205 - 14 - kmh * 0.05, yaw = 0, dir = new THREE.Vector3(0, 0, 1);
  if (mode === 'decale') x = 15 + 0.9 * k[0] - 0.72 * k[0];
  if (mode === 'poteau') { x = 29; z = 200.3; dir.set(1, 0, 0); } // flanc conducteur (gauche) contre le poteau Ø 254 mm en x = 41
  if (mode === 'lateral') { x = -30; z = 172; }
  if (mode === 'tremplin') { x = 35; z = 0; }
  if (mode === 'tonneaux') { x = -30; z = 236; yaw = Math.PI / 2; } // de travers : le flanc droit file vers la bordure (z = 262)
  if (mode === 'falaise') { x = -145; z = 130; }
  if (mode === 'falaise') { player.body.setTranslation({ x, y: 18 + player.bodyY + 0.3, z }, true); player.place(x, z, yaw); player.body.setTranslation({ x, y: 18 + player.bodyY + 0.3, z }, true); }
  else player.place(x, z, yaw);
  player.body.setLinvel({ x: dir.x * v, y: 0, z: dir.z * v }, true); player.lastV.set(dir.x * v, 0, dir.z * v);
  player.cruise = v; player.cruiseDir = dir.clone();
  if (mode === 'falaise') { player.curPos.y = 18 + player.bodyY; player.prevPos.copy(player.curPos); }
}
let target = null;
// essai de retournement sur chariot (type FMVSS 208) : voiture éjectée de côté, inclinée de 23°, qui part en tonneaux
function dollyTest(kmh) {
  player.repair();
  const x = 130, z = 0, yaw = Math.PI / 2, v = kmh / 3.6;
  player.place(x, z, yaw);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(23)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  const b = player.body;
  b.setTranslation({ x, y: player.bodyY + 0.45, z }, true); b.setRotation(q, true);
  b.setLinvel({ x: 0, y: 0.5, z: v }, true); b.setAngvel({ x: 1.2, y: 0, z: 0 }, true);
  player.lastV.set(0, 0.5, v); player.curPos.set(x, player.bodyY + 0.45, z); player.prevPos.copy(player.curPos); player.curQuat.copy(q); player.prevQuat.copy(q);
  player.cruise = 0;
}
async function spawnTarget(x, z) { // voiture cible immobile, de profil
  if (target && cars.includes(target)) target.dispose();
  const t = REAL_KEYS[Math.random() * REAL_KEYS.length | 0]; await ensureModel(t);
  target = new Car(x, z, Math.PI / 2, COLORS[Math.random() * COLORS.length | 0], false, t);
}
function clearDebris() {
  for (const o of dyn.filter(o => o.debris)) { world.removeRigidBody(o.body); scene.remove(o.mesh); dyn.splice(dyn.indexOf(o), 1); }
  for (const c of cars.filter(c => c !== player)) c.dispose();
  shAct.fill(0); for (let i = 0; i < SHN; i++) { _m4.makeTranslation(0, -100, 0); shMesh.setMatrixAt(i, _m4); } shMesh.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < SKN; i++) { _m4.makeTranslation(0, -100, 0); skMesh.setMatrixAt(i, _m4); } skMesh.instanceMatrix.needsUpdate = true;
  skI = 0; skMesh.count = 0; shI = 0; shMesh.count = 0;
}
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyR') { player.repair(); const f = _f.set(0, 0, 1).applyQuaternion(player.curQuat); player.place(player.curPos.x, player.curPos.z, Math.atan2(f.x, f.z)); }
  if (e.code === 'KeyT') { timeScale = timeScale === 1 ? 0.25 : 1; hud.slow.style.display = timeScale < 1 ? 'block' : 'none'; }
  if (e.code === 'KeyC') {
    camMode = (camMode + 1) % 5;
    if (camMode === 4) { free.pos.copy(camera.position); const d = camera.getWorldDirection(_v); free.yaw = Math.atan2(d.x, d.z); free.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)); }
    hud.cam.textContent = CAM_NAMES[camMode];
  }
if (e.code === 'KeyH') { const h = document.getElementById('help'); h.style.display = h.style.display === 'none' ? '' : 'none'; }
    if (e.code === 'KeyL') crashTest(testSpeed);
  const dn = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'].indexOf(e.code);
  if (dn >= 0 && TYPE_KEYS[dn] && !e.repeat) switchType(TYPE_KEYS[dn]);
  if (e.code === 'Equal' || e.code === 'NumpadAdd') { testSpeed = Math.min(200, testSpeed + 10); hud.test.textContent = `Crash test (L) : ${testSpeed} km/h`; }
  if (e.code === 'Minus' || e.code === 'Digit6' || e.code === 'NumpadSubtract') { testSpeed = Math.max(10, testSpeed - 10); hud.test.textContent = `Crash test (L) : ${testSpeed} km/h`; }
  if (e.code === 'KeyE') {
    const f = _f.set(0, 0, 1).applyQuaternion(player.curQuat); f.y = 0; f.normalize();
    const t = REAL_KEYS[Math.random() * REAL_KEYS.length | 0], x = player.curPos.x + f.x * 14, z = player.curPos.z + f.z * 14, yaw = Math.atan2(f.x, f.z) + Math.PI / 2;
    ensureModel(t).then(() => new Car(x, z, yaw, COLORS[Math.random() * COLORS.length | 0], false, t));
  }
});
addEventListener('keyup', e => keys[e.code] = false);

// ---------- manette + tactile ----------
const TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const touchIn = { thr: 0, brk: 0, left: 0, right: 0, hb: false };
let padPrev = [];
function pollPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = [...pads].find(p => p && p.connected); if (!gp) return null;
  const b = i => gp.buttons[i] ? (gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0)) : 0;
  const pressed = i => b(i) > 0.5 && !(padPrev[i] > 0.5);
  const dz = v => Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88;
  const out = { thr: b(7), brk: b(6), steer: -dz(gp.axes[0] || 0), hb: b(0) > 0.5, rx: dz(gp.axes[2] || 0), ry: dz(gp.axes[3] || 0) };
  if (pressed(3)) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' }));       // Y : caméra
  if (pressed(1)) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' }));       // B : réparer
  if (pressed(2)) playerHorn();                                                       // X : klaxon
  if (pressed(9)) toggleMenu();                                                        // Start : menu
  if (pressed(8)) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' }));       // Select : replay
  if (pressed(4)) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' }));       // LB : ralenti
  if (pressed(5)) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL' }));       // RB : crash test
  padPrev = gp.buttons.map(x => x.value || (x.pressed ? 1 : 0));
  return out;
}
function playerHorn() { hornSound(player.curPos, false); traffic.onPlayerHorn?.(); peds.onHorn(player.curPos); netEvent(player, { t: 'horn' }); }
addEventListener('keydown', e => { if (e.code === 'KeyK' && !e.repeat) playerHorn(); });

function buildTouchUI() {
  document.body.classList.add('touch');
  const ui = document.createElement('div'); ui.id = 'tui';
  ui.innerHTML = `
  <div class="tb steer" id="tL">◀</div><div class="tb steer" id="tR">▶</div>
  <div class="tb pedal" id="tBrk"><span>FREIN</span></div><div class="tb pedal gas" id="tThr"><span>GAZ</span></div>
  <div class="tsmall" id="tTop">
    <div class="ts" data-k="Space" id="tHB">⛔</div><div class="ts" id="tHorn">📯</div><div class="ts" data-k="KeyC">🎥</div>
    <div class="ts" data-k="KeyP">⏪</div><div class="ts" data-k="KeyR">🔧</div><div class="ts" id="tMenu">☰</div>
  </div>`;
  document.body.appendChild(ui);
  const hold = (id, on, off) => { const el = document.getElementById(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) {} el.classList.add('on'); on(e, el); });
    const up = e => { el.classList.remove('on'); off(e, el); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('pointermove', e => { if (el.classList.contains('on')) on(e, el); });
  };
  // pédales progressives : plus on appuie haut sur la pédale, plus c'est fort
  const pedal = (e, el) => { const r = el.getBoundingClientRect(); return THREE.MathUtils.clamp(0.35 + (r.bottom - e.clientY) / r.height, 0.35, 1); };
  hold('tThr', (e, el) => touchIn.thr = pedal(e, el), () => touchIn.thr = 0);
  hold('tBrk', (e, el) => touchIn.brk = pedal(e, el), () => touchIn.brk = 0);
  hold('tL', () => touchIn.left = 1, () => touchIn.left = 0);
  hold('tR', () => touchIn.right = 1, () => touchIn.right = 0);
  hold('tHB', () => touchIn.hb = true, () => touchIn.hb = false);
  document.getElementById('tHorn').addEventListener('pointerdown', e => { e.preventDefault(); playerHorn(); });
  document.getElementById('tMenu').addEventListener('pointerdown', e => { e.preventDefault(); toggleMenu(); });
  for (const el of ui.querySelectorAll('.ts[data-k]')) if (el.id !== 'tHB') el.addEventListener('pointerdown', e => { e.preventDefault(); dispatchEvent(new KeyboardEvent('keydown', { code: el.dataset.k })); });
  // glisser sur l'écran (hors boutons) : tourner la caméra
  let last = null;
  renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') last = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!last || e.pointerId !== last.id) return; const dx = e.clientX - last.x, dy = e.clientY - last.y; last.x = e.clientX; last.y = e.clientY;
    if (RP.on) RP.yaw -= dx * 0.008; else if (camMode === 4) { free.yaw -= dx * 0.005; free.pitch = THREE.MathUtils.clamp(free.pitch - dy * 0.005, -1.5, 1.5); }
    else { orbit.yaw -= dx * 0.008; orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * 0.005, -0.1, 1.3); orbit.t = 3; }
  });
  renderer.domElement.addEventListener('pointerup', () => last = null);
}
if (TOUCH) buildTouchUI();
let steerTouch = 0;

function readInput() {
  const k = c => keys[c] ? 1 : 0;
  const i = player.input;
  if (camMode === 4) { i.throttle = 0; i.brake = 0; i.steer = 0; i.handbrake = false; return; } // la caméra libre prend le clavier
  const pad = pollPad();
  const ts = touchIn.left - touchIn.right; steerTouch += THREE.MathUtils.clamp(ts - steerTouch, -0.09, 0.09); // volant tactile progressif
  if (!ts && Math.abs(steerTouch) < 0.1) steerTouch = 0;
  const kSteer = Math.max(k('KeyA'), k('KeyQ'), k('ArrowLeft')) - Math.max(k('KeyD'), k('ArrowRight'));
  i.throttle = Math.max(k('KeyW'), k('KeyZ'), k('ArrowUp'), pad ? pad.thr : 0, touchIn.thr);
  i.brake = Math.max(k('KeyS'), k('ArrowDown'), pad ? pad.brk : 0, touchIn.brk);
  i.steer = kSteer || (pad && pad.steer) || steerTouch;
  i.handbrake = !!keys.Space || (pad && pad.hb) || touchIn.hb;
  if (frozen) { i.throttle = 0; i.brake = 1; i.handbrake = true; }
  if (pad && (pad.rx || pad.ry)) { orbit.yaw -= pad.rx * 0.06; orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + pad.ry * 0.03, -0.1, 1.3); orbit.t = 2; }
}

// caméra
const camPos = new THREE.Vector3(0, 4, -8), camLook = new THREE.Vector3();
let camYaw = 0;
const CAM_NAMES = ['Caméra : poursuite', 'Caméra : capot', 'Caméra : côté', 'Caméra : intérieur', 'Caméra libre — ZQSD, Espace/Shift, souris, molette'];
// souris : orbite autour de la voiture (poursuite) ou regard (caméra libre)
const free = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, speed: 12 }, orbit = { yaw: 0, pitch: 0.3, dist: 7, t: 0 };
let drag = false;
renderer.domElement.addEventListener('mousedown', () => drag = true);
addEventListener('mouseup', () => drag = false);
addEventListener('mousemove', e => {
  if (!drag) return;
  if (camMode === 4) { free.yaw -= e.movementX * 0.004; free.pitch = THREE.MathUtils.clamp(free.pitch - e.movementY * 0.004, -1.5, 1.5); }
  else if (camMode === 0) { orbit.yaw -= e.movementX * 0.006; orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + e.movementY * 0.004, -0.1, 1.3); orbit.t = 3; }
});
addEventListener('wheel', e => {
  if (camMode === 4) free.speed = THREE.MathUtils.clamp(free.speed * (e.deltaY > 0 ? 0.8 : 1.25), 1, 120);
  else if (camMode === 0) orbit.dist = THREE.MathUtils.clamp(orbit.dist * (e.deltaY > 0 ? 1.1 : 0.9), 3, 30);
}, { passive: true });
function updateCamera(dt) {
  const p = player.ejected && camMode === 0 ? player.ejected.torso.mesh.position : player.mesh.position, f = _f.set(0, 0, 1).applyQuaternion(player.mesh.quaternion);
  const yaw = Math.atan2(f.x, f.z);
  let dy = yaw - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); camYaw += dy * Math.min(1, dt * 4);
  if (camMode === 0) { // poursuite (+ orbite souris qui revient doucement derrière)
    if (!drag) { orbit.t -= dt; if (orbit.t < 0) { orbit.yaw *= 1 - Math.min(1, dt * 1.5); orbit.pitch += (0.3 - orbit.pitch) * Math.min(1, dt * 1.5); } }
    const a = camYaw + orbit.yaw, D = orbit.dist, h = Math.cos(orbit.pitch) * D;
    const tgt = _v.set(p.x - Math.sin(a) * h, p.y + 0.8 + Math.sin(orbit.pitch) * D, p.z - Math.cos(a) * h);
    camPos.lerp(tgt, Math.min(1, dt * (drag ? 20 : 6))); camLook.set(p.x, p.y + 0.8, p.z);
  } else if (camMode === 4) { // caméra libre
    const k = c => keys[c] ? 1 : 0, sp = free.speed * (keys.ControlLeft ? 4 : 1) * dt;
    const fw = _f.set(Math.sin(free.yaw) * Math.cos(free.pitch), Math.sin(free.pitch), Math.cos(free.yaw) * Math.cos(free.pitch));
    const rt = _r.set(-Math.cos(free.yaw), 0, Math.sin(free.yaw));
    const mv = Math.max(k('KeyW'), k('KeyZ'), k('ArrowUp')) - Math.max(k('KeyS'), k('ArrowDown'));
    const st = Math.max(k('KeyD'), k('ArrowRight')) - Math.max(k('KeyA'), k('KeyQ'), k('ArrowLeft'));
    free.pos.addScaledVector(fw, mv * sp).addScaledVector(rt, st * sp); free.pos.y += (k('Space') - k('ShiftLeft')) * sp;
    free.pos.y = Math.max(0.15, free.pos.y);
    camPos.copy(free.pos); camLook.copy(free.pos).add(fw);
  } else if (camMode === 1) { // capot
    camPos.copy(_v.set(0, 0.95, 0.3).applyQuaternion(player.mesh.quaternion).add(p));
    camLook.copy(_v.set(0, 0.8, 10).applyQuaternion(player.mesh.quaternion).add(p));
  } else if (camMode === 2) { // spectateur latéral
    const tgt = _v.set(p.x + Math.cos(camYaw) * 9, p.y + 1.5, p.z - Math.sin(camYaw) * 9);
    camPos.lerp(tgt, Math.min(1, dt * 3)); camLook.set(p.x, p.y + 0.5, p.z);
  }
  const inside = camMode === 3;
  for (const m of player.driver.headMeshes) m.visible = !inside;
  if (inside) { // intérieur : les yeux du conducteur suivent sa tête (coup du lapin, airbag…)
    const hd = player.driver.head; player.mesh.updateMatrixWorld(true);
    hd.getWorldPosition(camera.position); camera.position.add(_v.set(0, 0.03, 0.07).applyQuaternion(hd.getWorldQuaternion(_qq)));
    camera.quaternion.copy(_qq).multiply(_q.setFromEuler(_e.set(0.1, Math.PI, 0)));
    if (shake > 0) { camera.rotateZ((Math.random() - 0.5) * shake * 0.05); camera.rotateX((Math.random() - 0.5) * shake * 0.04); shake = Math.max(0, shake - dt * 2.5); }
    camera.fov = 75; camera.near = 0.03; camera.updateProjectionMatrix();
  } else {
    if (camera.fov !== 65) { camera.fov = 65; camera.near = 0.1; camera.updateProjectionMatrix(); }
    camera.position.copy(camPos);
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake * 0.4; camera.position.y += (Math.random() - 0.5) * shake * 0.4; shake = Math.max(0, shake - dt * 2.5); }
    camera.lookAt(camLook);
  }
  sun.position.copy(p).addScaledVector(SUN_DIR, 90); sun.target.position.copy(p);
}

let acc = 0, last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (RP.on) { replayFrame(dt); updateSmoke(0); sky.position.copy(camera.position); renderer.render(scene, camera); requestAnimationFrame(frame); return; }
  readInput();
  acc += dt * timeScale;
  updateWeather(dt);
  streamColliders(dt);
  let nSteps = 0;
  if (acc > H * 4) acc = H * 4; // jamais plus de 4 pas de physique par image (pas d'emballement si une image est lente)
  while (acc >= H && nSteps++ < 4) {
    traffic.update(H);
    for (const c of cars) c.step(H);
    world.step();
    for (const c of cars) c.postStep();
    simStep++; recordFrame();
    acc -= H;
  }
  const alpha = acc / H;
  for (const c of cars) c.render(alpha);
  for (const o of dyn) { const t = o.body.translation(), q = o.body.rotation(); o.mesh.position.set(t.x, t.y, t.z); o.mesh.quaternion.set(q.x, q.y, q.z, q.w); }
  const sdt = dt * timeScale;
  updateRagdolls(sdt);
  updateSparks(sdt); updateShards(sdt); updateSmoke(sdt);
  for (const c of cars) c.updateBags(sdt);
  if (player.dust > 0) { // poudre de talc / gaz de l'airbag dans l'habitacle
    player.dust -= sdt;
    if (Math.random() < 0.7) puff(_v.set((Math.random() - 0.5) * 1.2, 0.35 + Math.random() * 0.35, (Math.random() - 0.4) * 1.4).applyQuaternion(player.mesh.quaternion).add(player.mesh.position), 0xf4f1ea, 0.25, 0.05, 3, 0.12);
  }
  TOWNM.updateTown(town, traffic.t);
  peds.update(dt * timeScale, traffic.inTown(player.curPos));
  updateSirens();
  updateBubbles(dt);
  netUpdate(dt); updateGame(dt);
  updateLoops(player, dt);
  updateCamera(dt);
  hud.spd.innerHTML = `${Math.round(Math.abs(player.speed) * 3.6)} <small>km/h</small>`;
  hud.dmgT.textContent = `${Math.round(player.damage)} %`; hud.dmgB.style.width = player.damage + '%';
  if (shockT > 0) { shockT -= dt; if (shockT <= 0) hud.shock.style.opacity = 0; }
  sky.position.copy(camera.position); // le ciel suit la caméra
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
// ---------- menu sandbox (M) ----------
const menu = document.createElement('div'); menu.id = 'menu';
menu.innerHTML = `<h2>CRASH LAB — menu</h2>
<div class="sec">Multijoueur (jusqu'à 8 dans la même partie)</div>
<div class="row"><input id="mNetName" maxlength="16" placeholder="Pseudo" style="flex:1;min-width:120px;width:auto;padding:7px;border-radius:8px;border:1px solid #39424f;background:#151a22;color:#fff"><button id="mNetHost">Créer une partie</button></div>
<div class="row"><input id="mNetCode" maxlength="4" placeholder="Code" style="width:90px;padding:7px;border-radius:8px;border:1px solid #39424f;background:#151a22;color:#fff;text-transform:uppercase"><button id="mNetJoin">Rejoindre</button><button id="mNetLeave">Quitter</button></div>
<input id="mNetLink" readonly onclick="this.select()" style="display:none;margin-top:6px;padding:6px;border-radius:8px;border:1px solid #39424f;background:#151a22;color:#9fd">
<div id="mNetSt" class="hint"></div><div id="mNetPl" class="hint"></div>
<div class="row" id="mModes" style="display:none"><button data-mode="libre">Libre</button><button data-mode="derby">💥 Démolition</button><button data-mode="loup">🐺 Le loup</button></div>
<div class="hint">Entrée : discuter · Tab : scores · Démolition = le dernier qui roule gagne · Le loup = touche un joueur pour lui refiler le loup</div>
<div class="sec">Lieu</div><div class="row"><button id="mTown">Ville (trafic, feux, chantier)</button><button id="mLab">Labo de crash test</button></div>
<div class="sec">Modèle</div><div class="row" id="mModels"></div>
<div class="sec">Crash test</div><div class="row" id="mTests"></div>
<div class="sec">Vitesse : <b id="mSpdV"></b></div><input type="range" id="mSpd" min="10" max="200" step="5">
<div class="row"><button id="mGo" class="go">LANCER LE TEST (L)</button></div>
<div class="sec">Conducteur</div><div class="row" id="mBelt"></div>
<div class="sec">Météo</div><div class="row" id="mWeather"></div>
<div class="sec">Temps</div><div class="row" id="mTime"></div>
<div class="row"><button id="mReplay">Revoir le crash (P)</button><button id="mRep">Réparer (R)</button><button id="mClr">Nettoyer débris + voitures</button><button id="mCar">Poser une voiture (E)</button></div>
<div class="hint">M : fermer · la simulation est en pause pendant le menu</div>`;
document.body.appendChild(menu);
const css = document.createElement('style'); css.textContent = `#menu{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(12,16,22,.92);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:18px 22px;width:min(560px,92vw);display:none;z-index:20;font-size:14px}
#menu h2{margin:0 0 8px;font-size:20px;letter-spacing:.05em}#menu .sec{margin:12px 0 6px;opacity:.75;font-size:12px;text-transform:uppercase;letter-spacing:.08em}
#menu .row{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}#menu button{background:#232a35;color:#fff;border:1px solid #39424f;border-radius:8px;padding:7px 11px;cursor:pointer;font:inherit}
#menu button.on{background:#d94a2b;border-color:#ff7a5a}#menu button.go{background:#d94a2b;font-weight:800;width:100%;padding:10px}#menu input{width:100%}#menu .hint{margin-top:10px;font-size:12px;opacity:.6}`;
document.head.appendChild(css);
let menuOpen = false, preMenuScale = 1;
const mk = (id, items, cur, fn) => { const el = document.getElementById(id); el.innerHTML = ''; for (const [k, label] of items) { const b = document.createElement('button'); b.textContent = label; if (k === cur) b.className = 'on'; b.onclick = () => { fn(k); refreshMenu(); }; el.appendChild(b); } };
function refreshMenu() {
  mk('mModels', TYPE_KEYS.map(k => [k, TYPES[k].name]), player.type, k => switchType(k));
  mk('mTests', Object.entries(TESTS).map(([k, t]) => [k, t.name]), testMode, k => testMode = k);
  mk('mBelt', [[true, 'Ceinture attachée'], [false, 'Sans ceinture (éjection possible)']], belt, k => belt = k);
  mk('mWeather', [[0, 'Temps sec'], [1, 'Pluie']], weather.target, k => weather.target = k);
  mk('mTime', [[1, 'Normal'], [0.25, 'Ralenti ×0.25'], [0.1, 'Super ralenti ×0.1']], preMenuScale, k => preMenuScale = k);
  document.getElementById('mSpd').value = testSpeed; document.getElementById('mSpdV').textContent = testSpeed + ' km/h';
}
document.getElementById('mSpd').oninput = e => { testSpeed = +e.target.value; document.getElementById('mSpdV').textContent = testSpeed + ' km/h'; hud.test.textContent = `Crash test (L) : ${TESTS[testMode].name}, ${testSpeed} km/h`; };
document.getElementById('mGo').onclick = () => { toggleMenu(false); crashTest(testSpeed); };
document.getElementById('mRep').onclick = () => { toggleMenu(false); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR' })); };
document.getElementById('mClr').onclick = () => clearDebris();
document.getElementById('mNetName').value = myName;
document.getElementById('mNetName').onchange = e => { myName = e.target.value.trim().slice(0, 16) || myName; localStorage.setItem('cl.name', myName); if (net.active) sendHi(); updateNetUI(); };
document.getElementById('mNetHost').onclick = () => hostNet();
document.getElementById('mNetJoin').onclick = () => joinNet(document.getElementById('mNetCode').value);
document.getElementById('mNetPl').onclick = e => { const id = e.target.dataset?.tp; if (id) { teleportTo(id); toggleMenu(false); } };
document.getElementById('mModes').onclick = e => { const m = e.target.dataset?.mode; if (m) { hostStart(m); toggleMenu(false); } };
document.getElementById('players').onclick = e => { if (e.target.id === 'pChat') { chatIn.style.display = 'block'; chatIn.focus(); } };
document.getElementById('mNetLeave').onclick = () => { net.leave(); for (const id of [...remotes.keys()]) removeRemote(id); for (const c of aiProxies.values()) if (typeof c === 'object') c.dispose(); aiProxies.clear(); traffic.disabled = false; netStatus('Partie quittée.'); updateNetUI(); };
document.getElementById('mTown').onclick = () => { toggleMenu(false); goTown(); };
document.getElementById('mLab').onclick = () => { toggleMenu(false); goLab(); };
document.getElementById('mReplay').onclick = () => { toggleMenu(false); startReplay(); };
document.getElementById('mCar').onclick = () => { toggleMenu(false); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); };
function toggleMenu(open = !menuOpen) {
  menuOpen = open; menu.style.display = open ? 'block' : 'none';
  if (open) { preMenuScale = timeScale; timeScale = 0; refreshMenu(); }
  else { timeScale = preMenuScale; hud.slow.style.display = timeScale < 1 ? 'block' : 'none'; hud.slow.textContent = `RALENTI ×${timeScale}`; hud.test.textContent = `Crash test (L) : ${TESTS[testMode].name}, ${testSpeed} km/h`; }
}
addEventListener('keydown', e => { if (e.code === 'KeyM') toggleMenu(); });

window.CL = { GAME, hostStart, hostTag, teleportTo, get player() { return player; }, weather, STREAM, world, dyn, recordFrame, peds, net, remotes, aiProxies, hostNet, joinNet, traffic, town, goTown, goLab, TOWNM, startReplay, stopReplay, RP, REC, get lastCrash() { return lastCrash; }, renderer, scene, set belt(v) { belt = v; }, get belt() { return belt; }, toggleMenu, get testMode() { return testMode; }, set testMode(v) { testMode = v; }, crashTest, switchType, get player() { return player; }, setSlow(v) { timeScale = v; hud.slow.style.display = v < 1 ? 'block' : 'none'; hud.slow.textContent = `RALENTI ×${v}`; }, cars, free, camera, THREE, get camMode() { return camMode; }, set camMode(v) { camMode = v; hud.cam.textContent = CAM_NAMES[v]; } }; // outil de test
goTown(); // on démarre en ville
const roomQ = new URLSearchParams(location.search).get('room'); if (roomQ) setTimeout(() => joinNet(roomQ), 800);
document.getElementById('load').remove();
requestAnimationFrame(frame);
