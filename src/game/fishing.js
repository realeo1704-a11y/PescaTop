// Il cuore del gioco: lancio, attesa, abboccata, ferrata, combattimento, cattura.
// Nessuna dipendenza dalla grafica, così si può provare anche da riga di comando (tools/test-logic.mjs).
import * as THREE from 'three';
import { ROD, LINE, DECK_Y } from '../core/config.js';
import { rand, clamp, damp, lerp } from '../core/noise.js';
import { RodPhysics } from './rod.js';
import { drawFish, SPECIES } from './species.js';

const V = () => new THREE.Vector3();
const a = V(), b = V(), c = V(), UP = new THREE.Vector3(0, 1, 0);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const SUB = 1 / 120;

export class Fishing {
  // env: { waveHeight(x,z,t), shoreDist(x,z), bucket:{x,z} }
  constructor(env, emit) {
    this.env = env; this.emit = emit || (() => {});
    this.rod = new RodPhysics(); this.t = 0;
    this.state = 'idle'; this.stateT = 0;
    this.lure = { pos: new THREE.Vector3(0, 2, -1), vel: V(), quat: new THREE.Quaternion() };
    this.L = LINE.hang; this.pull = V(); this.tension = 0; this.slack = 0; this.overload = 0; this.slackT = 0;
    this.fish = null; this.crank = { on: false, angle: 0, last: 0, rate: 0 }; this.payout = 0; this.reelRate = 0;
    this.dip = 0; this.prev = null; this.peak = V(); this.peakT = 9; this.forced = null; this.clickAcc = 0;
    this.offVel = V();
  }
  go(s) { this.state = s; this.stateT = 0; }

  update(dt, rig) {
    if (!this.prev) this.prev = { pos: rig.pos.clone(), quat: rig.quat.clone(), off: rig.offPos.clone() };
    const n = Math.max(1, Math.ceil(dt / SUB - 1e-6)), h = dt / n, p = V(), q = new THREE.Quaternion(), o = V();
    this.offVel.copy(rig.offPos).sub(this.prev.off).divideScalar(Math.max(dt, 1e-4));
    this.reelRate = damp(this.reelRate, 0, 0.12, dt); this.payout = damp(this.payout, 0, 0.12, dt);
    for (let i = 1; i <= n; i++) {
      const k = i / n; p.lerpVectors(this.prev.pos, rig.pos, k); q.slerpQuaternions(this.prev.quat, rig.quat, k); o.lerpVectors(this.prev.off, rig.offPos, k);
      this.step(h, p, q, o, rig);
    }
    this.prev.pos.copy(rig.pos); this.prev.quat.copy(rig.quat); this.prev.off.copy(rig.offPos);
  }

  // Giri di manovella → metri di filo
  reel(dt, pos, quat, off, rig) {
    const C = this.crank, ctr = a.set(ROD.crankX * (rig.mirror || 1), ROD.reelY, ROD.reelZ).applyQuaternion(quat).add(pos), v = b.copy(off).sub(ctr);
    const busy = this.state === 'held' || this.state === 'landed';
    if (!C.on && rig.offGrab && !busy && v.length() < 0.17 && !this.grabUsed) { C.on = true; C.last = null; }
    if (!rig.offGrab) { C.on = false; this.grabUsed = false; }
    let turn = 0;
    if (C.on) {
      const y = v.dot(c.set(0, 1, 0).applyQuaternion(quat)), z = v.dot(c.set(0, 0, 1).applyQuaternion(quat));
      if (Math.hypot(y, z) > 0.012) { const ang = Math.atan2(z, y); if (C.last !== null) { const d = wrap(ang - C.last); C.angle += d; turn = Math.abs(d); } else C.angle = ang; C.last = ang; }
      if (v.length() > 0.42) C.on = false;
    } else if (rig.autoReel > 0) { turn = rig.autoReel * 1.7 * 2 * Math.PI * dt; C.angle -= turn; }
    turn = Math.min(turn, 26 * dt); // tetto di sicurezza sui movimenti bruschi
    const m = turn / (2 * Math.PI) * LINE.perTurn;
    this.reelRate = Math.max(this.reelRate, m / dt);
    this.clickAcc += turn; if (this.clickAcc > 0.75) { this.clickAcc = 0; this.emit('click', { load: this.tension / LINE.breakN }); }
    return m;
  }

