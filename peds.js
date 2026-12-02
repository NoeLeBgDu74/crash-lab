// PIÉTONS : corps articulés instanciés, trajets sur les trottoirs, passages piétons aux feux,
// personnalités et réactions humaines (esquive, fuite, curiosité, colère), choc → poupée de chiffon physique.
import * as THREE from 'three';
import { TOWN, nodePos, lightState, obstaclesNear, SEATS } from './town.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const HR = TOWN.road / 2, WALK = HR + 1.5; // ligne de marche à 5 m de l'axe de la rue
const N = 56;
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion();
const pick = a => a[Math.floor(Math.random() * a.length)];
const PERS = [
  { mood: 'tranquille', speed: 1.25, react: 0.45, fear: 0.4, curious: 0.4, temper: 0.2, jay: 0.05, w: 4 },
  { mood: 'pressé', speed: 1.65, react: 0.35, fear: 0.3, curious: 0.15, temper: 0.5, jay: 0.5, w: 2 },
  { mood: 'curieux', speed: 1.2, react: 0.45, fear: 0.2, curious: 0.95, temper: 0.2, jay: 0.1, w: 1.5 },
  { mood: 'peureux', speed: 1.3, react: 0.25, fear: 0.95, curious: 0.1, temper: 0.05, jay: 0, w: 1.5 },
  { mood: 'râleur', speed: 1.35, react: 0.4, fear: 0.3, curious: 0.5, temper: 0.95, jay: 0.3, w: 1.5 },
  { mood: 'joggeur', speed: 3.0, react: 0.3, fear: 0.3, curious: 0.1, temper: 0.3, jay: 0.4, w: 0.8 },
  { mood: 'âgé', speed: 0.85, react: 0.8, fear: 0.6, curious: 0.5, temper: 0.4, jay: 0, w: 1.2 },
  { mood: 'écouteurs', speed: 1.35, react: 0.7, fear: 0.4, curious: 0.2, temper: 0.2, jay: 0.2, w: 1.2, deaf: true },
];
const L = {
  dodge: ['Attention !!', 'Hé !!', 'Ouah !', 'Mais ça va pas ?!', 'Il a failli m’écraser !'],
  sidewalk: ['Il roule sur le trottoir !!', 'Au secours !', 'Courez !!'],
  horn: { tranquille: ['Oh, pardon…'], pressé: ['Ouais ouais, ça va !'], curieux: ['Hein ? Quoi ?'], peureux: ['Aah ! Vous m’avez fait peur !'], râleur: ['Klaxonne pas, abruti !', 'T’es pressé ou quoi ?!'], âgé: ['Jeune homme, un peu de patience !'] },
  crash: ['Oh mon Dieu !!', 'Il y a eu un accident !', 'Vous avez vu ça ?!', 'Appelez les secours !'],
  film: ['Je filme, je filme…', 'Ça va faire le buzz…', '(sort son téléphone)'],
  help: ['Ça va là-dedans ?!', 'Ne bougez pas, j’appelle le 112 !', 'Il faut l’aider !'],
  hitScream: ['AAAH !!', 'Oh non !! Il l’a renversé !!', 'Appelez une ambulance !!'],
  flee: ['Il prend la fuite !!', 'Revenez !! Il a renversé quelqu’un !', 'Notez la plaque !!'],
  chatA: ['Tu as vu le match hier ?', 'Il fait froid aujourd\u2019hui…', 'On mange où ce midi ?', 'Mon chef m\u2019a encore fait le coup…', 'T\u2019as des nouvelles de Julie ?', 'J\u2019ai trouvé un appart !', 'Ils refont encore la route, là-bas.'],
  chatB: ['Ouais, quel match !', 'Grave, je me gèle.', 'Une pizza ?', 'Sérieux ? Encore ?', 'Elle va bien, elle a déménagé.', 'Trop bien, c\u2019est où ?', 'Toujours des travaux…'],
  hurt: ['Aïe… ma jambe…', 'Vous êtes malade ?!', 'Ça va… ça va… j\u2019ai mal…', 'Vous m\u2019avez pas vu ?!'],
  inspect: ['Regardez-moi ça…', 'Mon pare-chocs…', 'Elle était toute neuve en plus !', 'Bon… c\u2019est pas si grave.', 'Oh non, la carrosserie…'],
  talkCalm: ['Vous allez bien ? On fait un constat à l\u2019amiable ?', 'J\u2019ai le formulaire dans la boîte à gants.', 'Vous avez votre attestation d\u2019assurance ?'],
  talkAngry: ['Tu regardes où tu vas ?!', 'C\u2019est de ta faute, t\u2019as vu ça ?!', 'Tes papiers, tout de suite !', 'Tu sais combien ça va me coûter ?!'],
  back: ['Bon, j\u2019appelle mon assurance.', 'Quelle journée…', 'Allez, je repars.'],
  angry: ['Espèce de malade !!', 'Tu vas tuer quelqu’un !', 'Fais attention !!'],
};
const SKIN = [0xf1c8a8, 0xe0ac88, 0xc68e62, 0x8d5a3b, 0x5c3a24], HAIR = [0x1d1510, 0x3b2a1e, 0x6b4a2b, 0xc9a35a, 0x8a8a8a, 0x2b1b12];
const SHIRT = [0x2b3f63, 0x8a1f1f, 0x2d6a4f, 0xd8d2c4, 0x333333, 0xcf8f2e, 0x6b3fa0, 0x1f7ab8, 0xb8b0a0], PANTS = [0x23293a, 0x3a3a3a, 0x5a4a3a, 0x1b2a4a, 0x6b6b60];

