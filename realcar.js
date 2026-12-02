// Préparation des vraies voitures (GLB) pour le crash :
// orientation (avant = +z, gauche = +x), mise à l'échelle, sol à y = 0,
// regroupement des pièces nommées, découpe des portières dans la caisse,
// et sur-maillage (tessellation) des tôles pour une déformation fine.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader();
const cache = {};

// nom de pièce → clé de pièce du jeu
function classify(name) {
  const n = name.toLowerCase();
  if (/wheel(stock|hubcaps)?_?(fl|fr|rl|rr)$/.test(n) || /wheel.*_(fl|fr|rl|rr)/.test(n)) return 'wheel_' + n.slice(-2);
  if (/caliper/.test(n)) return 'caliper_' + n.slice(-2);
  if (/hood/.test(n)) return 'capot';
  if (/trunk/.test(n) && !/glass/.test(n)) return 'coffre';
  if (/bumper_?front/.test(n)) return 'pare-chocsAv';
  if (/bumper_?rear/.test(n)) return 'pare-chocsAr';
  if (/windshield/.test(n)) return 'pare-brise';
  if (/glass_driver/.test(n)) return 'vitreG';
  if (/glass_passa?e?nger/.test(n)) return 'vitreD';
  if (/glass_rear|rear_glass|rear_windows|trunkdoor_glass/.test(n)) return 'lunette';
  if (/headlights?_glass|headlights/.test(n)) return 'phares';
  if (/taillights|brakelights|reverse|blinkers/.test(n)) return 'feux';
  if (/glass/.test(n)) return 'vitres';
  if (/steering/.test(n)) return 'volant';
  if (/interior/.test(n)) return 'interieur';
  if (/bottom|suspension|exhaust/.test(n)) return 'dessous';
  return 'caisse';
}
const GLASSY = new Set(['pare-brise', 'vitreG', 'vitreD', 'lunette', 'vitres', 'phares', 'feux']);
const SHEET = new Set(['caisse', 'capot', 'coffre', 'pare-chocsAv', 'pare-chocsAr']);

function tess(geo, edge) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g = new TessellateModifier(edge, 6).modify(g);
  return mergeVertices(g, 1e-4);
}

// extrait de la caisse les triangles des portières (côtés plats entre les passages de roue, sous la ligne de vitres)
function splitDoors(geo, box) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const P = g.attributes.position, n = P.count / 3, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nr = new THREE.Vector3(), cen = new THREE.Vector3();
  const buckets = { body: [], porteG: [], porteD: [], porteArG: [], porteArD: [] };
  for (let t = 0; t < n; t++) {
    a.fromBufferAttribute(P, t * 3); b.fromBufferAttribute(P, t * 3 + 1); c.fromBufferAttribute(P, t * 3 + 2);
    cen.copy(a).add(b).add(c).divideScalar(3);
    nr.subVectors(c, b).cross(_tmp.subVectors(a, b)).normalize();
    let key = 'body';
    if (Math.abs(nr.x) > 0.45 && cen.y > box.sill && cen.y < box.belt && cen.z < box.zf && cen.z > box.zr) {
      const side = cen.x > 0 ? 'G' : 'D';
      key = cen.z > box.zm ? 'porte' + side : 'porteAr' + side;
    }
    buckets[key].push(t);
  }
  const out = {};
  for (const [k, tris] of Object.entries(buckets)) {
    if (!tris.length) continue;
    const ng = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(g.attributes)) {
      const sz = attr.itemSize, arr = new Float32Array(tris.length * 3 * sz);
      tris.forEach((t, i) => { for (let v = 0; v < 3; v++) for (let s = 0; s < sz; s++) arr[(i * 3 + v) * sz + s] = attr.array[(t * 3 + v) * sz + s]; });
      ng.setAttribute(name, new THREE.BufferAttribute(arr, sz));
    }
    out[k] = mergeVertices(ng, 1e-4);
  }
  return out;
}
const _tmp = new THREE.Vector3();

