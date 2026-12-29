// Il cuore del gioco: lancio col gesto, sei tecniche ognuna con la sua canna, abboccata, ferrata, combattimento, cattura, scelta finale.
// Nessuna dipendenza dalla grafica: si prova anche da riga di comando (tools/test-logic.mjs).
import * as THREE from 'three';
import { LINE } from '../core/config.js';
import { rand, clamp, damp, lerp } from '../core/noise.js';
import { RodPhysics } from './rod.js';
import { School } from './school.js';
import { BAITS, RODS, KINDS, taste } from './tackle.js';
import { FlyLine } from './fly.js';

const V = () => new THREE.Vector3(), a = V(), b = V(), c = V(), UP = new THREE.Vector3(0, 1, 0), wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x)), SUB = 1 / 120, ACTIVE = { spinning: 1, superficie: 1, jigging: 1 }; // tecniche in cui l'esca va mossa

export class Fishing {
  // env: { waveHeight(x,z,t), h(x,z) quota del fondo, ground(x,z), flow:{x,z}, spot, time, rain, cooler:{x,y,z} }
  constructor(env, emit) {
    this.env = env; this.emit = emit || (() => {}); this.rod = new RodPhysics(); this.school = new School(env); this.t = 0; this.state = 'idle'; this.stateT = 0; this.bait = 'verme'; this.lure = { pos: new THREE.Vector3(0, 2, -1), vel: V() }; this.top = V(); this.topV = 0;
    this.L = LINE.hang; this.pull = V(); this.tension = 0; this.slack = 0; this.overload = 0; this.slackT = 0; this.fish = null; this.crank = { on: false, angle: 0, last: 0 }; this.payout = 0; this.reelRate = 0; this.speed = 0; this.dip = 0; this.prev = null; this.peak = V(); this.peakT = 9; this.forced = null; this.clickAcc = 0; this.tug = 0; this.moved = 9; this.wind = 0; this.fwdPeak = 0; this.gear = RODS.classica; this.pe = 0; this.popT = 9; this.ja = 0; this.surge = 0; this.vy = 0; this.fly = new FlyLine(); this.strip = { on: false, max: 0 }; this.se = 0;
  }
  get tech() { return BAITS[this.bait].tech; }
  get kind() { return KINDS[BAITS[this.bait].tech]; }
  get dry() { return this.tech === 'mosca' && !BAITS[this.bait].sink; } // mosca secca: resta a galla e si guarda da fuori
  get inWater() { return this.state === 'fishing' || this.state === 'fighting'; }
  go(s) { this.state = s; this.stateT = 0; }
  reset() { this.fish = null; this.school.clear(); this.tension = 0; this.pull.set(0, 0, 0); this.lure.pos.copy(this.rod.tip).y -= 0.5; this.lure.vel.set(0, 0, 0); this.L = LINE.hang; this.crank.on = false; this.prev = null; this.rod.prevRigid = null; this.fly.reset(); this.strip.on = false; this.go('idle'); }

  update(dt, rig) {
    this.rod.kind = this.kind; if (!this.prev) this.prev = { pos: rig.pos.clone(), quat: rig.quat.clone(), off: rig.offPos.clone() }; const P0 = this.prev, n = Math.max(1, Math.ceil(dt / SUB - 1e-6)), h = dt / n, p = V(), q = new THREE.Quaternion(), o = V(); this.reelRate = damp(this.reelRate, 0, 0.12, dt); this.payout = damp(this.payout, 0, 0.12, dt);
    for (let i = 1; i <= n; i++) { const k = i / n; p.lerpVectors(P0.pos, rig.pos, k); q.slerpQuaternions(P0.quat, rig.quat, k); o.lerpVectors(P0.off, rig.offPos, k); this.step(h, p, q, o, rig); }
    this.prev = P0; P0.pos.copy(rig.pos); P0.quat.copy(rig.quat); P0.off.copy(rig.offPos);
    if (this.state === 'fishing') this.swim(dt);
  }