  step(dt, pos, quat, off, rig) {
    this.t += dt; this.stateT += dt;
    this.rod.step(dt, pos, quat, this.pull);
    const R = this.rod, tip = R.tip, L = this.lure; this.pull.set(0, 0, 0);
    const reeled = this.reel(dt, pos, quat, off, rig);
    // velocità di punta migliore degli ultimi istanti: perdona chi rilascia un attimo tardi
    this.peakT += dt; a.copy(R.tipVel).setY(0);
    if (a.length() > this.peak.length() || this.peakT > 0.13) { this.peak.copy(a); this.peakT = 0; }

    switch (this.state) {
      case 'idle': case 'charging':
        this.L = damp(this.L, LINE.hang, 0.15, dt); this.pendulum(dt, tip, this.L, 0.02);
        if (this.state === 'idle' && rig.castHeld && !this.castLock) { this.go('charging'); this.emit('bail'); }
        else if (this.state === 'charging' && !rig.castHeld) this.launch(rig);
        if (!rig.castHeld) this.castLock = false;
        break;
      case 'flying': {
        L.vel.y -= 9.81 * dt; L.vel.addScaledVector(L.vel, -0.0135 * L.vel.length() * dt); L.pos.addScaledVector(L.vel, dt);
        const wy = this.env.waveHeight(L.pos.x, L.pos.z, this.t);
        if (L.pos.y <= wy + 0.02) {
          if (this.env.shoreDist(L.pos.x, L.pos.z) > -0.4) { this.emit('land'); this.go('idle'); break; }
          this.L = tip.distanceTo(L.pos) + 0.35; L.vel.set(0, -0.7, 0); this.go('waiting'); this.fish = null; this.nextBite();
          this.emit('plop', { pos: L.pos.clone(), dist: Math.hypot(L.pos.x - pos.x, L.pos.z - pos.z) });
        }
        break; }
      case 'waiting': this.waiting(dt, pos, tip, reeled); break;
      case 'fighting': this.fighting(dt, pos, tip, reeled, rig); break;
      case 'landed': this.landed(dt, pos, tip, off, rig); break;
      case 'held': {
        this.L = damp(this.L, LINE.hang, 0.3, dt); this.pendulum(dt, tip, this.L, 0.02); this.fish.pos.copy(off);
        if (!rig.offGrab) { const f = this.fish; f.vel.copy(this.offVel).clampLength(0, 5); this.go('dropped'); f.bounced = 0; }
        break; }
      case 'dropped': this.dropped(dt, tip); break;
    }
  }

  pendulum(dt, tip, len, damping) {
    const L = this.lure; L.vel.y -= 9.81 * dt; L.vel.multiplyScalar(1 - damping * dt * 60 * 0.5); L.pos.addScaledVector(L.vel, dt);
    a.copy(L.pos).sub(tip); const d = a.length();
    if (d > len) { a.divideScalar(d); L.pos.copy(tip).addScaledVector(a, len); const vr = b.copy(L.vel).sub(this.rod.tipVel).dot(a); if (vr > 0) L.vel.addScaledVector(a, -vr); L.vel.clampLength(0, 30); }
    this.tension = 0; this.slack = damp(this.slack, 0, 0.1, dt);
  }

  launch(rig) {
    const v = this.peak, sp = v.length(), fwd = a.copy(this.rod.dir).setY(0); if (fwd.lengthSq() < 0.02 || fwd.dot(rig.headFwd) < 0) fwd.copy(rig.headFwd).setY(0); fwd.normalize();
    if (sp < 2.6) { this.go('idle'); this.emit('weak'); return; }
    // direzione: metà gesto, metà dove si guarda
    const dir = b.copy(v).normalize(); if (dir.dot(fwd) < 0) dir.copy(fwd); dir.lerp(c.copy(rig.headFwd).setY(0).normalize(), 0.45).normalize();
    const speed = 4.5 + 11.5 * (1 - Math.exp(-(sp - 2.6) / 16)), el = 0.60; // cresce col gesto, poi satura
    this.lure.vel.copy(dir).multiplyScalar(speed * Math.cos(el)).setY(speed * Math.sin(el));
    this.go('flying'); this.emit('cast', { speed, tip: sp });
  }

  nextBite() { const f = this.forced; this.biteIn = f?.wait ?? rand(4, 11); }

