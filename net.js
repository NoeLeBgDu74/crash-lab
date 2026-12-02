// Multijoueur CRASH LAB (PeerJS, pair à pair en étoile) : l'hôte crée un salon (code 4 lettres),
// jusqu'à 7 invités ; l'hôte relaie les messages et fait rouler les PNJ pour tout le monde.
// Chacun simule SA voiture ; les autres la voient comme une vraie voiture physique (collisions),
// les déformations et casses sont envoyées en événements.
const ID_PREFIX = 'crashlab-v1-';
const ICE = { iceServers: [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:global.stun.twilio.com:3478' },
  { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' },
  { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
] };
const genCode = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join('');

export class Net {
  constructor() { this.peer = null; this.conns = new Map(); this.host = false; this.code = null; this.handlers = {}; this.id = null; this.active = false; }
  get available() { return !!window.Peer; }
  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); }
  emit(ev, d) { (this.handlers[ev] || []).forEach(f => { try { f(d); } catch (e) { console.error(e); } }); }
  hostGame() {
    if (!this.available) return Promise.reject(new Error('module réseau indisponible'));
    this.leave(); this.host = true; this.code = genCode();
    return new Promise((res, rej) => {
      this.peer = new Peer(ID_PREFIX + this.code, { debug: 0, config: ICE });
      this.peer.on('open', id => { this.id = id; this.active = true; res(this.code); });
      this.peer.on('connection', c => {
        if (this.conns.size >= 7) { c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); }); return; }
        this.attach(c);
      });
      this.peer.on('error', e => { if (e.type === 'unavailable-id') { this.peer.destroy(); this.hostGame().then(res, rej); } else { this.emit('error', 'Réseau : ' + (e.type || 'erreur')); rej(e); } });
    });
  }
  joinGame(code) {
    if (!this.available) return Promise.reject(new Error('module réseau indisponible'));
    this.leave(); this.host = false; this.code = code.toUpperCase().trim();
    return new Promise((res, rej) => {
      const to = setTimeout(() => rej(new Error('partie introuvable')), 15000);
      this.peer = new Peer({ debug: 0, config: ICE });
      this.peer.on('open', id => {
        this.id = id;
        const c = this.peer.connect(ID_PREFIX + this.code, { reliable: true, serialization: 'json' });
        this.attach(c, () => { clearTimeout(to); this.active = true; res(); });
      });
      this.peer.on('error', e => { clearTimeout(to); rej(new Error(e.type === 'peer-unavailable' ? 'partie introuvable, vérifie le code' : (e.type || 'erreur'))); });
    });
  }
  attach(c, onOpen) {
    c.on('open', () => { this.conns.set(c.peer, c); this.emit('join', c.peer); onOpen?.(); });
    c.on('data', m => {
      if (!m || !m.t) return;
      if (m.t === 'full') { this.emit('error', 'Partie pleine (8 joueurs)'); return; }
      if (this.host) { m.from = m.from || c.peer; for (const [id, o] of this.conns) if (id !== c.peer && o.open) o.send(m); } // relais
      this.emit('msg', m);
    });
    const gone = () => { if (!this.conns.has(c.peer)) return; this.conns.delete(c.peer); this.emit('leave', c.peer); if (this.host) this.broadcast({ t: 'left', from: c.peer }); if (!this.host) { this.active = false; this.emit('closed'); } };
    c.on('close', gone); c.on('error', gone);
  }
  broadcast(m) { m.from = m.from || this.id; for (const c of this.conns.values()) if (c.open) c.send(m); }
  get count() { return this.conns.size + (this.active ? 1 : 0); }
  leave() { for (const c of this.conns.values()) try { c.close(); } catch (_) {} this.conns.clear(); this.peer?.destroy(); this.peer = null; this.active = false; this.host = false; }
}