  // Manovella: conta solo il giro vero della mano attorno al perno
  reel(dt, pos, quat, off, rig) {
    const C = this.crank, K = this.kind, ctr = a.set(K.c.x * (rig.mirror || 1), K.c.y, K.c.z).applyQuaternion(quat).add(pos), v = b.copy(off).sub(ctr), busy = this.state === 'held' || this.state === 'landed' || this.state === 'dropped' || rig.rodHeld === false;
    const pulled = K.reel === 'mosca' ? this.pullLine(pos, quat, off, rig, busy, v.length(), dt) : 0; if (!C.on && !this.strip.on && rig.offGrab && !busy && v.length() < (K.reel === 'mosca' ? 0.09 : rig.tracked ? 0.15 : 0.17) && !this.grabUsed) { C.on = true; C.last = null; this.emit('crankOn'); } if (!rig.offGrab || busy) { C.on = false; if (!rig.offGrab) this.grabUsed = false; } let turn = 0;
    if (C.on) { const y = v.dot(c.set(0, 1, 0).applyQuaternion(quat)), z = v.dot(c.set(0, 0, 1).applyQuaternion(quat)); if (Math.hypot(y, z) > 0.012) { const ang = Math.atan2(z, y); if (C.last !== null) { const d = wrap(ang - C.last); C.angle += d; turn = Math.abs(d); } else C.angle = ang; C.last = ang; } if (v.length() > (rig.tracked ? 0.30 : 0.42)) C.on = false; }
    turn = Math.min(turn, 26 * dt); const m = turn / (2 * Math.PI) * LINE.perTurn * this.gear.reel * K.turn + pulled; this.reelRate = Math.max(this.reelRate, m / dt); this.clickAcc += turn; if (this.clickAcc > 0.75) { this.clickAcc = 0; this.emit('click', { load: this.tension / LINE.breakN }); } return m;
  }

  // A mosca la coda si recupera a mano: la sinistra la prende davanti all'impugnatura e la tira verso di sé, un pezzo alla volta
  pullLine(pos, quat, off, rig, busy, toKnob, dt) {
    const S = this.strip; c.set(0, -0.035, -0.17).applyQuaternion(quat).add(pos); const d = off.distanceTo(c); if (!rig.offGrab || busy || this.crank.on) { S.on = false; return 0; } if (!S.on) { if (d < 0.24 && toKnob > 0.09 && !this.grabUsed) { S.on = true; S.max = d; this.emit('strip', {}); } return 0; }
    if (d > 0.95) { S.on = false; return 0; } const p = Math.min(Math.max(0, d - S.max), 3.5 * dt); S.max = Math.max(S.max, d); this.se = Math.min(1.3, this.se + p * 2.6); return p * 2.2 * this.gear.reel;
  }

  step(dt, pos, quat, off, rig) {
    this.t += dt; this.stateT += dt; this.rod.step(dt, pos, quat, this.pull); const R = this.rod, tip = R.tip, L = this.lure; this.pull.set(0, 0, 0); const reeled = this.reel(dt, pos, quat, off, rig);
    this.peakT += dt; a.copy(R.tipVel).setY(0); if (a.length() > this.peak.length() || this.peakT > 0.13) { this.peak.copy(a); this.peakT = 0; }
    const flying = this.tech === 'mosca'; this.se = Math.max(0, this.se - dt * 0.55);
    switch (this.state) {
      case 'idle': case 'charging': if (flying && this.state === 'charging') { this.volley(dt, pos, tip, rig); break; } this.L = damp(this.L, LINE.hang, 0.15, dt); this.pendulum(dt, tip, this.L, 0.02); if (rig.rodHeld !== false) this.gesture(dt, rig); break;
      case 'flying': {
        if (flying) { const F = this.fly; if (F.settle(dt, tip)) { L.pos.copy(F.end); this.touch(pos, tip, 0, this.env.h(L.pos.x, L.pos.z)); } else F.point(F.out, tip, L.pos); this.top.copy(L.pos); break; }
        L.vel.y -= 9.81 * dt; L.vel.addScaledVector(L.vel, -0.0135 * L.vel.length() * dt); L.pos.addScaledVector(L.vel, dt); const wy = this.env.waveHeight(L.pos.x, L.pos.z, this.t), g = this.env.h(L.pos.x, L.pos.z);
        if (g > 0.05 && L.pos.y < g || L.pos.y <= wy + 0.02) {
          if (g > -0.25) { this.emit('land'); this.go('idle'); break; } this.touch(pos, tip, wy, g);
        } break; }
      case 'fishing': this.fishing(dt, pos, tip, reeled, rig); break;
      case 'fighting': this.fighting(dt, pos, tip, reeled, rig); break;
      case 'landed': this.landed(dt, pos, tip, off, rig); break;
      case 'held': this.L = damp(this.L, LINE.hang, 0.3, dt); this.pendulum(dt, tip, this.L, 0.02); this.fish.pos.copy(off); if (!rig.offGrab && this.stateT > 0.25) { const K = this.env.cooler; this.choose(Math.hypot(off.x - K.x, off.z - K.z) < 0.55 ? 'keep' : 'release'); } break;
      case 'dropped': this.dropped(dt, tip); break;
    }
  }

