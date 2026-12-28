// Collega logica, grafica, suoni e vibrazioni, e compone l'immagine: mondo, finestra sott'acqua, mani e pannelli.
import * as THREE from 'three';
import { World } from '../world/world.js';
import { Underwater, masked } from '../world/underwater.js';
import { ATM, TIMES } from '../world/atmosphere.js';
import { SPOTS, groundAt, walkable } from '../world/spots.js';
import { waveHeight } from '../world/water.js';
import { uTime, ROD } from '../core/config.js';
import { clamp, damp, lerp } from '../core/noise.js';
import { Fishing } from './fishing.js';
import { RodView, LineView } from './rod.js';
import { Hand, setGhostLight } from './hands.js';
import { gripRod, gripKnob } from './grips.js';
import { FishModel, dropAssets } from './fishModel.js';
import { SPECIES } from './species.js';
import { TECH, BAITS, RODS } from './tackle.js';
import { lure, buildFloat, buildLead, Lure } from './lures.js';
import { Fx } from './fx.js';
import { Walker } from './player.js';
import * as save from './save.js';
import { progress, unlocked, level, rodsAt, rodOk } from './missions.js';
import { Hud, FishCard, Choice } from '../ui/panels.js';
import { Menu } from '../ui/menu.js';
import { ViewWindow } from '../ui/window.js';
import { ENV } from '../ui/glass.js';
import { glowTexture } from '../world/props.js';
import { PALM } from '../input/virtual.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Q = THREE.Quaternion;
const TXT = { // visore con controller / mani nude / telefono / mouse
  idle: ['Tieni premuto il grilletto destro', 'Stringi il pugno destro: è la canna', 'Tieni premuto «Lancia»', 'Tieni premuto il mouse (o Spazio)'], idle2: ['e porta la canna dietro la spalla', 'portala dietro la spalla e frusta in avanti', 'più a lungo tieni, più lontano va', 'più a lungo tieni, più lontano va'], charging: ['Frusta in avanti e lascia!', 'Frusta in avanti!', 'Lascia per lanciare', 'Lascia per lanciare'], bite: ['Alza la canna di scatto!', 'Alza la canna di scatto!', 'Tocca «Ferra!»', 'Clicca!'], reel: ['Afferra la manovella e gira', 'Pizzica la manovella e gira', 'Tieni premuto «Recupera»', 'Tieni premuto per recuperare'], landed: ['Tocca Tieni o Libera, o prendilo in mano', 'Tocca Tieni o Libera, o prendilo in mano', 'Lo tieni o lo liberi?', 'T = tieni, L = libera'],
};
export class Game {
  constructor(renderer) { this.renderer = renderer; this.world = new World(renderer); this.listeners = []; this.time = 0; this.ui = 0; this.haptic = () => {}; this.showHud = true; this.timers = []; this.fade = { k: 1, dir: -1, fn: null }; this.win = new ViewWindow(); this.menuAnchor = null; this.leftHanded = () => false; this.setLeft = () => {}; }