  waiting(dt, pos, tip, reeled) {
    const L = this.lure, wy = this.env.waveHeight(L.pos.x, L.pos.z, this.t);
    this.L = Math.max(0.8, this.L - reeled);
    a.copy(L.pos).sub(tip); const d = a.length(), over = d - this.L;
    if (over > 0) { a.setY(0).normalize(); L.pos.addScaledVector(a, -Math.min(over, 6 * dt)); if (reeled > 0) { this.wake = (this.wake || 0) + reeled; if (this.wake > 0.8) { this.wake = 0; this.emit('ripple', { pos: L.pos.clone(), amp: 0.35 }); } } }
    this.slack = damp(this.slack, clamp((this.L - d) * 0.5 + 0.06 * Math.min(1, d / 10), 0, 1.6), 0.35, dt); this.tension = clamp(over * 6, 0, 5);
    // galleggiante: molla verso la superficie + affondate
    const F = this.fish; let target = wy - 0.012; if (F?.mode === 'bite') target = wy - 0.42; else target -= this.dip; this.dip = damp(this.dip, 0, 0.13, dt);
    L.vel.y += ((target - L.pos.y) * 90 - L.vel.y * 9) * dt; L.pos.y += L.vel.y * dt;
    if (Math.hypot(L.pos.x - pos.x, L.pos.z - pos.z) < 2.4 && this.stateT > 0.6) { this.fish = null; this.go('idle'); this.L = Math.min(this.L, d); this.emit('lineIn'); return; }

    if (!F) {
      this.biteIn -= dt * (reeled > 0 ? 0.3 : 1);
      if (this.biteIn <= 0) {
        const data = this.forced?.fish || drawFish(rand, d), ang = rand(-0.9, 0.9) + Math.atan2(L.pos.x - pos.x, L.pos.z - pos.z), r = this.forced?.from ?? rand(4, 6);
        let x = L.pos.x + Math.sin(ang) * r, z = L.pos.z + Math.cos(ang) * r; if (this.env.shoreDist(x, z) > -1) { x = lerp(x, L.pos.x, 0.6); z = lerp(z, L.pos.z, 0.6); }
        this.fish = { ...data, pos: new THREE.Vector3(x, -0.3, z), vel: V(), heading: 0, phase: 0, alpha: 0, mode: 'approach', t: 0, nib: this.forced?.nibbles ?? Math.floor(rand(1, 4)), beat: 3 };
      }
      return;
    }
    F.t += dt; F.phase += dt * F.beat; F.alpha = damp(F.alpha, F.mode === 'flee' ? 0 : 0.85, 0.7, dt);
    a.copy(L.pos).sub(F.pos).setY(0); const dist = a.length();
    if (F.mode === 'approach') {
      const sp = clamp(dist * 0.75, 0.5, 2.1); a.normalize(); const wob = Math.sin(F.t * 1.7) * 0.5; b.set(a.x + a.z * wob * 0.8, 0, a.z - a.x * wob * 0.8).normalize(); F.vel.lerp(b.multiplyScalar(sp), 1 - Math.exp(-dt / 0.35)); F.beat = 4 + sp * 4; F.wakeT = (F.wakeT || 0) + sp * dt; if (F.wakeT > 0.6) { F.wakeT = 0; this.emit('ripple', { pos: F.pos.clone(), amp: 0.22 + F.length * 0.3 }); }
      if (dist < 0.32 + F.length * 0.45) { F.mode = 'nibble'; F.next = rand(0.5, 1.2); F.vel.set(0, 0, 0); }
    } else if (F.mode === 'nibble') {
      F.vel.multiplyScalar(1 - 3 * dt); F.next -= dt; F.beat = 3;
      if (F.next <= 0) { if (F.nib-- > 0) { this.dip = 0.075; F.next = rand(0.6, 1.5); this.emit('nibble', { pos: L.pos.clone() }); } else { F.mode = 'bite'; F.t = 0; this.emit('bite', { pos: L.pos.clone() }); } }
    } else if (F.mode === 'bite') {
      if (F.t > 1.45) { F.mode = 'flee'; F.t = 0; this.emit('missed'); }
    } else { // fuga
      a.normalize(); F.vel.lerp(b.copy(a).multiplyScalar(-3), 1 - Math.exp(-dt / 0.2)); F.beat = 14; if (F.t > 1.8) { this.fish = null; this.nextBite(); return; }
    }
    F.pos.addScaledVector(F.vel, dt); if (F.vel.lengthSq() > 0.02 || F.mode === 'nibble') { const h = F.mode === 'nibble' || F.mode === 'bite' ? Math.atan2(a.x, a.z) : Math.atan2(F.vel.x, F.vel.z); F.heading += wrap(h - F.heading) * Math.min(1, dt * 5); }

    // ferrata: colpo di canna verso l'alto o all'indietro
    const rv = this.rod.rigidVel, back = -rv.dot(a.copy(L.pos).sub(tip).setY(0).normalize());
    if (rv.y > 1.7 || back > 2.2) {
      if (F.mode === 'bite') this.hook(tip);
      else if (F.mode === 'nibble' && !this.earlyT) { F.mode = 'flee'; F.t = 0; this.emit('early'); }
    }
  }

