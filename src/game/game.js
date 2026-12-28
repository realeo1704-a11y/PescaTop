// Collega logica, grafica, suoni e vibrazioni.
import * as THREE from 'three';
import { World } from '../world/world.js';
import { waveHeight } from '../world/water.js';
import { shoreDist } from '../world/terrain.js';
import { BUCKET } from '../world/layout.js';
import { DECK_Y, uTime } from '../core/config.js';
import { clamp, damp } from '../core/noise.js';
import { Fishing } from './fishing.js';
import { RodView, LineView } from './rod.js';
import { Hand } from './hands.js';
import { gripRod, gripKnob } from './grips.js';
import { fishModel, FishModel, shadowMesh } from './fishModel.js';
import { Fx } from './fx.js';
import * as save from './save.js';
import { Hud, FishCard, Diary } from '../ui/panels.js';
import { paint, merge, place, cyl } from '../world/geo.js';

const V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const TXT = { // testi per visore / telefono / mouse
  idle: ['Tieni premuto il grilletto destro', 'Tieni premuto «Lancia»', 'Tieni premuto il mouse (o Spazio)'],
  idle2: ['e porta la canna dietro la spalla', 'più a lungo tieni, più lontano va', 'più a lungo tieni, più lontano va'],
  charging: ['Frusta in avanti e lascia!', 'Lascia per lanciare', 'Lascia per lanciare'],
  bite: ['Alza la canna di scatto!', 'Tocca «Ferra!»', 'Clicca!'],
  reel: ['Afferra la manovella con la sinistra e gira', 'Tieni premuto «Recupera»', 'Tieni premuto per recuperare'],
  landed: ['Prendilo con la mano sinistra', 'Guarda che bello!', 'Guarda che bello!'],
  held: ['Lascialo nel secchio, oppure ridallo al lago', 'Secchio o lago?', 'S = secchio, L = lago'],
};

export class Game {
  constructor(renderer) { this.renderer = renderer; this.world = new World(renderer); this.scene = this.world.scene; this.listeners = []; this.time = 0; this.ui = 0; this.haptic = () => {}; this.showHud = true; }

  async load() {
    const W = this.world, S = this.scene; this.logic = new Fishing({ waveHeight, shoreDist, bucket: BUCKET }, (n, d) => this.on(n, d));
    this.rod = new RodView(); this.line = new LineView(); this.fx = new Fx(W.glow, W.water); this.shadow = shadowMesh();
    this.R = new Hand('right'); this.Lh = new Hand('left');
    const hands = await (await fetch('assets/hands/hands.json')).json();
    await Promise.all([this.R.load(hands.right), this.Lh.load(hands.left), document.fonts?.load('600 40px Fredoka').catch(() => {}), document.fonts?.load('700 40px Fredoka').catch(() => {}), document.fonts?.load('500 40px Fredoka').catch(() => {})]);
    this.float = this.buildFloat(); this.hud = new Hud(); this.card = new FishCard(); this.diary = new Diary(); this.bucketFish = []; this.bucket = { n: 0, kg: 0 };
    S.add(this.rod.group, this.line.mesh, this.fx.group, this.shadow, this.R.group, this.Lh.group, this.float, this.hook, this.hud.mesh, this.card.mesh, this.diary.group); this.diary.draw(save.load(), this.bucket);
    this.fishGroup = new THREE.Group(); S.add(this.fishGroup); this.handPos = V(); this.handQuat = new THREE.Quaternion(); this.msg = null; this.offInit = false;
  }