  // L'esca tocca l'acqua: da qui comincia la pesca
  touch(pos, tip, wy, g) {
    const L = this.lure, E = this.env; this.L = tip.distanceTo(L.pos) + 0.35; L.vel.set(0, 0, 0); this.top.copy(L.pos); this.topV = -0.7; L.pos.y = wy - 0.02; this.go('fishing'); this.fish = null; this.speed = 0; this.moved = 9; this.nib = 0; this.entry = L.pos.clone();
    this.school.populate(a.set(L.pos.x, Math.max(g + 0.4, -BAITS[this.bait].deep), L.pos.z).clone(), E.spot, E.time, E.rain, this.forced, this.bait); this.pe = 0; this.popT = 9; this.ja = 0; this.surge = 0; this.lift = 0; this.se = 0; this.tipS = tip.y; this.emit('plop', { pos: L.pos.clone(), dist: Math.hypot(L.pos.x - pos.x, L.pos.z - pos.z) });
  }
  // Volteggi: canna avanti, pausa, canna indietro, pausa. Si posa lasciando il grilletto, oppure (a mani nude) fermando la canna in avanti
  volley(dt, pos, tip, rig) {
    const F = this.fly, R = this.rod, L = this.lure, fw = a.copy(rig.headFwd).setY(0).normalize().clone(), back = -R.dir.dot(fw), sp = R.rigidVel.dot(fw) * R.k, max = 9.6 * this.gear.cast * (this.env.spot.cast ? 0.70 : 1), ev = F.step(dt, sp, back, fw, max); if (ev) this.emit('swish', { good: F.good, n: F.n, len: F.len, fwd: ev === 'avanti' });
    F.point(F.out, tip, L.pos); L.vel.set(0, 0, 0); this.top.copy(L.pos); this.L = 0.8; this.slack = 0; this.tension = 0; if (rig.rodHeld === false) { this.go('idle'); F.reset(); this.emit('uncock'); return; }
    const ahead = F.dir > 0 && !F.fresh; if (!rig.auto && !rig.castHeld) F.drop = true; if (rig.auto) F.drop = ahead && sp > -1.6 && (F.waited > 0.34 || R.dir.y < 0.30 && F.u > 0.35);
    if (F.drop && ahead && F.waited < 0.9) { this.lay(pos, tip); return; } if (this.stateT > 1.2 && (F.drop || rig.auto) && F.waited > 1.6) { this.go('idle'); F.reset(); this.emit(F.drop ? 'weak' : 'uncock'); }
  }
  lay(pos, tip) { // cerca acqua dove posare la mosca, accorciando se di fronte c'è la riva
    const F = this.fly, E = this.env; for (let d = 1.7 + F.len + (F.good ? 1.1 : 0); d > 2.8; d -= 0.4) { const x = pos.x + F.fw.x * d, z = pos.z + F.fw.z * d; if (E.h(x, z) < -0.28) { F.lay(b.set(x, 0.0, z)); this.go('flying'); this.emit('cast', { speed: 7, tip: 0, fly: true }); return; } } this.go('idle'); F.reset(); this.emit('land');
  }

  // Lancio: col controller si tiene e si lascia il grilletto; a mani nude basta il gesto
  gesture(dt, rig) {
    const R = this.rod, fw = a.copy(rig.headFwd).setY(0).normalize(), back = -R.dir.dot(fw), sp = R.tipVel.dot(fw) * R.k, start = () => { this.go('charging'); this.emit('bail'); if (this.tech === 'mosca') this.fly.begin(fw, 3.2, 0.8, this.lure.pos); };
    if (!rig.auto) { if (this.state === 'idle' && rig.castHeld && !this.castLock) start(); else if (this.state === 'charging' && !rig.castHeld) this.launch(rig); if (!rig.castHeld) this.castLock = false; return; }
    if (this.state === 'idle') { this.wind = back > 0.10 && R.dir.y > 0.05 ? this.wind + dt : Math.max(0, this.wind - dt * 2); if (this.wind > 0.16 && this.stateT > 0.5) { this.fwdPeak = 0; this.wind = 0; start(); } }
    else { // caricata: la lenza parte quando la frustata in avanti smette di accelerare
      this.fwdPeak = Math.max(this.fwdPeak * (1 - 1.5 * dt), sp); if (this.fwdPeak > 5 && (sp < this.fwdPeak * 0.86 || back < -0.62)) { this.peak.copy(fw).multiplyScalar(this.fwdPeak); this.launch(rig); } else if (this.stateT > 0.7 && back < -0.55 && sp < 2) { this.go('idle'); this.emit('uncock'); } }
  }

  pendulum(dt, tip, len, damping) { const L = this.lure; L.vel.y -= 9.81 * dt; L.vel.multiplyScalar(1 - damping * dt * 30); L.pos.addScaledVector(L.vel, dt); a.copy(L.pos).sub(tip); const d = a.length(); if (d > len) { a.divideScalar(d); L.pos.copy(tip).addScaledVector(a, len); const vr = b.copy(L.vel).sub(this.rod.tipVel).dot(a); if (vr > 0) L.vel.addScaledVector(a, -vr); L.vel.clampLength(0, 30); } this.tension = 0; this.slack = damp(this.slack, 0, 0.1, dt); this.top.copy(L.pos); }

