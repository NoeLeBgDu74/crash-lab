// PNJ conducteurs « humains » : personnalité, humeur (colère, stress), temps de réaction,
// respect (ou non) des feux, distances, réactions aux chocs, au klaxon, au contresens, poursuites, fuite.
import * as THREE from 'three';
import { TOWN, nodePos, rightOf, lightState, worksState, WORKS } from './town.js';

const HR = TOWN.road / 2, LANE = 1.75, STOPD = HR + 2.6;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _f2 = new THREE.Vector3(), _r2 = new THREE.Vector3();
const pick = a => a[Math.floor(Math.random() * a.length)];

// personnalités : vitesse, temps intervéhiculaire, réaction, patience, agressivité, propension à griller l'orange
const PERSONAS = [
  { mood: 'calme', speedF: 1.0, headway: 1.8, react: 0.85, patience: 14, aggr: 0.2, yellow: 0.25, w: 3 },
  { mood: 'pressé', speedF: 1.17, headway: 1.1, react: 0.7, patience: 6, aggr: 0.6, yellow: 0.75, w: 2 },
  { mood: 'nerveux', speedF: 1.12, headway: 1.0, react: 0.6, patience: 3.5, aggr: 0.95, yellow: 0.85, w: 1.5 },
  { mood: 'distrait', speedF: 0.96, headway: 1.5, react: 1.7, patience: 16, aggr: 0.2, yellow: 0.35, w: 1.5 },
  { mood: 'prudent', speedF: 0.88, headway: 2.4, react: 0.9, patience: 22, aggr: 0.05, yellow: 0.05, w: 2 },
  { mood: 'chauffard', speedF: 1.35, headway: 0.75, react: 0.5, patience: 2.5, aggr: 1.0, yellow: 1.0, w: 0.5 },
  { mood: 'âgé', speedF: 0.8, headway: 2.7, react: 1.4, patience: 28, aggr: 0.1, yellow: 0.1, w: 1 },
];
const NAMES = ['Gérard', 'Sylvie', 'Karim', 'Léa', 'Thomas', 'Monique', 'Kevin', 'Nadia', 'Jean-Pierre', 'Chloé', 'Mehdi', 'Odette', 'Julien', 'Sarah', 'Bernard', 'Inès', 'Lucas', 'Fatou', 'Didier', 'Camille'];
const LINES = {
  hitSmall: {
    calme: ['Oh ! Faites attention !', 'Ah non… ma voiture…', 'Vous ne m\'aviez pas vu ?'],
    pressé: ['Sérieux ?! J\'suis déjà en retard…', 'Mais c\'est pas vrai ça !', 'J\'ai pas le temps pour ça !'],
    nerveux: ['Mais t\'es aveugle ou quoi ?!', 'Espèce de chauffard !!', 'Tu vas me le payer !'],
    distrait: ['Hein ?! Qu\'est-ce qui s\'est passé ?', 'Oups… c\'était moi ?', 'Attends, je raccroche…'],
    prudent: ['Mon Dieu… vous allez bien ?', 'Restez calme, on va faire un constat.', 'J\'ai mis mes feux de détresse.'],
    âgé: ['Ah, les jeunes…', 'De mon temps on regardait devant soi !', 'Oh là là, ma pauvre voiture…'],
  },
  hitBig: ['Aïe… ma nuque…', 'J\'ai mal…', 'Appelez les secours !', 'Je… je peux pas bouger…', 'Oh mon Dieu…'],
  flee: ['Il prend la fuite !!', 'Revenez !! Je note la plaque !', 'Délit de fuite !'],
  constat: ['Bon… on fait un constat ?', 'Vous avez vos papiers ?', 'Je prends une photo pour l\'assurance.'],
  chase: ['Tu crois que tu vas t\'en tirer comme ça ?!', 'Arrête-toi !!', 'Je te lâche pas !'],
  giveUp: ['Pfff… laisse tomber.', 'Bon, j\'ai mieux à faire.', 'Un jour tu vas tuer quelqu\'un…'],
  wrongWay: ['Mais il est à contresens !!', 'Il est fou lui !', 'Attention !!'],
  nearMiss: ['Doucement !!', 'Holà !', 'Mais ça va pas ?!', 'Il a failli me tuer…'],
  blocked: ['Allez, avance !', 'C\'est vert là…', 'On va pas y passer la nuit !', 'Bouge !!'],
  redRun: ['Il a grillé le feu !!', 'C\'était rouge !!'],
  horned: {
    calme: ["Oui, oui, j'y vais…", "Pardon !"], pressé: ["Klaxonne pas, j'suis pressé aussi !"], nerveux: ["Ça va, ça va !! Tu veux quoi ?!", "Klaxonne encore pour voir !"],
    distrait: ["Oh ! Pardon, je regardais pas…"], prudent: ["Je vais pas plus vite, c'est limité à 50 !"], âgé: ["Pas la peine de klaxonner, jeune homme !"],
  },
  yieldEm: ['Une ambulance, je me range.', 'Pin-pon… je me pousse.', 'Les secours passent.'],
  jaywalk: ['Ho ! C\'est vert pour moi !', 'Le passage piéton, c\'est pas pour les chiens !', 'Traversez au feu !'],
  green: ['C\'est vert !!', 'Allez, ça passe au vert !', 'Bon, tu dors ?'],
  double: ['Bon, il est garé en double file…', 'Toujours les livreurs…', 'Je le contourne.'],
  samaritan: ['Ça va ? J\'ai appelé les secours !', 'Ne bougez pas, les pompiers arrivent.', 'Quelqu\'un est blessé ?'],
  rubber: ['Oh là là, regarde ça…', 'Il y a eu un accident…', 'Ça a l\'air grave.'],
  phone: ['…oui, oui, je conduis là…', '(regarde son téléphone)', '…attends, je te mets sur haut-parleur…'],
};

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
let GLOW;
// feux visibles (stop, warnings, clignotants, appels de phares) : sprites lumineux aux coins de la voiture
export function addCarLights(car) {
  GLOW = GLOW || glowTex();
  const mk = (col, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); s.visible = false; car.mesh.add(s); return s; };
  const hw = 0.82 * car.k[0], hl = 2.2 * car.k[2], y = -car.bodyY + 0.75 * car.k[1];
  const L = car.lamps = { brake: [], blinkL: [], blinkR: [], head: [] };
  for (const sx of [1, -1]) {
    const b = mk(0xff2010, 0.55); b.position.set(sx * hw * 0.85, y, -hl - 0.05); L.brake.push(b);
    for (const sz of [1, -1]) { const o = mk(0xffa020, 0.5); o.position.set(sx * hw, y - 0.05, sz * (hl + 0.04)); (sx > 0 ? L.blinkL : L.blinkR).push(o); }
    const h = mk(0xfff4dd, 1.2); h.position.set(sx * hw * 0.8, y - 0.1, hl + 0.1); L.head.push(h);
  }
  const top = -car.bodyY + 1.45 * car.k[1] + 0.12;
  L.bar = [mk(0x2a5cff, 0.9), mk(0x2a5cff, 0.9)]; L.bar[0].position.set(0.35, top, 0.2); L.bar[1].position.set(-0.35, top, 0.2);
}