  hook(tip) {
    const F = this.fish; F.sta = F.stamina; F.mode = 'run'; F.t = 0; F.runT = rand(1.8, 2.8); F.side = rand() < 0.5 ? -1 : 1; F.pos.set(this.lure.pos.x, -0.35, this.lure.pos.z); F.vy = 0; F.air = false; F.jumpIn = rand(2.2, 4.5); F.alpha = 0.85;
    this.L = tip.distanceTo(F.pos) - 0.8; this.overload = 0; this.slackT = 0; this.go('fighting'); this.emit('strike', { pos: F.pos.clone(), fish: F });
  }

  fighting(dt, pos, tip, reeled, rig) {
    const F = this.fish, B = LINE.breakN, sf = clamp(F.sta / F.stamina); F.t += dt;
    this.L = Math.max(1.2, this.L - reeled);
    a.copy(F.pos).sub(tip); const d = a.length(), ext = d - this.L; let T = clamp(ext * LINE.stiffness, 0, B * 1.35);
    const dragT = B * LINE.drag;
    if (T > dragT) { const out = (T - dragT) / LINE.stiffness * Math.min(1, (this.reelRate > 0.25 ? 2.2 : 9) * dt); this.L += out; this.payout = Math.max(this.payout, out / dt); }
    this.tension = damp(this.tension, T, 0.05, dt); a.normalize(); this.pull.copy(a).multiplyScalar(Math.min(T, 34));
    this.slack = damp(this.slack, clamp(-ext * 0.5, 0, 1.2), 0.2, dt);

    // rottura e slamatura
    this.overload = clamp(this.overload + (T > B * 0.97 ? dt : -dt * 1.2), 0, 1);
    if (this.overload > 0.85) { this.lose('snap'); return; }
    this.slackT = T < 1.2 && !F.air ? this.slackT + dt : 0; if (this.slackT > 3.2 && sf > 0.15) { this.lose('unhook'); return; }

    // fatica
    F.sta = clamp(F.sta - dt * (T > 2 ? 1.4 + T * 0.22 : -1.0), 0, F.stamina);
    // scatti e pause
    if (F.t > F.runT) { F.t = 0; if (F.mode === 'run') { F.mode = 'rest'; F.runT = rand(1.6, 3.0) * (1.4 - sf * 0.5); } else { F.mode = 'run'; F.runT = rand(1.2, 2.9) * (0.5 + sf * 0.7); F.side = rand() < 0.62 ? -F.side : F.side; if (sf > 0.2) this.emit('run', { pos: F.pos.clone() }); } }
    const run = F.mode === 'run', hx = F.pos.x - pos.x, hz = F.pos.z - pos.z, hd = Math.hypot(hx, hz);
    b.set(hx / hd, 0, hz / hd); const lat = F.side * (run ? 0.85 : 0.5) * (0.6 + 0.4 * Math.sin(this.t * 1.3)); c.set(b.x + b.z * lat, 0, b.z - b.x * lat).normalize();
    const sd = this.env.shoreDist(F.pos.x, F.pos.z); if (sd > -6) { const e = 0.6, gx = this.env.shoreDist(F.pos.x + e, F.pos.z) - sd, gz = this.env.shoreDist(F.pos.x, F.pos.z + e) - sd; c.x -= gx / e * (6 + sd) * 0.4; c.z -= gz / e * (6 + sd) * 0.4; c.normalize(); }
    const force = F.pull * (run ? 1 : 0.2) * (0.22 + 0.78 * sf), drag = F.pull / F.species.speed * (sf < 0.05 ? 0.8 : 1);
    if (!F.air) { // il corpo segue la somma di spinta e trazione del filo
      b.copy(c).multiplyScalar(force).addScaledVector(a.setY(0), -T * 0.92).divideScalar(drag); F.vel.x = damp(F.vel.x, b.x, 0.22, dt); F.vel.z = damp(F.vel.z, b.z, 0.22, dt);
      const deep = -(run ? 0.55 : 0.25) * (0.35 + 0.65 * sf) - 0.03 ; F.pos.y = damp(F.pos.y, hd < 5 ? Math.max(deep, -0.12) : deep, 0.45, dt);
      F.jumpIn -= dt; if (F.jumpIn < 0 && (run || F.forceJump)) { F.jumpIn = rand(3.5, 7); if ((rand() < F.species.jump || F.forceJump) && hd > 4.5 && sf > 0.12) { F.air = true; F.forceJump = false; F.vy = rand(4.1, 4.9); F.pos.y = 0; F.spin = rand(-1, 1); F.heading = Math.atan2(hz * F.side, -hx * F.side) + rand(-0.35, 0.35); /* di fianco: si vede tutto */ this.emit('splash', { pos: F.pos.clone(), size: 0.6 + F.length * 0.5 }); this.emit('jump', { fish: F }); } }
      F.thrash = (F.thrash || 0) - dt; if (F.pos.y > -0.24 && F.thrash < 0 && (run || hd < 5)) { F.thrash = rand(0.3, 0.75); this.emit('splash', { pos: F.pos.clone(), size: 0.16 + F.length * 0.32 }); }
    } else {
      F.vy -= 9.81 * dt; F.pos.y += F.vy * dt; F.vel.multiplyScalar(1 - 0.5 * dt);
      if (F.pos.y < 0 && F.vy < 0) { F.air = false; F.pos.y = -0.05; this.emit('splash', { pos: F.pos.clone(), size: 0.9 + F.length * 0.6 }); }
    }
    F.pos.x += F.vel.x * dt; F.pos.z += F.vel.z * dt; const vs = Math.hypot(F.vel.x, F.vel.z);
    F.beat = 5 + (run ? 13 : 5) * (0.4 + 0.6 * sf); F.phase += dt * F.beat;
    // quando è stanco il pesce arriva di testa verso il pontile
    const face = sf > 0.25 && (run || F.air) ? Math.atan2(c.x, c.z) : Math.atan2(-hx, -hz); F.heading += wrap(face - F.heading) * Math.min(1, dt * (F.air ? 0.2 : 4));
    // galleggiante: sul filo, poco sopra il pesce
    a.copy(tip).sub(F.pos).normalize(); this.lure.pos.copy(F.pos).addScaledVector(a, 0.55); if (!F.air) this.lure.pos.y = Math.max(this.lure.pos.y, this.env.waveHeight(this.lure.pos.x, this.lure.pos.z, this.t) - 0.03); this.lure.vel.set(0, 0, 0);
    F.wakeT = (F.wakeT || 0) + dt * vs; if (F.wakeT > 0.9 && !F.air) { F.wakeT = 0; this.emit('ripple', { pos: F.pos.clone(), amp: 0.5 + F.length * 0.5 }); }

    if (hd < 3.3 && !F.air) {
      if (sf < 0.28) { this.go('landed'); F.vel.set(0, 1.2, 0); this.Lh = Math.max(tip.distanceTo(F.pos), 0.5); F.wig = 1; this.emit('splash', { pos: F.pos.clone(), size: 0.8 + F.length * 0.4 }); this.emit('landed', { fish: F }); }
      else if (F.mode !== 'run') { F.mode = 'run'; F.t = 0; F.runT = 2.2; this.emit('run', { pos: F.pos.clone() }); }
    }
  }