  launch(rig) {
    const v = this.peak, sp = v.length() * (this.rod.k), look = c.copy(rig.headFwd).setY(0).normalize(); if (sp < 2.6) { this.go('idle'); this.emit('weak'); return; } const dir = b.copy(v).normalize(); if (dir.dot(look) < 0) dir.copy(look); dir.lerp(look, 0.45).normalize();
    const speed = (4.5 + 11.5 * (1 - Math.exp(-(sp - 2.6) / 16))) * (this.env.spot.cast || 1) * this.gear.cast * this.kind.cast, el = this.env.spot.cast ? 0.5 : 0.6; this.lure.vel.copy(dir).multiplyScalar(speed * Math.cos(el)).setY(speed * Math.sin(el)); this.go('flying'); this.emit('cast', { speed, tip: sp });
  }

  /* ---------- esca in acqua ---------- */
  fishing(dt, pos, tip, reeled, rig) {
    const L = this.lure, E = this.env, Bt = BAITS[this.bait], T = Bt.tech, wy = E.waveHeight(L.pos.x, L.pos.z, this.t), bed = E.h(L.pos.x, L.pos.z), F = this.fish, bite = F?.mode === 'bite', ox = L.pos.x, oz = L.pos.z; this.L = Math.max(0.8, this.L - reeled);
    const dr = { galleggiante: 0.45, spinning: 0.12, superficie: 0.4, jigging: 0, fondo: 0, mosca: 0.8 }[T], act = ACTIVE[T], y0 = L.pos.y; if (!bite && bed < -0.5) { L.pos.x += E.flow.x * dr * dt; L.pos.z += E.flow.z * dr * dt; if (!act) this.L = Math.max(this.L, Math.min(tip.distanceTo(L.pos), this.L + 0.5 * dt)); }
    a.copy(L.pos).sub(tip); const d = a.length(), over = d - this.L; let mv = 0; if (over > 0 && !bite) { a.setY(0); const hz = a.length(); a.divideScalar(hz || 1); mv = Math.min(over * 1.05, 9 * dt, hz); L.pos.x -= a.x * mv; L.pos.z -= a.z * mv; if (mv > 0 && T !== 'fondo') { this.wake = (this.wake || 0) + mv; if (this.wake > 0.9 && L.pos.y > -0.5) { this.wake = 0; this.emit('ripple', { pos: L.pos.clone(), amp: 0.3 }); } } }
    // colpetti di canna: a galla fanno schizzare l'esca, che scatta in avanti e poi si ferma
    const rv = c.copy(this.rod.rigidVel).multiplyScalar(this.rod.k).clone(), back = -rv.dot(a.copy(L.pos).sub(tip).setY(0).normalize()); this.popT += dt; this.pe = Math.max(0, this.pe - dt * 0.42);
    if (T === 'superficie' && !bite && this.stateT > 0.7 && this.popT > 0.32 && (back > 0.75 || rv.y > 0.9)) { this.popT = 0; this.pe = Math.min(1.25, this.pe + 0.55); this.surge = 1.5; this.emit('pop', { pos: L.pos.clone(), size: 0.12 + Math.min(0.14, Math.max(back, rv.y) * 0.03) }); }
    if (this.surge > 0.02 && !bite) { a.copy(tip).sub(L.pos).setY(0).normalize(); const s = this.surge * dt; L.pos.x += a.x * s; L.pos.z += a.z * s; this.L = Math.max(0.8, this.L - s * 0.8); mv += s; } this.surge = damp(this.surge, 0, 0.14, dt);
    this.speed = damp(this.speed, mv / dt, 0.16, dt); this.moved = this.speed > 0.2 ? 0 : this.moved + dt;
    // quota dell'esca secondo la tecnica
    let y = L.pos.y; if (T === 'galleggiante') y = Math.max(y - 0.7 * dt, Math.max(bed + 0.2, wy - Bt.deep)); else if (T === 'fondo') { y = y - Bt.sink * dt + (this.speed > 0.6 ? this.speed * 0.6 * dt : 0); } else if (T === 'superficie') y = wy - 0.006; else if (T === 'jigging') { // il jig segue la punta della canna: sale di scatto, scende sfarfallando
      this.tipS = damp(this.tipS, tip.y, 1.1, dt); this.lift = Math.max(0, this.lift + reeled * 0.8 - 0.35 * dt); const want = bed + 0.10 + this.lift + Math.max(0, (tip.y - this.tipS) * 1.7 * this.rod.k + 0.25); y = want > y ? Math.min(want, y + 2.6 * dt) : Math.max(want, y - Bt.sink * dt); y = Math.min(y, wy - 0.4);
    } else if (T === 'mosca') { y = Bt.sink ? damp(y, wy - Bt.deep * (1 - 0.45 * clamp(this.speed)), 1.2, dt) : wy - 0.004; } else { const k = clamp(this.speed / ((Bt.vel[0] + Bt.vel[1]) / 2)); y += (-Bt.sink * (1 - k) + clamp((-Bt.run - y) * 0.9, -0.4, 0.5) * k) * dt; } L.pos.y = clamp(y, bed + 0.03, wy - 0.004); this.vy = damp(this.vy, (L.pos.y - y0) / dt, 0.05, dt); this.ja = damp(this.ja, Math.abs(this.vy) > 0.2 ? 1 : 0, 0.7, dt); if (bite) L.pos.y = Math.max(bed + 0.05, L.pos.y - 0.25 * dt);
    this.slack = damp(this.slack, clamp((this.L - d) * 0.5 + 0.05 * Math.min(1, d / 10), 0, 1.6), 0.35, dt);
    // il galleggiante segue l'esca restando a galla; affonda all'abboccata
    let tgt = wy - 0.012; if (bite) tgt = wy - 0.42; else tgt -= this.dip; this.dip = damp(this.dip, 0, 0.13, dt); this.top.x = L.pos.x; this.top.z = L.pos.z; this.topV += ((tgt - this.top.y) * 90 - this.topV * 9) * dt; this.top.y += this.topV * dt;
    // la canna "sente" l'esca: vibrazione dell'artificiale, piccoli colpi dei pesci
    let N = clamp(over * 5, 0, 4); if (T === 'jigging') N += 1.4 + Math.max(0, this.vy) * 2.2; if (T === 'spinning' && this.speed > 0.15) N += 1.2 + Math.sin(this.t * 60) * 0.5 * Math.min(1, this.speed); if (T === 'fondo' && !bite) N += 1.6; if (bite) N += 5 + 5 * Math.max(0, Math.sin(F.t * 17)); N += this.tug * 6; this.tug = damp(this.tug, 0, 0.08, dt); this.tension = damp(this.tension, N, 0.05, dt); this.pull.copy(L.pos).sub(tip).normalize().multiplyScalar(N);
    if (Math.hypot(L.pos.x - pos.x, L.pos.z - pos.z) < 2.3 && this.stateT > 0.6 && !bite || bed > -0.12) { this.fish = null; this.school.clear(); this.go('idle'); this.L = Math.min(this.L, d); this.emit('lineIn'); return; }
    // a mosca, senza pesci in bocca, la canna indietro solleva la coda dall'acqua: si riparte coi volteggi
    if (T === 'mosca' && !bite && this.stateT > 0.8) { const fw = a.copy(rig.headFwd).setY(0).normalize(); if ((rig.auto || rig.castHeld) && back > 2.6 && -this.rod.dir.dot(fw) > -0.15) { this.fish = null; this.school.clear(); this.emit('lift', { pos: L.pos.clone().setY(0) }); this.fly.begin(fw, clamp(d * 0.85, 3.2, 8), d, L.pos); this.go('charging'); return; } if (rv.y > 1.0 && back < 1.6 && !this.mended) { this.mended = true; this.L += 0.7; this.emit('mend', { pos: L.pos.clone() }); } else if (rv.y < 0.3) this.mended = false; }
    // ferrata: colpo di canna verso l'alto o all'indietro
    if (rv.y > 1.7 || back > 2.2) { if (bite) this.hook(tip); else if (!act && T !== 'mosca' && !this.jerk) { this.jerk = 1; const near = this.school.fish.some((f) => f.mode === 'follow' && f.pos.distanceTo(L.pos) < 1.2); if (near) { this.school.scare(L.pos, 3); this.emit('early'); } } } else if (rv.y < 0.5) this.jerk = 0;
  }
  // Quanto è attraente l'esca in questo momento (0..1), secondo la tecnica
  action() {
    const Bt = BAITS[this.bait], v = this.speed, fresh = clamp(this.stateT / 1.3); let k; if (Bt.tech === 'spinning') { const [lo, hi] = Bt.vel; k = v < lo ? v / lo : v > hi ? clamp(1 - (v - hi) / 1.2) : 1; if (v < lo && this.moved > 0 && this.moved < 1.6) k = Math.max(k, 0.85); } else if (Bt.tech === 'superficie') k = Math.max(this.pe > 0.18 ? 1 : 0.12, v > 0.25 && v < 1.6 ? 0.5 : 0); else if (Bt.tech === 'jigging') k = clamp(this.ja * 1.7, 0.12, 1); else if (Bt.tech === 'fondo') k = v < 0.12 && this.lure.pos.y < this.env.h(this.lure.pos.x, this.lure.pos.z) + 0.25 ? 1 : 0.1; else if (Bt.strip) k = clamp(0.22 + this.se * 1.1); else k = v < 0.15 ? 1 : clamp(1 - (v - 0.15) / 0.5); if (Bt.tech === 'galleggiante' && this.moved > 0.2 && this.moved < 2) k *= 1.12; return k * fresh;
  }
  swim(dt) { // comportamento dei pesci, una volta per fotogramma. bait.run: quanto corre davvero l'esca, corrente compresa
    const L = this.lure, id = this.bait, F = this.fish, bait = this.bt ||= { pos: V(), run: 0 }; { const m = Math.hypot(L.pos.x - bait.pos.x, L.pos.z - bait.pos.z) / Math.max(dt, 1e-3); bait.run = m < 6 ? damp(bait.run, m, 0.2, dt) : 0; } bait.pos.copy(L.pos); bait.action = this.act = this.action(); bait.speed = this.speed; bait.live = !F; bait.like = (f) => taste(f.species, id); const hit = this.school.update(dt, bait); this.near = this.school.closest;
    if (F) { if (F.t > 1.75) { F.mode = 'flee'; F.t0 = F.t; F.interest = 0; F.star = false; this.fish = null; this.school.scare(L.pos, 1.8); this.emit('missed'); } return; }
    const n = this.near, T = this.tech; if (n && n.interest > 0.62 && n.pos.distanceTo(L.pos) < 0.45 + n.length * 0.6 && !ACTIVE[T]) { this.nib -= dt; if (this.nib <= 0) { this.nib = rand(0.7, 1.3); this.dip = 0.07; this.tug = 1; this.emit('nibble', { pos: this.top.clone() }); } }
    if (hit) { this.fish = hit; hit.t = 0; this.emit('bite', { pos: L.pos.clone(), fish: hit }); }
  }