class Brain {
  constructor(sys, car) {
    this.sys = sys; this.car = car; car.ai = this;
    let tot = PERSONAS.reduce((s, p) => s + p.w, 0), r = Math.random() * tot; this.p = PERSONAS.find(p => (r -= p.w) < 0) || PERSONAS[0];
    this.name = pick(NAMES); this.anger = this.p.mood === 'nerveux' ? 0.3 : 0; this.stress = 0;
    this.mode = 'drive'; this.modeT = 0; this.pts = []; this.stops = []; this.idx = 0;
    this.reactT = 0; this.braking = false; this.blockedT = 0; this.honkCd = 0; this.sayCd = 0; this.offset = 0; this.offsetT = 0;
    this.hazard = false; this.blink = 0; this.flashT = 0; this.phoneT = 0; this.redRunCd = 0;
    this.speedF = this.p.speedF * (0.93 + Math.random() * 0.14);
  }
  say(lines, force = false) { if (!force && this.sayCd > 0) return; this.sayCd = 9; this.sys.say(this.car, `${this.name} (${this.p.mood}) : ${typeof lines === 'string' ? lines : pick(lines)}`); }
  honk(long = false) { if (this.honkCd > 0) return; this.honkCd = long ? 2.5 : 1.2; this.sys.horn(this.car.curPos, long); }
  gesture(t = 2) { this.car.gesture = t; }