  lose(why) { this.emit(why, { pos: this.fish.pos.clone(), fish: this.fish }); this.fish = null; this.tension = 0; this.pull.set(0, 0, 0); this.lure.pos.copy(this.rod.tip).y -= 0.4; this.lure.vel.set(0, 0, 0); this.L = LINE.hang; this.go('idle'); }

  // Pesce appeso alla lenza, davanti al giocatore
  landed(dt, pos, tip, off, rig) {
    const F = this.fish, head = rig.headPos, want = clamp(tip.y - (head.y - 0.16), 0.5, 2.6);
    this.Lh = this.Lh > want ? Math.max(want, this.Lh - 3.4 * dt) : damp(this.Lh, want, 0.3, dt); this.L = this.Lh;
    F.vel.y -= 9.81 * dt; F.vel.multiplyScalar(1 - 1.5 * dt);
    // piccola calamita: il pesce resta a portata di mano
    const reach = clamp(0.60 + F.length * 0.28, 0.62, 1.05); a.copy(rig.headFwd).setY(0).normalize(); b.crossVectors(a, UP).multiplyScalar(-0.10); a.multiplyScalar(reach).add(head).add(b).sub(F.pos).setY(0); const k = clamp(this.stateT * 1.5); F.vel.addScaledVector(a.clampLength(0, 1.6), 11 * k * dt); F.vel.x *= 1 - 3.2 * k * dt; F.vel.z *= 1 - 3.2 * k * dt;
    F.pos.addScaledVector(F.vel, dt);
    // mai addosso alla faccia
    { const mx = F.pos.x - head.x, mz = F.pos.z - head.z, near = reach - 0.14, m = Math.hypot(mx, mz) || 1; if (m < near) { F.pos.x = head.x + mx / m * near; F.pos.z = head.z + mz / m * near; } }
 a.copy(F.pos).sub(tip); const d = a.length(); a.divideScalar(d);
    if (d > this.Lh) { F.pos.copy(tip).addScaledVector(a, this.Lh); const vr = F.vel.dot(a); if (vr > 0) F.vel.addScaledVector(a, -vr); }
    const w = Math.min(17, F.weight * 9.81); this.pull.copy(a).multiplyScalar(w); this.tension = damp(this.tension, w * 0.7, 0.15, dt); this.slack = damp(this.slack, 0, 0.1, dt);
    F.wig = damp(F.wig, 0.25, 1.4, dt); F.beat = 6 + F.wig * 16; F.phase += dt * F.beat; F.pos.x += Math.sin(F.phase) * 0.05 * F.wig * dt;
    this.lure.pos.copy(F.pos).addScaledVector(a, -Math.min(0.32, this.Lh * 0.4)); this.lure.vel.set(0, 0, 0);
    if (this.stateT < 0.6) { this.dripT = (this.dripT || 0) + dt; }
    b.copy(F.pos).y -= F.length * 0.45; const near = Math.min(off.distanceTo(F.pos), off.distanceTo(b));
    if (rig.offGrab && this.stateT > 0.5 && near < 0.24 + F.length * 0.3) { this.go('held'); this.grabUsed = true; F.wig = 0.5; this.lure.vel.set(0, 0, 0); this.tension = 0; this.emit('grab', { fish: F }); }
  }