  /* ---------- combattimento ---------- */
  hook(tip) {
    const F = this.fish; F.mode = 'hooked'; F.act = 'run'; F.sta = F.stamina; F.t = 0; F.runT = rand(1.8, 2.8); F.side = rand() < 0.5 ? -1 : 1; F.pos.copy(this.lure.pos); F.vy = 0; F.air = false; F.jumpIn = rand(2.2, 4.5); this.L = tip.distanceTo(F.pos) - 0.8; this.overload = 0; this.slackT = 0; this.school.scare(F.pos, 7); this.go('fighting'); this.emit('strike', { pos: a.copy(F.pos).setY(0).clone(), fish: F });
  }
  fighting(dt, pos, tip, reeled, rig) {
    const F = this.fish, E = this.env, Pw = this.gear.power, Bk = LINE.breakN * Pw, sf = clamp(F.sta / F.stamina); F.t += dt; this.L = Math.max(1.2, this.L - reeled); a.copy(F.pos).sub(tip); const d = a.length(), ext = d - this.L; let T = clamp(ext * LINE.stiffness, 0, Bk * 1.35); const dragT = Bk * LINE.drag;
    if (T > dragT) { const out = (T - dragT) / LINE.stiffness * Math.min(1, (this.reelRate > 0.25 ? 2.2 : 9) * dt); this.L += out; this.payout = Math.max(this.payout, out / dt); }
    this.tension = damp(this.tension, T / Pw, 0.05, dt); a.normalize(); this.pull.copy(a).multiplyScalar(Math.min(T / Pw, 34)); this.slack = damp(this.slack, clamp(-ext * 0.5, 0, 1.2), 0.2, dt); this.overload = clamp(this.overload + (T > Bk * 0.97 ? dt : -dt * 1.2), 0, 1); if (this.overload > 0.62) { this.lose('snap'); return; } this.slackT = T < 1.2 && !F.air ? this.slackT + dt : 0; if (this.slackT > 3.2 && sf > 0.15) { this.lose('unhook'); return; }
    F.sta = clamp(F.sta - dt * (T > 2 ? 1.4 + T * 0.22 : -1.0), 0, F.stamina);
    if (F.t > F.runT) { F.t = 0; if (F.act === 'run') { F.act = 'rest'; F.runT = rand(1.6, 3.0) * (1.4 - sf * 0.5); } else { F.act = 'run'; F.runT = rand(1.2, 2.9) * (0.5 + sf * 0.7); F.side = rand() < 0.62 ? -F.side : F.side; if (sf > 0.2) this.emit('run', { pos: F.pos.clone() }); } }
    const run = F.act === 'run', hx = F.pos.x - pos.x, hz = F.pos.z - pos.z, hd = Math.hypot(hx, hz) || 0.01; b.set(hx / hd, 0, hz / hd); const lat = F.side * (run ? 0.85 : 0.5) * (0.6 + 0.4 * Math.sin(this.t * 1.3)); c.set(b.x + b.z * lat, 0, b.z - b.x * lat).normalize();
    const bed = E.h(F.pos.x, F.pos.z); if (bed > -1.1) { const e = 0.7, gx = E.h(F.pos.x + e, F.pos.z) - E.h(F.pos.x - e, F.pos.z), gz = E.h(F.pos.x, F.pos.z + e) - E.h(F.pos.x, F.pos.z - e), k = (1.1 + bed) * 1.6 / (Math.hypot(gx, gz) + 0.05); c.x -= gx * k; c.z -= gz * k; c.normalize(); }
    const force = F.pull * (run ? 1 : 0.2) * (0.22 + 0.78 * sf), drag = F.pull / F.species.speed * (sf < 0.05 ? 0.8 : 1);
    if (!F.air) {
      b.copy(c).multiplyScalar(force).addScaledVector(a.setY(0), -T * 0.92).divideScalar(drag); F.vel.x = damp(F.vel.x, b.x, 0.22, dt); F.vel.z = damp(F.vel.z, b.z, 0.22, dt);
      const dp = Math.max(bed + 0.25 + F.length * 0.15, -(run ? 1.5 + (1 - F.species.lay) * 2.4 : 0.7) * (0.25 + 0.75 * sf) * clamp(hd / 9, 0.15, 1)) , yT = Math.min(-0.07 - F.length * 0.08, dp); const oy = F.pos.y; F.pos.y = damp(F.pos.y, yT, 0.7, dt); F.pitch = damp(F.pitch, clamp((F.pos.y - oy) / dt * 0.6, -0.7, 0.7), 0.15, dt);
      F.jumpIn -= dt; if (F.jumpIn < 0 && (run || F.forceJump)) { F.jumpIn = rand(3.5, 7); if ((rand() < F.species.jump || F.forceJump) && hd > 4 && sf > 0.12) { F.air = true; F.forceJump = false; F.vy = rand(4.1, 4.9); F.pos.y = 0; F.spin = rand(-1, 1); F.heading = Math.atan2(hz * F.side, -hx * F.side) + rand(-0.35, 0.35); this.emit('splash', { pos: F.pos.clone(), size: 0.6 + F.length * 0.5 }); this.emit('jump', { fish: F }); } }
      F.thrash = (F.thrash || 0) - dt; if (F.pos.y > -0.24 && F.thrash < 0 && (run || hd < 5)) { F.thrash = rand(0.3, 0.75); this.emit('splash', { pos: F.pos.clone(), size: 0.16 + F.length * 0.32 }); }
    } else { F.vy -= 9.81 * dt; F.pos.y += F.vy * dt; F.vel.multiplyScalar(1 - 0.5 * dt); F.pitch = clamp(F.vy * 0.24, -1.1, 1.1); if (F.pos.y < 0 && F.vy < 0) { F.air = false; F.pos.y = -0.05; this.emit('splash', { pos: F.pos.clone(), size: 0.9 + F.length * 0.6 }); } }
    F.pos.x += F.vel.x * dt; F.pos.z += F.vel.z * dt; const vs = Math.hypot(F.vel.x, F.vel.z); F.beat = 5 + (run ? 13 : 5) * (0.4 + 0.6 * sf); F.phase += dt * F.beat;
    const face = sf > 0.25 && (run || F.air) ? Math.atan2(c.x, c.z) : Math.atan2(-hx, -hz), dh = wrap(face - F.heading); F.heading += dh * Math.min(1, dt * (F.air ? 0.2 : 4)); F.bend = damp(F.bend || 0, clamp(-dh * 0.12, -0.16, 0.16), 0.15, dt);
    this.lure.pos.copy(F.pos); this.lure.vel.set(0, 0, 0); this.top.copy(F.pos); F.wakeT = (F.wakeT || 0) + dt * vs; if (F.wakeT > 0.9 && !F.air && F.pos.y > -0.9) { F.wakeT = 0; this.emit('ripple', { pos: F.pos.clone(), amp: 0.5 + F.length * 0.5 }); }
    if ((hd < 3.4 || bed > -0.35 && hd < 5.5) && !F.air) { if (sf < 0.28) { this.go('landed'); this.grabUsed = true; F.mode = 'landed'; F.vel.set(0, 1.2, 0); this.Lh = Math.max(tip.distanceTo(F.pos), 0.5); F.wig = 1; this.school.clear(); this.emit('splash', { pos: F.pos.clone(), size: 0.8 + F.length * 0.4 }); this.emit('landed', { fish: F }); } else if (F.act !== 'run') { F.act = 'run'; F.t = 0; F.runT = 2.2; this.emit('run', { pos: F.pos.clone() }); } }
  }
  lose(why) { this.emit(why, { pos: this.fish.pos.clone(), fish: this.fish }); this.reset(); }