  // ---------- itinéraire ----------
  startOn(i, j, di, dj, frac) {
    this.pts = []; this.stops = []; this.idx = 0;
    this.appendLane(i, j, i + di, j + dj);
    this.idx = Math.floor(this.pts.length * frac);
  }
  appendLane(i, j, i2, j2) {
    const a = nodePos(i, j), b = nodePos(i2, j2), dir = b.clone().sub(a).normalize(), rt = rightOf(dir);
    const start = a.clone().addScaledVector(dir, STOPD).addScaledVector(rt, LANE), end = b.clone().addScaledVector(dir, -STOPD).addScaledVector(rt, LANE);
    const len = start.distanceTo(end), n = Math.max(2, Math.round(len / 5));
    const works = WORKS.i === i && i2 === i && Math.min(j, j2) === WORKS.j;
    for (let k = 0; k <= n; k++) {
      const p = start.clone().lerp(end, k / n);
      if (works && dir.z > 0) { // voie fermée : on se décale sur la voie d'en face dans la zone (circulation alternée)
        const z = p.z, w = z < WORKS.zs - 12 ? 0 : z < WORKS.zs - 2 ? (z - (WORKS.zs - 12)) / 10 : z < WORKS.ze + 2 ? 1 : z < WORKS.ze + 12 ? 1 - (z - (WORKS.ze + 2)) / 10 : 0;
        p.x = WORKS.closedX + (WORKS.openX - WORKS.closedX) * w;
      }
      this.pts.push(p);
    }
    if (works) { // feu de chantier
      const zStop = dir.z > 0 ? WORKS.stopA : WORKS.stopB, x = dir.z > 0 ? WORKS.closedX : WORKS.openX;
      let k = this.pts.findIndex((p, q) => q >= this.pts.length - n - 1 && (dir.z > 0 ? p.z > zStop : p.z < zStop));
      if (k > 0) { this.pts.splice(k, 0, new THREE.Vector3(x, 0, zStop)); this.stops.push({ idx: k, kind: 'works', dirA: dir.z > 0 }); }
    }
    const node = this.sys.town.nodes[i2]?.[j2];
    this.stops.push({ idx: this.pts.length - 1, kind: node?.lights ? 'light' : 'yield', node, axisNS: dir.x === 0, dir: dir.clone() });
    this.cur = { i, j, i2, j2, dir };
  }
  extend() { // au bout de la voie : choisir la suite (tout droit le plus souvent) et tracer le virage
    const { i2, j2, dir } = this.cur, opts = [];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i2 + di, nj = j2 + dj;
      if (ni < 0 || nj < 0 || ni >= TOWN.NX || nj >= TOWN.NZ) continue;
      if (di === -Math.sign(dir.x) && dj === -Math.sign(dir.z)) continue; // pas de demi-tour
      const straight = di === Math.sign(dir.x) && dj === Math.sign(dir.z);
      opts.push({ ni, nj, w: straight ? 3 : 1, d2: new THREE.Vector3(di, 0, dj) });
    }
    if (!opts.length) { this.mode = 'park'; return; }
    let tot = opts.reduce((s, o) => s + o.w, 0), r = Math.random() * tot, o = opts.find(x => (r -= x.w) < 0) || opts[0];
    const goal = this.em && (this.em.phase === 'go' ? this.em.target : this.em.phase === 'pursuit' ? this.sys.player().curPos : null);
    if (goal) o = opts.reduce((a, b) => nodePos(a.ni, a.nj).distanceTo(goal) <= nodePos(b.ni, b.nj).distanceTo(goal) ? a : b);
    const E = this.pts[this.pts.length - 1], node = nodePos(i2, j2), rt2 = rightOf(o.d2);
    const S2 = node.clone().addScaledVector(o.d2, STOPD).addScaledVector(rt2, LANE);
    const C = dir.x === 0 ? new THREE.Vector3(E.x, 0, S2.z) : new THREE.Vector3(S2.x, 0, E.z);
    const turn = Math.sign(dir.x * o.d2.z - dir.z * o.d2.x); // > 0 : gauche (repère gauche = +x quand on va vers +z)
    this.turnDir = o.d2.equals(dir) ? 0 : (dir.z * o.d2.x - dir.x * o.d2.z > 0 ? 1 : -1);
    for (let k = 1; k <= 6; k++) { const t = k / 7; this.pts.push(new THREE.Vector3((1 - t) * (1 - t) * E.x + 2 * (1 - t) * t * C.x + t * t * S2.x, 0, (1 - t) * (1 - t) * E.z + 2 * (1 - t) * t * C.z + t * t * S2.z)); }
    this.turnZone = { from: this.pts.length - 7, to: this.pts.length + 1 };
    this.appendLane(i2, j2, o.ni, o.nj);
  }

  // ---------- perception ----------
  // perception : on regarde les 4 coins de chaque voiture (une voiture de travers ou une épave qui déborde dans la voie est vue)
  scanAhead(me, fw, rt) {
    let gap = 1e9, vAhead = 0, who = null;
    const myHalfL = 2.2 * me.k[2], lane = 1.15 + Math.abs(this.offset) * 0; // demi-largeur du couloir balayé
    for (const c of this.sys.cars) {
      if (c === me) continue;
      _v.copy(c.curPos).sub(me.curPos); if (_v.lengthSq() > 3600) continue;
      const cf = _f2.set(0, 0, 1).applyQuaternion(c.curQuat), cr = _r2.set(-cf.z, 0, cf.x).normalize(); cf.y = 0;
      const hl = 2.2 * c.k[2], hw = 0.9 * c.k[0];
      let best = 1e9;
      for (const [a, bb] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0]]) {
        const px = _v.x + cf.x * hl * a + cr.x * hw * bb, pz = _v.z + cf.z * hl * a + cr.z * hw * bb;
        const lz = px * fw.x + pz * fw.z, lx = px * rt.x + pz * rt.z;
        if (lz < -0.5 || lz > 55) continue;
        if (Math.abs(lx - this.offset) > (this.em && this.offset < -2 ? 1.6 : lane + 0.9 * me.k[0]) + Math.max(0, lz) * 0.015) continue;
        best = Math.min(best, lz - myHalfL);
      }
      if (best < gap) { gap = best; const lv = c.body.linvel(); vAhead = lv.x * fw.x + lv.z * fw.z; who = c; }
    }
    // piétons sur la chaussée devant
    for (const p of this.sys.pedsNear?.(me.curPos, 40) || []) {
      if (p.pos.y > 0.07) continue; // sur le trottoir : pas un obstacle
      _v.copy(p.pos).sub(me.curPos); const lz = _v.dot(fw), lx = _v.dot(rt);
      if (lz < 0 || lz > 40 || Math.abs(lx - this.offset) > 2.2) continue;
      const g = lz - myHalfL - 1.5; if (g < gap) { gap = g; vAhead = 0; who = p; }
    }
    return { gap, vAhead, who };
  }

  update(dt, t) {
    const car = this.car, P = this.sys.player();
    this.age = (this.age || 0) + dt; this.honkCd -= dt; this.sayCd -= dt; this.nearCd = (this.nearCd || 0) - dt; this.wrongCd = (this.wrongCd || 0) - dt; this.modeT += dt; this.flashT -= dt; this.redRunCd -= dt;
    this.anger = Math.max(0, this.anger - dt * 0.02); this.stress = Math.max(0, this.stress - dt * 0.05);
    const inp = car.input, v = car.speed;
    _q.copy(car.curQuat); const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(_q); fw.y = 0; fw.normalize(); const rt = rightOf(fw);
    // voiture morte : warnings, plus rien
    if (car.engine !== undefined && car.engine < 0.12 || car.damage > 75 || car.ejected) { this.mode = 'wreck'; }
    if (this.mode === 'wreck') { inp.throttle = 0; inp.brake = 1; inp.steer = 0; inp.handbrake = true; this.hazard = true; this.lights(t, true); return; }

    // --- réactions aux autres usagers (surtout au joueur) ---
    const toP = _v.copy(P.curPos).sub(car.curPos), dP = toP.length();
    if (dP < 60 && this.mode === 'drive') {
      const lz = toP.dot(fw), lx = toP.dot(rt), pv = P.body.linvel(), pf = pv.x * fw.x + pv.z * fw.z;
      // contresens : le joueur arrive en face dans ma voie
      const closing = Math.max(0.1, v - pf), ttc = lz / closing;
      if (lz > 0 && lz < 45 && Math.abs(lx) < 1.3 && pf < -6 && ttc < 3.5 && this.wrongCd <= 0) { this.wrongCd = 12;
        this.flashT = 0.6; this.honk(true); this.offset = 1.6; this.offsetT = 3; this.stress += dt * 0.5;
        if (this.sayCd <= 0) this.say(LINES.wrongWay);
      }
      // frôlement à grande vitesse
      const rel = Math.hypot(pv.x - fw.x * v, pv.z - fw.z * v);
      const gapSide = dP - (0.9 * car.k[0] + 0.9 * P.k[0]); // distance entre carrosseries (approx. côte à côte)
      if (gapSide < 0.45 && rel > 13 && this.nearCd <= 0 && this.honkCd <= 0) { this.nearCd = 25; this.honk(this.p.aggr > 0.5); this.anger += 0.25 * (0.5 + this.p.aggr); this.say(LINES.nearMiss); if (this.p.aggr > 0.6) this.gesture(); }
    }

    if (this.mode === 'double') { // livreur en double file : warnings, attend son livreur
      inp.throttle = 0; inp.brake = 1; inp.handbrake = true; inp.steer = 0; this.hazard = true;
      if (this.modeT > this.doubleDur) { this.mode = 'drive'; this.hazard = false; this.modeT = 0; }
      this.lights(t); return;
    }
    // --- coincé contre un obstacle : marche arrière, puis on repart ---
    if (this.backT > 0) { this.backT -= dt; car.reverse = true; inp.throttle = 0; inp.brake = 1; inp.handbrake = false; inp.steer = -this.backSteer; if (this.backT <= 0) { car.reverse = false; this.stuckT = 0; if (!this.em) this.sys.reroute(this); } this.lights(t); return; }
    if (car.input.throttle > 0.6 && Math.abs(v) < 0.4 && this.mode !== 'stopped') { this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 2.5) { this.backT = 1.6; this.backSteer = Math.sign(car.input.steer) || 1; if (this.sayCd <= 0) this.say(['Bon, je recule…', 'Mince, je suis coincé.']); } } else this.stuckT = 0;
    // --- véhicule d'urgence ---
    if (this.em) {
      const em = this.em; em.t = (em.t || 0) + dt;
      if (em.phase === 'pursuit') { // police : rattrape le joueur
        const dPl = P.curPos.distanceTo(car.curPos);
        if (dPl < 14 && P.speed < 1.2) { em.stopT = (em.stopT || 0) + dt; if (em.stopT > 1.5) { em.phase = 'onsite'; em.target = P.curPos.clone(); this.say('Police ! Restez dans le véhicule.', true); } }
        else em.stopT = 0;
        const sameStreet = Math.abs(P.curPos.x - car.curPos.x) < 5 || Math.abs(P.curPos.z - car.curPos.z) < 5;
        if (dPl < 40 && (sameStreet || dPl < 12)) { // dernière approche : droit sur lui, s'il est dans la même rue
          const lx = toP.dot(rt), lz = toP.dot(fw), ang = Math.atan2(-lx, lz);
          inp.steer = THREE.MathUtils.clamp(ang / 0.5, -1, 1); const want = dPl > 10 ? Math.min(25, P.speed + 6) : Math.max(0, P.speed - 1);
          inp.throttle = v < want ? 1 : 0; inp.brake = v > want + 2 ? 0.8 : 0; inp.handbrake = false;
          if (Math.random() < dt * 0.25) this.say(['Police ! Arrêtez-vous !', 'Rangez-vous sur le côté !', 'Coupez le moteur !']);
          this.lights(t); return;
        }
        if (em.t > 90) { this.say('Bon… on l\'a perdu.', true); this.em = null; this.siren = false; }
      }
      if (em.phase === 'go' && car.curPos.distanceTo(em.target) < 22) { em.phase = 'onsite'; em.t = 0; }
      if (em.phase === 'onsite') {
        inp.throttle = 0; inp.brake = 1; inp.handbrake = true; this.hazard = true;
        if (!em.crew && v < 1) { em.crew = true; this.sys.spawnCrew?.(car, em, () => { em.done = true; }); }
        if (em.done || em.t > 70) { em.phase = 'leave'; this.siren = false; this.hazard = false; this.mode = 'drive'; this.sys.reroute(this); this.em = null; }
        this.lights(t); return;
      }
    }

    // --- modes particuliers ---
    if (this.mode === 'stopped' && !this.exited && this.modeT > 2.5 && this.lastHitter && this.sys.exitDriver && !(this.car.driver.st.ko > 0)) { this.exited = true; this.sys.exitDriver(this.car, this); }
    if (this.driverOut && (!this.driverOut.alive || this.driverOut.state === 'down')) { const dn = this.driverOut.state === 'down'; this.driverOut = null; if (dn) this.mode = 'wreck'; } // conducteur renversé : voiture abandonnée
    if (this.mode === 'stopped' && this.driverOut) { this.modeT = Math.min(this.modeT, 2.9); }
    if (this.mode === 'stopped') { // après un accrochage : warnings, attend, constat ou constate la fuite
      inp.throttle = 0; inp.brake = 1; inp.handbrake = true; inp.steer = 0; this.hazard = true;
      if (this.modeT > 3 && dP > 45 && P.speed > 3 && !this.fled && !this.driverOut) { this.fled = true; this.say(LINES.flee, true); this.honk(true); if (this.p.aggr > 0.55 || this.anger > 0.7) { this.mode = 'chase'; this.modeT = 0; this.say(LINES.chase, true); this.hazard = false; } }
      if (this.modeT > 7 && dP < 18 && !this.constat) { this.constat = true; this.say(LINES.constat, true); }
      const inX = this.cur && Math.min(...[this.cur.i, this.cur.i2].flatMap(i => [this.cur.j, this.cur.j2].map(j => nodePos(i, j).distanceTo(car.curPos)))) < 12;
      if (this.modeT > (inX ? 7 : this.p.mood === 'âgé' || this.p.mood === 'prudent' ? 22 : 14)) { if (inX) this.say('Bon, je dégage le carrefour…'); this.mode = 'drive'; this.hazard = false; this.modeT = 0; }
      this.lights(t); return;
    }
    if (this.mode === 'shock') { inp.throttle = 0; inp.brake = 1; inp.handbrake = true; this.hazard = true; if (this.modeT > 40) { this.mode = 'drive'; this.hazard = false; } this.lights(t); return; }
    if (this.mode === 'chase') { // rage au volant : fonce sur le joueur, klaxonne, appels de phares
      const lx = toP.dot(rt), lz = toP.dot(fw), ang = Math.atan2(-lx, lz);
      inp.steer = THREE.MathUtils.clamp(ang / 0.5, -1, 1); // gauche = +
      const want = dP > 12 ? 30 : Math.max(0, P.speed - 1);
      inp.throttle = v < want ? 1 : 0; inp.brake = v > want + 3 ? 0.6 : 0; inp.handbrake = false;
      if (Math.random() < dt * 0.6) this.honk(true); if (Math.random() < dt * 0.4) this.flashT = 0.3;
      if (Math.random() < dt * 0.15) { this.say(LINES.chase); this.gesture(); }
      if (this.modeT > 45 || dP > 160 || this.anger < 0.25) { this.say(LINES.giveUp, true); this.mode = 'lost'; this.modeT = 0; }
      this.lights(t); return;
    }
    if (this.mode === 'lost') { inp.throttle = 0; inp.brake = 0.4; if (this.modeT > 3) this.sys.reroute(this); this.lights(t); return; }

    // --- suivi d'itinéraire ---
    if (!this.pts.length) return;
    while (this.idx < this.pts.length - 1 && this.pts[this.idx].distanceTo(car.curPos) < 4) this.idx++;
    if (this.pts.length - this.idx < 12) this.extend();
    // les arrêts déjà passés sont oubliés
    while (this.stops.length && this.stops[0].idx < this.idx - 1) this.stops.shift();
    // reprise si on s'est trop écarté de la route (après un choc)
    if (this.pts[this.idx].distanceTo(car.curPos) > 14) { this.sys.reroute(this); return; }
    // point visé (anticipation proportionnelle à la vitesse)
    const look = this.inCurve ? 2.4 + Math.abs(v) * 0.15 : 5 + Math.abs(v) * 0.45;
    let k = this.idx, acc = 0, tgt = this.pts[k];
    while (k < this.pts.length - 1 && acc < look) { acc += this.pts[k].distanceTo(this.pts[k + 1]); k++; tgt = this.pts[k]; }
    if (this.offsetT > 0) { this.offsetT -= dt; } else this.offset *= 0.97;
    _v.copy(tgt).addScaledVector(rightOf(this.cur.dir), this.offset).sub(car.curPos);
    const lx = _v.dot(rt), lz = _v.dot(fw), ang = Math.atan2(-lx, Math.max(0.5, lz)); // > 0 : à gauche
    const maxSteer = car.s.steer * (1 - 0.7 * Math.min(1, Math.abs(v) / 40));
    inp.steer = THREE.MathUtils.clamp(ang / maxSteer, -1, 1);

    // --- vitesse voulue ---
    const wet = this.sys.wet?.() || 0;
    let vt = (this.em ? 17 : 13.9 * this.speedF * (1 + this.anger * 0.2)) * (1 - 0.18 * wet);
    // virage : on ralentit
    // virages à venir (60 m) : on freine à temps pour y arriver à la bonne vitesse
    let dist = 0, inCurve = false;
    for (let q = this.idx; q < this.pts.length - 2 && dist < 60; q++) {
      const a = this.pts[q + 1].clone().sub(this.pts[q]), la = a.length(); a.normalize(); const b = this.pts[q + 2].clone().sub(this.pts[q + 1]).normalize();
      const curv = 1 - a.dot(b);
      if (curv > 0.015) { const vc = 4.6 + this.p.aggr * 1.4; vt = Math.min(vt, Math.sqrt(vc * vc + 2 * 2.8 * Math.max(0, dist - 2))); if (dist < 8) inCurve = true; }
      dist += la;
    }
    this.inCurve = inCurve;
    // chantier : on roule au pas
    if (Math.abs(car.curPos.x - WORKS.x) < 6 && car.curPos.z > WORKS.zs - 15 && car.curPos.z < WORKS.ze + 15) vt = Math.min(vt, 8.3);
    // feux / priorités : distance à la prochaine ligne d'arrêt
    this.redAhead = false; this.nextLight = null;
    for (const s of this.stops) {
      if (s.idx < this.idx - 1) continue;
      let d = 0; for (let q = this.idx; q < s.idx && q < this.pts.length - 1; q++) d += this.pts[q].distanceTo(this.pts[q + 1]);
      d -= this.pts[this.idx].distanceTo(car.curPos) * 0; if (d > 70) break;
      let mustStop = false;
      if (this.em && (s.kind === 'light' || s.kind === 'yield' || s.kind === 'works')) { if (d < 18) vt = Math.min(vt, 7); continue; } // sirène : on passe, prudemment
      if (s.kind === 'light') {
        const st = lightState(s.node, s.axisNS, t), need = v * v / (2 * 4) + 1;
        if (st === 'R') mustStop = !(this.p.aggr > 0.85 && this.anger > 0.6 && d < 4 && this.redRunCd < -20) && !(this.p.mood === 'chauffard' && v > 9 && d < v * 1.1 && d > 3); // le chauffard grille le rouge tout frais
        if (!this.nextLight) this.nextLight = { st, d };
        else if (st === 'Y') mustStop = d > need * (1.6 - this.p.yellow);
      } else if (s.kind === 'works') { mustStop = worksState(s.dirA, t) !== 'G'; if (worksState(s.dirA, t) === 'Y' && d < v * 1.2) mustStop = false; }
      else if (s.kind === 'yield') { // carrefour sans feux : on ralentit et on cède le passage à qui est déjà là
        vt = Math.min(vt, Math.max(4, d * 0.5));
        if (d < 8) for (const c of this.sys.cars) { if (c === car) continue; const dn = c.curPos.distanceTo(s.node.pos); if (dn < 14 && c.speed > 1.5 && c.curPos.distanceTo(car.curPos) > 5) { mustStop = true; break; } }
      }
      if (!mustStop && (s.kind === 'light' || s.kind === 'yield') && d < 10 + v * v / 6 && s.node) mustStop = this.conflict(s);
      if (mustStop) { this.redAhead = s.kind === 'light' || s.kind === 'works'; vt = Math.min(vt, Math.max(0, Math.sqrt(Math.max(0, 2 * 3.5 * (d - 1.2))))); break; }
      if (s.kind === 'light' || s.kind === 'works') break;
    }
    // véhicule devant (y compris le joueur, une épave, une voiture en face dans la voie du chantier)
    // un véhicule d'urgence arrive derrière moi : je me range et je m'arrête
    if (!this.em) for (const e of this.sys.sirens()) {
      const rel = e.car.curPos.clone().sub(car.curPos), lz = rel.dot(fw), ef = new THREE.Vector3(0, 0, 1).applyQuaternion(e.car.curQuat);
      if (rel.length() < 55 && lz < 0 && ef.dot(fw) > 0.6) { this.offset = 1.7; this.offsetT = 2.5; vt = Math.min(vt, 1.5); if (!this.yieldSaid) { this.yieldSaid = true; this.say(LINES.yieldEm); } }
      else if (rel.length() < 40 && lz > 0 && ef.dot(fw) < -0.6) vt = Math.min(vt, 5); // il arrive en face : on ralentit
    }
    const A = this.scanAhead(car, fw, rt), want = 2.5 + Math.max(0, v) * this.p.headway * (1 - this.anger * 0.3) * (1 + 0.4 * wet);
    if (A.gap < want + 25) vt = Math.min(vt, Math.max(0, A.vAhead + (A.gap - 2.5) / Math.max(0.6, this.p.headway)));
    { const dec = (3.2 + this.p.aggr * 1.3) * (1 - 0.25 * wet), va = Math.max(0, A.vAhead); // freinage « humain » confortable (2,9 à 4,5 m/s²)
      if (A.gap < 80) vt = Math.min(vt, Math.sqrt(va * va + 2 * dec * Math.max(0, A.gap - 2 - va * 0.4))); }
    if (A.gap < 2.2) vt = 0;
    if (A.who && A.who.per && !this.redAhead && A.gap < 22 && v > 3 && (this.jayCd = (this.jayCd || 0) - dt) < 0) { this.jayCd = 15; this.honk(this.p.aggr > 0.4); if (this.p.aggr > 0.3) this.say(LINES.jaywalk); }
    // le joueur grille le rouge devant moi : coup de frein + klaxon
    if (!this.redAhead && A.who === P && A.gap < 18 && P.speed > 6 && Math.abs(P.body.linvel().x * fw.x + P.body.linvel().z * fw.z) < 3 && this.redRunCd < 0) { this.redRunCd = 8; this.honk(true); this.say(LINES.redRun); this.anger += 0.3; }
    if (this.em && A.gap < 14 && A.vAhead < 1.5) { this.offset = -3.4; this.offsetT = Math.max(this.offsetT, 3); }
    if (this.em && A.gap < 2.5 && Math.abs(v) < 0.5) { this.emBlockT = (this.emBlockT || 0) + dt; if (this.emBlockT > 2) { this.emBlockT = 0; this.backT = 1.2; this.backSteer = -1; this.offset = -3.4; this.offsetT = 6; } } else this.emBlockT = 0;
    // feu vert : le premier de la file démarre (avec un temps de réaction, long s'il est au téléphone)
    if (this.redAhead && v < 0.5) this.waitingRed = true;
    if (this.waitingRed && this.nextLight && this.nextLight.st === 'G' && !this.redAhead) {
      this.waitingRed = false; const distracted = this.phoneT > 0 || (this.p.mood === 'distrait' && Math.random() < 0.6) || Math.random() < 0.08;
      this.startDelay = distracted ? 1.8 + Math.random() * 2.8 : 0.3 + Math.random() * 0.6; if (distracted && this.p.mood === 'distrait') this.phoneT = Math.max(this.phoneT, this.startDelay);
    }
    if (this.startDelay > 0) { this.startDelay -= dt; vt = 0; }
    // derrière quelqu'un qui ne démarre pas au vert : klaxon
    const dawdler = A.who && A.who.ai && (A.who.ai.startDelay > 0.6 || A.who.ai.phoneT > 0) && !A.who.ai.redAhead; // celui de devant traîne vraiment (pas la file qui démarre)
    if (this.nextLight && this.nextLight.st === 'G' && this.nextLight.d < 30 && dawdler && A.gap < 6 && Math.abs(A.vAhead) < 0.3 && v < 0.3) {
      this.greenWaitT = (this.greenWaitT || 0) + dt;
      if (this.greenWaitT > 1.3 + this.p.patience * 0.12 && this.honkCd <= 0) { this.honk(this.greenWaitT > 3); this.say(LINES.green); this.anger += 0.05; }
    } else this.greenWaitT = 0;
    // véhicule immobilisé devant (double file, épave, accident) : on patiente puis on contourne prudemment
    const stuckAhead = A.who && A.who.ai && ['double', 'stopped', 'wreck', 'shock'].includes(A.who.ai.mode) && A.gap < 14 && Math.abs(A.vAhead) < 0.3;
    if (stuckAhead && v < 1) { this.parkWaitT = (this.parkWaitT || 0) + dt; if (this.parkWaitT > 3 + this.p.patience * 0.2) { if (this.parkWaitT < 3.5 + this.p.patience * 0.2) this.say(LINES.double); this.tryOvertake(car, fw, rt); } } else this.parkWaitT = 0;
    // un accident récent tout près : on ralentit et on regarde (certains s'arrêtent pour aider)
    this.lookAt = null;
    for (const r of this.sys.recent || []) {
      if (this.sys.t - r.t > 45) continue; const dd = r.pos.distanceTo(car.curPos); if (dd > 35 || r.car === car) continue;
      vt = Math.min(vt, 6); this.lookAt = r.pos;
      if (!r.said?.has(this)) { (r.said ||= new Set()).add(this); if (Math.random() < 0.4) this.say(LINES.rubber); }
      if (!r.helper && dd < 25 && (this.p.mood === 'calme' || this.p.mood === 'prudent') && Math.random() < 0.3 && this.sys.samaritan) {
        r.helper = this; this.mode = 'stopped'; this.modeT = 0; this.fled = true; this.constat = true; this.exited = true; this.offset = 1.7; this.offsetT = 4; this.lastHitter = null;
        setTimeout(() => { if (this.mode === 'stopped') this.sys.samaritan(car, this, r.pos); }, 1500);
      }
    }
    // bloqué derrière quelqu'un d'arrêté sans raison (pas de feu rouge proche)
    const atLight = this.stops.length && this.stops[0].idx - this.idx < 3;
    if (A.gap < 10 && Math.abs(A.vAhead) < 0.5 && v < 0.5 && !atLight) {
      this.blockedT += dt; this.anger += dt * 0.02 * (1 + this.p.aggr);
      if (this.blockedT > this.p.patience * (1 - this.anger * 0.5)) {
        if (this.honkCd <= 0) { this.honk(this.blockedT > this.p.patience * 1.8); this.say(LINES.blocked); }
        if (this.blockedT > this.p.patience * 1.5 && this.p.aggr > 0.5) this.tryOvertake(car, fw, rt);
      }
    } else this.blockedT = Math.max(0, this.blockedT - dt * 2);
    // distrait : épisodes « téléphone » (réaction très lente)
    let react = this.p.react;
    if (this.p.mood === 'distrait') { this.phoneT -= dt; if (this.phoneT < -55 + Math.random() * 20) { this.phoneT = 4; this.say(LINES.phone); } if (this.phoneT > 0) react = 2.6; }
    // temps de réaction humain avant de freiner
    let thr = THREE.MathUtils.clamp((vt - v) * 0.4, 0, 1), brk = THREE.MathUtils.clamp((v - vt) * 0.35, 0, 1);
    const surprise = A.gap < want + 25 && A.vAhead < v - 2 && A.gap > v * 2; // imprévu lointain : un temps de réaction ; trop près, on lève les yeux et on freine
    const panic = A.gap < Math.max(4, v * 0.9) && v > 2; // obstacle tout proche : tout humain pile
    if (panic) { brk = 1; thr = 0; this.braking = true; }
    else if (brk > 0.25 && !this.braking && surprise) { this.reactT += dt; if (this.reactT < react) { brk = 0; thr = 0; } else this.braking = true; }
    else if (brk > 0.25) this.braking = true;
    if (brk < 0.05) { this.braking = false; this.reactT = 0; }
    if (vt < 0.3 && v < 1) { brk = 1; inp.handbrake = true; } else inp.handbrake = false;
    if (this.brakeCheck > 0) { this.brakeCheck -= dt; thr = 0; brk = 1; }
    inp.throttle = thr; inp.brake = brk;
    this.brakeOn = brk > 0.05 || (v < 0.5 && vt < 0.5);
    // clignotant avant de tourner
    this.blink = this.turnZone && this.idx > this.turnZone.from - 8 && this.idx < this.turnZone.to ? this.turnDir : 0;
    this.lights(t);
  }
  // règles d'un conducteur humain avant de s'engager dans un carrefour
  conflict(s) {
    const car = this.car, np = s.node.pos, dir = s.dir, rtd = rightOf(dir), box = HR + 2.5;
    if (!this.em && this.sys.sirens().some(e => e.car.curPos.distanceTo(np) < 30 && e.car.speed > 2)) return true; // laisse passer les secours
    for (const p of this.sys.pedsNear?.(np, 9.5) || []) { // piéton engagé sur un passage de ce carrefour
      if (p.state !== 'cross' && p.state !== 'dodge') continue;
      for (let q = this.idx; q < Math.min(this.pts.length, this.idx + 30); q++) if (this.pts[q].distanceTo(p.pos) < 2.3) return true; // sur ma trajectoire
    }
    if (this.p.aggr > 0.85 && this.anger > 0.75 && Math.random() < 0.002) return false; // il force le passage…
    for (const c of this.sys.cars) {
      if (c === car) continue;
      const rx = c.curPos.x - np.x, rz = c.curPos.z - np.z;
      const cf = new THREE.Vector3(0, 0, 1).applyQuaternion(c.curQuat); cf.y = 0; cf.normalize();
      const along = cf.dot(dir), sp = Math.abs(c.speed);
      // 1. carrefour occupé par quelqu'un qui le traverse en travers (ou une épave)
      const inBox = (x, z) => Math.abs(x) < HR + 1.2 && Math.abs(z) < HR + 1.2, crx = -cf.z, crz = cf.x;
      const corners = [[2.3, 0.9], [2.3, -0.9], [-2.3, 0.9], [-2.3, -0.9]].some(([a, b]) => inBox(rx + cf.x * a + crx * b, rz + cf.z * a + crz * b));
      if ((inBox(rx, rz) || corners) && (Math.abs(along) < 0.75 || sp < 0.5)) return true; // quelqu'un (ou une épave) encombre le carrefour
      if (Math.abs(rx) < box && Math.abs(rz) < box && Math.abs(along) < 0.75 && sp > 0.5) return true;
      const rel = new THREE.Vector3(rx, 0, rz);
      // 2. priorité à droite (carrefour sans feux) : quelqu'un arrive par ma droite
      if (s.kind === 'yield') { const r = rel.dot(rtd), f = rel.dot(dir); if (r > HR - 1 && r < 32 && Math.abs(f) < 5 && cf.dot(rtd) < -0.7 && sp > 1) return true; }
      // 3. je tourne à gauche : je laisse passer ceux d'en face
      if (this.turnDir > 0) { const f = rel.dot(dir), r = rel.dot(rtd); if (f > -2 && f < 40 && r < -0.5 && r > -5 && along < -0.7 && sp > 1.5) return true; }
    }
    return false;
  }
  tryOvertake(car, fw, rt) { // dépassement par la voie d'en face si elle est libre
    for (const c of this.sys.cars) { if (c === car) continue; _v.copy(c.curPos).sub(car.curPos); if (_v.dot(fw) > -5 && _v.dot(fw) < 60 && _v.dot(rt) < -1.5 && _v.dot(rt) > -6) return; }
    this.offset = -3.5; this.offsetT = 4; this.blockedT = 0; this.say('Bon, je double…');
  }
  // un choc : qui m'a percuté, à quelle violence → réaction selon la personnalité
  onHit(mag, other) {
    if (this.em) return; // un véhicule d'urgence ne s'arrête pas pour un accrochage
    if (other) { this.lastHitter = other; const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(this.car.curQuat); this.hitFront = other.curPos.clone().sub(this.car.curPos).dot(fw) > 0; }
    if (this.mode === 'wreck' || this.age < 2) return;
    if (!other && mag < 5) return; // bosse, trottoir, nid-de-poule : rien de grave
    const P = this.sys.player();
    this.stress = Math.min(1, this.stress + mag * 0.1);
    if (mag > 7 || this.car.driver.st.ko > 0) { this.mode = 'shock'; this.modeT = 0; if (!(this.car.driver.st.ko > 0)) this.say(LINES.hitBig, true); return; }
    if (mag < 1.6) return;
    if (other === P) this.anger = Math.min(1, this.anger + 0.35 + this.p.aggr * 0.5);
    this.say(LINES.hitSmall[this.p.mood] || LINES.hitSmall.calme, true); this.honk(this.p.aggr > 0.5);
    if (this.p.aggr > 0.5) this.gesture(3);
    if (this.p.mood === 'pressé' && mag < 3.5) { this.mode = 'drive'; return; }
    if (this.p.mood === 'nerveux' && other === P && this.anger > 0.7) { this.mode = 'chase'; this.modeT = 0; return; }
    this.mode = 'stopped'; this.modeT = 0; this.fled = false; this.constat = false; this.exited = false;
  }
  lights(t, wreck = false) {
    const L = this.car.lamps; if (!L) return;
    const on = (Math.floor(t * 2.6) % 2) === 0;
    for (const b of L.brake) { b.visible = true; b.material.opacity = this.brakeOn || wreck ? 1 : 0.35; }
    const left = this.hazard || this.blink > 0, right = this.hazard || this.blink < 0;
    for (const s of L.blinkL) s.visible = left && on; for (const s of L.blinkR) s.visible = right && on;
    for (const h of L.head) h.visible = this.flashT > 0;
    if (L.bar) { const ph = (t * 3.2) % 1; L.bar[0].visible = this.siren && ph < 0.5; L.bar[1].visible = this.siren && ph >= 0.5; if (this.em?.kind === 'police') L.bar[1].material.color.set(0xff2030); }
  }
}