  async load(progressFn = () => {}) {
    const W = this.world, s = save.load(); await Promise.all([W.init(), ...[500, 600, 700].map((w) => document.fonts?.load(`${w} 40px Inter`).catch(() => {}))]); progressFn(0.6); this.above = W.scene; this.under = new Underwater(W.water); const P = this.player = new THREE.Scene(); this.pSun = new THREE.DirectionalLight('#fff', 3); this.pHemi = new THREE.HemisphereLight('#fff', '#777', 1.6); P.add(this.pSun, this.pSun.target, this.pHemi);
    this.env = { waveHeight, h: (x, z) => W.spot.h(x, z), ground: (x, z) => groundAt(W.spot, x, z), flow: { x: 0, z: 0 }, spot: null, time: 'giorno', rain: 0, cooler: W.cooler.group.position }; this.logic = new Fishing(this.env, (n, d) => this.on(n, d)); this.logic.bait = BAITS[s.bait] && unlocked(s.bait) ? s.bait : 'verme'; this.warm = [];
    this.rod = new RodView(); this.setRod(RODS[s.rod] && rodOk(s.rod) ? s.rod : 'classica', true); this.line = new LineView(); this.line2 = new LineView(24); this.fx = new Fx(glowTexture(), W.water); this.gear = new THREE.Group(); this.gear.add(this.rod.group, this.line.mesh); this.walker = new Walker(); this.R = new Hand('right'); this.L = new Hand('left'); const hands = await (await fetch('assets/hands/hands.json')).json(); await Promise.all([this.R.load(hands.right), this.L.load(hands.left)]);
    this.float = buildFloat(); this.lead = buildLead(); this.float2 = buildFloat(); this.lead2 = buildLead(); this.tackleA = new THREE.Group(); this.above.add(this.tackleA, this.fx.group); this.tackleA.add(this.float, this.lead); this.hud = new Hud(); this.card = new FishCard(); this.choice = new Choice(); this.menu = new Menu(this); this.menu.load(); P.add(this.R.group, this.L.group, this.walker.group, this.hud.mesh, this.card.mesh, this.choice.group, this.menu.home.group, this.menu.mesh);
    this.veil = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), new THREE.MeshBasicMaterial({ color: '#000', side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, fog: false })); this.veil.renderOrder = 99; this.veil.frustumCulled = false; P.add(this.veil); this.fishA = {}; this.pool = {}; this.under.live.add(this.line2.mesh, this.float2, this.lead2); this.setLure(); masked(this.under.live); this.goTo(SPOTS[s.spot] ? s.spot : 'lago', s.time, s.rain); progressFn(1);
  }

  /* ---------- luoghi, spostamenti, cielo ---------- */
  goTo(id, time, rain = 0) { const W = this.world; W.load(id, TIMES[time] ? time : SPOTS[id].time, rain); this.afterWorld(true); const s = SPOTS[id], w = s.water; this.env.spot = s; this.env.flow.x = w.flow[0]; this.env.flow.z = id === 'mare' || id === 'laguna' ? 0 : w.flow[1]; this.walker.setSpot(s); this.under.load(s, W.ground); this.under.setLight(W.time); this.stock(s); this.start = s.start; this.land(s.start.x, s.start.z, s.start.yaw, true); }
  afterWorld() { const W = this.world; this.env.time = W.time; this.env.rain = W.rainK; this.player.environment = W.env.texture; this.player.environmentIntensity = 0.75; this.under.scene.environment = W.env.texture; this.under.scene.environmentIntensity = 0.22; this.pSun.color.copy(W.sun.color); this.pHemi.color.copy(W.hemi.color); this.pHemi.groundColor.copy(W.hemi.groundColor); this.pI = [W.sun.intensity, W.hemi.intensity]; this.pSun.position.copy(ATM.uSun.value); setGhostLight(W.time === 'notte' ? 0.6 : 1); this.under.setLight && this.under.spot && this.under.setLight(W.time); }
  land(x, z, yaw, first) { const y = groundAt(this.world.spot, x, z); if (this.rig?.place) this.rig.place(x, y, z, yaw); else this.pending = [x, y, z, yaw]; this.world.moveTo(x, z, yaw ?? this.rig?.out.base.yaw ?? 0, first); this.logic.reset(); this.win.set('off'); this.offInit = false; }
  cut(fn) { if (this.fade.fn) return; this.fade.dir = 1; this.fade.fn = fn; }
  travel(id) { this.closeMenu(); this.cut(() => { this.goTo(id, null, 0); save.set('spot', id); save.set('time', this.world.time); save.set('rain', 0); this.say(SPOTS[id].name, SPOTS[id].desc, 4); this.sound('arrive', {}); }); }
  moveTo(x, z, yaw, name) { this.cut(() => { this.land(x, z, yaw); if (Math.hypot(x - (this.lastRef?.x ?? x), z - (this.lastRef?.z ?? z)) > 25) { this.world.reflect(); this.afterWorld(); this.lastRef = { x, z }; } this.lastRef ||= { x, z }; if (name) this.say(name, '', 2.2); this.sound('step', {}); }); }
  tryWalk(x, z) { if (walkable(this.world.spot, x, z)) this.moveTo(x, z, null); else this.say('Lì non si può stare', '', 1.6); }
  setSky(time, rain) { this.cut(() => { this.world.setTime(time, rain); this.afterWorld(); save.set('time', time); save.set('rain', rain); this.menu.dirty = true; this.sound('sky', {}); }); }
  // I pesci del luogo si preparano uno alla volta mentre si sta fermi, così l'immersione parte senza scatti
  stock(s) {
    const keep = new Set(Object.keys(s.fish)); for (const id in this.fishA) if (!keep.has(id)) { this.above.remove(this.fishA[id].group); this.fishA[id].dispose(); delete this.fishA[id]; } for (const id in this.pool) if (!keep.has(id)) { this.pool[id].forEach((m) => { this.under.live.remove(m.group); m.dispose(); }); delete this.pool[id]; } dropAssets(keep); this.warm = [...keep];
  }
  setRod(id, quiet) { this.rodId = id; this.logic.gear = RODS[id]; this.rod.dress(RODS[id].look); if (!quiet) { save.set('rod', id); this.sound('bail', {}); } }
  setBait(id) { const L = this.logic; if (!unlocked(id)) return; if (L.state === 'fishing') { L.reset(); } L.bait = id; save.set('bait', id); this.setLure(); this.sound('bail', {}); }
  // sott'acqua l'esca è un po' più grande del vero: a due passi dagli occhi si deve riconoscere
  setLure() { const id = this.logic.bait; if (this.lureA) this.tackleA.remove(this.lureA.group); if (this.lureB) this.under.live.remove(this.lureB.group); this.lureA = lure(id); this.lureB = (this.lB ||= {})[id] ||= new Lure(id); this.lureB.group.scale.setScalar(1.7); masked(this.lureB.group); this.tackleA.add(this.lureA.group); this.under.live.add(this.lureB.group); }
  closeMenu() { this.forceMenu = false; this.menuBlock = 0.6; this.onCloseMenu?.(); }

  /* ---------- modelli dei pesci ---------- */
  fishFor(id) { return (this.fishA[id] ||= (() => { const m = new FishModel(id); m.group.visible = false; this.above.add(m.group); return m; })()); }
  fishUnder(f, i) { const L = this.pool[f.id] ||= []; let m = L.find((q) => !q.used); if (!m) { m = new FishModel(f.id, true); masked(m.group); this.under.live.add(m.group); L.push(m); } m.used = true; m.group.visible = true; return m; }

  pan(p) { return p && this.head ? clamp((p.x - this.head.x) / (Math.abs(p.z - this.head.z) + 3), -0.8, 0.8) : 0; }
  sound(n, d) { for (const l of this.listeners) l(n, d, this.time); }
  say(title, text, dur = 2.6, tone = '') { this.msg = { title, text, tone, until: this.time + dur }; }
  later(s, f) { this.timers.push({ t: this.time + s, f }); }
  on(n, d = {}) {
    const p = this.pan(d.pos), T = this.logic.tech, u = this.ui; this.sound(n, { ...d, pan: p, fish: undefined, pos: undefined, wet: this.win.state === 'full' }); const W = this.world.water;
    switch (n) {
      case 'plop': W.ripple(d.pos.x, d.pos.z, 1); this.fx.splash(d.pos, T === 'mosca' ? 0.05 : 0.16); this.haptic('right', 0.3, 60); this.diveDir = V(d.pos.x - this.head.x, 0, d.pos.z - this.head.z).normalize(); this.under.path = [this.head.x, this.head.z, d.pos.x, d.pos.z]; this.under.pl.set(1e9, 0, 0); this.under.scatter(d.pos.x, d.pos.z); this.under.blow(d.pos, 22, 0.2); this.pool && Object.values(this.pool).flat().forEach((m) => { m.used = false; m.group.visible = false; }); this.logic.school.fish.forEach((f) => { f.model = this.fishUnder(f); }); this.say(`${Math.round(d.dist)} metri`, TECH[T].hint, 4.2); break;
      case 'pop': W.ripple(d.pos.x, d.pos.z, 0.9); this.fx.splash(d.pos, d.size); this.under.blow(d.pos, 9, 0.10); this.haptic('right', 0.4, 30); break;
      case 'nibble': W.ripple(d.pos.x, d.pos.z, 0.5); this.haptic('right', 0.35, 45); break;
      case 'bite': W.ripple(d.pos.x, d.pos.z, 1.1); this.fx.splash(d.pos.clone().setY(0), T === 'superficie' ? 0.75 : 0.12); if (T === 'superficie') this.sound('splash', { size: 0.8 }); this.under.blow(d.pos, T === 'superficie' ? 26 : 10); this.haptic('right', 1, 420); break;
      case 'strike': this.fx.splash(d.pos, 0.3); this.haptic('right', 1, 220); this.say('Preso!', TXT.reel[u], 2.4); break;
      case 'missed': this.say('Ha sputato l\'esca', 'Appena abbocca, alza la canna di scatto', 3); break;
      case 'early': this.say('Troppo presto!', 'I pesci si sono spaventati', 2.8); break;
      case 'weak': this.say('Lancio troppo debole', 'Muovi la canna più in fretta', 2.6); break;
      case 'land': this.say('Sei finito a riva', 'Riprova verso l\'acqua', 2.4); break;
      case 'click': this.haptic('left', 0.18 + d.load * 0.3, 12); break;
      case 'run': this.haptic('right', 0.7, 260); break;
      case 'ripple': W.ripple(d.pos.x, d.pos.z, d.amp); break;
      case 'splash': this.fx.splash(d.pos, d.size); if (this.win.visible) this.under.blow(d.pos, Math.round(6 + d.size * 16), d.size * 0.6); break;
      case 'jump': this.haptic('right', 0.8, 160); break;
      case 'snap': this.fx.splash(d.pos, 0.3); this.haptic('right', 1, 120); this.say('Il filo si è spezzato!', 'Quando la barra è rossa smetti di girare', 3.6, 'alert'); break;
      case 'unhook': this.say('Si è slamato', 'Tieni sempre il filo teso', 3.2); break;
      case 'landed': { const f = d.fish; f.rec = save.record(f); f.pts = save.score(f); this.card.draw(f, f.rec, f.pts); this.haptic('right', 0.8, 300); if (f.rec) this.later(1.0, () => this.sound('record', {})); this.settle = 0; break; }
      case 'grab': this.haptic('left', 0.6, 80); break;
      case 'kept': case 'released': { const f = d.fish, keep = n === 'kept'; this.lv0 = level().l; save.settle(f, keep ? 'keep' : 'release', f.pts); this.say(`+${f.pts} punti`, keep ? `${f.species.name} nella cassetta` : `${f.species.name} torna libero`, 2.8); this.finish(f, keep ? 'keep' : 'release'); this.menu.dirty = true; break; }
      default:
    }
  }
  finish(f, fate) { const W = this.world, L = progress({ f, fate, tech: this.logic.tech, spot: W.id, time: W.time, rain: W.rainK }); L.forEach((m, i) => this.later(1.6 + i * 2.6, () => { this.say(`Missione: ${m.title}`, m.bait ? `+${m.pts} punti e nuova esca: ${BAITS[m.bait].name}` : `+${m.pts} punti`, 3.6); this.sound('mission', {}); })); const a = this.lv0 ?? 1, b = level().l; if (b > a) { const R = rodsAt(a, b); this.later(1.6 + L.length * 3.0, () => { this.say(`Livello ${b}: ${level().name}`, R.length ? `Nuova canna: ${RODS[R[R.length - 1]].name}` : 'Continua così!', 4); this.sound('record', {}); }); } }

  /* ---------- fotogramma ---------- */
  update(dt, rig) {
    this.time += dt; this.dt = dt; if (this.warm.length && this.fade.k < 0.02 && this.logic.state !== 'flying') { const id = this.warm.shift(); this.renderer.initTexture(this.fishFor(id).map); } const t = uTime.value = this.time, G = this.logic, W = this.world; if (this.pending && this.rig) { this.rig.place(...this.pending); this.pending = null; } this.head = rig.headPos; this.fwd = rig.headFwd; this.timers = this.timers.filter((q) => { if (this.time >= q.t) { q.f(); return false; } return true; });
    const F0 = this.fade; if (F0.dir) { F0.k = clamp(F0.k + F0.dir * dt / (F0.dir > 0 ? 0.22 : 0.45)); if (F0.dir > 0 && F0.k >= 1) { const f = F0.fn; F0.fn = null; f?.(); F0.dir = -1; } else if (F0.dir < 0 && F0.k <= 0) F0.dir = 0; } this.veil.visible = F0.k > 0.002; this.veil.material.opacity = F0.k * F0.k * (3 - 2 * F0.k); this.veil.position.copy(rig.headPos);
    G.t = t - dt; G.update(dt, rig); W.update(dt, t); const F = G.fish, st = G.state; if (G.payout > 0.15) { this.dragAcc = (this.dragAcc || 0) + G.payout * dt * 22; if (this.dragAcc > 1) { this.dragAcc %= 1; this.sound('drag', {}); this.haptic('right', 0.45, 18); } }
    this.updateWindow(dt, t, G, F, rig); this.updateGear(dt, t, G, F, rig); this.updateFish(dt, t, G, F, rig); this.updateHands(dt, rig, G); this.fx.update(dt); this.updatePanels(dt, t, rig, G, F);
    const go = this.walker.update(dt, t, st === 'idle' && !this.menu.open && !F0.fn ? rig.aim : null, rig.headPos); if (go) this.moveTo(go.x, go.z, go.yaw, go.name); this.walkHint = rig.aim ? (this.walker.ok ? 'ok' : 'no') : null;
  }
  // La finestra sull'acqua
  updateWindow(dt, t, G, F, rig) {
    const w = this.win, st = G.state, fish = st === 'fishing', bite = fish && F?.mode === 'bite', f = rig.headFwd, yaw = Math.atan2(-f.x, -f.z), pitch = Math.asin(clamp(f.y, -1, 1)); if (fish && !bite) { if (G.stateT > 0.45) w.set('full'); } else if (bite || st === 'fighting') w.set('win'); else w.set('off'); w.update(dt, rig.headPos, yaw, pitch, this.winFit || { az: -0.42, el: 0.20, w: 0.27, h: 0.19 }); if (!w.visible) return; const U = this.under, H = rig.headPos, L = G.lure.pos, bed = this.env.h(L.x, L.z), d = this.diveDir || V(0, 0, -1), eye = clamp(L.y + 0.26, Math.min(-0.5, bed + 0.55), -0.48); this.dy = this.dy === undefined || w.show < 0.05 ? L.y - eye : damp(this.dy, L.y - eye, 0.35, dt);
    const A = V(H.x + d.x * 1.2, H.y + this.dy, H.z + d.z * 1.2), len = F ? F.length : 0.4, B = H.clone().addScaledVector(w.dirW, 0.85 + len * 1.75), k = w.k, an = F && (bite || st === 'fighting') ? F.pos : L; this.anchor ||= an.clone(); if (w.show < 0.05) this.anchor.copy(L); this.anchor.lerp(an, 1 - Math.exp(-dt / (k > 0.5 ? 0.10 : 0.05))); U.aim(this.anchor, A.lerp(B, k)); U.update(dt, t, H); this.env.eye = k < 0.5 ? (this.env.eyeV ||= V()).copy(H).sub(U.root.position) : null; U.scatter(this.anchor.x, this.anchor.z);
  }
  // Canna, lenza, esca sopra e sotto il pelo dell'acqua
  updateGear(dt, t, G, F, rig) {
    this.rod.update(G.rod, G.crank.angle, rig.mirror || 1); const L = G.lure.pos, top = G.top, tip = G.rod.tip, st = G.state, T = G.tech, wet = G.inWater, a = this.lureA, b = this.lureB, full = this.win.full; const up = V().copy(tip).sub(L); if (up.lengthSq() < 1e-6) up.copy(UP); up.normalize(); this.tackleA.visible = !this.hidden && !full;
    // sopra: galleggiante visibile da lontano, esca appesa quando è fuori dall'acqua
    const far = L.distanceTo(rig.headPos); this.fs = damp(this.fs || 1, st === 'fishing' || st === 'flying' ? clamp(far / 4.4, 1, 4.4) : 1, 0.15, dt); const fl = T === 'galleggiante' && st !== 'landed' && st !== 'fighting'; this.float.visible = fl; if (fl) { this.float.scale.setScalar(this.fs); if (st === 'fishing') { this.float.position.copy(top); this.float.rotation.set(-clamp(G.tension * 0.1, 0, 0.7) + Math.sin(t * 1.9) * 0.07, 0, Math.sin(t * 1.4) * 0.08); } else { this.float.position.copy(L).addScaledVector(up, 0.27); this.float.quaternion.slerp(new Q().setFromUnitVectors(UP, up), 1 - Math.exp(-dt / 0.05)); } }
    this.lead.visible = T === 'fondo' && !wet && st !== 'landed'; if (this.lead.visible) { this.lead.position.copy(L).addScaledVector(up, 0.13); this.lead.quaternion.setFromUnitVectors(UP, up); } a.group.visible = !wet && st !== 'landed'; if (a.group.visible) { a.group.position.copy(L); const vert = T === 'spinning' || T === 'superficie' || T === 'jigging'; a.group.quaternion.slerp(new Q().setFromUnitVectors(vert ? V(0, 0, -1) : UP, up), 1 - Math.exp(-dt / 0.06)); a.animate(dt, 0.1); }
    let end; if (st === 'fishing' && fl) end = V(0, 0.085 * this.fs, 0).applyQuaternion(this.float.quaternion).add(this.float.position); else if (wet && L.y < -0.02) { const k = clamp((tip.y - 0.0) / (tip.y - L.y), 0, 1); end = tip.clone().lerp(L, k); } else if (st === 'landed') end = top.clone(); else end = L.clone(); if (st === 'fighting' && F?.air) end = this.mouth(F); let sag = G.slack; if (st === 'flying') sag = -0.042 * tip.distanceTo(L); if (st === 'idle' || st === 'charging' || st === 'held') sag = 0; if (full) { end = tip.clone().addScaledVector(up, -0.02); sag = 0; } this.line.update(this.rod.spoolPoint(V()), this.rod.guidePts, tip, end, sag, st === 'fighting' ? G.tension / 40 : 0);
    // sotto
    if (this.win.visible) { const E = this.under, showL = st === 'fishing'; b.group.visible = showL; this.float2.visible = showL && fl; this.lead2.visible = showL && T === 'fondo'; const surf = V(); if (showL) { b.group.position.copy(L); const v = V(tip.x - L.x, 0, tip.z - L.z).normalize(); if (T === 'jigging') { const rise = clamp(G.vy * 1.4, -1, 1), nose = V(v.x * 0.5 + Math.sin(t * 5.1) * (rise < 0 ? 0.6 : 0.1), rise > 0 ? 1 : 0.35, v.z * 0.5 + Math.cos(t * 4.3) * (rise < 0 ? 0.6 : 0.1)).normalize(); b.group.quaternion.slerp(new Q().setFromUnitVectors(V(0, 0, -1), nose), 1 - Math.exp(-dt / 0.12)); } else if (T === 'spinning' || T === 'superficie') { const top = T === 'superficie', nose = V(v.x, top ? 0.10 + G.surge * 0.25 : G.speed > 0.15 ? 0.05 + Math.sin(t * 2) * 0.05 : -0.55, v.z).normalize(), wob = G.bait === 'stick' ? Math.sin(t * 9) * Math.min(0.7, G.surge * 0.9) : top ? Math.sin(t * 13) * Math.min(0.25, G.surge * 0.3) : BAITS[G.bait].tech === 'spinning' && G.bait === 'minnow' ? Math.sin(t * (10 + G.speed * 14)) * Math.min(0.32, G.speed * 0.3) : 0; b.group.quaternion.slerp(new Q().setFromUnitVectors(V(0, 0, -1), nose).multiply(new Q().setFromEuler(new THREE.Euler(0, wob, wob * 1.5))), 1 - Math.exp(-dt / 0.09)); } else b.group.quaternion.slerp(new Q().setFromEuler(new THREE.Euler(Math.sin(t * 1.3) * 0.12, t * 0.12, Math.sin(t * 1.7) * 0.14 + this.logic.dip * 4)), 1 - Math.exp(-dt / 0.2)); if (F?.mode === 'bite') b.group.visible = false; b.animate(dt, G.speed); this.float2.position.copy(top); this.lead2.position.copy(L).add(V(0.12, 0.02, 0.05)); this.lead2.rotation.z = 1.3; }
      const from = F && st === 'fighting' || F?.mode === 'bite' ? this.mouth(F, true) : L.clone(); if (showL && fl) surf.copy(top).add(V(0, -0.07, 0)); else { const k = clamp((-0.01 - from.y) / Math.max(0.05, tip.y - from.y), 0, 1); surf.copy(from).lerp(tip, k); } this.line2.mesh.visible = from.y < -0.03 && !F?.air; this.line2.curve((q, P) => { P.copy(from).lerp(surf, q); if (st === 'fishing') P.y += Math.sin(q * Math.PI) * -0.05 * G.slack; }, [0.8, 0.95, 0.9]); }
  }
  mouth(F, under) { const m = F.model && under ? F.model : this.fishFor(F.id); return m.mouth.clone().multiplyScalar(F.length).applyQuaternion(m.group.quaternion).add(m.group.position); }
  updateFish(dt, t, G, F, rig) {
    const st = G.state; if (this.win.visible) { for (const f of G.school.fish) if (f.model) this.poseFish(f.model, f, t); if (F?.model && st === 'fighting') this.poseFish(F.model, F, t); } for (const id in this.fishA) if (!F || id !== F.id) this.fishA[id].group.visible = false; if (!F) return; const M = this.fishFor(F.id), g = M.group; M.setSize(F.length);
    if (st === 'fishing') { g.visible = false; return; } if (st === 'fighting') { g.visible = F.air || (F.pos.y > -0.32 && F.sta / F.stamina < 0.3 && Math.hypot(F.pos.x - rig.headPos.x, F.pos.z - rig.headPos.z) < 6); this.poseFish(M, F, t); if (F.air) { this.fx.drip(V(((this.dk = ((this.dk || 0) + 0.37) % 1) - 0.5) * F.length, 0, 0).add(F.pos)); } return; } g.visible = true;
    if (st === 'landed') { const up = V().copy(G.rod.tip).sub(F.pos).normalize(), side = V().copy(rig.headPos).sub(F.pos).setY(0).normalize(), Z = up.clone().negate(), Y = V().crossVectors(Z, side).normalize(), X = V().crossVectors(Y, Z), q = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)).multiply(new Q().setFromAxisAngle(V(0, 0, 1), Math.sin(t * 0.9) * 0.45)); g.quaternion.slerp(q, 1 - Math.exp(-dt / 0.1)); g.position.copy(F.pos).sub(M.mouth.clone().multiplyScalar(F.length).applyQuaternion(g.quaternion)); M.wiggle(F.phase, 0.05 + 0.16 * F.wig, Math.sin(F.phase * 0.5) * 0.10 * F.wig, 0.6, F.wig * 0.5); if (G.stateT < 2.2 && Math.sin(t * 47) > G.stateT * 0.9 - 0.9) this.fx.drip(V().copy(F.pos).addScaledVector(up, -F.length * (0.5 + 0.5 * Math.sin(t * 91)))); this.settle = 0; }
    else if (st === 'held') { const H = rig.offQuat, q = new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 0, -1).applyQuaternion(H), V(0, -1, 0).applyQuaternion(H), V(-1, 0, 0).applyQuaternion(H))); this.settle = Math.min(1, (this.settle || 0) + dt / 0.5); g.quaternion.slerp(q, 1 - Math.exp(-dt / 0.09)); const b = F.species.body.depth * F.length * 0.40, want = V().copy(rig.offPos).add(V(0, -b - 0.012, 0).applyQuaternion(H)); g.position.lerp(want, this.settle >= 1 ? 1 : 1 - Math.exp(-dt / 0.06)); M.wiggle(t * 5, 0.018 + 0.09 * Math.pow(Math.max(0, Math.sin(t * 1.9)), 8)); }
    else if (st === 'dropped') { g.position.copy(F.pos); const v = V().copy(F.to).sub(F.from), k = clamp(G.stateT / F.dur); g.quaternion.slerp(new Q().setFromEuler(new THREE.Euler(lerp(0.5, F.fate === 'keep' ? 0 : -1.1, k), Math.atan2(-v.x, -v.z), F.fate === 'keep' ? 1.4 * k : 0, 'YXZ')), 1 - Math.exp(-dt / 0.10)); M.wiggle(F.phase, 0.14); }
  }
  poseFish(M, f, t) { M.setSize(f.length * (f.air || M === this.fishA[f.id] ? 1 : 1 + 0.55 * clamp(1.15 - f.length))); M.group.position.copy(f.pos); const roll = f.air ? f.spin * 0.8 + Math.sin(f.phase * 0.4) * 0.3 : -(f.bend || 0) * 1.6; M.group.rotation.set(f.pitch || 0, f.heading + Math.PI, (f.rl = damp(f.rl ?? roll, roll, 0.09, this.dt)) + (f.species.flat && !f.air ? Math.PI / 2 - 0.12 : 0), 'YXZ'); const live = f.mode === 'hooked' || f.mode === 'flee' || f.mode === 'bite'; const sp = f.sp || 0; f.amp = damp(f.amp ?? 0.05, f.air ? 0.16 : live ? 0.11 : 0.034 + Math.min(0.05, sp * 0.035), 0.16, this.dt); M.wiggle(f.phase, f.amp, f.air ? Math.sin(f.phase * 0.7) * 0.10 : f.bend || 0, f.mode === 'hooked' ? 0.25 : clamp(1.1 - sp * 0.7, 0.2, 1), f.brake || 0); }
  updateHands(dt, rig, G) {
    const m = rig.mirror || 1, hide = this.hidden, rodH = m > 0 ? this.R : this.L, offH = m > 0 ? this.L : this.R, A = rig.R, B = rig.L; const free = (H, h) => { H.group.quaternion.copy(h.quat); H.group.position.copy(h.palm).sub(PALM.clone().applyQuaternion(h.quat)); H.setPose(h.pose, dt, 0.09); };
    if (A.joints) rodH.track(A.joints); else if (rig.rodHeld !== false) { gripRod(rodH.group, G.rod.pos, G.rod.quat, m); rodH.setPose('rod', dt); } else free(rodH, A); rodH.group.visible = !hide && A.seen !== false && (!rig.tracked || !!A.joints);
    if (B.joints) offH.track(B.joints); else { const H = offH.group, p0 = H.position.clone(), q0 = H.quaternion.clone(); let tau = 0.025; if (G.crank.on) { this.rod.fixed.updateMatrixWorld(true); gripKnob(H, this.rod, m); offH.setPose('knob', dt); this.since = 0; } else { this.since = (this.since || 0) + dt; free(offH, B); if (this.since < 0.25) tau = 0.07; } if (this.offInit) { const k = 1 - Math.exp(-dt / tau); H.position.lerpVectors(p0, H.position, k); H.quaternion.copy(q0.slerp(H.quaternion, k)); } } this.offInit = true; rodH.settle(); offH.settle(); offH.group.visible = !hide && B.seen !== false && (!rig.tracked || !!B.joints); this.gear.visible = !hide;
  }

  status() { // testo leggibile: lo usano il pannello 3D e la barra del telefono
    const G = this.logic, F = G.fish, u = this.ui, m = this.msg && this.time < this.msg.until ? this.msg : null, st = G.state; if (st === 'fishing' && F?.mode === 'bite') return { title: 'Ha abboccato!', text: TXT.bite[u], tone: 'alert' };
    if (st === 'fighting') { const T = Math.round(G.tension / 40 * 50) * 2, hot = T > 76, run = F.act === 'run' && F.sta / F.stamina > 0.12; return { title: m?.title === 'Preso!' ? m.title : hot ? 'Molla la manovella!' : run ? 'Sta tirando: lascialo andare' : F.sta <= F.stamina * 0.12 ? 'È stanco, portalo qui!' : 'Recupera adesso!', tone: hot ? 'alert' : '', fight: { t: Math.min(100, T), stamina: Math.round(F.sta / F.stamina * 20) * 5, dist: Math.max(1, Math.round(Math.hypot(F.pos.x - this.head.x, F.pos.z - this.head.z))) } }; }
    if (m) return m; if (this.walkHint === 'ok') return { title: 'Resta fermo per spostarti lì' }; if (this.walkHint === 'no') return { title: 'Lì non si può stare' };
    if (st === 'fishing') { const n = G.near, spin = { spinning: 'Muovi l\'esca: gira la manovella', superficie: 'Un colpetto di canna!', jigging: 'Alza e abbassa la canna' }[G.tech]; if (n && n.interest > 0.75) return { title: 'Ci sta pensando…', text: spin ? 'Continua così' : 'Non muoverti' }; if (n) return { title: 'Un pesce si avvicina', text: G.act < 0.4 ? (spin || 'Ferma l\'esca') : 'Tienilo interessato' }; return G.stateT < 14 || G.act < 0.35 ? { text: G.act < 0.35 && G.stateT > 1.5 ? (spin || 'Lascia ferma l\'esca') : 'Guardati attorno: i pesci sono tutti qui' } : null; }
    if (st === 'idle') return { title: TXT.idle[u], text: TXT.idle2[u] }; if (st === 'charging') return { title: TXT.charging[u] }; if (st === 'held' && u < 2) return { text: 'Lascialo sulla cassetta, oppure in acqua' }; if (st === 'landed' || st === 'held') return { text: TXT.landed[u] }; return null;
  }
  updatePanels(dt, t, rig, G, F) {
    const st = G.state, catchy = st === 'landed' || st === 'held', s = this.status(), wantMenu = (rig.palmMenu || this.forceMenu) && !(this.menuBlock > 0) && !this.fade.fn && (st === 'idle' || st === 'fishing') && F?.mode !== 'bite'; this.menuBlock = rig.palmMenu ? Math.max(0, (this.menuBlock || 0) - dt * 0.6) : 0; const on = this.showHud && s && !wantMenu && !(catchy && G.stateT > 4) && this.fade.k < 0.5; if (s && on) this.hud.draw(s); this.hud.update(dt, on); const wf = this.winFit || { az: -0.42, el: 0.20, w: 0.27, h: 0.19 }, inWin = this.win.state === 'win'; this.hud.place(rig.headPos, rig.headQuat, dt, inWin ? -wf.az : catchy ? 0.36 : 0.08, inWin ? wf.el - wf.h - 0.335 : st === 'fishing' ? 0.10 : catchy ? 0.06 : 0, inWin ? 0.92 : 1);
    const f = V().copy(rig.headFwd).setY(0).normalize(), r = V().crossVectors(f, UP), show = F && catchy && G.stateT > 0.6 | 0; const P = this.portrait; const cp = F && catchy ? V().copy(rig.headPos).addScaledVector(f, 1.02).addScaledVector(r, P ? 0 : 0.42) : null; if (cp) cp.y += P ? 0.24 : 0.02; this.card.update(dt, !!(F && catchy && (G.stateT > 0.6 || st === 'held')), cp, rig.headPos);
    // Tieni / Libera
    const cc = V().copy(rig.headPos).addScaledVector(f, 0.47).addScaledVector(r, -0.34 * (rig.mirror || 1)); cc.y -= 0.17; const tips = rig.offGrab ? [rig.R.tip] : [rig.R.tip, rig.L.tip]; const pick = this.choice.update(dt, F && st === 'landed' && G.stateT > 0.9 && !this.noChoice && this.showHud, cc, r, rig.headPos, tips, rig.ray || rig.pointer); if (pick && G.choose(pick)) { this.sound('tap', {}); }
    // menù: appoggiato sul palmo; su telefono e computer sta davanti allo schermo
    let a = null, flat = null; if (this.menuAnchor) { const v = this.view || { fov: 62, aspect: 1.6 }, D = 0.42, h = 2 * D * Math.tan(v.fov * Math.PI / 360); flat = { pos: V(0, h * (v.aspect < 1 ? 0.03 : 0), -D).applyQuaternion(rig.headQuat).add(rig.headPos), quat: rig.headQuat, w: h * v.aspect, h: h * (v.aspect < 1 ? 0.92 : 1.08) }; } else if (wantMenu) a = this.palm(rig);
    this.menu.update(dt, wantMenu, a, flat); this.menuOpen = this.menu.open; (rig.mirror > 0 ? this.L : this.R).order((this.menu.mesh.visible || this.menu.home.group.visible) && !this.menuAnchor ? 10 : 30);
    // colori del vetro
    { const W = this.world, k = this.win.visible ? (1 - this.win.k) * this.win.show : 0, q = ENV.uAmb.value, h = W.hemi, u = ATM.uUwCol.value, l = ATM.uUw.value.x; ENV.uEnv.value = W.water.rt?.texture || null; const e = h.intensity * 0.10, s = W.sun.intensity * 0.022; q.set(lerp((h.color.r + h.groundColor.r) * e + W.sun.color.r * s, u.r * l * 1.5, k), lerp((h.color.g + h.groundColor.g) * e + W.sun.color.g * s, u.g * l * 1.5, k), lerp((h.color.b + h.groundColor.b) * e + W.sun.color.b * s, u.b * l * 1.5, k), k); }
    this.menu.interact(rig.R.tip.y > -50 ? rig.R.tip : null, rig.ray || rig.pointer, dt);
  }
  // Piano del palmo: normale verso chi guarda, "alto" a metà fra le dita e la verticale perché le scritte restino dritte
  palm(rig) { const q = rig.L.quat, n = V(0, -1, 0).applyQuaternion(q), f = V(0, 0, -1).applyQuaternion(q), up = UP.clone().addScaledVector(n, -n.y); if (up.lengthSq() < 0.05) up.copy(f); else { up.normalize(); const ang = Math.atan2(V().crossVectors(up, f).dot(n), up.dot(f)); up.applyAxisAngle(n, clamp(ang * 0.55, -0.6, 0.6)); } return { pos: rig.L.palm.clone().addScaledVector(n, 0.004), up, n }; }
  setHandsVisible(v) { this.hidden = !v; }

  render(cam) {
    const r = this.renderer, w = this.win, full = w.full, mix = w.visible && !full && (w.k < 0.999 || w.state !== 'win'), g = this.gear; r.autoClear = false; r.clear(true, true, true); const k = w.visible ? (1 - w.k) * w.show : 0; this.pSun.intensity = this.pI[0] * (1 - k * 0.72); this.pHemi.intensity = this.pI[1] * (1 - k * 0.35); if (!full) { if (g.parent !== this.above) this.above.add(g); r.render(this.above, cam); } if (w.visible) { r.render(w.maskScene, cam); r.render(this.under.scene, cam); if (!full) r.render(w.frameScene, cam); } if (full || mix) this.player.add(g); r.render(this.player, cam);
  }
  get state() { return this.logic.state; } get fish() { return this.logic.fish; } get tension() { return this.logic.tension; } get crank() { return this.logic.crank; } get stateT() { return this.logic.stateT; } get inWater() { return this.logic.inWater; } get scene() { return this.above; }
}