export async function loadCarModel(url, length) {
  if (cache[url]) return cache[url];
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene; root.updateMatrixWorld(true);
  const items = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    let p = o, name = '';
    while (p) { if (p.name && !/^Object_\d+$|_0$|\.fbx$|^RootNode$|^Sketchfab|^Group/i.test(p.name)) { name = p.name; break; } p = p.parent; }
    items.push({ mesh: o, name: name || o.name, key: classify(name || o.name) });
  });
  // orientation : axe long = z ; l'avant est du côté des phares
  const box = new THREE.Box3(); items.forEach(i => box.expandByObject(i.mesh));
  const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const R = new THREE.Matrix4();
  if (size.x > size.z) R.makeRotationY(Math.PI / 2);
  const headC = new THREE.Vector3(), hb = new THREE.Box3();
  items.filter(i => i.key === 'phares').forEach(i => hb.expandByObject(i.mesh));
  if (!hb.isEmpty()) { hb.getCenter(headC); headC.sub(ctr).applyMatrix4(R); if (headC.z < 0) R.premultiply(new THREE.Matrix4().makeRotationY(Math.PI)); }
  const long = Math.max(size.x, size.z), sc = length / long;
  const F = new THREE.Matrix4().makeScale(sc, sc, sc).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -box.min.y, -ctr.z));
  // géométries en coordonnées voiture (sol = 0)
  const groups = {}; const wheels = {};
  for (const it of items) {
    const g = it.mesh.geometry.clone().applyMatrix4(it.mesh.matrixWorld).applyMatrix4(F);
    const mats = Array.isArray(it.mesh.material) ? it.mesh.material : [it.mesh.material];
    const mat = mats[0];
    if (it.key.startsWith('wheel_') || it.key.startsWith('caliper_')) {
      const c = it.key.slice(-2); (wheels[c] = wheels[c] || { geos: [], calipers: [] })[it.key.startsWith('wheel') ? 'geos' : 'calipers'].push({ g, mat });
      continue;
    }
    const gk = it.key + '|' + mat.uuid;
    (groups[gk] = groups[gk] || { key: it.key, mat, geos: [] }).geos.push(g);
  }
  // roues : centre et rayon réels
  const W = {};
  for (const [c, w] of Object.entries(wheels)) {
    const wb = new THREE.Box3(); w.geos.forEach(x => { x.g.computeBoundingBox(); wb.union(x.g.boundingBox); });
    const wc = wb.getCenter(new THREE.Vector3()), ws = wb.getSize(new THREE.Vector3());
    w.geos.forEach(x => x.g.translate(-wc.x, -wc.y, -wc.z)); w.calipers.forEach(x => x.g.translate(-wc.x, -wc.y, -wc.z));
    W[c] = { pos: wc, r: Math.max(ws.y, ws.z) / 2, width: ws.x, geos: w.geos, calipers: w.calipers };
  }
  const fb = new THREE.Box3(); Object.values(groups).forEach(gr => gr.geos.forEach(g => { g.computeBoundingBox(); fb.union(g.boundingBox); }));
  // voiture entière surélevée (objet parasite au sol dans le fichier) : on la repose, pneus au sol
  const wl = Object.values(W);
  if (wl.length) {
    const lift = Math.min(...wl.map(w => w.pos.y - w.r));
    if (lift > 0.05) {
      for (const w of wl) w.pos.y -= lift;
      for (const [k, gr] of Object.entries(groups)) {
        gr.geos.forEach(g => g.translate(0, -lift, 0));
        gr.geos = gr.geos.filter(g => { g.computeBoundingBox(); return g.boundingBox.max.y > 0.05; }); // l'objet parasite passe sous le sol
        if (!gr.geos.length) delete groups[k];
      }
      fb.makeEmpty(); Object.values(groups).forEach(gr => gr.geos.forEach(g => { g.computeBoundingBox(); fb.union(g.boundingBox); }));
    }
  }
  const dims = fb.getSize(new THREE.Vector3());
  const wf = W.fl || W.fr, wr = W.rl || W.rr, wr0 = (wf?.r || 0.33);
  // zone des portières
  const zf = (wf ? wf.pos.z : dims.z * 0.3) - wr0 * 1.15, zr = (wr ? wr.pos.z : -dims.z * 0.3) + wr0 * 1.15;
  const dbox = { sill: wr0 * 0.75, belt: dims.y * 0.62, zf, zr, zm: zr + (zf - zr) * 0.5 };
  const parts = [];
  for (const gr of Object.values(groups)) {
    let geo;
    const norm = g => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(k)) x.deleteAttribute(k);
      if (!x.attributes.normal) x.computeVertexNormals(); if (!x.attributes.uv) x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); return x; };
    try { geo = gr.geos.length > 1 ? mergeGeometries(gr.geos.map(norm)) : gr.geos[0]; } catch (e) { geo = null; }
    if (!geo) geo = gr.geos[0];
    if (!geo) continue;
    if (SHEET.has(gr.key)) geo = tess(geo, 0.13);
    else if (GLASSY.has(gr.key)) geo = tess(geo, 0.3);
    else { for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); }
    if (gr.key === 'caisse' && /body/i.test(gr.mat.name)) {
      for (const [k, g] of Object.entries(splitDoors(geo, dbox))) parts.push({ key: k === 'body' ? 'caisse' : k, geo: g, mat: gr.mat });
    } else parts.push({ key: gr.key, geo, mat: gr.mat });
  }
  const steer = new THREE.Vector3(0.36, dims.y * 0.55, wf ? wf.pos.z - wr0 * 2.6 : 0.4);
  const sw = parts.find(p => p.key === 'volant'); if (sw) { sw.geo.computeBoundingBox(); sw.geo.boundingBox.getCenter(steer); }
  return (cache[url] = { parts, wheels: W, dims, steer, minY: fb.min.y });
}