  buildFloat() { // galleggiante e amo
    const pr = [[0, -0.075], [0.004, -0.072], [0.005, -0.04], [0.018, -0.022], [0.0245, 0], [0.0225, 0.014], [0.012, 0.028], [0.0045, 0.033], [0.0035, 0.085], [0, 0.087]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = paint(new THREE.LatheGeometry(pr, 20), '#f7f1e4', (c, x, y) => { if (y > 0.004) c.set('#e0301e'); if (y > 0.034) c.set('#ffb21c'); if (y < -0.03) c.set('#2b2b2b'); });
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: '#a02010', emissiveIntensity: 0.16 })); m.castShadow = true;
    class Hook extends THREE.Curve { getPoint(t, o = V()) { return t < 0.5 ? o.set(0, 0.02 - t * 0.05, 0) : o.set(0.006 - Math.cos((t - 0.5) * 7) * 0.006, -0.005 - Math.sin((t - 0.5) * 7) * 0.007, 0); } }
    class Worm extends THREE.Curve { getPoint(t, o = V()) { return o.set(0.004 + Math.sin(t * 9) * 0.006, -0.008 - t * 0.045, Math.cos(t * 7) * 0.005); } }
    this.hook = new THREE.Mesh(merge([paint(new THREE.TubeGeometry(new Hook(), 18, 0.0009, 5), '#c9ced2'), paint(new THREE.TubeGeometry(new Worm(), 18, 0.0032, 6), '#b8584e'), paint(place(cyl(0.0004, 0.0004, 0.16, 4), 0, 0.10, 0), '#e8e2d0')]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })); return m;
  }

  pan(p) { return p ? clamp((p.x - this.head.x) / (Math.abs(p.z - this.head.z) + 3), -0.8, 0.8) : 0; }
  sound(n, d) { for (const l of this.listeners) l(n, d, this.time); }
  say(title, text, dur = 2.6, tone = '') { this.msg = { title, text, tone, until: this.time + dur }; }
  on(n, d = {}) {
    const p = this.pan(d.pos); this.sound(n, { ...d, pan: p, fish: undefined, pos: undefined });
    switch (n) {
      case 'plop': this.world.water.ripple(d.pos.x, d.pos.z, 1); this.fx.splash(d.pos, 0.16); this.say(`${Math.round(d.dist)} metri!`, 'Ora aspetta… guarda il galleggiante', 3); this.haptic('right', 0.3, 60); break;
      case 'nibble': this.world.water.ripple(d.pos.x, d.pos.z, 0.5); this.haptic('right', 0.35, 45); this.say('Sta assaggiando…', 'Non tirare ancora', 1.6); break;
      case 'bite': this.world.water.ripple(d.pos.x, d.pos.z, 1.1); this.fx.splash(d.pos, 0.22); this.haptic('right', 1, 420); break;
      case 'strike': this.fx.splash(d.pos, 0.5); this.haptic('right', 1, 220); this.say('Preso!', TXT.reel[this.ui], 2.6); break;
      case 'missed': this.say('Ha mangiato l\'esca ed è scappato', 'Quando il galleggiante affonda, ferra subito', 3.2); break;
      case 'early': this.say('Troppo presto!', 'Aspetta che il galleggiante affondi del tutto', 3.2); break;
      case 'weak': this.say('Lancio troppo debole', 'Muovi la canna più in fretta, poi lascia', 2.6); break;
      case 'land': this.say('Sei finito a riva', 'Riprova verso l\'acqua', 2.4); break;
      case 'click': this.haptic('left', 0.18 + d.load * 0.3, 12); break;
      case 'run': if (d.pos) this.haptic('right', 0.7, 260); break;
      case 'ripple': this.world.water.ripple(d.pos.x, d.pos.z, d.amp); break;
      case 'splash': this.fx.splash(d.pos, d.size); break;
      case 'jump': this.haptic('right', 0.8, 160); break;
      case 'snap': this.fx.splash(d.pos, 0.3); this.haptic('right', 1, 120); this.say('Il filo si è spezzato!', 'Quando la barra è rossa smetti di girare', 3.6, 'alert'); break;
      case 'unhook': this.say('Si è slamato', 'Tieni sempre il filo teso', 3.2); break;
      case 'landed': { const f = d.fish; f.rec = save.record(f); f.pts = save.score(f); this.card.draw(f, f.rec, f.pts); this.haptic('right', 0.8, 300); if (f.rec) setTimeoutGame(this, 1.0, () => this.sound('record', {})); this.diary.draw(save.load(), this.bucket); break; }
      case 'grab': this.haptic('left', 0.6, 80); break;
      case 'kept': { const f = d.fish; save.addPoints(f.pts); this.bucket.n++; this.bucket.kg += f.weight; this.addBucketFish(f); this.diary.draw(save.load(), this.bucket); this.say(`+${f.pts} punti`, `${f.species.name} nel secchio`, 2.8); this.fx.splash(V().set(BUCKET.x, 0, BUCKET.z), 0.001); break; }
      case 'released': this.say('Libero!', `${d.fish.species.name} torna nel lago`, 2.8); break;
      default:
    }
  }
  resetBucket() { this.bucketFish.forEach((m) => this.scene.remove(m.group)); this.bucketFish = []; this.bucket = { n: 0, kg: 0 }; this.msg = null; this.timers = []; this.diary.draw(save.load(), this.bucket); }
  addBucketFish(f) {
    const m = new FishModel(f.id), i = this.bucketFish.length % 4, a = i * 2.2 + 0.7; m.setSize(Math.min(f.length, 0.44)); m.group.position.set(BUCKET.x + Math.cos(a) * 0.06, DECK_Y + 0.24, BUCKET.z + Math.sin(a) * 0.06); m.group.rotation.set(-Math.PI / 2 + 0.3, a, 0, 'YXZ');
    if (this.bucketFish.length >= 4) this.scene.remove(this.bucketFish.shift().group); this.bucketFish.push(m); this.scene.add(m.group);
  }

  // rig: posizioni di testa e mani in coordinate mondo (dal visore o dalle mani recitate)
  update(dt, rig) {
    this.time += dt; const t = uTime.value = this.time, G = this.logic; this.head = rig.headPos; this.fwd = rig.headFwd;
    this.timers = (this.timers || []).filter((q) => { if (this.time >= q.t) { q.f(); return false; } return true; });
    G.t = t - dt; G.update(dt, rig); this.world.update(dt, t);
    if (G.payout > 0.15) { this.dragAcc = (this.dragAcc || 0) + G.payout * dt * 22; if (this.dragAcc > 1) { this.dragAcc %= 1; this.sound('drag', {}); this.haptic('right', 0.45, 18); } }

    // canna, galleggiante, lenza
    const mir = rig.mirror || 1; this.rod.update(G.rod, G.crank.angle, mir); const F = G.fish, L = G.lure.pos, tip = G.rod.tip, st = G.state;
    const hang = st !== 'waiting' && st !== 'flying'; this.float.position.copy(L);
    // da lontano il galleggiante cresce, altrimenti sul visore sarebbe grande un pixel
    this.float.scale.setScalar(damp(this.float.scale.x, st === 'waiting' || st === 'fighting' || st === 'flying' ? clamp(L.distanceTo(rig.headPos) / 4.4, 1, st === 'fighting' ? 1.9 : 4.6) : 1, 0.15, dt));
    if (st === 'waiting') { const tilt = clamp(G.tension * 0.12, 0, 0.7); this.float.rotation.set(-tilt + Math.sin(t * 1.9) * 0.07, 0, Math.sin(t * 1.4) * 0.08); if (F?.mode === 'nibble') this.float.rotation.z += Math.sin(t * 21) * G.dip * 3; }
    else { const d = V().copy(tip).sub(L).normalize(); this.float.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(UP, d.lengthSq() ? d : UP), 1 - Math.exp(-dt / 0.05)); }
    this.hook.visible = !this.hidden && hang && st !== 'fighting' && st !== 'landed'; this.hook.position.copy(L); this.hook.position.y -= 0.26;
    const lineEnd = V().copy(L).add(V().set(0, 0.085 * this.float.scale.x, 0).applyQuaternion(this.float.quaternion)); let sag = G.slack; if (st === 'flying') sag = -0.12 * tip.distanceTo(L) * 0.35; if (st === 'idle' || st === 'charging') sag = 0;
    this.line.update(this.rod.spoolPoint(V()), this.rod.guidePts, tip, lineEnd, sag, st === 'fighting' ? G.tension / 40 : 0);

    // pesce
    this.updateFish(dt, t, G, F, rig);
    // mani
    const rodHand = mir > 0 ? this.R : this.Lh, offHand = mir > 0 ? this.Lh : this.R;
    gripRod(rodHand.group, G.rod.pos, G.rod.quat, mir); rodHand.setPose('rod', dt);
    const H = offHand.group, before = H.position.clone(), bq = H.quaternion.clone(); let tau = 0.025;
    if (G.crank.on) { this.rod.fixed.updateMatrixWorld(true); gripKnob(H, this.rod, mir); offHand.setPose('knob', dt); this.since = 0; }
    else { this.since = (this.since || 0) + dt; H.quaternion.copy(rig.offQuat); H.position.copy(rig.offPos).sub(V().set(0, -0.045, -0.088).applyQuaternion(rig.offQuat)); offHand.setPose(st === 'held' ? 'fish' : rig.offGrab ? 'knob' : 'open', dt, 0.1); if (this.since < 0.25) tau = 0.07; }
    if (this.offInit) { const k = 1 - Math.exp(-dt / tau); H.position.lerpVectors(before, H.position, k); H.quaternion.copy(bq.slerp(H.quaternion, k)); } this.offInit = true;

    this.fx.update(dt); this.bucketFish.forEach((m, i) => m.wiggle(t * 5 + i * 2, 0.02 + 0.05 * Math.max(0, Math.sin(t * 0.9 + i * 1.7) - 0.6)));
    this.updatePanels(dt, rig, G, F);
  }

  updateFish(dt, t, G, F, rig) {
    const st = G.state, sh = this.shadow; sh.visible = false;
    if (this.curFish && this.curFish.id !== F?.id) { this.fishGroup.remove(this.curFish.group); this.curFish = null; }
    if (!F) return; if (!this.curFish) { this.curFish = fishModel(F.id); this.fishGroup.add(this.curFish.group); this.settle = 0; }
    const M = this.curFish, g = M.group; this.leap = damp(this.leap || 1, F.air ? 1.35 : 1, 0.1, dt); M.setSize(F.length * this.leap); g.visible = true;
    if (st === 'waiting' || st === 'fighting') {
      const under = !F.air; g.visible = st === 'fighting' && (F.air || F.pos.y > -0.3);
      g.position.copy(F.pos); if (under) g.position.y += waveHeight(F.pos.x, F.pos.z, t); const pitch = F.air ? clamp(F.vy * 0.24, -1.1, 1.1) : 0; g.rotation.set(pitch, F.heading + Math.PI, F.air ? F.spin * 0.8 + Math.sin(F.phase * 0.4) * 0.3 : Math.sin(F.phase * 0.5) * 0.25, 'YXZ'); M.wiggle(F.phase, F.air ? 0.16 : 0.10, F.air ? Math.sin(F.phase * 0.7) * 0.10 : 0);
      if (F.air) this.fx.drip(V().set((this.dk = ((this.dk || 0) + 0.37) % 1) - 0.5, 0, 0).multiplyScalar(F.length * 0.5).add(F.pos));
      // vista quasi radente: da lontano la sagoma va allargata per restare leggibile
      if (under) { sh.visible = true; sh.position.set(F.pos.x, waveHeight(F.pos.x, F.pos.z, t) + 0.02, F.pos.z); sh.rotation.y = F.heading; const s = F.length * 1.05, wide = clamp(Math.hypot(F.pos.x - rig.headPos.x, F.pos.z - rig.headPos.z) / 6, 1, 2.6); sh.scale.set(s * wide, 1, s * (1 + (wide - 1) * 0.35)); sh.u.uPh.value = F.phase; sh.u.uA.value = F.alpha * 0.86; }
    } else if (st === 'landed') { // appeso per la bocca, fianco verso chi pesca
      const up = V().copy(G.rod.tip).sub(F.pos).normalize(), side = V().copy(rig.headPos).sub(F.pos).setY(0).normalize(), Z = up.clone().negate(), Y = V().crossVectors(Z, side).normalize(), X = V().crossVectors(Y, Z);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(t * 0.9) * 0.45)); g.quaternion.slerp(q, 1 - Math.exp(-dt / 0.1)); g.position.copy(F.pos).sub(M.mouth.clone().multiplyScalar(F.length).applyQuaternion(g.quaternion));
      M.wiggle(F.phase, 0.05 + 0.16 * F.wig, Math.sin(F.phase * 0.5) * 0.10 * F.wig); if (G.stateT < 2.2 && Math.sin(t * 47) > G.stateT * 0.9 - 0.9) this.fx.drip(V().copy(F.pos).addScaledVector(up, -F.length * (0.5 + 0.5 * Math.sin(t * 91)))); this.settle = 0;
    } else { // in mano o in caduta
      if (st === 'held') { const H = rig.offQuat, q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().set(0, 0, -1).applyQuaternion(H), V().set(0, -1, 0).applyQuaternion(H), V().set(-1, 0, 0).applyQuaternion(H))); this.settle = Math.min(1, this.settle + dt / 0.5); g.quaternion.slerp(q, 1 - Math.exp(-dt / 0.09));
        const b = F.species.body.depth * F.length * 0.40, want = V().copy(rig.offPos).add(V().set(0, -b - 0.012, 0).applyQuaternion(H)); g.position.lerp(want, this.settle >= 1 ? 1 : 1 - Math.exp(-dt / 0.06)); this.fallQ = g.quaternion.clone(); M.wiggle(t * 5, 0.018 + 0.09 * Math.pow(Math.max(0, Math.sin(t * 1.9)), 8)); }
      else { F.pos.y > 0 && g.position.copy(F.pos).setY(F.pos.y + 0.05); g.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.25, g.rotation.y, 0, 'YXZ')), 1 - Math.exp(-dt / 0.16)); M.wiggle(F.phase, 0.14); }
    }
  }

  setHandsVisible(v) { for (const o of [this.rod.group, this.line.mesh, this.R.group, this.Lh.group, this.float]) o.visible = v; this.hidden = !v; }

  // Stato leggibile dell'interfaccia: lo usano il pannello 3D e la barra del telefono
  status() {
    const G = this.logic, F = G.fish, u = this.ui, m = this.msg && this.time < this.msg.until ? this.msg : null;
    if (G.state === 'waiting' && F?.mode === 'bite') return { title: 'Ferra ora!', text: TXT.bite[u], tone: 'alert' };
    if (G.state === 'fighting') { const T = Math.round(G.tension / 40 * 50) * 2, hot = T > 74, run = F.mode === 'run' && F.sta / F.stamina > 0.12; const title = m?.title === 'Preso!' ? m.title : hot ? 'Molla la manovella!' : run ? 'Sta tirando: lascialo andare' : F.sta <= F.stamina * 0.12 ? 'È stanco, portalo qui!' : 'Recupera adesso!';
      return { title, tone: hot ? 'alert' : '', fight: { t: Math.min(100, T), stamina: Math.round(F.sta / F.stamina * 20) * 5, dist: Math.max(1, Math.round(Math.hypot(F.pos.x - this.head.x, F.pos.z - this.head.z))) } }; }
    if (m) return m;
    if (G.state === 'idle') return { title: TXT.idle[u], text: TXT.idle2[u] }; if (G.state === 'charging') return { title: TXT.charging[u] };
    if (G.state === 'landed') return { text: TXT.landed[u] }; if (G.state === 'held') return { text: TXT.held[u] }; return null;
  }
  updatePanels(dt, rig, G, F) {
    const s = this.status(), on = this.showHud && s && !(G.state === 'held' && G.stateT > 3); if (s) this.hud.draw(s); this.hud.fade(on ? 1 : 0, dt); this.hud.place(rig.headPos, rig.headQuat, dt, G.state === 'landed' || G.state === 'held');
    const show = F && (G.state === 'landed' && G.stateT > 0.7 || G.state === 'held'); this.card.fade(show && this.showCard !== false ? 1 : 0, dt, 0.12);
    if (show) { const f = V().copy(rig.headFwd).setY(0).normalize(), r = V().crossVectors(f, UP), p = V().copy(rig.headPos).addScaledVector(f, 1.02).addScaledVector(r, this.portrait ? 0 : 0.42); p.y += this.portrait ? 0.2 : -0.02; if (this.card.show < 0.05) this.card.mesh.position.copy(p); else this.card.mesh.position.lerp(p, 1 - Math.exp(-dt / 0.3)); this.card.mesh.lookAt(rig.headPos); }
  }
  get state() { return this.logic.state; } get fish() { return this.logic.fish; } get tension() { return this.logic.tension; } get crank() { return this.logic.crank; } get stateT() { return this.logic.stateT; }
}
function setTimeoutGame(g, s, f) { (g.timers ||= []).push({ t: g.time + s, f }); }