export class Peds {
  constructor(o) {
    Object.assign(this, o); this.list = []; this.rags = []; this.t = 0;
    const mat = () => new THREE.MeshStandardMaterial({ roughness: 0.85 });
    const parts = {
      umb: [mergeGeometries([new THREE.ConeGeometry(0.55, 0.28, 10, 1, true).translate(0, 0.62, 0), new THREE.CylinderGeometry(0.012, 0.012, 0.75, 4).translate(0, 0.25, 0)]), 1], bag: [new THREE.BoxGeometry(0.26, 0.3, 0.12), 1], hairL: [new THREE.BoxGeometry(0.2, 0.3, 0.07), 1], skirt: [new THREE.CylinderGeometry(0.17, 0.28, 0.42, 12), 1], cap: [new THREE.CylinderGeometry(0.118, 0.118, 0.06, 12), 1],
      head: [new THREE.SphereGeometry(0.105, 12, 10).scale(0.9, 1.1, 1), 1], hair: [new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, 1.25), 1],
      torso: [new THREE.CapsuleGeometry(0.16, 0.3, 4, 10).scale(1.15, 1, 0.72), 1], hips: [new THREE.BoxGeometry(0.34, 0.18, 0.22), 1],
      thigh: [new THREE.CapsuleGeometry(0.075, 0.3, 4, 8), 2], shin: [new THREE.CapsuleGeometry(0.06, 0.32, 4, 8), 2],
      uarm: [new THREE.CapsuleGeometry(0.05, 0.2, 4, 8), 2], farm: [new THREE.CapsuleGeometry(0.044, 0.18, 4, 8), 2],
    };
    // chiens (un par promeneur) + laisses
    const dogGeo = mergeGeometries([new THREE.BoxGeometry(0.2, 0.22, 0.55).translate(0, 0.36, 0), new THREE.BoxGeometry(0.16, 0.16, 0.22).translate(0, 0.5, 0.33), new THREE.BoxGeometry(0.06, 0.08, 0.06).translate(0, 0.46, 0.45),
      ...[[0.07, 0.2], [-0.07, 0.2], [0.07, -0.2], [-0.07, -0.2]].map(([x, z]) => new THREE.BoxGeometry(0.05, 0.26, 0.05).translate(x, 0.13, z)), new THREE.BoxGeometry(0.04, 0.04, 0.2).rotateX(-0.6).translate(0, 0.48, -0.32)]);
    this.dogMesh = new THREE.InstancedMesh(dogGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), N); this.dogMesh.castShadow = true; this.dogMesh.frustumCulled = false;
    for (let i = 0; i < N; i++) { this.dogMesh.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.dogMesh.setColorAt(i, new THREE.Color(0x6b4a2b)); } this.scene.add(this.dogMesh);
    this.leash = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)), new THREE.LineBasicMaterial({ color: 0x222222 }));
    this.leash.frustumCulled = false; this.scene.add(this.leash);
    this.im = {};
    for (const [k, [g, mult]] of Object.entries(parts)) {
      const m = new THREE.InstancedMesh(g, mat(), N * mult); if (k === 'umb') m.material.side = THREE.DoubleSide; m.castShadow = true; m.frustumCulled = false; m.count = N * mult;
      for (let i = 0; i < N * mult; i++) { m.setMatrixAt(i, _m.makeScale(0, 0, 0)); m.setColorAt(i, new THREE.Color(0xffffff)); }
      this.scene.add(m); this.im[k] = m;
    }
    // squelette modèle (calcul des matrices de chaque membre)
    const o3 = () => new THREE.Object3D();
    const S = this.S = { root: o3(), pelvis: o3(), torso: o3(), head: o3(), sL: o3(), sR: o3(), eL: o3(), eR: o3(), hL: o3(), hR: o3(), kL: o3(), kR: o3(),
      mTorso: o3(), mHead: o3(), mHair: o3(), mHips: o3(), mUL: o3(), mUR: o3(), mFL: o3(), mFR: o3(), mThL: o3(), mThR: o3(), mShL: o3(), mShR: o3(), mHairL: o3(), mSkirt: o3(), mCap: o3(), mBag: o3(), mUmb: o3() };
    S.root.add(S.pelvis); S.pelvis.position.y = 0.95; S.pelvis.add(S.torso, S.hL, S.hR, S.mHips);
    S.torso.position.y = 0.06; S.torso.add(S.mTorso, S.head, S.sL, S.sR); S.mTorso.position.y = 0.27;
    S.head.add(S.mHairL, S.mCap); S.eR.add(S.mBag); S.mBag.position.y = -0.42; S.eR.add(S.mUmb); S.mUmb.position.y = -0.27; S.mHairL.position.set(0, 0.06, -0.085); S.mCap.position.set(0, 0.2, 0.01); S.pelvis.add(S.mSkirt); S.mSkirt.position.y = -0.17;
    S.head.position.y = 0.56; S.head.add(S.mHead, S.mHair); S.mHead.position.y = 0.11; S.mHair.position.set(0, 0.14, -0.01);
    for (const [s, e, mu, mf, x] of [[S.sL, S.eL, S.mUL, S.mFL, 0.22], [S.sR, S.eR, S.mUR, S.mFR, -0.22]]) { s.position.set(x, 0.48, 0); s.add(mu, e); mu.position.y = -0.15; e.position.y = -0.3; e.add(mf); mf.position.y = -0.13; }
    for (const [h, k, mt, ms, x] of [[S.hL, S.kL, S.mThL, S.mShL, 0.1], [S.hR, S.kR, S.mThR, S.mShR, -0.1]]) { h.position.set(x, -0.02, 0); h.add(mt, k); mt.position.y = -0.22; k.position.y = -0.45; k.add(ms); ms.position.y = -0.22; }
  }

  // ---------- réseau des trottoirs ----------
  corner(i, j, sx, sz) { const n = nodePos(i, j); return new THREE.Vector3(n.x + sx * WALK, 0.14, n.z + sz * WALK); }
  inGrid(i, j) { return i >= 0 && j >= 0 && i < TOWN.NX && j < TOWN.NZ; }
  nextFrom(p) { // depuis un coin (i,j,sx,sz) : longer le trottoir ou traverser une rue
    const o = [];
    if (this.inGrid(p.i + p.sx, p.j)) o.push({ i: p.i + p.sx, j: p.j, sx: -p.sx, sz: p.sz, cross: false });
    if (this.inGrid(p.i, p.j + p.sz)) o.push({ i: p.i, j: p.j + p.sz, sx: p.sx, sz: -p.sz, cross: false });
    o.push({ i: p.i, j: p.j, sx: -p.sx, sz: p.sz, cross: 'x' }); // traverse la rue nord-sud (marche selon x)
    o.push({ i: p.i, j: p.j, sx: p.sx, sz: -p.sz, cross: 'z' }); // traverse la rue est-ouest (marche selon z)
    const f = o.filter(q => !(p.prev && q.i === p.prev.i && q.j === p.prev.j && q.sx === p.prev.sx && q.sz === p.prev.sz));
    return pick(f.length ? f : o);
  }

  spawn(P) {
    for (let tries = 0; tries < 12; tries++) {
      const i = Math.floor(Math.random() * TOWN.NX), j = Math.floor(Math.random() * TOWN.NZ), sx = Math.random() < 0.5 ? 1 : -1, sz = Math.random() < 0.5 ? 1 : -1;
      const nxt = this.inGrid(i + sx, j) ? { i: i + sx, j, sx: -sx, sz } : this.inGrid(i, j + sz) ? { i, j: j + sz, sx, sz: -sz } : null; if (!nxt) continue;
      const a = this.corner(i, j, sx, sz), b = this.corner(nxt.i, nxt.j, nxt.sx, nxt.sz), pos = a.clone().lerp(b, Math.random());
      const d = pos.distanceTo(P.curPos); if (d < 40 || d > 130) continue;
      const free = this.list.findIndex(p => !p.alive); const idx = free >= 0 ? free : this.list.length; if (idx >= N) return;
      let tot = PERS.reduce((s, q) => s + q.w, 0), r = Math.random() * tot; const per = PERS.find(q => (r -= q.w) < 0) || PERS[0];
      const ped = { idx, alive: true, per, pos, yaw: 0, speed: per.speed * (0.9 + Math.random() * 0.2), phase: Math.random() * 6, state: 'walk', stT: 0, from: { i, j, sx, sz }, to: nxt, look: null, sayCd: 0, react: -1, scale: 0.92 + Math.random() * 0.16,
        anchor: { mesh: { position: new THREE.Vector3(), parent: true } } };
      ped.to.prev = ped.from;
      this.list[idx] = ped; this.colorize(ped);
      // une place libre (banc, abribus) à portée ? on l'y installe
      if (Math.random() < 0.3) { const seats = SEATS.filter(s => !s.busy && Math.hypot(s.x - P.curPos.x, s.z - P.curPos.z) > 35 && Math.hypot(s.x - P.curPos.x, s.z - P.curPos.z) < 120); const s = seats[Math.floor(Math.random() * seats.length)];
        if (s) { s.busy = ped; ped.seat = s; ped.pos.set(s.x, 0.14, s.z); ped.yaw = s.yaw; ped.state = s.kind === 'bench' ? 'sit' : 'idle'; ped.phone = s.kind !== 'bench' && Math.random() < 0.7; ped.stT = 0; ped.idleT = undefined; ped.sitT = 25 + Math.random() * 70; return ped; } }
      if (Math.random() < 0.13 && (per.mood === 'tranquille' || per.mood === 'âgé')) { ped.dog = { pos: ped.pos.clone(), yaw: 0, phase: 0 }; this.dogMesh.setColorAt(idx, new THREE.Color(pick([0x6b4a2b, 0x1b1b1b, 0xd8c8a0, 0x8a5a2b, 0xf0f0ea]))); this.dogMesh.instanceColor.needsUpdate = true; }
      else if (Math.random() < 0.32 && per.mood !== 'joggeur') this.companion(ped);
      return ped;
    }
  }
  companion(lead) {
    const free = this.list.findIndex(p => !p.alive); const idx = free >= 0 ? free : this.list.length; if (idx >= N) return;
    const child = Math.random() < 0.4, per = child ? { ...PERS[0], mood: 'enfant', fear: 0.9, curious: 0.7 } : pick(PERS.filter(q => q.mood !== 'joggeur'));
    const p = { idx, alive: true, per, pos: lead.pos.clone().add(new THREE.Vector3(0.7, 0, 0)), yaw: 0, speed: lead.speed, phase: Math.random() * 6, state: 'walk', stT: 0, from: { ...lead.from }, to: { ...lead.to }, look: null, sayCd: 0, react: -1,
      scale: child ? 0.6 + Math.random() * 0.1 : 0.92 + Math.random() * 0.16, child, leader: lead, anchor: { mesh: { position: new THREE.Vector3(), parent: true } } };
    this.list[idx] = p; this.colorize(p); lead.mate = p;
  }
  colorize(p) {
    const c = new THREE.Color(), set = (k, i, col) => this.im[k].setColorAt(i, c.set(col));
    const skin = pick(SKIN), jog = p.per.mood === 'joggeur', shirt = jog ? pick([0xff5a1f, 0x1fd0ff, 0xc6ff3a, 0xff2d7a]) : pick(SHIRT), pants = jog ? 0x222222 : pick(PANTS), hair = p.per.mood === 'âgé' ? 0xb8b8b8 : pick(HAIR);
    // tenue : cheveux longs, jupe, casquette
    p.style = { umb: !p.crew && Math.random() < 0.6, bag: !jog && !p.crew && Math.random() < 0.25, long: Math.random() < 0.4, skirt: !jog && !p.crew && Math.random() < 0.22, cap: !p.crew && Math.random() < (jog ? 0.5 : 0.15) };
    const skirtCol = pick([0x2b2b44, 0x7a1f3a, 0x3a5a7a, 0x1b1b1b, 0x8a6a3a]);
    set('head', p.idx, skin); set('hair', p.idx, hair); set('hairL', p.idx, hair); set('torso', p.idx, shirt); set('hips', p.idx, p.style.skirt ? skirtCol : pants);
    set('skirt', p.idx, skirtCol); set('umb', p.idx, pick([0x1b1b1b, 0x2b4c7e, 0xb0352e, 0x2d6a4f, 0xd8c8a0, 0x6b3fa0])); set('bag', p.idx, pick([0xe8e0d0, 0x2d6a4f, 0xb0352e, 0x1f7ab8, 0xf2c21a])); set('cap', p.idx, pick([0x1b1b1b, 0xb0352e, 0x2b4c7e, 0xe8e8e8]));
    for (const s of [0, 1]) { set('thigh', p.idx * 2 + s, p.style.skirt ? skin : pants); set('shin', p.idx * 2 + s, p.style.skirt || jog ? skin : pants); set('uarm', p.idx * 2 + s, jog ? skin : shirt); set('farm', p.idx * 2 + s, skin); }
    for (const m of Object.values(this.im)) m.instanceColor.needsUpdate = true;
    p.colors = { skin, shirt, pants };
  }
  say(p, lines, force) { if (!force && p.sayCd > 0) return; p.sayCd = 7; const who = p.crew === 'police' ? 'Policier' : p.crew ? 'Secouriste' : p.driverOf ? `Conducteur (${p.per.mood})` : p.child ? 'Enfant' : `${p.per.mood === 'âgé' ? 'Passant âgé' : 'Passant'} (${p.per.mood})`;
    this.sayFn(p.anchor, `${who} : ${typeof lines === 'string' ? lines : pick(lines)}`); }
  near(pos, r) { return this.list.filter(p => p.alive && p.state !== 'down' && p.pos.distanceTo(pos) < r); }
  onRoad(p) { // est-il sur la chaussée ?
    const fx = ((p.pos.x - TOWN.x0) / TOWN.S), fz = ((p.pos.z - TOWN.z0) / TOWN.S);
    return Math.abs(fx - Math.round(fx)) * TOWN.S < HR + 0.2 || Math.abs(fz - Math.round(fz)) * TOWN.S < HR + 0.2;
  }

  // point du trottoir le plus proche (les curieux regardent depuis le trottoir, pas au milieu de la rue)
  sidewalkNear(pos, from) {
    const fx = (pos.x - TOWN.x0) / TOWN.S, fz = (pos.z - TOWN.z0) / TOWN.S, ax = TOWN.x0 + Math.round(fx) * TOWN.S, az = TOWN.z0 + Math.round(fz) * TOWN.S;
    const q = pos.clone(); q.y = 0.14;
    if (Math.abs(pos.x - ax) < Math.abs(pos.z - az)) q.x = ax + Math.sign((from || pos).x - ax || 1) * (HR + 1.6); // rue nord-sud : trottoir est ou ouest
    else q.z = az + Math.sign((from || pos).z - az || 1) * (HR + 1.6);
    return q;
  }
  // ---------- événements ----------
  onHorn(pos) {
    for (const p of this.near(pos, 16)) {
      if (p.per.deaf) continue;
      p.look = pos.clone(); p.lookT = 2;
      if (p.per.temper > 0.8) { p.state = 'angry'; p.stT = 0; this.say(p, L.horn.râleur, true); }
      else if (Math.random() < 0.5) this.say(p, L.horn[p.per.mood] || L.horn.tranquille);
      if (p.per.fear > 0.8) { p.jump = 0.35; }
    }
  }
  onCrash(pos, mag) {
    for (const p of this.near(pos, 45)) {
      if (p.state === 'down') continue;
      p.look = pos.clone(); p.lookT = 6; p.reactDelay = p.per.react + Math.random() * 0.4;
      const dist = p.pos.distanceTo(pos);
      if (p.per.fear > 0.8 && dist < 25) { p.pending = { state: 'flee', from: pos.clone(), t: 4 }; }
      else if (p.per.curious > 0.6 || (mag > 8 && Math.random() < 0.5)) { p.pending = { state: 'watch', at: this.sidewalkNear(pos, p.pos), t: 25 }; }
      if (Math.random() < 0.5) setTimeout(() => this.say(p, mag > 8 ? L.help : L.crash), 400 + Math.random() * 900);
    }
  }

  // ---------- percuté : poupée de chiffon ----------
  knockDown(p, car, rel) {
    const P = this.player(), v = car.body.linvel(), sp = Math.hypot(v.x, v.z);
    p.state = 'down'; this.hide(p); p.downT = 0; p.hitSpeed = sp; p.severe = sp >= 7.5; if (p.severe) (this.victims ||= []).push(p);
    const R = this.R, world = this.world, segs = [];
    const fw = _v.set(v.x, 0, v.z).normalize(), up = new THREE.Vector3(0, 1, 0), lf = new THREE.Vector3(-fw.z, 0, fw.x);
    const mk = (pos, r, half, mass, col, axis) => {
      const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(new THREE.Quaternion().setFromUnitVectors(up, axis || up)).setAngularDamping(0.5).setCcdEnabled(true));
      const c = world.createCollider((half > 0 ? R.ColliderDesc.capsule(half, r) : R.ColliderDesc.ball(r)).setMass(mass).setFriction(0.8).setRestitution(0.1).setCollisionGroups((0x0004 << 16) | 0xFFF9), b);
      // projeté : un peu plus vite que la voiture, vers le haut (sur le capot / par-dessus à grande vitesse)
      b.setLinvel({ x: v.x * (0.9 + Math.random() * 0.25), y: 1 + sp * 0.18, z: v.z * (0.9 + Math.random() * 0.25) }, true);
      b.setAngvel({ x: (Math.random() - 0.5) * sp * 0.6, y: (Math.random() - 0.5) * 2, z: (Math.random() - 0.5) * sp * 0.6 }, true);
      const m = new THREE.Mesh(half > 0 ? new THREE.CapsuleGeometry(r, half * 2, 4, 10) : new THREE.SphereGeometry(r, 12, 10), new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })); m.castShadow = true; this.scene.add(m);
      const o = { body: b, col: c, mesh: m }; segs.push(o); this.dyn.push(o); return o;
    };
    const base = p.pos.clone(), s = p.scale;
    const torso = mk(base.clone().add(_v2.set(0, 1.25 * s, 0)), 0.17, 0.16, 32, p.colors.shirt);
    const head = mk(base.clone().add(_v2.set(0, 1.65 * s, 0)), 0.11, 0, 5, p.colors.skin);
    const hips = mk(base.clone().add(_v2.set(0, 0.93 * s, 0)), 0.15, 0.06, 14, p.colors.pants, lf);
    const J = (a, b, pa, pb) => world.createImpulseJoint(R.JointData.spherical(pa, pb), a.body, b.body, true);
    J(torso, head, { x: 0, y: 0.36, z: 0 }, { x: 0, y: -0.12, z: 0 }); J(torso, hips, { x: 0, y: -0.3, z: 0 }, { x: 0, y: 0, z: 0 });
    for (const sx of [1, -1]) {
      const arm = mk(base.clone().add(_v2.set(0, 1.2 * s, 0)).addScaledVector(lf, sx * 0.28), 0.05, 0.27, 4, p.colors.shirt);
      const leg = mk(base.clone().add(_v2.set(0, 0.48 * s, 0)).addScaledVector(lf, sx * 0.1), 0.075, 0.38, 13, p.colors.pants);
      J(torso, arm, { x: sx * 0.24, y: 0.22, z: 0 }, { x: 0, y: 0.3, z: 0 }); J(hips, leg, { x: sx * 0.1, y: 0, z: 0 }, { x: 0, y: 0.42, z: 0 });
    }
    const rag = { segs, t: 0, ped: p }; this.rags.push(rag); p.rag = rag;
    // la voiture est marquée : capot enfoncé, pare-brise étoilé si la tête l'a heurté
    const inv = car.curQuat.clone().invert(), lp = rel.clone().applyQuaternion(inv), ld = _v2.set(v.x, 0, v.z).normalize().negate().applyQuaternion(inv);
    lp.y = 0.1; car.deform(lp, ld, Math.min(0.12, 0.02 + sp * 0.006), 0.45);
    if (sp > 8) { const ws = car.parts.find(q => q.key === 'pare-brise' || q.name === 'pare-brise'); if (ws && ws.attached && !ws.cracked) car.crack(ws, ws.center); }
    this.thud?.(p.pos, sp);
    // témoins
    for (const q of this.near(p.pos, 35)) {
      if (q === p) continue; q.look = p.pos.clone(); q.lookT = 8;
      setTimeout(() => this.say(q, L.hitScream, true), 200 + Math.random() * 700);
      if (q.per.fear > 0.8) q.pending = { state: 'flee', from: p.pos.clone(), t: 5 };
      else q.pending = { state: 'watch', at: Math.random() < 0.35 ? p.pos.clone() : this.sidewalkNear(p.pos, q.pos), t: 40, help: true };
    }
    if (car === P) this.hitRun = { pos: p.pos.clone(), t: 0 };
    if (this.onAccident) this.onAccident(p.pos.clone());
    // un PNJ automobiliste qui renverse quelqu'un s'arrête, choqué
    if (car.ai) { car.ai.mode = 'stopped'; car.ai.modeT = 0; car.ai.say(['Oh non… oh non non non…', 'Il a surgi de nulle part !', 'Appelez une ambulance !!'], true); }
  }
  hide(p) {
    if (p.dog) { this.dogMesh.setMatrixAt(p.idx, _m.makeScale(0, 0, 0)); this.dogMesh.instanceMatrix.needsUpdate = true; const a = this.leash.geometry.attributes.position; for (let k = 0; k < 6; k++) a.array[p.idx * 6 + k] = 0; a.needsUpdate = true; p.dog = null; }
    if (p.seat) { p.seat.busy = null; p.seat = null; } const z = _m.makeScale(0, 0, 0); for (const [k, m] of Object.entries(this.im)) { const mult = ['thigh', 'shin', 'uarm', 'farm'].includes(k) ? 2 : 1; for (let s = 0; s < mult; s++) m.setMatrixAt(p.idx * mult + s, z); m.instanceMatrix.needsUpdate = true; } }

  // ---------- mise à jour ----------
  update(dt, inTown) {
    const P = this.player(); this.t += dt;
    if (!inTown) { if (this.list.some(p => p.alive)) this.clear(); return; }
    if (this.list.filter(p => p.alive).length < 42 && Math.random() < dt * 6) this.spawn(P);
    for (const r of [...this.rags]) { r.t += dt; if (r.t > 0.25 && !r.solid) { r.solid = true; r.segs.forEach(s => s.col.setCollisionGroups((0x0004 << 16) | 0xFFFB)); } }
    // délit de fuite : si le joueur s'éloigne après avoir renversé quelqu'un
    if (this.hitRun) { this.hitRun.t += dt; if (this.hitRun.t > 3 && P.curPos.distanceTo(this.hitRun.pos) > 25 && !this.hitRun.said) { this.hitRun.said = true; const w = this.near(this.hitRun.pos, 40)[0]; if (w) this.say(w, L.flee, true); } if (this.hitRun.t > 30) this.hitRun = null; }
    for (const p of this.list) {
      if (!p.alive) continue;
      const d = p.pos.distanceTo(P.curPos);
      if (p.driverOf && !this.cars.includes(p.driverOf)) { p.alive = false; this.hide(p); continue; } // son véhicule a disparu
      if (d > 170 && !p.driverOf) { if (p.state === 'down') this.removeRag(p); p.alive = false; this.hide(p); continue; }
      if (p.state === 'down') { p.downT += dt; if (p.rag && !p.severe && p.downT > 3.5) this.getUp(p); continue; }
      p.sayCd -= dt; p.stT += dt; if (p.lookT > 0) p.lookT -= dt; else p.look = null;
      if (p.pending) { p.reactDelay = (p.reactDelay ?? p.per.react) - dt; if (p.reactDelay <= 0) { Object.assign(p, { state: p.pending.state, stT: 0, target: p.pending.at || null, fleeFrom: p.pending.from || null, stDur: p.pending.t, helpMode: p.pending.help }); if (p.state === 'watch' && p.per.curious > 0.6 && !p.pending.help && Math.random() < 0.6) this.say(p, L.film); p.pending = null; p.reactDelay = null; } }
      this.perceive(p, dt);
      this.move(p, dt);
      this.collide(p);
      this.pose(p, dt);
    }
    for (const m of Object.values(this.im)) m.instanceMatrix.needsUpdate = true;
  }
  perceive(p, dt) { // danger : une voiture qui va me passer dessus
    if (p.state === 'dodge' || p.state === 'flee') return;
    for (const c of this.cars) {
      const rel = _v.copy(p.pos).sub(c.curPos); rel.y = 0; const dd = rel.length(); if (dd > 30) continue;
      const v = c.body.linvel(), sp = Math.hypot(v.x, v.z); if (sp < 2.5) continue;
      const vx = v.x / sp, vz = v.z / sp, ahead = rel.x * vx + rel.z * vz, lat = Math.abs(rel.x * vz - rel.z * vx), ttc = ahead / sp;
      // voiture qui roule sur le trottoir près de moi
      const onWalk = !this.carOnRoad(c);
      if (onWalk && dd < 14 && ahead > -2) { p.state = 'flee'; p.stT = 0; p.fleeFrom = c.curPos.clone(); p.stDur = 4; this.say(p, L.sidewalk); return; }
      if (ahead > 0 && ttc < 1.4 && lat < 1.9) {
        p.react = (p.react < 0 ? p.per.react * (0.8 + Math.random() * 0.5) : p.react) - dt;
        if (p.react <= 0) { // esquive sur le côté, à l'opposé de la trajectoire
          const side = Math.sign(rel.x * vz - rel.z * vx) || 1;
          p.dodgeDir = new THREE.Vector3(vz * side, 0, -vx * side).normalize(); p.state = 'dodge'; p.stT = 0; p.react = -1;
          this.say(p, L.dodge, true); if (p.per.temper > 0.6) p.afterDodge = 'angry';
          p.look = c.curPos.clone(); p.lookT = 3; return;
        }
      }
    }
  }
  carOnRoad(c) { const fx = (c.curPos.x - TOWN.x0) / TOWN.S, fz = (c.curPos.z - TOWN.z0) / TOWN.S; return Math.abs(fx - Math.round(fx)) * TOWN.S < HR + 0.6 || Math.abs(fz - Math.round(fz)) * TOWN.S < HR + 0.6 || c.curPos.z > TOWN.z0 + (TOWN.NZ - 1) * TOWN.S + 30 || c.curPos.z < TOWN.z0 - 30; }
  move(p, dt) {
    let sp = 0, dir = null;
    const L0 = p.leader;
    if (L0 && (!L0.alive)) { p.leader = null; p.relink = true; } // l'autre est parti : il continue seul sur le même trajet
    else if (L0 && L0.state === 'down' && p.state !== 'watch') { p.state = 'watch'; p.stT = 0; p.target = L0.rag ? new THREE.Vector3().copy(L0.rag.segs[0].body.translation()) : L0.pos.clone(); p.helpMode = true; p.stDur = 60; this.say(p, p.child ? ['Papa !! Papaaa !', 'Maman !!'] : ['Chéri !!', 'Oh non !! Réponds-moi !', 'Au secours !!'], true); }
    else if (L0 && ['walk', 'cross', 'wait', 'idle', 'follow'].includes(p.state) && ['walk', 'cross', 'wait', 'idle', 'hurt'].includes(L0.state)) {
      const lf = new THREE.Vector3(Math.sin(L0.yaw), 0, Math.cos(L0.yaw)), side = new THREE.Vector3(-lf.z, 0, lf.x);
      const ax = TOWN.x0 + Math.round((L0.pos.x - TOWN.x0) / TOWN.S) * TOWN.S, az = TOWN.z0 + Math.round((L0.pos.z - TOWN.z0) / TOWN.S) * TOWN.S;
      const away = Math.abs(L0.pos.x - ax) < Math.abs(L0.pos.z - az) ? new THREE.Vector3(Math.sign(L0.pos.x - ax) || 1, 0, 0) : new THREE.Vector3(0, 0, Math.sign(L0.pos.z - az) || 1);
      if (side.dot(away) < 0 && L0.state !== 'cross') side.negate(); // se met côté maisons
      const tgt = L0.state === 'idle' && L0.chatting ? L0.pos.clone().addScaledVector(lf, 0.9) : L0.pos.clone().addScaledVector(side, p.child ? 0.45 : 0.6).addScaledVector(lf, -0.1);
      dir = _v2.copy(tgt).sub(p.pos); dir.y = 0; const dist = dir.length(); dir.normalize();
      sp = dist > 0.25 ? Math.min(3.5, (L0.curSpeed || 0) + dist * 1.2) : 0; p.state = 'follow';
      if (L0.chatting) { p.look = L0.pos.clone(); p.lookT = 0.5; p.talking = 'calm'; } else p.talking = null;
      if (sp === 0) { p.yaw += (L0.yaw - p.yaw) * Math.min(1, dt * 3); }
      p.from = L0.from; p.to = L0.to;
    } else if (p.state === 'follow') p.state = 'walk';
    // de temps en temps, un couple s'arrête pour discuter
    if (p.mate && p.mate.alive && p.state === 'walk' && p.pos.y > 0.1 && Math.random() < dt / 45) { const k = Math.floor(Math.random() * L.chatA.length); this.say(p, L.chatA[k], true); setTimeout(() => { if (p.mate?.alive) this.say(p.mate, L.chatB[k], true); }, 2400); p.state = 'idle'; p.stT = 0; p.chatting = true; p.talking = 'calm'; p.idleT = 6 + Math.random() * 6; p.after = () => { p.chatting = false; p.talking = null; p.state = 'walk'; }; }
    if (p.driverOf && (p.state === 'walk' || p.state === 'cross' || p.state === 'wait')) p.backFn(); // après une esquive : retourne à sa voiture
    if (p.state === 'walk' && p.relink) { p.relink = false; this.reattach(p); }
    if (p.state === 'walk' && (p.needSidewalk || p.pos.y < 0.05)) { // sur la chaussée : remonte sur le trottoir le plus proche
      const sw = this.sidewalkNear(p.pos, p.pos); dir = _v2.copy(sw).sub(p.pos); dir.y = 0; const dd = dir.length(); dir.normalize(); sp = p.speed * 1.2;
      if (dd < 0.35 || p.pos.y > 0.1) { p.needSidewalk = false; this.reattach(p); p.needSidewalk = false; }
    } else if (p.state === 'walk' || p.state === 'cross') {
      const tgt = this.corner(p.to.i, p.to.j, p.to.sx, p.to.sz);
      dir = _v2.copy(tgt).sub(p.pos); dir.y = 0; const dist = dir.length(); dir.normalize(); sp = p.speed;
      if (p.state === 'cross' && p.baseSpeed) { // le feu change pendant qu'il traverse : il presse le pas
        const node = this.town.nodes[p.to.i]?.[p.to.j];
        if (node?.lights && p.from) { const crossNS = p.from.sx !== p.to.sx; const st = lightState(node, !crossNS, this.clock()); p.speed = st === 'G' ? p.baseSpeed * 1.1 : Math.min(3, p.baseSpeed * 2); }
      }
      if (dist < 0.4) {
        if (p.baseSpeed) { p.speed = p.baseSpeed; p.baseSpeed = 0; }
        p.from = p.to; p.state = 'walk';
        const nx = this.nextFrom(p.from); nx.prev = p.from;
        if (nx.cross) { p.next = nx; p.state = 'wait'; p.stT = 0; }
        else p.to = nx;
      }
    } else if (p.state === 'wait') { // au bord du passage piéton : feu piéton ou voie libre
      const nx = p.next, node = this.town.nodes[nx.i]?.[nx.j], crossNS = nx.cross === 'x';
      let ok;
      if (node?.lights) ok = lightState(node, crossNS, this.clock()) === 'R' && lightState(node, !crossNS, this.clock()) === 'G' ? true : false;
      else ok = !this.carsNear(this.corner(nx.i, nx.j, nx.sx, nx.sz).lerp(p.pos, 0.5), 22);
      if (!ok && p.per.jay > 0.3 && p.stT > 4 && !this.carsNear(p.pos, 30)) ok = true; // traverse hors feu si personne
      const cdir = this.corner(nx.i, nx.j, nx.sx, nx.sz).sub(p.pos).setY(0).normalize(), side = new THREE.Vector3(-cdir.z, 0, cdir.x);
      if (ok && !p.per.deaf) { // regarde à gauche, puis à droite, puis y va
        p.checkT = (p.checkT || 0) + dt;
        p.look = p.pos.clone().addScaledVector(side, (p.checkT < 0.5 ? 10 : -10)).addScaledVector(cdir, 2); p.lookT = 0.3;
        if (p.checkT < 1.0 && !(p.per.mood === 'pressé' && p.checkT > 0.4)) ok = false;
      }
      if (ok || p.stT > 40) { p.to = nx; p.state = 'cross'; p.checkT = 0; p.baseSpeed = p.baseSpeed || p.speed; p.speed = p.baseSpeed * (p.per.mood === 'âgé' ? 1 : 1.1); }
      else if (p.stT > 2) { p.look = p.pos.clone().addScaledVector(side, Math.sin(this.t * 0.7 + p.idx) * 12); p.lookT = 0.3; }
    } else if (p.state === 'dodge') {
      dir = p.dodgeDir; sp = 4.2; if (p.stT > 0.55) { p.relink = true; p.state = p.afterDodge || 'walk'; p.stT = 0; p.afterDodge = null; if (p.state === 'angry') this.say(p, L.angry); }
    } else if (p.state === 'flee') {
      dir = _v2.copy(p.pos).sub(p.fleeFrom || p.pos); dir.y = 0; if (dir.lengthSq() < 0.01) dir.set(1, 0, 0); dir.normalize(); sp = 4.3;
      if (p.stT > (p.stDur || 4)) { p.state = 'walk'; p.stT = 0; p.relink = true; }
    } else if (p.state === 'watch') { // approche pour regarder / aider / filmer
      dir = _v2.copy(p.target).sub(p.pos); dir.y = 0; const dist = dir.length(); dir.normalize(); sp = dist > (p.helpMode ? 2.2 : 7) ? (p.helpMode ? 3.2 : 1.6) : 0;
      p.look = p.target; p.lookT = 1;
      if (p.stT > (p.stDur || 25)) { p.state = 'walk'; p.stT = 0; p.relink = true; }
    } else if (p.state === 'angry') { sp = 0; if (p.stT > 3.5) { p.state = p.driverOf ? 'idle' : 'walk'; p.stT = 0; p.relink = true; } }
    else if (p.state === 'goto') {
      dir = _v2.copy(p.target).sub(p.pos); dir.y = 0; const dist = dir.length(); dir.normalize(); sp = p.gotoSpeed || 1.4;
      if (dist < 0.5 || p.stT > 20) { sp = 0; p.state = 'idle'; p.stT = 0; const f = p.onArrive; p.onArrive = null; f?.(); }
    } else if (p.state === 'sit' || (p.state === 'idle' && p.seat)) {
      sp = 0; if (p.stT > (p.sitT || 40)) { if (p.seat) p.seat.busy = null; p.seat = null; p.phone = false; p.state = 'walk'; p.stT = 0; p.relink = true; }
    } else if (p.state === 'idle') { sp = 0; if (p.waitFor && p.waitFor()) { p.waitFor = null; p.phone = false; p.backFn(); } if (p.idleT !== undefined && p.stT > p.idleT) { const f = p.after; p.after = null; p.idleT = undefined; f?.(); } }
    if (dir && sp > 0) {
      // évite les autres piétons
      for (const q of this.list) { if (q === p || !q.alive || q.state === 'down') continue; _v.copy(p.pos).sub(q.pos); const dq = _v.length(); if (dq < 0.7 && dq > 0.01) dir.addScaledVector(_v.normalize(), 0.6 * (0.7 - dq)); }
      // contourne poteaux, lampadaires, troncs : on dévie sur le côté avant d'y arriver
      for (const o of obstaclesNear(p.pos.x, p.pos.z)) {
        const ox = o.x - p.pos.x, oz = o.z - p.pos.z, ahead = ox * dir.x + oz * dir.z, lat = ox * dir.z - oz * dir.x, need = o.r + 0.35;
        if (ahead > 0 && ahead < 1.8 && Math.abs(lat) < need) { const s2 = lat >= 0 ? -1 : 1; dir.x += dir.z * s2 * 0.9 * (1 - ahead / 1.8); dir.z -= dir.x * s2 * 0.9 * (1 - ahead / 1.8); }
      }
      // contourne une voiture arrêtée devant (au lieu de lui rentrer dedans)
      for (const c of this.cars) {
        if (Math.abs(c.speed) > 0.5) continue; _v.copy(c.curPos).sub(p.pos); if (_v.lengthSq() > 36) continue;
        const ahead = _v.x * dir.x + _v.z * dir.z, lat = _v.x * dir.z - _v.z * dir.x;
        if (ahead > 0 && ahead < 3.5 && Math.abs(lat) < 2.6) { const s2 = lat >= 0 ? -1 : 1; dir.x += dir.z * s2 * 0.7; dir.z -= dir.x * s2 * 0.7; }
      }
      dir.y = 0; dir.normalize();
      if (p.hurtT > 0 && sp < 3) sp *= 0.45; // il boite
      const wet = this.wet?.() || 0; if (wet > 0.3 && !p.style?.umb && !p.crew && !p.driverOf && sp > 0 && sp < 2.5) { sp *= 1.7; if (p.sayCd <= 0 && Math.random() < 0.002) this.say(p, ['Il pleut des cordes !', 'J\u2019ai pas de parapluie…', 'Quel temps de chien !']); }
      this.step(p, dir.x * sp * dt, dir.z * sp * dt);
      const yaw = Math.atan2(dir.x, dir.z); let dy = yaw - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 10);
    }
    if (p.hurtT > 0) p.hurtT -= dt;
    p.curSpeed = sp;
    // hauteur : sur le trottoir 14 cm, sur la chaussée 0
    p.pos.y += ((this.onRoad(p) ? 0.01 : 0.14) - p.pos.y) * Math.min(1, dt * 12);
  }
  // zone praticable : chaussée + trottoirs (jamais dans les jardins, les haies ou les maisons)
  walkable(x, z) {
    const fx = (x - TOWN.x0) / TOWN.S, fz = (z - TOWN.z0) / TOWN.S;
    if (fx < -0.05 || fz < -0.05 || fx > TOWN.NX - 0.95 || fz > TOWN.NZ - 0.95) return false;
    return Math.min(Math.abs(fx - Math.round(fx)), Math.abs(fz - Math.round(fz))) * TOWN.S <= HR + 2.75;
  }
  step(p, dx, dz) { // avance en glissant le long des limites et des obstacles
    const ok = (x, z) => this.walkable(x, z) && !obstaclesNear(x, z).some(o => (x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + 0.25) ** 2);
    if (ok(p.pos.x + dx, p.pos.z + dz)) { p.pos.x += dx; p.pos.z += dz; }
    else if (ok(p.pos.x + dx, p.pos.z)) p.pos.x += dx;
    else if (ok(p.pos.x, p.pos.z + dz)) p.pos.z += dz;
    else if (!this.walkable(p.pos.x, p.pos.z)) { // déjà hors zone (apparu dedans) : revient vers la rue la plus proche
      const fx = (p.pos.x - TOWN.x0) / TOWN.S, fz = (p.pos.z - TOWN.z0) / TOWN.S;
      if (Math.abs(fx - Math.round(fx)) < Math.abs(fz - Math.round(fz))) p.pos.x += Math.sign(TOWN.x0 + Math.round(fx) * TOWN.S - p.pos.x) * 0.05; else p.pos.z += Math.sign(TOWN.z0 + Math.round(fz) * TOWN.S - p.pos.z) * 0.05;
    }
  }
  reattach(p) {
    const i = THREE.MathUtils.clamp(Math.round((p.pos.x - TOWN.x0) / TOWN.S), 0, TOWN.NX - 1), j = THREE.MathUtils.clamp(Math.round((p.pos.z - TOWN.z0) / TOWN.S), 0, TOWN.NZ - 1), n = nodePos(i, j);
    p.to = { i, j, sx: Math.sign(p.pos.x - n.x) || 1, sz: Math.sign(p.pos.z - n.z) || 1 }; p.to.prev = null; p.from = { ...p.to };
    p.needSidewalk = p.pos.y < 0.07;
  }
  carsNear(pos, r) { return this.cars.some(c => c.curPos.distanceTo(pos) < r && Math.abs(c.speed) > 1); }
  collide(p) {
    for (const c of this.cars) {
      const rel = _v.copy(p.pos).sub(c.curPos); if (rel.lengthSq() > 30) continue;
      const loc = rel.clone().applyQuaternion(_q.copy(c.curQuat).invert());
      const hw = 0.9 * c.k[0] + 0.22, hl = 2.2 * c.k[2] + 0.22;
      if (Math.abs(loc.x) < hw && Math.abs(loc.z) < hl && loc.y > -1.5 && loc.y < 1.5) {
        const v = c.body.linvel(), sp = Math.hypot(v.x, v.z);
        if (sp > 2.2) { this.knockDown(p, c, rel.clone()); return; }
        // poussé doucement : il recule et râle
        const push = _v2.set(loc.x, 0, 0).applyQuaternion(c.curQuat); push.y = 0; if (push.lengthSq() < 1e-4) push.set(1, 0, 0); push.normalize(); this.step(p, push.x * 0.06, push.z * 0.06);
        if (p.state !== 'angry' && sp > 0.8) { p.state = 'angry'; p.stT = 0; p.look = c.curPos.clone(); p.lookT = 3; this.say(p, L.angry, true); }
      }
    }
  }
  pose(p, dt) { // squelette → matrices des instances
    const S = this.S, run = p.curSpeed > 2.5, walk = p.curSpeed > 0.1;
    p.phase += (walk ? p.curSpeed * (run ? 2.2 : 3.6) : 0) * dt;
    const sw = Math.sin(p.phase), amp = run ? 0.85 : walk ? 0.42 : 0;
    S.root.position.copy(p.pos); S.root.rotation.set(0, p.yaw, 0); S.root.scale.setScalar(p.scale);
    S.pelvis.position.y = 0.95 + (walk ? Math.abs(Math.cos(p.phase)) * (run ? 0.06 : 0.025) : 0) - (p.jump > 0 ? 0 : 0);
    if (p.jump > 0) { p.jump -= dt; S.pelvis.position.y += Math.sin(p.jump / 0.35 * Math.PI) * 0.25; }
    S.torso.rotation.set(run ? 0.22 : (p.per.mood === 'âgé' ? 0.15 : 0.03), 0, p.hurtT > 0 ? Math.sin(p.phase) * 0.12 : 0);
    S.hL.rotation.set(sw * amp, 0, 0); S.hR.rotation.set(-sw * amp, 0, 0);
    S.kL.rotation.set(Math.max(0, -Math.sin(p.phase - 0.6)) * (run ? 1.4 : 0.7), 0, 0); S.kR.rotation.set(Math.max(0, Math.sin(p.phase - 0.6)) * (run ? 1.4 : 0.7), 0, 0);
    S.sL.rotation.set(-sw * amp * 0.8, 0, 0.08); S.sR.rotation.set(sw * amp * 0.8, 0, -0.08);
    S.eL.rotation.set(run ? -1.3 : -0.25, 0, 0); S.eR.rotation.set(run ? -1.3 : -0.25, 0, 0);
    if (p.state === 'watch' && p.per.curious > 0.6 && !p.helpMode) { S.sR.rotation.set(-1.35, 0, -0.2); S.eR.rotation.set(-0.7, 0, 0); } // filme avec son téléphone
    if (p.state === 'angry') { S.sR.rotation.set(-2.8 + Math.sin(this.t * 18) * 0.25, 0, -0.3); S.eR.rotation.set(-0.5, 0, 0); }
    if ((p.state === 'idle' || p.state === 'follow') && p.talking) { const a = p.talking === 'angry' ? 1 : 0.4; S.sR.rotation.set(-0.9 - Math.abs(Math.sin(this.t * 6 + p.idx)) * a, 0, -0.25); S.eR.rotation.set(-0.9, 0, 0); S.sL.rotation.set(-0.5 - Math.abs(Math.sin(this.t * 5)) * a * 0.8, 0, 0.25); S.eL.rotation.set(-0.8, 0, 0); }
    if (p.state === 'sit') { S.pelvis.position.y = 0.66; S.hL.rotation.set(-1.5, 0, 0.05); S.hR.rotation.set(-1.5, 0, -0.05); S.kL.rotation.set(1.5, 0, 0); S.kR.rotation.set(1.5, 0, 0); S.torso.rotation.set(-0.12, 0, 0); S.sL.rotation.set(-0.5, 0, 0.1); S.sR.rotation.set(-0.5, 0, -0.1); S.eL.rotation.set(-0.9, 0, 0); S.eR.rotation.set(-0.9, 0, 0); }
    if ((this.wet?.() || 0) > 0.3 && p.style?.umb && !p.kneel && p.state !== 'angry') { S.sR.rotation.set(-0.7, 0, -0.1); S.eR.rotation.set(-1.4, 0, 0); } // main à hauteur de poitrine
    if (p.phone && (p.state === 'idle' || p.state === 'sit')) { S.sR.rotation.set(-1.0, 0, -0.35); S.eR.rotation.set(-1.7, 0, 0); S.head.rotation.x = 0.35; }
    if (p.state === 'idle' && p.kneel) { S.pelvis.position.y = 0.52; S.hR.rotation.set(0.1, 0, 0); S.kR.rotation.set(1.5, 0, 0); S.hL.rotation.set(-1.45, 0, 0); S.kL.rotation.set(1.45, 0, 0); S.torso.rotation.set(0.45, 0, 0); S.sL.rotation.set(-1.0, 0, 0.1); S.sR.rotation.set(-1.0 + Math.sin(this.t * 3) * 0.15, 0, -0.1); S.eL.rotation.set(-0.3, 0, 0); S.eR.rotation.set(-0.3, 0, 0); }
    if (p.state === 'idle' && p.inspecting) { S.torso.rotation.set(0.55, 0, 0); S.head.rotation.x = 0.4; } // penché sur la carrosserie
    if (p.state === 'wait' && p.per.mood === 'écouteurs') { S.sL.rotation.set(-0.9, 0, 0.1); S.eL.rotation.set(-1.6, 0, 0); } // regarde son téléphone
    // tête : regarde ce qui l'intéresse
    if (p.look) { const to = _v.copy(p.look).sub(p.pos); const a = Math.atan2(to.x, to.z) - p.yaw; S.head.rotation.set(0, THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.3, 1.3), 0); }
    else S.head.rotation.set(0, Math.sin(this.t * 0.3 + p.idx) * 0.3, 0);
    S.root.updateMatrixWorld(true);
    const put = (k, i, o) => this.im[k].setMatrixAt(i, o.matrixWorld);
    put('torso', p.idx, S.mTorso); put('head', p.idx, S.mHead); put('hair', p.idx, S.mHair); put('hips', p.idx, S.pelvis);
    put('uarm', p.idx * 2, S.mUL); put('uarm', p.idx * 2 + 1, S.mUR); put('farm', p.idx * 2, S.mFL); put('farm', p.idx * 2 + 1, S.mFR);
    const Z = _m.makeScale(0, 0, 0); this.im.hairL.setMatrixAt(p.idx, p.style?.long ? S.mHairL.matrixWorld : Z); this.im.skirt.setMatrixAt(p.idx, p.style?.skirt ? S.mSkirt.matrixWorld : Z); this.im.cap.setMatrixAt(p.idx, p.style?.cap ? S.mCap.matrixWorld : Z); const umb = (this.wet?.() || 0) > 0.3 && p.style?.umb && !p.kneel && p.state !== 'angry'; if (umb) { const hp = new THREE.Vector3().setFromMatrixPosition(S.mFR.matrixWorld); hp.y -= 0.12; this.im.umb.setMatrixAt(p.idx, _m.compose(hp, _q.setFromAxisAngle(_v2.set(0, 1, 0), p.yaw), _v.set(p.scale, p.scale, p.scale))); } else this.im.umb.setMatrixAt(p.idx, Z); // parapluie toujours vertical this.im.bag.setMatrixAt(p.idx, p.style?.bag && !p.phone && !umb ? S.mBag.matrixWorld : Z);
    put('thigh', p.idx * 2, S.mThL); put('thigh', p.idx * 2 + 1, S.mThR); put('shin', p.idx * 2, S.mShL); put('shin', p.idx * 2 + 1, S.mShR);
    p.anchor.mesh.position.set(p.pos.x, p.pos.y + 1.2, p.pos.z);
    if (p.dog) this.updateDog(p);
  }
  getUp(p) { // choc léger : il se relève, boite, se plaint
    const t = p.rag.segs[0].body.translation(); this.removeRag(p);
    p.pos.set(t.x, 0.14, t.z);
    for (let k = 0; k < 200 && !this.walkable(p.pos.x, p.pos.z); k++) this.step(p, 0, 0); // revient sur le trottoir
    p.state = 'walk'; p.stT = 0; p.hurtT = 45; p.relink = true; p.look = this.player().curPos.clone(); p.lookT = 3;
    this.say(p, L.hurt, true); if (p.per.temper > 0.6) { p.state = 'angry'; p.stT = 0; }
  }
  // un conducteur PNJ descend après un accrochage : constate les dégâts, va voir l'autre conducteur, remonte
  exitDriver(car, brain) {
    const free = this.list.findIndex(p => !p.alive); const idx = free >= 0 ? free : this.list.length; if (idx >= N) return false;
    const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(car.curQuat).setY(0).normalize(), left = new THREE.Vector3(fw.z, 0, -fw.x);
    const door = car.curPos.clone().addScaledVector(left, 0.9 * car.k[0] + 0.55).addScaledVector(fw, -0.2); door.y = 0.01;
    const moodMap = { calme: 'tranquille', pressé: 'pressé', nerveux: 'râleur', distrait: 'tranquille', prudent: 'tranquille', âgé: 'âgé' };
    const per = PERS.find(q => q.mood === moodMap[brain.p.mood]) || PERS[0];
    const p = { idx, alive: true, per, pos: door.clone(), yaw: Math.atan2(left.x, left.z), speed: per.speed, phase: 0, state: 'idle', stT: 0, look: null, sayCd: 0, react: -1, scale: 0.95 + Math.random() * 0.1,
      anchor: { mesh: { position: new THREE.Vector3(), parent: true } }, driverOf: car };
    this.list[idx] = p; this.colorize(p);
    car.driver.pelvis.visible = false; brain.driverOut = p;
    const angry = brain.p.aggr > 0.5 || brain.anger > 0.6;
    p.door = door;
    const back = () => { p.state = 'goto'; p.target = door; p.gotoSpeed = 1.3; p.onArrive = () => { this.say(p, L.back); p.alive = false; this.hide(p); car.driver.pelvis.visible = true; brain.driverOut = null; brain.modeT = 999; }; };
    p.backFn = () => back();
    const toOther = () => {
      const o = brain.lastHitter;
      if (!o || !this.cars.includes(o) || o.curPos.distanceTo(car.curPos) > 30) return back();
      const of = new THREE.Vector3(0, 0, 1).applyQuaternion(o.curQuat).setY(0).normalize(), ol = new THREE.Vector3(of.z, 0, -of.x);
      p.state = 'goto'; p.target = o.curPos.clone().addScaledVector(ol, 0.9 * o.k[0] + 0.9).setY(0.01); p.gotoSpeed = angry ? 1.9 : 1.3;
      p.onArrive = () => { p.look = o.curPos.clone(); p.lookT = 8; p.talking = angry ? 'angry' : 'calm'; this.say(p, angry ? L.talkAngry : L.talkCalm, true);
        p.idleT = 7; p.after = () => { p.talking = null; if (o === this.player() && o.speed > 3) this.say(p, L.flee, true); back(); }; };
    };
    // 1) va voir l'endroit du choc
    const hitSide = brain.hitFront ? 1 : -1, spot = car.curPos.clone().addScaledVector(fw, hitSide * (2.2 * car.k[2] + 0.8)).addScaledVector(left, 0.6).setY(0.01);
    p.idleT = 1.2; p.after = () => { p.state = 'goto'; p.target = spot; p.onArrive = () => { p.look = car.curPos.clone(); p.lookT = 4; p.inspecting = true; this.say(p, L.inspect, true); p.idleT = 3.5; p.after = () => { p.inspecting = false; toOther(); }; }; };
    return true;
  }
  // secouristes (2) ou policier (1) : descendent, vont à la victime / au conducteur, s'agenouillent ou parlent, remontent
  spawnCrew(car, em, onDone) {
    const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(car.curQuat).setY(0).normalize(), left = new THREE.Vector3(fw.z, 0, -fw.x);
    const n = em.kind === 'police' ? 1 : 2; let left2 = n;
    const victim = em.inc?.ped, P = this.player();
    for (let k = 0; k < n; k++) {
      const free = this.list.findIndex(p => !p.alive); const idx = free >= 0 ? free : this.list.length; if (idx >= N) { left2--; continue; }
      const side = k === 0 ? 1 : -1, door = car.curPos.clone().addScaledVector(left, side * (0.9 * car.k[0] + 0.55)).setY(0.01);
      const p = { idx, alive: true, per: PERS[0], pos: door.clone(), yaw: 0, speed: 1.6, phase: 0, state: 'idle', stT: 0, look: null, sayCd: 0, react: -1, scale: 1, crew: em.kind, driverOf: car,
        anchor: { mesh: { position: new THREE.Vector3(), parent: true } } };
      this.list[idx] = p; this.colorize(p);
      const c = new THREE.Color(), shirt = em.kind === 'police' ? 0x1b2f6b : 0xf0f0ea, pants = em.kind === 'police' ? 0x1b2f6b : 0x2e6b4a;
      this.im.torso.setColorAt(idx, c.set(shirt)); this.im.hips.setColorAt(idx, c.set(pants));
      for (const s2 of [0, 1]) { this.im.uarm.setColorAt(idx * 2 + s2, c.set(shirt)); this.im.thigh.setColorAt(idx * 2 + s2, c.set(pants)); this.im.shin.setColorAt(idx * 2 + s2, c.set(pants)); }
      for (const m of Object.values(this.im)) m.instanceColor.needsUpdate = true;
      const target = em.kind === 'police' ? P.curPos.clone().addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(P.curQuat), 0.9 * P.k[0] + 0.8) : victim && victim.rag ? new THREE.Vector3().copy(victim.rag.segs[0].body.translation()).add(new THREE.Vector3(side * 0.6, 0, 0.5)) : (em.inc?.pos || car.curPos).clone().add(new THREE.Vector3(side * 1.2, 0, 1.2));
      target.y = 0.01;
      p.door = door;
      const done = () => { p.alive = false; this.hide(p); if (--left2 <= 0) onDone(); };
      p.backFn = () => { p.kneel = false; p.talking = null; p.state = 'goto'; p.target = door; p.gotoSpeed = 1.5; p.onArrive = done; };
      p.idleT = 0.8 + k * 0.4; p.after = () => {
        p.state = 'goto'; p.target = target; p.gotoSpeed = em.kind === 'police' ? 1.5 : 2.4;
        p.onArrive = () => {
          p.look = em.kind === 'police' ? P.curPos.clone() : (victim?.rag ? new THREE.Vector3().copy(victim.rag.segs[0].body.translation()) : em.inc?.pos?.clone()); p.lookT = 30;
          if (em.kind === 'police') { p.talking = 'calm'; this.say(p, ['Bonjour, police nationale. Vos papiers, s\u2019il vous plaît.', 'Vous savez pourquoi on vous arrête ?', 'Délit de fuite, c\u2019est grave, monsieur.'], true); p.idleT = 9; p.after = () => { this.say(p, 'Bon… on va dresser le procès-verbal.', true); p.backFn(); }; }
          else { p.kneel = true; if (k === 0) this.say(p, ['Ne bougez pas, on s\u2019occupe de vous.', 'Vous m\u2019entendez ? Serrez-moi la main.', 'On va vous mettre une minerve.'], true);
            p.idleT = 14; p.after = () => { if (k === 0 && victim && victim.alive) { this.removeRag(victim); victim.alive = false; this.hide(victim); this.say(p, 'On l\u2019emmène à l\u2019hôpital.', true); } p.backFn(); }; }
        };
      };
    }
    if (left2 <= 0) onDone();
  }
  updateDog(p) {
    const d = p.dog, f = new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), sd = new THREE.Vector3(-f.z, 0, f.x);
    const tgt = p.pos.clone().addScaledVector(f, p.curSpeed > 0.1 ? 1.1 : 0.7).addScaledVector(sd, 0.55);
    const to = tgt.sub(d.pos); to.y = 0; const dist = to.length(), dt = 1 / 60;
    if (dist > 0.05) { const sp = Math.min(dist * 3, 5); to.normalize(); const nx = d.pos.x + to.x * sp * dt, nz = d.pos.z + to.z * sp * dt; if (this.walkable(nx, nz)) { d.pos.x = nx; d.pos.z = nz; } d.yaw += (Math.atan2(to.x, to.z) - d.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI > 0 ? 0.08 : -0.08; d.yaw = Math.atan2(to.x, to.z) * 0.15 + d.yaw * 0.85; d.phase += sp * dt * 9; }
    d.pos.y = p.pos.y + Math.abs(Math.sin(d.phase)) * 0.04;
    _q.setFromAxisAngle(_v.set(0, 1, 0), d.yaw); this.dogMesh.setMatrixAt(p.idx, _m.compose(d.pos, _q, _v2.set(1, 1, 1))); this.dogMesh.instanceMatrix.needsUpdate = true;
    // laisse : de la main gauche au collier
    const a = this.leash.geometry.attributes.position, hand = new THREE.Vector3().setFromMatrixPosition(this.S.mFL.matrixWorld), collar = d.pos.clone().add(new THREE.Vector3(Math.sin(d.yaw) * 0.3, 0.46, Math.cos(d.yaw) * 0.3));
    a.setXYZ(p.idx * 2, hand.x, hand.y - 0.12, hand.z); a.setXYZ(p.idx * 2 + 1, collar.x, collar.y, collar.z); a.needsUpdate = true;
    // aboie après une voiture rapide qui passe près
    if (Math.random() < 0.01 && this.cars.some(c => c.curPos.distanceTo(d.pos) < 9 && Math.abs(c.speed) > 8)) this.sayFn({ mesh: { position: d.pos.clone().setY(1.0), parent: true } }, 'Chien : Wouf ! Wouf !');
  }
  spawnDelivery(car, brain) {
    const free = this.list.findIndex(p => !p.alive); const idx = free >= 0 ? free : this.list.length; if (idx >= N) return;
    const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(car.curQuat).setY(0).normalize(), right = new THREE.Vector3(-fw.z, 0, fw.x);
    const door = car.curPos.clone().addScaledVector(right, 0.9 * car.k[0] + 0.5).setY(0.01);
    const p = { idx, alive: true, per: PERS[0], pos: door.clone(), yaw: 0, speed: 1.3, phase: 0, state: 'idle', stT: 0, look: null, sayCd: 0, react: -1, scale: 1, driverOf: car, delivery: true,
      anchor: { mesh: { position: new THREE.Vector3(), parent: true } } };
    this.list[idx] = p; this.colorize(p); p.style.bag = true; p.door = door;
    p.backFn = () => { p.state = 'goto'; p.target = door; p.onArrive = () => { p.alive = false; this.hide(p); }; };
    const spot = this.sidewalkNear(car.curPos.clone().addScaledVector(fw, 2), door).addScaledVector(right, 0.8);
    p.idleT = 1; p.after = () => { p.state = 'goto'; p.target = spot; p.onArrive = () => { p.phone = Math.random() < 0.5; p.idleT = 1e9; this.say(p, ['Un colis pour le 12…', 'Personne n\u2019ouvre…', 'Signature, s\u2019il vous plaît !'], true); }; };
    p.waitFor = () => brain.mode !== 'double';
  }
  // conducteur serviable : se gare, va voir si tout le monde va bien, revient
  spawnSamaritan(car, brain, at) {
    const free = this.list.findIndex(p => !p.alive); const idx = free >= 0 ? free : this.list.length; if (idx >= N) { brain.modeT = 999; return; }
    const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(car.curQuat).setY(0).normalize(), left = new THREE.Vector3(fw.z, 0, -fw.x);
    const door = car.curPos.clone().addScaledVector(left, 0.9 * car.k[0] + 0.55).setY(0.01);
    const p = { idx, alive: true, per: PERS[0], pos: door.clone(), yaw: 0, speed: 1.5, phase: 0, state: 'idle', stT: 0, look: null, sayCd: 0, react: -1, scale: 1, driverOf: car,
      anchor: { mesh: { position: new THREE.Vector3(), parent: true } } };
    this.list[idx] = p; this.colorize(p); car.driver.pelvis.visible = false; brain.driverOut = p; p.door = door;
    p.backFn = () => { p.talking = null; p.state = 'goto'; p.target = door; p.onArrive = () => { p.alive = false; this.hide(p); car.driver.pelvis.visible = true; brain.driverOut = null; brain.modeT = 999; }; };
    const tgt = at.clone().add(new THREE.Vector3(1.6, 0, 1.2)); tgt.y = 0.01;
    p.idleT = 0.8; p.after = () => { p.state = 'goto'; p.target = tgt; p.gotoSpeed = 2.2; p.onArrive = () => { p.look = at.clone(); p.lookT = 20; p.talking = 'calm'; this.say(p, L.help, true); p.idleT = 12; p.after = () => p.backFn(); }; };
  }
  removeRag(p) { const r = p.rag; if (!r) return; for (const s of r.segs) { this.world.removeRigidBody(s.body); this.scene.remove(s.mesh); const i = this.dyn.indexOf(s); if (i >= 0) this.dyn.splice(i, 1); } this.rags.splice(this.rags.indexOf(r), 1); p.rag = null; }
  clear() { for (const p of this.list) { if (!p.alive) continue; if (p.rag) this.removeRag(p); p.alive = false; this.hide(p); } }
}