  dropped(dt, tip) {
    const F = this.fish, Bk = this.env.bucket; this.pendulum(dt, tip, this.L, 0.02);
    F.vel.y -= 9.81 * dt; F.phase += dt * 16; const hb = Math.hypot(F.pos.x - Bk.x, F.pos.z - Bk.z);
    if (hb < 0.45 && F.pos.y > DECK_Y + 0.2) { F.pos.x = damp(F.pos.x, Bk.x, 0.05, dt); F.pos.z = damp(F.pos.z, Bk.z, 0.05, dt); F.vel.x *= 0.9; F.vel.z *= 0.9; }
    F.pos.addScaledVector(F.vel, dt);
    if (hb < 0.3 && F.pos.y < DECK_Y + 0.38) { this.emit('kept', { fish: F }); this.fish = null; this.go('idle'); this.castLock = true; return; }
    const onDeck = Math.abs(F.pos.x) < 1.2 && F.pos.z > -1.5 && F.pos.z < 14;
    if (onDeck && F.pos.y < DECK_Y + 0.05 && F.vel.y < 0) { // salterella fino all'acqua
      const side = Math.abs(F.pos.z + 1.5) < 1.2 - Math.abs(F.pos.x) ? 0 : 1; F.pos.y = DECK_Y + 0.05; F.vel.set(side ? Math.sign(F.pos.x || 1) * 1.1 : 0, 2.3, side ? 0 : -1.2); this.emit('flop', { pos: F.pos.clone() });
    }
    if (F.pos.y < 0) { this.emit('splash', { pos: F.pos.clone(), size: 0.5 + F.length * 0.6 }); this.emit('released', { fish: F }); this.fish = null; this.go('idle'); this.castLock = true; }
  }
}