export class Traffic {
  constructor(o) { Object.assign(this, o); this.brains = []; this.pending = 0; this.t = 0; this.max = 12; this.enabled = false; }
  inTown(p) { return p.x > TOWN.x0 - 60 && p.x < TOWN.x0 + (TOWN.NX - 1) * TOWN.S + 60 && p.z > TOWN.z0 - 60 && p.z < TOWN.z0 + (TOWN.NZ - 1) * TOWN.S + 60; }
  reroute(b) { // replace le PNJ sur la voie la plus proche
    const p = b.car.curPos; let best = null, bd = 1e9;
    for (let i = 0; i < TOWN.NX; i++) for (let j = 0; j < TOWN.NZ; j++) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i2 = i + di, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= TOWN.NX || j2 >= TOWN.NZ) continue;
      const a = nodePos(i, j), c = nodePos(i2, j2), m = a.clone().add(c).multiplyScalar(0.5), dir = c.clone().sub(a).normalize();
      const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(b.car.curQuat);
      const d = m.distanceTo(p) - fw.dot(dir) * 30; if (d < bd) { bd = d; best = [i, j, di, dj]; }
    }
    if (!best) return;
    b.mode = 'drive'; b.modeT = 0; b.hazard = false;
    const a = nodePos(best[0], best[1]), c = nodePos(best[0] + best[2], best[1] + best[3]);
    const frac = THREE.MathUtils.clamp(new THREE.Vector3().subVectors(p, a).dot(c.clone().sub(a).normalize()) / a.distanceTo(c), 0.05, 0.9);
    b.startOn(...best, frac);
  }
  async spawn() {
    const P = this.player(); this.pending++;
    try {
      // une voie à 70–230 m du joueur, sans voiture trop proche
      for (let tries = 0; tries < 20; tries++) {
        const i = Math.floor(Math.random() * TOWN.NX), j = Math.floor(Math.random() * TOWN.NZ), [di, dj] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        const i2 = i + di, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= TOWN.NX || j2 >= TOWN.NZ) continue;
        const a = nodePos(i, j), b = nodePos(i2, j2), dir = b.clone().sub(a).normalize(), frac = 0.25 + Math.random() * 0.5;
        const pos = a.clone().lerp(b, frac).addScaledVector(rightOf(dir), LANE), d = pos.distanceTo(P.curPos);
        if (d < 70 || d > 230) continue;
        if (this.cars.some(c => c.curPos.distanceTo(pos) < 14)) continue;
        if (WORKS.i === i && i2 === i && Math.min(j, j2) === WORKS.j) continue;
        const t = pick(this.REAL_KEYS); await this.ensureModel(t);
        const car = new this.Car(pos.x, pos.z, Math.atan2(dir.x, dir.z), pick(this.COLORS), false, t);
        car.input.handbrake = false; addCarLights(car); car.aiKey = this.keyN = (this.keyN || 0) + 1;
        const br = new Brain(this, car); br.startOn(i, j, di, dj, frac); this.brains.push(br);
        const v = 8; car.body.setLinvel({ x: dir.x * v, y: 0, z: dir.z * v }, true); car.lastV.set(dir.x * v, 0, dir.z * v);
        break;
      }
    } finally { this.pending--; }
  }
  update(dt) {
    const P = this.player(); if (!P || this.disabled) return;
    this.t += dt; this.tick = (this.tick || 0) + 1;
    if (!this.inTown(P.curPos)) { if (this.brains.length) this.clear(); return; }
    // nombre de PNJ visé autour du joueur
    if (this.brains.length + this.pending < this.max && Math.random() < dt * 3) this.spawn();
    this.incidents(dt);
    // un livreur se gare en double file de temps en temps
    this.recent = (this.recent || []).filter(r => this.t - r.t < 60);
    if (!this.brains.some(b => b.mode === 'double') && !this.spawningDel && Math.random() < dt / 20) this.spawnDelivery();
    for (const b of [...this.brains]) {
      if (!this.cars.includes(b.car)) { this.brains.splice(this.brains.indexOf(b), 1); continue; }
      const d = b.car.curPos.distanceTo(P.curPos);
      if (d > 300 && !(b.mode === 'chase') && !b.em && !(b.mode === 'stopped' && b.driverOut)) { b.car.dispose(); this.brains.splice(this.brains.indexOf(b), 1); continue; }
      if ((b.car.aiKey + this.tick) % 2 === 0) b.update(dt * 2, this.t); // chaque conducteur « réfléchit » 30 fois par seconde (moitié des PNJ à chaque pas)
    }
  }
  // le joueur klaxonne : les PNJ devant lui (moins de 35 m) réagissent selon leur caractère
  onPlayerHorn() {
    const P = this.player(), pf = new THREE.Vector3(0, 0, 1).applyQuaternion(P.curQuat);
    for (const b of this.brains) {
      const rel = b.car.curPos.clone().sub(P.curPos), d = rel.length(); if (d > 35 || rel.dot(pf) < d * 0.5 || b.mode !== 'drive') continue;
      b.say(LINES.horned[b.p.mood], true); b.phoneT = 0;
      if (b.p.mood === 'nerveux') { b.anger = Math.min(1, b.anger + 0.35); b.gesture(2.5); if (b.anger > 0.6) { b.brakeCheck = 1.2; } }
      else if (b.p.mood === 'pressé') { b.honkCd = 0; b.honk(true); b.anger += 0.15; }
      else b.speedF *= 1.04;
    }
  }
  async spawnDelivery() {
    this.spawningDel = true;
    try {
      const P = this.player();
      for (let tries = 0; tries < 20; tries++) {
        const i = Math.floor(Math.random() * TOWN.NX), j = Math.floor(Math.random() * TOWN.NZ), [di, dj] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        const i2 = i + di, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= TOWN.NX || j2 >= TOWN.NZ) continue;
        const a = nodePos(i, j), b = nodePos(i2, j2), dir = b.clone().sub(a).normalize(), pos = a.clone().lerp(b, 0.35 + Math.random() * 0.3).addScaledVector(rightOf(dir), LANE + 0.5);
        const d = pos.distanceTo(P.curPos); if (d < 45 || d > 150) continue;
        if (this.cars.some(c => c.curPos.distanceTo(pos) < 14)) continue;
        if (WORKS.i === i && i2 === i && Math.min(j, j2) === WORKS.j) continue;
        await this.ensureModel('lightbody');
        const car = new this.Car(pos.x, pos.z, Math.atan2(dir.x, dir.z), pick([0xf2c21a, 0xf2f2ee, 0x2b4c7e]), false, 'lightbody');
        car.input.handbrake = true; addCarLights(car); car.aiKey = this.keyN = (this.keyN || 0) + 1;
        const br = new Brain(this, car); br.startOn(i, j, di, dj, 0.5); br.p = { ...PERSONAS[0], mood: 'livreur' }; br.name = 'Livreur';
        br.mode = 'double'; br.doubleDur = 35 + Math.random() * 50; br.modeT = 0; br.hazard = true; this.brains.push(br);
        this.delivery?.(car, br);
        break;
      }
    } finally { this.spawningDel = false; }
  }
  sirens() { return this.brains.filter(b => b.siren && this.cars.includes(b.car)); }
  // incidents graves → ambulance ; délit de fuite → police
  incidents(dt) {
    this.emT = (this.emT || 0) - dt;
    const P = this.player(), list = [];
    for (const v of this.victims?.() || []) if (!v.emHandled) { v.emHandled = true; list.push({ pos: v.pos.clone(), ped: v }); }
    for (const b of this.brains) if ((b.mode === 'shock' || (b.mode === 'wreck' && b.car.driver.st.ko > 0)) && !b.emHandled && !b.em) { b.emHandled = true; list.push({ pos: b.car.curPos.clone(), car: b.car }); }
    if ((P.driver.st.ko > 0 || P.damage > 70) && !P.emHandled) { P.emHandled = true; list.push({ pos: P.curPos.clone(), car: P }); }
    if (P.damage < 5) P.emHandled = false;
    for (const inc of list) (this.emQueue ||= []).push({ at: this.t + 10 + Math.random() * 6, kind: 'ambulance', inc });
    if (this.hitRun?.() && !this.policeOut && this.emT <= 0) { this.policeOut = true; this.emT = 120; (this.emQueue ||= []).push({ at: this.t + 6, kind: 'police', inc: { pos: P.curPos.clone() } }); }
    for (const q of [...(this.emQueue || [])]) if (this.t >= q.at && !this.spawningEm) { this.emQueue.splice(this.emQueue.indexOf(q), 1); this.spawnEmergency(q.kind, q.inc); break; }
  }
  async spawnEmergency(kind, inc) {
    this.spawningEm = true;
    try {
      const P = this.player(), target = kind === 'police' ? P.curPos : inc.pos;
      let best = null;
      for (let tries = 0; tries < 40 && !best; tries++) {
        const i = Math.floor(Math.random() * TOWN.NX), j = Math.floor(Math.random() * TOWN.NZ), [di, dj] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
        const i2 = i + di, j2 = j + dj; if (i2 < 0 || j2 < 0 || i2 >= TOWN.NX || j2 >= TOWN.NZ) continue;
        const a = nodePos(i, j), b = nodePos(i2, j2), dir = b.clone().sub(a).normalize(), pos = a.clone().lerp(b, 0.5).addScaledVector(rightOf(dir), LANE);
        const d = pos.distanceTo(target); if (d < 110 || d > 240 || pos.distanceTo(P.curPos) < 70) continue;
        if (nodePos(i2, j2).distanceTo(target) > nodePos(i, j).distanceTo(target)) continue; // voie orientée vers l'incident
        if (this.cars.some(c => c.curPos.distanceTo(pos) < 12)) continue;
        best = { i, j, di, dj, pos, dir };
      }
      if (!best) return;
      const type = kind === 'police' ? 'sigil' : 'lightbody'; await this.ensureModel(type);
      const car = new this.Car(best.pos.x, best.pos.z, Math.atan2(best.dir.x, best.dir.z), kind === 'police' ? 0x1b2f6b : 0xf2f2ee, false, type);
      car.input.handbrake = false; addCarLights(car); car.aiKey = this.keyN = (this.keyN || 0) + 1;
      const br = new Brain(this, car); br.startOn(best.i, best.j, best.di, best.dj, 0.5); this.brains.push(br);
      br.p = { ...PERSONAS.find(p => p.mood === 'prudent'), mood: kind === 'police' ? 'police' : 'secours' }; br.name = kind === 'police' ? 'Police' : 'SAMU';
      br.siren = true; br.em = { kind, target: target.clone(), inc, phase: kind === 'police' ? 'pursuit' : 'go' };
      car.body.setLinvel({ x: best.dir.x * 10, y: 0, z: best.dir.z * 10 }, true); car.lastV.set(best.dir.x * 10, 0, best.dir.z * 10);
    } finally { this.spawningEm = false; }
  }
  clear() { for (const b of this.brains) if (this.cars.includes(b.car)) b.car.dispose(); this.brains = []; }
}