  /* ---------- cattura e scelta ---------- */
  landed(dt, pos, tip, off, rig) {
    const F = this.fish, head = rig.headPos, want = clamp(tip.y - (head.y - 0.16), 0.5, 3.3); this.Lh = this.Lh > want ? Math.max(want, this.Lh - 3.4 * dt) : damp(this.Lh, want, 0.3, dt); this.L = this.Lh; F.vel.y -= 9.81 * dt; F.vel.multiplyScalar(1 - 1.5 * dt);
    const reach = clamp(0.60 + F.length * 0.28, 0.62, 1.15); a.copy(rig.headFwd).setY(0).normalize(); b.crossVectors(a, UP).multiplyScalar(-0.10); a.multiplyScalar(reach).add(head).add(b).sub(F.pos).setY(0); const k = clamp(this.stateT * 1.5); F.vel.addScaledVector(a.clampLength(0, 1.6), 11 * k * dt); F.vel.x *= 1 - 3.2 * k * dt; F.vel.z *= 1 - 3.2 * k * dt; F.pos.addScaledVector(F.vel, dt);
    { const mx = F.pos.x - head.x, mz = F.pos.z - head.z, near = reach - 0.14, m = Math.hypot(mx, mz) || 1; if (m < near) { F.pos.x = head.x + mx / m * near; F.pos.z = head.z + mz / m * near; } } // mai addosso alla faccia
    a.copy(F.pos).sub(tip); const d = a.length(); a.divideScalar(d); if (d > this.Lh) { F.pos.copy(tip).addScaledVector(a, this.Lh); const vr = F.vel.dot(a); if (vr > 0) F.vel.addScaledVector(a, -vr); } const w = Math.min(17, F.weight * 9.81); this.pull.copy(a).multiplyScalar(w); this.tension = damp(this.tension, w * 0.7, 0.15, dt); this.slack = damp(this.slack, 0, 0.1, dt);
    F.wig = damp(F.wig, 0.25, 1.4, dt); F.beat = 6 + F.wig * 16; F.phase += dt * F.beat; this.lure.pos.copy(F.pos); this.top.copy(F.pos).addScaledVector(a, -Math.min(0.32, this.Lh * 0.4)); this.lure.vel.set(0, 0, 0); b.copy(F.pos).y -= F.length * 0.45; const near = Math.min(off.distanceTo(F.pos), off.distanceTo(b));
    if (rig.offGrab && !this.grabUsed && this.stateT > 0.5 && near < 0.24 + F.length * 0.3) { this.go('held'); this.grabUsed = true; F.wig = 0.5; this.tension = 0; this.emit('grab', { fish: F }); }
  }
  // Tenere o liberare: dal pulsante, dalla mano o lasciando la presa
  choose(what) {
    if (this.state !== 'landed' && this.state !== 'held') return false; const F = this.fish, E = this.env; F.fate = what; F.from = F.pos.clone(); if (what === 'keep') F.to = new THREE.Vector3(E.cooler.x, E.cooler.y + 0.22, E.cooler.z); else { let best = null; for (let r = 1.2; r < 7 && !best; r += 0.4) for (let i = 0; i < 16; i++) { const q = i / 16 * 6.283, x = F.pos.x + Math.sin(q) * r, z = F.pos.z - Math.cos(q) * r; if (E.h(x, z) < -0.4 && E.ground(x, z) < 0) { best = new THREE.Vector3(x, -0.05, z); break; } } F.to = best || new THREE.Vector3(F.pos.x, -0.1, F.pos.z - 3); } F.dur = 0.55 + F.from.distanceTo(F.to) * 0.12; this.pull.set(0, 0, 0); this.lure.pos.copy(this.rod.tip).y -= 0.4; this.lure.vel.set(0, 0, 0); this.go('dropped'); return true;
  }
  dropped(dt, tip) {
    const F = this.fish; this.L = damp(this.L, LINE.hang, 0.2, dt); this.pendulum(dt, tip, this.L, 0.02); const k = clamp(this.stateT / F.dur); F.phase += dt * 16; F.pos.lerpVectors(F.from, F.to, k); F.pos.y += Math.sin(k * Math.PI) * (F.fate === 'keep' ? 0.32 : 0.42);
    if (k >= 1) { if (F.fate === 'keep') this.emit('kept', { fish: F }); else { this.emit('splash', { pos: F.pos.clone(), size: 0.5 + F.length * 0.6 }); this.emit('released', { fish: F }); } this.fish = null; this.go('idle'); this.castLock = true; }
  }
}
